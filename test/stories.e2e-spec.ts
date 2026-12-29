import { INestApplication, ValidationPipe } from '@nestjs/common';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { Redis } from 'ioredis';
import { Connection, Model, Types } from 'mongoose';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { REDIS } from '../src/redis/redis.module.js';
import { Story } from '../src/stories/stories.schema.js';
import { User } from '../src/users/users.schema.js';

interface TestUser {
  id: string;
  username: string;
  auth: string;
}

describe('Stories (e2e)', () => {
  let app: INestApplication<App>;
  let redis: Redis;
  let stories: Model<Story>;
  let users: Model<User>;
  let me: TestUser;
  let alice: TestUser;
  let bob: TestUser;
  let userCount = 0;

  const call = (method: 'get' | 'post' | 'delete', path: string, user: TestUser) =>
    request(app.getHttpServer())[method](`/api${path}`).set('Authorization', user.auth);

  async function register(name: string): Promise<TestUser> {
    const username = `${name}_${++userCount}`;
    const res = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ username, password: 'password123' })
      .expect(201);
    return { id: res.body.userId, username, auth: `Bearer ${res.body.accessToken}` };
  }

  async function createStory(user: TestUser, mediaUrl = '/uploads/a.jpg'): Promise<string> {
    const res = await call('post', '/stories', user).send({ mediaUrl }).expect(201);
    return res.body._id;
  }

  const expire = (id: string) =>
    stories.updateOne({ _id: id }, { expiresAt: new Date(Date.now() - 1000) });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();

    const connection = moduleRef.get<Connection>(getConnectionToken());
    redis = moduleRef.get<Redis>(REDIS);
    if (connection.host !== '127.0.0.1' || redis.options.db !== 15) {
      throw new Error('Refusing to run e2e tests against a non-test database');
    }

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    stories = moduleRef.get(getModelToken(Story.name));
    users = moduleRef.get(getModelToken(User.name));
  });

  beforeEach(async () => {
    await Promise.all([stories.deleteMany({}), users.deleteMany({}), redis.flushdb()]);
    [me, alice, bob] = await Promise.all([register('me'), register('alice'), register('bob')]);
  });

  afterAll(async () => {
    await redis?.flushdb();
    await app?.close();
    redis?.disconnect();
  });

  it('rejects requests without a valid token', async () => {
    await request(app.getHttpServer()).get('/api/stories/feed').expect(401);
    await request(app.getHttpServer())
      .get('/api/stories/feed')
      .set('Authorization', 'Bearer invalid')
      .expect(401);
  });

  describe('POST /stories', () => {
    it('creates a story that lives for 24 hours and ignores unknown fields', async () => {
      const before = Date.now();
      const res = await call('post', '/stories', me)
        .send({ mediaUrl: '/uploads/a.mp4', mediaType: 'video', caption: 'hi', author: alice.id })
        .expect(201);

      expect(res.body).toMatchObject({
        author: me.id,
        mediaUrl: '/uploads/a.mp4',
        mediaType: 'video',
        caption: 'hi',
      });
      const lifetime = new Date(res.body.expiresAt).getTime() - before;
      expect(lifetime).toBeGreaterThanOrEqual(24 * 3600 * 1000);
      expect(lifetime).toBeLessThan(24 * 3600 * 1000 + 10_000);
      expect(await stories.countDocuments({ author: me.id })).toBe(1);
    });

    it.each([
      ['mediaUrl is missing', {}],
      ['mediaType is unknown', { mediaUrl: '/a', mediaType: 'audio' }],
      ['caption is too long', { mediaUrl: '/a', caption: 'x'.repeat(201) }],
    ])('returns 400 when %s', async (_, body) => {
      await call('post', '/stories', me).send(body).expect(400);
      expect(await stories.countDocuments()).toBe(0);
    });
  });

  describe('GET /stories/feed', () => {
    it('shows own and followed stories only, with public author fields', async () => {
      await call('post', `/users/${alice.id}/follow`, me).expect(204);
      const mine = await createStory(me);
      const first = await createStory(alice);
      const second = await createStory(alice);
      await createStory(bob);

      const { body } = await call('get', '/stories/feed', me).expect(200);

      const byAuthor = new Map<string, any>(body.map((g: any) => [g.author._id, g]));
      expect([...byAuthor.keys()].sort()).toEqual([me.id, alice.id].sort());
      expect(byAuthor.get(me.id).stories.map((s: any) => s._id)).toEqual([mine]);
      expect(byAuthor.get(alice.id).stories.map((s: any) => s._id)).toEqual([first, second]);
      expect(byAuthor.get(alice.id).author).toEqual({
        _id: alice.id,
        username: alice.username,
        displayName: alice.username,
        avatarUrl: '',
      });
    });

    it('moves an author to the end once all their stories are viewed', async () => {
      await call('post', `/users/${alice.id}/follow`, me).expect(204);
      await call('post', `/users/${bob.id}/follow`, me).expect(204);
      const aliceStory = await createStory(alice);
      await createStory(bob);
      await call('post', `/stories/${aliceStory}/view`, me).expect(204);

      const { body } = await call('get', '/stories/feed', me).expect(200);

      expect(body.map((g: any) => [g.author._id, g.allViewed])).toEqual([
        [bob.id, false],
        [alice.id, true],
      ]);
      expect(body[1].stories[0].viewed).toBe(true);
    });

    it('leaves out expired stories and stories of deleted accounts', async () => {
      await call('post', `/users/${alice.id}/follow`, me).expect(204);
      await expire(await createStory(me));
      await createStory(alice);
      await users.deleteOne({ _id: alice.id });

      await call('get', '/stories/feed', me).expect(200).expect([]);
    });
  });

  describe('POST /stories/:id/view and GET /stories/:id/viewers', () => {
    it('counts each viewer once, newest first, and never the author', async () => {
      const id = await createStory(me);
      await call('post', `/stories/${id}/view`, me).expect(204);
      await call('post', `/stories/${id}/view`, alice).expect(204);
      const firstViewedAt = Number(await redis.zscore(`story_views:${id}`, alice.id));
      await vi.waitUntil(() => Date.now() > firstViewedAt);
      await call('post', `/stories/${id}/view`, bob).expect(204);
      await call('post', `/stories/${id}/view`, alice).expect(204);

      const { body } = await call('get', `/stories/${id}/viewers`, me).expect(200);

      expect(body.count).toBe(2);
      expect(body.viewers.map((v: any) => v.userId)).toEqual([bob.id, alice.id]);
      expect(body.viewers[1].viewedAt).toBe(new Date(firstViewedAt).toISOString());
      const ttl = await redis.ttl(`story_views:${id}`);
      expect(ttl).toBeGreaterThan(24 * 3600);
      expect(ttl).toBeLessThanOrEqual(25 * 3600);
    });

    it('returns 404 when viewing an expired or missing story', async () => {
      const id = await createStory(alice);
      await expire(id);

      await call('post', `/stories/${id}/view`, me).expect(404);
      await call('post', `/stories/${new Types.ObjectId().toString()}/view`, me).expect(404);
    });

    it('returns 403 when someone else asks for the viewers', async () => {
      const id = await createStory(alice);
      await call('get', `/stories/${id}/viewers`, me).expect(403);
    });

    it('returns 400 for a malformed id', async () => {
      await call('post', '/stories/not-an-id/view', me).expect(400);
    });
  });

  describe('DELETE /stories/:id', () => {
    it('deletes the story and its views', async () => {
      const id = await createStory(me);
      await call('post', `/stories/${id}/view`, alice).expect(204);

      await call('delete', `/stories/${id}`, me).expect(204);

      expect(await stories.findById(id)).toBeNull();
      expect(await redis.exists(`story_views:${id}`)).toBe(0);
      await call('delete', `/stories/${id}`, me).expect(404);
    });

    it("returns 404 and keeps someone else's story", async () => {
      const id = await createStory(alice);
      await call('delete', `/stories/${id}`, me).expect(404);
      expect(await stories.findById(id)).not.toBeNull();
    });
  });
});
