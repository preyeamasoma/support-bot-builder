[![CI](https://github.com/preyeamasoma/support-bot-builder/actions/workflows/ci.yml/badge.svg)](https://github.com/preyeamasoma/support-bot-builder/actions/workflows/ci.yml)

# Support Bot Builder

An AI-powered customer support chat widget that small businesses can embed on any website with a single `<script>` tag.

## Project Overview

Support Bot Builder is a full-stack SaaS MVP allowing small businesses to create an AI customer support assistant grounded in their own business info and FAQs, customize the widget, and embed it on any site via a single `<script>` tag.

## Architecture & Directory Structure

- `server/` — Express API (ESM, Node.js), SQLite via `better-sqlite3`, JWT + `bcryptjs` auth, SSE streaming chat, per-bot CORS, and rate limiting.
  - `server/index.js` — Express entrypoint; mounts `/api/auth`, `/api/bots`, `/api/*` chat/widget routes, `/api/health`, and serves `widget/dist/widget.js` at `/widget.js`.
  - `server/config.js` — Loads `.env` from project root (and optional `server/.env` override).
  - `server/db/schema.sql` — SQLite schema (`users`, `bots`, `faqs`, `conversations`, `messages`, `leads`).
  - `server/db/index.js` — Singleton DB connection and `serializeBot` helper.
  - `server/db/seed.js` — Seeds demo owner (`demo@hearthandcrumb.test` / `bakery123`) and bot `hearth-crumb-bakery` (**Hearth & Crumb Bakery**).
  - `server/ai/provider.js` — Factory selecting `claude`, `openai`, or `mock` via `AI_PROVIDER`.
  - `server/ai/claude.js` & `server/ai/openai.js` — Streaming adapters (`@anthropic-ai/sdk`, `openai`).
  - `server/ai/mock.js` — Keyword-matching offline streaming adapter for key-free testing.
  - `server/ai/promptBuilder.js` — Grounded system prompt builder, injection hardening, and `[[UNANSWERED]]` marker handling.
  - `server/middleware/auth.js` — Bearer JWT authentication (`requireAuth`).
  - `server/middleware/botCors.js` — Per-bot CORS middleware: validates the request `Origin` (falling back to `Referer`) against the bot's `allowed_domains` plus `CLIENT_ORIGIN` for the dashboard preview. Requests with no `Origin`/`Referer` are rejected when the bot has allowed domains configured.
  - `server/middleware/rateLimit.js` — Per-IP and per-bot+IP rate limiters (`express-rate-limit`) plus daily session/bot message caps.
  - `server/routes/auth.js` — `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`.
  - `server/routes/bots.js` — Bot CRUD, FAQ CRUD, `POST /api/bots/:botId/import-url`, conversations, leads, and `GET /api/bots/:botId/analytics`.
  - `server/routes/chat.js` — Public `GET /api/widget/:botId/config`, `GET /api/chat/:botId/history`, SSE `POST /api/chat/:botId`, and `POST /api/widget/:botId/leads`.
- `widget/` — Standalone vanilla JS widget compiled via Vite IIFE mode into `widget/dist/widget.js`.
  - `widget/src/main.js` — Reads `data-bot-id` / `data-api-base` from `<script>` and exports `mountSupportWidget` (`window.SupportBotWidget`).
  - `widget/src/ui.js` & `widget/src/styles.js` — Shadow DOM UI (floating launcher, mobile-responsive window, SSE streaming, `localStorage` session memory, quick replies, "Talk to a human" lead form).
  - `widget/src/api.js` — Config, history, SSE stream parser, and lead submission client.
- `client/` — Business dashboard (React 19 + Vite + Tailwind CSS v3 + React Router).
  - `client/src/pages/` — `LoginPage.jsx`, `RegisterPage.jsx`, `DashboardPage.jsx`.
  - `client/src/components/` — `Layout.jsx`, `BotSettingsForm.jsx`, `KnowledgeBaseEditor.jsx`, `WidgetPreview.jsx`, `EmbedCodeCard.jsx`, `ConversationsView.jsx`, `LeadsView.jsx`, `AnalyticsView.jsx`.

## Local Setup & Running

1. **Create `.env`** from the template:
   ```bash
   cp .env.example .env
   ```
   Set:
   - `JWT_SECRET` to a long random string
   - `AI_PROVIDER` to `openai`, `claude`, or `mock` (offline demo mode without an API key)
   - `OPENAI_API_KEY` or `ANTHROPIC_API_KEY`

2. **Install all dependencies**:
   ```bash
   npm run install:all
   ```

3. **Seed the demo bakery (`Hearth & Crumb Bakery`)**:
   ```bash
   npm run seed
   ```
   Demo credentials: `demo@hearthandcrumb.test` / `bakery123`

4. **Build the embeddable widget bundle**:
   ```bash
   npm run build:widget
   ```

5. **Start the backend and dashboard**:
   ```bash
   npm run dev:server
   npm run dev:client
   ```
   - Dashboard: `http://localhost:5173`
   - API & Widget Host: `http://localhost:4000` (`/widget.js`)
   - Standalone Host Isolation Test: open `widget/index.html` via Vite (`npm --prefix widget run dev`) while the server is running.

## Common Commands

Run from project root:
- `npm run install:all` — Install dependencies in `server/`, `widget/`, and `client/`.
- `npm run seed` — Seed SQLite DB (`npm --prefix server run seed -- --reset` to reset demo data).
- `npm run build:widget` — Build standalone `widget/dist/widget.js` bundle.
- `npm run build:client` — Build production dashboard into `client/dist/`.
- `npm run build` — Build both widget and client.
- `npm run dev:server` — Start Express API on `http://localhost:4000` with `--watch`.
- `npm run dev:client` — Start Vite dashboard on `http://localhost:5173` (proxies `/api` and `/widget.js` to `:4000`).

## Deployment

### Backend + Widget Bundle (Render or Railway)
1. Deploy the repository root (or `/server` with build command `npm install && npm --prefix ../widget install && npm --prefix ../widget run build`).
2. Start command: `npm --prefix server start` (or `node index.js` from `/server`).
3. Set environment variables: `PORT`, `NODE_ENV=production`, `JWT_SECRET`, `AI_PROVIDER`, `OPENAI_API_KEY` / `ANTHROPIC_API_KEY`, `CLIENT_ORIGIN=https://your-dashboard.vercel.app`, `DATABASE_PATH=/data/support-bot.db` (mount a persistent disk at `/data` so SQLite persists across deploys, or migrate `server/db/` to Postgres).

### Dashboard Frontend (Vercel or Netlify)
1. Set root directory to `client`.
2. Build command: `npm run build` | Output directory: `dist`.
3. Add environment variable: `VITE_API_BASE=https://your-backend.onrender.com`.
4. Add SPA rewrite (`/* -> /index.html`) for React Router routes (`/login`, `/register`, `/dashboard`).

## TODO List
- [x] Stage 1: Server, SQLite schema, JWT + bcrypt auth, bot CRUD, and bakery seed data
- [x] Stage 2: AI provider abstraction (`/server/ai/provider.js`) for Claude & OpenAI (+ offline mock)
- [x] Stage 3: Chat SSE endpoint, prompt-injection hardening, rate limiting, and per-bot CORS
- [x] Stage 4: Standalone Shadow DOM widget bundle (`/widget`)
- [x] Stage 5: Business dashboard (`/client`) with live preview, KB editor + URL import, embed snippet, conversations, and leads
- [x] Stage 6: Analytics endpoint & dashboard view, end-to-end verification, and deployment docs

## Post-MVP Roadmap (What's Still Missing)
- **Database migration to Postgres**: swap `better-sqlite3` queries in `/server/db` and `/server/routes` for `pg` / Drizzle or Prisma for multi-instance horizontal scaling.
- **Email notifications on leads**: send an email/Slack webhook when a visitor submits "Talk to a human".
- **Automated billing & plans**: Stripe subscriptions + per-plan message quotas.
- **Document & multi-page crawling**: PDF upload and chunked RAG retrieval (embeddings/pgvector) for large knowledge bases that exceed a single prompt.
- **Custom domains & branding removal**: white-label widget CDN hosting and file upload for logos (S3/R2).
- **Automated tests**: integration test suite (Vitest/Supertest + Playwright) for SSE streaming, CORS, and Shadow DOM widget rendering.

## Important Conventions & Guardrails

- **Secrets:** Never hardcode API keys or JWT secrets; read all configuration from `.env` via `server/config.js`.
- **Widget Isolation:** Any changes in `widget/src/` require `npm run build:widget` before `http://localhost:4000/widget.js` or the dashboard `WidgetPreview` reflects them.
- **Unanswered Marker:** `server/ai/promptBuilder.js` instructs models to append `[[UNANSWERED]]` when knowledge is missing; `server/routes/chat.js` uses a sliding tail buffer to strip this marker before emitting SSE tokens and records `is_unanswered = 1` in SQLite.
- **CORS:** Public widget/chat routes validate the request `Origin` (falling back to `Referer`) against each bot's `allowed_domains` plus `CLIENT_ORIGIN`; requests with no `Origin`/`Referer` are rejected when the bot has allowed domains configured.
