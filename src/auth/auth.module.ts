import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Account,
  AccountDocumentRecord,
  AccountDocumentSchema,
  AccountSchema,
  AuditLog,
  AuditLogSchema,
  Banking,
  BankingSchema,
  EmailChange,
  EmailChangeSchema,
  Investment,
  InvestmentSchema,
  MfaChallenge,
  MfaChallengeSchema,
  Notification,
  NotificationSchema,
  MagicLink,
  MagicLinkSchema,
  PasswordReset,
  PasswordResetSchema,
  Session,
  SessionSchema,
} from '../wealth/schemas';
import { AdminNotifyService } from './admin-notify.service';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { EmailChangeService } from './email-change.service';
import { MagicLinkService } from './magic-link.service';
import { MailService } from './mail.service';
import { MfaService } from './mfa.service';
import { PasswordResetService } from './password-reset.service';
import { RateLimitModule } from './rate-limit.module';

@Module({
  imports: [
    RateLimitModule,
    MongooseModule.forFeature([
      { name: Account.name, schema: AccountSchema },
      { name: Session.name, schema: SessionSchema },
      { name: Banking.name, schema: BankingSchema },
      { name: Investment.name, schema: InvestmentSchema },
      { name: AccountDocumentRecord.name, schema: AccountDocumentSchema },
      { name: AuditLog.name, schema: AuditLogSchema },
      { name: PasswordReset.name, schema: PasswordResetSchema },
      { name: MagicLink.name, schema: MagicLinkSchema },
      { name: MfaChallenge.name, schema: MfaChallengeSchema },
      { name: EmailChange.name, schema: EmailChangeSchema },
      { name: Notification.name, schema: NotificationSchema },
    ]),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    MagicLinkService,
    MailService,
    MfaService,
    PasswordResetService,
    EmailChangeService,
    AdminNotifyService,
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [
    AuthService,
    MagicLinkService,
    MfaService,
    MailService,
    EmailChangeService,
    AdminNotifyService,
  ],
})
export class AuthModule {}
