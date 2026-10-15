"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MailService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const nodemailer_1 = require("nodemailer");
const mail_settings_1 = require("./mail-settings");
let MailService = class MailService {
    config;
    transporter = null;
    transporterKey = '';
    constructor(config) {
        this.config = config;
    }
    settings() {
        return (0, mail_settings_1.readMailSettings)((key) => this.config.get(key));
    }
    isConfigured() {
        return this.settings() !== null;
    }
    async send(message) {
        const settings = this.settings();
        if (!settings)
            throw new Error('Mail is not configured.');
        const transporter = this.transporterFor(settings);
        const info = (await transporter.sendMail({
            from: settings.from,
            to: message.to,
            subject: message.subject,
            text: message.text,
            html: message.html,
            attachments: message.attachments,
        }));
        return { messageId: info.messageId ?? '' };
    }
    transporterFor(settings) {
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
        this.transporter = (0, nodemailer_1.createTransport)({
            host: settings.host,
            port: settings.port,
            secure: settings.secure,
            auth: settings.user && settings.password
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
};
exports.MailService = MailService;
exports.MailService = MailService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], MailService);
//# sourceMappingURL=mail.service.js.map