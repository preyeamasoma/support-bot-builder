[![CI](https://github.com/preyeamasoma/support-bot-builder/actions/workflows/ci.yml/badge.svg)](https://github.com/preyeamasoma/support-bot-builder/actions/workflows/ci.yml)

# Support Bot Builder

An AI-powered customer support chat widget that small businesses can embed on any website with a single `<script>` tag.

## Architecture
- `/client` — Business dashboard (React + Vite + Tailwind CSS)
- `/widget` — Standalone Shadow DOM embeddable chat widget bundle (`widget.js`)
- `/server` — Express REST + SSE API, SQLite (`better-sqlite3`), JWT auth, and pluggable AI provider layer (`/server/ai/provider.js`)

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
