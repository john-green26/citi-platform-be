import { Schema } from 'mongoose';

const LOADED_AS_POUNDS = Symbol('loadedAsPounds');
const convertedFilters = new WeakSet<object>();
const convertedUpdates = new WeakSet<object>();

/** Collections whose money fields are stored as integer pence. */
export const MONEY_COLLECTIONS: Record<string, readonly string[]> = {
  accounts: ['availableCash'],
  investments: [
    'invested',
    'currentValue',
    'profit',
    'purchasePrice',
    'currentPrice',
    'expectedReturn',
    'actualReturn',
  ],
  transactions: ['amount', 'balanceAfter'],
  bonds: ['faceValue', 'minimumInvestment'],
  bond_holdings: ['amount', 'purchasePrice'],
  stocks: ['currentPrice'],
  stock_holdings: ['amount', 'purchasePrice'],
};

/**
 * Pounds at the API boundary → integer pence.
 * `toFixed(2)` keeps a stored 10.55 (and binary values such as 19.99) on the
 * same penny instead of truncating the float.
 */
export function poundsToPence(pounds: number): number {
  if (!Number.isFinite(pounds)) return 0;
  const sign = pounds < 0 ? -1 : 1;
  const text = Math.abs(pounds).toFixed(2);
  const [whole, frac] = text.split('.');
  return sign * (Number(whole) * 100 + Number(frac));
}

/** Integer pence from MongoDB → pounds for the API. */
export function penceToPounds(pence: number): number {
  if (!Number.isFinite(pence)) return 0;
  return Math.round(pence) / 100;
}

type MoneyDocument = {
  get(path: string): unknown;
  set(path: string, value: unknown): unknown;
  unmarkModified(path: string): void;
  isNew: boolean;
  isModified(path: string): boolean;
  $locals: Record<string | symbol, boolean>;
};

/** Read pence from MongoDB and keep pounds on the document the services use. */
export function minorUnits(schema: Schema, fields: readonly string[]): void {
  schema.add({
    moneyUnit: { type: String, default: 'pence' },
  });

  schema.pre('save', function () {
    const doc = this as unknown as MoneyDocument;
    if (doc.$locals.minorWritePrepared) return;
    for (const field of fields) {
      if (doc.isNew || doc.isModified(field)) {
        const value = doc.get(field);
        if (typeof value === 'number') doc.set(field, poundsToPence(value));
      }
    }
    doc.set('moneyUnit', 'pence');
    doc.$locals.minorWritePrepared = true;
    doc.$locals[LOADED_AS_POUNDS] = false;
  });

  schema.post('save', function () {
    restoreDocument(this as unknown as MoneyDocument, fields);
  });

  schema.post('init', function () {
    restoreDocument(this as unknown as MoneyDocument, fields);
  });

  schema.pre('insertMany', (docs: unknown) => {
    if (!Array.isArray(docs)) return;
    for (const row of docs) stampIncoming(row, fields);
  });

  schema.pre(
    [
      'find',
      'findOne',
      'findOneAndUpdate',
      'updateOne',
      'updateMany',
      'countDocuments',
    ],
    function () {
      const filter = this.getFilter() as Record<string, unknown>;
      convertFilter(filter, fields);
      if (typeof this.getUpdate === 'function') {
        const update = this.getUpdate();
        if (update && typeof update === 'object' && !Array.isArray(update)) {
          convertUpdate(update as Record<string, unknown>, fields);
        }
      }
    },
  );

  schema.post('find', (result: unknown) => {
    convertLoaded(result, fields);
  });
  schema.post('findOne', (result: unknown) => {
    convertLoaded(result, fields);
  });
  schema.post('findOneAndUpdate', (result: unknown) => {
    convertLoaded(result, fields);
  });
}

function stampIncoming(row: unknown, fields: readonly string[]) {
  if (!row || typeof row !== 'object') return;
  const record = row as Record<string, unknown>;
  for (const field of fields) {
    if (typeof record[field] === 'number') {
      record[field] = poundsToPence(record[field]);
    }
  }
  record.moneyUnit = 'pence';
}

function restoreDocument(doc: MoneyDocument, fields: readonly string[]) {
  if (doc.$locals[LOADED_AS_POUNDS]) return;
  for (const field of fields) {
    const value = doc.get(field);
    if (typeof value === 'number') {
      doc.set(field, penceToPounds(value));
      doc.unmarkModified(field);
    }
  }
  doc.$locals[LOADED_AS_POUNDS] = true;
  doc.$locals.minorWritePrepared = false;
}

function convertLoaded(result: unknown, fields: readonly string[]) {
  if (!result) return;
  if (Array.isArray(result)) {
    for (const item of result) convertLoaded(item, fields);
    return;
  }
  if (typeof result !== 'object') return;
  if (isDocument(result)) {
    restoreDocument(result, fields);
    return;
  }
  const record = result as Record<string | symbol, unknown>;
  if (record[LOADED_AS_POUNDS]) return;
  for (const field of fields) {
    const value = record[field];
    if (typeof value === 'number') record[field] = penceToPounds(value);
  }
  Object.defineProperty(record, LOADED_AS_POUNDS, { value: true });
}

function isDocument(value: object): value is MoneyDocument {
  return (
    'unmarkModified' in value &&
    typeof (value as { unmarkModified?: unknown }).unmarkModified === 'function'
  );
}

function convertFilter(
  filter: Record<string, unknown>,
  fields: readonly string[],
) {
  if (!filter || convertedFilters.has(filter)) return;
  convertedFilters.add(filter);
  for (const field of fields) {
    const value = filter[field];
    if (typeof value === 'number') {
      filter[field] = poundsToPence(value);
      continue;
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    const ops = value as Record<string, unknown>;
    for (const op of ['$gte', '$gt', '$lte', '$lt', '$eq', '$ne'] as const) {
      if (typeof ops[op] === 'number') ops[op] = poundsToPence(ops[op]);
    }
  }
}

function convertUpdate(
  update: Record<string, unknown>,
  fields: readonly string[],
) {
  if (convertedUpdates.has(update)) return;
  convertedUpdates.add(update);
  for (const operator of ['$inc', '$set', '$min', '$max'] as const) {
    const payload = update[operator];
    if (!payload || typeof payload !== 'object' || Array.isArray(payload))
      continue;
    stampIncoming(payload, fields);
    delete (payload as Record<string, unknown>).moneyUnit;
  }
  for (const field of fields) {
    if (typeof update[field] === 'number') {
      update[field] = poundsToPence(update[field]);
    }
  }
}
