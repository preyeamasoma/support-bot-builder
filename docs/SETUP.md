# Setup, Development & Deployment

This guide covers local development, environment variables, demo mode, testing, and deploying the public portfolio demo (Render backend + Vercel dashboard). The [README](../README.md) is the project showcase.

## Prerequisites

- **Node.js 22** (matches CI in `.github/workflows/ci.yml`) and npm.
- No external database server: SQLite is created automatically on startup.
- Optional: an Anthropic or OpenAI API key. Use `AI_PROVIDER=mock` to run the full stack without a key.

## Local setup

1. **Create `.env` from the template.** `.env` is gitignored; never commit it or paste its contents into docs or issues.

   ```bash
   cp .env.example .env
   ```

   On PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

   The server loads the root `.env` first, then an optional `server/.env` override. Minimum values to set:

   - `JWT_SECRET` — a long random string (production requires at least 32 characters and rejects the dev fallback/example placeholder).
   - `AI_PROVIDER` — `claude`, `openai`, or `mock`.
   - The matching API key (`ANTHROPIC_API_KEY` or `OPENAI_API_KEY`) when not using `mock`.

2. **Install all dependencies** (server, widget, client):

   ```bash
   npm run install:all
   ```

3. **Seed the demo bakery (`Hearth & Crumb Bakery`):**

   ```bash
   npm run seed
   ```

   Demo login: `demo@hearthandcrumb.test` / `bakery123`, bot ID `hearth-crumb-bakery`. Reset the demo data with `npm --prefix server run seed -- --reset`. When `NODE_ENV=production`, seeding refuses to run unless `ALLOW_DEMO_SEED=true`.

4. **Build the embeddable widget bundle:**

   ```bash
   npm run build:widget
   ```

   `widget/src/` changes are only reflected at `/widget.js` after rebuilding.

5. **Start the backend and dashboard** in two terminals:

   ```bash
   npm run dev:server
   npm run dev:client
   ```

   - API, `/widget.js`, and `/demo`: `http://localhost:4000` by default (`PORT` overrides it).
   - Dashboard: `http://localhost:5173`.
   - The Vite dev proxy in `client/vite.config.js` currently targets `http://localhost:4001`. Either run the server on that port (`PORT=4001` in `.env`), change the proxy target to `4000`, or set `VITE_API_BASE=http://localhost:4000` for the dashboard dev server.
   - Standalone host-isolation test: run `npm --prefix widget run dev` (Vite default `http://localhost:5173`; stop the dashboard dev server first or pass `--port`) and open `widget/index.html` while the backend runs. Its aggressive global CSS should not affect the Shadow DOM widget.

## Environment variables

Server variables read in `server/config.js`:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | Express listen port. |
| `NODE_ENV` | `development` | `production` enforces a strong `JWT_SECRET` and the demo-seed guard. |
| `JWT_SECRET` | Dev-only fallback | Signs 7-day JWTs. Production requires a non-placeholder secret of 32+ characters. |
| `DATABASE_PATH` | `./data/support-bot.db` | SQLite file; relative paths resolve from `server/`. |
| `AI_PROVIDER` | `openai` | `claude`, `openai`, or `mock` (offline). |
| `ANTHROPIC_API_KEY` | empty | Required when `AI_PROVIDER=claude`. |
| `ANTHROPIC_MODEL` | `claude-haiku-5-5` | Claude model name. |
| `OPENAI_API_KEY` | empty | Required when `AI_PROVIDER=openai`. |
| `OPENAI_MODEL` | `gpt-4o-mini` | OpenAI model name; check OpenAI's docs for the current model name. |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Comma-separated dashboard origins allowed by dashboard CORS and the widget preview. |
| `PUBLIC_SERVER_URL` | `http://localhost:<PORT>` | Public backend origin used for embed snippets and the seeded demo bot's allowed domains. |
| `SMTP_HOST` | empty | Optional SMTP host for lead notification emails. Leave unset (or without `MAIL_FROM`) to log notifications to the server console instead. |
| `SMTP_PORT` | `587` | SMTP port; `465` enables implicit TLS. |
| `SMTP_USER` | empty | SMTP username when the server requires authentication. |
| `SMTP_PASS` | empty | SMTP password or API key; keep it only in `.env` or the host's secret settings. |
| `MAIL_FROM` | empty | Sender address for lead emails (required with `SMTP_HOST` to enable email delivery). |
| `DEMO_MODE` | `false` | `true` auto-seeds the demo bakery when missing and clamps demo caps. |
| `ALLOW_DEMO_SEED` | `false` | Must be `true` to run the seed in production. |
| `CHAT_RATE_LIMIT_PER_IP` | `30` | Chat requests per IP per window. |
| `CHAT_RATE_LIMIT_PER_BOT` | `200` | Chat requests per bot + IP per window. |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Window for the two chat rate limits. |
| `CHAT_DAILY_CAP_PER_SESSION` | `100` | Daily messages per visitor session (clamped to `30` in demo mode). |
| `CHAT_DAILY_CAP_PER_BOT` | `2000` | Daily messages per bot (clamped to `500` in demo mode). |
| `AUTH_RATE_LIMIT_MAX` | `14` | Login/register attempts per IP per window (the next attempt gets `429`). |
| `AUTH_RATE_LIMIT_WINDOW_MS` | `900000` | Auth rate-limit window (15 minutes). |

Dashboard build-time variables (Vite inlines them, so rebuild/redeploy after changing):

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE` | empty (same origin / dev proxy) | Backend origin the dashboard calls, with no trailing slash. |
| `VITE_DEMO_MODE` | unset | `true` shows the Portfolio demo credentials notice on the login page. |

## Lead notifications

When a visitor submits the "Talk to a human" form (`POST /api/widget/:botId/leads`), the server returns `201` immediately and dispatches notifications in the background (see `server/notifications/dispatch.js`). Both channels are per-bot and configured in **Dashboard → Settings & Preview → Lead Notifications**:

- **Email** — uses `nodemailer` with `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `MAIL_FROM`. The message lists the visitor's name, email, message, and a dashboard link built from the first `CLIENT_ORIGIN` (with `?bot=…&tab=conversations&conversation=…` so the dashboard opens that transcript). All visitor-supplied text is HTML-escaped. The address defaults to the owner's login email and can be overridden; the email toggle can disable email per bot. If `SMTP_HOST` or `MAIL_FROM` is missing, the server logs the full notification to the console instead and never crashes. SMTP failures are logged and swallowed.
- **Webhook** — optional URL. The server POSTs JSON asynchronously, never follows redirects, applies the same private-address/SSRF validation and 10-second timeout as URL import (`server/lib/urlSafety.js`), and retries once on failure. A blocked private/local address is never fetched.
- **Signing secret** — each bot has a random secret (migrated for existing bots and generated for new ones). Owners can view it in the dashboard and regenerate it; regenerating invalidates the old secret immediately.

Webhook request shape:

```
POST <webhook URL>
Content-Type: application/json
X-SupportBot-Event: lead.created
X-SupportBot-Signature: sha256=<hex HMAC-SHA256 of the raw body using the bot's secret>

{"event":"lead.created","bot_id":"…","lead":{"id":"…","name":"…","email":"…","message":"…","conversation_id":"…"},"conversation_url":"https://<CLIENT_ORIGIN>/dashboard?bot=…&tab=conversations&conversation=…","created_at":"<ISO timestamp>"}
```

Compute `HMAC-SHA256(secret, rawBody)` and compare it to the signature header in constant time. The dashboard's **Send test notification** button saves the current settings first, then sends a sample email and/or signed webhook (`event: "notification.test"`) and shows per-channel results. If SMTP is unconfigured, the test email reports that it was logged to the server console.

---

## Demo mode and the `/demo` page

- `demo/index.html` is a static fictional **Hearth & Crumb Bakery** site with hero, menu, and contact sections. It loads the widget with `<script src="/widget.js" data-bot-id="hearth-crumb-bakery"></script>` and is served at `GET /demo`.
- With `DEMO_MODE=true`, the server checks for `demo@hearthandcrumb.test` on startup and calls `seedDatabase()` only if the account is missing. In production, `ALLOW_DEMO_SEED=true` is still required or startup exits.
- Demo mode clamps the daily caps to **30 messages per session per day** and **500 messages per bot per day** with `Math.min`, so higher env values cannot raise them. It also lowers `max_tokens` from `600` to `200` in the Claude and OpenAI adapters.
- The seed adds the origins from `PUBLIC_SERVER_URL`, Render's `RENDER_EXTERNAL_URL`, and the local dev origins (`http://localhost:5173`, `http://localhost:4000`, `http://127.0.0.1:5173`, `http://127.0.0.1:4000`) to the demo bot's `allowed_domains`.

## Common commands

Run from the project root:

| Command | What it does |
| --- | --- |
| `npm run install:all` | Install dependencies in `server/`, `widget/`, and `client/`. |
| `npm run seed` | Seed the demo bakery (add `-- --reset` to reset demo data). |
| `npm run build:widget` | Build `widget/dist/widget.js`. |
| `npm run build:client` | Build the dashboard into `client/dist/`. |
| `npm run build` | Build both the widget and the dashboard. |
| `npm run dev:server` | Start Express on `http://localhost:4000` with `--watch`. |
| `npm run dev:client` | Start the Vite dashboard on `http://localhost:5173`. |
| `npm run dev:widget` | Rebuild the widget on changes. |

## Testing and CI

- Run the server test suite from `server/`:

  ```bash
  cd server
  npm test
  ```

  It runs **49 tests** covering auth, tenant isolation, chat streaming and prompt behavior, rate limits, daily caps, URL-import SSRF rules, config validation, and lead notifications (email content/escaping, SMTP fallback, HMAC-signed webhooks, private-address blocking, settings/secret ownership, and non-blocking lead submission). Tests use `AI_PROVIDER=mock`, a temporary SQLite database, and need no API key or SMTP server — notification network calls are stubbed.
- GitHub Actions (`.github/workflows/ci.yml`) runs on Node.js 22: installs server/widget/client dependencies, runs the server tests with `AI_PROVIDER=mock`, builds the widget, and builds the client.
- There are no automated browser/E2E tests for the widget or dashboard; CI builds both bundles.

## Deploy the public portfolio demo (Render + Vercel)

This deploys the public demo:

- **Render** hosts the Express API, built `/widget.js`, the static `/demo` bakery page, and SQLite.
- **Vercel** hosts the React dashboard in `client/`.
- **Demo mode** auto-seeds the `Hearth & Crumb Bakery` account when the database is empty and enforces tight limits.

No secrets belong in the repository. Set every secret in the Render and Vercel dashboards.

### 1. Create the Render backend service

**Option A — Render Blueprint (recommended):**

1. In [Render](https://dashboard.render.com/), choose **New → Blueprint** and connect the `support-bot-builder` repository.
2. `render.yaml` defines a web service named `support-bot-builder-api` with:
   - Build command: `npm --prefix server ci && npm --prefix widget ci && npm --prefix widget run build`
   - Start command: `npm start`
   - Health check path: `/api/health`
3. Keep the service and fill in the environment variables from step 2 when prompted.
4. Deploy and copy the public service URL, e.g. `https://support-bot-builder-api.onrender.com`.

**Option B — manual web service:**

1. In Render choose **New → Web Service** and connect the repository.
2. Runtime: `Node`; root directory: repository root.
3. Build command: `npm --prefix server ci && npm --prefix widget ci && npm --prefix widget run build`
4. Start command: `npm start`
5. Health check path: `/api/health`

**Optional persistent SQLite disk:** without a disk, Render's filesystem is ephemeral, so a deploy or restart can wipe `server/data/support-bot.db`. Demo mode recreates the demo account on startup, so `/demo` still works. To keep conversations, leads, and edits, upgrade to an instance type that supports disks, mount a disk at `/data` (uncomment the `disk:` block in `render.yaml`), and set `DATABASE_PATH=/data/support-bot.db`.

### 2. Set each Render environment variable

In the Render service's **Environment** settings (do not commit these values):

| Variable | Value / instruction |
| --- | --- |
| `NODE_ENV` | `production` |
| `JWT_SECRET` | A fresh random secret of at least 32 characters. Generate one locally with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. Never reuse your local `.env` secret. |
| `AI_PROVIDER` | `claude` or `openai` (recommended for the demo: `claude` with the small/fast default model). |
| `ANTHROPIC_API_KEY` | Dedicated Anthropic key if `AI_PROVIDER=claude`; otherwise unset. |
| `ANTHROPIC_MODEL` | `claude-haiku-5-5` (built-in default if blank). |
| `OPENAI_API_KEY` | Dedicated OpenAI key if `AI_PROVIDER=openai`; otherwise unset. |
| `OPENAI_MODEL` | `gpt-4o-mini` by default; check OpenAI's docs before changing it. |
| `PUBLIC_SERVER_URL` | The Render service URL from step 1, no trailing slash. This origin is added to the seeded bakery bot's allowed domains. |
| `CLIENT_ORIGIN` | The Vercel production URL from step 3, no trailing slash. Multiple origins can be comma-separated. |
| `SMTP_HOST` | Optional SMTP host for lead emails (e.g. `smtp.resend.com`). Leave unset to log notifications to Render logs instead. |
| `SMTP_PORT` | SMTP port, default `587` (`465` for implicit TLS). |
| `SMTP_USER` | SMTP username when required by the provider. |
| `SMTP_PASS` | SMTP password or API key; keep it only in Render's environment variables. |
| `MAIL_FROM` | Sender address for lead emails, e.g. `Support Bot <no-reply@yourdomain.com>`. Required with `SMTP_HOST`. |
| `DEMO_MODE` | `true` — auto-seeds the demo bakery when missing and enforces demo caps. |
| `ALLOW_DEMO_SEED` | `true` — required in production for the demo seed to run. Keep unset/false outside demo deployments. |
| `DATABASE_PATH` | `./data/support-bot.db` (default, ephemeral) or `/data/support-bot.db` with a disk mounted at `/data`. |

Notes:

- Do not set `PORT`; Render injects it.
- `DEMO_MODE=true` enforces 30 messages per session per day, 500 per bot per day, and lower `max_tokens`, even if rate-limit env vars are higher.
- Render provides `RENDER_EXTERNAL_URL` automatically as a seed fallback, but set `PUBLIC_SERVER_URL` explicitly.
- Save the variables, then restart or choose **Manual Deploy → Deploy latest commit** so the first boot uses the final values.
- Lead notifications work in the deployed demo too: configure the `SMTP_*`/`MAIL_FROM` variables for email (or leave them unset to log to Render logs), and optionally set a webhook URL and regenerate its signing secret in the dashboard. See [Lead notifications](#lead-notifications) for the payload, signing header, and test button details.

### 3. Create the Vercel project and set `VITE_API_BASE`

1. In [Vercel](https://vercel.com/), choose **Add New → Project** and import the repository.
2. Configure:
   - **Root Directory:** `client`
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add environment variables:
   - `VITE_API_BASE` = the Render URL from step 1, no trailing slash.
   - `VITE_DEMO_MODE` = `true` (shows the demo notice and credentials on the login page; leave unset/false for non-demo builds).
4. Deploy and copy the production URL, e.g. `https://support-bot-dashboard.vercel.app`.

`client/vercel.json` contains the SPA rewrite `/(.*)` → `/index.html`, so `/login`, `/register`, and `/dashboard` work on refresh. Vite inlines `VITE_API_BASE` at build time, so redeploy after changing it.

### 4. Set `CLIENT_ORIGIN` on Render

1. In Render → **Environment**, set `CLIENT_ORIGIN` to the exact Vercel production URL, no trailing slash. Add custom or fixed preview domains as comma-separated origins.
2. Confirm `PUBLIC_SERVER_URL` matches the exact Render origin used in the browser (including `https://`, no trailing slash).
3. Save and let Render redeploy/restart.

On the first boot with an empty database, the demo seed runs and allows the Render origin. If a persistent database was seeded before `PUBLIC_SERVER_URL` was correct, add the origin under the bot's **Settings → Allowed Website Domains** or clear the database and redeploy.

### 5. Run a smoke test

Replace `<render-url>` with your Render origin.

**Basic endpoints:**

```bash
curl -i https://<render-url>/api/health
curl -i https://<render-url>/demo
curl -i https://<render-url>/widget.js
```

Expected: `/api/health` returns `200` with `"ok": true`; `/demo` returns the Hearth & Crumb HTML; `/widget.js` returns the widget bundle.

**Chat streaming** (include the demo origin because the chat route uses per-bot CORS):

```bash
curl -N -X POST "https://<render-url>/api/chat/hearth-crumb-bakery" \
  -H "Content-Type: application/json" \
  -H "Origin: https://<render-url>" \
  -d '{"sessionId":"smoke-test-1","message":"What are your opening hours?"}'
```

On PowerShell, write the JSON body to `chat.json` and use `--data-binary "@chat.json"` with `curl.exe` to avoid quote stripping.

Expected: `data: {"type":"token",...}` events ending with `data: {"type":"done",...}` and an answer with the seeded hours.

**Dashboard check:**

1. Open the Vercel URL; the login page should show the **Portfolio demo** notice with `demo@hearthandcrumb.test / bakery123` only when `VITE_DEMO_MODE=true`.
2. Click **Fill demo credentials**, sign in, and confirm bots, conversations, leads, and analytics load.
3. Refresh `/dashboard` directly and confirm the SPA rewrite serves the app.
4. Open `https://<render-url>/demo`, open the chat launcher, and send a message.

**Rate-limit 429 check:** demo mode caps at 30 messages per session per day and 500 per bot per day, and the default per-IP limit is 30 per minute. The next message beyond a limit returns HTTP `429`. To test with fewer AI calls, temporarily set `CHAT_DAILY_CAP_PER_SESSION=2` on Render, restart, send three messages in one session, and confirm the third returns `429`; then remove the override and restart.

### 6. Set a spend limit in your AI provider dashboard

Do this **before sharing the public link**. App-level caps reduce abuse; a provider spend limit is the hard backstop.

- **Anthropic:** in the [Anthropic Console](https://console.anthropic.com/) under **Settings → Limits/Billing** (labels vary), set a low monthly spend limit for the workspace (e.g. `$5–$10`), enable alerts if available, and create a dedicated API key for this demo.
- **OpenAI:** in the [OpenAI Platform](https://platform.openai.com/) under **Settings → Billing** or the project's **Limits** page, set a low monthly budget/usage limit (e.g. `$5–$10`), add a usage notification threshold, and create a dedicated project API key.

Keep the key only in Render's environment variables — never in Vercel, `render.yaml`, or tracked files. For a non-demo deployment, set `DEMO_MODE=false` and leave `ALLOW_DEMO_SEED`/`VITE_DEMO_MODE` unset.

### 7. Post-deploy checklist

- [ ] `GET https://<render-url>/api/health` returns `200` with `ok: true` and the expected `aiProvider`.
- [ ] `GET https://<render-url>/demo` returns the Hearth & Crumb Bakery page.
- [ ] `GET https://<render-url>/widget.js` returns `200`.
- [ ] The widget loads on `/demo` without CORS errors and shows "Hearth & Crumb Bakery".
- [ ] Greeting and quick replies load from `/api/widget/hearth-crumb-bakery/config`.
- [ ] A chat message streams and ends with a `done` event; asking about hours returns the seeded hours.
- [ ] An unknown question shows the "Talk to a human" button; reloading restores it from history.
- [ ] The Vercel login page shows demo credentials only when `VITE_DEMO_MODE=true`.
- [ ] Login with `demo@hearthandcrumb.test / bakery123` works and loads the dashboard data.
- [ ] Refreshing `/dashboard` directly serves the app instead of a 404.
- [ ] Dashboard requests pass CORS (`CLIENT_ORIGIN` matches the Vercel origin).
- [ ] Sending beyond a configured cap returns HTTP `429`.
- [ ] A low monthly spend limit and alerts are set in the AI provider dashboard.
- [ ] `DEMO_MODE=true` and `ALLOW_DEMO_SEED=true` are set on Render, and the demo account is recreated after a database reset/restart with ephemeral storage.
