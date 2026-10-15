import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import { clientIp } from '../wealth/http';
import { Account } from '../wealth/schemas';
import { AuthService } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import { EmailChangeService } from './email-change.service';
import { MagicLinkService } from './magic-link.service';
import { MfaService } from './mfa.service';
import { PasswordResetService } from './password-reset.service';
import { Public } from './public.decorator';
import {
  ACCESS_COOKIE,
  accessCookieOptions,
  clearSessionCookieOptions,
  readSessionCookie,
  SESSION_COOKIE,
  sessionCookieOptions,
} from './session-cookie';

const CODE_RULE = { message: 'Enter the 6-digit code.' };

class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(72)
  password!: string;
}

class MfaLoginDto {
  @IsString()
  @Matches(/^[0-9a-f]{64}$/, {
    message: 'Sign in again to get a new challenge.',
  })
  challenge!: string;

  @IsString()
  @Matches(/^\d{6}$/, CODE_RULE)
  code!: string;
}

class ForgotPasswordDto {
  @IsEmail()
  email!: string;
}

class ResetPasswordDto {
  @IsString()
  @MaxLength(128)
  token!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(72)
  password!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(72)
  confirm!: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{6}$/, CODE_RULE)
  code?: string;
}

class MfaCodeDto {
  @IsString()
  @Matches(/^\d{6}$/, CODE_RULE)
  code!: string;
}

class MfaDisableDto extends MfaCodeDto {
  @IsString()
  @MinLength(1)
  @MaxLength(72)
  password!: string;
}

class EmailTokenDto {
  @IsString()
  @Matches(/^[0-9a-f]{64}$/, {
    message: 'This verification link is not valid.',
  })
  token!: string;
}

class MagicConsumeDto {
  @IsString()
  @MaxLength(256)
  token!: string;
}

class MagicRequestDto {
  @IsEmail()
  email!: string;
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly resets: PasswordResetService,
    private readonly mfa: MfaService,
    private readonly emailChanges: EmailChangeService,
    private readonly magicLinks: MagicLinkService,
  ) {}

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
    const result = await this.auth.login(body.email, body.password);
    if (result.kind === 'mfa') {
      const challenge = await this.mfa.openChallenge(result.accountId);
      return {
        signedIn: false,
        mfaRequired: true,
        method: 'totp',
        challenge,
        message: 'Enter the 6-digit code from your authenticator app.',
      };
    }
    response.cookie(SESSION_COOKIE, result.token, sessionCookieOptions());
    return { signedIn: true, role: result.role };
  }

  @Public()
  @Post('login/mfa')
  async loginWithCode(
    @Body() body: MfaLoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const accountId = await this.mfa.completeChallenge(
      body.challenge,
      body.code,
    );
    const session = await this.auth.signInVerified(accountId);
    response.cookie(SESSION_COOKIE, session.token, sessionCookieOptions());
    return { signedIn: true, role: session.role };
  }

  @Public()
  @Post('forgot-password')
  forgotPassword(@Body() body: ForgotPasswordDto, @Req() request: Request) {
    return this.resets.request(body.email, clientIp(request));
  }

  @Public()
  @Get('reset-password/:token')
  validateReset(@Param('token') token: string) {
    return this.resets.validate(token);
  }

  @Public()
  @Post('reset-password')
  resetPassword(@Body() body: ResetPasswordDto, @Req() request: Request) {
    return this.resets.complete({
      token: body.token,
      password: body.password,
      confirm: body.confirm,
      code: body.code,
      ip: clientIp(request),
    });
  }

  @Get('mfa')
  mfaStatus(@CurrentUser() user: Account) {
    return this.mfa.statusFor(user.accountId);
  }

  @Post('mfa/enroll')
  enrol(@CurrentUser() user: Account) {
    return this.mfa.beginEnrolment(user.accountId);
  }

  @Post('mfa/verify')
  confirmEnrolment(
    @CurrentUser() user: Account,
    @Body() body: MfaCodeDto,
    @Req() request: Request,
  ) {
    return this.mfa.confirmEnrolment(
      user.accountId,
      body.code,
      clientIp(request),
    );
  }

  @Post('mfa/disable')
  disableMfa(
    @CurrentUser() user: Account,
    @Body() body: MfaDisableDto,
    @Req() request: Request,
  ) {
    return this.mfa.disable(
      user.accountId,
      body.password,
      body.code,
      clientIp(request),
    );
  }

  @Public()
  @Get('email/confirm/:token')
  validateEmail(@Param('token') token: string) {
    return this.emailChanges.validate(token);
  }

  @Public()
  @Post('email/confirm')
  confirmEmail(@Body() body: EmailTokenDto, @Req() request: Request) {
    return this.emailChanges.confirm(body.token, clientIp(request));
  }

  @Post('sessions/revoke-others')
  revokeOtherSessions(@CurrentUser() user: Account, @Req() request: Request) {
    return this.auth.revokeOtherSessions(
      user.accountId,
      readSessionCookie(request.cookies),
      clientIp(request),
    );
  }

  @Public()
  @Post('magic/consume')
  @HttpCode(HttpStatus.OK)
  async consumeMagicLink(
    @Body() body: MagicConsumeDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.magicLinks.consume(body.token, clientIp(request));
    response.cookie(
      ACCESS_COOKIE,
      randomBytes(32).toString('hex'),
      accessCookieOptions(),
    );
    return { ok: true };
  }

  @Public()
  @Post('magic/request')
  @HttpCode(HttpStatus.OK)
  requestMagicLink(@Body() body: MagicRequestDto, @Req() request: Request) {
    return this.magicLinks.request(body.email, clientIp(request));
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
