import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Chat, Message } from './chat.schema.js';
import { SendMessageDto } from './dto/chat.dto.js';
import { User } from '../users/users.schema.js';

@Injectable()
export class ChatsService {
  constructor(
    @InjectModel(Chat.name) private readonly chats: Model<Chat>,
    @InjectModel(Message.name) private readonly messages: Model<Message>,
    @InjectModel(User.name) private readonly users: Model<User>,
  ) {}

  async openDirect(userId: string, otherId: string) {
    if (userId === otherId) throw new BadRequestException('Не можна написати самому собі');
    if (!(await this.users.exists({ _id: otherId }))) throw new NotFoundException('Користувача не знайдено');
    const directKey = [userId, otherId].sort().join(':');
    return this.chats
      .findOneAndUpdate(
        { directKey },
        { $setOnInsert: { directKey, members: [userId, otherId].map((id) => new Types.ObjectId(id)) } },
        { upsert: true, new: true },
      )
      .populate('members', 'username displayName avatarUrl')
      .lean();
  }

  list(userId: string) {
    return this.chats.find({ members: userId }).sort({ updatedAt: -1 })
      .populate('members', 'username displayName avatarUrl').lean();
  }

  async assertMember(chatId: string, userId: string) {
    const chat = await this.chats.findById(chatId).select('members').lean();
    if (!chat) throw new NotFoundException('Чат не знайдено');
    if (!chat.members.some((m) => m.equals(userId))) throw new ForbiddenException();
    return chat;
  }

  async history(chatId: string, userId: string, before?: string, limit = 30) {
    await this.assertMember(chatId, userId);
    const filter: Record<string, unknown> = { chat: chatId };
    if (before && Types.ObjectId.isValid(before)) filter._id = { $lt: new Types.ObjectId(before) };
    return this.messages.find(filter).sort({ _id: -1 }).limit(Math.min(limit, 100)).lean();
  }

  async send(chatId: string, userId: string, dto: SendMessageDto) {
    const chat = await this.assertMember(chatId, userId);
    const msg = await this.messages.create({
      chat: chatId, sender: userId,
      text: dto.text?.trim() ?? '', mediaUrl: dto.mediaUrl ?? '', readBy: [userId],
    });
    await this.chats.updateOne(
      { _id: chatId },
      { lastMessage: { text: msg.text || '📎 медіа', sender: msg.sender, createdAt: msg.createdAt } },
    );
    return { message: msg.toObject(), memberIds: chat.members.map(String) };
  }

  async markRead(chatId: string, userId: string) {
    const chat = await this.assertMember(chatId, userId);
    await this.messages.updateMany({ chat: chatId, readBy: { $ne: userId } }, { $addToSet: { readBy: userId } });
    return chat.members.map(String);
  }
}