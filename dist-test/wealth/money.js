"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MONEY_COLLECTIONS = void 0;
exports.poundsToPence = poundsToPence;
exports.penceToPounds = penceToPounds;
exports.minorUnits = minorUnits;
const LOADED_AS_POUNDS = Symbol('loadedAsPounds');
const convertedFilters = new WeakSet();
const convertedUpdates = new WeakSet();
exports.MONEY_COLLECTIONS = {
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
function poundsToPence(pounds) {
    if (!Number.isFinite(pounds))
        return 0;
    const sign = pounds < 0 ? -1 : 1;
    const text = Math.abs(pounds).toFixed(2);
    const [whole, frac] = text.split('.');
    return sign * (Number(whole) * 100 + Number(frac));
}
function penceToPounds(pence) {
    if (!Number.isFinite(pence))
        return 0;
    return Math.round(pence) / 100;
}
function minorUnits(schema, fields) {
    schema.add({
        moneyUnit: { type: String, default: 'pence' },
    });
    schema.pre('save', function () {
        const doc = this;
        if (doc.$locals.minorWritePrepared)
            return;
        for (const field of fields) {
            if (doc.isNew || doc.isModified(field)) {
                const value = doc.get(field);
                if (typeof value === 'number')
                    doc.set(field, poundsToPence(value));
            }
        }
        doc.set('moneyUnit', 'pence');
        doc.$locals.minorWritePrepared = true;
        doc.$locals[LOADED_AS_POUNDS] = false;
    });
    schema.post('save', function () {
        restoreDocument(this, fields);
    });
    schema.post('init', function () {
        restoreDocument(this, fields);
    });
    schema.pre('insertMany', (docs) => {
        if (!Array.isArray(docs))
            return;
        for (const row of docs)
            stampIncoming(row, fields);
    });
    schema.pre([
        'find',
        'findOne',
        'findOneAndUpdate',
        'updateOne',
        'updateMany',
        'countDocuments',
    ], function () {
        const filter = this.getFilter();
        convertFilter(filter, fields);
        if (typeof this.getUpdate === 'function') {
            const update = this.getUpdate();
            if (update && typeof update === 'object' && !Array.isArray(update)) {
                convertUpdate(update, fields);
            }
        }
    });
    schema.post('find', (result) => {
        convertLoaded(result, fields);
    });
    schema.post('findOne', (result) => {
        convertLoaded(result, fields);
    });
    schema.post('findOneAndUpdate', (result) => {
        convertLoaded(result, fields);
    });
}
function stampIncoming(row, fields) {
    if (!row || typeof row !== 'object')
        return;
    const record = row;
    for (const field of fields) {
        if (typeof record[field] === 'number') {
            record[field] = poundsToPence(record[field]);
        }
    }
    record.moneyUnit = 'pence';
}
function restoreDocument(doc, fields) {
    if (doc.$locals[LOADED_AS_POUNDS])
        return;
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
function convertLoaded(result, fields) {
    if (!result)
        return;
    if (Array.isArray(result)) {
        for (const item of result)
            convertLoaded(item, fields);
        return;
    }
    if (typeof result !== 'object')
        return;
    if (isDocument(result)) {
        restoreDocument(result, fields);
        return;
    }
    const record = result;
    if (record[LOADED_AS_POUNDS])
        return;
    for (const field of fields) {
        const value = record[field];
        if (typeof value === 'number')
            record[field] = penceToPounds(value);
    }
    Object.defineProperty(record, LOADED_AS_POUNDS, { value: true });
}
function isDocument(value) {
    return ('unmarkModified' in value &&
        typeof value.unmarkModified === 'function');
}
function convertFilter(filter, fields) {
    if (!filter || convertedFilters.has(filter))
        return;
    convertedFilters.add(filter);
    for (const field of fields) {
        const value = filter[field];
        if (typeof value === 'number') {
            filter[field] = poundsToPence(value);
            continue;
        }
        if (!value || typeof value !== 'object' || Array.isArray(value))
            continue;
        const ops = value;
        for (const op of ['$gte', '$gt', '$lte', '$lt', '$eq', '$ne']) {
            if (typeof ops[op] === 'number')
                ops[op] = poundsToPence(ops[op]);
        }
    }
}
function convertUpdate(update, fields) {
    if (convertedUpdates.has(update))
        return;
    convertedUpdates.add(update);
    for (const operator of ['$inc', '$set', '$min', '$max']) {
        const payload = update[operator];
        if (!payload || typeof payload !== 'object' || Array.isArray(payload))
            continue;
        stampIncoming(payload, fields);
        delete payload.moneyUnit;
    }
    for (const field of fields) {
        if (typeof update[field] === 'number') {
            update[field] = poundsToPence(update[field]);
        }
    }
}
//# sourceMappingURL=money.js.map