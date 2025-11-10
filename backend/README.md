# Betting Platform Backend

This package provides the Express/Sequelize backend for the betting platform waitlist. It manages user registration, referrals, social network integrations, task automation, and admin workflows. The service exposes a REST API consumed by the frontend and runs background schedulers for social and referral verification.

## Features
- RESTful API built with Express for authentication, referrals, social tasks, and admin management.
- PostgreSQL data layer powered by Sequelize ORM and migrations/seeders via `sequelize-cli`.
- Integrations with Twitter, Discord, Telegram, and Gmail automations.
- Scheduled jobs using `node-cron` for recurring maintenance and verification.
- Redis utilities for caching/session tasks.

## Tech Stack
- Node.js + Express
- PostgreSQL + Sequelize
- Redis (optional cache layer)
- OAuth integrations (Twitter, Discord, Telegram, Google)
- Cron-driven background scripts

## Getting Started

### Prerequisites
- Node.js 18+ (LTS recommended)
- npm 9+
- PostgreSQL database
- (Optional) Redis server for caching

### Installation
```bash
npm install
```

### Environment Variables
Create a `.env` file in the project root. Required variables will depend on the integrations you enable, but at minimum:

| Variable | Description |
| --- | --- |
| `PORT` | Port the Express server listens on (default `3000`). |
| `DATABASE_URL` or `DB_*` | Postgres connection string or individual DB credentials. |
| `JWT_SECRET` | Secret used to sign JWT tokens. |
| `REDIS_URL` (optional) | Redis connection URL if caching is enabled. |
| `TWITTER_*`, `DISCORD_*`, `TELEGRAM_*`, `GMAIL_*` | Credentials for external services. |

Note: `.env` and `.env.*` files are already ignored by Git.

### Database Setup
Ensure the target database exists in Postgres, then run migrations and (optionally) seed data:
```bash
npm run migrate
npm run seed   # optional
```

### Running the Server
Development mode with auto-reload:
```bash
npm run dev
```

Production mode:
```bash
npm start
```

### Project Structure
- `index.js` – Entry point that bootstraps the Express app.
- `config` – Database configuration used by Sequelize CLI.
- `src/models` – Sequelize models for users, tasks, referrals, and social integrations.
- `src/routes` – Express route handlers organized by domain (auth, tasks, social, etc.).
- `src/middleware` – Authentication, authorization, and validation helpers.
- `src/scripts` – Utility scripts for admin tasks and scheduled jobs.
- `migrations`, `seeders` – Sequelize CLI artifacts for schema and seed data.

### Testing & Linting
Testing/linting scripts are not defined yet. Consider adding `jest` or `mocha` and a linter per project standards.

## Deployment Notes
- Set all required environment variables on the target environment.
- Run migrations before starting the app.
- Ensure background scripts or cron jobs are scheduled as needed (e.g., using PM2, systemd, or a separate worker process).

## Contributing
1. Create a feature branch from `main`.
2. Ensure migrations/seeders are idempotent and documented.
3. Open a PR with context, testing notes, and any required follow-up tasks.

## License
Created by Willie_bullish
This project is proprietary and intended for internal use within the betting platform organization unless explicitly noted otherwise.

