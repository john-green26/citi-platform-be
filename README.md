# Citi Prime Brokerage API

NestJS service for the personal wealth accounts. Each person registers with an email and password. Passwords are stored as bcrypt hashes. Portfolio, cash, and transactions belong to the signed-in account and are stored in MongoDB.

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

## Scripts

- `npm run start:dev` — watch mode, durable MongoDB
- `npm test` — password rules and balance calculations
- `npm run build` — compile to `dist`

## Sign-in

The browser receives an httpOnly cookie named `citi_session`. Send it with `credentials: 'include'`. The cookie is not returned in JSON, and passwords are never returned or logged.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | `{ name, email, password }` opens an empty account |
| POST | `/auth/login` | Public | `{ email, password }` checks the bcrypt hash |
| POST | `/auth/logout` | Public | Clears the session cookie |

A new account starts with cash `0`, product accounts at `0`, and no transactions. There is no sample customer.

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
| POST | `/funding/deposits` | `{ amount }` adds cash and stores a completed deposit |
| POST | `/funding/withdrawals` | `{ amount }` removes cash. `INSUFFICIENT_CASH` when the amount is too high |
| POST | `/investments/:key/transfers` | `{ amount, direction: "in" \| "out" }` moves cash to or from `trading`, `bonds`, or `deposits` |
| GET | `/documents` and `/documents/:slug` | Documents for this account |
| GET | `/notifications` | This account’s updates |
| POST | `/notifications/read` | Mark this account’s updates read |
| POST | `/security/password` | `{ password, confirm }` replaces the stored bcrypt hash |

Holdings are the amounts recorded on the account. The API does not supply live market prices.
