export type Attempt = {
    count: number;
    resetAt: number;
};
export interface AttemptStore {
    current(key: string): Promise<Attempt | null>;
    increment(key: string, windowMs: number): Promise<Attempt>;
    clear(key: string): Promise<void>;
}
export declare class LoginThrottle {
    private readonly store;
    private readonly limit;
    private readonly windowMs;
    constructor(store: AttemptStore, limit?: number, windowMs?: number);
    assertAllowed(key: string): Promise<void>;
    recordFailure(key: string): Promise<void>;
    recordSuccess(key: string): Promise<void>;
}
