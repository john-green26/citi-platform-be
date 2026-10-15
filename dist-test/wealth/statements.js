"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pounds = pounds;
exports.signedPounds = signedPounds;
exports.statementFileName = statementFileName;
exports.statementLines = statementLines;
exports.statementPdf = statementPdf;
const pdf_1 = require("./pdf");
function pounds(value) {
    const sign = value < 0 ? '-' : '';
    return `${sign}£${Math.abs(value).toLocaleString('en-GB', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}
function signedPounds(value) {
    return value > 0 ? `+${pounds(value)}` : pounds(value);
}
function statementFileName(slug, accountId, at) {
    const stamp = at.toISOString().slice(0, 10);
    return `${slug}-${accountId.slice(-4)}-${stamp}.pdf`;
}
function statementLines(input) {
    const lines = [
        { text: 'Citi Prime Brokerage', size: 9, bold: true },
        { text: input.title, size: 20, bold: true, gap: 6 },
        { text: input.period, size: 10, gap: 2 },
        { text: `Account holder`, bold: true, gap: 14, right: input.holder },
        { text: 'Account', right: `•••• ${input.accountId.slice(-4)}` },
        { text: 'Membership', right: `${input.membership} account` },
        { text: 'Base currency', right: input.baseCurrency },
        {
            text: 'Prepared',
            right: input.generatedAt.toISOString().replace('T', ' ').slice(0, 16) + ' UTC',
        },
        { text: 'Balances', size: 13, bold: true, gap: 16 },
        { text: 'Current balance', right: pounds(input.summary.currentBalance) },
        { text: 'Available cash', right: pounds(input.summary.availableCash) },
        {
            text: 'Actively invested',
            right: pounds(input.summary.activelyInvested),
        },
        { text: 'Growth to date', right: signedPounds(input.summary.growthToDate) },
        { text: 'Holdings', size: 13, bold: true, gap: 16 },
    ];
    if (!input.holdings.length) {
        lines.push({ text: 'No product accounts are recorded.' });
    }
    for (const holding of input.holdings) {
        lines.push({
            text: `${holding.name} · ${holding.mask}`,
            right: pounds(holding.currentValue),
        });
        lines.push({
            text: `   Invested ${pounds(holding.invested)} · Recorded change ${signedPounds(holding.profit)}`,
            size: 8.5,
        });
    }
    lines.push({ text: 'Activity', size: 13, bold: true, gap: 16 });
    if (!input.transactions.length) {
        lines.push({ text: 'No transactions are recorded for this period.' });
    }
    for (const row of input.transactions) {
        lines.push({
            text: `${row.sortKey}  ${row.reference}  ${row.title} — ${row.status}`,
            right: signedPounds(row.amount),
        });
        lines.push({
            text: `   Balance after ${pounds(row.balanceAfter)}`,
            size: 8.5,
        });
    }
    lines.push({ text: input.disclaimer, size: 8.5, gap: 18 });
    lines.push({
        text: 'This document was generated from the records held on your account at the time shown above.',
        size: 8.5,
    });
    return lines;
}
function statementPdf(input) {
    return (0, pdf_1.buildPdf)({
        title: `${input.title} — ${input.holder}`,
        author: 'Citi Prime Brokerage',
        created: input.generatedAt,
        lines: statementLines(input),
    });
}
//# sourceMappingURL=statements.js.map