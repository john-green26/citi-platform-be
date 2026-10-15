"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@nestjs/core");
const app_module_1 = require("../app.module");
const auth_service_1 = require("./auth.service");
function redact(error) {
    const message = error instanceof Error ? error.message : 'seed failed';
    return message.replace(/mongodb(\+srv)?:\/\/\S+/gi, 'mongodb://[redacted]');
}
async function main() {
    const app = await core_1.NestFactory.createApplicationContext(app_module_1.AppModule, {
        logger: ['error', 'warn'],
    });
    try {
        const result = await app.get(auth_service_1.AuthService).seedAdmin();
        process.stdout.write(`seed:admin ${result.status} ${result.email}\n`);
    }
    finally {
        await app.close();
    }
}
void main().catch((error) => {
    process.stderr.write(`${redact(error)}\n`);
    process.exitCode = 1;
});
//# sourceMappingURL=seed-admin.js.map