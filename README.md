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

`MONGODB_URI` defaults to `mongodb://127.0.0.1:27017/citi-wealth`. If nothing is listening there, the API starts `mongod` with `--dbpath data/db` under this repository so accounts and balances survive a restart. If MongoDB cannot be reached or started, the process exits with an error. Do not commit `.env`, `data/`, or secrets.

`CORS_ORIGIN` is the browser origin allowed to send the session cookie. The default is `http://127.0.0.1:4317` and `http://localhost:4317`. Other origins are rejected.

## First administrator

Public registration is closed. `POST /auth/register` always returns 403.

On startup the API ensures an administrator for `ADMIN_EMAIL` (default `admin@platform.com`) using `ADMIN_PASSWORD` (default `Admin@321`). Change this password before any public deploy. The account is created even when another administrator already exists. If that email already exists, startup does not change its password; a client with that email is promoted to `ADMIN` and keeps the current password. `npm run seed:admin` creates the account, or resets it to `ADMIN` with the configured password when you run that command. The password must be 8–72 characters and include an uppercase letter, a lowercase letter, and a number or symbol. It is never logged or returned by the API.

Administrators create client accounts with `POST /clients` (`name`, `email`, and an initial password). The response does not include the password or the hash. The client signs in with those credentials and can change the password under Security.

## Scripts

- `npm run start:dev` — watch mode, durable MongoDB
- `npm run seed:admin` — create the configured administrator, or reset that account’s role and password
- `npm test` — password rules and balance calculations
- `npm run build` — compile to `dist`

## Sign-in

The browser receives an httpOnly cookie named `citi_session`. Send it with `credentials: 'include'`. The cookie is not returned in JSON, and passwords are never returned or logged.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Rejected. Registration is closed |
| POST | `/auth/login` | Public | `{ email, password }` checks the bcrypt hash and returns `{ signedIn, role }` |
| POST | `/auth/logout` | Public | Clears the session cookie |

A new client account starts with cash `0`, product accounts at `0`, and no transactions. There is no sample customer. Only an administrator can open one.

## API

All routes are under `/api`. Every route except health, register, login, and logout requires the session cookie.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Process check. Storage is `mongodb` |
| GET | `/bootstrap` | Signed-in account, portfolio, activity, documents, notifications |
| GET, PATCH | `/account` | Personal details |
| GET, PATCH | `/banking` | Linked bank account |
| GET | `/portfolio` | Balances, the user’s product accounts, allocation, recorded history |
| GET | `/transactions?scope=recent\|deposits\|funding` | That user’s activity |
| GET | `/transactions/:reference` | One of that user’s transactions |
| POST | `/funding/deposits` | Administrator only. Clients receive 403 |
| POST | `/funding/withdrawals` | Administrator only. Clients receive 403 |
| POST | `/investments/:key/transfers` | Administrator only. Clients receive 403 |
| GET, POST | `/clients` and `/clients/:id` | Administrator client list, search, and account creation |
| GET | `/clients/:id/transactions`, `/investments`, `/bonds`, `/stocks` | That client's records |
| GET, POST, PATCH | `/transactions` and `/transactions/:id` | Clients see only their own rows. Administrators create and update status. History is not deleted |
| GET, POST, PATCH | `/investments` and `/investments/:id` | Clients read their own. Administrators create and update |
| GET, POST, PATCH | `/bonds` and `/bonds/:id` | Clients see active bonds and their holdings. Administrators manage the book |
| GET | `/bonds/:id/investors` | Administrator |
| GET, POST, PATCH | `/stocks` and `/stocks/:id` | Clients see active stocks and their holdings. Administrators manage the book |
| GET | `/audit-logs` | Administrator. Clients receive 403 |
| GET | `/admin/summary`, `/admin/reports`, `/admin/settings` | Administrator dashboard figures from the database |
| GET | `/documents` and `/documents/:slug` | Documents for this account |
| GET | `/notifications` | This account’s updates |
| POST | `/notifications/read` | Mark this account’s updates read |
| POST | `/security/password` | `{ password, confirm }` replaces the stored bcrypt hash |

Completed deposits, withdrawals, and the other cash types update the client balance and write an audit row in the same database transaction. Pending rows do not move cash until an administrator marks them `COMPLETED`. `REVERSED` undoes a completed row and keeps both records. Audit rows store the actor, action, entity, timestamp, and the previous and new values. Passwords and hashes are never written there or returned in JSON.

Holdings are the amounts recorded on the account. The API does not supply live market prices.
