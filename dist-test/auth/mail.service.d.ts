import { ConfigService } from '@nestjs/config';
import { type MailSettings } from './mail-settings';
export declare class MailService {
    private readonly config;
    private transporter;
    private transporterKey;
    constructor(config: ConfigService);
    settings(): MailSettings | null;
    isConfigured(): boolean;
    send(message: {
        to: string;
        subject: string;
        text: string;
        html?: string;
        attachments?: {
            filename: string;
            content: Buffer;
            cid: string;
            contentType: string;
        }[];
    }): Promise<{
        messageId: string;
    }>;
    private transporterFor;
}
