"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Roles = exports.ROLES_KEY = void 0;
exports.roleOf = roleOf;
const common_1 = require("@nestjs/common");
exports.ROLES_KEY = 'roles';
const Roles = (...roles) => (0, common_1.SetMetadata)(exports.ROLES_KEY, roles);
exports.Roles = Roles;
function roleOf(account) {
    return account?.role === 'ADMIN' ? 'ADMIN' : 'CLIENT';
}
//# sourceMappingURL=roles.js.map