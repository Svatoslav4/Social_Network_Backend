import { UploadsModule } from './uploads/updloads.module.js';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { RedisModule } from './redis/redis.module.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { ChatsModule } from './chats/chats.module.js';
import { StoriesModule } from './stories/stories.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({ uri: cfg.getOrThrow<string>('MONGO_URI') }),
    }),
    RedisModule,
    AuthModule,
    UsersModule,
    ChatsModule,
    StoriesModule,
    UploadsModule
  ],
})
export class AppModule {}