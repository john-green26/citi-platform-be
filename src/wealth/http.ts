import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';

export function clientIp(request: {
  ip?: string;
  headers: Record<string, string | string[] | undefined>;
}): string {
  const forwarded = request.headers['x-forwarded-for'];
  const value = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  if (value?.trim()) return value.split(',')[0].trim().slice(0, 80);
  return (request.ip ?? '').slice(0, 80);
}

export function parseDay(value: string | undefined, label: string): string {
  if (!value?.trim()) return '';
  const trimmed = value.trim();
  const time = Date.parse(`${trimmed}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed) || !Number.isFinite(time)) {
    throw new UnprocessableEntityException(`Enter ${label} as YYYY-MM-DD.`);
  }
  return trimmed;
}

export function conflictFromDuplicate(error: unknown, message: string): never {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: number }).code === 11000
  ) {
    throw new ConflictException(message);
  }
  throw error;
}
