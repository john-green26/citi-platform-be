export declare const DEFAULT_KYC_MAX_BYTES: number;
export type AcceptedKycFile = {
    mimeType: 'application/pdf' | 'image/jpeg' | 'image/png';
    extension: 'pdf' | 'jpg' | 'png';
};
export declare function sniffKycFile(bytes: Buffer): AcceptedKycFile | null;
export declare const KYC_FILE_REFUSED = "Upload a PDF, JPEG, or PNG file. Other file types are not accepted.";
export declare function kycMaxBytes(raw: string | undefined): number;
export declare function kycStorageDir(raw: string | undefined, cwd?: string): string;
export declare function fileDigest(bytes: Buffer): string;
export declare function safeOriginalName(name: string | undefined, fallback: string): string;
export declare const KYC_KIND_LABELS: Record<string, string>;
export declare const KYC_REQUIREMENTS: readonly [{
    readonly key: "identity";
    readonly label: "Photo identity document";
    readonly kinds: readonly ["PASSPORT", "DRIVING_LICENCE", "NATIONAL_ID"];
}, {
    readonly key: "address";
    readonly label: "Proof of address";
    readonly kinds: readonly ["PROOF_OF_ADDRESS"];
}];
export declare function requirementState(documents: {
    kind: string;
    status: string;
}[]): {
    key: "identity" | "address";
    label: "Proof of address" | "Photo identity document";
    status: string;
}[];
