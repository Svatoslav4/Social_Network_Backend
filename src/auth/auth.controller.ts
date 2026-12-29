import { Body, Controller,HttpCode,Post,UseGuards } from '@nestjs/common'
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger'
import { AuthService } from './auth.service.js'
import { LoginDto, RefreshDto, RegisterDto } from './dto/auth.dto.js'
import { JwtAuthGuard } from './jwt-auth.guard.js'
import { CurrentUser, type AuthUser } from '../common/current-user.decorator.js'
import { AuthResponseDto, TokensDto } from './dto/auth-response.dto.js'

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
    constructor(private readonly auth: AuthService) {}

    @ApiOperation({ summary: 'Реєстрація' })
    @ApiCreatedResponse({ type: AuthResponseDto })
    @ApiBadRequestResponse({ description: 'Некоректні дані запиту' })
    @ApiConflictResponse({ description: 'Username вже зайнятий' })
    @Post('register')
    register(@Body() dto: RegisterDto) { return this.auth.register(dto)}

    @ApiOperation({ summary: 'Вхід' })
    @ApiOkResponse({ type: AuthResponseDto })
    @ApiBadRequestResponse({ description: 'Некоректні дані запиту' })
    @ApiUnauthorizedResponse({ description: 'Невірний логін або пароль' })
    @ApiTooManyRequestsResponse({ description: 'Забагато спроб входу' })
    @Post('login') @HttpCode(200)
    login(@Body() dto: LoginDto) { return this.auth.login(dto)}

    @ApiOperation({ summary: 'Оновити пару токенів' })
    @ApiOkResponse({ type: TokensDto })
    @ApiBadRequestResponse({ description: 'Некоректні дані запиту' })
    @ApiUnauthorizedResponse({ description: 'Сесія недійсна' })
    @Post('refresh') @HttpCode(200)
    refresh(@Body() dto: RefreshDto) { return this.auth.refresh(dto.refreshToken); }

    @ApiOperation({ summary: 'Вийти з поточної сесії' })
    @ApiBearerAuth()
    @ApiNoContentResponse()
    @ApiUnauthorizedResponse({ description: 'Токен відсутній або недійсний' })
    @Post('logout') @HttpCode(204) @UseGuards(JwtAuthGuard)
    async logout(@CurrentUser() u: AuthUser) { await this.auth.logout(u.sid); }

    @ApiOperation({ summary: 'Вийти з усіх сесій' })
    @ApiBearerAuth()
    @ApiNoContentResponse()
    @ApiUnauthorizedResponse({ description: 'Токен відсутній або недійсний' })
    @Post('logout-all') @HttpCode(204) @UseGuards(JwtAuthGuard)
    async logoutAll(@CurrentUser() u: AuthUser) { await this.auth.logoutAll(u.userId); }
}