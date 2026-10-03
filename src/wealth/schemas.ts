import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ collection: 'accounts' })
export class Account {
  @Prop({ required: true, unique: true })
  accountId!: string;

  @Prop({ required: true, unique: true })
  email!: string;

  @Prop({ required: true, select: false })
  passwordHash!: string;

  @Prop({ default: '' })
  title!: string;

  @Prop({ required: true })
  firstName!: string;

  @Prop({ default: '' })
  lastName!: string;

  @Prop({ default: '' })
  homePhone!: string;

  @Prop({ default: '' })
  mobilePhone!: string;

  @Prop({ default: '+44' })
  countryCode!: string;

  @Prop({ default: '' })
  houseNumber!: string;

  @Prop({ default: '' })
  street!: string;

  @Prop({ default: '' })
  town!: string;

  @Prop({ default: '' })
  postcode!: string;

  @Prop({ default: '' })
  country!: string;

  @Prop({ required: true })
  membership!: string;

  @Prop({ required: true })
  accountType!: string;

  @Prop({ required: true })
  baseCurrency!: string;

  @Prop({ required: true })
  status!: string;

  @Prop({ required: true, default: 0 })
  availableCash!: number;

  @Prop({ required: true, default: false })
  passwordUpdated!: boolean;

  @Prop({ required: true, default: 1001 })
  nextDepositRef!: number;

  @Prop({ required: true, default: 1001 })
  nextWithdrawalRef!: number;

  @Prop({ required: true, default: 1001 })
  nextTransferRef!: number;
}

export type AccountDocument = HydratedDocument<Account>;
export const AccountSchema = SchemaFactory.createForClass(Account);

@Schema({ collection: 'sessions' })
export class Session {
  @Prop({ required: true, unique: true })
  token!: string;

  @Prop({ required: true, index: true })
  accountId!: string;

  @Prop({ required: true })
  expiresAt!: Date;
}

export type SessionDocument = HydratedDocument<Session>;
export const SessionSchema = SchemaFactory.createForClass(Session);
SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

@Schema({ collection: 'banking' })
export class Banking {
  @Prop({ required: true, unique: true })
  accountId!: string;

  @Prop({ default: '' })
  bankName!: string;

  @Prop({ default: '' })
  accountHolder!: string;

  @Prop({ default: '' })
  accountNumberMasked!: string;

  @Prop({ default: '' })
  sortCodeMasked!: string;

  @Prop({ required: true })
  currency!: string;
}

export type BankingDocument = HydratedDocument<Banking>;
export const BankingSchema = SchemaFactory.createForClass(Banking);

@Schema({ collection: 'investments' })
export class Investment {
  @Prop({ required: true, index: true })
  accountId!: string;

  @Prop({ required: true })
  key!: string;

  @Prop({ required: true })
  name!: string;

  @Prop({ required: true })
  category!: string;

  @Prop({ required: true })
  mask!: string;

  @Prop({ required: true, default: 0 })
  invested!: number;

  @Prop({ required: true, default: 0 })
  currentValue!: number;

  @Prop({ required: true, default: 0 })
  profit!: number;

  @Prop({ required: true })
  profitLabel!: string;

  @Prop({ required: true })
  status!: string;
}

export type InvestmentDocument = HydratedDocument<Investment>;
export const InvestmentSchema = SchemaFactory.createForClass(Investment);
InvestmentSchema.index({ accountId: 1, key: 1 }, { unique: true });

@Schema({ collection: 'transactions', timestamps: true })
export class Transaction {
  @Prop({ required: true, index: true })
  accountId!: string;

  @Prop({ required: true })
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
  balanceAfter!: number;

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
TransactionSchema.index({ accountId: 1, reference: 1 }, { unique: true });

@Schema({ collection: 'documents' })
export class AccountDocumentRecord {
  @Prop({ required: true, index: true })
  accountId!: string;

  @Prop({ required: true })
  slug!: string;

  @Prop({ required: true })
  title!: string;

  @Prop({ required: true })
  subtitle!: string;

  @Prop({ required: true })
  category!: string;

  @Prop({ required: true })
  period!: string;
}

export type AccountDocumentRecordDocument =
  HydratedDocument<AccountDocumentRecord>;
export const AccountDocumentSchema = SchemaFactory.createForClass(
  AccountDocumentRecord,
);
AccountDocumentSchema.index({ accountId: 1, slug: 1 }, { unique: true });

@Schema({ collection: 'notifications', timestamps: true })
export class Notification {
  @Prop({ required: true, index: true })
  accountId!: string;

  @Prop({ required: true })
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
NotificationSchema.index({ accountId: 1, key: 1 }, { unique: true });
