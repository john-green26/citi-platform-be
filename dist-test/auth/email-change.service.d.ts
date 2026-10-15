import { ConfigService } from '@nestjs/config';
import { Connection, Model } from 'mongoose';
import { Account, AuditLog, EmailChange } from '../wealth/schemas';
import { AdminNotifyService } from './admin-notify.service';
import { MailService } from './mail.service';
export declare class EmailChangeService {
    private readonly config;
    private readonly mail;
    private readonly alerts;
    private readonly connection;
    private readonly accounts;
    private readonly changes;
    private readonly audits;
    constructor(config: ConfigService, mail: MailService, alerts: AdminNotifyService, connection: Connection, accounts: Model<Account>, changes: Model<EmailChange>, audits: Model<AuditLog>);
    request(accountId: string, nextEmail: string, ip: string): Promise<{
        pendingEmail: string;
        expiresInMinutes: number;
    }>;
    validate(token: string): Promise<{
        valid: true;
        expiresAt: Date;
    }>;
    confirm(token: string, ip: string): Promise<{
        status: 'Updated';
        email: string;
    }>;
    private liveToken;
    private assertAvailable;
}
