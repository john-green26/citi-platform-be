export type MailSettings = {
  host: string;
  port: number;
  secure: boolean;
  from: string;
  user?: string;
  password?: string;
  rejectUnauthorized: boolean;
};

/** Reads the SMTP settings. Returns null until both MAIL_HOST and MAIL_FROM are set. */
export function readMailSettings(
  read: (key: string) => string | undefined,
): MailSettings | null {
  const host = read('MAIL_HOST')?.trim() ?? '';
  const from = read('MAIL_FROM')?.trim() ?? '';
  if (!host || !from) return null;
  const rawPort = Number(read('MAIL_PORT'));
  const secureRaw = read('MAIL_SECURE')?.trim().toLowerCase();
  const port = Number.isInteger(rawPort) && rawPort > 0 ? rawPort : 587;
  const secure = secureRaw ? secureRaw === 'true' : port === 465;
  const user = read('MAIL_USER')?.trim() || undefined;
  const password = read('MAIL_PASSWORD') || undefined;
  return {
    host,
    port,
    secure,
    from,
    user,
    password,
    rejectUnauthorized:
      read('MAIL_TLS_REJECT_UNAUTHORIZED')?.trim().toLowerCase() !== 'false',
  };
}
