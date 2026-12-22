import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { Redis } from 'ioredis';
import { REDIS } from '../redis/redis.module.js';

@Injectable()
export class SessionsService {
  private readonly ttlSec: number;

  constructor(@Inject(REDIS) private readonly redis: Redis, cfg: ConfigService) {
    this.ttlSec = Number(cfg.get('REFRESH_TTL_DAYS') ?? 30) * 24 * 3600;
  }

  private hash(v: string) {
    return createHash('sha256').update(v).digest('hex');
  }

  async create(userId: string) {
    const sid = randomUUID();
    const secret = randomBytes(32).toString('base64url');
    await this.redis.multi()
      .hset(`session:${sid}`, { userId, refreshHash: this.hash(secret) })
      .expire(`session:${sid}`, this.ttlSec)
      .sadd(`user_sessions:${userId}`, sid)
      .exec();
    return { sid, refreshToken: `${sid}.${secret}` };
  }

  async rotate(refreshToken: string) {
    const [sid, secret] = refreshToken.split('.');
    if (!sid || !secret) return null;
    const s = await this.redis.hgetall(`session:${sid}`);
    if (!s.userId || s.refreshHash !== this.hash(secret)) {
      if (s.userId) await this.destroy(sid);
      return null;
    }
    const newSecret = randomBytes(32).toString('base64url');
    await this.redis.multi()
      .hset(`session:${sid}`, { refreshHash: this.hash(newSecret) })
      .expire(`session:${sid}`, this.ttlSec)
      .exec();
    return { userId: s.userId, sid, refreshToken: `${sid}.${newSecret}` };
  }

  async isActive(sid: string) {
    return (await this.redis.exists(`session:${sid}`)) === 1;
  }

  async destroy(sid: string) {
    const userId = await this.redis.hget(`session:${sid}`, 'userId');
    const m = this.redis.multi().del(`session:${sid}`);
    if (userId) m.srem(`user_sessions:${userId}`, sid);
    await m.exec();
  }

  async destroyAll(userId: string) {
    const sids = await this.redis.smembers(`user_sessions:${userId}`);
    const m = this.redis.multi().del(`user_sessions:${userId}`);
    sids.forEach((sid) => m.del(`session:${sid}`));
    await m.exec();
  }

  async tooManyAttempts(username: string) {
    return Number(await this.redis.get(`login_fail:${username}`)) >= 10;
  }
  async registerFail(username: string) {
    await this.redis.multi().incr(`login_fail:${username}`).expire(`login_fail:${username}`, 900).exec();
  }
  async clearFails(username: string) {
    await this.redis.del(`login_fail:${username}`);
  }
}