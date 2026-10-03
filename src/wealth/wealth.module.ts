import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Account,
  AccountDocumentRecord,
  AccountDocumentSchema,
  AccountSchema,
  Banking,
  BankingSchema,
  Investment,
  InvestmentSchema,
  Notification,
  NotificationSchema,
  Transaction,
  TransactionSchema,
} from './schemas';
import { WealthController } from './wealth.controller';
import { WealthService } from './wealth.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Account.name, schema: AccountSchema },
      { name: Banking.name, schema: BankingSchema },
      { name: Investment.name, schema: InvestmentSchema },
      { name: Transaction.name, schema: TransactionSchema },
      { name: AccountDocumentRecord.name, schema: AccountDocumentSchema },
      { name: Notification.name, schema: NotificationSchema },
    ]),
  ],
  controllers: [WealthController],
  providers: [WealthService],
})
export class WealthModule {}
