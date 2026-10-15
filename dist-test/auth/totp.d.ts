export declare const TOTP_DIGITS = 6;
export declare const TOTP_PERIOD_SECONDS = 30;
export declare const TOTP_WINDOW = 1;
export declare function base32Encode(bytes: Buffer): string;
export declare function base32Decode(text: string): Buffer;
export declare function generateSecret(): string;
export declare function hotp(secret: Buffer, counter: number | bigint): string;
export declare function totpStep(nowMs?: number): number;
export declare function totp(secretBase32: string, step?: number): string;
export declare function isCodeShape(code: unknown): code is string;
export declare function verifyTotp(secretBase32: string, code: string, options?: {
    nowMs?: number;
    afterStep?: number;
}): number | null;
export declare function otpauthUri(input: {
    issuer: string;
    account: string;
    secret: string;
}): string;
