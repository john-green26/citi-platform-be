/**
 * A small PDF 1.4 writer for text statements. It emits real objects, a
 * cross-reference table with correct byte offsets, and standard Type 1
 * fonts, so any PDF reader opens the file without a rendering library.
 */

export type PdfLine = {
  text: string;
  size?: number;
  bold?: boolean;
  /** Extra space above the line, in points. */
  gap?: number;
  /** Second column drawn right-aligned at the margin. */
  right?: string;
  x?: number;
};

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 56;
const DEFAULT_SIZE = 10;
const LEADING = 1.45;

// WinAnsi code points for characters outside Latin-1 that the statements use.
const WIN_ANSI: Record<string, number> = {
  '\u2022': 0x95,
  '\u2013': 0x96,
  '\u2014': 0x97,
  '\u2018': 0x91,
  '\u2019': 0x92,
  '\u201c': 0x93,
  '\u201d': 0x94,
  '\u20ac': 0x80,
  '\u2026': 0x85,
};

export function encodeWinAnsi(text: string): Buffer {
  const bytes: number[] = [];
  for (const char of text) {
    const code = char.codePointAt(0) ?? 63;
    if (code === 0x0a || code === 0x0d || code === 0x09) {
      bytes.push(0x20);
    } else if (code < 0x80 || (code >= 0xa0 && code <= 0xff)) {
      bytes.push(code);
    } else if (WIN_ANSI[char] !== undefined) {
      bytes.push(WIN_ANSI[char]);
    } else {
      bytes.push(0x3f);
    }
  }
  return Buffer.from(bytes);
}

function pdfString(text: string): Buffer {
  const encoded = encodeWinAnsi(text);
  const out: number[] = [0x28];
  for (const byte of encoded) {
    if (byte === 0x28 || byte === 0x29 || byte === 0x5c) out.push(0x5c);
    out.push(byte);
  }
  out.push(0x29);
  return Buffer.from(out);
}

/**
 * Document-information strings use PDFDocEncoding, not the font encoding, so
 * anything outside ASCII is written as UTF-16BE with a byte-order mark.
 */
function infoString(text: string): Buffer {
  if (/^[\x20-\x7e]*$/.test(text)) return pdfString(text);
  const utf16 = Buffer.from(text, 'utf16le');
  utf16.swap16();
  const out: number[] = [0x28, 0xfe, 0xff];
  for (const byte of utf16) {
    if (byte === 0x28 || byte === 0x29 || byte === 0x5c) out.push(0x5c);
    out.push(byte);
  }
  out.push(0x29);
  return Buffer.from(out);
}

/** Approximate Helvetica advance so a right column can be aligned. */
export function textWidth(text: string, size: number): number {
  let width = 0;
  for (const char of text) {
    width += /[A-Z0-9£€$@#%&]/.test(char)
      ? 0.667
      : /[a-z]/.test(char)
        ? 0.52
        : /[ .,:;'|!il]/.test(char)
          ? 0.28
          : 0.5;
  }
  return width * size;
}

function number(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function paginate(lines: PdfLine[]): Buffer[] {
  const pages: Buffer[] = [];
  let parts: Buffer[] = [];
  let y = PAGE_HEIGHT - MARGIN;
  const flush = () => {
    if (parts.length) pages.push(Buffer.concat(parts));
    parts = [];
    y = PAGE_HEIGHT - MARGIN;
  };
  for (const line of lines) {
    const size = line.size ?? DEFAULT_SIZE;
    const advance = size * LEADING + (line.gap ?? 0);
    if (y - advance < MARGIN) flush();
    y -= advance;
    const font = line.bold ? '/F2' : '/F1';
    const x = line.x ?? MARGIN;
    parts.push(
      Buffer.from(
        `BT ${font} ${number(size)} Tf ${number(x)} ${number(y)} Td `,
      ),
      pdfString(line.text),
      Buffer.from(' Tj ET\n'),
    );
    if (line.right) {
      const width = textWidth(line.right, size);
      const rx = Math.max(x + 10, PAGE_WIDTH - MARGIN - width);
      parts.push(
        Buffer.from(
          `BT ${font} ${number(size)} Tf ${number(rx)} ${number(y)} Td `,
        ),
        pdfString(line.right),
        Buffer.from(' Tj ET\n'),
      );
    }
  }
  flush();
  if (!pages.length) pages.push(Buffer.from(''));
  return pages;
}

export function buildPdf(input: {
  title: string;
  author: string;
  lines: PdfLine[];
  created?: Date;
}): Buffer {
  const pages = paginate(input.lines);
  const objects: Buffer[] = [];
  const add = (body: Buffer | string) => {
    objects.push(typeof body === 'string' ? Buffer.from(body, 'latin1') : body);
    return objects.length;
  };
  const catalog = add('<< /Type /Catalog /Pages 2 0 R >>');
  const pagesId = add(''); // placeholder, filled after page ids are known
  const regular = add(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  );
  const bold = add(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  );
  const pageIds: number[] = [];
  for (const content of pages) {
    const stream = add(
      Buffer.concat([
        Buffer.from(`<< /Length ${content.length} >>\nstream\n`),
        content,
        Buffer.from('\nendstream'),
      ]),
    );
    pageIds.push(
      add(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${number(PAGE_WIDTH)} ${number(PAGE_HEIGHT)}] /Resources << /Font << /F1 ${regular} 0 R /F2 ${bold} 0 R >> >> /Contents ${stream} 0 R >>`,
      ),
    );
  }
  objects[pagesId - 1] = Buffer.from(
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`,
  );
  const created = input.created ?? new Date();
  const info = add(
    Buffer.concat([
      Buffer.from('<< /Title '),
      infoString(input.title),
      Buffer.from(' /Author '),
      infoString(input.author),
      Buffer.from(' /Producer '),
      infoString('Citi Prime Brokerage API'),
      Buffer.from(` /CreationDate (D:${pdfDate(created)}) >>`),
    ]),
  );

  const chunks: Buffer[] = [
    Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1'),
  ];
  let offset = chunks[0].length;
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(offset);
    const object = Buffer.concat([
      Buffer.from(`${index + 1} 0 obj\n`),
      body,
      Buffer.from('\nendobj\n'),
    ]);
    chunks.push(object);
    offset += object.length;
  });
  const xrefOffset = offset;
  const xref = [
    'xref',
    `0 ${objects.length + 1}`,
    '0000000000 65535 f ',
    ...offsets.map((value) => `${String(value).padStart(10, '0')} 00000 n `),
    'trailer',
    `<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>`,
    'startxref',
    String(xrefOffset),
    '%%EOF',
    '',
  ].join('\n');
  chunks.push(Buffer.from(xref, 'latin1'));
  return Buffer.concat(chunks);
}

function pdfDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

/** Reads the cross-reference table back so a test can prove the offsets are right. */
export function inspectPdf(bytes: Buffer): {
  header: string;
  objectCount: number;
  xrefOffset: number;
  xrefValid: boolean;
  offsetsValid: boolean;
  trailerHasRoot: boolean;
  endsWithEof: boolean;
} {
  const text = bytes.toString('latin1');
  const header = text.slice(0, 8);
  const startIndex = text.lastIndexOf('startxref');
  const xrefOffset = Number(
    text
      .slice(startIndex + 9)
      .trim()
      .split(/\s+/)[0],
  );
  const xrefValid = text.slice(xrefOffset, xrefOffset + 4) === 'xref';
  const lines = text.slice(xrefOffset).split('\n');
  const count = Number(lines[1]?.split(' ')[1] ?? 0) - 1;
  let offsetsValid = count > 0;
  for (let index = 0; index < count; index += 1) {
    const entry = lines[3 + index] ?? '';
    const at = Number(entry.slice(0, 10));
    if (
      text.slice(at, at + `${index + 1} 0 obj`.length) !== `${index + 1} 0 obj`
    ) {
      offsetsValid = false;
    }
  }
  return {
    header,
    objectCount: count,
    xrefOffset,
    xrefValid,
    offsetsValid,
    trailerHasRoot: /trailer\s*<<[^>]*\/Root 1 0 R/.test(text),
    endsWithEof: text.trimEnd().endsWith('%%EOF'),
  };
}
