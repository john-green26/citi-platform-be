import {
  IsDefined,
  IsEmail,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  BOND_STATUSES,
  OPEN_TRANSACTION_STATUSES,
  STOCK_STATUSES,
  TRANSACTION_STATUSES,
  TRANSACTION_TYPES,
} from './rules';

export class UpdateClientDto {
  @IsIn(['Active', 'Suspended'])
  status!: 'Active' | 'Suspended';
}

export class CreateClientDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;

  @IsEmail()
  email!: string;

  @IsDefined({ message: 'Enter a temporary password.' })
  @IsString({ message: 'Enter a temporary password.' })
  @MaxLength(72, {
    message: 'Use a temporary password of 72 characters or fewer.',
  })
  temporaryPassword!: string;
}

export class ListQueryDto {
  @IsOptional() @IsString() @MaxLength(120) q?: string;
  @IsOptional() @IsString() @MaxLength(40) status?: string;
  @IsOptional() @IsString() @MaxLength(40) type?: string;
  @IsOptional() @IsString() @MaxLength(40) clientId?: string;
  @IsOptional() @IsString() @MaxLength(8) page?: string;
  @IsOptional() @IsString() @MaxLength(8) limit?: string;
  @IsOptional() @IsString() @MaxLength(12) skip?: string;
}

export class SetAdminPasswordDto {
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(72)
  currentPassword!: string;
}

export class CreateTransactionDto {
  @IsString()
  @MaxLength(40)
  clientId!: string;

  @IsIn([...TRANSACTION_TYPES])
  type!: (typeof TRANSACTION_TYPES)[number];

  @IsNumber()
  @Min(0.01)
  amount!: number;

  @IsOptional()
  @IsIn(['GBP', 'EUR', 'USD'])
  currency?: string;

  @IsOptional()
  @IsIn([...OPEN_TRANSACTION_STATUSES])
  status?: (typeof OPEN_TRANSACTION_STATUSES)[number];

  @IsOptional() @IsString() @MaxLength(500) description?: string;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
  @IsOptional() @IsString() @MaxLength(80) investmentId?: string;
  @IsOptional() @IsString() @MaxLength(80) bondId?: string;
  @IsOptional() @IsString() @MaxLength(80) stockId?: string;
  @IsOptional() @IsIn(['credit', 'debit']) direction?: 'credit' | 'debit';
  @IsOptional() @IsNumber() @Min(0.0001) units?: number;
}

export class UpdateTransactionDto {
  @IsOptional() @IsString() @MaxLength(40) clientId?: string;

  @IsOptional()
  @IsIn([...TRANSACTION_STATUSES])
  status?: (typeof TRANSACTION_STATUSES)[number];

  @IsOptional() @IsString() @MaxLength(500) notes?: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
}

export class CreateInvestmentDto {
  @IsString() @MaxLength(40) clientId!: string;
  @IsString() @MinLength(1) @MaxLength(120) name!: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
  @IsString() @MinLength(1) @MaxLength(80) type!: string;
  @IsNumber() @Min(0) amount!: number;
  @IsOptional() @IsNumber() @Min(0) units?: number;
  @IsOptional() @IsNumber() @Min(0) purchasePrice?: number;
  @IsOptional() @IsNumber() @Min(0) currentPrice?: number;
  @IsOptional() @IsString() @MaxLength(40) investmentDate?: string;
  @IsOptional() @IsString() @MaxLength(40) maturityDate?: string;
  @IsOptional()
  @IsIn(['Active', 'Pending', 'Closed', 'Matured'])
  status?: string;
  @IsOptional() @IsNumber() expectedReturn?: number;
  @IsOptional() @IsNumber() actualReturn?: number;
  @IsOptional() @IsIn(['GBP', 'EUR', 'USD']) currency?: string;
}

export class UpdateInvestmentDto {
  @IsOptional() @IsString() @MaxLength(40) clientId?: string;
  @IsOptional() @IsString() @MinLength(1) @MaxLength(120) name?: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
  @IsOptional() @IsString() @MinLength(1) @MaxLength(80) type?: string;
  @IsOptional() @IsNumber() @Min(0) amount?: number;
  @IsOptional() @IsNumber() @Min(0) units?: number;
  @IsOptional() @IsNumber() @Min(0) purchasePrice?: number;
  @IsOptional() @IsNumber() @Min(0) currentPrice?: number;
  @IsOptional() @IsString() @MaxLength(40) investmentDate?: string;
  @IsOptional() @IsString() @MaxLength(40) maturityDate?: string;
  @IsOptional()
  @IsIn(['Active', 'Pending', 'Closed', 'Matured'])
  status?: string;
  @IsOptional() @IsNumber() expectedReturn?: number;
  @IsOptional() @IsNumber() actualReturn?: number;
  @IsOptional() @IsIn(['GBP', 'EUR', 'USD']) currency?: string;
}

export class CreateBondDto {
  @IsString() @MinLength(1) @MaxLength(120) name!: string;
  @IsString() @MinLength(1) @MaxLength(40) code!: string;
  @IsOptional() @IsString() @MaxLength(120) issuer?: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsNumber() @Min(0.01) faceValue!: number;
  @IsNumber() @Min(0) minimumInvestment!: number;
  @IsNumber() @Min(0) couponRate!: number;
  @IsOptional() @IsString() @MaxLength(40) interestFrequency?: string;
  @IsOptional() @IsString() @MaxLength(40) issueDate?: string;
  @IsOptional() @IsString() @MaxLength(40) maturityDate?: string;
  @IsOptional() @IsIn(['GBP', 'EUR', 'USD']) currency?: string;
  @IsOptional() @IsString() @MaxLength(40) riskLevel?: string;
  @IsOptional()
  @IsIn([...BOND_STATUSES])
  status?: (typeof BOND_STATUSES)[number];
  @IsNumber() @Min(0) totalAvailableUnits!: number;
  @IsOptional() @IsString() @MaxLength(2000) terms?: string;
}

export class UpdateBondDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(120) name?: string;
  @IsOptional() @IsString() @MinLength(1) @MaxLength(40) code?: string;
  @IsOptional() @IsString() @MaxLength(120) issuer?: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsOptional() @IsNumber() @Min(0.01) faceValue?: number;
  @IsOptional() @IsNumber() @Min(0) minimumInvestment?: number;
  @IsOptional() @IsNumber() @Min(0) couponRate?: number;
  @IsOptional() @IsString() @MaxLength(40) interestFrequency?: string;
  @IsOptional() @IsString() @MaxLength(40) issueDate?: string;
  @IsOptional() @IsString() @MaxLength(40) maturityDate?: string;
  @IsOptional() @IsIn(['GBP', 'EUR', 'USD']) currency?: string;
  @IsOptional() @IsString() @MaxLength(40) riskLevel?: string;
  @IsOptional()
  @IsIn([...BOND_STATUSES])
  status?: (typeof BOND_STATUSES)[number];
  @IsOptional() @IsNumber() @Min(0) totalAvailableUnits?: number;
  @IsOptional() @IsNumber() @Min(0) remainingUnits?: number;
  @IsOptional() @IsString() @MaxLength(2000) terms?: string;
}

export class CreateStockDto {
  @IsString() @MinLength(1) @MaxLength(16) symbol!: string;
  @IsString() @MinLength(1) @MaxLength(120) companyName!: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsOptional() @IsString() @MaxLength(40) exchange?: string;
  @IsOptional() @IsString() @MaxLength(40) sector?: string;
  @IsNumber() @Min(0) currentPrice!: number;
  @IsOptional() @IsIn(['GBP', 'EUR', 'USD']) currency?: string;
  @IsOptional()
  @IsIn([...STOCK_STATUSES])
  status?: (typeof STOCK_STATUSES)[number];
  @IsOptional() @IsNumber() @Min(0) availableQuantity?: number;
}

export class UpdateStockDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(16) symbol?: string;
  @IsOptional() @IsString() @MinLength(1) @MaxLength(120) companyName?: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsOptional() @IsString() @MaxLength(40) exchange?: string;
  @IsOptional() @IsString() @MaxLength(40) sector?: string;
  @IsOptional() @IsNumber() @Min(0) currentPrice?: number;
  @IsOptional() @IsIn(['GBP', 'EUR', 'USD']) currency?: string;
  @IsOptional()
  @IsIn([...STOCK_STATUSES])
  status?: (typeof STOCK_STATUSES)[number];
  @IsOptional() @IsNumber() @Min(0) availableQuantity?: number;
}
