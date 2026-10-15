import { ConfigService } from '@nestjs/config';
import { Model } from 'mongoose';
import { Account, AuditLog, PasswordReset } from '../wealth/schemas';
import { AdminNotifyService } from './admin-notify.service';
import { AuthService } from './auth.service';
import { MailService } from './mail.service';
import { MfaService } from './mfa.service';
export declare class PasswordResetService {
    private readonly config;
    private readonly mail;
    private readonly auth;
    private readonly mfa;
    private readonly alerts;
    private readonly accounts;
    private readonly resets;
    private readonly audits;
    constructor(config: ConfigService, mail: MailService, auth: AuthService, mfa: MfaService, alerts: AdminNotifyService, accounts: Model<Account>, resets: Model<PasswordReset>, audits: Model<AuditLog>);
    request(email: string, ip: string): Promise<{
        sent: true;
        expiresInMinutes: number;
    }>;
    validate(token: string): Promise<{
        valid: true;
        email: string;
        expiresAt: Date;
        mfaRequired: boolean;
    }>;
    complete(input: {
        token: string;
        password: string;
        confirm: string;
        code?: string;
        ip: string;
    }): Promise<{
        status: 'Updated';
    }>;
    private liveToken;
    private assertPassword;
}
