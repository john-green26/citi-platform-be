import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { RateLimitCounter } from '../wealth/schemas';
import { Attempt, AttemptStore } from './login-throttle';
import { RATE_LIMIT_MESSAGE } from './messages';

const WINDOW_MS = 15 * 60 * 1000;

function positiveInt(raw: string | undefined, fallback: number): number {
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return fallback;
  return Math.floor(value);
}

/** High enough that one office sharing a public address can keep working. */
export function generalRateLimit(): number {
  return positiveInt(process.env.RATE_LIMIT_GENERAL, 1500);
}

/** Sign-in and password changes, per address. The per-email lockout is separate. */
export function authRateLimit(): number {
  return positiveInt(process.env.RATE_LIMIT_AUTH, 120);
}

export function rateLimitWindowMs(): number {
  return positiveInt(process.env.RATE_LIMIT_WINDOW_MS, WINDOW_MS);
}

@Injectable()
export class RateLimitService implements AttemptStore {
  constructor(
    @InjectModel(RateLimitCounter.name)
    private readonly counters: Model<RateLimitCounter>,
  ) {}

  async current(key: string): Promise<Attempt | null> {
    const doc = await this.counters
      .findOne({ key, resetAt: { $gt: new Date() } })
      .lean();
    if (!doc) return null;
    return { count: doc.count, resetAt: new Date(doc.resetAt).getTime() };
  }

  async increment(key: string, windowMs: number): Promise<Attempt> {
    const now = new Date();
    const resetAt = new Date(now.getTime() + windowMs);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const doc = await this.counters.findOneAndUpdate(
          { key },
          [
            {
              $set: {
                key,
                count: {
                  $cond: [
                    { $gt: [{ $ifNull: ['$resetAt', new Date(0)] }, now] },
                    { $add: [{ $ifNull: ['$count', 0] }, 1] },
                    1,
                  ],
                },
                resetAt: {
                  $cond: [
                    { $gt: [{ $ifNull: ['$resetAt', new Date(0)] }, now] },
                    '$resetAt',
                    resetAt,
                  ],
                },
              },
            },
          ],
          {
            upsert: true,
            returnDocument: 'after',
            updatePipeline: true,
          },
        );
        if (!doc) continue;
        return { count: doc.count, resetAt: new Date(doc.resetAt).getTime() };
      } catch (error) {
        if (!isDuplicateKey(error) || attempt === 2) throw error;
      }
    }
    throw new Error('Could not update the rate limit counter.');
  }

  async clear(key: string): Promise<void> {
    await this.counters.deleteOne({ key });
  }

  async consume(
    key: string,
    limit: number,
    windowMs: number,
    message = RATE_LIMIT_MESSAGE,
  ): Promise<void> {
    const entry = await this.increment(key, windowMs);
    if (entry.count > limit) {
      throw new HttpException(message, HttpStatus.TOO_MANY_REQUESTS);
    }
  }
}

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: number }).code === 11000
  );
}
