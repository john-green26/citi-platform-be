"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PRODUCTS = exports.ALLOCATION_SCOPE = void 0;
exports.roundMoney = roundMoney;
exports.summarise = summarise;
exports.canonicalBucket = canonicalBucket;
exports.holdingWeights = holdingWeights;
exports.buildAllocation = buildAllocation;
exports.buildPerformance = buildPerformance;
exports.formatSortKey = formatSortKey;
exports.todayStamp = todayStamp;
exports.cashMask = cashMask;
exports.productMask = productMask;
exports.productByKey = productByKey;
const COLORS = {
    bonds: '#2458dc',
    trading: '#101b3e',
    deposits: '#a6bef7',
    cash: '#e3e8f0',
};
function roundMoney(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
}
function summarise(availableCash, investments) {
    const activelyInvested = roundMoney(investments.reduce((sum, item) => sum + item.currentValue, 0));
    const growthToDate = roundMoney(investments.reduce((sum, item) => sum + item.profit, 0));
    const cash = roundMoney(availableCash);
    return {
        availableCash: cash,
        activelyInvested,
        growthToDate,
        projectedReturns: 0,
        currentBalance: roundMoney(cash + activelyInvested),
    };
}
exports.ALLOCATION_SCOPE = 'Nonzero balances, including cash, as a share of total portfolio value';
const OTHER_COLORS = ['#5c6b8a', '#3d7a6a', '#8a6232', '#6a5c8a'];
function canonicalBucket(item) {
    const key = item.key.trim().toLowerCase();
    const category = (item.category ?? '').trim();
    const name = (item.name ?? '').trim();
    const text = `${key} ${category} ${name}`.toLowerCase();
    if (key === 'deposits' || /term deposit|cash deposit/.test(text)) {
        return { key: 'deposits', label: 'Term deposits', color: COLORS.deposits };
    }
    if (key === 'bonds' || /\bbonds?\b|fixed income/.test(text)) {
        return { key: 'bonds', label: 'Bonds', color: COLORS.bonds };
    }
    if (key === 'trading' || /\btrading\b|equities/.test(text)) {
        return { key: 'trading', label: 'Trading', color: COLORS.trading };
    }
    const label = category || name || item.key;
    const index = [...label].reduce((sum, char) => sum + char.charCodeAt(0), 0) %
        OTHER_COLORS.length;
    return {
        key: `category:${label.toLowerCase()}`,
        label,
        color: OTHER_COLORS[index] ?? OTHER_COLORS[0],
    };
}
function holdingWeights(currentValue, activelyInvested, currentBalance) {
    const investedWeight = activelyInvested > 0 ? (currentValue / activelyInvested) * 100 : 0;
    const portfolioShare = currentBalance > 0 ? (currentValue / currentBalance) * 100 : 0;
    return {
        investedWeight: Number.isFinite(investedWeight) ? investedWeight : 0,
        portfolioShare: Number.isFinite(portfolioShare) ? portfolioShare : 0,
    };
}
function buildAllocation(availableCash, investments) {
    const grouped = new Map();
    for (const item of investments) {
        if (!(item.currentValue > 0))
            continue;
        const bucket = canonicalBucket(item);
        const existing = grouped.get(bucket.key);
        if (existing) {
            existing.value = roundMoney(existing.value + item.currentValue);
            existing.detailValue = roundMoney(existing.detailValue + item.profit);
            continue;
        }
        grouped.set(bucket.key, {
            key: bucket.key,
            label: bucket.label,
            value: roundMoney(item.currentValue),
            color: bucket.color,
            detailLabel: item.profitLabel,
            detailValue: roundMoney(item.profit),
        });
    }
    const rows = [...grouped.values()];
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
function buildPerformance(rows, now = new Date()) {
    const byDay = new Map();
    for (const row of [...rows].sort((a, b) => a.sortKey.localeCompare(b.sortKey))) {
        byDay.set(row.sortKey, row.balanceAfter);
    }
    const points = [...byDay.entries()].map(([sortKey, value]) => ({
        sortKey,
        label: formatSortKey(sortKey),
        value,
    }));
    const pick = (period) => points
        .filter((point) => within(point.sortKey, period, now))
        .map(({ label, value }) => ({ label, value }));
    return { '1M': pick('1M'), '6M': pick('6M'), YTD: pick('YTD') };
}
function formatSortKey(sortKey) {
    const [year, month, day] = sortKey.split('-').map(Number);
    if (!year || !month || !day)
        return sortKey;
    return new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
    }).format(new Date(Date.UTC(year, month - 1, day)));
}
function todayStamp(now = new Date()) {
    const sortKey = now.toISOString().slice(0, 10);
    return { sortKey, dateLabel: formatSortKey(sortKey) };
}
function cashMask(accountId) {
    const digits = accountId.replace(/\D/g, '');
    return `•••• ${digits.slice(-4).padStart(4, '0')}`;
}
function productMask(accountId, salt) {
    const base = Number(accountId.replace(/\D/g, '')) || 0;
    return `•••• ${String(Math.abs(base + salt) % 10000).padStart(4, '0')}`;
}
exports.PRODUCTS = [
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
];
function productByKey(key) {
    return exports.PRODUCTS.find((item) => item.key === key);
}
function within(sortKey, period, now) {
    const time = Date.parse(`${sortKey}T00:00:00Z`);
    if (!Number.isFinite(time))
        return false;
    if (period === 'YTD')
        return new Date(time).getUTCFullYear() === now.getUTCFullYear();
    const days = period === '1M' ? 31 : 183;
    const horizon = days * 24 * 60 * 60 * 1000;
    return (time <= now.getTime() + 24 * 60 * 60 * 1000 &&
        now.getTime() - time <= horizon);
}
//# sourceMappingURL=figures.js.map