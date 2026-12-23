# PLAYX KINO — Professional Telegram Movie Bot

Production-ready Telegram Movie Bot built with **Node.js (ESM)**, **Telegraf**, **PostgreSQL**, and **Prisma ORM**.

> **Telegram-only platform**: No Mini App, no Web App movie viewer, and no browser admin panel. Every user and administrator flow runs strictly inside Telegram.

---

## Project Structure

```
src/
├── index.js                  # Entrypoint (PostgreSQL connect, webhook/polling, /health, graceful shutdown)
├── bot.js                    # Telegraf instance, middleware, deduplication, handler wiring
├── config.js                 # Environment variables, secret-redacting logger, defaults
├── database.js               # PrismaClient singleton, idempotent seedDefaults(), BigInt JSON helper
├── middleware/
│   ├── admin.js              # Backend Telegram ID verification (ADMIN_IDS + PostgreSQL admins table)
│   └── language.js           # Uzbek / Russian translations and HTML escaping
├── services/
│   ├── movieService.js       # Movies, unique codes, parts, favorites, ratings, views, categories
│   ├── channelService.js     # Channel auto-detection, Bot API validation, mandatory subscription check
│   └── userService.js        # Users, referrals, premium, sessions, deduplication, settings, broadcast, export
└── handlers/
    ├── start.js              # /start, referral deep-link, main menu keyboard
    ├── user.js               # Profile, UZ/RU language switcher
    ├── movies.js             # Watch by code/title, top movies, video delivery, parts, ratings, premium lock
    ├── subscription.js       # Mandatory subscription prompt and live verification button
    ├── favorites.js          # Paginated favorites list and toggle
    ├── referral.js           # Unique referral link, share button, referral statistics
    └── admin.js              # Full Telegram-only Admin Panel (/admin)

prisma/
├── schema.prisma             # PostgreSQL Prisma schema (15 models)
└── migrations/
    ├── migration_lock.toml
    └── 20261221000000_init/
        └── migration.sql     # Complete initial PostgreSQL DDL migration

render.yaml                   # Render Blueprint (Web Service + PostgreSQL database)
.env.example                  # Environment variable template (no secrets)
```

---

## 1. Install Dependencies

```bash
npm install
npx prisma generate
```

Node.js **20+** is recommended.

---

## 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

Required variables:

| Variable | Description |
| --- | --- |
| `BOT_TOKEN` | Secret Telegram bot token from `@BotFather` |
| `DATABASE_URL` | PostgreSQL connection string (`postgresql://...`) |
| `ADMIN_IDS` | Comma-separated numeric Telegram IDs of root admins (e.g. `5729685293`) |
| `BOT_USERNAME` | Bot username without `@` (e.g. `PlayxFilm_bot`) |
| `NODE_ENV` | `production` on Render, `development` locally |

Optional variables:

| Variable | Description |
| --- | --- |
| `BOT_MODE` | `auto` (default), `webhook`, or `polling` |
| `WEBHOOK_URL` | Public HTTPS URL (automatically falls back to Render's `RENDER_EXTERNAL_URL`) |
| `WEBHOOK_SECRET` | Secret token verified via `X-Telegram-Bot-Api-Secret-Token` header |
| `REFERRAL_REWARD_DAYS` | Default premium days granted per valid referral (default `3`) |
| `PORT` | HTTP port for `/health` and webhook endpoint (default `3000`) |

Never commit `.env`, `BOT_TOKEN`, or `DATABASE_URL` to GitHub.

---

## 3. Connect Project to GitHub

```bash
git init
git add .
git commit -m "feat: PLAYX KINO Telegram bot with Telegraf, PostgreSQL, Prisma"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

---

## 4. Create PostgreSQL Database

- **On Render**: Go to **Dashboard → New → PostgreSQL** (or let `render.yaml` Blueprint create `playx-kino-db` automatically). Copy the **Internal Database URL** for the Render service.
- **Locally**: Start PostgreSQL 15+ and create a database named `playx_kino`, then set `DATABASE_URL` in `.env`.

---

## 5. Deploy on Render

### Option A — Blueprint (Recommended)
1. In Render Dashboard, click **New → Blueprint**.
2. Select your connected GitHub repository containing `render.yaml`.
3. Render automatically provisions `playx-kino-db` (PostgreSQL) and `playx-kino-bot` (Node web service).
4. Enter the secret environment variables (`BOT_TOKEN`, `BOT_USERNAME`, and verify `ADMIN_IDS`).
5. Click **Apply**.

### Option B — Manual Web Service
1. **New → Web Service**, connect your GitHub repo.
2. **Build Command**: `npm install && npx prisma generate && npx prisma migrate deploy`
3. **Start Command**: `npm run bot:start`
4. **Health Check Path**: `/health`
5. Add environment variables from Section 2 (`DATABASE_URL` from your Render PostgreSQL instance).

Render automatically sets `RENDER_EXTERNAL_URL`, so with `BOT_MODE=auto` the bot runs in secure HTTPS webhook mode with zero `409 Conflict` polling issues.

---

## 6. Run Prisma Migrations

On Render, migrations run automatically during the build step (`npx prisma migrate deploy`).

To run manually against your database:

```bash
npm run prisma:validate
npm run prisma:generate
npm run prisma:migrate:deploy
```

On startup, `src/database.js` also idempotently seeds default Uzbek/Russian movie categories, default bot settings, and root admin records from `ADMIN_IDS`.

---

## 7. Start and Test the Bot

Start locally (uses polling if no HTTPS `WEBHOOK_URL` is set):

```bash
npm run bot:start
```

Verify in Telegram:
1. Send `/start` — confirm the main menu appears (`🎬 Kino ko'rish`, `⭐ Sevimlilar`, `🔥 Top kinolar`, `🌐 Tilni o'zgartirish`, `👥 Do'st taklif qilish`, `👤 Profil`).
2. Switch language to Russian and back to Uzbek via `🌐 Tilni o'zgartirish`.
3. Send `/admin` from your root admin Telegram ID (`ADMIN_IDS`) — confirm the inline Admin Panel opens.
4. Send `/admin` from a non-admin account — confirm it replies `⛔ Sizda administrator huquqi yo‘q.`
5. In Admin Panel:
   - Add a mandatory channel (make sure the bot is an administrator in that channel first).
   - Add a movie with poster, video `file_id`, auto-generated code, and optional multi-parts.
   - Test searching the movie by code and title, bookmarking in favorites, rating 1–5 stars, and mandatory subscription enforcement.
   - Test referral link (`/start ref_CODE`), verifying self-referrals and duplicates are ignored.
   - Test JSON database export (`📦 Bazani eksport qilish`).
