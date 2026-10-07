import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

export const DEFAULT_KYC_MAX_BYTES = 10 * 1024 * 1024;

export type AcceptedKycFile = {
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png';
  extension: 'pdf' | 'jpg' | 'png';
};

/**
 * Identifies the file from its first bytes. The browser-supplied type and
 * name are not trusted, so a renamed executable is refused.
 */
export function sniffKycFile(bytes: Buffer): AcceptedKycFile | null {
  if (bytes.length >= 5 && bytes.subarray(0, 5).toString('latin1') === '%PDF-')
    return { mimeType: 'application/pdf', extension: 'pdf' };
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  )
    return { mimeType: 'image/jpeg', extension: 'jpg' };
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(png))
    return { mimeType: 'image/png', extension: 'png' };
  return null;
}

export const KYC_FILE_REFUSED =
  'Upload a PDF, JPEG, or PNG file. Other file types are not accepted.';

export function kycMaxBytes(raw: string | undefined): number {
  const megabytes = Number(raw);
  if (!Number.isFinite(megabytes) || megabytes <= 0 || megabytes > 100)
    return DEFAULT_KYC_MAX_BYTES;
  return Math.floor(megabytes * 1024 * 1024);
}

export function kycStorageDir(raw: string | undefined, cwd = process.cwd()) {
  return resolve(cwd, raw?.trim() || 'data/kyc');
}

export function fileDigest(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Keeps a readable name for the download header without path or control characters. */
export function safeOriginalName(name: string | undefined, fallback: string) {
  const base = (name ?? '')
    .split(/[\\/]/)
    .pop()
    ?.replace(/[^\w.() -]+/g, '_')
    .trim();
  return base && base !== '.' && base !== '..' ? base.slice(0, 120) : fallback;
}

export const KYC_KIND_LABELS: Record<string, string> = {
  PASSPORT: 'Passport',
  DRIVING_LICENCE: 'Driving licence',
  NATIONAL_ID: 'National identity card',
  PROOF_OF_ADDRESS: 'Proof of address',
};

export const KYC_REQUIREMENTS = [
  {
    key: 'identity',
    label: 'Photo identity document',
    kinds: ['PASSPORT', 'DRIVING_LICENCE', 'NATIONAL_ID'],
  },
  { key: 'address', label: 'Proof of address', kinds: ['PROOF_OF_ADDRESS'] },
] as const;

export function requirementState(
  documents: { kind: string; status: string }[],
) {
  return KYC_REQUIREMENTS.map((requirement) => {
    const matching = documents.filter((doc) =>
      (requirement.kinds as readonly string[]).includes(doc.kind),
    );
    const status = matching.some((doc) => doc.status === 'APPROVED')
      ? 'APPROVED'
      : matching.some((doc) => doc.status === 'PENDING')
        ? 'PENDING'
        : matching.length
          ? 'REJECTED'
          : 'MISSING';
    return { key: requirement.key, label: requirement.label, status };
  });
}
