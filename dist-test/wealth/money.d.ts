import { Schema } from 'mongoose';
export declare const MONEY_COLLECTIONS: Record<string, readonly string[]>;
export declare function poundsToPence(pounds: number): number;
export declare function penceToPounds(pence: number): number;
export declare function minorUnits(schema: Schema, fields: readonly string[]): void;
