import { UserSummaryDto } from '../../users/dto/user-response.dto.js';

export class StoryBaseDto {
  _id!: string;
  mediaUrl!: string;
  mediaType!: 'image' | 'video';
  caption!: string;
  expiresAt!: Date;
  createdAt!: Date;
  updatedAt!: Date;
}

export class StoryDto extends StoryBaseDto {
  author!: string;
}

export class FeedStoryDto extends StoryBaseDto {
  viewed!: boolean;
}

export class FeedGroupDto {
  author!: UserSummaryDto;
  stories!: FeedStoryDto[];
  allViewed!: boolean;
}

export class StoryViewerDto {
  userId!: string;
  viewedAt!: Date;
}

export class StoryViewersDto {
  count!: number;
  viewers!: StoryViewerDto[];
}
