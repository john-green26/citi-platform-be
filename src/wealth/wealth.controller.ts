import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { IsIn, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { CurrentUser } from '../auth/current-user.decorator';
import { Public } from '../auth/public.decorator';
import { Account } from './schemas';
import { WealthService } from './wealth.service';

class ProfileDto {
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() firstName?: string;
  @IsOptional() @IsString() lastName?: string;
  @IsOptional() @IsString() email?: string;
  @IsOptional() @IsString() homePhone?: string;
  @IsOptional() @IsString() mobilePhone?: string;
  @IsOptional() @IsString() countryCode?: string;
  @IsOptional() @IsString() houseNumber?: string;
  @IsOptional() @IsString() street?: string;
  @IsOptional() @IsString() town?: string;
  @IsOptional() @IsString() postcode?: string;
  @IsOptional() @IsString() country?: string;
}

class BankingDto {
  @IsOptional() @IsString() bankName?: string;
  @IsOptional() @IsString() accountHolder?: string;
  @IsOptional() @IsString() accountNumberMasked?: string;
  @IsOptional() @IsString() sortCodeMasked?: string;
  @IsOptional() @IsString() currency?: string;
}

class AmountDto {
  @IsNumber()
  @Min(0.01)
  amount!: number;
}

class TransferDto {
  @IsNumber()
  @Min(0.01)
  amount!: number;

  @IsIn(['in', 'out'])
  direction!: 'in' | 'out';
}

class PasswordDto {
  @IsString() password!: string;
  @IsString() confirm!: string;
}

@Controller()
export class WealthController {
  constructor(private readonly wealth: WealthService) {}

  @Public()
  @Get('health')
  health() {
    return this.wealth.health();
  }

  @Get('bootstrap')
  bootstrap(@CurrentUser() user: Account) {
    return this.wealth.bootstrap(user.accountId);
  }

  @Get('account')
  account(@CurrentUser() user: Account) {
    return this.wealth.getAccount(user.accountId);
  }

  @Patch('account')
  updateAccount(@CurrentUser() user: Account, @Body() body: ProfileDto) {
    return this.wealth.updateAccount(user.accountId, body);
  }

  @Get('banking')
  banking(@CurrentUser() user: Account) {
    return this.wealth.getBanking(user.accountId);
  }

  @Patch('banking')
  updateBanking(@CurrentUser() user: Account, @Body() body: BankingDto) {
    return this.wealth.updateBanking(user.accountId, body);
  }

  @Get('portfolio')
  portfolio(@CurrentUser() user: Account) {
    return this.wealth.portfolio(user.accountId);
  }

  @Get('transactions')
  transactions(@CurrentUser() user: Account, @Query('scope') scope?: string) {
    return this.wealth.listTransactions(user.accountId, scope);
  }

  @Get('transactions/:reference')
  transaction(
    @CurrentUser() user: Account,
    @Param('reference') reference: string,
  ) {
    return this.wealth.getTransaction(user.accountId, reference);
  }

  @Post('funding/deposits')
  deposit(@CurrentUser() user: Account, @Body() body: AmountDto) {
    return this.wealth.createDeposit(user.accountId, body.amount);
  }

  @Post('funding/withdrawals')
  withdrawal(@CurrentUser() user: Account, @Body() body: AmountDto) {
    return this.wealth.createWithdrawal(user.accountId, body.amount);
  }

  @Post('investments/:key/transfers')
  transfer(
    @CurrentUser() user: Account,
    @Param('key') key: string,
    @Body() body: TransferDto,
  ) {
    return this.wealth.transfer(
      user.accountId,
      key,
      body.amount,
      body.direction,
    );
  }

  @Get('documents')
  documents(@CurrentUser() user: Account) {
    return this.wealth.listDocuments(user.accountId);
  }

  @Get('documents/:slug')
  document(@CurrentUser() user: Account, @Param('slug') slug: string) {
    return this.wealth.getDocument(user.accountId, slug);
  }

  @Get('notifications')
  notifications(@CurrentUser() user: Account) {
    return this.wealth.listNotifications(user.accountId);
  }

  @Post('notifications/read')
  readNotifications(@CurrentUser() user: Account) {
    return this.wealth.markNotificationsRead(user.accountId);
  }

  @Post('security/password')
  password(@CurrentUser() user: Account, @Body() body: PasswordDto) {
    return this.wealth.setPassword(user.accountId, body.password, body.confirm);
  }
}
