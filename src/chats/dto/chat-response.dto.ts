import { UserSummaryDto } from '../../users/dto/user-response.dto.js';

export class LastMessageDto {
  text!: string;
  sender!: string;
  createdAt!: Date;
}

export class ChatDto {
  _id!: string;
  members!: UserSummaryDto[];
  directKey?: string;
  lastMessage!: LastMessageDto | null;
  createdAt!: Date;
  updatedAt!: Date;
}

export class MessageDto {
  _id!: string;
  chat!: string;
  sender!: string;
  text!: string;
  mediaUrl!: string;
  readBy!: string[];
  createdAt!: Date;
  updatedAt!: Date;
}
