import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';

@Catch()
export class SafeExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      response
        .status(status)
        .json(
          typeof body === 'string'
            ? { statusCode: status, message: body }
            : body,
        );
      return;
    }
    console.error(logLine(exception));
    const code = mongoCode(exception);
    if (code === 11000) {
      response.status(HttpStatus.CONFLICT).json({
        statusCode: HttpStatus.CONFLICT,
        message: 'That record already exists.',
      });
      return;
    }
    if (code === 112 || hasLabel(exception, 'TransientTransactionError')) {
      response.status(HttpStatus.CONFLICT).json({
        statusCode: HttpStatus.CONFLICT,
        message: 'This record was updated at the same time. Try again.',
      });
      return;
    }
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Something went wrong.',
    });
  }
}

function mongoCode(exception: unknown): number | undefined {
  if (
    typeof exception !== 'object' ||
    exception === null ||
    !('code' in exception)
  )
    return undefined;
  const code = (exception as { code?: unknown }).code;
  return typeof code === 'number' ? code : undefined;
}

function hasLabel(exception: unknown, label: string): boolean {
  if (
    typeof exception !== 'object' ||
    exception === null ||
    !('errorLabels' in exception)
  ) {
    return false;
  }
  const labels = (exception as { errorLabels?: unknown }).errorLabels;
  return Array.isArray(labels) && labels.includes(label);
}

function logLine(exception: unknown): string {
  const raw = exception instanceof Error ? exception.message : 'Error';
  return raw
    .replace(/mongodb(\+srv)?:\/\/\S+/gi, 'mongodb://[redacted]')
    .replace(/dup key:\s*\{[^}]*\}/gi, 'dup key: [redacted]')
    .slice(0, 500);
}
