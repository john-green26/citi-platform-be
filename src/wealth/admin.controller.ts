import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { CurrentUser } from '../auth/current-user.decorator';
import { MagicLinkService } from '../auth/magic-link.service';
import { MfaService } from '../auth/mfa.service';
import { Roles } from '../auth/roles';
import { clientIp } from './http';
import { Account } from './schemas';
import { pdfResponse } from './wealth.controller';
import { WealthService } from './wealth.service';
import {
  CreateBondDto,
  CreateClientDto,
  CreateInvestmentDto,
  CreateStockDto,
  CreateTransactionDto,
  ListQueryDto,
  SetAdminPasswordDto,
  UpdateBondDto,
  UpdateClientDto,
  UpdateInvestmentDto,
  UpdateStockDto,
  UpdateTransactionDto,
} from './admin.dto';
import { AdminService } from './admin.service';

@Controller()
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly wealth: WealthService,
    private readonly mfa: MfaService,
    private readonly magicLinks: MagicLinkService,
  ) {}

  @Roles('ADMIN')
  @Get('admin/summary')
  summary() {
    return this.admin.summary();
  }

  @Roles('ADMIN')
  @Get('admin/reports')
  reports() {
    return this.admin.reports();
  }

  @Roles('ADMIN')
  @Get('admin/settings')
  settings(@CurrentUser() user: Account) {
    return this.admin.settings(user.accountId);
  }

  @Roles('ADMIN')
  @Get('clients')
  clients(@Query() query: ListQueryDto) {
    return this.admin.listClients(query);
  }

  @Roles('ADMIN')
  @Post('clients')
  createClient(
    @CurrentUser() user: Account,
    @Body() body: CreateClientDto,
    @Req() request: Request,
  ) {
    return this.admin.createClient(user.accountId, body, clientIp(request));
  }

  @Roles('ADMIN')
  @Get('clients/:id')
  client(@Param('id') id: string) {
    return this.admin.getClient(id);
  }

  @Roles('ADMIN')
  @Patch('clients/:id')
  setClientStatus(
    @CurrentUser() user: Account,
    @Param('id') id: string,
    @Body() body: UpdateClientDto,
    @Req() request: Request,
  ) {
    return this.admin.setClientStatus(
      user.accountId,
      id,
      body.status,
      clientIp(request),
    );
  }

  @Roles('ADMIN')
  @Get('clients/:id/transactions')
  clientTransactions(@Param('id') id: string, @Query() query: ListQueryDto) {
    return this.admin.listTransactions({ ...query, clientId: id });
  }

  @Roles('ADMIN')
  @Get('clients/:id/investments')
  clientInvestments(@Param('id') id: string, @Query() query: ListQueryDto) {
    return this.admin.listInvestments({ ...query, clientId: id }, {
      accountId: id,
      role: 'ADMIN',
    } as Account);
  }

  @Roles('ADMIN')
  @Get('clients/:id/bonds')
  clientBonds(@Param('id') id: string) {
    return this.admin.listBonds({ accountId: id, role: 'ADMIN' } as Account, {
      clientId: id,
    });
  }

  @Roles('ADMIN')
  @Get('clients/:id/stocks')
  clientStocks(@Param('id') id: string) {
    return this.admin.listStocks({ accountId: id, role: 'ADMIN' } as Account, {
      clientId: id,
    });
  }

  @Roles('ADMIN')
  @Get('clients/:id/documents')
  async clientDocuments(@Param('id') id: string) {
    await this.admin.getClientAccount(id);
    return this.wealth.listDocuments(id);
  }

  @Roles('ADMIN')
  @Get('clients/:id/documents/:slug/pdf')
  async clientDocumentPdf(
    @Param('id') id: string,
    @Param('slug') slug: string,
  ) {
    await this.admin.getClientAccount(id);
    return pdfResponse(await this.wealth.statement(id, slug));
  }

  @Roles('ADMIN')
  @Get('clients/:id/requests')
  async clientRequests(@Param('id') id: string) {
    await this.admin.getClientAccount(id);
    return this.wealth.listRequests(id);
  }

  @Roles('ADMIN')
  @Post('clients/:id/invitation')
  @HttpCode(HttpStatus.OK)
  resendInvitation(
    @CurrentUser() user: Account,
    @Param('id') id: string,
    @Req() request: Request,
  ) {
    return this.magicLinks.resend(user.accountId, id, clientIp(request));
  }

  @Roles('ADMIN')
  @Post('clients/:id/mfa/reset')
  resetClientMfa(
    @CurrentUser() user: Account,
    @Param('id') id: string,
    @Req() request: Request,
  ) {
    return this.mfa.resetForClient(user.accountId, id, clientIp(request));
  }

  @Roles('ADMIN')
  @Post('transactions')
  createTransaction(
    @CurrentUser() user: Account,
    @Body() body: CreateTransactionDto,
    @Req() request: Request,
  ) {
    return this.admin.createTransaction(
      user.accountId,
      body,
      clientIp(request),
    );
  }

  @Roles('ADMIN')
  @Patch('transactions/:id')
  updateTransaction(
    @CurrentUser() user: Account,
    @Param('id') id: string,
    @Body() body: UpdateTransactionDto,
    @Query('clientId') clientId: string | undefined,
    @Req() request: Request,
  ) {
    return this.admin.updateTransaction(
      user.accountId,
      id,
      {
        ...body,
        clientId:
          body.clientId ??
          (typeof clientId === 'string' ? clientId : undefined),
      },
      clientIp(request),
    );
  }

  @Get('investments')
  investments(@CurrentUser() user: Account, @Query() query: ListQueryDto) {
    return this.admin.listInvestments(query, user);
  }

  @Get('investments/:id')
  investment(@CurrentUser() user: Account, @Param('id') id: string) {
    return this.admin.getInvestment(user, id);
  }

  @Roles('ADMIN')
  @Get('admins')
  administrators() {
    return this.admin.listAdministrators();
  }

  @Roles('ADMIN')
  @Post('admins/:id/password')
  setAdministratorPassword(
    @CurrentUser() user: Account,
    @Param('id') id: string,
    @Body() body: SetAdminPasswordDto,
    @Req() request: Request,
  ) {
    return this.admin.setAdministratorPassword(
      user.accountId,
      id,
      body.password,
      body.currentPassword,
      clientIp(request),
    );
  }

  @Roles('ADMIN')
  @Post('investments')
  createInvestment(
    @CurrentUser() user: Account,
    @Body() body: CreateInvestmentDto,
    @Req() request: Request,
  ) {
    return this.admin.createInvestment(user.accountId, body, clientIp(request));
  }

  @Roles('ADMIN')
  @Patch('investments/:id')
  updateInvestment(
    @CurrentUser() user: Account,
    @Param('id') id: string,
    @Body() body: UpdateInvestmentDto,
    @Req() request: Request,
  ) {
    return this.admin.updateInvestment(
      user.accountId,
      id,
      body,
      clientIp(request),
    );
  }

  @Get('bonds')
  bonds(@CurrentUser() user: Account, @Query() query: ListQueryDto) {
    return this.admin.listBonds(user, query);
  }

  @Get('bonds/:id')
  bond(@CurrentUser() user: Account, @Param('id') id: string) {
    return this.admin.getBond(user, id);
  }

  @Roles('ADMIN')
  @Post('bonds')
  createBond(
    @CurrentUser() user: Account,
    @Body() body: CreateBondDto,
    @Req() request: Request,
  ) {
    return this.admin.createBond(user.accountId, body, clientIp(request));
  }

  @Roles('ADMIN')
  @Patch('bonds/:id')
  updateBond(
    @CurrentUser() user: Account,
    @Param('id') id: string,
    @Body() body: UpdateBondDto,
    @Req() request: Request,
  ) {
    return this.admin.updateBond(user.accountId, id, body, clientIp(request));
  }

  @Roles('ADMIN')
  @Get('bonds/:id/investors')
  bondInvestors(@Param('id') id: string) {
    return this.admin.bondInvestors(id);
  }

  @Get('stocks')
  stocks(@CurrentUser() user: Account, @Query() query: ListQueryDto) {
    return this.admin.listStocks(user, query);
  }

  @Get('stocks/:id')
  stock(@CurrentUser() user: Account, @Param('id') id: string) {
    return this.admin.getStock(user, id);
  }

  @Roles('ADMIN')
  @Post('stocks')
  createStock(
    @CurrentUser() user: Account,
    @Body() body: CreateStockDto,
    @Req() request: Request,
  ) {
    return this.admin.createStock(user.accountId, body, clientIp(request));
  }

  @Roles('ADMIN')
  @Patch('stocks/:id')
  updateStock(
    @CurrentUser() user: Account,
    @Param('id') id: string,
    @Body() body: UpdateStockDto,
    @Req() request: Request,
  ) {
    return this.admin.updateStock(user.accountId, id, body, clientIp(request));
  }

  @Roles('ADMIN')
  @Get('audit-logs')
  audits(@Query() query: ListQueryDto) {
    return this.admin.listAudits(query);
  }
}
