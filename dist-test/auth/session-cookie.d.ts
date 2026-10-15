export declare const SESSION_COOKIE = "citi_session";
export declare function sessionCookieOptions(): {
    httpOnly: boolean;
    sameSite: "strict" | "lax" | "none";
    secure: boolean;
    path: string;
    maxAge: number;
};
export declare function clearSessionCookieOptions(): {
    httpOnly: boolean;
    sameSite: "strict" | "lax" | "none";
    secure: boolean;
    path: string;
};
export declare function readSessionCookie(cookies: unknown): string | undefined;
export declare const SESSION_TTL_MS: number;
