"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.KYC_REQUIREMENTS = exports.KYC_KIND_LABELS = exports.KYC_FILE_REFUSED = exports.DEFAULT_KYC_MAX_BYTES = void 0;
exports.sniffKycFile = sniffKycFile;
exports.kycMaxBytes = kycMaxBytes;
exports.kycStorageDir = kycStorageDir;
exports.fileDigest = fileDigest;
exports.safeOriginalName = safeOriginalName;
exports.requirementState = requirementState;
const node_crypto_1 = require("node:crypto");
const node_path_1 = require("node:path");
exports.DEFAULT_KYC_MAX_BYTES = 10 * 1024 * 1024;
function sniffKycFile(bytes) {
    if (bytes.length >= 5 && bytes.subarray(0, 5).toString('latin1') === '%PDF-')
        return { mimeType: 'application/pdf', extension: 'pdf' };
    if (bytes.length >= 3 &&
        bytes[0] === 0xff &&
        bytes[1] === 0xd8 &&
        bytes[2] === 0xff)
        return { mimeType: 'image/jpeg', extension: 'jpg' };
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    if (bytes.length >= 8 && bytes.subarray(0, 8).equals(png))
        return { mimeType: 'image/png', extension: 'png' };
    return null;
}
exports.KYC_FILE_REFUSED = 'Upload a PDF, JPEG, or PNG file. Other file types are not accepted.';
function kycMaxBytes(raw) {
    const megabytes = Number(raw);
    if (!Number.isFinite(megabytes) || megabytes <= 0 || megabytes > 100)
        return exports.DEFAULT_KYC_MAX_BYTES;
    return Math.floor(megabytes * 1024 * 1024);
}
function kycStorageDir(raw, cwd = process.cwd()) {
    return (0, node_path_1.resolve)(cwd, raw?.trim() || 'data/kyc');
}
function fileDigest(bytes) {
    return (0, node_crypto_1.createHash)('sha256').update(bytes).digest('hex');
}
function safeOriginalName(name, fallback) {
    const base = (name ?? '')
        .split(/[\\/]/)
        .pop()
        ?.replace(/[^\w.() -]+/g, '_')
        .trim();
    return base && base !== '.' && base !== '..' ? base.slice(0, 120) : fallback;
}
exports.KYC_KIND_LABELS = {
    PASSPORT: 'Passport',
    DRIVING_LICENCE: 'Driving licence',
    NATIONAL_ID: 'National identity card',
    PROOF_OF_ADDRESS: 'Proof of address',
};
exports.KYC_REQUIREMENTS = [
    {
        key: 'identity',
        label: 'Photo identity document',
        kinds: ['PASSPORT', 'DRIVING_LICENCE', 'NATIONAL_ID'],
    },
    { key: 'address', label: 'Proof of address', kinds: ['PROOF_OF_ADDRESS'] },
];
function requirementState(documents) {
    return exports.KYC_REQUIREMENTS.map((requirement) => {
        const matching = documents.filter((doc) => requirement.kinds.includes(doc.kind));
        const status = matching.some((doc) => doc.status === 'APPROVED')
            ? 'APPROVED'
            : matching.some((doc) => doc.status === 'PENDING')
                ? 'PENDING'
                : matching.length
                    ? 'REJECTED'
                    : 'MISSING';
        return { key: requirement.key, label: requirement.label, status };
    });
}
//# sourceMappingURL=kyc-files.js.map