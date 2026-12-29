import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CurrentUser, type AuthUser } from '../common/current-user.decorator.js';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { UsersService } from './users.service.js';
import { MeDto, PublicUserDto, UserProfileDto } from './dto/user-response.dto.js';

@ApiTags('Users')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Токен відсутній або недійсний' })
@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @ApiOperation({ summary: 'Мій профіль' })
  @ApiOkResponse({ type: MeDto })
  @ApiNotFoundResponse({ description: 'Користувача не знайдено' })
  @Get('me')
  me(@CurrentUser() u: AuthUser) { return this.users.me(u.userId); }

  @ApiOperation({ summary: 'Оновити мій профіль' })
  @ApiOkResponse({ type: MeDto })
  @ApiBadRequestResponse({ description: 'Некоректні дані запиту' })
  @Patch('me')
  update(@CurrentUser() u: AuthUser, @Body() dto: UpdateProfileDto) { return this.users.updateMe(u.userId, dto); }

  @ApiOperation({ summary: 'Пошук користувачів за username або іменем' })
  @ApiQuery({ name: 'q', type: String, required: false })
  @ApiOkResponse({ type: [PublicUserDto] })
  @Get('search')
  search(@Query('q') q = '') { return q.trim() ? this.users.search(q.trim()) : []; }

  @ApiOperation({ summary: 'Профіль користувача зі статусом онлайн' })
  @ApiOkResponse({ type: UserProfileDto })
  @ApiBadRequestResponse({ description: 'Некоректний id' })
  @ApiNotFoundResponse({ description: 'Користувача не знайдено' })
  @Get(':id')
  byId(@Param('id', ParseObjectIdPipe) id: string) { return this.users.byId(id); }

  @ApiOperation({ summary: 'Підписатися' })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ description: 'Некоректний id або підписка на себе' })
  @ApiNotFoundResponse({ description: 'Користувача не знайдено' })
  @Post(':id/follow') @HttpCode(204)
  follow(@CurrentUser() u: AuthUser, @Param('id', ParseObjectIdPipe) id: string) { return this.users.follow(u.userId, id); }

  @ApiOperation({ summary: 'Відписатися' })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ description: 'Некоректний id' })
  @Delete(':id/follow') @HttpCode(204)
  unfollow(@CurrentUser() u: AuthUser, @Param('id', ParseObjectIdPipe) id: string) { return this.users.unfollow(u.userId, id); }
}