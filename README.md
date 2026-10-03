# Citi Prime Brokerage API

NestJS service for the personal wealth dashboard. It stores the sample account in MongoDB with Mongoose and seeds realistic balances, holdings, funding activity, documents, and notifications on first launch.

The web client is a separate repository: [new-platform-fe](https://github.com/rashidpkn/new-platform-fe). It expects this API on port `4318`.

## Install and run

Requires Node.js. From this repository:

```bash
npm install
cp .env.example .env
npm run start:dev
```

The API listens on [http://127.0.0.1:4318/api/health](http://127.0.0.1:4318/api/health). `PORT` defaults to `4318`.

`MONGODB_URI` selects the database. Leave it empty to start an in-memory MongoDB and seed the sample gold account. Set it to a `mongodb://` connection string to use Docker or Atlas instead. Do not commit `.env`.

## Scripts

- `npm run start:dev` — watch mode
- `npm test` — password rule unit tests
- `npm run build` — compile to `dist`

## API

All routes are under `/api`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Process and storage mode |
| GET | `/bootstrap?scenario=funded\|empty` | Account, portfolio, activity, documents, notifications |
| GET | `/session` | Signed-in state |
| POST | `/session/logout` | End the preview session |
| POST | `/session/resume` | Return to the dashboard |
| GET, PATCH | `/account` | Personal details |
| GET, PATCH | `/banking` | Linked bank account |
| GET | `/portfolio?scenario=funded\|empty` | Balances, holdings, allocation, performance |
| GET | `/transactions?scope=recent\|deposits\|funding` | Activity |
| GET | `/transactions/:reference` | One transaction |
| POST | `/funding/deposits` | Submit a deposit request `{ amount }` |
| POST | `/funding/withdrawals` | Submit a withdrawal. Returns `INSUFFICIENT_CASH` when the amount is above available cash |
| GET | `/documents` and `/documents/:slug` | Sample documents |
| GET | `/notifications` | Account updates |
| POST | `/notifications/read` | Mark every update read |
| POST | `/security/password` | Validate a password. The secret is not stored |

Passwords are checked for length, case, and a number or symbol, then discarded. The design states that no credentials are collected.
