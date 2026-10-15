import { StreamableFile } from '@nestjs/common';
import type { Request } from 'express';
import { Account } from './schemas';
import { AdminService } from './admin.service';
import { WealthService } from './wealth.service';
declare class ProfileDto {
    title?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    homePhone?: string;
    mobilePhone?: string;
    countryCode?: string;
    houseNumber?: string;
    street?: string;
    town?: string;
    postcode?: string;
    country?: string;
    dateOfBirth?: string;
}
declare class BankingDto {
    bankName?: string;
    accountHolder?: string;
    accountNumberMasked?: string;
    sortCodeMasked?: string;
    currency?: string;
}
declare class AmountDto {
    amount: number;
}
declare class TransferDto {
    amount: number;
    direction: 'in' | 'out';
}
declare class PasswordDto {
    password: string;
    confirm: string;
}
export declare function pdfResponse(file: {
    filename: string;
    bytes: Buffer;
}): StreamableFile;
export declare class WealthController {
    private readonly wealth;
    private readonly admin;
    constructor(wealth: WealthService, admin: AdminService);
    health(): {
        ok: boolean;
        storage: string;
        product: string;
    };
    bootstrap(user: Account): Promise<{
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
    account(user: Account): Promise<{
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
    updateAccount(user: Account, body: ProfileDto, request: Request): Promise<{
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
    banking(user: Account): Promise<{
        bankName: string;
        accountHolder: string;
        accountNumberMasked: string;
        sortCodeMasked: string;
        currency: string;
        currencies: string[];
    }>;
    updateBanking(user: Account, body: BankingDto): Promise<{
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
    portfolio(user: Account): Promise<{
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
    transactions(user: Account, scope?: string, clientId?: string, q?: string, status?: string, type?: string, page?: string, limit?: string, skip?: string): Promise<{
        items: {
            transactionId: string;
            reference: string;
            clientId: string;
            clientName: string;
            type: string;
            amount: number;
            currency: string;
            status: string;
            description: string;
            notes: string;
            date: string;
            dateLabel: string;
            createdBy: string;
            updatedBy: string;
            relatedInvestmentId: string;
            relatedBondId: string;
            relatedStockId: string;
            balanceAfter: number;
        }[];
        page: number;
        pageSize: number;
        total: number;
    }> | Promise<{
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
    transaction(user: Account, reference: string, clientId?: string): Promise<{
        transactionId: string;
        reference: string;
        clientId: string;
        clientName: string;
        type: string;
        amount: number;
        currency: string;
        status: string;
        description: string;
        notes: string;
        date: string;
        dateLabel: string;
        createdBy: string;
        updatedBy: string;
        relatedInvestmentId: string;
        relatedBondId: string;
        relatedStockId: string;
        balanceAfter: number;
    }> | Promise<{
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
    deposit(user: Account, body: AmountDto): Promise<{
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
    withdrawal(user: Account, body: AmountDto): Promise<{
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
    transfer(user: Account, key: string, body: TransferDto): Promise<{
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
    documents(user: Account): Promise<{
        slug: string;
        title: string;
        subtitle: string;
        category: string;
    }[]>;
    document(user: Account, slug: string): Promise<{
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
    documentPdf(user: Account, slug: string): Promise<StreamableFile>;
    latestStatement(user: Account): Promise<StreamableFile>;
    requests(user: Account): Promise<{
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
    notifications(user: Account): Promise<{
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
    readNotifications(user: Account): Promise<{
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
    password(user: Account, body: PasswordDto, request: Request): Promise<{
        status: string;
        reference: string;
    }>;
}
export {};
