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
  'PENDING',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
  'REVERSED',
] as const;

export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

export const OPEN_TRANSACTION_STATUSES = [
  'PENDING',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
] as const;

const TRANSACTION_NEXT: Record<string, readonly string[]> = {
  PENDING: ['COMPLETED', 'FAILED', 'CANCELLED'],
  COMPLETED: ['REVERSED'],
  Completed: ['REVERSED'],
  FAILED: [],
  CANCELLED: [],
  REVERSED: [],
};

export function canTransitionStatus(from: string, to: string): boolean {
  return (TRANSACTION_NEXT[from] ?? []).includes(to);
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
