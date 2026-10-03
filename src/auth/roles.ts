import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export type Role = 'CLIENT' | 'ADMIN';

export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

export function roleOf(account: { role?: string } | null | undefined): Role {
  return account?.role === 'ADMIN' ? 'ADMIN' : 'CLIENT';
}
