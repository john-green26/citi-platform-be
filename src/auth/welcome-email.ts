import { randomInt } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const WELCOME_SEND_FAILED =
  'The welcome email could not be sent. No account was opened and no password was issued.';

const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '23456789';

/** A login password that is only ever placed in the welcome email. */
export function temporaryPassword(): string {
  const chars = [
    UPPER[randomInt(UPPER.length)],
    LOWER[randomInt(LOWER.length)],
    DIGITS[randomInt(DIGITS.length)],
  ];
  const all = UPPER + LOWER + DIGITS;
  while (chars.length < 12) chars.push(all[randomInt(all.length)]);
  for (let index = chars.length - 1; index > 0; index -= 1) {
    const swap = randomInt(index + 1);
    const current = chars[index];
    chars[index] = chars[swap];
    chars[swap] = current;
  }
  return chars.join('');
}

const REGULATORY =
  'Citibank, N.A., London Branch is authorised by the Prudential Regulation Authority and subject to regulation by the Financial Conduct Authority and limited regulation by the Prudential Regulation Authority (FCA Registration Number 124704). Registered as a branch in the UK at Citigroup Centre, Canada Square, Canary Wharf, London E14 5LB (Branch No. BR001018). Services to clients in the European Economic Area (EEA) are conducted on a cross-border basis subject to applicable local regulations and market exemptions.';

export const WELCOME_HEADER_CID = 'welcome-header';

/** The photographic banner. It lives beside this module, or in src when tests compile elsewhere. */
export function welcomeHeaderBytes(): Buffer {
  const besideModule = join(__dirname, 'client-welcome-header.png');
  if (existsSync(besideModule)) return readFileSync(besideModule);
  return readFileSync(
    join(process.cwd(), 'src', 'auth', 'client-welcome-header.png'),
  );
}

const CONFIDENTIALITY =
  'This email contains confidential information and may be legally privileged. If you are not the intended recipient, please notify the sender and delete it immediately. Citi reserves the right to monitor and record electronic communications in accordance with applicable legal and regulatory requirements.';

export function welcomeEmail(input: {
  name: string;
  email: string;
  password: string;
  loginUrl: string;
  accessUrl: string;
}): { subject: string; text: string; html: string } {
  const name = input.name.trim();
  const subject = 'Your account is ready';
  const notice = accessNotice(input.email);
  const text = [
    'citi',
    'A more open tomorrow',
    'People. Progress. Possibilities.',
    'A STRONGER BRIGHTER MORE INCLUSIVE TOMORROW',
    '',
    `Dear ${name},`,
    '',
    'Congratulations, your account application has been approved, and your account is now ready to use. As a client, you can manage your assets anytime, through our secure online portal, which is available 24/7 for your convenience.',
    '',
    `Email address: ${input.email}`,
    `Temporary password: ${input.password}`,
    '',
    notice,
    `Access Your Account: ${input.accessUrl}`,
    '',
    `Click to login: ${input.loginUrl}`,
    '',
    'After logging in, you can change your temporary password by going to Account Details and then selecting Change Password.',
    '',
    'If you need any help, feel free to contact our Client Services Team at 020 8058 1309 or by email at admin@cpbonlinehub.com.',
    '',
    'Kind regards,',
    'Client Services Team',
    '',
    `Regulatory & Disclosures: ${REGULATORY}`,
    '',
    `Confidentiality & Security: ${CONFIDENTIALITY}`,
  ].join('\n');
  const html = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:0;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;color:#1a1a1a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f8;">
    <tr><td align="center" style="padding:24px 12px;">
      <table role="presentation" width="640" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%;background:#ffffff;">
        <tr><td style="padding:0;line-height:0;">
          <img src="cid:${WELCOME_HEADER_CID}" alt="A more open tomorrow. People. Progress. Possibilities." width="640" style="display:block;width:100%;max-width:640px;height:auto;border:0;" />
        </td></tr>
        <tr><td style="padding:28px 32px 8px;font-size:16px;line-height:1.5;">
          <p style="margin:0 0 16px;">Dear ${escapeHtml(name)},</p>
          <p style="margin:0 0 20px;">Congratulations, your account application has been approved, and your account is now ready to use. As a client, you can manage your assets anytime, through our secure online portal, which is available 24/7 for your convenience.</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 20px;">
            <tr>
              <td style="border:1px solid #d5dbe3;padding:10px 12px;width:42%;">Email address:</td>
              <td style="border:1px solid #d5dbe3;padding:10px 12px;">${escapeHtml(input.email)}</td>
            </tr>
            <tr>
              <td style="border:1px solid #d5dbe3;padding:10px 12px;">Temporary password:</td>
              <td style="border:1px solid #d5dbe3;padding:10px 12px;">${escapeHtml(input.password)}</td>
            </tr>
          </table>
          <p style="margin:0 0 16px;">${escapeHtml(notice)}</p>
          <p style="margin:0 0 20px;">
            <a href="${escapeHtml(input.accessUrl)}" style="display:inline-block;background:#0b63ce;color:#ffffff;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:4px;">Access Your Account</a>
          </p>
          <p style="margin:0 0 20px;">
            <a href="${escapeHtml(input.loginUrl)}" style="display:inline-block;background:#0b63ce;color:#ffffff;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:4px;">Click to login</a>
          </p>
          <p style="margin:0 0 16px;">After logging in, you can change your temporary password by going to <strong>Account Details</strong> and then selecting <strong>Change Password</strong>.</p>
          <p style="margin:0 0 16px;">If you need any help, feel free to contact our Client Services Team at 020 8058 1309 or by email at <a href="mailto:admin@cpbonlinehub.com">admin@cpbonlinehub.com</a>.</p>
          <p style="margin:0 0 4px;">Kind regards,</p>
          <p style="margin:0 0 8px;">Client Services Team</p>
        </td></tr>
        <tr><td style="padding:8px 32px 28px;">
          <p style="margin:0 0 14px;background:#eef1f4;padding:14px 16px;font-size:12px;line-height:1.45;color:#4a5562;"><strong>Regulatory &amp; Disclosures:</strong> ${escapeHtml(REGULATORY)}</p>
          <p style="margin:0;background:#eef1f4;padding:14px 16px;font-size:12px;line-height:1.45;color:#4a5562;"><strong>Confidentiality &amp; Security:</strong> ${escapeHtml(CONFIDENTIALITY)}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  return { subject, text, html };
}

/** A later access link. It does not repeat the temporary password. */
export function invitationEmail(input: { email: string; accessUrl: string }): {
  subject: string;
  text: string;
  html: string;
} {
  const notice = accessNotice(input.email);
  const subject = 'Access your account';
  const text = [notice, '', `Access Your Account: ${input.accessUrl}`, ''].join(
    '\n',
  );
  const html = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:0;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;color:#1a1a1a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f8;">
    <tr><td align="center" style="padding:24px 12px;">
      <table role="presentation" width="640" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%;background:#ffffff;">
        <tr><td style="padding:28px 32px;font-size:16px;line-height:1.5;">
          <p style="margin:0 0 16px;">${escapeHtml(notice)}</p>
          <p style="margin:0 0 20px;">
            <a href="${escapeHtml(input.accessUrl)}" style="display:inline-block;background:#0b63ce;color:#ffffff;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:4px;">Access Your Account</a>
          </p>
          <p style="margin:0;">${escapeHtml(input.accessUrl)}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  return { subject, text, html };
}

function accessNotice(email: string): string {
  return `This link is for ${email}. Do not share this link.`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
