import { OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Connection, Model } from 'mongoose';
import { Account, AccountDocumentRecord, AuditLog, Banking, Investment, Session } from '../wealth/schemas';
import { AdminNotifyService } from './admin-notify.service';
import { MailService } from './mail.service';
import { RateLimitService } from './rate-limit.service';
import { type Role } from './roles';
export type OpenedAccount = {
    accountId: string;
    email: string;
    firstName: string;
    lastName: string;
    displayName: string;
    role: Role;
    status: string;
    availableCash: number;
};
export declare function splitName(name: string): {
    firstName: string;
    lastName: string;
};
export declare class AuthService implements OnModuleInit {
    private readonly config;
    private readonly connection;
    private readonly rates;
    private readonly accounts;
    private readonly sessions;
    private readonly banking;
    private readonly investments;
    private readonly documents;
    private readonly audits;
    private readonly alerts;
    private readonly mail;
    private readonly throttle;
    private readonly dummyHash;
    constructor(config: ConfigService, connection: Connection, rates: RateLimitService, accounts: Model<Account>, sessions: Model<Session>, banking: Model<Banking>, investments: Model<Investment>, documents: Model<AccountDocumentRecord>, audits: Model<AuditLog>, alerts: AdminNotifyService, mail: MailService);
    onModuleInit(): Promise<void>;
    seedAdmin(): Promise<{
        status: 'created' | 'reset';
        email: string;
    }>;
    private adminCredentials;
    private ensurePlatformAdmin;
    createClient(input: {
        name: string;
        email: string;
        password?: string;
        actorId: string;
        ip: string;
    }): Promise<OpenedAccount>;
    login(email: string, password: string): Promise<{
        kind: 'session';
        token: string;
        role: Role;
    } | {
        kind: 'mfa';
        accountId: string;
        role: Role;
    }>;
    signInVerified(accountId: string): Promise<{
        token: string;
        role: Role;
    }>;
    clearSignInLock(email: string): Promise<void>;
    revokeSessions(accountId: string, keepToken?: string): Promise<number>;
    revokeOtherSessions(accountId: string, keepToken: string | undefined, ip: string): Promise<{
        revoked: number;
    }>;
    logout(token: string | undefined): Promise<void>;
    replaceAdministratorPassword(input: {
        actorId: string;
        targetId: string;
        password: string;
        currentPassword: string;
        ip: string;
    }): Promise<{
        status: 'Updated';
    }>;
    private openAccount;
    private assertPassword;
    private deleteOpenedAccount;
    private openSession;
}
