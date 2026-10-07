import { buildPdf, encodeWinAnsi, inspectPdf } from './pdf';

describe('pdf writer', () => {
  it('emits a well-formed PDF with a valid cross-reference table', () => {
    const bytes = buildPdf({
      title: 'Statement (test) \\ £12.50 • 2026',
      author: 'Citi Prime Brokerage',
      lines: [
        { text: 'Account statement', size: 18, bold: true },
        { text: 'Balance', right: '£1,234.56' },
        { text: 'Deposit DEP-1001 — Completed', right: '+£50.00' },
        { text: 'Fees (net) \\ £1.00 • 2026' },
      ],
      created: new Date('2026-10-06T12:00:00Z'),
    });
    const report = inspectPdf(bytes);
    expect(report.header).toBe('%PDF-1.4');
    expect(report.xrefValid).toBe(true);
    expect(report.offsetsValid).toBe(true);
    expect(report.trailerHasRoot).toBe(true);
    expect(report.endsWithEof).toBe(true);
    expect(report.objectCount).toBe(7);
    const text = bytes.toString('latin1');
    expect(text).toContain('/Type /Catalog');
    expect(text).toContain('/BaseFont /Helvetica');
    expect(text).toContain('/CreationDate (D:20261006120000Z)');
    expect(text).toContain('(Account statement) Tj');
    expect(text).toContain('(Fees \\(net\\) \\\\ \xa31.00 \x95 2026) Tj');
    expect(text).toContain('/Title (\xfe\xff');
    expect(text).toContain('/Author (Citi Prime Brokerage)');
  });

  it('starts a new page when the lines overflow', () => {
    const lines = Array.from({ length: 120 }, (_, index) => ({
      text: `Row ${index + 1}`,
    }));
    const bytes = buildPdf({ title: 'Long', author: 'Test', lines });
    const text = bytes.toString('latin1');
    expect(text.match(/\/Type \/Page\b/g)?.length).toBe(3);
    expect(text).toContain('/Count 3');
    expect(inspectPdf(bytes).offsetsValid).toBe(true);
  });

  it('maps punctuation to WinAnsi and replaces what it cannot encode', () => {
    expect([...encodeWinAnsi('a•b–c')]).toEqual([0x61, 0x95, 0x62, 0x96, 0x63]);
    expect([...encodeWinAnsi('漢')]).toEqual([0x3f]);
    expect([...encodeWinAnsi('x\ny')]).toEqual([0x78, 0x20, 0x79]);
  });
});
