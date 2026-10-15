import type { Request } from 'express';
import { KycService, type UploadedFile as StoredUpload } from './kyc.service';
import { Account, type KycDecision, type KycKind } from './schemas';
declare class UploadKycDto {
    kind: KycKind;
}
declare class KycDecisionDto {
    decision: KycDecision;
    reason?: string;
}
export declare class KycController {
    private readonly kyc;
    constructor(kyc: KycService);
    mine(user: Account): Promise<{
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
    upload(user: Account, body: UploadKycDto, file: StoredUpload | undefined, request: Request): Promise<{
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
    file(user: Account, id: string): Promise<import("@nestjs/common").StreamableFile>;
    forClient(id: string): Promise<{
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
    decide(user: Account, id: string, body: KycDecisionDto, request: Request): Promise<{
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
}
export {};
