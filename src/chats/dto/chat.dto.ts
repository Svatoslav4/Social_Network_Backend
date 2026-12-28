import { IsMongoId, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';

export class OpenChatDto {
  @IsMongoId() userId!: string;
}

export class SendMessageDto {
  @ValidateIf((o) => !o.mediaUrl) @IsString() @MaxLength(4000)
  text?: string;

  @IsOptional() @IsString() @MaxLength(500)
  mediaUrl?: string;
}