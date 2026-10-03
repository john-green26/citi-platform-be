import {
  Body,
  Controller,
  ForbiddenException,
  Post,
  Req,
  Res,
} from '@nestjs/common';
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
  register() {
    throw new ForbiddenException(
      'Registration is closed. An administrator creates client accounts.',
    );
  }

  @Public()
  @Post('login')
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const session = await this.auth.login(body.email, body.password);
    response.cookie(SESSION_COOKIE, session.token, sessionCookieOptions());
    return { signedIn: true, role: session.role };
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
