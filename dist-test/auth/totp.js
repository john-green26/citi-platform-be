"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TOTP_WINDOW = exports.TOTP_PERIOD_SECONDS = exports.TOTP_DIGITS = void 0;
exports.base32Encode = base32Encode;
exports.base32Decode = base32Decode;
exports.generateSecret = generateSecret;
exports.hotp = hotp;
exports.totpStep = totpStep;
exports.totp = totp;
exports.isCodeShape = isCodeShape;
exports.verifyTotp = verifyTotp;
exports.otpauthUri = otpauthUri;
const node_crypto_1 = require("node:crypto");
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
exports.TOTP_DIGITS = 6;
exports.TOTP_PERIOD_SECONDS = 30;
exports.TOTP_WINDOW = 1;
function base32Encode(bytes) {
    let bits = 0;
    let value = 0;
    let output = '';
    for (const byte of bytes) {
        value = (value << 8) | byte;
        bits += 8;
        while (bits >= 5) {
            output += ALPHABET[(value >>> (bits - 5)) & 31];
            bits -= 5;
        }
    }
    if (bits > 0)
        output += ALPHABET[(value << (5 - bits)) & 31];
    return output;
}
function base32Decode(text) {
    const clean = text.toUpperCase().replace(/[=\s-]/g, '');
    let bits = 0;
    let value = 0;
    const output = [];
    for (const char of clean) {
        const index = ALPHABET.indexOf(char);
        if (index === -1)
            throw new Error('Not a base32 string.');
        value = (value << 5) | index;
        bits += 5;
        if (bits >= 8) {
            output.push((value >>> (bits - 8)) & 255);
            bits -= 8;
        }
    }
    return Buffer.from(output);
}
function generateSecret() {
    return base32Encode((0, node_crypto_1.randomBytes)(20));
}
function hotp(secret, counter) {
    const message = Buffer.alloc(8);
    message.writeBigUInt64BE(BigInt(counter));
    const digest = (0, node_crypto_1.createHmac)('sha1', secret).update(message).digest();
    const offset = digest[digest.length - 1] & 0x0f;
    const binary = ((digest[offset] & 0x7f) << 24) |
        ((digest[offset + 1] & 0xff) << 16) |
        ((digest[offset + 2] & 0xff) << 8) |
        (digest[offset + 3] & 0xff);
    return String(binary % 10 ** exports.TOTP_DIGITS).padStart(exports.TOTP_DIGITS, '0');
}
function totpStep(nowMs = Date.now()) {
    return Math.floor(nowMs / 1000 / exports.TOTP_PERIOD_SECONDS);
}
function totp(secretBase32, step = totpStep()) {
    return hotp(base32Decode(secretBase32), step);
}
function isCodeShape(code) {
    return typeof code === 'string' && /^\d{6}$/.test(code);
}
function verifyTotp(secretBase32, code, options = {}) {
    if (!isCodeShape(code))
        return null;
    const secret = base32Decode(secretBase32);
    const current = totpStep(options.nowMs ?? Date.now());
    const given = Buffer.from(code);
    for (let delta = -exports.TOTP_WINDOW; delta <= exports.TOTP_WINDOW; delta += 1) {
        const step = current + delta;
        if (options.afterStep !== undefined && step <= options.afterStep)
            continue;
        const expected = Buffer.from(hotp(secret, step));
        if (expected.length === given.length && (0, node_crypto_1.timingSafeEqual)(expected, given)) {
            return step;
        }
    }
    return null;
}
function otpauthUri(input) {
    const label = encodeURIComponent(`${input.issuer}:${input.account}`);
    const params = new URLSearchParams({
        secret: input.secret,
        issuer: input.issuer,
        algorithm: 'SHA1',
        digits: String(exports.TOTP_DIGITS),
        period: String(exports.TOTP_PERIOD_SECONDS),
    });
    return `otpauth://totp/${label}?${params.toString()}`;
}
//# sourceMappingURL=totp.js.map