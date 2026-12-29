import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

@Schema({ timestamps: true })
export class Story {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true, index: true })
  author!: Types.ObjectId;

  @Prop({ required: true })
  mediaUrl!: string;

  @Prop({ enum: ['image', 'video'], default: 'image' })
  mediaType!: 'image' | 'video';

  @Prop({ default: '' })
  caption!: string;

  @Prop({ required: true })
  expiresAt!: Date;
}
export type StoryDocument = HydratedDocument<Story>;
export const StorySchema = SchemaFactory.createForClass(Story);
StorySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
StorySchema.index({ author: 1, createdAt: -1 });