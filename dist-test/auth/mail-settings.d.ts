export type MailSettings = {
    host: string;
    port: number;
    secure: boolean;
    from: string;
    user?: string;
    password?: string;
    rejectUnauthorized: boolean;
};
export declare function readMailSettings(read: (key: string) => string | undefined): MailSettings | null;
