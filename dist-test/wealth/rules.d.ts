export type PasswordCheck = {
    length: boolean;
    upper: boolean;
    lower: boolean;
    numberOrSymbol: boolean;
    matches: boolean;
};
export declare function checkPassword(password: string, confirm: string): PasswordCheck;
export declare function passwordStrength(check: PasswordCheck): 'Empty' | 'Weak' | 'Fair' | 'Strong';
export declare function isPasswordAcceptable(check: PasswordCheck): boolean;
export declare const TRANSACTION_TYPES: readonly ["DEPOSIT", "WITHDRAWAL", "INVESTMENT_PURCHASE", "INVESTMENT_SALE", "BOND_PURCHASE", "BOND_MATURITY", "DIVIDEND", "INTEREST", "FEE", "REFUND", "ADJUSTMENT"];
export type TransactionType = (typeof TRANSACTION_TYPES)[number];
export declare const TRANSACTION_STATUSES: readonly ["DRAFT", "PENDING", "COMPLETED", "FAILED", "CANCELLED", "REVERSED"];
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];
export declare const OPEN_TRANSACTION_STATUSES: readonly ["DRAFT", "PENDING", "COMPLETED", "FAILED", "CANCELLED"];
export declare const CLIENT_LEDGER_FORBIDDEN = "Clients cannot create or change funding, withdrawals, deposits, investments, or allocations. An administrator records those.";
export declare function assignmentBlockReason(account: {
    status?: string;
    kycStatus?: string;
}): {
    code: 'ACCOUNT_NOT_ACTIVE' | 'KYC_REQUIRED';
    message: string;
} | null;
export declare function canTransitionStatus(from: string, to: string): boolean;
export declare function isLedgerApplied(status: string, applied: boolean): boolean;
export declare const BOND_STATUSES: readonly ["DRAFT", "ACTIVE", "SUSPENDED", "MATURED", "CLOSED"];
export type BondStatus = (typeof BOND_STATUSES)[number];
export declare function canTransitionBond(from: string, to: string): boolean;
export declare const STOCK_STATUSES: readonly ["ACTIVE", "SUSPENDED", "CLOSED"];
export type StockStatus = (typeof STOCK_STATUSES)[number];
export declare function canTransitionStock(from: string, to: string): boolean;
export declare function suspensionBlockReason(input: {
    actorId: string;
    targetId: string;
    targetIsAdmin: boolean;
    targetStatus: string;
    nextStatus: string;
    activeAdminCount: number;
}): string | null;
