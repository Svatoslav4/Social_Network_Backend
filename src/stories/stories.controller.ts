import { Body, Controller, Delete, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { type AuthUser, CurrentUser } from '../common/current-user.decorator.js';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe.js';
import { StoriesService } from './stories.service.js';
import { CreateStoryDto } from './dto/create-story.dto.js';
import { FeedGroupDto, StoryDto, StoryViewersDto } from './dto/story-response.dto.js';

@ApiTags('Stories')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Токен відсутній або недійсний' })
@Controller('stories')
@UseGuards(JwtAuthGuard)
export class StoriesController {
  constructor(private readonly stories: StoriesService) {}

  @ApiOperation({ summary: 'Створити сторіс на 24 години' })
  @ApiCreatedResponse({ type: StoryDto })
  @ApiBadRequestResponse({ description: 'Некоректні дані запиту' })
  @Post()
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateStoryDto) { return this.stories.create(u.userId, dto); }

  @ApiOperation({ summary: 'Стрічка сторіс: мої та підписок, згруповані за автором' })
  @ApiOkResponse({ type: [FeedGroupDto] })
  @Get('feed')
  feed(@CurrentUser() u: AuthUser) { return this.stories.feed(u.userId); }

  @ApiOperation({ summary: 'Позначити сторіс переглянутою' })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ description: 'Некоректний id' })
  @ApiNotFoundResponse({ description: 'Сторіс не знайдено' })
  @Post(':id/view') @HttpCode(204)
  view(@CurrentUser() u: AuthUser, @Param('id', ParseObjectIdPipe) id: string) { return this.stories.view(id, u.userId); }

  @ApiOperation({ summary: 'Хто переглянув сторіс (лише для автора)' })
  @ApiOkResponse({ type: StoryViewersDto })
  @ApiBadRequestResponse({ description: 'Некоректний id' })
  @ApiForbiddenResponse({ description: 'Ви не автор сторіс' })
  @ApiNotFoundResponse({ description: 'Сторіс не знайдено' })
  @Get(':id/viewers')
  viewers(@CurrentUser() u: AuthUser, @Param('id', ParseObjectIdPipe) id: string) { return this.stories.viewers(id, u.userId); }

  @ApiOperation({ summary: 'Видалити свою сторіс' })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ description: 'Некоректний id' })
  @ApiNotFoundResponse({ description: 'Сторіс не знайдено' })
  @Delete(':id') @HttpCode(204)
  remove(@CurrentUser() u: AuthUser, @Param('id', ParseObjectIdPipe) id: string) { return this.stories.remove(id, u.userId); }
}