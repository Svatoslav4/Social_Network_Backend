import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface AuthUser { userId: string; sid: string; }

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser =>
  ctx.switchToHttp().getRequest().user);