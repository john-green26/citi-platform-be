export const DEFAULT_ADMIN_PASSWORD = 'Admin@321';

export function assertDeployableAdminPassword(
  password: string,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): void {
  if (nodeEnv === 'production' && password === DEFAULT_ADMIN_PASSWORD) {
    throw new Error(
      'Set ADMIN_PASSWORD before starting the API in production.',
    );
  }
}
