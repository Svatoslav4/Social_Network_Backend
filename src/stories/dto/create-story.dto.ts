import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateStoryDto {
  @IsString() @MaxLength(500) mediaUrl!: string;
  @IsOptional() @IsIn(['image', 'video']) mediaType?: 'image' | 'video';
  @IsOptional() @IsString() @MaxLength(200) caption?: string;
}