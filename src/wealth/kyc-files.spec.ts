import {
  kycMaxBytes,
  kycStorageDir,
  requirementState,
  safeOriginalName,
  sniffKycFile,
} from './kyc-files';

describe('kyc files', () => {
  it('identifies accepted files from their bytes, not their names', () => {
    expect(sniffKycFile(Buffer.from('%PDF-1.4\n%âãÏÓ', 'latin1'))).toEqual({
      mimeType: 'application/pdf',
      extension: 'pdf',
    });
    expect(sniffKycFile(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 1]))).toEqual({
      mimeType: 'image/jpeg',
      extension: 'jpg',
    });
    expect(
      sniffKycFile(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]),
      ),
    ).toEqual({ mimeType: 'image/png', extension: 'png' });
    expect(sniffKycFile(Buffer.from('MZ\x90\x00 not a document'))).toBeNull();
    expect(sniffKycFile(Buffer.from('<html></html>'))).toBeNull();
    expect(sniffKycFile(Buffer.alloc(0))).toBeNull();
  });

  it('bounds the size limit and keeps uploads inside the storage directory', () => {
    expect(kycMaxBytes(undefined)).toBe(10 * 1024 * 1024);
    expect(kycMaxBytes('2')).toBe(2 * 1024 * 1024);
    expect(kycMaxBytes('-3')).toBe(10 * 1024 * 1024);
    expect(kycStorageDir(undefined, '/srv/api')).toBe('/srv/api/data/kyc');
    expect(kycStorageDir('/var/kyc', '/srv/api')).toBe('/var/kyc');
  });

  it('strips paths and control characters from the shown file name', () => {
    expect(safeOriginalName('../../etc/passwd', 'file')).toBe('passwd');
    expect(safeOriginalName('C:\\Users\\me\\passport scan.PDF', 'file')).toBe(
      'passport scan.PDF',
    );
    expect(safeOriginalName('..', 'file')).toBe('file');
    expect(safeOriginalName(undefined, 'file')).toBe('file');
    expect(safeOriginalName('a\nb"c.pdf', 'file')).toBe('a_b_c.pdf');
  });

  it('summarises requirements from the documents on file', () => {
    expect(requirementState([])).toEqual([
      { key: 'identity', label: 'Photo identity document', status: 'MISSING' },
      { key: 'address', label: 'Proof of address', status: 'MISSING' },
    ]);
    expect(
      requirementState([
        { kind: 'PASSPORT', status: 'REJECTED' },
        { kind: 'PASSPORT', status: 'PENDING' },
        { kind: 'PROOF_OF_ADDRESS', status: 'APPROVED' },
      ]).map((row) => row.status),
    ).toEqual(['PENDING', 'APPROVED']);
  });
});
