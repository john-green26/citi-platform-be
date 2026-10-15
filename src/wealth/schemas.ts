import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { minorUnits, MONEY_COLLECTIONS } from './money';

@Schema({ collection: 'accounts' })
export class Account {
  @Prop({ required: true, unique: true })
  accountId!: string;

  @Prop({ required: true, unique: true })
  email!: string;

  /** New login address. It does not replace `email` until the token is confirmed. */
  @Prop({ default: '' })
  pendingEmail!: string;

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

  @Prop({
    required: true,
    default: 'CLIENT',
    enum: ['CLIENT', 'ADMIN'],
    index: true,
  })
  role!: 'CLIENT' | 'ADMIN';

  @Prop({ default: '' })
  dateOfBirth!: string;

  @Prop({ default: '', index: true })
  userId!: string;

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

  @Prop({ required: true, default: false })
  mfaEnabled!: boolean;

  /** Confirmed authenticator secret. Only this one is checked at sign-in. */
  @Prop({ default: '', select: false })
  mfaSecret!: string;

  /** Secret shown during enrolment. Never used to sign in. */
  @Prop({ default: '', select: false })
  mfaPendingSecret!: string;

  @Prop()
  mfaEnrolledAt?: Date;

  /** Last accepted TOTP step, so one code cannot be replayed. */
  @Prop({ default: -1 })
  mfaLastStep!: number;

  @Prop({
    required: true,
    default: 'NOT_SUBMITTED',
    enum: ['NOT_SUBMITTED', 'PENDING', 'APPROVED', 'REJECTED'],
  })
  kycStatus!: 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED';

  @Prop()
  kycSubmittedAt?: Date;

  @Prop()
  kycDecidedAt?: Date;

  @Prop({ default: '' })
  kycDecidedBy!: string;

  @Prop({ default: '' })
  kycReason!: string;
}

export type AccountDocument = HydratedDocument<Account>;
export const AccountSchema = SchemaFactory.createForClass(Account);
minorUnits(AccountSchema, MONEY_COLLECTIONS.accounts);

@Schema({ collection: 'sessions' })
export class Session {
  @Prop({ required: true, unique: true })
  token!: string;

  @Prop({ required: true, index: true })
  accountId!: string;

  @Prop({ required: true })
  expiresAt!: Date;

  @Prop()
  revokedAt?: Date;
}

export type SessionDocument = HydratedDocument<Session>;
export const SessionSchema = SchemaFactory.createForClass(Session);
SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

/** One emailed reset link. The raw token is only ever in the email. */
@Schema({ collection: 'password_resets', timestamps: true })
export class PasswordReset {
  @Prop({ required: true, unique: true })
  tokenHash!: string;

  @Prop({ required: true, index: true })
  accountId!: string;

  @Prop({ required: true })
  expiresAt!: Date;

  @Prop({ type: Date, default: null })
  usedAt!: Date | null;

  @Prop({ default: '' })
  requestIp!: string;
}

export type PasswordResetDocument = HydratedDocument<PasswordReset>;
export const PasswordResetSchema = SchemaFactory.createForClass(PasswordReset);
PasswordResetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

/**
 * One emailed access link. The raw token exists only in that email.
 * It has no expiry and is not spent on use. It lasts while the account does.
 */
@Schema({ collection: 'magic_links', timestamps: true })
export class MagicLink {
  @Prop({ required: true, unique: true })
  tokenHash!: string;

  @Prop({ required: true, index: true })
  accountId!: string;

  @Prop({ required: true, default: 'invitation' })
  kind!: string;

  @Prop({ default: '' })
  requestIp!: string;
}

export type MagicLinkDocument = HydratedDocument<MagicLink>;
export const MagicLinkSchema = SchemaFactory.createForClass(MagicLink);

/** Confirms a new login email. The raw token is only ever in the email. */
@Schema({ collection: 'email_changes', timestamps: true })
export class EmailChange {
  @Prop({ required: true, unique: true })
  tokenHash!: string;

  @Prop({ required: true, index: true })
  accountId!: string;

  @Prop({ required: true })
  email!: string;

  @Prop({ required: true })
  expiresAt!: Date;

  @Prop({ type: Date, default: null })
  usedAt!: Date | null;

  @Prop({ default: '' })
  requestIp!: string;
}

export type EmailChangeDocument = HydratedDocument<EmailChange>;
export const EmailChangeSchema = SchemaFactory.createForClass(EmailChange);
EmailChangeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

/** Password accepted, authenticator code still outstanding. */
@Schema({ collection: 'mfa_challenges' })
export class MfaChallenge {
  @Prop({ required: true, unique: true })
  token!: string;

  @Prop({ required: true, index: true })
  accountId!: string;

  @Prop({ required: true })
  expiresAt!: Date;
}

export type MfaChallengeDocument = HydratedDocument<MfaChallenge>;
export const MfaChallengeSchema = SchemaFactory.createForClass(MfaChallenge);
MfaChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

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

  @Prop({ default: '', index: true })
  investmentId!: string;

  @Prop({ default: '', index: true })
  clientId!: string;

  @Prop({ default: '' })
  description!: string;

  @Prop({ default: '' })
  type!: string;

  @Prop({ default: 0 })
  units!: number;

  @Prop({ default: 0 })
  purchasePrice!: number;

  @Prop({ default: 0 })
  currentPrice!: number;

  @Prop({ default: '' })
  investmentDate!: string;

  @Prop({ default: '' })
  maturityDate!: string;

  @Prop({ default: 0 })
  expectedReturn!: number;

  @Prop({ default: 0 })
  actualReturn!: number;

  @Prop({ default: 'GBP' })
  currency!: string;

  @Prop({ default: '' })
  createdBy!: string;

  @Prop({ default: '' })
  updatedBy!: string;
}

export type InvestmentDocument = HydratedDocument<Investment>;
export const InvestmentSchema = SchemaFactory.createForClass(Investment);
minorUnits(InvestmentSchema, MONEY_COLLECTIONS.investments);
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

  @Prop({ default: '', index: true })
  transactionId!: string;

  @Prop({ default: '', index: true })
  clientId!: string;

  @Prop({ default: '' })
  type!: string;

  @Prop({ default: 'GBP' })
  currency!: string;

  @Prop({ default: '' })
  description!: string;

  @Prop({ default: '' })
  notes!: string;

  @Prop({ default: '' })
  createdBy!: string;

  @Prop({ default: '' })
  updatedBy!: string;

  @Prop({ default: '', index: true })
  relatedInvestmentId!: string;

  @Prop({ default: '', index: true })
  relatedBondId!: string;

  @Prop({ default: '', index: true })
  relatedStockId!: string;

  @Prop({ default: false })
  applied!: boolean;

  @Prop({ default: 0 })
  units!: number;
}

export type TransactionDocument = HydratedDocument<Transaction>;
export const TransactionSchema = SchemaFactory.createForClass(Transaction);
minorUnits(TransactionSchema, MONEY_COLLECTIONS.transactions);
TransactionSchema.index({ accountId: 1, reference: 1 }, { unique: true });
TransactionSchema.index({ reference: 1 });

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

export const KYC_KINDS = [
  'PASSPORT',
  'DRIVING_LICENCE',
  'NATIONAL_ID',
  'PROOF_OF_ADDRESS',
] as const;
export type KycKind = (typeof KYC_KINDS)[number];

export const KYC_DECISIONS = ['APPROVED', 'REJECTED'] as const;
export type KycDecision = (typeof KYC_DECISIONS)[number];

/** An identity file a client uploaded. The bytes live on disk under KYC_STORAGE_DIR. */
@Schema({ collection: 'kyc_documents', timestamps: true })
export class KycDocument {
  @Prop({ required: true, unique: true })
  documentId!: string;

  @Prop({ required: true, index: true })
  accountId!: string;

  @Prop({ required: true, enum: [...KYC_KINDS] })
  kind!: KycKind;

  @Prop({ required: true })
  originalName!: string;

  @Prop({ required: true })
  mimeType!: string;

  @Prop({ required: true })
  size!: number;

  @Prop({ required: true })
  sha256!: string;

  /** File name inside the storage directory, never a client-supplied path. */
  @Prop({ required: true })
  storedName!: string;

  @Prop({
    required: true,
    default: 'PENDING',
    enum: ['PENDING', 'APPROVED', 'REJECTED'],
    index: true,
  })
  status!: 'PENDING' | 'APPROVED' | 'REJECTED';

  @Prop({ default: '' })
  reason!: string;

  @Prop({ default: '' })
  decidedBy!: string;

  @Prop()
  decidedAt?: Date;
}

export type KycDocumentDocument = HydratedDocument<KycDocument>;
export const KycDocumentSchema = SchemaFactory.createForClass(KycDocument);
KycDocumentSchema.index({ accountId: 1, createdAt: -1 });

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

TransactionSchema.index({ status: 1, createdAt: -1 });
TransactionSchema.index({ type: 1, createdAt: -1 });
InvestmentSchema.index({ clientId: 1, status: 1 });

@Schema({ collection: 'bonds', timestamps: true })
export class Bond {
  @Prop({ required: true, unique: true })
  bondId!: string;

  @Prop({ required: true })
  name!: string;

  @Prop({ required: true, unique: true })
  code!: string;

  @Prop({ default: '' })
  issuer!: string;

  @Prop({ default: '' })
  description!: string;

  @Prop({ required: true, default: 0 })
  faceValue!: number;

  @Prop({ required: true, default: 0 })
  minimumInvestment!: number;

  @Prop({ required: true, default: 0 })
  couponRate!: number;

  @Prop({ default: '' })
  interestFrequency!: string;

  @Prop({ default: '' })
  issueDate!: string;

  @Prop({ default: '' })
  maturityDate!: string;

  @Prop({ required: true, default: 'GBP' })
  currency!: string;

  @Prop({ default: '' })
  riskLevel!: string;

  @Prop({ required: true, default: 'DRAFT', index: true })
  status!: string;

  @Prop({ required: true, default: 0 })
  totalAvailableUnits!: number;

  @Prop({ required: true, default: 0 })
  remainingUnits!: number;

  @Prop({ default: '' })
  terms!: string;

  @Prop({ default: '' })
  createdBy!: string;

  @Prop({ default: '' })
  updatedBy!: string;
}

export type BondDocument = HydratedDocument<Bond>;
export const BondSchema = SchemaFactory.createForClass(Bond);
minorUnits(BondSchema, MONEY_COLLECTIONS.bonds);
BondSchema.index({ status: 1, createdAt: -1 });

@Schema({ collection: 'bond_holdings', timestamps: true })
export class BondHolding {
  @Prop({ required: true, unique: true })
  holdingId!: string;

  @Prop({ required: true, index: true })
  accountId!: string;

  @Prop({ required: true, index: true })
  clientId!: string;

  @Prop({ required: true, index: true })
  bondId!: string;

  @Prop({ required: true, default: 0 })
  units!: number;

  @Prop({ required: true, default: 0 })
  amount!: number;

  @Prop({ required: true, default: 0 })
  purchasePrice!: number;

  @Prop({ required: true, default: 'ACTIVE' })
  status!: string;

  @Prop({ default: '' })
  createdBy!: string;
}

export type BondHoldingDocument = HydratedDocument<BondHolding>;
export const BondHoldingSchema = SchemaFactory.createForClass(BondHolding);
minorUnits(BondHoldingSchema, MONEY_COLLECTIONS.bond_holdings);
BondHoldingSchema.index({ accountId: 1, bondId: 1 }, { unique: true });

@Schema({ collection: 'stocks', timestamps: true })
export class Stock {
  @Prop({ required: true, unique: true })
  stockId!: string;

  @Prop({ required: true, unique: true })
  symbol!: string;

  @Prop({ required: true })
  companyName!: string;

  @Prop({ default: '' })
  description!: string;

  @Prop({ default: '' })
  exchange!: string;

  @Prop({ default: '' })
  sector!: string;

  @Prop({ required: true, default: 0 })
  currentPrice!: number;

  @Prop({ required: true, default: 'GBP' })
  currency!: string;

  @Prop({ required: true, default: 'ACTIVE', index: true })
  status!: string;

  @Prop({ required: true, default: 0 })
  availableQuantity!: number;

  @Prop({ default: '' })
  createdBy!: string;

  @Prop({ default: '' })
  updatedBy!: string;
}

export type StockDocument = HydratedDocument<Stock>;
export const StockSchema = SchemaFactory.createForClass(Stock);
minorUnits(StockSchema, MONEY_COLLECTIONS.stocks);
StockSchema.index({ status: 1, createdAt: -1 });

@Schema({ collection: 'stock_holdings', timestamps: true })
export class StockHolding {
  @Prop({ required: true, unique: true })
  holdingId!: string;

  @Prop({ required: true, index: true })
  accountId!: string;

  @Prop({ required: true, index: true })
  clientId!: string;

  @Prop({ required: true, index: true })
  stockId!: string;

  @Prop({ required: true, default: 0 })
  units!: number;

  @Prop({ required: true, default: 0 })
  amount!: number;

  @Prop({ required: true, default: 0 })
  purchasePrice!: number;

  @Prop({ required: true, default: 'ACTIVE' })
  status!: string;

  @Prop({ default: '' })
  createdBy!: string;
}

export type StockHoldingDocument = HydratedDocument<StockHolding>;
export const StockHoldingSchema = SchemaFactory.createForClass(StockHolding);
minorUnits(StockHoldingSchema, MONEY_COLLECTIONS.stock_holdings);
StockHoldingSchema.index({ accountId: 1, stockId: 1 }, { unique: true });

@Schema({ collection: 'audit_logs', timestamps: true })
export class AuditLog {
  @Prop({ required: true, index: true })
  actorId!: string;

  @Prop({ required: true })
  action!: string;

  @Prop({ required: true, index: true })
  entityType!: string;

  @Prop({ required: true, index: true })
  entityId!: string;

  @Prop({ type: Object, default: null })
  previousValue!: Record<string, unknown> | null;

  @Prop({ type: Object, default: null })
  newValue!: Record<string, unknown> | null;

  @Prop({ default: '' })
  ipAddress!: string;

  @Prop({ required: true, index: true })
  timestamp!: Date;

  @Prop({ required: true })
  description!: string;
}

export type AuditLogDocument = HydratedDocument<AuditLog>;
export const AuditLogSchema = SchemaFactory.createForClass(AuditLog);
AuditLogSchema.index({ entityType: 1, entityId: 1, timestamp: -1 });

@Schema({ collection: 'rate_limits' })
export class RateLimitCounter {
  @Prop({ required: true, unique: true })
  key!: string;

  @Prop({ required: true })
  count!: number;

  @Prop({ required: true })
  resetAt!: Date;
}

export type RateLimitCounterDocument = HydratedDocument<RateLimitCounter>;
export const RateLimitCounterSchema =
  SchemaFactory.createForClass(RateLimitCounter);
RateLimitCounterSchema.index({ resetAt: 1 }, { expireAfterSeconds: 0 });
