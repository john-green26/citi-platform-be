export declare const EMAIL_CHANGE_UNAVAILABLE = "Email could not be changed because mail is not configured. Your login email was not changed.";
export declare const EMAIL_CHANGE_SEND_FAILED = "The verification email could not be sent. Your login email was not changed.";
export declare const EMAIL_CHANGE_INVALID = "This verification link is not valid.";
export declare const EMAIL_CHANGE_SPENT = "This verification link has expired or was already used. Request a new one.";
export declare const EMAIL_CHANGE_TAKEN = "An account with that email already exists.";
export declare function emailChangeLink(base: string, token: string): string;
export declare function emailChangeMessage(input: {
    link: string;
    minutes: number;
    pendingEmail: string;
}): {
    subject: string;
    text: string;
    html: string;
};
