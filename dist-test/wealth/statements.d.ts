import { type PdfLine } from './pdf';
export type StatementInput = {
    title: string;
    period: string;
    holder: string;
    accountId: string;
    membership: string;
    baseCurrency: string;
    generatedAt: Date;
    summary: {
        currentBalance: number;
        availableCash: number;
        activelyInvested: number;
        growthToDate: number;
    };
    holdings: {
        name: string;
        mask: string;
        invested: number;
        currentValue: number;
        profit: number;
    }[];
    transactions: {
        dateLabel: string;
        sortKey: string;
        reference: string;
        title: string;
        status: string;
        amount: number;
        balanceAfter: number;
    }[];
    disclaimer: string;
};
export declare function pounds(value: number): string;
export declare function signedPounds(value: number): string;
export declare function statementFileName(slug: string, accountId: string, at: Date): string;
export declare function statementLines(input: StatementInput): PdfLine[];
export declare function statementPdf(input: StatementInput): Buffer;
