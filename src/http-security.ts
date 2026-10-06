import {
  INestApplication,
  UnprocessableEntityException,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { RateLimitMiddleware } from './auth/rate-limit.middleware';
import { RateLimitService } from './auth/rate-limit.service';
import { parseCorsOrigins } from './cors';
import { SafeExceptionFilter } from './http-exception.filter';

/**
 * Headers for a JSON API called by the portal on another port.
 * Cross-Origin-Resource-Policy stays `cross-origin` so that credentialed
 * browser calls are not blocked. CORS still refuses `*`.
 */
export function securityHeaders() {
  return helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: false,
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
  });
}

export function validationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    transform: true,
    transformOptions: { enableImplicitConversion: true },
    exceptionFactory: (errors) => {
      const message = errors
        .flatMap((error) => Object.values(error.constraints ?? {}))
        .join(' ');
      return new UnprocessableEntityException(
        message || 'Check the values and try again.',
      );
    },
  });
}

export function configureApp(app: INestApplication): void {
  const config = app.get(ConfigService);
  app.use(securityHeaders());
  app.use(cookieParser());
  app.setGlobalPrefix('api');
  app.enableCors({
    origin: parseCorsOrigins(config.get<string>('CORS_ORIGIN')),
    credentials: true,
  });
  const rates = app.get(RateLimitService);
  app.use((request: Request, response: Response, next: NextFunction) => {
    new RateLimitMiddleware(rates)
      .use(request, response, next)
      .catch((error: unknown) => next(error));
  });
  app.useGlobalFilters(new SafeExceptionFilter());
  app.useGlobalPipes(validationPipe());
}
