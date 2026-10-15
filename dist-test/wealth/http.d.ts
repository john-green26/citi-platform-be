export declare function clientIp(request: {
    ip?: string;
    headers: Record<string, string | string[] | undefined>;
}): string;
export declare function textField(value: unknown, max: number): string | undefined;
export declare function parseDay(value: string | undefined, label: string): string;
export declare function pageWindow(page: string | undefined, limit: string | undefined, skip: string | undefined, options: {
    defaultLimit: number;
    maxLimit: number;
}): {
    page: number;
    pageSize: number;
    skip: number;
};
export declare function conflictFromDuplicate(error: unknown, message: string): never;
