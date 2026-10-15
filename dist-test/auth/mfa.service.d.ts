import { ConfigService } from '@nestjs/config';
import { Model } from 'mongoose';
import { Account, AuditLog, MfaChallenge } from '../wealth/schemas';
import { AdminNotifyService } from './admin-notify.service';
import { RateLimitService } from './rate-limit.service';
export declare const MFA_CHALLENGE_TTL_MS: number;
export declare const MFA_CODE_INCORRECT = "That code is not correct.";
export declare const MFA_CODE_REQUIRED = "Enter the 6-digit code from your authenticator app.";
export declare class MfaService {
    private readonly config;
    private readonly accounts;
    private readonly challenges;
    private readonly audits;
    private readonly alerts;
    private readonly throttle;
    constructor(config: ConfigService, rates: RateLimitService, accounts: Model<Account>, challenges: Model<MfaChallenge>, audits: Model<AuditLog>, alerts: AdminNotifyService);
    issuer(): string;
    status(account: Pick<Account, 'mfaEnabled'> & {
        mfaPendingSecret?: string;
    }): {
        enrolled: boolean;
        enforced: boolean;
        available: boolean;
        pending: boolean;
        method: "totp";
        reason: string;
    };
    statusFor(accountId: string): Promise<{
        enrolled: boolean;
        enforced: boolean;
        available: boolean;
        pending: boolean;
        method: "totp";
        reason: string;
    }>;
    beginEnrolment(accountId: string): Promise<{
        enrolled: boolean;
        pending: boolean;
        method: "totp";
        issuer: string;
        account: string;
        secret: string;
        otpauth: string;
        digits: number;
        period: number;
    }>;
    confirmEnrolment(accountId: string, code: string, ip: string): Promise<{
        enrolled: boolean;
        enforced: boolean;
        available: boolean;
        pending: boolean;
        method: "totp";
        reason: string;
    }>;
    disable(accountId: string, password: string, code: string, ip: string): Promise<{
        enrolled: boolean;
        enforced: boolean;
        available: boolean;
        pending: boolean;
        method: "totp";
        reason: string;
    }>;
    resetForClient(actorId: string, accountId: string, ip: string): Promise<{
        enrolled: boolean;
        enforced: boolean;
        available: boolean;
        pending: boolean;
        method: "totp";
        reason: string;
    }>;
    openChallenge(accountId: string): Promise<string>;
    completeChallenge(token: string, code: string): Promise<string>;
    assertSignInCode(accountId: string, code: string | undefined): Promise<void>;
    private checkCode;
    private audit;
}
