import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Story, StorySchema } from './stories.schema.js';
import { StoriesService } from './stories.service.js';
import { StoriesController } from './stories.controller.js';
import { UsersModule } from '../users/users.module.js';

@Module({
  imports: [MongooseModule.forFeature([{ name: Story.name, schema: StorySchema }]), UsersModule],
  controllers: [StoriesController],
  providers: [StoriesService],
})
export class StoriesModule {}