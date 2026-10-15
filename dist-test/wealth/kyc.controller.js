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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.KycController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const class_validator_1 = require("class-validator");
const multer_1 = require("multer");
const current_user_decorator_1 = require("../auth/current-user.decorator");
const roles_1 = require("../auth/roles");
const http_1 = require("./http");
const kyc_files_1 = require("./kyc-files");
const kyc_service_1 = require("./kyc.service");
const schemas_1 = require("./schemas");
class UploadKycDto {
    kind;
}
__decorate([
    (0, class_validator_1.IsIn)([...schemas_1.KYC_KINDS], {
        message: 'Choose the document type: PASSPORT, DRIVING_LICENCE, NATIONAL_ID, or PROOF_OF_ADDRESS.',
    }),
    __metadata("design:type", String)
], UploadKycDto.prototype, "kind", void 0);
class KycDecisionDto {
    decision;
    reason;
}
__decorate([
    (0, class_validator_1.IsIn)([...schemas_1.KYC_DECISIONS], { message: 'Choose APPROVED or REJECTED.' }),
    __metadata("design:type", String)
], KycDecisionDto.prototype, "decision", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], KycDecisionDto.prototype, "reason", void 0);
let KycController = class KycController {
    kyc;
    constructor(kyc) {
        this.kyc = kyc;
    }
    mine(user) {
        return this.kyc.overview(user.accountId);
    }
    upload(user, body, file, request) {
        return this.kyc.upload(user.accountId, body.kind, file, (0, http_1.clientIp)(request));
    }
    file(user, id) {
        return this.kyc.download(user, id);
    }
    forClient(id) {
        return this.kyc.overview(id, { clientOnly: true });
    }
    decide(user, id, body, request) {
        return this.kyc.decide(user.accountId, id, body.decision, body.reason, (0, http_1.clientIp)(request));
    }
};
exports.KycController = KycController;
__decorate([
    (0, roles_1.Roles)('CLIENT'),
    (0, common_1.Get)('kyc'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account]),
    __metadata("design:returntype", void 0)
], KycController.prototype, "mine", null);
__decorate([
    (0, roles_1.Roles)('CLIENT'),
    (0, common_1.Post)('kyc/documents'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', {
        storage: (0, multer_1.memoryStorage)(),
        limits: { fileSize: (0, kyc_files_1.kycMaxBytes)(process.env.KYC_MAX_FILE_MB), files: 1 },
    })),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.UploadedFile)()),
    __param(3, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account,
        UploadKycDto, Object, Object]),
    __metadata("design:returntype", void 0)
], KycController.prototype, "upload", null);
__decorate([
    (0, common_1.Get)('kyc/documents/:id/file'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, String]),
    __metadata("design:returntype", void 0)
], KycController.prototype, "file", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Get)('clients/:id/kyc'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], KycController.prototype, "forClient", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Post)('clients/:id/kyc/decision'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, String, KycDecisionDto, Object]),
    __metadata("design:returntype", void 0)
], KycController.prototype, "decide", null);
exports.KycController = KycController = __decorate([
    (0, common_1.Controller)(),
    __metadata("design:paramtypes", [kyc_service_1.KycService])
], KycController);
//# sourceMappingURL=kyc.controller.js.map