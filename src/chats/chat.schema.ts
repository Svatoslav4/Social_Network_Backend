import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

@Schema({ timestamps: true })
export class Chat {
  @Prop({ type: [{ type: MongooseSchema.Types.ObjectId, ref: 'User' }], required: true, index: true })
  members!: Types.ObjectId[];
  
  @Prop({ unique: true, sparse: true })
  directKey?: string;

  @Prop({ type: Object, default: null })
  lastMessage!: { text: string; sender: Types.ObjectId; createdAt: Date } | null;
}
export type ChatDocument = HydratedDocument<Chat>;
export const ChatSchema = SchemaFactory.createForClass(Chat);
ChatSchema.index({ members: 1, updatedAt: -1 });

@Schema({ timestamps: true })
export class Message {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Chat', required: true })
  chat!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  sender!: Types.ObjectId;

  @Prop({ default: '' })
  text!: string;

  @Prop({ default: '' })
  mediaUrl!: string;

  @Prop({ type: [{ type: MongooseSchema.Types.ObjectId, ref: 'User' }], default: [] })
  readBy!: Types.ObjectId[];

  createdAt!: Date;
}
export type MessageDocument = HydratedDocument<Message>;
export const MessageSchema = SchemaFactory.createForClass(Message);
MessageSchema.index({ chat: 1, _id: -1 });