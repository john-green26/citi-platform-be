import { HttpException, Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { clientIp } from '../wealth/http';
import { RATE_LIMIT_MESSAGE } from './messages';
import {
  RateLimitService,
  authRateLimit,
  generalRateLimit,
  rateLimitWindowMs,
} from './rate-limit.service';

@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
  constructor(private readonly rates: RateLimitService) {}

  async use(request: Request, response: Response, next: NextFunction) {
    try {
      const ip = clientIp(request) || 'unknown';
      const windowMs = rateLimitWindowMs();
      await this.rates.consume(
        `ip:${ip}`,
        generalRateLimit(),
        windowMs,
        RATE_LIMIT_MESSAGE,
      );
      if (isTightAuth(request.method, requestPath(request))) {
        await this.rates.consume(
          `auth:${ip}`,
          authRateLimit(),
          windowMs,
          RATE_LIMIT_MESSAGE,
        );
      }
      next();
    } catch (error) {
      if (statusOf(error) === 429) {
        response.status(429).json({
          statusCode: 429,
          message: messageOf(error),
        });
        return;
      }
      next(error);
    }
  }
}

function statusOf(error: unknown): number {
  return error instanceof HttpException ? error.getStatus() : 500;
}

function messageOf(error: unknown): string {
  if (!(error instanceof HttpException)) return RATE_LIMIT_MESSAGE;
  const body: unknown = error.getResponse();
  if (typeof body === 'string') return body;
  if (
    body &&
    typeof body === 'object' &&
    'message' in body &&
    typeof body.message === 'string'
  ) {
    return body.message;
  }
  return RATE_LIMIT_MESSAGE;
}

function requestPath(request: Request): string {
  const raw = request.originalUrl || request.path || '';
  return raw.split('?')[0];
}

function isTightAuth(method: string, path: string): boolean {
  if (method !== 'POST') return false;
  if (
    path === '/api/auth/login' ||
    path === '/api/auth/login/mfa' ||
    path === '/api/auth/forgot-password' ||
    path === '/api/auth/reset-password' ||
    path === '/api/auth/mfa/verify' ||
    path === '/api/auth/mfa/disable' ||
    path === '/api/security/password'
  ) {
    return true;
  }
  return /^\/api\/admins\/[^/]+\/password$/.test(path);
}
