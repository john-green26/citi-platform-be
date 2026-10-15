import { Model } from 'mongoose';
import { Account, Notification } from '../wealth/schemas';
export declare class AdminNotifyService {
    private readonly accounts;
    private readonly notifications;
    constructor(accounts: Model<Account>, notifications: Model<Notification>);
    notify(input: {
        key: string;
        title: string;
        body: string;
        href?: string;
    }): Promise<void>;
}
