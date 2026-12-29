import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';
import { REDIS } from '../redis/redis.module.js';
import { UsersService } from '../users/users.service.js';
import { Story } from './stories.schema.js';
import { StoriesService } from './stories.service.js';

const NOW = new Date('2026-01-01T12:00:00.000Z');
const HOUR_MS = 3600 * 1000;

function query<T>(result: T) {
  const q = {
    select: vi.fn().mockReturnThis(),
    sort: vi.fn().mockReturnThis(),
    populate: vi.fn().mockReturnThis(),
    lean: vi.fn().mockResolvedValue(result),
  };
  return q;
}

describe('StoriesService', () => {
  const me = new Types.ObjectId();
  const alice = new Types.ObjectId();
  const bob = new Types.ObjectId();
  const storyId = new Types.ObjectId().toString();

  const multi = { zadd: vi.fn(), expire: vi.fn(), exec: vi.fn() };
  const redis = { zscore: vi.fn(), zrevrange: vi.fn(), del: vi.fn(), multi: vi.fn() };
  const model = { create: vi.fn(), find: vi.fn(), findById: vi.fn(), deleteOne: vi.fn() };
  const users = { followingIds: vi.fn() };
  let service: StoriesService;

  beforeEach(async () => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    multi.zadd.mockReturnValue(multi);
    multi.expire.mockReturnValue(multi);
    redis.multi.mockReturnValue(multi);

    const moduleRef = await Test.createTestingModule({
      providers: [
        StoriesService,
        { provide: getModelToken(Story.name), useValue: model },
        { provide: REDIS, useValue: redis },
        { provide: UsersService, useValue: users },
      ],
    }).compile();
    service = moduleRef.get(StoriesService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('create', () => {
    it('stores the story for the author with a 24 hour lifetime', async () => {
      const created = { _id: storyId };
      model.create.mockResolvedValue(created);

      await expect(
        service.create(me.toString(), { mediaUrl: '/a.jpg', caption: 'hi' }),
      ).resolves.toBe(created);
      expect(model.create).toHaveBeenCalledWith({
        mediaUrl: '/a.jpg',
        caption: 'hi',
        author: me.toString(),
        expiresAt: new Date('2026-01-02T12:00:00.000Z'),
      });
    });
  });

  describe('feed', () => {
    const story = (author: Types.ObjectId | null) => ({
      _id: new Types.ObjectId(),
      author: author && { _id: author, username: author.toString() },
    });

    it('queries unexpired stories of the user and the people they follow', async () => {
      users.followingIds.mockResolvedValue([alice]);
      model.find.mockReturnValue(query([]));

      await expect(service.feed(me.toString())).resolves.toEqual([]);
      expect(users.followingIds).toHaveBeenCalledWith(me.toString());
      expect(model.find).toHaveBeenCalledWith({
        author: { $in: [me, alice] },
        expiresAt: { $gt: NOW },
      });
    });

    it('groups by author, marks viewed stories and puts fully viewed groups last', async () => {
      const [a1, b1, a2, b2] = [story(alice), story(bob), story(alice), story(bob)];
      const viewed = [a1, a2, b1].map((s) => `story_views:${s._id.toString()}`);
      users.followingIds.mockResolvedValue([alice, bob]);
      model.find.mockReturnValue(query([a1, b1, a2, b2]));
      redis.zscore.mockImplementation(async (key: string) => (viewed.includes(key) ? '1' : null));

      const feed = await service.feed(me.toString());

      expect(feed).toEqual([
        {
          author: b1.author,
          allViewed: false,
          stories: [
            { _id: b1._id, viewed: true },
            { _id: b2._id, viewed: false },
          ],
        },
        {
          author: a1.author,
          allViewed: true,
          stories: [
            { _id: a1._id, viewed: true },
            { _id: a2._id, viewed: true },
          ],
        },
      ]);
    });

    it('skips stories whose author no longer exists', async () => {
      const kept = story(alice);
      users.followingIds.mockResolvedValue([alice, bob]);
      model.find.mockReturnValue(query([story(null), kept]));
      redis.zscore.mockResolvedValue(null);

      const feed = await service.feed(me.toString());

      expect(feed).toHaveLength(1);
      expect(feed[0].author).toEqual(kept.author);
    });
  });

  describe('view', () => {
    it('records the first view and keeps the key an hour past story expiry', async () => {
      const expiresAt = new Date(NOW.getTime() + 2 * HOUR_MS);
      model.findById.mockReturnValue(query({ author: alice, expiresAt }));

      await service.view(storyId, me.toString());

      const key = `story_views:${storyId}`;
      expect(multi.zadd).toHaveBeenCalledWith(key, 'NX', NOW.getTime(), me.toString());
      expect(multi.expire).toHaveBeenCalledWith(key, 3 * 3600);
      expect(multi.exec).toHaveBeenCalledOnce();
    });

    it("does not record the author's own view", async () => {
      const expiresAt = new Date(NOW.getTime() + HOUR_MS);
      model.findById.mockReturnValue(query({ author: me, expiresAt }));

      await service.view(storyId, me.toString());

      expect(redis.multi).not.toHaveBeenCalled();
    });

    it.each([
      ['missing', null],
      ['expired', { author: alice, expiresAt: new Date(NOW.getTime() - 1) }],
    ])('throws NotFoundException when the story is %s', async (_, found) => {
      model.findById.mockReturnValue(query(found));

      await expect(service.view(storyId, me.toString())).rejects.toThrow(NotFoundException);
      expect(redis.multi).not.toHaveBeenCalled();
    });
  });

  describe('viewers', () => {
    it('returns viewers with the time of each view', async () => {
      model.findById.mockReturnValue(query({ author: me }));
      redis.zrevrange.mockResolvedValue([bob.toString(), '2000', alice.toString(), '1000']);

      await expect(service.viewers(storyId, me.toString())).resolves.toEqual({
        count: 2,
        viewers: [
          { userId: bob.toString(), viewedAt: new Date(2000) },
          { userId: alice.toString(), viewedAt: new Date(1000) },
        ],
      });
    });

    it('returns an empty list when nobody has viewed the story', async () => {
      model.findById.mockReturnValue(query({ author: me }));
      redis.zrevrange.mockResolvedValue([]);

      await expect(service.viewers(storyId, me.toString())).resolves.toEqual({
        count: 0,
        viewers: [],
      });
    });

    it('throws ForbiddenException for anyone but the author', async () => {
      model.findById.mockReturnValue(query({ author: alice }));

      await expect(service.viewers(storyId, me.toString())).rejects.toThrow(ForbiddenException);
      expect(redis.zrevrange).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the story is missing', async () => {
      model.findById.mockReturnValue(query(null));

      await expect(service.viewers(storyId, me.toString())).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('deletes only a story of this author, together with its views', async () => {
      model.deleteOne.mockResolvedValue({ deletedCount: 1 });

      await service.remove(storyId, me.toString());

      expect(model.deleteOne).toHaveBeenCalledWith({ _id: storyId, author: me.toString() });
      expect(redis.del).toHaveBeenCalledWith(`story_views:${storyId}`);
    });

    it('throws NotFoundException and keeps the views when nothing was deleted', async () => {
      model.deleteOne.mockResolvedValue({ deletedCount: 0 });

      await expect(service.remove(storyId, me.toString())).rejects.toThrow(NotFoundException);
      expect(redis.del).not.toHaveBeenCalled();
    });
  });
});
