import { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Model } from 'mongoose';
import { Account, Session } from '../wealth/schemas';
export declare class AuthGuard implements CanActivate {
    private readonly reflector;
    private readonly sessions;
    private readonly accounts;
    constructor(reflector: Reflector, sessions: Model<Session>, accounts: Model<Account>);
    canActivate(context: ExecutionContext): Promise<boolean>;
}
