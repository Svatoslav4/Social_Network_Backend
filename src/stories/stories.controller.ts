import { Body, Controller, Delete, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { type AuthUser, CurrentUser } from '../common/current-user.decorator.js';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe.js';
import { StoriesService } from './stories.service.js';
import { CreateStoryDto } from './dto/create-story.dto.js';

@Controller('stories')
@UseGuards(JwtAuthGuard)
export class StoriesController {
  constructor(private readonly stories: StoriesService) {}

  @Post()
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateStoryDto) { return this.stories.create(u.userId, dto); }

  @Get('feed')
  feed(@CurrentUser() u: AuthUser) { return this.stories.feed(u.userId); }

  @Post(':id/view') @HttpCode(204)
  view(@CurrentUser() u: AuthUser, @Param('id', ParseObjectIdPipe) id: string) { return this.stories.view(id, u.userId); }

  @Get(':id/viewers')
  viewers(@CurrentUser() u: AuthUser, @Param('id', ParseObjectIdPipe) id: string) { return this.stories.viewers(id, u.userId); }

  @Delete(':id') @HttpCode(204)
  remove(@CurrentUser() u: AuthUser, @Param('id', ParseObjectIdPipe) id: string) { return this.stories.remove(id, u.userId); }
}