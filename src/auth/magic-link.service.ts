import {
  BadGatewayException,
  GoneException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Account, AuditLog, MagicLink } from '../wealth/schemas';
import { MailService } from './mail.service';
import {
  hashMagicToken,
  magicLinkUrl,
  MAGIC_LINK_UNUSABLE,
  newMagicToken,
  normalizeMagicToken,
  redactSecrets,
} from './magic-link';
import {
  invitationEmail,
  WELCOME_HEADER_CID,
  welcomeEmail,
  welcomeHeaderBytes,
} from './welcome-email';

const INVITATION_SEND_FAILED =
  'The invitation email could not be sent. No new link was issued.';

type IssuedLink = {
  token: string;
  tokenHash: string;
  url: string;
};

@Injectable()
export class MagicLinkService implements OnModuleInit {
  constructor(
    private readonly config: ConfigService,
    private readonly mail: MailService,
    @InjectModel(Account.name) private readonly accounts: Model<Account>,
    @InjectModel(MagicLink.name) private readonly links: Model<MagicLink>,
    @InjectModel(AuditLog.name) private readonly audits: Model<AuditLog>,
  ) {}

  /** Drops a leftover expiry index so stored links are not deleted later. */
  async onModuleInit(): Promise<void> {
    await this.links.syncIndexes();
  }

  /**
   * Welcome mail for a new client. The typed password stays in the message.
   * A failed send removes the unused link and the caller rolls the account back.
   */
  async sendWelcome(input: {
    accountId: string;
    name: string;
    email: string;
    password: string;
    loginUrl: string;
    ip: string;
  }): Promise<void> {
    await this.publish({
      accountId: input.accountId,
      email: input.email,
      ip: input.ip,
      logLabel: 'Welcome email failed',
      secrets: [input.password],
      attachments: [
        {
          filename: 'client-welcome-header.png',
          content: welcomeHeaderBytes(),
          cid: WELCOME_HEADER_CID,
          contentType: 'image/png',
        },
      ],
      message: (issued) =>
        welcomeEmail({
          name: input.name,
          email: input.email,
          password: input.password,
          loginUrl: input.loginUrl,
          accessUrl: issued.url,
        }),
    });
  }

  /**
   * Tells the caller whether that email has an account. A match emails a
   * new link and leaves older links usable. The raw token is not logged.
   */
  async request(
    email: string,
    ip: string,
  ): Promise<{ ok: true; found: boolean }> {
    const normalised = email.trim().toLowerCase();
    const account = await this.accounts.findOne({ email: normalised }).lean();
    if (!account) return { ok: true, found: false };
    if (!this.mail.isConfigured()) return { ok: true, found: true };
    try {
      await this.deliverInvitation(account.accountId, account.email, ip);
      await this.audits.create({
        actorId: account.accountId,
        action: 'MAGIC_LINK_SENT',
        entityType: 'CLIENT',
        entityId: account.accountId,
        previousValue: null,
        newValue: { email: account.email },
        ipAddress: ip,
        timestamp: new Date(),
        description: 'Sent an account access link.',
      });
    } catch {
      console.error('Magic link request could not be completed.');
    }
    return { ok: true, found: true };
  }

  /** An administrator emails a fresh access link. The token is never returned. */
  async resend(
    actorId: string,
    accountId: string,
    ip: string,
  ): Promise<{ emailSent: boolean }> {
    const account = await this.accounts
      .findOne({ accountId, role: { $ne: 'ADMIN' } })
      .lean();
    if (!account) throw new NotFoundException('Client not found');
    if (!this.mail.isConfigured()) return { emailSent: false };
    try {
      await this.deliverInvitation(account.accountId, account.email, ip);
    } catch {
      throw new BadGatewayException(INVITATION_SEND_FAILED);
    }
    await this.audits.create({
      actorId,
      action: 'INVITATION_SENT',
      entityType: 'CLIENT',
      entityId: account.accountId,
      previousValue: null,
      newValue: { email: account.email },
      ipAddress: ip,
      timestamp: new Date(),
      description: 'Resent an account access link.',
    });
    return { emailSent: true };
  }

  /**
   * Confirms the link still exists. It is not spent and does not sign anyone in.
   * An unknown token is the only refusal.
   */
  async consume(token: string, ip: string): Promise<{ ok: true }> {
    const normalised = normalizeMagicToken(token);
    if (!normalised) throw new GoneException(MAGIC_LINK_UNUSABLE);
    const link = await this.links
      .findOne({ tokenHash: hashMagicToken(normalised) })
      .lean();
    if (!link) throw new GoneException(MAGIC_LINK_UNUSABLE);
    await this.audits.create({
      actorId: link.accountId,
      action: 'MAGIC_LINK_USED',
      entityType: 'CLIENT',
      entityId: link.accountId,
      previousValue: null,
      newValue: { accountId: link.accountId },
      ipAddress: ip,
      timestamp: new Date(),
      description: 'Allowed this browser to open the password page.',
    });
    return { ok: true };
  }

  async removeForAccount(accountId: string): Promise<void> {
    await this.links.deleteMany({ accountId });
  }

  private async deliverInvitation(
    accountId: string,
    email: string,
    ip: string,
  ): Promise<void> {
    await this.publish({
      accountId,
      email,
      ip,
      logLabel: 'Magic link email failed',
      secrets: [],
      message: (issued) =>
        invitationEmail({
          email,
          accessUrl: issued.url,
        }),
    });
  }

  private async publish(input: {
    accountId: string;
    email: string;
    ip: string;
    logLabel: string;
    secrets: string[];
    attachments?: {
      filename: string;
      content: Buffer;
      cid: string;
      contentType: string;
    }[];
    message: (issued: IssuedLink) => {
      subject: string;
      text: string;
      html: string;
    };
  }): Promise<void> {
    const issued = await this.issue(input.accountId, input.ip);
    const message = input.message(issued);
    try {
      await this.mail.send({
        to: input.email,
        ...message,
        attachments: input.attachments,
      });
    } catch (error) {
      await this.links.deleteOne({ tokenHash: issued.tokenHash });
      const detail = error instanceof Error ? error.message : 'send error';
      console.error(
        `${input.logLabel}: ${redactSecrets(detail, [issued.token, issued.url, ...input.secrets])}`,
      );
      throw new Error(`${input.logLabel}.`);
    }
  }

  private async issue(accountId: string, ip: string): Promise<IssuedLink> {
    const token = newMagicToken();
    const tokenHash = hashMagicToken(token);
    await this.links.create({
      tokenHash,
      accountId,
      kind: 'invitation',
      requestIp: ip,
    });
    return {
      token,
      tokenHash,
      url: magicLinkUrl(
        token,
        this.config.get<string>('APP_URL'),
        this.config.get<string>('CORS_ORIGIN'),
      ),
    };
  }
}
