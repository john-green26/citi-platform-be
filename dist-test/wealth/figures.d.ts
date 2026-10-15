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
export type PerformancePoint = {
    label: string;
    value: number;
};
export declare function roundMoney(value: number): number;
export declare function summarise(availableCash: number, investments: {
    currentValue: number;
    profit: number;
}[]): Summary;
export declare const ALLOCATION_SCOPE = "Nonzero balances, including cash, as a share of total portfolio value";
export type BucketInput = {
    key: string;
    name?: string;
    category?: string;
};
export declare function canonicalBucket(item: BucketInput): {
    key: string;
    label: string;
    color: string;
};
export declare function holdingWeights(currentValue: number, activelyInvested: number, currentBalance: number): {
    investedWeight: number;
    portfolioShare: number;
};
export declare function buildAllocation(availableCash: number, investments: {
    key: string;
    name?: string;
    category?: string;
    currentValue: number;
    profit: number;
    profitLabel: string;
}[]): AllocationSlice[];
export declare function buildPerformance(rows: {
    sortKey: string;
    balanceAfter: number;
}[], now?: Date): Record<'1M' | '6M' | 'YTD', PerformancePoint[]>;
export declare function formatSortKey(sortKey: string): string;
export declare function todayStamp(now?: Date): {
    dateLabel: string;
    sortKey: string;
};
export declare function cashMask(accountId: string): string;
export declare function productMask(accountId: string, salt: number): string;
export declare const PRODUCTS: readonly [{
    readonly key: "trading";
    readonly name: "Trading account";
    readonly category: "Equities & funds";
    readonly profitLabel: "Recorded change";
    readonly salt: 1117;
}, {
    readonly key: "bonds";
    readonly name: "Bond investments";
    readonly category: "Fixed income";
    readonly profitLabel: "Recorded change";
    readonly salt: 2243;
}, {
    readonly key: "deposits";
    readonly name: "Term deposit account";
    readonly category: "Cash deposits";
    readonly profitLabel: "Recorded change";
    readonly salt: 3381;
}];
export type ProductKey = (typeof PRODUCTS)[number]['key'];
export declare function productByKey(key: string): {
    readonly key: "trading";
    readonly name: "Trading account";
    readonly category: "Equities & funds";
    readonly profitLabel: "Recorded change";
    readonly salt: 1117;
} | {
    readonly key: "bonds";
    readonly name: "Bond investments";
    readonly category: "Fixed income";
    readonly profitLabel: "Recorded change";
    readonly salt: 2243;
} | {
    readonly key: "deposits";
    readonly name: "Term deposit account";
    readonly category: "Cash deposits";
    readonly profitLabel: "Recorded change";
    readonly salt: 3381;
} | undefined;
