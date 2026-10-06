import { Connection } from 'mongoose';
import { MONEY_COLLECTIONS, poundsToPence } from './money';

const MIGRATION_ID = 'money-pence-v1';

function asRecord(value: object): Record<string, unknown> {
  return value as Record<string, unknown>;
}

/** Converts stored pound floats to integer pence. Safe to run more than once. */
export async function convertLegacyMoneyDocuments(
  connection: Connection,
): Promise<number> {
  let converted = 0;
  for (const [name, fields] of Object.entries(MONEY_COLLECTIONS)) {
    const collection = connection.collection(name);
    const cursor = collection.find({ moneyUnit: { $ne: 'pence' } });
    for await (const doc of cursor) {
      const record = asRecord(doc);
      const $set: Record<string, unknown> = { moneyUnit: 'pence' };
      for (const field of fields) {
        const value = record[field];
        if (typeof value === 'number') $set[field] = poundsToPence(value);
      }
      const result = await collection.updateOne(
        { _id: doc._id, moneyUnit: { $ne: 'pence' } },
        { $set },
      );
      converted += result.modifiedCount;
    }
  }
  return converted;
}

/**
 * One-time scan. A second process can scan at the same time: each document
 * update matches only while `moneyUnit` is still missing, so a penny is not
 * multiplied twice. Later startups skip the scan.
 */
export async function migrateStoredMoney(
  connection: Connection,
): Promise<void> {
  const migrations = connection.collection<{
    _id: string;
    done?: boolean;
    finishedAt?: Date;
  }>('migrations');
  const existing = await migrations.findOne({ _id: MIGRATION_ID });
  if (existing?.done === true) return;
  await convertLegacyMoneyDocuments(connection);
  await migrations.updateOne(
    { _id: MIGRATION_ID },
    { $set: { done: true, finishedAt: new Date() } },
    { upsert: true },
  );
}
