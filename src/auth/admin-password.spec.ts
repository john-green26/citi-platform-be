import { assertDeployableAdminPassword } from './admin-password';

describe('production administrator password', () => {
  it('refuses the built-in password only in production', () => {
    expect(() =>
      assertDeployableAdminPassword('Admin@321', 'production'),
    ).toThrow(/ADMIN_PASSWORD/);
    expect(() =>
      assertDeployableAdminPassword('Harbour-42', 'production'),
    ).not.toThrow();
    expect(() =>
      assertDeployableAdminPassword('Admin@321', 'test'),
    ).not.toThrow();
  });
});
