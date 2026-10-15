"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RateLimitCounterSchema = exports.RateLimitCounter = exports.AuditLogSchema = exports.AuditLog = exports.StockHoldingSchema = exports.StockHolding = exports.StockSchema = exports.Stock = exports.BondHoldingSchema = exports.BondHolding = exports.BondSchema = exports.Bond = exports.NotificationSchema = exports.Notification = exports.KycDocumentSchema = exports.KycDocument = exports.KYC_DECISIONS = exports.KYC_KINDS = exports.AccountDocumentSchema = exports.AccountDocumentRecord = exports.TransactionSchema = exports.Transaction = exports.InvestmentSchema = exports.Investment = exports.BankingSchema = exports.Banking = exports.MfaChallengeSchema = exports.MfaChallenge = exports.EmailChangeSchema = exports.EmailChange = exports.PasswordResetSchema = exports.PasswordReset = exports.SessionSchema = exports.Session = exports.AccountSchema = exports.Account = void 0;
const mongoose_1 = require("@nestjs/mongoose");
const money_1 = require("./money");
let Account = class Account {
    accountId;
    email;
    pendingEmail;
    passwordHash;
    title;
    firstName;
    lastName;
    homePhone;
    mobilePhone;
    countryCode;
    houseNumber;
    street;
    town;
    postcode;
    country;
    membership;
    accountType;
    baseCurrency;
    status;
    role;
    dateOfBirth;
    userId;
    availableCash;
    passwordUpdated;
    nextDepositRef;
    nextWithdrawalRef;
    nextTransferRef;
    mfaEnabled;
    mfaSecret;
    mfaPendingSecret;
    mfaEnrolledAt;
    mfaLastStep;
    kycStatus;
    kycSubmittedAt;
    kycDecidedAt;
    kycDecidedBy;
    kycReason;
};
exports.Account = Account;
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], Account.prototype, "accountId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], Account.prototype, "email", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Account.prototype, "pendingEmail", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, select: false }),
    __metadata("design:type", String)
], Account.prototype, "passwordHash", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Account.prototype, "title", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Account.prototype, "firstName", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Account.prototype, "lastName", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Account.prototype, "homePhone", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Account.prototype, "mobilePhone", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '+44' }),
    __metadata("design:type", String)
], Account.prototype, "countryCode", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Account.prototype, "houseNumber", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Account.prototype, "street", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Account.prototype, "town", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Account.prototype, "postcode", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Account.prototype, "country", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Account.prototype, "membership", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Account.prototype, "accountType", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Account.prototype, "baseCurrency", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Account.prototype, "status", void 0);
__decorate([
    (0, mongoose_1.Prop)({
        required: true,
        default: 'CLIENT',
        enum: ['CLIENT', 'ADMIN'],
        index: true,
    }),
    __metadata("design:type", String)
], Account.prototype, "role", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Account.prototype, "dateOfBirth", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '', index: true }),
    __metadata("design:type", String)
], Account.prototype, "userId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    __metadata("design:type", Number)
], Account.prototype, "availableCash", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: false }),
    __metadata("design:type", Boolean)
], Account.prototype, "passwordUpdated", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 1001 }),
    __metadata("design:type", Number)
], Account.prototype, "nextDepositRef", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 1001 }),
    __metadata("design:type", Number)
], Account.prototype, "nextWithdrawalRef", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 1001 }),
    __metadata("design:type", Number)
], Account.prototype, "nextTransferRef", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: false }),
    __metadata("design:type", Boolean)
], Account.prototype, "mfaEnabled", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '', select: false }),
    __metadata("design:type", String)
], Account.prototype, "mfaSecret", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '', select: false }),
    __metadata("design:type", String)
], Account.prototype, "mfaPendingSecret", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], Account.prototype, "mfaEnrolledAt", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: -1 }),
    __metadata("design:type", Number)
], Account.prototype, "mfaLastStep", void 0);
__decorate([
    (0, mongoose_1.Prop)({
        required: true,
        default: 'NOT_SUBMITTED',
        enum: ['NOT_SUBMITTED', 'PENDING', 'APPROVED', 'REJECTED'],
    }),
    __metadata("design:type", String)
], Account.prototype, "kycStatus", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], Account.prototype, "kycSubmittedAt", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], Account.prototype, "kycDecidedAt", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Account.prototype, "kycDecidedBy", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Account.prototype, "kycReason", void 0);
exports.Account = Account = __decorate([
    (0, mongoose_1.Schema)({ collection: 'accounts' })
], Account);
exports.AccountSchema = mongoose_1.SchemaFactory.createForClass(Account);
(0, money_1.minorUnits)(exports.AccountSchema, money_1.MONEY_COLLECTIONS.accounts);
let Session = class Session {
    token;
    accountId;
    expiresAt;
    revokedAt;
};
exports.Session = Session;
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], Session.prototype, "token", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], Session.prototype, "accountId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Date)
], Session.prototype, "expiresAt", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], Session.prototype, "revokedAt", void 0);
exports.Session = Session = __decorate([
    (0, mongoose_1.Schema)({ collection: 'sessions' })
], Session);
exports.SessionSchema = mongoose_1.SchemaFactory.createForClass(Session);
exports.SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
let PasswordReset = class PasswordReset {
    tokenHash;
    accountId;
    expiresAt;
    usedAt;
    requestIp;
};
exports.PasswordReset = PasswordReset;
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], PasswordReset.prototype, "tokenHash", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], PasswordReset.prototype, "accountId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Date)
], PasswordReset.prototype, "expiresAt", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Date, default: null }),
    __metadata("design:type", Object)
], PasswordReset.prototype, "usedAt", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], PasswordReset.prototype, "requestIp", void 0);
exports.PasswordReset = PasswordReset = __decorate([
    (0, mongoose_1.Schema)({ collection: 'password_resets', timestamps: true })
], PasswordReset);
exports.PasswordResetSchema = mongoose_1.SchemaFactory.createForClass(PasswordReset);
exports.PasswordResetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
let EmailChange = class EmailChange {
    tokenHash;
    accountId;
    email;
    expiresAt;
    usedAt;
    requestIp;
};
exports.EmailChange = EmailChange;
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], EmailChange.prototype, "tokenHash", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], EmailChange.prototype, "accountId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], EmailChange.prototype, "email", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Date)
], EmailChange.prototype, "expiresAt", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Date, default: null }),
    __metadata("design:type", Object)
], EmailChange.prototype, "usedAt", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], EmailChange.prototype, "requestIp", void 0);
exports.EmailChange = EmailChange = __decorate([
    (0, mongoose_1.Schema)({ collection: 'email_changes', timestamps: true })
], EmailChange);
exports.EmailChangeSchema = mongoose_1.SchemaFactory.createForClass(EmailChange);
exports.EmailChangeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
let MfaChallenge = class MfaChallenge {
    token;
    accountId;
    expiresAt;
};
exports.MfaChallenge = MfaChallenge;
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], MfaChallenge.prototype, "token", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], MfaChallenge.prototype, "accountId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Date)
], MfaChallenge.prototype, "expiresAt", void 0);
exports.MfaChallenge = MfaChallenge = __decorate([
    (0, mongoose_1.Schema)({ collection: 'mfa_challenges' })
], MfaChallenge);
exports.MfaChallengeSchema = mongoose_1.SchemaFactory.createForClass(MfaChallenge);
exports.MfaChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
let Banking = class Banking {
    accountId;
    bankName;
    accountHolder;
    accountNumberMasked;
    sortCodeMasked;
    currency;
};
exports.Banking = Banking;
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], Banking.prototype, "accountId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Banking.prototype, "bankName", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Banking.prototype, "accountHolder", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Banking.prototype, "accountNumberMasked", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Banking.prototype, "sortCodeMasked", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Banking.prototype, "currency", void 0);
exports.Banking = Banking = __decorate([
    (0, mongoose_1.Schema)({ collection: 'banking' })
], Banking);
exports.BankingSchema = mongoose_1.SchemaFactory.createForClass(Banking);
let Investment = class Investment {
    accountId;
    key;
    name;
    category;
    mask;
    invested;
    currentValue;
    profit;
    profitLabel;
    status;
    investmentId;
    clientId;
    description;
    type;
    units;
    purchasePrice;
    currentPrice;
    investmentDate;
    maturityDate;
    expectedReturn;
    actualReturn;
    currency;
    createdBy;
    updatedBy;
};
exports.Investment = Investment;
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], Investment.prototype, "accountId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Investment.prototype, "key", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Investment.prototype, "name", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Investment.prototype, "category", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Investment.prototype, "mask", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    __metadata("design:type", Number)
], Investment.prototype, "invested", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    __metadata("design:type", Number)
], Investment.prototype, "currentValue", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    __metadata("design:type", Number)
], Investment.prototype, "profit", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Investment.prototype, "profitLabel", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Investment.prototype, "status", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '', index: true }),
    __metadata("design:type", String)
], Investment.prototype, "investmentId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '', index: true }),
    __metadata("design:type", String)
], Investment.prototype, "clientId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Investment.prototype, "description", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Investment.prototype, "type", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], Investment.prototype, "units", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], Investment.prototype, "purchasePrice", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], Investment.prototype, "currentPrice", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Investment.prototype, "investmentDate", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Investment.prototype, "maturityDate", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], Investment.prototype, "expectedReturn", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], Investment.prototype, "actualReturn", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 'GBP' }),
    __metadata("design:type", String)
], Investment.prototype, "currency", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Investment.prototype, "createdBy", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Investment.prototype, "updatedBy", void 0);
exports.Investment = Investment = __decorate([
    (0, mongoose_1.Schema)({ collection: 'investments' })
], Investment);
exports.InvestmentSchema = mongoose_1.SchemaFactory.createForClass(Investment);
(0, money_1.minorUnits)(exports.InvestmentSchema, money_1.MONEY_COLLECTIONS.investments);
exports.InvestmentSchema.index({ accountId: 1, key: 1 }, { unique: true });
let Transaction = class Transaction {
    accountId;
    reference;
    title;
    account;
    investment;
    dateLabel;
    sortKey;
    status;
    amount;
    balanceAfter;
    method;
    icon;
    recent;
    deposit;
    funding;
    transactionId;
    clientId;
    type;
    currency;
    description;
    notes;
    createdBy;
    updatedBy;
    relatedInvestmentId;
    relatedBondId;
    relatedStockId;
    applied;
    units;
};
exports.Transaction = Transaction;
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], Transaction.prototype, "accountId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Transaction.prototype, "reference", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Transaction.prototype, "title", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Transaction.prototype, "account", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Transaction.prototype, "investment", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Transaction.prototype, "dateLabel", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Transaction.prototype, "sortKey", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Transaction.prototype, "status", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Number)
], Transaction.prototype, "amount", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Number)
], Transaction.prototype, "balanceAfter", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Transaction.prototype, "method", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Transaction.prototype, "icon", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Boolean)
], Transaction.prototype, "recent", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Boolean)
], Transaction.prototype, "deposit", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Boolean)
], Transaction.prototype, "funding", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '', index: true }),
    __metadata("design:type", String)
], Transaction.prototype, "transactionId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '', index: true }),
    __metadata("design:type", String)
], Transaction.prototype, "clientId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Transaction.prototype, "type", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 'GBP' }),
    __metadata("design:type", String)
], Transaction.prototype, "currency", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Transaction.prototype, "description", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Transaction.prototype, "notes", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Transaction.prototype, "createdBy", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Transaction.prototype, "updatedBy", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '', index: true }),
    __metadata("design:type", String)
], Transaction.prototype, "relatedInvestmentId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '', index: true }),
    __metadata("design:type", String)
], Transaction.prototype, "relatedBondId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '', index: true }),
    __metadata("design:type", String)
], Transaction.prototype, "relatedStockId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: false }),
    __metadata("design:type", Boolean)
], Transaction.prototype, "applied", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], Transaction.prototype, "units", void 0);
exports.Transaction = Transaction = __decorate([
    (0, mongoose_1.Schema)({ collection: 'transactions', timestamps: true })
], Transaction);
exports.TransactionSchema = mongoose_1.SchemaFactory.createForClass(Transaction);
(0, money_1.minorUnits)(exports.TransactionSchema, money_1.MONEY_COLLECTIONS.transactions);
exports.TransactionSchema.index({ accountId: 1, reference: 1 }, { unique: true });
exports.TransactionSchema.index({ reference: 1 });
let AccountDocumentRecord = class AccountDocumentRecord {
    accountId;
    slug;
    title;
    subtitle;
    category;
    period;
};
exports.AccountDocumentRecord = AccountDocumentRecord;
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], AccountDocumentRecord.prototype, "accountId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], AccountDocumentRecord.prototype, "slug", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], AccountDocumentRecord.prototype, "title", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], AccountDocumentRecord.prototype, "subtitle", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], AccountDocumentRecord.prototype, "category", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], AccountDocumentRecord.prototype, "period", void 0);
exports.AccountDocumentRecord = AccountDocumentRecord = __decorate([
    (0, mongoose_1.Schema)({ collection: 'documents' })
], AccountDocumentRecord);
exports.AccountDocumentSchema = mongoose_1.SchemaFactory.createForClass(AccountDocumentRecord);
exports.AccountDocumentSchema.index({ accountId: 1, slug: 1 }, { unique: true });
exports.KYC_KINDS = [
    'PASSPORT',
    'DRIVING_LICENCE',
    'NATIONAL_ID',
    'PROOF_OF_ADDRESS',
];
exports.KYC_DECISIONS = ['APPROVED', 'REJECTED'];
let KycDocument = class KycDocument {
    documentId;
    accountId;
    kind;
    originalName;
    mimeType;
    size;
    sha256;
    storedName;
    status;
    reason;
    decidedBy;
    decidedAt;
};
exports.KycDocument = KycDocument;
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], KycDocument.prototype, "documentId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], KycDocument.prototype, "accountId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, enum: [...exports.KYC_KINDS] }),
    __metadata("design:type", String)
], KycDocument.prototype, "kind", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], KycDocument.prototype, "originalName", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], KycDocument.prototype, "mimeType", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Number)
], KycDocument.prototype, "size", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], KycDocument.prototype, "sha256", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], KycDocument.prototype, "storedName", void 0);
__decorate([
    (0, mongoose_1.Prop)({
        required: true,
        default: 'PENDING',
        enum: ['PENDING', 'APPROVED', 'REJECTED'],
        index: true,
    }),
    __metadata("design:type", String)
], KycDocument.prototype, "status", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], KycDocument.prototype, "reason", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], KycDocument.prototype, "decidedBy", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], KycDocument.prototype, "decidedAt", void 0);
exports.KycDocument = KycDocument = __decorate([
    (0, mongoose_1.Schema)({ collection: 'kyc_documents', timestamps: true })
], KycDocument);
exports.KycDocumentSchema = mongoose_1.SchemaFactory.createForClass(KycDocument);
exports.KycDocumentSchema.index({ accountId: 1, createdAt: -1 });
let Notification = class Notification {
    accountId;
    key;
    title;
    body;
    read;
    href;
};
exports.Notification = Notification;
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], Notification.prototype, "accountId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Notification.prototype, "key", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Notification.prototype, "title", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Notification.prototype, "body", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Boolean)
], Notification.prototype, "read", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Notification.prototype, "href", void 0);
exports.Notification = Notification = __decorate([
    (0, mongoose_1.Schema)({ collection: 'notifications', timestamps: true })
], Notification);
exports.NotificationSchema = mongoose_1.SchemaFactory.createForClass(Notification);
exports.NotificationSchema.index({ accountId: 1, key: 1 }, { unique: true });
exports.TransactionSchema.index({ status: 1, createdAt: -1 });
exports.TransactionSchema.index({ type: 1, createdAt: -1 });
exports.InvestmentSchema.index({ clientId: 1, status: 1 });
let Bond = class Bond {
    bondId;
    name;
    code;
    issuer;
    description;
    faceValue;
    minimumInvestment;
    couponRate;
    interestFrequency;
    issueDate;
    maturityDate;
    currency;
    riskLevel;
    status;
    totalAvailableUnits;
    remainingUnits;
    terms;
    createdBy;
    updatedBy;
};
exports.Bond = Bond;
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], Bond.prototype, "bondId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Bond.prototype, "name", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], Bond.prototype, "code", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Bond.prototype, "issuer", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Bond.prototype, "description", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    __metadata("design:type", Number)
], Bond.prototype, "faceValue", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    __metadata("design:type", Number)
], Bond.prototype, "minimumInvestment", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    __metadata("design:type", Number)
], Bond.prototype, "couponRate", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Bond.prototype, "interestFrequency", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Bond.prototype, "issueDate", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Bond.prototype, "maturityDate", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 'GBP' }),
    __metadata("design:type", String)
], Bond.prototype, "currency", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Bond.prototype, "riskLevel", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 'DRAFT', index: true }),
    __metadata("design:type", String)
], Bond.prototype, "status", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    __metadata("design:type", Number)
], Bond.prototype, "totalAvailableUnits", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    __metadata("design:type", Number)
], Bond.prototype, "remainingUnits", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Bond.prototype, "terms", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Bond.prototype, "createdBy", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Bond.prototype, "updatedBy", void 0);
exports.Bond = Bond = __decorate([
    (0, mongoose_1.Schema)({ collection: 'bonds', timestamps: true })
], Bond);
exports.BondSchema = mongoose_1.SchemaFactory.createForClass(Bond);
(0, money_1.minorUnits)(exports.BondSchema, money_1.MONEY_COLLECTIONS.bonds);
exports.BondSchema.index({ status: 1, createdAt: -1 });
let BondHolding = class BondHolding {
    holdingId;
    accountId;
    clientId;
    bondId;
    units;
    amount;
    purchasePrice;
    status;
    createdBy;
};
exports.BondHolding = BondHolding;
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], BondHolding.prototype, "holdingId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], BondHolding.prototype, "accountId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], BondHolding.prototype, "clientId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], BondHolding.prototype, "bondId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    __metadata("design:type", Number)
], BondHolding.prototype, "units", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    __metadata("design:type", Number)
], BondHolding.prototype, "amount", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    __metadata("design:type", Number)
], BondHolding.prototype, "purchasePrice", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 'ACTIVE' }),
    __metadata("design:type", String)
], BondHolding.prototype, "status", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], BondHolding.prototype, "createdBy", void 0);
exports.BondHolding = BondHolding = __decorate([
    (0, mongoose_1.Schema)({ collection: 'bond_holdings', timestamps: true })
], BondHolding);
exports.BondHoldingSchema = mongoose_1.SchemaFactory.createForClass(BondHolding);
(0, money_1.minorUnits)(exports.BondHoldingSchema, money_1.MONEY_COLLECTIONS.bond_holdings);
exports.BondHoldingSchema.index({ accountId: 1, bondId: 1 }, { unique: true });
let Stock = class Stock {
    stockId;
    symbol;
    companyName;
    description;
    exchange;
    sector;
    currentPrice;
    currency;
    status;
    availableQuantity;
    createdBy;
    updatedBy;
};
exports.Stock = Stock;
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], Stock.prototype, "stockId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], Stock.prototype, "symbol", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], Stock.prototype, "companyName", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Stock.prototype, "description", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Stock.prototype, "exchange", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Stock.prototype, "sector", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    __metadata("design:type", Number)
], Stock.prototype, "currentPrice", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 'GBP' }),
    __metadata("design:type", String)
], Stock.prototype, "currency", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 'ACTIVE', index: true }),
    __metadata("design:type", String)
], Stock.prototype, "status", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    __metadata("design:type", Number)
], Stock.prototype, "availableQuantity", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Stock.prototype, "createdBy", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Stock.prototype, "updatedBy", void 0);
exports.Stock = Stock = __decorate([
    (0, mongoose_1.Schema)({ collection: 'stocks', timestamps: true })
], Stock);
exports.StockSchema = mongoose_1.SchemaFactory.createForClass(Stock);
(0, money_1.minorUnits)(exports.StockSchema, money_1.MONEY_COLLECTIONS.stocks);
exports.StockSchema.index({ status: 1, createdAt: -1 });
let StockHolding = class StockHolding {
    holdingId;
    accountId;
    clientId;
    stockId;
    units;
    amount;
    purchasePrice;
    status;
    createdBy;
};
exports.StockHolding = StockHolding;
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], StockHolding.prototype, "holdingId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], StockHolding.prototype, "accountId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], StockHolding.prototype, "clientId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], StockHolding.prototype, "stockId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    __metadata("design:type", Number)
], StockHolding.prototype, "units", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    __metadata("design:type", Number)
], StockHolding.prototype, "amount", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 0 }),
    __metadata("design:type", Number)
], StockHolding.prototype, "purchasePrice", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, default: 'ACTIVE' }),
    __metadata("design:type", String)
], StockHolding.prototype, "status", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], StockHolding.prototype, "createdBy", void 0);
exports.StockHolding = StockHolding = __decorate([
    (0, mongoose_1.Schema)({ collection: 'stock_holdings', timestamps: true })
], StockHolding);
exports.StockHoldingSchema = mongoose_1.SchemaFactory.createForClass(StockHolding);
(0, money_1.minorUnits)(exports.StockHoldingSchema, money_1.MONEY_COLLECTIONS.stock_holdings);
exports.StockHoldingSchema.index({ accountId: 1, stockId: 1 }, { unique: true });
let AuditLog = class AuditLog {
    actorId;
    action;
    entityType;
    entityId;
    previousValue;
    newValue;
    ipAddress;
    timestamp;
    description;
};
exports.AuditLog = AuditLog;
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], AuditLog.prototype, "actorId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], AuditLog.prototype, "action", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], AuditLog.prototype, "entityType", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], AuditLog.prototype, "entityId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object, default: null }),
    __metadata("design:type", Object)
], AuditLog.prototype, "previousValue", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object, default: null }),
    __metadata("design:type", Object)
], AuditLog.prototype, "newValue", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], AuditLog.prototype, "ipAddress", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", Date)
], AuditLog.prototype, "timestamp", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], AuditLog.prototype, "description", void 0);
exports.AuditLog = AuditLog = __decorate([
    (0, mongoose_1.Schema)({ collection: 'audit_logs', timestamps: true })
], AuditLog);
exports.AuditLogSchema = mongoose_1.SchemaFactory.createForClass(AuditLog);
exports.AuditLogSchema.index({ entityType: 1, entityId: 1, timestamp: -1 });
let RateLimitCounter = class RateLimitCounter {
    key;
    count;
    resetAt;
};
exports.RateLimitCounter = RateLimitCounter;
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], RateLimitCounter.prototype, "key", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Number)
], RateLimitCounter.prototype, "count", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Date)
], RateLimitCounter.prototype, "resetAt", void 0);
exports.RateLimitCounter = RateLimitCounter = __decorate([
    (0, mongoose_1.Schema)({ collection: 'rate_limits' })
], RateLimitCounter);
exports.RateLimitCounterSchema = mongoose_1.SchemaFactory.createForClass(RateLimitCounter);
exports.RateLimitCounterSchema.index({ resetAt: 1 }, { expireAfterSeconds: 0 });
//# sourceMappingURL=schemas.js.map