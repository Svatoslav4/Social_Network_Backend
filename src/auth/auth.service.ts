import { ConflictException, HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { Model } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import { User } from '../users/users.schema.js';
import { LoginDto, RegisterDto } from './dto/auth.dto.js';
import { SessionsService } from './sessions.service.js';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private readonly users: Model<User>,
    private readonly jwt: JwtService,
    private readonly sessions: SessionsService,
  ) {}

  async register(dto: RegisterDto) {
    const username = dto.username.toLowerCase();
    if (await this.users.exists({ username })) throw new ConflictException('Username вже зайнятий');
    const user = await this.users.create({
      username,
      displayName: dto.displayName ?? dto.username,
      passwordHash: await bcrypt.hash(dto.password, 10),
    });
    return this.issue(user.id);
  }

  async login(dto: LoginDto) {
    const username = dto.username.toLowerCase();
    if (await this.sessions.tooManyAttempts(username)) {
      throw new HttpException('Забагато спроб, спробуй через 15 хвилин', HttpStatus.TOO_MANY_REQUESTS);
    }
    const user = await this.users.findOne({ username }).select('+passwordHash');
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      await this.sessions.registerFail(username);
      throw new UnauthorizedException('Невірний логін або пароль');
    }
    await this.sessions.clearFails(username);
    return this.issue(user.id);
  }

  async refresh(refreshToken: string) {
    const r = await this.sessions.rotate(refreshToken);
    if (!r) throw new UnauthorizedException('Сесія недійсна, увійди знову');
    return { accessToken: await this.sign(r.userId, r.sid), refreshToken: r.refreshToken };
  }

  logout(sid: string) { return this.sessions.destroy(sid); }
  logoutAll(userId: string) { return this.sessions.destroyAll(userId); }

  private async issue(userId: string) {
    const { sid, refreshToken } = await this.sessions.create(userId);
    return { userId, accessToken: await this.sign(userId, sid), refreshToken };
  }

  private sign(userId: string, sid: string) {
    return this.jwt.signAsync({ sub: userId, sid });
  }
}