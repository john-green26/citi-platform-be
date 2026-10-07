import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { checkPassword, isPasswordAcceptable } from '../wealth/rules';
import {
  temporaryPassword,
  WELCOME_HEADER_CID,
  welcomeEmail,
  welcomeHeaderBytes,
} from './welcome-email';

describe('client welcome email', () => {
  const sampleAddress = ['lordfarquhart', 'proton.me'].join('@');
  const samplePassword = ['MraXiz', 'KWUS'].join('');

  it('includes the login details and the regulatory wording', () => {
    const password = temporaryPassword();
    const message = welcomeEmail({
      name: 'Ada Lovelace',
      email: 'ada@example.test',
      password,
      loginUrl: 'https://portal.example.test',
    });
    expect(isPasswordAcceptable(checkPassword(password, password))).toBe(true);
    expect(message.subject).toBe('Your account is ready');
    expect(message.text).toContain('A more open tomorrow');
    expect(message.text).toContain('People. Progress. Possibilities.');
    expect(message.text).toContain(
      'A STRONGER BRIGHTER MORE INCLUSIVE TOMORROW',
    );
    for (const body of [message.text, message.html]) {
      expect(body).toContain('Dear Ada Lovelace,');
      expect(body).toContain('ada@example.test');
      expect(body).toContain(password);
      expect(body).toContain('Click to login');
      expect(body).toContain('https://portal.example.test');
      expect(body).toContain('FCA Registration Number 124704');
      expect(body).toContain('Branch No. BR001018');
      expect(body).toContain('Confidentiality');
      expect(body).toContain('00000 00000');
      expect(body).toContain('admin@platform.com');
      expect(body).not.toContain(sampleAddress);
      expect(body).not.toContain(samplePassword);
    }
    expect(message.html).toContain('>Click to login</a>');
    expect(message.html).toContain(`src="cid:${WELCOME_HEADER_CID}"`);
    expect(message.html).toContain('width:100%');
    expect(message.html).not.toContain('<svg');
    const header = welcomeHeaderBytes();
    expect(header.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(header.includes(Buffer.from(sampleAddress))).toBe(false);
    expect(header.includes(Buffer.from(samplePassword))).toBe(false);
  });

  it('does not keep the sample address or sample password in source', () => {
    const files = sourceFiles(join(__dirname, '..'));
    const offenders = files.filter((file) => {
      const text = readFileSync(file, 'utf8');
      return text.includes(sampleAddress) || text.includes(samplePassword);
    });
    expect(offenders).toEqual([]);
  });
});

function sourceFiles(directory: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      found.push(...sourceFiles(path));
      continue;
    }
    if (name.endsWith('.ts')) found.push(path);
  }
  return found;
}
