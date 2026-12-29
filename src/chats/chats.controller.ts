import { Body, Controller, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CurrentUser, type AuthUser } from '../common/current-user.decorator.js';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe.js';
import { ChatsService } from './chats.service.js';
import { ChatsGateway } from './chats.gateway.js';
import { OpenChatDto, SendMessageDto } from './dto/chat.dto.js';

@Controller('chats')
@UseGuards(JwtAuthGuard)
export class ChatsController {
  constructor(private readonly chats: ChatsService, private readonly gateway: ChatsGateway) {}

  @Get()
  list(@CurrentUser() u: AuthUser) { return this.chats.list(u.userId); }

  @Post()
  open(@CurrentUser() u: AuthUser, @Body() dto: OpenChatDto) { return this.chats.openDirect(u.userId, dto.userId); }

  @Get(':id/messages')
  history(@CurrentUser() u: AuthUser, @Param('id', ParseObjectIdPipe) id: string,
          @Query('before') before?: string, @Query('limit') limit?: string) {
    return this.chats.history(id, u.userId, before, limit ? Number(limit) : undefined);
  }

  @Post(':id/messages')
  async send(@CurrentUser() u: AuthUser, @Param('id', ParseObjectIdPipe) id: string, @Body() dto: SendMessageDto) {
    const { message, memberIds } = await this.chats.send(id, u.userId, dto);
    this.gateway.emitToMembers(memberIds, 'message:new', message);
    return message;
  }

  @Post(':id/read') @HttpCode(204)
  async read(@CurrentUser() u: AuthUser, @Param('id', ParseObjectIdPipe) id: string) {
    const memberIds = await this.chats.markRead(id, u.userId);
    this.gateway.emitToMembers(memberIds, 'message:read', { chatId: id, userId: u.userId });
  }
}