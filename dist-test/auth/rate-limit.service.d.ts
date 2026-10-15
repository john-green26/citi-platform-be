import { Model } from 'mongoose';
import { RateLimitCounter } from '../wealth/schemas';
import { Attempt, AttemptStore } from './login-throttle';
export declare function generalRateLimit(): number;
export declare function authRateLimit(): number;
export declare function rateLimitWindowMs(): number;
export declare class RateLimitService implements AttemptStore {
    private readonly counters;
    constructor(counters: Model<RateLimitCounter>);
    current(key: string): Promise<Attempt | null>;
    increment(key: string, windowMs: number): Promise<Attempt>;
    clear(key: string): Promise<void>;
    consume(key: string, limit: number, windowMs: number, message?: string): Promise<void>;
}
