# CLAUDE.md

This file provides guidance for Claude when working in the **Support Bot Builder** repository.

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
  - `server/middleware/botCors.js` — Enforces per-bot `allowed_domains` CORS (plus `CLIENT_ORIGIN` for dashboard preview).
  - `server/middleware/rateLimit.js` — Per-IP and per-bot rate limiters (`express-rate-limit`).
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

## Common Commands

Run from project root:
- `npm run install:all` — Install dependencies in `server/`, `widget/`, and `client/`.
- `npm run seed` — Seed SQLite DB (`npm --prefix server run seed -- --reset` to reset demo data).
- `npm run build:widget` — Build standalone `widget/dist/widget.js` bundle.
- `npm run build:client` — Build production dashboard into `client/dist/`.
- `npm run build` — Build both widget and client.
- `npm run dev:server` — Start Express API on `http://localhost:4000` with `--watch`.
- `npm run dev:client` — Start Vite dashboard on `http://localhost:5173` (proxies `/api` and `/widget.js` to `:4000`).

## Important Conventions & Guardrails

- **Secrets:** Never hardcode API keys or JWT secrets; read all configuration from `.env` via `server/config.js`.
- **Widget Isolation:** Any changes in `widget/src/` require `npm run build:widget` before `http://localhost:4000/widget.js` or the dashboard `WidgetPreview` reflects them.
- **Unanswered Marker:** `server/ai/promptBuilder.js` instructs models to append `[[UNANSWERED]]` when knowledge is missing; `server/routes/chat.js` uses a sliding tail buffer to strip this marker before emitting SSE tokens and records `is_unanswered = 1` in SQLite.
- **CORS:** Public widget/chat routes validate `Origin` against each bot's `allowed_domains` plus `CLIENT_ORIGIN`.
