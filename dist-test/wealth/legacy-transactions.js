"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.inferLegacyTransaction = inferLegacyTransaction;
exports.backfillLegacyTransactions = backfillLegacyTransactions;
const figures_1 = require("./figures");
function inferLegacyTransaction(row) {
    if (row.type?.trim())
        return null;
    const title = row.title?.trim() ?? '';
    if (title === 'Deposit')
        return { type: 'DEPOSIT' };
    if (title === 'Withdrawal')
        return { type: 'WITHDRAWAL' };
    const toHolding = title.startsWith('Transfer to ');
    const fromHolding = title.startsWith('Transfer from ');
    if (!toHolding && !fromHolding)
        return null;
    const targetName = title
        .slice(toHolding ? 'Transfer to '.length : 'Transfer from '.length)
        .trim();
    if (!targetName)
        return null;
    if (row.investment?.trim() && row.investment.trim() !== targetName)
        return null;
    const type = toHolding ? 'INVESTMENT_PURCHASE' : 'INVESTMENT_SALE';
    const product = figures_1.PRODUCTS.find((item) => item.name === targetName);
    if (product) {
        return {
            type,
            relatedInvestmentId: row.relatedInvestmentId?.trim() || product.key,
        };
    }
    const matches = (row.holdings ?? []).filter((item) => item.name === targetName);
    if (matches.length !== 1)
        return null;
    return {
        type,
        relatedInvestmentId: row.relatedInvestmentId?.trim() || matches[0].key,
    };
}
const UNTYPED = [{ type: '' }, { type: null }, { type: { $exists: false } }];
async function backfillLegacyTransactions(connection) {
    const transactions = connection.collection('transactions');
    const investments = connection.collection('investments');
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
            relatedInvestmentId: typeof row.relatedInvestmentId === 'string'
                ? row.relatedInvestmentId
                : '',
            holdings: owned.map((item) => ({
                key: String(item.key ?? ''),
                name: String(item.name ?? ''),
            })),
        });
        if (!inferred)
            continue;
        const $set = { type: inferred.type };
        if (inferred.relatedInvestmentId &&
            (typeof row.relatedInvestmentId !== 'string' ||
                !row.relatedInvestmentId.trim())) {
            $set.relatedInvestmentId = inferred.relatedInvestmentId;
        }
        const result = await transactions.updateOne({ _id: row._id, $or: UNTYPED }, { $set });
        updated += result.modifiedCount;
    }
    return updated;
}
//# sourceMappingURL=legacy-transactions.js.map