import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectModel } from '@nestjs/mongoose';
import { Request } from 'express';
import { Model } from 'mongoose';
import { Account, Session } from '../wealth/schemas';
import { INACTIVE_ACCOUNT_MESSAGE } from './messages';
import { IS_PUBLIC_KEY } from './public.decorator';
import { ROLES_KEY, roleOf, type Role } from './roles';
import { readSessionCookie } from './session-cookie';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectModel(Session.name) private readonly sessions: Model<Session>,
    @InjectModel(Account.name) private readonly accounts: Model<Account>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: Account }>();
    const token = readSessionCookie(request.cookies);
    if (!token || typeof token !== 'string') throw new UnauthorizedException();

    const session = await this.sessions
      .findOne({ token, expiresAt: { $gt: new Date() } })
      .lean();
    if (!session) throw new UnauthorizedException();

    const account = await this.accounts
      .findOne({ accountId: session.accountId })
      .lean();
    if (!account || account.status !== 'Active') {
      throw new UnauthorizedException({
        statusCode: 401,
        message: INACTIVE_ACCOUNT_MESSAGE,
      });
    }
    if (session.revokedAt) throw new UnauthorizedException();

    request.user = account;
    const required = this.reflector.getAllAndOverride<Role[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (
      required &&
      required.length > 0 &&
      !required.includes(roleOf(account))
    ) {
      throw new ForbiddenException('You do not have access to this action.');
    }
    return true;
  }
}
