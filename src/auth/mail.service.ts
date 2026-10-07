import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';
import { readMailSettings, type MailSettings } from './mail-settings';

@Injectable()
export class MailService {
  private transporter: Transporter | null = null;
  private transporterKey = '';

  constructor(private readonly config: ConfigService) {}

  settings(): MailSettings | null {
    return readMailSettings((key) => this.config.get<string>(key));
  }

  isConfigured(): boolean {
    return this.settings() !== null;
  }

  /** Sends one message. Throws when mail is not configured or the server refuses it. */
  async send(message: {
    to: string;
    subject: string;
    text: string;
    html?: string;
    attachments?: {
      filename: string;
      content: Buffer;
      cid: string;
      contentType: string;
    }[];
  }): Promise<{ messageId: string }> {
    const settings = this.settings();
    if (!settings) throw new Error('Mail is not configured.');
    const transporter = this.transporterFor(settings);
    const info = (await transporter.sendMail({
      from: settings.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
      attachments: message.attachments,
    })) as { messageId?: string };
    return { messageId: info.messageId ?? '' };
  }

  private transporterFor(settings: MailSettings): Transporter {
    const key = JSON.stringify([
      settings.host,
      settings.port,
      settings.secure,
      settings.user ?? '',
      settings.rejectUnauthorized,
    ]);
    if (this.transporter && this.transporterKey === key) {
      return this.transporter;
    }
    this.transporter = createTransport({
      host: settings.host,
      port: settings.port,
      secure: settings.secure,
      auth:
        settings.user && settings.password
          ? { user: settings.user, pass: settings.password }
          : undefined,
      tls: { rejectUnauthorized: settings.rejectUnauthorized },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
    this.transporterKey = key;
    return this.transporter;
  }
}
