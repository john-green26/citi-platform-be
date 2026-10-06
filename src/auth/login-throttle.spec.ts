import { HttpException } from '@nestjs/common';
import { Attempt, AttemptStore, LoginThrottle } from './login-throttle';

describe('login throttle', () => {
  it('blocks a key after the failure limit and clears it after success', async () => {
    const throttle = new LoginThrottle(memoryStore(), 2, 60_000);
    await throttle.assertAllowed('ada@example.com');
    await throttle.recordFailure('ada@example.com');
    await throttle.assertAllowed('ada@example.com');
    await throttle.recordFailure('ada@example.com');
    await expect(
      throttle.assertAllowed('ada@example.com'),
    ).rejects.toBeInstanceOf(HttpException);
    await throttle.recordSuccess('ada@example.com');
    await expect(
      throttle.assertAllowed('ada@example.com'),
    ).resolves.toBeUndefined();
  });

  it('does not let one email lock another', async () => {
    const throttle = new LoginThrottle(memoryStore(), 1, 60_000);
    await throttle.recordFailure('one@example.com');
    await expect(
      throttle.assertAllowed('two@example.com'),
    ).resolves.toBeUndefined();
  });
});

function memoryStore(): AttemptStore {
  const attempts = new Map<string, Attempt>();
  return {
    current(key) {
      const entry = attempts.get(key);
      if (!entry || entry.resetAt <= Date.now()) return Promise.resolve(null);
      return Promise.resolve(entry);
    },
    increment(key, windowMs) {
      const existing = attempts.get(key);
      if (!existing || existing.resetAt <= Date.now()) {
        const created = { count: 1, resetAt: Date.now() + windowMs };
        attempts.set(key, created);
        return Promise.resolve(created);
      }
      existing.count += 1;
      return Promise.resolve(existing);
    },
    clear(key) {
      attempts.delete(key);
      return Promise.resolve();
    },
  };
}
