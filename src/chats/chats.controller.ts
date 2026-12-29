import { Body, Controller, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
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
import { ChatsService } from './chats.service.js';
import { ChatsGateway } from './chats.gateway.js';
import { OpenChatDto, SendMessageDto } from './dto/chat.dto.js';
import { ChatDto, MessageDto } from './dto/chat-response.dto.js';

@ApiTags('Chats')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Токен відсутній або недійсний' })
@Controller('chats')
@UseGuards(JwtAuthGuard)
export class ChatsController {
  constructor(private readonly chats: ChatsService, private readonly gateway: ChatsGateway) {}

  @ApiOperation({ summary: 'Мої чати' })
  @ApiOkResponse({ type: [ChatDto] })
  @Get()
  list(@CurrentUser() u: AuthUser) { return this.chats.list(u.userId); }

  @ApiOperation({ summary: 'Відкрити особистий чат або отримати наявний' })
  @ApiCreatedResponse({ type: ChatDto })
  @ApiBadRequestResponse({ description: 'Некоректні дані або чат із собою' })
  @ApiNotFoundResponse({ description: 'Користувача не знайдено' })
  @Post()
  open(@CurrentUser() u: AuthUser, @Body() dto: OpenChatDto) { return this.chats.openDirect(u.userId, dto.userId); }

  @ApiOperation({ summary: 'Історія повідомлень, від новіших до старіших' })
  @ApiQuery({ name: 'before', type: String, required: false, description: 'id повідомлення, старіші за яке повернути' })
  @ApiQuery({ name: 'limit', type: Number, required: false, description: 'Типово 30, максимум 100' })
  @ApiOkResponse({ type: [MessageDto] })
  @ApiBadRequestResponse({ description: 'Некоректний id' })
  @ApiForbiddenResponse({ description: 'Ви не учасник чату' })
  @ApiNotFoundResponse({ description: 'Чат не знайдено' })
  @Get(':id/messages')
  history(@CurrentUser() u: AuthUser, @Param('id', ParseObjectIdPipe) id: string,
          @Query('before') before?: string, @Query('limit') limit?: string) {
    return this.chats.history(id, u.userId, before, limit ? Number(limit) : undefined);
  }

  @ApiOperation({ summary: 'Надіслати повідомлення' })
  @ApiCreatedResponse({ type: MessageDto })
  @ApiBadRequestResponse({ description: 'Некоректні дані запиту' })
  @ApiForbiddenResponse({ description: 'Ви не учасник чату' })
  @ApiNotFoundResponse({ description: 'Чат не знайдено' })
  @Post(':id/messages')
  async send(@CurrentUser() u: AuthUser, @Param('id', ParseObjectIdPipe) id: string, @Body() dto: SendMessageDto) {
    const { message, memberIds } = await this.chats.send(id, u.userId, dto);
    this.gateway.emitToMembers(memberIds, 'message:new', message);
    return message;
  }

  @ApiOperation({ summary: 'Позначити повідомлення прочитаними' })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ description: 'Некоректний id' })
  @ApiForbiddenResponse({ description: 'Ви не учасник чату' })
  @ApiNotFoundResponse({ description: 'Чат не знайдено' })
  @Post(':id/read') @HttpCode(204)
  async read(@CurrentUser() u: AuthUser, @Param('id', ParseObjectIdPipe) id: string) {
    const memberIds = await this.chats.markRead(id, u.userId);
    this.gateway.emitToMembers(memberIds, 'message:read', { chatId: id, userId: u.userId });
  }
}