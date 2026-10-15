import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  StreamableFile,
  UnauthorizedException,
} from '@nestjs/common';
import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import type { Request } from 'express';
import { AuthService } from '../auth/auth.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { INACTIVE_ACCOUNT_MESSAGE } from '../auth/messages';
import { Public } from '../auth/public.decorator';
import { Roles, roleOf } from '../auth/roles';
import {
  accessCookieRecognized,
  readSessionCookie,
} from '../auth/session-cookie';
import { clientIp } from './http';
import { Account } from './schemas';
import { AdminService } from './admin.service';
import { WealthService } from './wealth.service';

class ProfileDto {
  @IsOptional() @IsString() @MaxLength(20) title?: string;
  @IsOptional() @IsString() @MaxLength(80) firstName?: string;
  @IsOptional() @IsString() @MaxLength(80) lastName?: string;
  @IsOptional() @IsString() @MaxLength(254) email?: string;
  @IsOptional() @IsString() @MaxLength(40) homePhone?: string;
  @IsOptional() @IsString() @MaxLength(40) mobilePhone?: string;
  @IsOptional() @IsString() @MaxLength(8) countryCode?: string;
  @IsOptional() @IsString() @MaxLength(40) houseNumber?: string;
  @IsOptional() @IsString() @MaxLength(120) street?: string;
  @IsOptional() @IsString() @MaxLength(80) town?: string;
  @IsOptional() @IsString() @MaxLength(16) postcode?: string;
  @IsOptional() @IsString() @MaxLength(80) country?: string;
  @IsOptional() @IsString() @MaxLength(40) dateOfBirth?: string;
}

class BankingDto {
  @IsOptional() @IsString() @MaxLength(120) bankName?: string;
  @IsOptional() @IsString() @MaxLength(120) accountHolder?: string;
  @IsOptional() @IsString() @MaxLength(40) accountNumberMasked?: string;
  @IsOptional() @IsString() @MaxLength(40) sortCodeMasked?: string;
  @IsOptional() @IsString() @MaxLength(40) currency?: string;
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

export function pdfResponse(file: {
  filename: string;
  bytes: Buffer;
}): StreamableFile {
  return new StreamableFile(file.bytes, {
    type: 'application/pdf',
    disposition: `attachment; filename="${file.filename}"`,
    length: file.bytes.length,
  });
}

@Controller()
export class WealthController {
  constructor(
    private readonly wealth: WealthService,
    private readonly admin: AdminService,
    private readonly auth: AuthService,
  ) {}

  @Public()
  @Get('health')
  health() {
    return this.wealth.health();
  }

  @Public()
  @Get('bootstrap')
  async bootstrap(@Req() request: Request) {
    const recognized = accessCookieRecognized(request.cookies);
    const session = await this.auth.describeSession(
      readSessionCookie(request.cookies),
    );
    if (session.state === 'inactive') {
      throw new UnauthorizedException({
        statusCode: 401,
        message: INACTIVE_ACCOUNT_MESSAGE,
      });
    }
    if (session.state === 'none') {
      return { signedIn: false, recognized };
    }
    const body = await this.wealth.bootstrap(session.account.accountId);
    return {
      ...body,
      recognized,
      session: { ...body.session, recognized },
    };
  }

  @Get('account')
  account(@CurrentUser() user: Account) {
    return this.wealth.getAccount(user.accountId);
  }

  @Patch('account')
  updateAccount(
    @CurrentUser() user: Account,
    @Body() body: ProfileDto,
    @Req() request: Request,
  ) {
    return this.wealth.updateAccount(user.accountId, body, clientIp(request));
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
  transactions(
    @CurrentUser() user: Account,
    @Query('scope') scope?: string,
    @Query('clientId') clientId?: string,
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('type') type?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('skip') skip?: string,
  ) {
    if (roleOf(user) === 'ADMIN') {
      return this.admin.listTransactions({
        clientId,
        q,
        status,
        type,
        page,
        limit,
        skip,
      });
    }
    return this.wealth.listTransactions(user.accountId, scope, {
      limit,
      skip,
    });
  }

  @Get('transactions/:reference')
  transaction(
    @CurrentUser() user: Account,
    @Param('reference') reference: string,
    @Query('clientId') clientId?: string,
  ) {
    if (roleOf(user) === 'ADMIN')
      return this.admin.getTransaction(reference, user, clientId);
    return this.wealth.getTransaction(user.accountId, reference);
  }

  @Roles('ADMIN')
  @Post('funding/deposits')
  deposit(@CurrentUser() user: Account, @Body() body: AmountDto) {
    return this.wealth.createDeposit(user.accountId, body.amount);
  }

  @Roles('ADMIN')
  @Post('funding/withdrawals')
  withdrawal(@CurrentUser() user: Account, @Body() body: AmountDto) {
    return this.wealth.createWithdrawal(user.accountId, body.amount);
  }

  @Roles('ADMIN')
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

  @Get('documents/:slug/pdf')
  async documentPdf(@CurrentUser() user: Account, @Param('slug') slug: string) {
    return pdfResponse(await this.wealth.statement(user.accountId, slug));
  }

  @Get('statements/latest')
  async latestStatement(@CurrentUser() user: Account) {
    return pdfResponse(
      await this.wealth.statement(user.accountId, 'statement'),
    );
  }

  @Roles('CLIENT')
  @Get('funding/requests')
  requests(@CurrentUser() user: Account) {
    return this.wealth.listRequests(user.accountId);
  }

  @Roles('CLIENT')
  @Post('funding/requests')
  requestFunding() {
    return this.wealth.requestFunding();
  }

  @Roles('CLIENT')
  @Post('allocations/requests')
  requestAllocation() {
    return this.wealth.requestAllocation();
  }

  @Roles('CLIENT')
  @Post('funding/requests/:reference/cancel')
  cancelRequest() {
    return this.wealth.cancelRequest();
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
  password(
    @CurrentUser() user: Account,
    @Body() body: PasswordDto,
    @Req() request: Request,
  ) {
    return this.wealth.setPassword(
      user.accountId,
      body.password,
      body.confirm,
      readSessionCookie(request.cookies),
      clientIp(request),
    );
  }
}
