import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

@Schema({ _id: false })
export class PostMedia {
  @Prop({ required: true })
  url!: string;

  @Prop({ type: String, enum: ['image', 'video'], default: 'image' })
  mediaType!: 'image' | 'video';
}
const PostMediaSchema = SchemaFactory.createForClass(PostMedia);

@Schema({ timestamps: true })
export class Post {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  author!: Types.ObjectId;

  @Prop({ default: '' })
  text!: string;

  @Prop({ type: [PostMediaSchema], default: [] })
  media!: PostMedia[];

  @Prop({ default: 0 })
  likesCount!: number;

  @Prop({ default: 0 })
  commentsCount!: number;

  createdAt!: Date;
}
export type PostDocument = HydratedDocument<Post>;
export const PostSchema = SchemaFactory.createForClass(Post);
PostSchema.index({ author: 1, _id: -1 });

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class PostLike {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Post', required: true })
  post!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  user!: Types.ObjectId;
}
export const PostLikeSchema = SchemaFactory.createForClass(PostLike);

PostLikeSchema.index({ post: 1, user: 1 }, { unique: true });
PostLikeSchema.index({ post: 1, _id: -1 });

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class Comment {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Post', required: true })
  post!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  author!: Types.ObjectId;

  @Prop({ required: true })
  text!: string;

  createdAt!: Date;
}
export const CommentSchema = SchemaFactory.createForClass(Comment);
CommentSchema.index({ post: 1, _id: -1 });