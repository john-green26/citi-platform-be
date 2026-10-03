import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Account } from '../wealth/schemas';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): Account => {
    const request = ctx.switchToHttp().getRequest<{ user?: Account }>();
    if (!request.user) throw new UnauthorizedException();
    return request.user;
  },
);
