"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.STOCK_STATUSES = exports.BOND_STATUSES = exports.CLIENT_LEDGER_FORBIDDEN = exports.OPEN_TRANSACTION_STATUSES = exports.TRANSACTION_STATUSES = exports.TRANSACTION_TYPES = void 0;
exports.checkPassword = checkPassword;
exports.passwordStrength = passwordStrength;
exports.isPasswordAcceptable = isPasswordAcceptable;
exports.assignmentBlockReason = assignmentBlockReason;
exports.canTransitionStatus = canTransitionStatus;
exports.isLedgerApplied = isLedgerApplied;
exports.canTransitionBond = canTransitionBond;
exports.canTransitionStock = canTransitionStock;
exports.suspensionBlockReason = suspensionBlockReason;
function checkPassword(password, confirm) {
    return {
        length: password.length >= 8,
        upper: /[A-Z]/.test(password),
        lower: /[a-z]/.test(password),
        numberOrSymbol: /[0-9]|[^A-Za-z0-9]/.test(password),
        matches: password.length > 0 && password === confirm,
    };
}
function passwordStrength(check) {
    const score = [
        check.length,
        check.upper,
        check.lower,
        check.numberOrSymbol,
    ].filter(Boolean).length;
    if (!check.length && !check.upper && !check.lower && !check.numberOrSymbol)
        return 'Empty';
    if (score <= 2)
        return 'Weak';
    if (score === 3)
        return 'Fair';
    return 'Strong';
}
function isPasswordAcceptable(check) {
    return (check.length &&
        check.upper &&
        check.lower &&
        check.numberOrSymbol &&
        check.matches);
}
exports.TRANSACTION_TYPES = [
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
];
exports.TRANSACTION_STATUSES = [
    'DRAFT',
    'PENDING',
    'COMPLETED',
    'FAILED',
    'CANCELLED',
    'REVERSED',
];
exports.OPEN_TRANSACTION_STATUSES = [
    'DRAFT',
    'PENDING',
    'COMPLETED',
    'FAILED',
    'CANCELLED',
];
const TRANSACTION_NEXT = {
    DRAFT: ['PENDING', 'COMPLETED', 'FAILED', 'CANCELLED'],
    PENDING: ['COMPLETED', 'FAILED', 'CANCELLED'],
    COMPLETED: ['REVERSED'],
    Completed: ['REVERSED'],
    FAILED: [],
    CANCELLED: [],
    REVERSED: [],
};
exports.CLIENT_LEDGER_FORBIDDEN = 'Clients cannot create or change funding, withdrawals, deposits, investments, or allocations. An administrator records those.';
function assignmentBlockReason(account) {
    if (account.status !== 'Active') {
        return {
            code: 'ACCOUNT_NOT_ACTIVE',
            message: 'This client account is not active, so funds and assets cannot be assigned.',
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
function canTransitionStatus(from, to) {
    return (TRANSACTION_NEXT[from] ?? []).includes(to);
}
function isLedgerApplied(status, applied) {
    return applied || status === 'COMPLETED' || status === 'Completed';
}
exports.BOND_STATUSES = [
    'DRAFT',
    'ACTIVE',
    'SUSPENDED',
    'MATURED',
    'CLOSED',
];
const BOND_NEXT = {
    DRAFT: ['ACTIVE', 'CLOSED'],
    ACTIVE: ['SUSPENDED', 'MATURED', 'CLOSED'],
    SUSPENDED: ['ACTIVE', 'CLOSED'],
    MATURED: ['CLOSED'],
    CLOSED: [],
};
function canTransitionBond(from, to) {
    if (from === to)
        return true;
    return (BOND_NEXT[from] ?? []).includes(to);
}
exports.STOCK_STATUSES = ['ACTIVE', 'SUSPENDED', 'CLOSED'];
const STOCK_NEXT = {
    ACTIVE: ['SUSPENDED', 'CLOSED'],
    SUSPENDED: ['ACTIVE', 'CLOSED'],
    CLOSED: [],
};
function canTransitionStock(from, to) {
    if (from === to)
        return true;
    return (STOCK_NEXT[from] ?? []).includes(to);
}
function suspensionBlockReason(input) {
    if (!input.targetIsAdmin || input.nextStatus === 'Active')
        return null;
    if (input.actorId === input.targetId) {
        return 'You cannot suspend your own administrator account.';
    }
    if (input.targetStatus === 'Active' && input.activeAdminCount <= 1) {
        return 'The last active administrator cannot be suspended.';
    }
    return null;
}
//# sourceMappingURL=rules.js.map