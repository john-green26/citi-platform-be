import { Connection, Types } from 'mongoose';
import { PRODUCTS } from './figures';

export type LegacyInference = {
  type: 'DEPOSIT' | 'WITHDRAWAL' | 'INVESTMENT_PURCHASE' | 'INVESTMENT_SALE';
  relatedInvestmentId?: string;
};

type LegacyRow = {
  type?: string;
  title?: string;
  investment?: string;
  relatedInvestmentId?: string;
  holdings?: { key: string; name: string }[];
};

/**
 * Fills in type and the investment key only when the title matches a known
 * cash movement or exactly one holding. Anything else stays untyped.
 */
export function inferLegacyTransaction(row: LegacyRow): LegacyInference | null {
  if (row.type?.trim()) return null;
  const title = row.title?.trim() ?? '';
  if (title === 'Deposit') return { type: 'DEPOSIT' };
  if (title === 'Withdrawal') return { type: 'WITHDRAWAL' };

  const toHolding = title.startsWith('Transfer to ');
  const fromHolding = title.startsWith('Transfer from ');
  if (!toHolding && !fromHolding) return null;
  const targetName = title
    .slice(toHolding ? 'Transfer to '.length : 'Transfer from '.length)
    .trim();
  if (!targetName) return null;
  if (row.investment?.trim() && row.investment.trim() !== targetName)
    return null;

  const type = toHolding ? 'INVESTMENT_PURCHASE' : 'INVESTMENT_SALE';
  const product = PRODUCTS.find((item) => item.name === targetName);
  if (product) {
    return {
      type,
      relatedInvestmentId: row.relatedInvestmentId?.trim() || product.key,
    };
  }

  const matches = (row.holdings ?? []).filter(
    (item) => item.name === targetName,
  );
  if (matches.length !== 1) return null;
  return {
    type,
    relatedInvestmentId: row.relatedInvestmentId?.trim() || matches[0].key,
  };
}

const UNTYPED = [{ type: '' }, { type: null }, { type: { $exists: false } }];

type StoredTransaction = {
  _id: Types.ObjectId;
  type?: string | null;
  title?: string;
  investment?: string;
  relatedInvestmentId?: string;
  accountId?: string;
};

type StoredHolding = {
  key?: string;
  name?: string;
  accountId?: string;
};

/** Persists a safe inference so a later reversal undoes the holding. */
export async function backfillLegacyTransactions(
  connection: Connection,
): Promise<number> {
  const transactions = connection.collection<StoredTransaction>('transactions');
  const investments = connection.collection<StoredHolding>('investments');
  const rows = await transactions.find({ $or: UNTYPED }).toArray();
  let updated = 0;
  for (const row of rows) {
    const accountId = typeof row.accountId === 'string' ? row.accountId : '';
    const owned = accountId
      ? await investments.find({ accountId }).toArray()
      : [];
    const inferred = inferLegacyTransaction({
      type: typeof row.type === 'string' ? row.type : '',
      title: typeof row.title === 'string' ? row.title : '',
      investment: typeof row.investment === 'string' ? row.investment : '',
      relatedInvestmentId:
        typeof row.relatedInvestmentId === 'string'
          ? row.relatedInvestmentId
          : '',
      holdings: owned.map((item) => ({
        key: String(item.key ?? ''),
        name: String(item.name ?? ''),
      })),
    });
    if (!inferred) continue;
    const $set: Record<string, string> = { type: inferred.type };
    if (
      inferred.relatedInvestmentId &&
      (typeof row.relatedInvestmentId !== 'string' ||
        !row.relatedInvestmentId.trim())
    ) {
      $set.relatedInvestmentId = inferred.relatedInvestmentId;
    }
    const result = await transactions.updateOne(
      { _id: row._id, $or: UNTYPED },
      { $set },
    );
    updated += result.modifiedCount;
  }
  return updated;
}
