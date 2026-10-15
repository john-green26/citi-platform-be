"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SafeExceptionFilter = void 0;
const common_1 = require("@nestjs/common");
let SafeExceptionFilter = class SafeExceptionFilter {
    catch(exception, host) {
        const response = host.switchToHttp().getResponse();
        if (exception instanceof common_1.HttpException) {
            const status = exception.getStatus();
            const body = exception.getResponse();
            response
                .status(status)
                .json(typeof body === 'string'
                ? { statusCode: status, message: body }
                : body);
            return;
        }
        console.error(logLine(exception));
        const code = mongoCode(exception);
        if (code === 11000) {
            response.status(common_1.HttpStatus.CONFLICT).json({
                statusCode: common_1.HttpStatus.CONFLICT,
                message: 'That record already exists.',
            });
            return;
        }
        if (code === 112 || hasLabel(exception, 'TransientTransactionError')) {
            response.status(common_1.HttpStatus.CONFLICT).json({
                statusCode: common_1.HttpStatus.CONFLICT,
                message: 'This record was updated at the same time. Try again.',
            });
            return;
        }
        response.status(common_1.HttpStatus.INTERNAL_SERVER_ERROR).json({
            statusCode: common_1.HttpStatus.INTERNAL_SERVER_ERROR,
            message: 'Something went wrong.',
        });
    }
};
exports.SafeExceptionFilter = SafeExceptionFilter;
exports.SafeExceptionFilter = SafeExceptionFilter = __decorate([
    (0, common_1.Catch)()
], SafeExceptionFilter);
function mongoCode(exception) {
    if (typeof exception !== 'object' ||
        exception === null ||
        !('code' in exception))
        return undefined;
    const code = exception.code;
    return typeof code === 'number' ? code : undefined;
}
function hasLabel(exception, label) {
    if (typeof exception !== 'object' ||
        exception === null ||
        !('errorLabels' in exception)) {
        return false;
    }
    const labels = exception.errorLabels;
    return Array.isArray(labels) && labels.includes(label);
}
function logLine(exception) {
    const raw = exception instanceof Error ? exception.message : 'Error';
    return raw
        .replace(/mongodb(\+srv)?:\/\/\S+/gi, 'mongodb://[redacted]')
        .replace(/dup key:\s*\{[^}]*\}/gi, 'dup key: [redacted]')
        .slice(0, 500);
}
//# sourceMappingURL=http-exception.filter.js.map