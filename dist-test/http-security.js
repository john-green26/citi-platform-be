"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.securityHeaders = securityHeaders;
exports.validationPipe = validationPipe;
exports.configureApp = configureApp;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const helmet_1 = __importDefault(require("helmet"));
const rate_limit_middleware_1 = require("./auth/rate-limit.middleware");
const rate_limit_service_1 = require("./auth/rate-limit.service");
const cors_1 = require("./cors");
const http_exception_filter_1 = require("./http-exception.filter");
function securityHeaders() {
    return (0, helmet_1.default)({
        crossOriginResourcePolicy: { policy: 'cross-origin' },
        crossOriginEmbedderPolicy: false,
        crossOriginOpenerPolicy: false,
        contentSecurityPolicy: {
            useDefaults: false,
            directives: {
                defaultSrc: ["'none'"],
                frameAncestors: ["'none'"],
            },
        },
    });
}
function validationPipe() {
    return new common_1.ValidationPipe({
        whitelist: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
        exceptionFactory: (errors) => {
            const message = errors
                .flatMap((error) => Object.values(error.constraints ?? {}))
                .join(' ');
            return new common_1.UnprocessableEntityException(message || 'Check the values and try again.');
        },
    });
}
function configureApp(app) {
    const config = app.get(config_1.ConfigService);
    app.use(securityHeaders());
    app.use((0, cookie_parser_1.default)());
    app.setGlobalPrefix('api');
    app.enableCors({
        origin: (0, cors_1.parseCorsOrigins)(config.get('CORS_ORIGIN')),
        credentials: true,
    });
    const rates = app.get(rate_limit_service_1.RateLimitService);
    app.use((request, response, next) => {
        new rate_limit_middleware_1.RateLimitMiddleware(rates)
            .use(request, response, next)
            .catch((error) => next(error));
    });
    app.useGlobalFilters(new http_exception_filter_1.SafeExceptionFilter());
    app.useGlobalPipes(validationPipe());
}
//# sourceMappingURL=http-security.js.map