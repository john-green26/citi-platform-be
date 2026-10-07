# Citi Prime Brokerage API

NestJS service for the personal wealth accounts. An administrator creates each client account. Passwords are stored as bcrypt hashes. Portfolio, cash, and transactions belong to that client and are stored in MongoDB. Clients can read their own records. They cannot create or edit financial records.

The web client is a separate repository: [new-platform-fe](https://github.com/rashidpkn/new-platform-fe). It expects this API on port `4318`.

## Install and run

Requires Node.js and MongoDB Community Server (`mongod` on your `PATH`). From this repository:

```bash
npm install
cp .env.example .env
npm run start:dev
```

The API listens on [http://127.0.0.1:4318/api/health](http://127.0.0.1:4318/api/health). `PORT` defaults to `4318`.

`MONGODB_URI` defaults to `mongodb://127.0.0.1:27017/citi-wealth`. Cash movements commit in one database transaction, so that server must be a replica set. A single-node set is enough. If nothing is listening there, the API starts `mongod` with `--replSet rs0` and `--dbpath data/db` under this repository, then initiates the set, so accounts and balances survive a restart. A standalone server that is already running is refused at startup. If MongoDB cannot be reached or started, the process exits with an error. Do not commit `.env`, `data/`, or secrets.

`CORS_ORIGIN` is the browser origin allowed to send the session cookie. The default is `http://127.0.0.1:4317` and `http://localhost:4317`. A wildcard is rejected. The API sends security headers and `Cross-Origin-Resource-Policy: cross-origin`, so the portal on another port can call it with credentials.

## First administrator

Public registration is closed. `POST /auth/register` always returns 403.

On startup the API ensures an administrator for `ADMIN_EMAIL` (default `admin@platform.com`) using `ADMIN_PASSWORD` (default `Admin@321`). Change this password before any public deploy. When `NODE_ENV` is `production`, startup refuses that built-in password. The session cookie is `Secure` in production. Set `COOKIE_SAMESITE=none` only for a cross-site browser client; that also forces `Secure`. The account is created even when another administrator already exists. If that email already exists, startup does not change its password; a client with that email is promoted to `ADMIN` and keeps the current password. `npm run seed:admin` creates the account, or resets it to `ADMIN` with the configured password when you run that command. The password must be 8–72 characters and include an uppercase letter, a lowercase letter, and a number or symbol. It is never logged or returned by the API.

Administrators create client accounts with `POST /clients` (`name`, `email`, and `temporaryPassword`). That password is hashed for the account. The response does not include the password or the hash, and the password is not logged. A missing or blank `temporaryPassword` is `422` and does not create an account or send mail. If mail is not configured, the account is still created and the `201` body includes `emailSent: false`; no welcome email is sent. If mail is configured and the message is accepted, the body includes `emailSent: true` and the email contains that same password. If the mail server refuses the message, the request is `502` and the account is removed. The client signs in with that password and can change it under Security. Public registration stays closed. The welcome email is not sent again when profile details change.

## Scripts

- `npm run start:dev` — watch mode, durable MongoDB
- `npm run seed:admin` — create the configured administrator, or reset that account’s role and password
- `npm test` — password rules, balance calculations, cookies, throttling, TOTP vectors, PDF structure, file sniffing, and error handling
- `npm run test:integration` — auth, authorization, ledger, password reset (local SMTP), MFA, KYC storage, PDF download, and request approval checks against a temporary replica set and the separate `citi-wealth-test` database
- `npm run build` — compile to `dist`

## Deploying

There is no Dockerfile or pipeline in this repository. A staging host runs the compiled service directly:

```bash
npm ci
npm run build
NODE_ENV=production npm run start:prod
```

Set `MONGODB_URI` (a replica set), `CORS_ORIGIN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (not the built-in one), `APP_URL`, the `MAIL_*` values, and `KYC_STORAGE_DIR` in the environment, never in source. `COOKIE_SAMESITE=none` is needed when the portal is on another site.

## Sign-in

The browser receives an httpOnly cookie named `citi_session`. Send it with `credentials: 'include'`. The cookie is not returned in JSON, and passwords are never returned or logged.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Rejected. Registration is closed |
| POST | `/auth/login` | Public | `{ email, password }` checks the bcrypt hash and returns `{ signedIn: true, role }`. When an authenticator is enrolled it returns `{ signedIn: false, mfaRequired: true, challenge }` and no cookie |
| POST | `/auth/login/mfa` | Public | `{ challenge, code }` finishes sign-in with a 6-digit TOTP code. The challenge lasts 5 minutes and is used once |
| POST | `/auth/forgot-password` | Public | `{ email }` emails a single-use reset link. Same `{ sent: true }` whether or not the address exists. `503` when mail is not configured, `502` when the mail server refuses the message; neither leaves a usable link |
| GET | `/auth/reset-password/:token` | Public | `{ valid, email (masked), expiresAt, mfaRequired }`, or `400` unknown / `410` expired or used |
| POST | `/auth/reset-password` | Public | `{ token, password, confirm, code? }` sets the password, signs out every session, and spends the token. `code` is required when that account has an authenticator |
| GET | `/auth/mfa` | Session | `{ enrolled, available: true, method: "totp", pending, reason }` |
| POST | `/auth/mfa/enroll` | Session | Starts enrolment: `{ secret, otpauth, issuer, account, digits, period }`. Nothing changes at sign-in until a code confirms it |
| POST | `/auth/mfa/verify` | Session | `{ code }` confirms the pending secret. Wrong code is `401`; a code for a secret that was never confirmed is never accepted at sign-in |
| POST | `/auth/mfa/disable` | Session | `{ password, code }` turns the authenticator off |
| POST | `/auth/sessions/revoke-others` | Session | Revokes every other session for this account and keeps the current one |
| GET | `/auth/email/confirm/:token` | Public | `{ valid, expiresAt }` or `400` unknown / `410` expired or used |
| POST | `/auth/email/confirm` | Public | `{ token }` replaces the login email. The token is single-use and expires. `410` when it was already used or has expired |
| POST | `/auth/logout` | Public | Clears the session cookie |

Codes are RFC 6238 TOTP (SHA-1, 6 digits, 30 seconds, one step of drift). Each time step is accepted once per account, so a code cannot be replayed. Wrong codes count toward the same 8-per-15-minutes lockout as passwords. `POST /clients/:id/mfa/reset` lets an administrator clear a locked-out client's authenticator; it is audited.

A new client account starts with cash `0`, product accounts at `0`, and no transactions. There is no sample customer. Only an administrator can open one.

## API

All routes are under `/api`. Every route except health, register, login, logout, password reset, and email confirmation requires the session cookie.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Process check. Storage is `mongodb` |
| GET | `/bootstrap` | Signed-in account, portfolio, activity, documents, notifications |
| GET, PATCH | `/account` | Personal details |
| GET, PATCH | `/banking` | Linked bank account |
| GET | `/portfolio` | Balances, the user’s product accounts, allocation, recorded history |
| GET | `/transactions?scope=recent\|deposits\|funding` | That user’s activity |
| GET | `/transactions/:reference` | One of that user’s transactions |
| POST | `/funding/deposits` | Administrator only, on the administrator's own account. Clients receive 403 |
| POST | `/funding/withdrawals` | Administrator only, on the administrator's own account. Clients receive 403 |
| POST | `/investments/:key/transfers` | Administrator only, on the administrator's own account. Clients receive 403 |
| GET | `/funding/requests` | Client only. Lists that client's own pending rows. Administrators receive 403 |
| POST | `/funding/requests`, `/allocations/requests`, `/funding/requests/:reference/cancel` | Rejected with 403. Clients cannot create or change funding, withdrawals, deposits, investments, or allocations |
| GET | `/kyc` | Client only. Verification status, requirements, and uploaded documents |
| POST | `/kyc/documents` | Client only. `multipart/form-data` with `kind` (`PASSPORT`, `DRIVING_LICENCE`, `NATIONAL_ID`, `PROOF_OF_ADDRESS`) and `file`. PDF, JPEG, or PNG by content, up to `KYC_MAX_FILE_MB`. Stored under `KYC_STORAGE_DIR` and recorded as `PENDING` |
| GET | `/kyc/documents/:id/file` | Streams the stored file to its owner or to an administrator |
| GET | `/clients/:id/kyc` | Administrator. That client's verification state |
| POST | `/clients/:id/kyc/decision` | Administrator. `{ decision: "APPROVED" \| "REJECTED", reason? }`. A rejection needs a reason. The decision is written to every pending document and the account, audited, and the client is notified. It is still there on the next request |
| GET | `/documents/:slug/pdf`, `/statements/latest` | A real PDF (`application/pdf`, `Content-Disposition: attachment`) built from the balances and ledger on the caller's account |
| GET | `/clients/:id/documents`, `/clients/:id/documents/:slug/pdf`, `/clients/:id/requests` | Administrator. That client's documents, statement PDF, and pending requests |
| POST | `/clients/:id/mfa/reset` | Administrator. Clears a client's authenticator |
| GET, POST | `/clients` and `/clients/:id` | Administrator client list, search, and account creation. Administrators are not included |
| GET | `/admins` | Administrator accounts only: account id, name, email, role, and status. Clients receive 403 |
| GET | `/clients/:id/transactions`, `/investments`, `/bonds`, `/stocks` | That client's records |
| GET, POST, PATCH | `/transactions` and `/transactions/:id` | Clients see only their own rows. Administrators create and update status. History is not deleted |
| GET, POST, PATCH | `/investments` and `/investments/:id` | Clients read their own, including `GET /investments/:id`. Administrators create and update. List responses stay paged objects; pass `limit` (default 100, max 500) and `skip` |
| GET, POST, PATCH | `/bonds` and `/bonds/:id` | Clients see active bonds and their holdings. Administrators manage the book |
| GET | `/bonds/:id/investors` | Administrator |
| GET, POST, PATCH | `/stocks` and `/stocks/:id` | Clients see active stocks and their holdings. Administrators manage the book |
| GET | `/audit-logs` | Administrator. Clients receive 403 |
| GET | `/admin/summary`, `/admin/reports`, `/admin/settings` | Administrator dashboard figures from the database |
| GET | `/documents` and `/documents/:slug` | Documents for this account |
| GET | `/notifications` | This account’s updates |
| POST | `/notifications/read` | Mark this account’s updates read |
| POST | `/security/password` | `{ password, confirm }` replaces the stored bcrypt hash |

Clients cannot submit funding or allocation requests. Those writes return 403. An administrator records the movement with `POST /transactions` and completes it with `PATCH /transactions/:reference` and `{ status: "COMPLETED", clientId }` (or `CANCELLED` / `FAILED` to refuse a pending row). Cash and holdings move only when the row becomes `COMPLETED`, inside one transaction. A completed funding, investment, bond, stock, or allocation requires `kycStatus: APPROVED` and an active client; `NOT_SUBMITTED`, `PENDING`, `REJECTED`, and a suspended or inactive client return 422. An approval the client cannot afford is 422 `INSUFFICIENT_CASH`. Creating an investment debits available cash and writes a ledger row in that same transaction. The reference is numbered per client, so the `clientId` is required when two clients share it (`409` otherwise). Statuses are `DRAFT`, `PENDING`, `COMPLETED`, `FAILED`, `CANCELLED`, and `REVERSED`. Any other transition is 422. History is not deleted; the audit log gains a row.

`PATCH /account` with a new `email` stores it as `pendingEmail` and sends a single-use link. The login email changes only after `POST /auth/email/confirm`. If mail is not configured the response is 503 and the login email is unchanged.

Completed deposits, withdrawals, and the other cash types update the client balance and write an audit row in the same database transaction. Opening an account writes the account, banking row, investments, document, and audit in one transaction. Pending rows do not move cash until an administrator marks them `COMPLETED`. `REVERSED` undoes a completed row and keeps both records. Deposit and withdrawal references are numbered per client, so the same reference can exist on two accounts. `GET` or `PATCH /transactions/:id` then returns 409 unless the body or query includes that `clientId`. A stock purchase fails when `availableQuantity` is zero or too small. `PATCH /clients/:id` with `{ status: "Active" | "Suspended" }` is administrator-only. An administrator can suspend another administrator, but not themselves and not the last active administrator. A suspended or inactive account’s existing session returns 401 `{ statusCode: 401, message: "This account is not active." }`. `GET /admins` returns that directory as an array and does not include clients. `POST /admins/:id/password` with `{ password, currentPassword }` lets a signed-in administrator set another administrator’s password after confirming their own. The emailed reset under Sign-in works for any active account and asks for the authenticator code when one is enrolled. Audit rows store the actor, action, entity, timestamp, and the previous and new values. Passwords and hashes are never written there or returned in JSON. Changing a password signs out other sessions for that account.

Balances and amounts are stored as integer pence. Requests and responses still use pounds. `GET /transactions` for a client stays an array and accepts `limit` (default 100, max 500) and `skip`. Administrator investment and transaction lists stay `{ items, page, pageSize, total }` and accept the same `limit` and `skip`. Editing an investment amount debits or credits the difference in available cash and writes that ledger row in the same transaction. An increase the client cannot afford is 422 `INSUFFICIENT_CASH`. A decrease credits the difference. Reversal undoes the cash movement and the holding change.

Sign-in failures are limited to 8 per email per 15 minutes, stored in MongoDB and cleared after a successful sign-in. That response is 429 `{ statusCode: 429, message: "Too many sign-in attempts. Try again later." }`. Every address is also limited to 1500 requests per 15 minutes, and sign-in plus password changes to 120 per 15 minutes. Those responses are 429 `{ statusCode: 429, message: "Too many requests. Try again later." }`. Counters are shared by every API process.

Holdings are the amounts recorded on the account. The API does not supply live market prices.
