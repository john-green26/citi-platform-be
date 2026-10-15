import { Connection, Model } from 'mongoose';
import { AdminNotifyService } from '../auth/admin-notify.service';
import { AuthService } from '../auth/auth.service';
import { EmailChangeService } from '../auth/email-change.service';
import { Account, AccountDocumentRecord, AuditLog, Banking, Investment, Notification, Transaction } from './schemas';
export declare class WealthService {
    private readonly connection;
    private readonly auth;
    private readonly accounts;
    private readonly banking;
    private readonly investments;
    private readonly transactions;
    private readonly documents;
    private readonly notifications;
    private readonly audits;
    private readonly emailChanges;
    private readonly alerts;
    constructor(connection: Connection, auth: AuthService, accounts: Model<Account>, banking: Model<Banking>, investments: Model<Investment>, transactions: Model<Transaction>, documents: Model<AccountDocumentRecord>, notifications: Model<Notification>, audits: Model<AuditLog>, emailChanges: EmailChangeService, alerts: AdminNotifyService);
    health(): {
        ok: boolean;
        storage: string;
        product: string;
    };
    bootstrap(accountId: string): Promise<{
        session: {
            signedIn: boolean;
            passwordUpdated: boolean;
            role: import("../auth/roles").Role;
            mfa: {
                enrolled: boolean;
                enforced: boolean;
                available: boolean;
                pending: boolean;
                method: "totp";
                reason: string;
            };
        };
        account: {
            accountId: string;
            title: string;
            firstName: string;
            lastName: string;
            displayName: string;
            shortName: string;
            initials: string;
            email: string;
            pendingEmail: string;
            homePhone: string;
            mobilePhone: string;
            countryCode: string;
            houseNumber: string;
            street: string;
            town: string;
            postcode: string;
            country: string;
            membership: string;
            accountType: string;
            baseCurrency: string;
            status: string;
            role: import("../auth/roles").Role;
            dateOfBirth: string;
            summary: import("./figures").Summary;
            passwordUpdated: boolean;
            titles: string[];
            countries: string[];
            currencies: string[];
        };
        banking: {
            bankName: string;
            accountHolder: string;
            accountNumberMasked: string;
            sortCodeMasked: string;
            currency: string;
            currencies: string[];
        };
        portfolio: {
            summary: import("./figures").Summary;
            investments: {
                key: string;
                name: string;
                category: string;
                bucket: string;
                bucketLabel: string;
                mask: string;
                label: string;
                accountLabel: string;
                invested: number;
                currentValue: number;
                weight: number;
                portfolioShare: number;
                profit: number;
                profitLabel: string;
                status: string;
            }[];
            allocation: import("./figures").AllocationSlice[];
            allocationScope: string;
            performance: Record<"1M" | "6M" | "YTD", import("./figures").PerformancePoint[]>;
            cashAccount: {
                label: string;
                mask: string;
                availableCash: number;
            };
        };
        transactions: {
            reference: string;
            title: string;
            account: string;
            investment: string;
            dateLabel: string;
            status: string;
            amount: number;
            method: string;
            icon: string;
            recent: boolean;
            deposit: boolean;
            funding: boolean;
        }[];
        documents: {
            slug: string;
            title: string;
            subtitle: string;
            category: string;
        }[];
        notifications: {
            unread: number;
            emptyCopy: string;
            items: {
                key: string;
                title: string;
                body: string;
                read: boolean;
                href: string;
            }[];
        };
        kyc: {
            status: "NOT_SUBMITTED" | "PENDING" | "APPROVED" | "REJECTED";
            submittedAt: string;
            decidedAt: string;
            reason: string;
        };
        pendingRequests: number;
    }>;
    getAccount(accountId: string): Promise<{
        accountId: string;
        title: string;
        firstName: string;
        lastName: string;
        displayName: string;
        shortName: string;
        initials: string;
        email: string;
        pendingEmail: string;
        homePhone: string;
        mobilePhone: string;
        countryCode: string;
        houseNumber: string;
        street: string;
        town: string;
        postcode: string;
        country: string;
        membership: string;
        accountType: string;
        baseCurrency: string;
        status: string;
        role: import("../auth/roles").Role;
        dateOfBirth: string;
        summary: import("./figures").Summary;
        passwordUpdated: boolean;
        titles: string[];
        countries: string[];
        currencies: string[];
    }>;
    updateAccount(accountId: string, input: Partial<Account>, ip?: string): Promise<{
        status: string;
        reference: string;
        emailStatus: "unchanged" | "verification-sent";
        account: {
            accountId: string;
            title: string;
            firstName: string;
            lastName: string;
            displayName: string;
            shortName: string;
            initials: string;
            email: string;
            pendingEmail: string;
            homePhone: string;
            mobilePhone: string;
            countryCode: string;
            houseNumber: string;
            street: string;
            town: string;
            postcode: string;
            country: string;
            membership: string;
            accountType: string;
            baseCurrency: string;
            status: string;
            role: import("../auth/roles").Role;
            dateOfBirth: string;
            summary: import("./figures").Summary;
            passwordUpdated: boolean;
            titles: string[];
            countries: string[];
            currencies: string[];
        };
    }>;
    getBanking(accountId: string): Promise<{
        bankName: string;
        accountHolder: string;
        accountNumberMasked: string;
        sortCodeMasked: string;
        currency: string;
        currencies: string[];
    }>;
    updateBanking(accountId: string, input: Partial<Banking>): Promise<{
        status: string;
        reference: string;
        banking: {
            bankName: string;
            accountHolder: string;
            accountNumberMasked: string;
            sortCodeMasked: string;
            currency: string;
            currencies: string[];
        };
    }>;
    portfolio(accountId: string): Promise<{
        summary: import("./figures").Summary;
        investments: {
            key: string;
            name: string;
            category: string;
            bucket: string;
            bucketLabel: string;
            mask: string;
            label: string;
            accountLabel: string;
            invested: number;
            currentValue: number;
            weight: number;
            portfolioShare: number;
            profit: number;
            profitLabel: string;
            status: string;
        }[];
        allocation: import("./figures").AllocationSlice[];
        allocationScope: string;
        performance: Record<"1M" | "6M" | "YTD", import("./figures").PerformancePoint[]>;
        cashAccount: {
            label: string;
            mask: string;
            availableCash: number;
        };
    }>;
    listTransactions(accountId: string, scope?: string, window?: {
        limit?: string;
        skip?: string;
    }): Promise<{
        reference: string;
        title: string;
        account: string;
        investment: string;
        dateLabel: string;
        status: string;
        amount: number;
        method: string;
        icon: string;
        recent: boolean;
        deposit: boolean;
        funding: boolean;
    }[]>;
    getTransaction(accountId: string, reference: string): Promise<{
        reference: string;
        title: string;
        account: string;
        investment: string;
        dateLabel: string;
        status: string;
        amount: number;
        method: string;
        icon: string;
        recent: boolean;
        deposit: boolean;
        funding: boolean;
    }>;
    createDeposit(accountId: string, amount: number): Promise<{
        status: string;
        reference: string;
        amount: number;
        method: string;
        account: string;
        cashAfter: number;
        transaction: {
            reference: string;
            title: string;
            account: string;
            investment: string;
            dateLabel: string;
            status: string;
            amount: number;
            method: string;
            icon: string;
            recent: boolean;
            deposit: boolean;
            funding: boolean;
        };
    }>;
    createWithdrawal(accountId: string, amount: number): Promise<{
        status: string;
        reference: string;
        amount: number;
        method: string;
        account: string;
        destination: string;
        cashAfter: number;
        transaction: {
            reference: string;
            title: string;
            account: string;
            investment: string;
            dateLabel: string;
            status: string;
            amount: number;
            method: string;
            icon: string;
            recent: boolean;
            deposit: boolean;
            funding: boolean;
        };
    }>;
    transfer(accountId: string, key: string, amount: number, direction: 'in' | 'out'): Promise<{
        status: string;
        reference: string;
        amount: number;
        method: string;
        account: string;
        cashAfter: number;
        transaction: {
            reference: string;
            title: string;
            account: string;
            investment: string;
            dateLabel: string;
            status: string;
            amount: number;
            method: string;
            icon: string;
            recent: boolean;
            deposit: boolean;
            funding: boolean;
        };
    }>;
    listDocuments(accountId: string): Promise<{
        slug: string;
        title: string;
        subtitle: string;
        category: string;
    }[]>;
    getDocument(accountId: string, slug: string): Promise<{
        slug: string;
        eyebrow: string;
        title: string;
        period: string;
        holderLabel: string;
        holder: string;
        membershipLabel: string;
        membership: string;
        currentBalance: number;
        activelyInvested: number;
        growthToDate: number;
        disclaimer: string;
        category: string;
        subtitle: string;
    }>;
    statement(accountId: string, slug: string): Promise<{
        filename: string;
        bytes: Buffer;
    }>;
    listRequests(accountId: string): Promise<{
        reference: string;
        type: string;
        title: string;
        amount: number;
        direction: string;
        investment: string;
        relatedInvestmentId: string;
        status: string;
        note: string;
        requestedAt: string;
        dateLabel: string;
    }[]>;
    requestFunding(): never;
    requestAllocation(): never;
    cancelRequest(): never;
    private presentRequest;
    listNotifications(accountId: string): Promise<{
        unread: number;
        emptyCopy: string;
        items: {
            key: string;
            title: string;
            body: string;
            read: boolean;
            href: string;
        }[];
    }>;
    markNotificationsRead(accountId: string): Promise<{
        unread: number;
        emptyCopy: string;
        items: {
            key: string;
            title: string;
            body: string;
            read: boolean;
            href: string;
        }[];
    }>;
    setPassword(accountId: string, password: string, confirm: string, keepToken?: string, ip?: string): Promise<{
        status: string;
        reference: string;
    }>;
    private recordTransfer;
    private totalBalance;
    private assertAdministrator;
    private account;
    private parseAmount;
    private profileSnapshot;
    private recordAudit;
    private withTransaction;
    private pounds;
    private presentAccount;
    private presentBanking;
    private presentInvestment;
    private presentTransaction;
}
