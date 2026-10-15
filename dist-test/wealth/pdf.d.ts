export type PdfLine = {
    text: string;
    size?: number;
    bold?: boolean;
    gap?: number;
    right?: string;
    x?: number;
};
export declare function encodeWinAnsi(text: string): Buffer;
export declare function textWidth(text: string, size: number): number;
export declare function buildPdf(input: {
    title: string;
    author: string;
    lines: PdfLine[];
    created?: Date;
}): Buffer;
export declare function inspectPdf(bytes: Buffer): {
    header: string;
    objectCount: number;
    xrefOffset: number;
    xrefValid: boolean;
    offsetsValid: boolean;
    trailerHasRoot: boolean;
    endsWithEof: boolean;
};
