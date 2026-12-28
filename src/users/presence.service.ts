import { Inject, Injectable } from '@nestjs/common';
import { Redis } from 'ioredis';
import { REDIS } from '../redis/redis.module.js';

@Injectable()
export class PresenceService {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  async connect(userId: string) {
    await this.redis.incr(`online:${userId}`);
  }

  async disconnect(userId: string) {
    const n = await this.redis.decr(`online:${userId}`);
    if (n <= 0) {
      await this.redis.multi().del(`online:${userId}`).set(`last_seen:${userId}`, Date.now()).exec();
    }
  }

  async status(userId: string) {
    const [online, lastSeen] = await this.redis.mget(`online:${userId}`, `last_seen:${userId}`);
    return { online: Number(online) > 0, lastSeen: lastSeen ? new Date(Number(lastSeen)) : null };
  }
}