import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @Matches(/^[a-zA-Z0-9_.]{3,30}$/, {
    message: 'username: 3-30 символів, латиниця, цифри, _ або .',
  })
  username!: string;
  @IsString() @MinLength(6) @MaxLength(100) password!: string;
  @IsOptional() @IsString() @MaxLength(50) displayName?: string;
}

export class LoginDto {
  @IsString() @IsNotEmpty() username!: string;
  @IsString() @IsNotEmpty() password!: string;
}

export class RefreshDto {
  @IsString() @IsNotEmpty() refreshToken!: string;
}
