import { Body, Controller, Post, Req, Res } from '@nestjs/common';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { Public } from './public.decorator';
import {
  clearSessionCookieOptions,
  readSessionCookie,
  SESSION_COOKIE,
  sessionCookieOptions,
} from './session-cookie';

class RegisterDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password!: string;
}

class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(72)
  password!: string;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('register')
  async register(
    @Body() body: RegisterDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const token = await this.auth.register(
      body.name,
      body.email,
      body.password,
    );
    response.cookie(SESSION_COOKIE, token, sessionCookieOptions());
    return { signedIn: true };
  }

  @Public()
  @Post('login')
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const token = await this.auth.login(body.email, body.password);
    response.cookie(SESSION_COOKIE, token, sessionCookieOptions());
    return { signedIn: true };
  }

  @Public()
  @Post('logout')
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const token = readSessionCookie(request.cookies);
    await this.auth.logout(typeof token === 'string' ? token : undefined);
    response.clearCookie(SESSION_COOKIE, clearSessionCookieOptions());
    return { signedIn: false };
  }
}
