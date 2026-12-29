export class TokensDto {
  accessToken!: string;
  refreshToken!: string;
}

export class AuthResponseDto extends TokensDto {
  userId!: string;
}
