import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { KycController } from './kyc.controller';
import { KycService } from './kyc.service';
import {
  Account,
  AccountDocumentRecord,
  AccountDocumentSchema,
  AccountSchema,
  AuditLog,
  AuditLogSchema,
  Banking,
  BankingSchema,
  Bond,
  BondHolding,
  BondHoldingSchema,
  BondSchema,
  Investment,
  InvestmentSchema,
  KycDocument,
  KycDocumentSchema,
  Notification,
  NotificationSchema,
  Stock,
  StockHolding,
  StockHoldingSchema,
  StockSchema,
  Transaction,
  TransactionSchema,
} from './schemas';
import { WealthController } from './wealth.controller';
import { WealthService } from './wealth.service';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: Account.name, schema: AccountSchema },
      { name: Banking.name, schema: BankingSchema },
      { name: Investment.name, schema: InvestmentSchema },
      { name: Transaction.name, schema: TransactionSchema },
      { name: AccountDocumentRecord.name, schema: AccountDocumentSchema },
      { name: Notification.name, schema: NotificationSchema },
      { name: Bond.name, schema: BondSchema },
      { name: BondHolding.name, schema: BondHoldingSchema },
      { name: Stock.name, schema: StockSchema },
      { name: StockHolding.name, schema: StockHoldingSchema },
      { name: AuditLog.name, schema: AuditLogSchema },
      { name: KycDocument.name, schema: KycDocumentSchema },
    ]),
  ],
  controllers: [WealthController, AdminController, KycController],
  providers: [WealthService, AdminService, KycService],
})
export class WealthModule {}
