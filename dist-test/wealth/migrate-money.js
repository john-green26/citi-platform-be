"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.convertLegacyMoneyDocuments = convertLegacyMoneyDocuments;
exports.migrateStoredMoney = migrateStoredMoney;
const money_1 = require("./money");
const MIGRATION_ID = 'money-pence-v1';
function asRecord(value) {
    return value;
}
async function convertLegacyMoneyDocuments(connection) {
    let converted = 0;
    for (const [name, fields] of Object.entries(money_1.MONEY_COLLECTIONS)) {
        const collection = connection.collection(name);
        const cursor = collection.find({ moneyUnit: { $ne: 'pence' } });
        for await (const doc of cursor) {
            const record = asRecord(doc);
            const $set = { moneyUnit: 'pence' };
            for (const field of fields) {
                const value = record[field];
                if (typeof value === 'number')
                    $set[field] = (0, money_1.poundsToPence)(value);
            }
            const result = await collection.updateOne({ _id: doc._id, moneyUnit: { $ne: 'pence' } }, { $set });
            converted += result.modifiedCount;
        }
    }
    return converted;
}
async function migrateStoredMoney(connection) {
    const migrations = connection.collection('migrations');
    const existing = await migrations.findOne({ _id: MIGRATION_ID });
    if (existing?.done === true)
        return;
    await convertLegacyMoneyDocuments(connection);
    await migrations.updateOne({ _id: MIGRATION_ID }, { $set: { done: true, finishedAt: new Date() } }, { upsert: true });
}
//# sourceMappingURL=migrate-money.js.map