import { Connection } from 'mongoose';
export declare function convertLegacyMoneyDocuments(connection: Connection): Promise<number>;
export declare function migrateStoredMoney(connection: Connection): Promise<void>;
