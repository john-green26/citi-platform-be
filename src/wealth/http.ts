import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';

export function clientIp(request: {
  ip?: string;
  headers: Record<string, string | string[] | undefined>;
}): string {
  if (process.env.TRUST_PROXY === 'true') {
    const forwarded = request.headers['x-forwarded-for'];
    const value = Array.isArray(forwarded) ? forwarded[0] : forwarded;
    if (value?.trim()) return value.split(',')[0].trim().slice(0, 80);
  }
  return (request.ip ?? '').slice(0, 80);
}

export function textField(value: unknown, max: number): string | undefined {
  if (value == null || value === '') return undefined;
  if (typeof value !== 'string') {
    throw new UnprocessableEntityException('Check the filters and try again.');
  }
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > max) {
    throw new UnprocessableEntityException('That filter is too long.');
  }
  return trimmed;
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

export function pageWindow(
  page: string | undefined,
  limit: string | undefined,
  skip: string | undefined,
  options: { defaultLimit: number; maxLimit: number },
): { page: number; pageSize: number; skip: number } {
  const parsedLimit = Number(limit);
  const pageSize = Math.min(
    options.maxLimit,
    Math.max(
      1,
      Number.isFinite(parsedLimit) && parsedLimit > 0
        ? Math.floor(parsedLimit)
        : options.defaultLimit,
    ),
  );
  const parsedPage = Number(page);
  const current = Math.min(
    10_000,
    Math.max(
      1,
      Number.isFinite(parsedPage) && parsedPage > 0
        ? Math.floor(parsedPage)
        : 1,
    ),
  );
  const parsedSkip =
    skip === undefined || skip === '' ? undefined : Number(skip);
  const useSkip =
    parsedSkip !== undefined && Number.isFinite(parsedSkip) && parsedSkip >= 0;
  const offset = useSkip
    ? Math.min(1_000_000, Math.floor(parsedSkip))
    : (current - 1) * pageSize;
  return {
    page: useSkip ? Math.floor(offset / pageSize) + 1 : current,
    pageSize,
    skip: offset,
  };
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
