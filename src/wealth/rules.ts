export type PasswordCheck = {
  length: boolean;
  upper: boolean;
  lower: boolean;
  numberOrSymbol: boolean;
  matches: boolean;
};

export function checkPassword(
  password: string,
  confirm: string,
): PasswordCheck {
  return {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    numberOrSymbol: /[0-9]|[^A-Za-z0-9]/.test(password),
    matches: password.length > 0 && password === confirm,
  };
}

export function passwordStrength(
  check: PasswordCheck,
): 'Empty' | 'Weak' | 'Fair' | 'Strong' {
  const score = [
    check.length,
    check.upper,
    check.lower,
    check.numberOrSymbol,
  ].filter(Boolean).length;
  if (!check.length && !check.upper && !check.lower && !check.numberOrSymbol)
    return 'Empty';
  if (score <= 2) return 'Weak';
  if (score === 3) return 'Fair';
  return 'Strong';
}

export function isPasswordAcceptable(check: PasswordCheck): boolean {
  return (
    check.length &&
    check.upper &&
    check.lower &&
    check.numberOrSymbol &&
    check.matches
  );
}

export const TRANSACTION_TYPES = [
  'DEPOSIT',
  'WITHDRAWAL',
  'INVESTMENT_PURCHASE',
  'INVESTMENT_SALE',
  'BOND_PURCHASE',
  'BOND_MATURITY',
  'DIVIDEND',
  'INTEREST',
  'FEE',
  'REFUND',
  'ADJUSTMENT',
] as const;

export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const TRANSACTION_STATUSES = [
  'DRAFT',
  'PENDING',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
  'REVERSED',
] as const;

export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

export const OPEN_TRANSACTION_STATUSES = [
  'DRAFT',
  'PENDING',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
] as const;

const TRANSACTION_NEXT: Record<string, readonly string[]> = {
  DRAFT: ['PENDING', 'COMPLETED', 'FAILED', 'CANCELLED'],
  PENDING: ['COMPLETED', 'FAILED', 'CANCELLED'],
  COMPLETED: ['REVERSED'],
  Completed: ['REVERSED'],
  FAILED: [],
  CANCELLED: [],
  REVERSED: [],
};

export const CLIENT_LEDGER_FORBIDDEN =
  'Clients cannot create or change funding, withdrawals, deposits, investments, or allocations. An administrator records those.';

/** Why a completed funding or asset assignment must be refused. */
export function assignmentBlockReason(account: {
  status?: string;
  kycStatus?: string;
}): { code: 'ACCOUNT_NOT_ACTIVE' | 'KYC_REQUIRED'; message: string } | null {
  if (account.status !== 'Active') {
    return {
      code: 'ACCOUNT_NOT_ACTIVE',
      message:
        'This client account is not active, so funds and assets cannot be assigned.',
    };
  }
  const kyc = account.kycStatus || 'NOT_SUBMITTED';
  if (kyc !== 'APPROVED') {
    return {
      code: 'KYC_REQUIRED',
      message: `Identity verification must be approved before this client can receive funds or assets. Current status: ${kyc}.`,
    };
  }
  return null;
}

export function canTransitionStatus(from: string, to: string): boolean {
  return (TRANSACTION_NEXT[from] ?? []).includes(to);
}

/** Cash and holdings have already moved for completed rows, including older ones that never set `applied`. */
export function isLedgerApplied(status: string, applied: boolean): boolean {
  return applied || status === 'COMPLETED' || status === 'Completed';
}

export const BOND_STATUSES = [
  'DRAFT',
  'ACTIVE',
  'SUSPENDED',
  'MATURED',
  'CLOSED',
] as const;

export type BondStatus = (typeof BOND_STATUSES)[number];

const BOND_NEXT: Record<string, readonly string[]> = {
  DRAFT: ['ACTIVE', 'CLOSED'],
  ACTIVE: ['SUSPENDED', 'MATURED', 'CLOSED'],
  SUSPENDED: ['ACTIVE', 'CLOSED'],
  MATURED: ['CLOSED'],
  CLOSED: [],
};

export function canTransitionBond(from: string, to: string): boolean {
  if (from === to) return true;
  return (BOND_NEXT[from] ?? []).includes(to);
}

export const STOCK_STATUSES = ['ACTIVE', 'SUSPENDED', 'CLOSED'] as const;

export type StockStatus = (typeof STOCK_STATUSES)[number];

const STOCK_NEXT: Record<string, readonly string[]> = {
  ACTIVE: ['SUSPENDED', 'CLOSED'],
  SUSPENDED: ['ACTIVE', 'CLOSED'],
  CLOSED: [],
};

export function canTransitionStock(from: string, to: string): boolean {
  if (from === to) return true;
  return (STOCK_NEXT[from] ?? []).includes(to);
}

export function suspensionBlockReason(input: {
  actorId: string;
  targetId: string;
  targetIsAdmin: boolean;
  targetStatus: string;
  nextStatus: string;
  activeAdminCount: number;
}): string | null {
  if (!input.targetIsAdmin || input.nextStatus === 'Active') return null;
  if (input.actorId === input.targetId) {
    return 'You cannot suspend your own administrator account.';
  }
  if (input.targetStatus === 'Active' && input.activeAdminCount <= 1) {
    return 'The last active administrator cannot be suspended.';
  }
  return null;
}
