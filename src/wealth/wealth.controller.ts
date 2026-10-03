import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { IsNumber, IsOptional, IsString, Min } from 'class-validator';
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

class PasswordDto {
  @IsString() password!: string;
  @IsString() confirm!: string;
}

@Controller()
export class WealthController {
  constructor(private readonly wealth: WealthService) {}

  @Get('health')
  health() {
    return this.wealth.health();
  }

  @Get('bootstrap')
  bootstrap(@Query('scenario') scenario?: string) {
    return this.wealth.bootstrap(scenario);
  }

  @Get('session')
  session() {
    return this.wealth.session();
  }

  @Post('session/logout')
  logout() {
    return this.wealth.logout();
  }

  @Post('session/resume')
  resume() {
    return this.wealth.resume();
  }

  @Get('account')
  account() {
    return this.wealth.getAccount();
  }

  @Patch('account')
  updateAccount(@Body() body: ProfileDto) {
    return this.wealth.updateAccount(body);
  }

  @Get('banking')
  banking() {
    return this.wealth.getBanking();
  }

  @Patch('banking')
  updateBanking(@Body() body: BankingDto) {
    return this.wealth.updateBanking(body);
  }

  @Get('portfolio')
  portfolio(@Query('scenario') scenario?: string) {
    return this.wealth.portfolio(scenario ?? 'funded');
  }

  @Get('transactions')
  transactions(@Query('scope') scope?: string) {
    return this.wealth.listTransactions(scope);
  }

  @Get('transactions/:reference')
  transaction(@Param('reference') reference: string) {
    return this.wealth.getTransaction(reference);
  }

  @Post('funding/deposits')
  deposit(@Body() body: AmountDto) {
    return this.wealth.createDeposit(body.amount);
  }

  @Post('funding/withdrawals')
  withdrawal(@Body() body: AmountDto) {
    return this.wealth.createWithdrawal(body.amount);
  }

  @Get('documents')
  documents() {
    return this.wealth.listDocuments();
  }

  @Get('documents/:slug')
  document(@Param('slug') slug: string) {
    return this.wealth.getDocument(slug);
  }

  @Get('notifications')
  notifications() {
    return this.wealth.listNotifications();
  }

  @Post('notifications/read')
  readNotifications() {
    return this.wealth.markNotificationsRead();
  }

  @Post('security/password')
  password(@Body() body: PasswordDto) {
    return this.wealth.setPassword(body.password, body.confirm);
  }
}
