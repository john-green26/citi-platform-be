import { ConfigService } from '@nestjs/config';
export declare function supportsTransactions(hello: {
    setName?: unknown;
    msg?: unknown;
}): boolean;
export declare function ensureMongo(config: ConfigService): Promise<string>;
