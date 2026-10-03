import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ collection: 'accounts' })
export class Account {
  @Prop({ required: true, unique: true })
  accountId!: string;

  @Prop({ required: true })
  title!: string;

  @Prop({ required: true })
  firstName!: string;

  @Prop({ required: true })
  lastName!: string;

  @Prop({ required: true })
  email!: string;

  @Prop({ required: true })
  homePhone!: string;

  @Prop({ required: true })
  mobilePhone!: string;

  @Prop({ required: true })
  countryCode!: string;

  @Prop({ required: true })
  houseNumber!: string;

  @Prop({ required: true })
  street!: string;

  @Prop({ required: true })
  town!: string;

  @Prop({ required: true })
  postcode!: string;

  @Prop({ required: true })
  country!: string;

  @Prop({ required: true })
  membership!: string;

  @Prop({ required: true })
  accountType!: string;

  @Prop({ required: true })
  baseCurrency!: string;

  @Prop({ required: true })
  status!: string;

  @Prop({ required: true })
  currentBalance!: number;

  @Prop({ required: true })
  activelyInvested!: number;

  @Prop({ required: true })
  growthToDate!: number;

  @Prop({ required: true })
  projectedReturns!: number;

  @Prop({ required: true })
  availableCash!: number;

  @Prop({ required: true })
  signedIn!: boolean;

  @Prop({ required: true })
  passwordUpdated!: boolean;

  @Prop({ required: true, default: 1001 })
  nextDepositRef!: number;

  @Prop({ required: true, default: 1001 })
  nextWithdrawalRef!: number;
}

export type AccountDocument = HydratedDocument<Account>;
export const AccountSchema = SchemaFactory.createForClass(Account);

@Schema({ collection: 'banking' })
export class Banking {
  @Prop({ required: true })
  accountId!: string;

  @Prop({ required: true })
  bankName!: string;

  @Prop({ required: true })
  accountHolder!: string;

  @Prop({ required: true })
  accountNumberMasked!: string;

  @Prop({ required: true })
  sortCodeMasked!: string;

  @Prop({ required: true })
  currency!: string;
}

export type BankingDocument = HydratedDocument<Banking>;
export const BankingSchema = SchemaFactory.createForClass(Banking);

@Schema({ collection: 'investments' })
export class Investment {
  @Prop({ required: true })
  key!: string;

  @Prop({ required: true })
  name!: string;

  @Prop({ required: true })
  category!: string;

  @Prop({ required: true })
  mask!: string;

  @Prop({ required: true })
  invested!: number;

  @Prop({ required: true })
  currentValue!: number;

  @Prop({ required: true })
  weight!: number;

  @Prop({ required: true })
  profit!: number;

  @Prop({ required: true })
  profitLabel!: string;

  @Prop({ required: true })
  illustrative!: number;

  @Prop({ required: true })
  status!: string;
}

export type InvestmentDocument = HydratedDocument<Investment>;
export const InvestmentSchema = SchemaFactory.createForClass(Investment);

@Schema({ collection: 'transactions' })
export class Transaction {
  @Prop({ required: true, unique: true })
  reference!: string;

  @Prop({ required: true })
  title!: string;

  @Prop({ required: true })
  account!: string;

  @Prop({ required: true })
  investment!: string;

  @Prop({ required: true })
  dateLabel!: string;

  @Prop({ required: true })
  sortKey!: string;

  @Prop({ required: true })
  status!: string;

  @Prop({ required: true })
  amount!: number;

  @Prop({ required: true })
  method!: string;

  @Prop({ required: true })
  icon!: string;

  @Prop({ required: true })
  recent!: boolean;

  @Prop({ required: true })
  deposit!: boolean;

  @Prop({ required: true })
  funding!: boolean;
}

export type TransactionDocument = HydratedDocument<Transaction>;
export const TransactionSchema = SchemaFactory.createForClass(Transaction);

@Schema({ collection: 'documents' })
export class AccountDocumentRecord {
  @Prop({ required: true, unique: true })
  slug!: string;

  @Prop({ required: true })
  title!: string;

  @Prop({ required: true })
  subtitle!: string;

  @Prop({ required: true })
  category!: string;

  @Prop({ required: true })
  holder!: string;

  @Prop({ required: true })
  membership!: string;

  @Prop({ required: true })
  period!: string;
}

export type AccountDocumentRecordDocument = HydratedDocument<AccountDocumentRecord>;
export const AccountDocumentSchema = SchemaFactory.createForClass(AccountDocumentRecord);

@Schema({ collection: 'notifications' })
export class Notification {
  @Prop({ required: true, unique: true })
  key!: string;

  @Prop({ required: true })
  title!: string;

  @Prop({ required: true })
  body!: string;

  @Prop({ required: true })
  read!: boolean;

  @Prop({ required: true })
  href!: string;
}

export type NotificationDocument = HydratedDocument<Notification>;
export const NotificationSchema = SchemaFactory.createForClass(Notification);
