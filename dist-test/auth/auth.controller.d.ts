import type { Request, Response } from 'express';
import { Account } from '../wealth/schemas';
import { AuthService } from './auth.service';
import { EmailChangeService } from './email-change.service';
import { MfaService } from './mfa.service';
import { PasswordResetService } from './password-reset.service';
declare class LoginDto {
    email: string;
    password: string;
}
declare class MfaLoginDto {
    challenge: string;
    code: string;
}
declare class ForgotPasswordDto {
    email: string;
}
declare class ResetPasswordDto {
    token: string;
    password: string;
    confirm: string;
    code?: string;
}
declare class MfaCodeDto {
    code: string;
}
declare class MfaDisableDto extends MfaCodeDto {
    password: string;
}
declare class EmailTokenDto {
    token: string;
}
export declare class AuthController {
    private readonly auth;
    private readonly resets;
    private readonly mfa;
    private readonly emailChanges;
    constructor(auth: AuthService, resets: PasswordResetService, mfa: MfaService, emailChanges: EmailChangeService);
    register(): void;
    login(body: LoginDto, response: Response): Promise<{
        signedIn: boolean;
        mfaRequired: boolean;
        method: string;
        challenge: string;
        message: string;
        role?: undefined;
    } | {
        signedIn: boolean;
        role: import("./roles").Role;
        mfaRequired?: undefined;
        method?: undefined;
        challenge?: undefined;
        message?: undefined;
    }>;
    loginWithCode(body: MfaLoginDto, response: Response): Promise<{
        signedIn: boolean;
        role: import("./roles").Role;
    }>;
    forgotPassword(body: ForgotPasswordDto, request: Request): Promise<{
        sent: true;
        expiresInMinutes: number;
    }>;
    validateReset(token: string): Promise<{
        valid: true;
        email: string;
        expiresAt: Date;
        mfaRequired: boolean;
    }>;
    resetPassword(body: ResetPasswordDto, request: Request): Promise<{
        status: "Updated";
    }>;
    mfaStatus(user: Account): Promise<{
        enrolled: boolean;
        enforced: boolean;
        available: boolean;
        pending: boolean;
        method: "totp";
        reason: string;
    }>;
    enrol(user: Account): Promise<{
        enrolled: boolean;
        pending: boolean;
        method: "totp";
        issuer: string;
        account: string;
        secret: string;
        otpauth: string;
        digits: number;
        period: number;
    }>;
    confirmEnrolment(user: Account, body: MfaCodeDto, request: Request): Promise<{
        enrolled: boolean;
        enforced: boolean;
        available: boolean;
        pending: boolean;
        method: "totp";
        reason: string;
    }>;
    disableMfa(user: Account, body: MfaDisableDto, request: Request): Promise<{
        enrolled: boolean;
        enforced: boolean;
        available: boolean;
        pending: boolean;
        method: "totp";
        reason: string;
    }>;
    validateEmail(token: string): Promise<{
        valid: true;
        expiresAt: Date;
    }>;
    confirmEmail(body: EmailTokenDto, request: Request): Promise<{
        status: "Updated";
        email: string;
    }>;
    revokeOtherSessions(user: Account, request: Request): Promise<{
        revoked: number;
    }>;
    logout(request: Request, response: Response): Promise<{
        signedIn: boolean;
    }>;
}
export {};
