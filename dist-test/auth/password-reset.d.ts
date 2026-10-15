export declare const PASSWORD_RESET_UNAVAILABLE = "Password reset email is not configured. No reset link was sent.";
export declare const PASSWORD_RESET_INVALID = "This reset link is not valid.";
export declare const PASSWORD_RESET_SPENT = "This reset link has expired or was already used. Request a new one.";
export declare const PASSWORD_RESET_SEND_FAILED = "The reset email could not be sent. No reset link was created.";
export declare const DEFAULT_RESET_TTL_MINUTES = 30;
export declare function passwordResetRefusal(mailHost: string | undefined, mailFrom: string | undefined): string;
export declare function newResetToken(): string;
export declare function hashResetToken(token: string): string;
export declare function isResetTokenShape(token: unknown): token is string;
export declare function resetTtlMs(raw: string | undefined): number;
export declare function resetLinkBase(appUrl: string | undefined, corsOrigin: string | undefined): string;
export declare function resetLink(base: string, token: string): string;
export declare function maskEmail(email: string): string;
export declare function resetEmail(input: {
    link: string;
    minutes: number;
}): {
    subject: string;
    text: string;
    html: string;
};
export declare function mfaStatus(input: {
    enrolled: boolean;
    pending?: boolean;
}): {
    enrolled: boolean;
    enforced: boolean;
    available: boolean;
    pending: boolean;
    method: 'totp';
    reason: string;
};
