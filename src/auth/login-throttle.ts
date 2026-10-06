import { HttpException, HttpStatus } from '@nestjs/common';
import { SIGN_IN_LIMIT_MESSAGE } from './messages';

export type Attempt = { count: number; resetAt: number };

/** Shared by this process and any other API process through the store. */
export interface AttemptStore {
  current(key: string): Promise<Attempt | null>;
  increment(key: string, windowMs: number): Promise<Attempt>;
  clear(key: string): Promise<void>;
}

/** Limits failed sign-in attempts for one email. */
export class LoginThrottle {
  constructor(
    private readonly store: AttemptStore,
    private readonly limit = 8,
    private readonly windowMs = 15 * 60 * 1000,
  ) {}

  async assertAllowed(key: string): Promise<void> {
    const entry = await this.store.current(key);
    if (entry && entry.resetAt > Date.now() && entry.count >= this.limit) {
      throw new HttpException(
        SIGN_IN_LIMIT_MESSAGE,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async recordFailure(key: string): Promise<void> {
    await this.store.increment(key, this.windowMs);
  }

  async recordSuccess(key: string): Promise<void> {
    await this.store.clear(key);
  }
}
