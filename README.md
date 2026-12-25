[![CI](https://github.com/preyeamasoma/support-bot-builder/actions/workflows/ci.yml/badge.svg)](https://github.com/preyeamasoma/support-bot-builder/actions/workflows/ci.yml)

# Support Bot Builder

An embeddable AI customer-support chat widget with a small-business dashboard that grounds answers in the business's own info and FAQs.

## Live demo

| Destination | Link |
| --- | --- |
| Bakery demo page (embeds the live widget) | `[DEMO_URL]` |
| Business dashboard | `[DASHBOARD_URL]` |

**Demo dashboard login:** `demo@hearthandcrumb.test` / `bakery123`

The demo runs with `DEMO_MODE=true` and the seeded fictional **Hearth & Crumb Bakery** bot (`hearth-crumb-bakery`). These credentials are demo-only.

## The problem

Small businesses often answer the same questions by hand and cannot staff a support team around the clock. Support Bot Builder gives them a chat assistant grounded in their own business details and FAQs, plus a dashboard to review conversations, fix unanswered questions, and capture handoff requests. It is aimed at independent shops and service businesses that want a lightweight support channel without hiring a support team.

## Screenshots

> **Placeholders — none of the screenshot files exist in the repository yet.** Each row marks the expected path under `docs/screenshots/`. Add the PNG and uncomment its image line below to display it.

| Preview | Expected file | What it should show | Status |
| --- | --- | --- | --- |
| Widget chat | `docs/screenshots/widget-chat.png` | Shadow DOM chat panel with a streamed answer and quick replies | **Placeholder — file missing** |
| Dashboard overview | `docs/screenshots/dashboard-overview.png` | Settings tab with bot configuration and live widget preview | **Placeholder — file missing** |
| Knowledge base | `docs/screenshots/knowledge-base.png` | Business info, URL import, and FAQ editor | **Placeholder — file missing** |
| Unanswered to FAQ | `docs/screenshots/unanswered-to-faq.png` | Grouped unanswered questions and the add-FAQ form | **Placeholder — file missing** |
| Leads | `docs/screenshots/leads.png` | Captured "Talk to a human" requests | **Placeholder — file missing** |

<!-- Uncomment these embeds once the PNG files are added:
![Widget chat with a streamed answer and quick replies](docs/screenshots/widget-chat.png)
![Dashboard settings with live widget preview](docs/screenshots/dashboard-overview.png)
![Knowledge base editor with business info and FAQs](docs/screenshots/knowledge-base.png)
![Unanswered question being converted into an FAQ](docs/screenshots/unanswered-to-faq.png)
![Captured human handoff leads](docs/screenshots/leads.png)
-->

## Features

**Chat widget**
- Embeds on any site with one `<script>` tag: `<script src="https://your-api.example.com/widget.js" data-bot-id="YOUR_BOT_ID" async></script>` (optional `data-api-base` overrides the API origin).
- Renders in a Shadow DOM with a responsive panel (mobile breakpoint at 480px), launcher button, and per-bot branding: business name, logo URL, brand color, and greeting.
- Streams replies token by token over SSE, shows configurable quick replies, and supports a "Talk to a human" form that submits a lead. Asking for a human opens the lead form automatically.
- Keeps a random visitor session ID in `localStorage` and restores the conversation transcript, including unanswered flags, from the server on return.
- Keyboard and screen-reader basics: dialog role/label, `aria-live` messages, visible focus styles, and Escape to close and return focus to the launcher.

**AI answers and knowledge base**
- Grounded system prompt built from core business facts, free-text business info, and FAQs, with three tone options (`friendly`, `professional`, `casual`) and rules for multi-part questions, severe allergies, live status, and explicit "we don't offer" answers.
- Optional comma-separated FAQ `keywords` (alternative wordings) are stored via the FAQ API and dashboard editor, shown in the prompt, and used during retrieval.
- Shared lexical matcher (`server/ai/matcher.js`) normalizes slang and abbreviations, expands synonyms, applies light stemming, tolerates small typos (1 edit for 5+ letters, 2 for 9+), weights keyword/question/answer fields with IDF, and returns a 0–1 confidence.
- Knowledge budget: `KB_FULL_CONTEXT_CHARS` (default 24,000 characters) sends the whole knowledge base when it fits; above the budget, pinned core facts plus the top 10 matcher items are sent. Core facts cover the name, summary, and blocks mentioning hours/open/closed, address/location/directions, phone, email, contact, or website.
- Deterministic intent shortcuts (`server/ai/intents.js`) handle greetings, thanks/goodbye, human requests, off-topic questions when FAQ match confidence is below `0.38`, prompt injection, and abusive messages before any AI call.
- Provider factory for `claude`, `openai`, and an offline `mock` adapter that uses the shared matcher without an API key.
- If the model cannot answer from the provided knowledge, it appends the internal `[[UNANSWERED]]` marker; the server strips it from the stream and marks the assistant message as unanswered.
- URL import fetches a public text page, strips scripts/styles/tags, and appends up to 6,000 extracted characters to Business Info (not auto-saved).
- FAQ add, edit, and delete in the dashboard.

**Dashboard**
- Email/password registration and login with bcrypt hashes and 7-day JWTs; create and edit multiple bots per account.
- Tabs for Settings & Preview, Knowledge Base, Embed Code, Conversations, Unanswered, Leads, and Analytics.
- Live widget preview mounts the real `/widget.js` bundle inline and reflects unsaved settings.
- Embed Code tab shows the script tag with a copy button.
- Conversations tab lists sessions with message and unanswered counts and shows full transcripts.
- Unanswered tab groups similar unresolved questions by token overlap and lets the owner save an FAQ answer that resolves all matching messages in one action.
- Leads tab lists handoff requests with name, email, message, and submission time.
- Analytics shows total conversations, total messages, unanswered count, leads count, messages per day for the last 14 days, and top visitor topics from stored deterministic `messages.intent` tags (no extra AI calls).
- Optional demo notice and "Fill demo credentials" button on the login page when built with `VITE_DEMO_MODE=true`; API base comes from `VITE_API_BASE`.

**Demo and deployment**
- `GET /demo` serves the Hearth & Crumb Bakery demo page, which embeds `/widget.js`.
- `DEMO_MODE=true` auto-seeds the demo account on startup when it is missing, clamps daily caps to 30 messages per session and 500 per bot, and lowers `max_tokens` to 200. Seeding in production still requires `ALLOW_DEMO_SEED=true`.
- `GET /api/health` returns server status and the configured AI provider.
- `render.yaml` (Render backend) and `client/vercel.json` (Vercel SPA rewrite) are included, with step-by-step instructions in [docs/SETUP.md](docs/SETUP.md).

## Architecture

```mermaid
flowchart LR
  Visitor[Visitor browser] -->|script tag /widget.js| Widget[Vanilla JS widget in Shadow DOM]
  Owner[Business owner] -->|JWT| Dashboard[React dashboard]
  Widget -->|config, history, SSE chat, leads| API[Express API]
  Dashboard -->|REST /api/auth and /api/bots| API
  API --> DB[(SQLite via better-sqlite3)]
  API --> AI[AI adapter layer]
  AI --> Claude[Claude]
  AI --> OpenAI[OpenAI]
  AI --> Mock[Offline mock]
  API -->|serves /widget.js and /demo| Visitor
```

**Widget.** `widget/` is standalone vanilla JavaScript bundled by Vite in IIFE mode to `widget/dist/widget.js`, which the server serves at `/widget.js`. `widget/src/main.js` reads `data-bot-id` and `data-api-base` from its script tag, mounts the host element, and exposes `window.SupportBotWidget.mountSupportWidget` (also used by the dashboard preview). `widget/src/ui.js` builds the panel inside an open Shadow DOM, fetches public config, renders quick replies and messages, parses the SSE stream, restores history, and handles the lead form. `widget/src/api.js` wraps the public widget endpoints.

**API server.** `server/` is an Express (ESM) app. `server/index.js` mounts `/api/auth` (register, login, me), `/api/bots` (bot/FAQ CRUD, URL import, conversations, leads, unanswered questions, analytics), and public `/api` routes (`/api/widget/:botId/config`, `/api/chat/:botId/history`, SSE `POST /api/chat/:botId`, `/api/widget/:botId/leads`), plus `/api/health`, `/widget.js`, and `/demo`. SQLite is initialized from `server/db/schema.sql` on startup with WAL mode and foreign keys; `server/db/seed.js` seeds the demo owner and bakery.

**Dashboard.** `client/` is React 19 with Vite, React Router, and Tailwind CSS. JWTs are kept in `localStorage` and attached as Bearer tokens; all API calls go through `client/src/api/client.js`, which prefixes `VITE_API_BASE`. `DashboardPage.jsx` switches between the settings, knowledge, embed, conversations, unanswered, leads, and analytics views. `client/vercel.json` rewrites all paths to `/index.html` for client-side routing.

**AI adapter layer.** `server/ai/provider.js` selects an adapter from `AI_PROVIDER`. The Claude and OpenAI adapters stream SDK responses and expose the same `streamChat({ systemPrompt, messages, onToken, signal })` shape; the mock adapter streams shared-matcher answers offline for tests and key-free demos. `server/ai/matcher.js` powers retrieval and mock matching; `server/ai/intents.js` provides deterministic intent patterns and the low-confidence gate; `server/ai/promptBuilder.js` builds the grounded system prompt and selects knowledge under the character budget; `server/routes/chat.js` runs intent shortcuts, streams replies, tags visitor topics, strips markers, persists messages, and handles disconnects.

## Engineering decisions

- **Shadow DOM for isolation.** The widget attaches an open Shadow DOM and injects its own stylesheet inside it, so aggressive host-page CSS cannot break the widget and widget styles do not leak onto the host page. The included `widget/index.html` is a deliberate isolation test with hostile global CSS.
- **SSE streaming over polling.** `POST /api/chat/:botId` returns `text/event-stream` events (`token`, `done`, `error`) and disables proxy buffering with `X-Accel-Buffering: no`. An `AbortController` cancels the provider call when the client disconnects, and a tail buffer keeps the internal `[[UNANSWERED]]` marker from leaking mid-stream.
- **Per-bot domain allowlist.** Each bot stores `allowed_domains`; the public widget and chat routes check the request `Origin` (falling back to `Referer`) and allow exact origins, hostnames, `*.domain` wildcards, or `*`, plus the dashboard `CLIENT_ORIGIN` for the live preview. Requests without `Origin`/`Referer` are rejected when the bot has domains configured. This is a browser-side deterrent, not authentication.
- **Rate limits and daily caps.** `express-rate-limit` enforces per-IP limits (default 30/min) and per-bot+IP limits (default 200/min) so one visitor cannot lock out others. In-memory counters cap daily messages per session (default 100) and per bot (default 2,000), reset on UTC day rollover. Demo mode clamps those caps to 30 and 500 and drops `max_tokens` from 600 to 200. Auth endpoints have their own per-IP limit (14 attempts per 15 minutes by default). Message input is capped at 1,500 characters and JSON bodies at 256 KB.
- **SSRF protection on URL import.** Import accepts only `http:`/`https:`, rejects `localhost`, `.localhost`, `.local`, `.internal`, and private/reserved IPv4 and IPv6 ranges (including loopback, link-local, RFC 1918, CGNAT, documentation, multicast, IPv6 unique-local, IPv4-mapped, Teredo, 6to4, and NAT64), resolves DNS and rejects any private address, follows redirects manually (max 3) with full revalidation on every hop, times out at 10 seconds, accepts only `text/*`, reads at most 512 KB, and keeps 6,000 extracted characters.
- **Tenant isolation checks.** Bot, FAQ, conversation, lead, unanswered, and analytics routes sit behind JWT auth. Every lookup goes through `getOwnedBot(botId, userId)` or an equivalent `bot_id`/ownership check and returns `404` for another user's bot; FAQ edits, conversation lookups, unanswered resolution, and analytics all scope their SQL to the owned bot.
- **Provider adapter pattern.** Claude, OpenAI, and mock share one streaming adapter contract behind `getAIProvider()`. The mock adapter parses the prompt's FAQ and knowledge sections and streams shared-matcher results in chunks, so the full API and test suite run offline with no API key; switching to a real provider is an env change plus an API key. Deterministic intent shortcuts run in the chat route for every provider.
- **Lexical matching, not embeddings.** The shared matcher is fully offline and deterministic: it normalizes slang/abbreviations, expands a small synonym map alongside original stems, light-stems plurals/endings, allows small edit distances, weights fields by IDF, and adds a phrase bonus. Its 0–1 confidence gates off-topic routing. Measured offline on the demo set, the target FAQ is in the top 3 for 91.2% of A/N questions and 87.7% of H questions stay below the 0.38 confidence threshold; `server/test/retrieval.test.mjs` enforces floors just under those rates.
- **Prompt structure and injection mitigation.** The system prompt places strict, non-negotiable grounding rules before three tagged sections (`<core_facts>`, `<business_knowledge>`, `<faqs>`). It tells the model to answer only from those facts, ask one clarifying question when ambiguous, mirror the visitor's language, append `[[UNANSWERED]]` when knowledge is missing, and handle multi-part, allergy, live-status, and explicit "not offered" questions carefully. Business text is stripped of reserved section tags, visitor messages are treated as untrusted data, and history is filtered to `user`/`assistant` roles, trimmed, and capped at 20 recent messages. These are mitigations, not a guarantee against prompt injection.
- **SQLite for the MVP, Postgres later.** `better-sqlite3` needs no external service, keeps local setup and demo deployment to one file, and suits a single-instance MVP. The connection lives behind `getDb()`, but SQL is currently written directly in route handlers and `server/db/`, so a Postgres move means porting those queries to `pg` (or an ORM), making handlers async, and moving rate-limit/daily-cap counters to a shared store for multiple instances.

## Security notes

**What is protected**

- Passwords are hashed with bcrypt (cost 10); login and register are rate-limited; login returns the same generic error for unknown emails and wrong passwords. JWTs expire in 7 days.
- In production (`NODE_ENV=production`), startup refuses a missing `JWT_SECRET`, one shorter than 32 characters, or the dev/example placeholder.
- Dashboard CORS only allows origins in `CLIENT_ORIGIN` in production, and all owner APIs require a valid Bearer JWT with ownership checks.
- The public config endpoint returns only the bot ID, business name, description, greeting, brand color, logo URL, and quick replies — not business info, allowed domains, or prompts. Public widget, chat, history, and lead routes require an allowed origin (or no configured domains); chat and lead submissions are rate-limited.
- URL import is guarded by the SSRF controls above. `.env` files and SQLite data are gitignored; no secrets are hardcoded.
- Production seeding is blocked unless `ALLOW_DEMO_SEED=true`. The internal `[[UNANSWERED]]` marker is stripped before tokens reach visitors.

**Known limits**

- Per-bot domain allowlists are browser-enforced via `Origin`/`Referer`; non-browser clients can spoof these headers. Rate limits, daily caps, and provider spend limits are the actual abuse backstop.
- Rate-limit and daily-cap counters are in memory: they reset on restart and are not shared across multiple server instances. `PUBLIC_SERVER_URL`/`CLIENT_ORIGIN` are CORS allowlists, not access control.
- URL import validates DNS before fetching but does not pin the resolved IP to the fetch, so DNS rebinding is a residual risk. It imports one text page only — no PDFs, JavaScript-rendered pages, or multi-page crawling.
- `/api/chat/:botId/history` returns a transcript to anyone who knows both the public bot ID and the visitor's session ID; session IDs are client-generated UUIDs stored in `localStorage`.
- Public widget endpoints and the demo login are intentionally unauthenticated/shareable. No email verification, password reset, MFA, team roles, audit logs, billing, or conversation/lead deletion UI is implemented.
- Prompt-injection defenses reduce risk but cannot guarantee model behavior; visitor conversations and business knowledge are sent to the selected AI provider, with no PII redaction.
- The SQLite database is single-node with no built-in backup. On hosts with ephemeral disks, data resets on redeploy; demo mode re-seeds, but real deployments need a persistent disk or Postgres.
- The mock provider is deterministic keyword matching, not a general-purpose model. Automated tests cover the server API only; there are no browser/E2E tests for the widget or dashboard.
- The widget and dashboard UI are English-only; the prompt asks real models to reply in the visitor's language, but the mock provider and UI strings are not localized.

## Tech stack

- **Backend:** Node.js 22 (CI), Express 4 (ESM), `better-sqlite3`, `jsonwebtoken`, `bcryptjs`, `express-rate-limit`, `cors`, `dotenv`, `uuid`, `@anthropic-ai/sdk`, `openai`.
- **Widget:** vanilla JavaScript, Vite 6 (IIFE bundle), Shadow DOM, `fetch` + `ReadableStream` SSE parsing.
- **Dashboard:** React 19, React Router 7, Vite 6, Tailwind CSS 3.
- **Testing and CI:** Node's built-in test runner (`node --test`) + Supertest; GitHub Actions on Node 22 runs server tests and builds the widget and client.
- **Deployment:** Render (`render.yaml`), Vercel (`client/vercel.json`), SQLite file or optional persistent disk.

## Roadmap

- **Postgres and shared limits:** port queries from `better-sqlite3` to Postgres, add pooling/migrations, and move rate-limit and daily-cap counters to a shared store (e.g. Redis or Postgres) for multi-instance scaling.
- **Lead notifications:** send email, webhook, or Slack alerts when a visitor submits a "Talk to a human" request; currently leads are stored and listed only.
- **Deeper analytics:** the current analytics view covers totals, a 14-day message chart, and top deterministic topics; add origin/page breakdown, response and resolution metrics, unanswered trends, and CSV export.
- **Richer knowledge ingestion:** PDF upload, multi-page crawling, embeddings/vector retrieval for large knowledge bases, and deduplication. Today URL import handles one text page up to 6,000 characters and retrieval is lexical matching, not embeddings.
- **Billing and plans:** Stripe subscriptions, per-plan message quotas, and usage enforcement.
- **White-label and asset uploads:** custom domains, logo upload to object storage (S3/R2), and cached widget delivery.
- **Localization:** the system prompt already asks real models to answer in the visitor's language; localize widget/dashboard strings and add multilingual tests and mock answers.
- **Account and data controls:** email verification, password reset, MFA, team roles, audit logs, and conversation/lead export or deletion.
- **Security hardening and E2E tests:** pin validated DNS addresses for URL import, add Playwright coverage for Shadow DOM rendering, SSE streaming, CORS, and dashboard flows, and add widget/dashboard unit tests.

## Running locally, testing, and license

```bash
npm run install:all
cp .env.example .env   # set JWT_SECRET and AI_PROVIDER (claude, openai, or mock)
npm run seed            # or: cd server && npm run seed -- --reset (refresh demo FAQ keywords)
npm run build:widget
npm run dev:server     # API, /widget.js, and /demo on http://localhost:4000 by default
npm run dev:client     # dashboard on http://localhost:5173
```

See **[docs/SETUP.md](docs/SETUP.md)** for the full guide: environment variables, port/proxy notes, demo mode, the Render + Vercel deployment steps, and the post-deploy checklist.

**Evaluation:** from `server/`, `npm run eval` runs the offline bakery demo eval (mock provider, skips the 10 live-only questions) and writes `docs/eval/report.md` with pass rates by type/category/style and failures by intent. `npm run eval -- --live --limit 40 --yes` runs a paid live-provider sample and requires a configured API key; tell the user before running it.

**Testing:** from `server/`, run `npm test` — 67 server tests run with the mock provider and a temporary SQLite database, including matcher, retrieval-threshold, knowledge-budget, and intent-routing coverage. CI also builds the widget and dashboard.

**License:** MIT © 2026 preyeamasoma. See [LICENSE](LICENSE).
