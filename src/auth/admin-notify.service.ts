import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Account, Notification } from '../wealth/schemas';

/**
 * Writes one notification on every active administrator account.
 * A failure here must not undo the ledger change that triggered it.
 */
@Injectable()
export class AdminNotifyService {
  constructor(
    @InjectModel(Account.name) private readonly accounts: Model<Account>,
    @InjectModel(Notification.name)
    private readonly notifications: Model<Notification>,
  ) {}

  async notify(input: {
    key: string;
    title: string;
    body: string;
    href?: string;
  }): Promise<void> {
    try {
      const admins = await this.accounts
        .find({ role: 'ADMIN', status: 'Active' })
        .select('accountId')
        .lean();
      if (admins.length === 0) return;
      await this.notifications.insertMany(
        admins.map((admin) => ({
          accountId: admin.accountId,
          key: input.key,
          title: input.title,
          body: input.body,
          read: false,
          href: input.href ?? '/admin',
        })),
        { ordered: false },
      );
    } catch (error) {
      if (isDuplicate(error)) return;
      console.error('Admin notification was not stored.');
    }
  }
}

function isDuplicate(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  if ('code' in error && (error as { code?: number }).code === 11000) {
    return true;
  }
  const writeErrors =
    'writeErrors' in error
      ? (error as { writeErrors?: { code?: number }[] }).writeErrors
      : undefined;
  return (
    Array.isArray(writeErrors) &&
    writeErrors.length > 0 &&
    writeErrors.every((item) => item.code === 11000)
  );
}
