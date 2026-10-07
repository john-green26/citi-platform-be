import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import type { Request } from 'express';
import { memoryStorage } from 'multer';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles';
import { clientIp } from './http';
import { kycMaxBytes } from './kyc-files';
import { KycService, type UploadedFile as StoredUpload } from './kyc.service';
import {
  Account,
  KYC_DECISIONS,
  KYC_KINDS,
  type KycDecision,
  type KycKind,
} from './schemas';

class UploadKycDto {
  @IsIn([...KYC_KINDS], {
    message:
      'Choose the document type: PASSPORT, DRIVING_LICENCE, NATIONAL_ID, or PROOF_OF_ADDRESS.',
  })
  kind!: KycKind;
}

class KycDecisionDto {
  @IsIn([...KYC_DECISIONS], { message: 'Choose APPROVED or REJECTED.' })
  decision!: KycDecision;

  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}

@Controller()
export class KycController {
  constructor(private readonly kyc: KycService) {}

  @Roles('CLIENT')
  @Get('kyc')
  mine(@CurrentUser() user: Account) {
    return this.kyc.overview(user.accountId);
  }

  @Roles('CLIENT')
  @Post('kyc/documents')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      // The service checks the configured limit again; this stops oversized bodies early.
      limits: { fileSize: kycMaxBytes(process.env.KYC_MAX_FILE_MB), files: 1 },
    }),
  )
  upload(
    @CurrentUser() user: Account,
    @Body() body: UploadKycDto,
    @UploadedFile() file: StoredUpload | undefined,
    @Req() request: Request,
  ) {
    return this.kyc.upload(user.accountId, body.kind, file, clientIp(request));
  }

  @Get('kyc/documents/:id/file')
  file(@CurrentUser() user: Account, @Param('id') id: string) {
    return this.kyc.download(user, id);
  }

  @Roles('ADMIN')
  @Get('clients/:id/kyc')
  forClient(@Param('id') id: string) {
    return this.kyc.overview(id, { clientOnly: true });
  }

  @Roles('ADMIN')
  @Post('clients/:id/kyc/decision')
  decide(
    @CurrentUser() user: Account,
    @Param('id') id: string,
    @Body() body: KycDecisionDto,
    @Req() request: Request,
  ) {
    return this.kyc.decide(
      user.accountId,
      id,
      body.decision,
      body.reason,
      clientIp(request),
    );
  }
}
