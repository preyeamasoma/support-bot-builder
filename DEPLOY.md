# Deploying the Support Bot Builder Portfolio Demo

This guide deploys the public portfolio demo:

- **Render** hosts the Express API, the built `/widget.js`, the static `/demo` bakery site, and SQLite.
- **Vercel** hosts the React business dashboard in `client/`.
- **Demo mode** automatically seeds the `Hearth & Crumb Bakery` account on startup when the database is empty, and enforces tight usage limits.

No secrets belong in this repository. Set every secret in the Render and Vercel dashboards.

---

## 1. Create the Render backend service

### Option A — Render Blueprint (recommended)

1. Sign in to [Render](https://dashboard.render.com/) and choose **New → Blueprint**.
2. Connect the `support-bot-builder` repository.
3. Render reads `render.yaml` and proposes a web service named `support-bot-builder-api` with:
   - Build command: `npm --prefix server ci && npm --prefix widget ci && npm --prefix widget run build`
   - Start command: `npm start`
   - Health check: `/api/health`
4. Keep the service, then fill in the environment variables when prompted (Step 2).
5. Deploy the service and copy its public URL from the Render dashboard, for example `https://support-bot-builder-api.onrender.com`.

### Option B — Manual Render web service

1. In Render choose **New → Web Service** and connect the repository.
2. Set **Runtime** to `Node`.
3. Leave the root directory as the repository root.
4. Set **Build Command** to:
   ```bash
   npm --prefix server ci && npm --prefix widget ci && npm --prefix widget run build
   ```
5. Set **Start Command** to:
   ```bash
   npm start
   ```
6. Set **Health Check Path** to `/api/health`.
7. Create the service and copy its public URL.

### Optional persistent SQLite disk

Without a disk, Render’s filesystem is ephemeral: a deploy or host restart can wipe `server/data/support-bot.db`. Demo mode handles this by automatically recreating the demo account on startup, so the demo page still works.

If you want conversations, leads, and edits to survive redeploys:

1. Upgrade the Render instance to a paid type that supports persistent disks.
2. Add a disk named `support-bot-data`, mounted at `/data` (1 GB is plenty), or uncomment the `disk:` block in `render.yaml`.
3. Set `DATABASE_PATH=/data/support-bot.db` in Step 2.

---

## 2. Set each Render environment variable

In the Render service, open **Environment** and set the following. Do not commit these values.

| Variable | Value / instruction |
|---|---|
| `NODE_ENV` | `production` |
| `JWT_SECRET` | A fresh random secret of at least 32 characters. Generate one locally with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"` and paste it here. Never reuse your local `.env` secret. |
| `AI_PROVIDER` | `claude` or `openai` (recommended for the public demo: `claude` with the small/fast default model). |
| `ANTHROPIC_API_KEY` | Your dedicated Anthropic API key if `AI_PROVIDER=claude`; otherwise leave blank/unset. |
| `ANTHROPIC_MODEL` | `claude-haiku-5-5` (the built-in default if left blank). |
| `OPENAI_API_KEY` | Your dedicated OpenAI API key if `AI_PROVIDER=openai`; otherwise leave blank/unset. |
| `OPENAI_MODEL` | `gpt-4o-mini` by default; check OpenAI’s docs for the current model name before changing it. |
| `PUBLIC_SERVER_URL` | The Render service URL from Step 1, with no trailing slash, e.g. `https://support-bot-builder-api.onrender.com`. This origin is added to the seeded bakery bot’s allowed domains so the `/demo` page can use the widget. |
| `CLIENT_ORIGIN` | The Vercel production URL from Step 3, with no trailing slash, e.g. `https://support-bot-dashboard.vercel.app`. You can temporarily enter a placeholder and update it in Step 4. Multiple origins can be comma-separated. |
| `SMTP_HOST` | Optional SMTP host for lead notification emails, e.g. `smtp.resend.com` or `smtp.sendgrid.net`. Leave unset to log lead notifications to the Render logs instead. |
| `SMTP_PORT` | SMTP port, default `587` (use `465` for implicit TLS). |
| `SMTP_USER` | SMTP username (if your provider requires authentication). |
| `SMTP_PASS` | SMTP password or API key. Keep it only in Render's environment variables. |
| `MAIL_FROM` | Sender address for lead emails, e.g. `Support Bot <no-reply@yourdomain.com>`. Required with `SMTP_HOST` to enable email delivery. |
| `DEMO_MODE` | `true` — auto-seeds the demo bakery when missing and enforces demo caps. |
| `ALLOW_DEMO_SEED` | `true` — required in production to let the startup demo seed run. Keep this unset/false outside demo deployments. |
| `DATABASE_PATH` | `./data/support-bot.db` (default, ephemeral) or `/data/support-bot.db` if you attached a persistent disk at `/data`. |

Notes:

- Do **not** set `PORT`; Render injects it automatically.
- `DEMO_MODE=true` enforces 30 chat messages per visitor session per day, 500 messages per bot per day, and a lower `max_tokens` value, even if rate-limit env vars are set higher.
- Render also provides `RENDER_EXTERNAL_URL` automatically; the seed uses it as a fallback if `PUBLIC_SERVER_URL` is missing, but set `PUBLIC_SERVER_URL` explicitly.
- Save the environment variables. If the service already deployed before you finished, choose **Manual Deploy → Deploy latest commit** (or restart the service) so the first boot runs with the final values.

### Lead notifications (email and webhooks)

Each bot has a **Lead Notifications** section in the dashboard's **Settings & Preview** tab:

- **Email me new leads** — sends the visitor's name, email, message, and a dashboard conversation link (built from `CLIENT_ORIGIN`) whenever a visitor submits the "Talk to a human" form. The notification address defaults to the owner's login email and can be overridden per bot. If `SMTP_HOST` or `MAIL_FROM` is not set, the server logs the notification to the Render logs instead of failing.
- **Webhook URL** — optional. Lead submissions POST JSON asynchronously (the visitor's response never waits for SMTP or webhook delivery). Redirects are not followed, private/local destinations are blocked using the same DNS/IP validation as URL import, each attempt has a 10-second timeout, and a failed attempt is retried once.
- **Webhook Signing Secret** — generated per bot, visible to the owner, and regenerable from the dashboard (the old secret stops working immediately). Regenerate it before sharing access or if it leaks.
- **Send test notification** — saves the settings and sends a sample email and/or signed webhook, reporting each channel's result inline.

Webhook deliveries use these headers:

| Header | Value |
|---|---|
| `Content-Type` | `application/json` |
| `X-SupportBot-Event` | `lead.created` for real leads, `notification.test` for the dashboard test button |
| `X-SupportBot-Signature` | `sha256=` followed by the hex HMAC-SHA256 of the raw request body using the bot's webhook signing secret |

Example payload:

```json
{
  "event": "lead.created",
  "bot_id": "hearth-crumb-bakery",
  "lead": {
    "id": "…",
    "name": "Jordan Rivera",
    "email": "jordan@example.com",
    "message": "Interested in a custom cake",
    "conversation_id": "…"
  },
  "conversation_url": "https://your-dashboard.vercel.app/dashboard?bot=hearth-crumb-bakery&tab=conversations&conversation=…",
  "created_at": "2026-01-01T12:00:00.000Z"
}
```

Verify deliveries by computing HMAC-SHA256 over the exact raw request body with the bot's secret and comparing it to the header value (use a constant-time comparison). For the test button's webhook, `event` is `notification.test`.

---

## 3. Create the Vercel project and set `VITE_API_BASE`

1. Sign in to [Vercel](https://vercel.com/) and choose **Add New → Project**.
2. Import the `support-bot-builder` repository.
3. Configure the project:
   - **Root Directory**: `client`
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build` (default)
   - **Output Directory**: `dist` (default)
4. Under **Environment Variables**, add:
   - `VITE_API_BASE` = your Render URL from Step 1, with no trailing slash, e.g. `https://support-bot-builder-api.onrender.com`
   - `VITE_DEMO_MODE` = `true` (shows the demo notice and credentials on the login page; leave unset/false for non-demo builds)
5. Click **Deploy**.
6. Copy the production URL Vercel assigns, for example `https://support-bot-dashboard.vercel.app`.

`client/vercel.json` contains the SPA rewrite `/(.*) → /index.html`, so `/login`, `/register`, and `/dashboard` work on refresh. The dashboard reads its API base from `VITE_API_BASE`; because Vite inlines this at build time, redeploy the Vercel project after changing it.

---

## 4. Set `CLIENT_ORIGIN` on Render

1. Go back to the Render service → **Environment**.
2. Set `CLIENT_ORIGIN` to the exact Vercel production URL from Step 3, with no trailing slash:
   ```text
   https://your-project.vercel.app
   ```
   If you use a custom domain or a fixed Vercel preview domain, add it as a comma-separated origin, e.g. `https://your-project.vercel.app,https://demo.yourdomain.com`.
3. Confirm `PUBLIC_SERVER_URL` matches the exact Render origin used in the browser (including `https://` and no trailing slash).
4. Save changes and allow Render to redeploy/restart.

The first boot with an empty database runs the demo seed in demo mode. The seeded `hearth-crumb-bakery` bot allows requests from the Render origin, so the `/demo` page’s widget can reach the API.

If you used a persistent disk and the database was already seeded before `PUBLIC_SERVER_URL` was correct, either update the bakery bot’s **Settings → Allowed Website Domains** in the dashboard to add the Render origin, or clear the database and redeploy so the seed runs again with the correct origin.

---

## 5. Run a smoke test

Replace `<render-url>` with your Render origin and run these from your machine.

### Basic endpoints

```powershell
curl.exe -i https://<render-url>/api/health
curl.exe -i https://<render-url>/demo
curl.exe -i https://<render-url>/widget.js
```

Expected results:

- `/api/health` → `200` with JSON containing `"ok": true`.
- `/demo` → `200` HTML containing the Hearth & Crumb page and `/widget.js`.
- `/widget.js` → `200` JavaScript bundle.

### Chat streaming check

The public chat route uses per-bot CORS, so include the demo page’s origin in the request:

```powershell
curl.exe -i -N -X POST "https://<render-url>/api/chat/hearth-crumb-bakery" `
  -H "Content-Type: application/json" `
  -H "Origin: https://<render-url>" `
  -d "{\"sessionId\":\"smoke-test-1\",\"message\":\"What are your opening hours?\"}"
```

Expected: a stream of `data: {"type":"token",...}` events ending with `data: {"type":"done",...}` and an answer mentioning Tuesday–Friday and weekend hours.

### Dashboard check

1. Open the Vercel URL in a browser.
2. Confirm the login page shows the **Portfolio demo** notice with `demo@hearthandcrumb.test / bakery123` (only when `VITE_DEMO_MODE=true`).
3. Click **Fill demo credentials**, sign in, and confirm the dashboard loads the bakery bot, conversations, leads, and analytics.
4. Refresh `/dashboard` directly and confirm the page still loads (SPA rewrite works).
5. Open `https://<render-url>/demo`, wait for the chat launcher, open it, and send a message.

### Rate-limit 429 check

Demo mode caps chats at 30 messages per session per day and 500 per bot per day, and the default per-IP limit is 30 messages per minute. Sending a 31st message from the same session quickly should return HTTP `429` with a rate/daily-limit error.

To verify with fewer AI calls, temporarily set `CHAT_DAILY_CAP_PER_SESSION=2` on Render, redeploy/restart, send three chat messages in the same session, and confirm the third returns `429`. Then remove the override (or set it back to `30`/leave unset) and restart. You can also verify the per-IP limiter by sending 31 requests quickly from one IP; the 31st returns `429`.

---

## 6. Set a spend limit in your AI provider dashboard

Do this **before sharing the public link**. The app’s demo caps reduce abuse, but a provider-side spend limit is the hard backstop.

### If using Anthropic (Claude)

1. Open the [Anthropic Console](https://console.anthropic.com/) with the account that owns the API key.
2. Go to **Settings → Limits/Billing** (the exact label varies by console version) and set a low monthly spend limit for the workspace, for example `$5–$10` for a portfolio demo.
3. Enable usage/billing alerts at a lower threshold if available.
4. Create a dedicated API key for this demo under **API Keys** and use only that key in Render. Do not reuse a personal or production key.

### If using OpenAI

1. Open the [OpenAI Platform](https://platform.openai.com/) with the account that owns the API key.
2. Go to **Settings → Billing** (or the project’s **Limits** page) and set a low monthly budget / usage limit for the organization or project, for example `$5–$10`.
3. Add a usage notification threshold.
4. Create a dedicated project API key for this demo and use only that key in Render.

Keep the key only in Render’s environment variables — never in Vercel, `render.yaml`, or tracked files.

---

## 7. Post-deploy verification checklist

- [ ] `GET https://<render-url>/api/health` returns `200` with `ok: true` and the expected `aiProvider`.
- [ ] `GET https://<render-url>/demo` returns the Hearth & Crumb Bakery page.
- [ ] `GET https://<render-url>/widget.js` returns the widget bundle with `200`.
- [ ] The widget loads on `/demo` with no CORS errors and shows the “Hearth & Crumb Bakery” assistant.
- [ ] The widget greeting and quick replies load from `/api/widget/hearth-crumb-bakery/config`.
- [ ] Sending a chat message streams a reply and ends with a `done` event; asking about hours returns the seeded hours.
- [ ] An unknown question produces the “Talk to a human” inline button; reloading the page restores it from history.
- [ ] The Vercel login page shows the demo credentials notice only when `VITE_DEMO_MODE=true`.
- [ ] Login with `demo@hearthandcrumb.test / bakery123` works and the dashboard loads bots, conversations, leads, and analytics.
- [ ] Refreshing `/dashboard` directly on Vercel serves the app instead of a 404.
- [ ] Dashboard requests are not blocked by CORS (`CLIENT_ORIGIN` matches the Vercel origin).
- [ ] Sending beyond the configured cap returns HTTP `429`.
- [ ] A low monthly spend limit and alert are configured in the AI provider dashboard.
- [ ] `DEMO_MODE=true` and `ALLOW_DEMO_SEED=true` are set on Render, and the demo account is recreated after a database reset/restart with ephemeral storage.
- [ ] Dashboard → Settings & Preview → **Send test notification** reports a console fallback (`SMTP_HOST`/`MAIL_FROM` unset) or a sent email (SMTP configured).
- [ ] If a webhook URL is configured, it receives a signed `lead.created` payload and rejects private/local URLs; a real lead's notification arrives after submission without delaying the visitor.
