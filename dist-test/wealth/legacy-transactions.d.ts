import { Connection } from 'mongoose';
export type LegacyInference = {
    type: 'DEPOSIT' | 'WITHDRAWAL' | 'INVESTMENT_PURCHASE' | 'INVESTMENT_SALE';
    relatedInvestmentId?: string;
};
type LegacyRow = {
    type?: string;
    title?: string;
    investment?: string;
    relatedInvestmentId?: string;
    holdings?: {
        key: string;
        name: string;
    }[];
};
export declare function inferLegacyTransaction(row: LegacyRow): LegacyInference | null;
export declare function backfillLegacyTransactions(connection: Connection): Promise<number>;
export {};
