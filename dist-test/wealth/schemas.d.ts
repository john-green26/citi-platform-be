import { HydratedDocument } from 'mongoose';
export declare class Account {
    accountId: string;
    email: string;
    pendingEmail: string;
    passwordHash: string;
    title: string;
    firstName: string;
    lastName: string;
    homePhone: string;
    mobilePhone: string;
    countryCode: string;
    houseNumber: string;
    street: string;
    town: string;
    postcode: string;
    country: string;
    membership: string;
    accountType: string;
    baseCurrency: string;
    status: string;
    role: 'CLIENT' | 'ADMIN';
    dateOfBirth: string;
    userId: string;
    availableCash: number;
    passwordUpdated: boolean;
    nextDepositRef: number;
    nextWithdrawalRef: number;
    nextTransferRef: number;
    mfaEnabled: boolean;
    mfaSecret: string;
    mfaPendingSecret: string;
    mfaEnrolledAt?: Date;
    mfaLastStep: number;
    kycStatus: 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED';
    kycSubmittedAt?: Date;
    kycDecidedAt?: Date;
    kycDecidedBy: string;
    kycReason: string;
}
export type AccountDocument = HydratedDocument<Account>;
export declare const AccountSchema: import("mongoose").Schema<Account, import("mongoose").Model<Account, any, any, any, any, any, Account>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Account, import("mongoose").Document<unknown, {}, Account, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    accountId?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    email?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    pendingEmail?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    passwordHash?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    title?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    firstName?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    lastName?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    homePhone?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    mobilePhone?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    countryCode?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    houseNumber?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    street?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    town?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    postcode?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    country?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    membership?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    accountType?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    baseCurrency?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    status?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    role?: import("mongoose").SchemaDefinitionProperty<"CLIENT" | "ADMIN", Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    dateOfBirth?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    userId?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    availableCash?: import("mongoose").SchemaDefinitionProperty<number, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    passwordUpdated?: import("mongoose").SchemaDefinitionProperty<boolean, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    nextDepositRef?: import("mongoose").SchemaDefinitionProperty<number, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    nextWithdrawalRef?: import("mongoose").SchemaDefinitionProperty<number, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    nextTransferRef?: import("mongoose").SchemaDefinitionProperty<number, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    mfaEnabled?: import("mongoose").SchemaDefinitionProperty<boolean, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    mfaSecret?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    mfaPendingSecret?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    mfaEnrolledAt?: import("mongoose").SchemaDefinitionProperty<Date | undefined, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    mfaLastStep?: import("mongoose").SchemaDefinitionProperty<number, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    kycStatus?: import("mongoose").SchemaDefinitionProperty<"NOT_SUBMITTED" | "PENDING" | "APPROVED" | "REJECTED", Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    kycSubmittedAt?: import("mongoose").SchemaDefinitionProperty<Date | undefined, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    kycDecidedAt?: import("mongoose").SchemaDefinitionProperty<Date | undefined, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    kycDecidedBy?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    kycReason?: import("mongoose").SchemaDefinitionProperty<string, Account, import("mongoose").Document<unknown, {}, Account, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Account & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, Account>;
export declare class Session {
    token: string;
    accountId: string;
    expiresAt: Date;
    revokedAt?: Date;
}
export type SessionDocument = HydratedDocument<Session>;
export declare const SessionSchema: import("mongoose").Schema<Session, import("mongoose").Model<Session, any, any, any, any, any, Session>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Session, import("mongoose").Document<unknown, {}, Session, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<Session & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    token?: import("mongoose").SchemaDefinitionProperty<string, Session, import("mongoose").Document<unknown, {}, Session, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Session & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    accountId?: import("mongoose").SchemaDefinitionProperty<string, Session, import("mongoose").Document<unknown, {}, Session, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Session & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    expiresAt?: import("mongoose").SchemaDefinitionProperty<Date, Session, import("mongoose").Document<unknown, {}, Session, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Session & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    revokedAt?: import("mongoose").SchemaDefinitionProperty<Date | undefined, Session, import("mongoose").Document<unknown, {}, Session, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Session & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, Session>;
export declare class PasswordReset {
    tokenHash: string;
    accountId: string;
    expiresAt: Date;
    usedAt: Date | null;
    requestIp: string;
}
export type PasswordResetDocument = HydratedDocument<PasswordReset>;
export declare const PasswordResetSchema: import("mongoose").Schema<PasswordReset, import("mongoose").Model<PasswordReset, any, any, any, any, any, PasswordReset>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, PasswordReset, import("mongoose").Document<unknown, {}, PasswordReset, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<PasswordReset & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    tokenHash?: import("mongoose").SchemaDefinitionProperty<string, PasswordReset, import("mongoose").Document<unknown, {}, PasswordReset, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<PasswordReset & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    accountId?: import("mongoose").SchemaDefinitionProperty<string, PasswordReset, import("mongoose").Document<unknown, {}, PasswordReset, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<PasswordReset & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    expiresAt?: import("mongoose").SchemaDefinitionProperty<Date, PasswordReset, import("mongoose").Document<unknown, {}, PasswordReset, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<PasswordReset & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    usedAt?: import("mongoose").SchemaDefinitionProperty<Date | null, PasswordReset, import("mongoose").Document<unknown, {}, PasswordReset, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<PasswordReset & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    requestIp?: import("mongoose").SchemaDefinitionProperty<string, PasswordReset, import("mongoose").Document<unknown, {}, PasswordReset, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<PasswordReset & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, PasswordReset>;
export declare class EmailChange {
    tokenHash: string;
    accountId: string;
    email: string;
    expiresAt: Date;
    usedAt: Date | null;
    requestIp: string;
}
export type EmailChangeDocument = HydratedDocument<EmailChange>;
export declare const EmailChangeSchema: import("mongoose").Schema<EmailChange, import("mongoose").Model<EmailChange, any, any, any, any, any, EmailChange>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, EmailChange, import("mongoose").Document<unknown, {}, EmailChange, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<EmailChange & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    tokenHash?: import("mongoose").SchemaDefinitionProperty<string, EmailChange, import("mongoose").Document<unknown, {}, EmailChange, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<EmailChange & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    accountId?: import("mongoose").SchemaDefinitionProperty<string, EmailChange, import("mongoose").Document<unknown, {}, EmailChange, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<EmailChange & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    email?: import("mongoose").SchemaDefinitionProperty<string, EmailChange, import("mongoose").Document<unknown, {}, EmailChange, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<EmailChange & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    expiresAt?: import("mongoose").SchemaDefinitionProperty<Date, EmailChange, import("mongoose").Document<unknown, {}, EmailChange, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<EmailChange & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    usedAt?: import("mongoose").SchemaDefinitionProperty<Date | null, EmailChange, import("mongoose").Document<unknown, {}, EmailChange, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<EmailChange & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    requestIp?: import("mongoose").SchemaDefinitionProperty<string, EmailChange, import("mongoose").Document<unknown, {}, EmailChange, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<EmailChange & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, EmailChange>;
export declare class MfaChallenge {
    token: string;
    accountId: string;
    expiresAt: Date;
}
export type MfaChallengeDocument = HydratedDocument<MfaChallenge>;
export declare const MfaChallengeSchema: import("mongoose").Schema<MfaChallenge, import("mongoose").Model<MfaChallenge, any, any, any, any, any, MfaChallenge>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, MfaChallenge, import("mongoose").Document<unknown, {}, MfaChallenge, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<MfaChallenge & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    token?: import("mongoose").SchemaDefinitionProperty<string, MfaChallenge, import("mongoose").Document<unknown, {}, MfaChallenge, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<MfaChallenge & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    accountId?: import("mongoose").SchemaDefinitionProperty<string, MfaChallenge, import("mongoose").Document<unknown, {}, MfaChallenge, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<MfaChallenge & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    expiresAt?: import("mongoose").SchemaDefinitionProperty<Date, MfaChallenge, import("mongoose").Document<unknown, {}, MfaChallenge, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<MfaChallenge & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, MfaChallenge>;
export declare class Banking {
    accountId: string;
    bankName: string;
    accountHolder: string;
    accountNumberMasked: string;
    sortCodeMasked: string;
    currency: string;
}
export type BankingDocument = HydratedDocument<Banking>;
export declare const BankingSchema: import("mongoose").Schema<Banking, import("mongoose").Model<Banking, any, any, any, any, any, Banking>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Banking, import("mongoose").Document<unknown, {}, Banking, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<Banking & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    accountId?: import("mongoose").SchemaDefinitionProperty<string, Banking, import("mongoose").Document<unknown, {}, Banking, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Banking & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    bankName?: import("mongoose").SchemaDefinitionProperty<string, Banking, import("mongoose").Document<unknown, {}, Banking, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Banking & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    accountHolder?: import("mongoose").SchemaDefinitionProperty<string, Banking, import("mongoose").Document<unknown, {}, Banking, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Banking & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    accountNumberMasked?: import("mongoose").SchemaDefinitionProperty<string, Banking, import("mongoose").Document<unknown, {}, Banking, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Banking & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    sortCodeMasked?: import("mongoose").SchemaDefinitionProperty<string, Banking, import("mongoose").Document<unknown, {}, Banking, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Banking & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    currency?: import("mongoose").SchemaDefinitionProperty<string, Banking, import("mongoose").Document<unknown, {}, Banking, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Banking & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, Banking>;
export declare class Investment {
    accountId: string;
    key: string;
    name: string;
    category: string;
    mask: string;
    invested: number;
    currentValue: number;
    profit: number;
    profitLabel: string;
    status: string;
    investmentId: string;
    clientId: string;
    description: string;
    type: string;
    units: number;
    purchasePrice: number;
    currentPrice: number;
    investmentDate: string;
    maturityDate: string;
    expectedReturn: number;
    actualReturn: number;
    currency: string;
    createdBy: string;
    updatedBy: string;
}
export type InvestmentDocument = HydratedDocument<Investment>;
export declare const InvestmentSchema: import("mongoose").Schema<Investment, import("mongoose").Model<Investment, any, any, any, any, any, Investment>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Investment, import("mongoose").Document<unknown, {}, Investment, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    accountId?: import("mongoose").SchemaDefinitionProperty<string, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    key?: import("mongoose").SchemaDefinitionProperty<string, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    name?: import("mongoose").SchemaDefinitionProperty<string, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    category?: import("mongoose").SchemaDefinitionProperty<string, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    mask?: import("mongoose").SchemaDefinitionProperty<string, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    invested?: import("mongoose").SchemaDefinitionProperty<number, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    currentValue?: import("mongoose").SchemaDefinitionProperty<number, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    profit?: import("mongoose").SchemaDefinitionProperty<number, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    profitLabel?: import("mongoose").SchemaDefinitionProperty<string, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    status?: import("mongoose").SchemaDefinitionProperty<string, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    investmentId?: import("mongoose").SchemaDefinitionProperty<string, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    clientId?: import("mongoose").SchemaDefinitionProperty<string, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    description?: import("mongoose").SchemaDefinitionProperty<string, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    type?: import("mongoose").SchemaDefinitionProperty<string, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    units?: import("mongoose").SchemaDefinitionProperty<number, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    purchasePrice?: import("mongoose").SchemaDefinitionProperty<number, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    currentPrice?: import("mongoose").SchemaDefinitionProperty<number, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    investmentDate?: import("mongoose").SchemaDefinitionProperty<string, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    maturityDate?: import("mongoose").SchemaDefinitionProperty<string, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    expectedReturn?: import("mongoose").SchemaDefinitionProperty<number, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    actualReturn?: import("mongoose").SchemaDefinitionProperty<number, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    currency?: import("mongoose").SchemaDefinitionProperty<string, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    createdBy?: import("mongoose").SchemaDefinitionProperty<string, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    updatedBy?: import("mongoose").SchemaDefinitionProperty<string, Investment, import("mongoose").Document<unknown, {}, Investment, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Investment & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, Investment>;
export declare class Transaction {
    accountId: string;
    reference: string;
    title: string;
    account: string;
    investment: string;
    dateLabel: string;
    sortKey: string;
    status: string;
    amount: number;
    balanceAfter: number;
    method: string;
    icon: string;
    recent: boolean;
    deposit: boolean;
    funding: boolean;
    transactionId: string;
    clientId: string;
    type: string;
    currency: string;
    description: string;
    notes: string;
    createdBy: string;
    updatedBy: string;
    relatedInvestmentId: string;
    relatedBondId: string;
    relatedStockId: string;
    applied: boolean;
    units: number;
}
export type TransactionDocument = HydratedDocument<Transaction>;
export declare const TransactionSchema: import("mongoose").Schema<Transaction, import("mongoose").Model<Transaction, any, any, any, any, any, Transaction>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    accountId?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    reference?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    title?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    account?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    investment?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    dateLabel?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    sortKey?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    status?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    amount?: import("mongoose").SchemaDefinitionProperty<number, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    balanceAfter?: import("mongoose").SchemaDefinitionProperty<number, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    method?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    icon?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    recent?: import("mongoose").SchemaDefinitionProperty<boolean, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    deposit?: import("mongoose").SchemaDefinitionProperty<boolean, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    funding?: import("mongoose").SchemaDefinitionProperty<boolean, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    transactionId?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    clientId?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    type?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    currency?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    description?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    notes?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    createdBy?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    updatedBy?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    relatedInvestmentId?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    relatedBondId?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    relatedStockId?: import("mongoose").SchemaDefinitionProperty<string, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    applied?: import("mongoose").SchemaDefinitionProperty<boolean, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    units?: import("mongoose").SchemaDefinitionProperty<number, Transaction, import("mongoose").Document<unknown, {}, Transaction, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Transaction & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, Transaction>;
export declare class AccountDocumentRecord {
    accountId: string;
    slug: string;
    title: string;
    subtitle: string;
    category: string;
    period: string;
}
export type AccountDocumentRecordDocument = HydratedDocument<AccountDocumentRecord>;
export declare const AccountDocumentSchema: import("mongoose").Schema<AccountDocumentRecord, import("mongoose").Model<AccountDocumentRecord, any, any, any, any, any, AccountDocumentRecord>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, AccountDocumentRecord, import("mongoose").Document<unknown, {}, AccountDocumentRecord, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<AccountDocumentRecord & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    accountId?: import("mongoose").SchemaDefinitionProperty<string, AccountDocumentRecord, import("mongoose").Document<unknown, {}, AccountDocumentRecord, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<AccountDocumentRecord & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    slug?: import("mongoose").SchemaDefinitionProperty<string, AccountDocumentRecord, import("mongoose").Document<unknown, {}, AccountDocumentRecord, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<AccountDocumentRecord & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    title?: import("mongoose").SchemaDefinitionProperty<string, AccountDocumentRecord, import("mongoose").Document<unknown, {}, AccountDocumentRecord, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<AccountDocumentRecord & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    subtitle?: import("mongoose").SchemaDefinitionProperty<string, AccountDocumentRecord, import("mongoose").Document<unknown, {}, AccountDocumentRecord, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<AccountDocumentRecord & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    category?: import("mongoose").SchemaDefinitionProperty<string, AccountDocumentRecord, import("mongoose").Document<unknown, {}, AccountDocumentRecord, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<AccountDocumentRecord & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    period?: import("mongoose").SchemaDefinitionProperty<string, AccountDocumentRecord, import("mongoose").Document<unknown, {}, AccountDocumentRecord, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<AccountDocumentRecord & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, AccountDocumentRecord>;
export declare const KYC_KINDS: readonly ["PASSPORT", "DRIVING_LICENCE", "NATIONAL_ID", "PROOF_OF_ADDRESS"];
export type KycKind = (typeof KYC_KINDS)[number];
export declare const KYC_DECISIONS: readonly ["APPROVED", "REJECTED"];
export type KycDecision = (typeof KYC_DECISIONS)[number];
export declare class KycDocument {
    documentId: string;
    accountId: string;
    kind: KycKind;
    originalName: string;
    mimeType: string;
    size: number;
    sha256: string;
    storedName: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    reason: string;
    decidedBy: string;
    decidedAt?: Date;
}
export type KycDocumentDocument = HydratedDocument<KycDocument>;
export declare const KycDocumentSchema: import("mongoose").Schema<KycDocument, import("mongoose").Model<KycDocument, any, any, any, any, any, KycDocument>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, KycDocument, import("mongoose").Document<unknown, {}, KycDocument, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<KycDocument & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    documentId?: import("mongoose").SchemaDefinitionProperty<string, KycDocument, import("mongoose").Document<unknown, {}, KycDocument, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<KycDocument & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    accountId?: import("mongoose").SchemaDefinitionProperty<string, KycDocument, import("mongoose").Document<unknown, {}, KycDocument, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<KycDocument & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    kind?: import("mongoose").SchemaDefinitionProperty<"PASSPORT" | "DRIVING_LICENCE" | "NATIONAL_ID" | "PROOF_OF_ADDRESS", KycDocument, import("mongoose").Document<unknown, {}, KycDocument, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<KycDocument & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    originalName?: import("mongoose").SchemaDefinitionProperty<string, KycDocument, import("mongoose").Document<unknown, {}, KycDocument, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<KycDocument & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    mimeType?: import("mongoose").SchemaDefinitionProperty<string, KycDocument, import("mongoose").Document<unknown, {}, KycDocument, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<KycDocument & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    size?: import("mongoose").SchemaDefinitionProperty<number, KycDocument, import("mongoose").Document<unknown, {}, KycDocument, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<KycDocument & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    sha256?: import("mongoose").SchemaDefinitionProperty<string, KycDocument, import("mongoose").Document<unknown, {}, KycDocument, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<KycDocument & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    storedName?: import("mongoose").SchemaDefinitionProperty<string, KycDocument, import("mongoose").Document<unknown, {}, KycDocument, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<KycDocument & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    status?: import("mongoose").SchemaDefinitionProperty<"PENDING" | "APPROVED" | "REJECTED", KycDocument, import("mongoose").Document<unknown, {}, KycDocument, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<KycDocument & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    reason?: import("mongoose").SchemaDefinitionProperty<string, KycDocument, import("mongoose").Document<unknown, {}, KycDocument, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<KycDocument & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    decidedBy?: import("mongoose").SchemaDefinitionProperty<string, KycDocument, import("mongoose").Document<unknown, {}, KycDocument, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<KycDocument & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    decidedAt?: import("mongoose").SchemaDefinitionProperty<Date | undefined, KycDocument, import("mongoose").Document<unknown, {}, KycDocument, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<KycDocument & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, KycDocument>;
export declare class Notification {
    accountId: string;
    key: string;
    title: string;
    body: string;
    read: boolean;
    href: string;
}
export type NotificationDocument = HydratedDocument<Notification>;
export declare const NotificationSchema: import("mongoose").Schema<Notification, import("mongoose").Model<Notification, any, any, any, any, any, Notification>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Notification, import("mongoose").Document<unknown, {}, Notification, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<Notification & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    accountId?: import("mongoose").SchemaDefinitionProperty<string, Notification, import("mongoose").Document<unknown, {}, Notification, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Notification & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    key?: import("mongoose").SchemaDefinitionProperty<string, Notification, import("mongoose").Document<unknown, {}, Notification, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Notification & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    title?: import("mongoose").SchemaDefinitionProperty<string, Notification, import("mongoose").Document<unknown, {}, Notification, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Notification & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    body?: import("mongoose").SchemaDefinitionProperty<string, Notification, import("mongoose").Document<unknown, {}, Notification, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Notification & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    read?: import("mongoose").SchemaDefinitionProperty<boolean, Notification, import("mongoose").Document<unknown, {}, Notification, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Notification & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    href?: import("mongoose").SchemaDefinitionProperty<string, Notification, import("mongoose").Document<unknown, {}, Notification, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Notification & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, Notification>;
export declare class Bond {
    bondId: string;
    name: string;
    code: string;
    issuer: string;
    description: string;
    faceValue: number;
    minimumInvestment: number;
    couponRate: number;
    interestFrequency: string;
    issueDate: string;
    maturityDate: string;
    currency: string;
    riskLevel: string;
    status: string;
    totalAvailableUnits: number;
    remainingUnits: number;
    terms: string;
    createdBy: string;
    updatedBy: string;
}
export type BondDocument = HydratedDocument<Bond>;
export declare const BondSchema: import("mongoose").Schema<Bond, import("mongoose").Model<Bond, any, any, any, any, any, Bond>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Bond, import("mongoose").Document<unknown, {}, Bond, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<Bond & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    bondId?: import("mongoose").SchemaDefinitionProperty<string, Bond, import("mongoose").Document<unknown, {}, Bond, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bond & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    name?: import("mongoose").SchemaDefinitionProperty<string, Bond, import("mongoose").Document<unknown, {}, Bond, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bond & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    code?: import("mongoose").SchemaDefinitionProperty<string, Bond, import("mongoose").Document<unknown, {}, Bond, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bond & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    issuer?: import("mongoose").SchemaDefinitionProperty<string, Bond, import("mongoose").Document<unknown, {}, Bond, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bond & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    description?: import("mongoose").SchemaDefinitionProperty<string, Bond, import("mongoose").Document<unknown, {}, Bond, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bond & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    faceValue?: import("mongoose").SchemaDefinitionProperty<number, Bond, import("mongoose").Document<unknown, {}, Bond, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bond & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    minimumInvestment?: import("mongoose").SchemaDefinitionProperty<number, Bond, import("mongoose").Document<unknown, {}, Bond, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bond & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    couponRate?: import("mongoose").SchemaDefinitionProperty<number, Bond, import("mongoose").Document<unknown, {}, Bond, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bond & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    interestFrequency?: import("mongoose").SchemaDefinitionProperty<string, Bond, import("mongoose").Document<unknown, {}, Bond, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bond & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    issueDate?: import("mongoose").SchemaDefinitionProperty<string, Bond, import("mongoose").Document<unknown, {}, Bond, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bond & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    maturityDate?: import("mongoose").SchemaDefinitionProperty<string, Bond, import("mongoose").Document<unknown, {}, Bond, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bond & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    currency?: import("mongoose").SchemaDefinitionProperty<string, Bond, import("mongoose").Document<unknown, {}, Bond, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bond & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    riskLevel?: import("mongoose").SchemaDefinitionProperty<string, Bond, import("mongoose").Document<unknown, {}, Bond, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bond & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    status?: import("mongoose").SchemaDefinitionProperty<string, Bond, import("mongoose").Document<unknown, {}, Bond, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bond & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    totalAvailableUnits?: import("mongoose").SchemaDefinitionProperty<number, Bond, import("mongoose").Document<unknown, {}, Bond, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bond & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    remainingUnits?: import("mongoose").SchemaDefinitionProperty<number, Bond, import("mongoose").Document<unknown, {}, Bond, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bond & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    terms?: import("mongoose").SchemaDefinitionProperty<string, Bond, import("mongoose").Document<unknown, {}, Bond, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bond & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    createdBy?: import("mongoose").SchemaDefinitionProperty<string, Bond, import("mongoose").Document<unknown, {}, Bond, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bond & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    updatedBy?: import("mongoose").SchemaDefinitionProperty<string, Bond, import("mongoose").Document<unknown, {}, Bond, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Bond & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, Bond>;
export declare class BondHolding {
    holdingId: string;
    accountId: string;
    clientId: string;
    bondId: string;
    units: number;
    amount: number;
    purchasePrice: number;
    status: string;
    createdBy: string;
}
export type BondHoldingDocument = HydratedDocument<BondHolding>;
export declare const BondHoldingSchema: import("mongoose").Schema<BondHolding, import("mongoose").Model<BondHolding, any, any, any, any, any, BondHolding>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, BondHolding, import("mongoose").Document<unknown, {}, BondHolding, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<BondHolding & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    holdingId?: import("mongoose").SchemaDefinitionProperty<string, BondHolding, import("mongoose").Document<unknown, {}, BondHolding, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<BondHolding & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    accountId?: import("mongoose").SchemaDefinitionProperty<string, BondHolding, import("mongoose").Document<unknown, {}, BondHolding, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<BondHolding & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    clientId?: import("mongoose").SchemaDefinitionProperty<string, BondHolding, import("mongoose").Document<unknown, {}, BondHolding, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<BondHolding & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    bondId?: import("mongoose").SchemaDefinitionProperty<string, BondHolding, import("mongoose").Document<unknown, {}, BondHolding, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<BondHolding & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    units?: import("mongoose").SchemaDefinitionProperty<number, BondHolding, import("mongoose").Document<unknown, {}, BondHolding, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<BondHolding & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    amount?: import("mongoose").SchemaDefinitionProperty<number, BondHolding, import("mongoose").Document<unknown, {}, BondHolding, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<BondHolding & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    purchasePrice?: import("mongoose").SchemaDefinitionProperty<number, BondHolding, import("mongoose").Document<unknown, {}, BondHolding, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<BondHolding & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    status?: import("mongoose").SchemaDefinitionProperty<string, BondHolding, import("mongoose").Document<unknown, {}, BondHolding, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<BondHolding & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    createdBy?: import("mongoose").SchemaDefinitionProperty<string, BondHolding, import("mongoose").Document<unknown, {}, BondHolding, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<BondHolding & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, BondHolding>;
export declare class Stock {
    stockId: string;
    symbol: string;
    companyName: string;
    description: string;
    exchange: string;
    sector: string;
    currentPrice: number;
    currency: string;
    status: string;
    availableQuantity: number;
    createdBy: string;
    updatedBy: string;
}
export type StockDocument = HydratedDocument<Stock>;
export declare const StockSchema: import("mongoose").Schema<Stock, import("mongoose").Model<Stock, any, any, any, any, any, Stock>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Stock, import("mongoose").Document<unknown, {}, Stock, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<Stock & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    stockId?: import("mongoose").SchemaDefinitionProperty<string, Stock, import("mongoose").Document<unknown, {}, Stock, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Stock & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    symbol?: import("mongoose").SchemaDefinitionProperty<string, Stock, import("mongoose").Document<unknown, {}, Stock, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Stock & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    companyName?: import("mongoose").SchemaDefinitionProperty<string, Stock, import("mongoose").Document<unknown, {}, Stock, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Stock & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    description?: import("mongoose").SchemaDefinitionProperty<string, Stock, import("mongoose").Document<unknown, {}, Stock, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Stock & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    exchange?: import("mongoose").SchemaDefinitionProperty<string, Stock, import("mongoose").Document<unknown, {}, Stock, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Stock & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    sector?: import("mongoose").SchemaDefinitionProperty<string, Stock, import("mongoose").Document<unknown, {}, Stock, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Stock & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    currentPrice?: import("mongoose").SchemaDefinitionProperty<number, Stock, import("mongoose").Document<unknown, {}, Stock, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Stock & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    currency?: import("mongoose").SchemaDefinitionProperty<string, Stock, import("mongoose").Document<unknown, {}, Stock, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Stock & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    status?: import("mongoose").SchemaDefinitionProperty<string, Stock, import("mongoose").Document<unknown, {}, Stock, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Stock & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    availableQuantity?: import("mongoose").SchemaDefinitionProperty<number, Stock, import("mongoose").Document<unknown, {}, Stock, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Stock & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    createdBy?: import("mongoose").SchemaDefinitionProperty<string, Stock, import("mongoose").Document<unknown, {}, Stock, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Stock & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    updatedBy?: import("mongoose").SchemaDefinitionProperty<string, Stock, import("mongoose").Document<unknown, {}, Stock, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Stock & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, Stock>;
export declare class StockHolding {
    holdingId: string;
    accountId: string;
    clientId: string;
    stockId: string;
    units: number;
    amount: number;
    purchasePrice: number;
    status: string;
    createdBy: string;
}
export type StockHoldingDocument = HydratedDocument<StockHolding>;
export declare const StockHoldingSchema: import("mongoose").Schema<StockHolding, import("mongoose").Model<StockHolding, any, any, any, any, any, StockHolding>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, StockHolding, import("mongoose").Document<unknown, {}, StockHolding, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<StockHolding & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    holdingId?: import("mongoose").SchemaDefinitionProperty<string, StockHolding, import("mongoose").Document<unknown, {}, StockHolding, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<StockHolding & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    accountId?: import("mongoose").SchemaDefinitionProperty<string, StockHolding, import("mongoose").Document<unknown, {}, StockHolding, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<StockHolding & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    clientId?: import("mongoose").SchemaDefinitionProperty<string, StockHolding, import("mongoose").Document<unknown, {}, StockHolding, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<StockHolding & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    stockId?: import("mongoose").SchemaDefinitionProperty<string, StockHolding, import("mongoose").Document<unknown, {}, StockHolding, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<StockHolding & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    units?: import("mongoose").SchemaDefinitionProperty<number, StockHolding, import("mongoose").Document<unknown, {}, StockHolding, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<StockHolding & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    amount?: import("mongoose").SchemaDefinitionProperty<number, StockHolding, import("mongoose").Document<unknown, {}, StockHolding, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<StockHolding & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    purchasePrice?: import("mongoose").SchemaDefinitionProperty<number, StockHolding, import("mongoose").Document<unknown, {}, StockHolding, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<StockHolding & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    status?: import("mongoose").SchemaDefinitionProperty<string, StockHolding, import("mongoose").Document<unknown, {}, StockHolding, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<StockHolding & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    createdBy?: import("mongoose").SchemaDefinitionProperty<string, StockHolding, import("mongoose").Document<unknown, {}, StockHolding, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<StockHolding & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, StockHolding>;
export declare class AuditLog {
    actorId: string;
    action: string;
    entityType: string;
    entityId: string;
    previousValue: Record<string, unknown> | null;
    newValue: Record<string, unknown> | null;
    ipAddress: string;
    timestamp: Date;
    description: string;
}
export type AuditLogDocument = HydratedDocument<AuditLog>;
export declare const AuditLogSchema: import("mongoose").Schema<AuditLog, import("mongoose").Model<AuditLog, any, any, any, any, any, AuditLog>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, AuditLog, import("mongoose").Document<unknown, {}, AuditLog, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<AuditLog & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    actorId?: import("mongoose").SchemaDefinitionProperty<string, AuditLog, import("mongoose").Document<unknown, {}, AuditLog, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<AuditLog & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    action?: import("mongoose").SchemaDefinitionProperty<string, AuditLog, import("mongoose").Document<unknown, {}, AuditLog, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<AuditLog & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    entityType?: import("mongoose").SchemaDefinitionProperty<string, AuditLog, import("mongoose").Document<unknown, {}, AuditLog, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<AuditLog & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    entityId?: import("mongoose").SchemaDefinitionProperty<string, AuditLog, import("mongoose").Document<unknown, {}, AuditLog, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<AuditLog & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    previousValue?: import("mongoose").SchemaDefinitionProperty<Record<string, unknown> | null, AuditLog, import("mongoose").Document<unknown, {}, AuditLog, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<AuditLog & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    newValue?: import("mongoose").SchemaDefinitionProperty<Record<string, unknown> | null, AuditLog, import("mongoose").Document<unknown, {}, AuditLog, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<AuditLog & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    ipAddress?: import("mongoose").SchemaDefinitionProperty<string, AuditLog, import("mongoose").Document<unknown, {}, AuditLog, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<AuditLog & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    timestamp?: import("mongoose").SchemaDefinitionProperty<Date, AuditLog, import("mongoose").Document<unknown, {}, AuditLog, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<AuditLog & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    description?: import("mongoose").SchemaDefinitionProperty<string, AuditLog, import("mongoose").Document<unknown, {}, AuditLog, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<AuditLog & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, AuditLog>;
export declare class RateLimitCounter {
    key: string;
    count: number;
    resetAt: Date;
}
export type RateLimitCounterDocument = HydratedDocument<RateLimitCounter>;
export declare const RateLimitCounterSchema: import("mongoose").Schema<RateLimitCounter, import("mongoose").Model<RateLimitCounter, any, any, any, any, any, RateLimitCounter>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, RateLimitCounter, import("mongoose").Document<unknown, {}, RateLimitCounter, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<RateLimitCounter & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, "id"> & import("mongoose").HydratedDocumentOverrides<{
    id: string;
}>, {
    key?: import("mongoose").SchemaDefinitionProperty<string, RateLimitCounter, import("mongoose").Document<unknown, {}, RateLimitCounter, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<RateLimitCounter & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    count?: import("mongoose").SchemaDefinitionProperty<number, RateLimitCounter, import("mongoose").Document<unknown, {}, RateLimitCounter, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<RateLimitCounter & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
    resetAt?: import("mongoose").SchemaDefinitionProperty<Date, RateLimitCounter, import("mongoose").Document<unknown, {}, RateLimitCounter, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<RateLimitCounter & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    }, "id"> & import("mongoose").HydratedDocumentOverrides<{
        id: string;
    }>> | undefined;
}, RateLimitCounter>;
