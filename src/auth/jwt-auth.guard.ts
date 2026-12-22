import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { SessionsService } from './sessions.service.js';
import { AuthUser } from '../common/current-user.decorator.js';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly sessions: SessionsService) {}

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const [type, token] = (req.headers.authorization ?? '').split(' ');
    if (type !== 'Bearer' || !token) throw new UnauthorizedException();
    req.user = await this.verify(token);
    return true;
  }

  async verify(token: string): Promise<AuthUser> {
    try {
      const p = await this.jwt.verifyAsync<{ sub: string; sid: string }>(token);
      if (!(await this.sessions.isActive(p.sid))) throw new Error('session revoked');
      return { userId: p.sub, sid: p.sid };
    } catch {
      throw new UnauthorizedException();
    }
  }
}