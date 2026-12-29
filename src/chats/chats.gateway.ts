import { UsePipes,ValidationPipe } from "@nestjs/common";
import {ConnectedSocket, MessageBody, OnGatewayConnection, OnGatewayDisconnect,SubscribeMessage, WebSocketGateway, WebSocketServer,} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PresenceService } from '../users/presence.service.js';
import { ChatsService } from './chats.service.js';
import { SendMessageDto } from './dto/chat.dto.js';

@WebSocketGateway({cors:{origin: true,credentials: true}})
export class ChatsGateway implements OnGatewayConnection,OnGatewayDisconnect {
    @WebSocketServer() server!: Server

    constructor(
        private readonly auth: JwtAuthGuard,
        private readonly chats: ChatsService,
        private readonly presence:PresenceService
    ) {}

      async handleConnection(client: Socket) {
        try {
            const token = client.handshake.auth?.token
            ?? String(client.handshake.headers.authorization ?? '').replace(/^Bearer /, '');
            const user = await this.auth.verify(token);
            client.data.userId = user.userId;
            await client.join(`user:${user.userId}`);
            await this.presence.connect(user.userId);
            this.server.emit('presence', { userId: user.userId, online: true });
        } catch {
            client.emit('error', { message: 'Unauthorized' });
            client.disconnect(true);
        }

    }

        async handleDisconnect(client: Socket) {
            const userId: string | undefined = client.data.userId;
            if(!userId) return 

            await this.presence.disconnect(userId)
            const { online } = await this.presence.status(userId)
            if(!online) this.server.emit('presence', {userId, online: false})
            
        }

        emitToMembers(memberIds: string[], event: string,payload: unknown) {
            memberIds.forEach((id) => this.server.to(`user:${id}`).emit(event, payload))
        }

    @SubscribeMessage('message:send')
    @UsePipes(new ValidationPipe({ whitelist: true }))
    async onSend(@ConnectedSocket() client: Socket, @MessageBody() body: SendMessageDto & { chatId: string }) {
        const { message, memberIds } = await this.chats.send(body.chatId, client.data.userId, body);
        this.emitToMembers(memberIds, 'message:new', message);
        return message;
    }

    @SubscribeMessage('typing')
    async onTyping(@ConnectedSocket() client: Socket, @MessageBody() body: { chatId: string }) {
    const chat = await this.chats.assertMember(body.chatId, client.data.userId);
        chat.members.map(String).filter((id) => id !== client.data.userId)
        .forEach((id) => this.server.to(`user:${id}`).emit('typing', { chatId: body.chatId, userId: client.data.userId }));
    } 

    @SubscribeMessage('message:read')
    async onRead(@ConnectedSocket() client: Socket, @MessageBody() body: { chatId: string }) {
        const memberIds = await this.chats.markRead(body.chatId, client.data.userId);
        this.emitToMembers(memberIds, 'message:read', { chatId: body.chatId, userId: client.data.userId });
    }
}