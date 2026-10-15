import { BOND_STATUSES, OPEN_TRANSACTION_STATUSES, STOCK_STATUSES, TRANSACTION_STATUSES, TRANSACTION_TYPES } from './rules';
export declare class UpdateClientDto {
    status: 'Active' | 'Suspended';
}
export declare class CreateClientDto {
    name: string;
    email: string;
    password?: string;
}
export declare class ListQueryDto {
    q?: string;
    status?: string;
    type?: string;
    clientId?: string;
    page?: string;
    limit?: string;
    skip?: string;
}
export declare class SetAdminPasswordDto {
    password: string;
    currentPassword: string;
}
export declare class CreateTransactionDto {
    clientId: string;
    type: (typeof TRANSACTION_TYPES)[number];
    amount: number;
    currency?: string;
    status?: (typeof OPEN_TRANSACTION_STATUSES)[number];
    description?: string;
    notes?: string;
    investmentId?: string;
    bondId?: string;
    stockId?: string;
    direction?: 'credit' | 'debit';
    units?: number;
}
export declare class UpdateTransactionDto {
    clientId?: string;
    status?: (typeof TRANSACTION_STATUSES)[number];
    notes?: string;
    description?: string;
}
export declare class CreateInvestmentDto {
    clientId: string;
    name: string;
    description?: string;
    type: string;
    amount: number;
    units?: number;
    purchasePrice?: number;
    currentPrice?: number;
    investmentDate?: string;
    maturityDate?: string;
    status?: string;
    expectedReturn?: number;
    actualReturn?: number;
    currency?: string;
}
export declare class UpdateInvestmentDto {
    clientId?: string;
    name?: string;
    description?: string;
    type?: string;
    amount?: number;
    units?: number;
    purchasePrice?: number;
    currentPrice?: number;
    investmentDate?: string;
    maturityDate?: string;
    status?: string;
    expectedReturn?: number;
    actualReturn?: number;
    currency?: string;
}
export declare class CreateBondDto {
    name: string;
    code: string;
    issuer?: string;
    description?: string;
    faceValue: number;
    minimumInvestment: number;
    couponRate: number;
    interestFrequency?: string;
    issueDate?: string;
    maturityDate?: string;
    currency?: string;
    riskLevel?: string;
    status?: (typeof BOND_STATUSES)[number];
    totalAvailableUnits: number;
    terms?: string;
}
export declare class UpdateBondDto {
    name?: string;
    code?: string;
    issuer?: string;
    description?: string;
    faceValue?: number;
    minimumInvestment?: number;
    couponRate?: number;
    interestFrequency?: string;
    issueDate?: string;
    maturityDate?: string;
    currency?: string;
    riskLevel?: string;
    status?: (typeof BOND_STATUSES)[number];
    totalAvailableUnits?: number;
    remainingUnits?: number;
    terms?: string;
}
export declare class CreateStockDto {
    symbol: string;
    companyName: string;
    description?: string;
    exchange?: string;
    sector?: string;
    currentPrice: number;
    currency?: string;
    status?: (typeof STOCK_STATUSES)[number];
    availableQuantity?: number;
}
export declare class UpdateStockDto {
    symbol?: string;
    companyName?: string;
    description?: string;
    exchange?: string;
    sector?: string;
    currentPrice?: number;
    currency?: string;
    status?: (typeof STOCK_STATUSES)[number];
    availableQuantity?: number;
}
