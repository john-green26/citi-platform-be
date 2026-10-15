export declare const ROLES_KEY = "roles";
export type Role = 'CLIENT' | 'ADMIN';
export declare const Roles: (...roles: Role[]) => import("@nestjs/common").CustomDecorator<string>;
export declare function roleOf(account: {
    role?: string;
} | null | undefined): Role;
