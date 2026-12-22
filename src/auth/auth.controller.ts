import { Body, Controller,HttpCode,Post,UseGuards } from '@nestjs/common'
import { AuthService } from './auth.service.js'
import { LoginDto, RefreshDto, RegisterDto } from './dto/auth.dto.js'
import { JwtAuthGuard } from './jwt-auth.guard.js'
import { CurrentUser, type AuthUser } from '../common/current-user.decorator.js'

@Controller('auth')
export class AuthController {
    constructor(private readonly auth: AuthService) {}

    @Post('register')
    register(@Body() dto: RegisterDto) { return this.auth.register(dto)}

    @Post('login') @HttpCode(200)
    login(@Body() dto: LoginDto) { return this.auth.login(dto)}

    @Post('refresh') @HttpCode(200)
    refresh(@Body() dto: RefreshDto) { return this.auth.refresh(dto.refreshToken); }

    @Post('logout') @HttpCode(204) @UseGuards(JwtAuthGuard)
    async logout(@CurrentUser() u: AuthUser) { await this.auth.logout(u.sid); }

    @Post('logout-all') @HttpCode(204) @UseGuards(JwtAuthGuard)
    async logoutAll(@CurrentUser() u: AuthUser) { await this.auth.logoutAll(u.userId); }
}