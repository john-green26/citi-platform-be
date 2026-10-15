import { StreamableFile } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Model } from 'mongoose';
import { AdminNotifyService } from '../auth/admin-notify.service';
import { Account, AuditLog, KycDecision, KycDocument, KycKind, Notification } from './schemas';
export type UploadedFile = {
    originalname?: string;
    mimetype?: string;
    size?: number;
    buffer?: Buffer;
};
export declare class KycService {
    private readonly config;
    private readonly accounts;
    private readonly documents;
    private readonly notifications;
    private readonly audits;
    private readonly alerts;
    constructor(config: ConfigService, accounts: Model<Account>, documents: Model<KycDocument>, notifications: Model<Notification>, audits: Model<AuditLog>, alerts: AdminNotifyService);
    maxBytes(): number;
    storageDir(): string;
    overview(accountId: string, options?: {
        clientOnly?: boolean;
    }): Promise<{
        status: "NOT_SUBMITTED" | "PENDING" | "APPROVED" | "REJECTED";
        decidedAt: string;
        reason: string;
        submittedAt: string;
        documentCount: number;
        pendingCount: number;
        requirements: {
            key: "identity" | "address";
            label: "Photo identity document" | "Proof of address";
            status: string;
        }[];
        accepted: string[];
        maxBytes: number;
        documents: {
            documentId: string;
            kind: "PASSPORT" | "DRIVING_LICENCE" | "NATIONAL_ID" | "PROOF_OF_ADDRESS";
            kindLabel: string;
            fileName: string;
            mimeType: string;
            size: number;
            sha256: string;
            status: "PENDING" | "APPROVED" | "REJECTED";
            reason: string;
            uploadedAt: string;
            decidedAt: string;
            href: string;
        }[];
    }>;
    upload(accountId: string, kind: KycKind, file: UploadedFile | undefined, ip: string): Promise<{
        status: string;
        reference: string;
        document: {
            documentId: string;
            kind: "PASSPORT" | "DRIVING_LICENCE" | "NATIONAL_ID" | "PROOF_OF_ADDRESS";
            kindLabel: string;
            fileName: string;
            mimeType: string;
            size: number;
            sha256: string;
            status: "PENDING" | "APPROVED" | "REJECTED";
            reason: string;
            uploadedAt: string;
            decidedAt: string;
            href: string;
        };
        kyc: {
            status: "NOT_SUBMITTED" | "PENDING" | "APPROVED" | "REJECTED";
            decidedAt: string;
            reason: string;
            submittedAt: string;
            documentCount: number;
            pendingCount: number;
            requirements: {
                key: "identity" | "address";
                label: "Photo identity document" | "Proof of address";
                status: string;
            }[];
            accepted: string[];
            maxBytes: number;
            documents: {
                documentId: string;
                kind: "PASSPORT" | "DRIVING_LICENCE" | "NATIONAL_ID" | "PROOF_OF_ADDRESS";
                kindLabel: string;
                fileName: string;
                mimeType: string;
                size: number;
                sha256: string;
                status: "PENDING" | "APPROVED" | "REJECTED";
                reason: string;
                uploadedAt: string;
                decidedAt: string;
                href: string;
            }[];
        };
    }>;
    download(actor: Account, documentId: string): Promise<StreamableFile>;
    decide(actorId: string, accountId: string, decision: KycDecision, reason: string | undefined, ip: string): Promise<{
        status: string;
        reference: string;
        kyc: {
            status: "NOT_SUBMITTED" | "PENDING" | "APPROVED" | "REJECTED";
            decidedAt: string;
            reason: string;
            submittedAt: string;
            documentCount: number;
            pendingCount: number;
            requirements: {
                key: "identity" | "address";
                label: "Photo identity document" | "Proof of address";
                status: string;
            }[];
            accepted: string[];
            maxBytes: number;
            documents: {
                documentId: string;
                kind: "PASSPORT" | "DRIVING_LICENCE" | "NATIONAL_ID" | "PROOF_OF_ADDRESS";
                kindLabel: string;
                fileName: string;
                mimeType: string;
                size: number;
                sha256: string;
                status: "PENDING" | "APPROVED" | "REJECTED";
                reason: string;
                uploadedAt: string;
                decidedAt: string;
                href: string;
            }[];
        };
    }>;
    private present;
}
