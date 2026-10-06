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
  Investment,
  InvestmentSchema,
  Session,
  SessionSchema,
} from '../wealth/schemas';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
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
    ]),
  ],
  controllers: [AuthController],
  providers: [AuthService, { provide: APP_GUARD, useClass: AuthGuard }],
  exports: [AuthService],
})
export class AuthModule {}
