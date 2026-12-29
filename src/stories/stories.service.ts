import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Redis } from 'ioredis';
import { REDIS } from '../redis/redis.module.js';
import { Story } from './stories.schema.js';
import { CreateStoryDto } from './dto/create-story.dto.js';
import { UsersService } from '../users/users.service.js';

const DAY_MS = 24 * 3600 * 1000;

@Injectable()
export class StoriesService {
  constructor(
    @InjectModel(Story.name) private readonly stories: Model<Story>,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly users: UsersService,
  ) {}

  create(userId: string, dto: CreateStoryDto) {
    return this.stories.create({ ...dto, author: userId, expiresAt: new Date(Date.now() + DAY_MS) });
  }

  async feed(userId: string) {
    const authors = [new Types.ObjectId(userId), ...(await this.users.followingIds(userId))];
    const stories = await this.stories
      .find({ author: { $in: authors }, expiresAt: { $gt: new Date() } })
      .sort({ createdAt: 1 })
      .populate('author', 'username displayName avatarUrl')
      .lean();

    const viewed = await Promise.all(stories.map((s) => this.redis.zscore(`story_views:${s._id}`, userId)));

    const groups = new Map<string, { author: unknown; stories: unknown[]; allViewed: boolean }>();
    stories.forEach((s, i) => {
      const a = s.author as unknown as { _id: Types.ObjectId } | null;
      if (!a) return;
      const key = String(a._id);
      const g = groups.get(key) ?? { author: s.author, stories: [], allViewed: true };
      const seen = viewed[i] !== null;
      g.stories.push({ ...s, author: undefined, viewed: seen });
      g.allViewed &&= seen;
      groups.set(key, g);
    });
    return [...groups.values()].sort((a, b) => Number(a.allViewed) - Number(b.allViewed));
  }

  async view(storyId: string, userId: string) {
    const s = await this.stories.findById(storyId).select('author expiresAt').lean();
    if (!s || s.expiresAt < new Date()) throw new NotFoundException('Сторіс не знайдено');
    if (s.author.equals(userId)) return;
    const key = `story_views:${storyId}`;
    const ttl = Math.ceil((s.expiresAt.getTime() - Date.now()) / 1000) + 3600;
    await this.redis.multi().zadd(key, 'NX', Date.now(), userId).expire(key, ttl).exec();
  }

  async viewers(storyId: string, userId: string) {
    const s = await this.stories.findById(storyId).select('author').lean();
    if (!s) throw new NotFoundException();
    if (!s.author.equals(userId)) throw new ForbiddenException();
    const raw = await this.redis.zrevrange(`story_views:${storyId}`, 0, -1, 'WITHSCORES');
    const result: { userId: string; viewedAt: Date }[] = [];
    for (let i = 0; i < raw.length; i += 2) result.push({ userId: raw[i], viewedAt: new Date(Number(raw[i + 1])) });
    return { count: result.length, viewers: result };
  }

  async remove(storyId: string, userId: string) {
    const res = await this.stories.deleteOne({ _id: storyId, author: userId });
    if (!res.deletedCount) throw new NotFoundException();
    await this.redis.del(`story_views:${storyId}`);
  }
}