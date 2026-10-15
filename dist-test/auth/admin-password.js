"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_ADMIN_PASSWORD = void 0;
exports.assertDeployableAdminPassword = assertDeployableAdminPassword;
exports.DEFAULT_ADMIN_PASSWORD = 'Admin@321';
function assertDeployableAdminPassword(password, nodeEnv = process.env.NODE_ENV) {
    if (nodeEnv === 'production' && password === exports.DEFAULT_ADMIN_PASSWORD) {
        throw new Error('Set ADMIN_PASSWORD before starting the API in production.');
    }
}
//# sourceMappingURL=admin-password.js.map