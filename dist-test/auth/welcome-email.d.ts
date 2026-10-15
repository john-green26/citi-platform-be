export declare const WELCOME_UNAVAILABLE = "Client accounts cannot be opened because mail is not configured. No account was created and no password was issued.";
export declare const WELCOME_SEND_FAILED = "The welcome email could not be sent. No account was opened and no password was issued.";
export declare function temporaryPassword(): string;
export declare const WELCOME_HEADER_CID = "welcome-header";
export declare function welcomeHeaderBytes(): Buffer;
export declare function welcomeEmail(input: {
    name: string;
    email: string;
    password: string;
    loginUrl: string;
}): {
    subject: string;
    text: string;
    html: string;
};
