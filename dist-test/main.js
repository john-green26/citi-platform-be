"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@nestjs/core");
const config_1 = require("@nestjs/config");
const app_module_1 = require("./app.module");
const http_security_1 = require("./http-security");
async function bootstrap() {
    const app = await core_1.NestFactory.create(app_module_1.AppModule);
    (0, http_security_1.configureApp)(app);
    const config = app.get(config_1.ConfigService);
    const port = Number(config.get('PORT') ?? 4318);
    await app.listen(port, '0.0.0.0');
}
bootstrap().catch((error) => {
    const message = error instanceof Error ? error.message : 'The API failed to start.';
    console.error(message);
    process.exit(1);
});
//# sourceMappingURL=main.js.map