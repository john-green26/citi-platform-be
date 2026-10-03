export type Summary = {
  currentBalance: number;
  activelyInvested: number;
  growthToDate: number;
  projectedReturns: number;
  availableCash: number;
};

export type AllocationSlice = {
  key: string;
  label: string;
  value: number;
  share: number;
  color: string;
  detailLabel: string;
  detailValue: number;
};

export type PerformancePoint = { label: string; value: number };

const COLORS: Record<string, string> = {
  bonds: '#2458dc',
  trading: '#101b3e',
  deposits: '#a6bef7',
  cash: '#e3e8f0',
};

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function summarise(
  availableCash: number,
  investments: { currentValue: number; profit: number }[],
): Summary {
  const activelyInvested = roundMoney(
    investments.reduce((sum, item) => sum + item.currentValue, 0),
  );
  const growthToDate = roundMoney(
    investments.reduce((sum, item) => sum + item.profit, 0),
  );
  const cash = roundMoney(availableCash);
  return {
    availableCash: cash,
    activelyInvested,
    growthToDate,
    projectedReturns: 0,
    currentBalance: roundMoney(cash + activelyInvested),
  };
}

export function buildAllocation(
  availableCash: number,
  investments: {
    key: string;
    currentValue: number;
    profit: number;
    profitLabel: string;
  }[],
): AllocationSlice[] {
  const rows: Omit<AllocationSlice, 'share'>[] = [];
  for (const item of investments) {
    if (item.currentValue <= 0) continue;
    rows.push({
      key: item.key,
      label:
        item.key === 'deposits'
          ? 'Term deposits'
          : item.key === 'bonds'
            ? 'Bonds'
            : 'Trading',
      value: roundMoney(item.currentValue),
      color: COLORS[item.key] ?? '#2458dc',
      detailLabel: item.profitLabel,
      detailValue: roundMoney(item.profit),
    });
  }
  if (availableCash > 0) {
    const cash = roundMoney(availableCash);
    rows.push({
      key: 'cash',
      label: 'Cash',
      value: cash,
      color: COLORS.cash,
      detailLabel: 'Available cash',
      detailValue: cash,
    });
  }
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  return rows.map((row) => ({
    ...row,
    share: total > 0 ? (row.value / total) * 100 : 0,
  }));
}

export function buildPerformance(
  rows: { sortKey: string; balanceAfter: number }[],
  now = new Date(),
): Record<'1M' | '6M' | 'YTD', PerformancePoint[]> {
  const byDay = new Map<string, number>();
  for (const row of [...rows].sort((a, b) =>
    a.sortKey.localeCompare(b.sortKey),
  )) {
    byDay.set(row.sortKey, row.balanceAfter);
  }
  const points = [...byDay.entries()].map(([sortKey, value]) => ({
    sortKey,
    label: formatSortKey(sortKey),
    value,
  }));
  const pick = (period: '1M' | '6M' | 'YTD') =>
    points
      .filter((point) => within(point.sortKey, period, now))
      .map(({ label, value }) => ({ label, value }));
  return { '1M': pick('1M'), '6M': pick('6M'), YTD: pick('YTD') };
}

export function formatSortKey(sortKey: string): string {
  const [year, month, day] = sortKey.split('-').map(Number);
  if (!year || !month || !day) return sortKey;
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function todayStamp(now = new Date()): {
  dateLabel: string;
  sortKey: string;
} {
  const sortKey = now.toISOString().slice(0, 10);
  return { sortKey, dateLabel: formatSortKey(sortKey) };
}

export function cashMask(accountId: string): string {
  const digits = accountId.replace(/\D/g, '');
  return `•••• ${digits.slice(-4).padStart(4, '0')}`;
}

export function productMask(accountId: string, salt: number): string {
  const base = Number(accountId.replace(/\D/g, '')) || 0;
  return `•••• ${String(Math.abs(base + salt) % 10000).padStart(4, '0')}`;
}

export const PRODUCTS = [
  {
    key: 'trading',
    name: 'Trading account',
    category: 'Equities & funds',
    profitLabel: 'Recorded change',
    salt: 1117,
  },
  {
    key: 'bonds',
    name: 'Bond investments',
    category: 'Fixed income',
    profitLabel: 'Recorded change',
    salt: 2243,
  },
  {
    key: 'deposits',
    name: 'Term deposit account',
    category: 'Cash deposits',
    profitLabel: 'Recorded change',
    salt: 3381,
  },
] as const;

export type ProductKey = (typeof PRODUCTS)[number]['key'];

export function productByKey(key: string) {
  return PRODUCTS.find((item) => item.key === key);
}

function within(
  sortKey: string,
  period: '1M' | '6M' | 'YTD',
  now: Date,
): boolean {
  const time = Date.parse(`${sortKey}T00:00:00Z`);
  if (!Number.isFinite(time)) return false;
  if (period === 'YTD')
    return new Date(time).getUTCFullYear() === now.getUTCFullYear();
  const days = period === '1M' ? 31 : 183;
  const horizon = days * 24 * 60 * 60 * 1000;
  return (
    time <= now.getTime() + 24 * 60 * 60 * 1000 &&
    now.getTime() - time <= horizon
  );
}
