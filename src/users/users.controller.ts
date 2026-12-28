import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CurrentUser, type AuthUser } from '../common/current-user.decorator.js';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { UsersService } from './users.service.js';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  me(@CurrentUser() u: AuthUser) { return this.users.me(u.userId); }

  @Patch('me')
  update(@CurrentUser() u: AuthUser, @Body() dto: UpdateProfileDto) { return this.users.updateMe(u.userId, dto); }

  @Get('search')
  search(@Query('q') q = '') { return q.trim() ? this.users.search(q.trim()) : []; }

  @Get(':id')
  byId(@Param('id', ParseObjectIdPipe) id: string) { return this.users.byId(id); }

  @Post(':id/follow') @HttpCode(204)
  follow(@CurrentUser() u: AuthUser, @Param('id', ParseObjectIdPipe) id: string) { return this.users.follow(u.userId, id); }

  @Delete(':id/follow') @HttpCode(204)
  unfollow(@CurrentUser() u: AuthUser, @Param('id', ParseObjectIdPipe) id: string) { return this.users.unfollow(u.userId, id); }
}