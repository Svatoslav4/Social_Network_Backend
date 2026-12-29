export class UserSummaryDto {
  _id!: string;
  username!: string;
  displayName!: string;
  avatarUrl!: string;
}

export class PublicUserDto extends UserSummaryDto {
  bio!: string;
}

export class UserProfileDto extends PublicUserDto {
  online!: boolean;
  lastSeen!: Date | null;
}

export class MeDto extends PublicUserDto {
  following!: string[];
  createdAt!: Date;
  updatedAt!: Date;
}
