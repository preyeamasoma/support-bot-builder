# Support Bot Builder — Interview Walkthrough

How to explain the codebase without notes: one message end to end, the prompt/marker/FAQ loop, auth and ownership, abuse controls, likely interview questions, and honest weak spots. Line numbers refer to the current working tree and may drift as files change.

## 1. One chat message, start to finish

### Before the visitor types

1. The host page loads `/widget.js` (for example `demo/index.html`, served at `/demo` by `server/index.js:74-77`). `server/index.js:58-71` serves `widget/dist/widget.js` with `Access-Control-Allow-Origin: *` so any site can load the script.
2. `widget/src/main.js` runs `autoBootstrap()` (`:3-40`). It finds the script tag (`:6-8`), reads `data-bot-id` (`:12`) and resolves `apiBase` from `data-api-base` or the script URL's origin (`:15-23`), then calls `mountSupportWidget()` (`:25-30`).
3. `widget/src/ui.js` `mountSupportWidget()` (`:35-420`) creates a host element and attaches an open Shadow DOM (`:43-48`), fetches public bot config through `fetchWidgetConfig()` (`:60-65`, defined in `widget/src/api.js:1-8`), applies `buildStyles()` from `widget/src/styles.js:1-485` (`ui.js:69-71`), and builds the launcher, panel, input form, quick replies, and handoff form (`ui.js:83-189`).
4. It gets or creates a visitor session ID via `getOrCreateSessionId()` (`widget/src/ui.js:9-24`) and restores prior messages with `fetchChatHistory()` (`widget/src/api.js:10-15`, called at `ui.js:392-404`). `GET /api/chat/:botId/history` is handled in `server/routes/chat.js:51-76`. Initial render is `renderMessages()` (`widget/src/ui.js:212-255`) and `renderQuickReplies()` (`:191-210`).

### The message journey, in call order

1. **Visitor submits the widget form — `widget/src/ui.js`.**
   Pressing Enter or clicking Send fires the `formEl` submit listener (`:387-390`), which calls `handleSend(inputEl.value)` (`:341-385`). Quick-reply chips call the same `handleSend()` (`:205-207`).
   `handleSend()` trims input and ignores empty input or a send already in flight (`:342-343`), disables the send button (`:345-347`), appends the user message and a pending assistant message (`:349-351`), and calls `renderMessages()` (`:352`). `renderMessages()` draws the greeting, existing messages, typing dots for a pending empty assistant message (`:231-235`), and the quick replies (`:254`).

2. **Widget opens the stream — `widget/src/api.js`.**
   `streamChatMessage()` (`:17-71`) calls `fetch()` with `POST ${apiBase}/api/chat/${encodeURIComponent(botId)}`, JSON body `{ sessionId, message }`, and `Content-Type: application/json` (`:26-30`). For a cross-origin request, the browser first sends an `OPTIONS` preflight; for the same-origin `/demo` page it can skip preflight.
   It rejects non-2xx responses by throwing (`:32-35`), then reads `res.body.getReader()` (`:37`), decodes chunks with `TextDecoder` (`:38`), splits SSE frames on blank lines (`:45-53`), parses the `data:` line as JSON (`:55-60`), and dispatches `token` → `onToken`, `done` → `onDone`, `error` → `onError` (`:62-68`).

3. **Express accepts the request — `server/index.js`.**
   `app.use(express.json({ limit: '256kb' }))` parses JSON bodies (`server/index.js:33`). `app.use('/api', chatRoutes)` mounts the public chat router (`:56`). `app.set('trust proxy', 1)` (`:16-17`) makes `req.ip` use the first proxy's `X-Forwarded-For` value and matters for IP-based rate limiting.
   In `server/routes/chat.js`, `router.options('/chat/:botId', botCorsMiddleware)` (`:22`) and `router.post('/chat/:botId', botCorsMiddleware, chatIpRateLimiter, chatBotRateLimiter, chatDailyCapLimiter, handler)` (`:83-89`) define the chain. No JWT or `requireAuth` runs on public chat; the middleware chain is CORS check → IP limit → bot+IP limit → daily caps → handler.

4. **Per-bot origin check — `server/middleware/botCors.js`.**
   `botCorsMiddleware()` (`:43-106`) loads the bot's `id` and `allowed_domains` from SQLite (`:51-52`), parses the JSON (`:57`), and determines the request origin from `Origin`, falling back to the origin parsed from `Referer` (`:60-69`). If neither exists and the bot has configured domains, it returns `403` (`:73-80`). Otherwise it matches the origin against `config.clientOrigins` plus the bot's domains (`:82-83`) using `normalizeOriginMatch()` (`:4-32`). If rejected it returns `403` (or an empty `403` for `OPTIONS`, `:85-92`). If allowed it sets CORS response headers (`:94-99`), answers `OPTIONS` with `204` (`:101-103`), or calls `next()` (`:105`).

5. **Rate limits and daily caps — `server/middleware/rateLimit.js`.**
   In order, the request passes:
   - `chatIpRateLimiter` (`:4-12`), attached at `chat.js:86`;
   - `chatBotRateLimiter` (`:14-24`), keyed by `bot:${botId}:ip:${req.ip}` (`:20`), attached at `chat.js:87`;
   - `chatDailyCapLimiter` (`:47-73`), attached at `chat.js:88`, which checks/increments UTC-day counters and returns `429` on a daily cap (`:59-68`).
   Details and limits of each are in section 4.

6. **Validate input, load the bot, and classify the message — `server/routes/chat.js`.**
   The handler reads `sessionId` trimmed/sliced to 120 chars and `message` trimmed. It rejects a missing session ID or empty/over-1,500-character message with `400` (limit constant `MAX_MESSAGE_LENGTH`). It calls `getDb()` (singleton setup in `server/db/index.js`, tables in `server/db/schema.sql`), loads the bot (`404` if missing), converts the row with `serializeBot()`, and loads FAQs with `id, question, answer, keywords` ordered by `sort_order`.
   It then runs the shared matcher (`matchItems(userMessage, faqs, { limit: 3 })`) to get the top confidence and calls `detectIntent(userMessage, { matchConfidence })` from `server/ai/intents.js`. The stored `messageTopic` is the detected intent when it is not `faq`, else the matched FAQ id when confidence is at least `LOW_MATCH_CONFIDENCE` (`0.38`), else `faq`.

7. **Find or create the conversation and save the user message — `server/routes/chat.js`.**
   It looks up a conversation by `(bot_id, visitor_session_id)`. If none exists, it creates a UUID conversation with the request `Origin` header. It inserts the visitor message with `role = 'user'`, `intent = messageTopic`, `is_unanswered = 0`, and touches `conversations.updated_at`. Tables and idempotent column migrations for `faqs.keywords` and `messages.intent` live in `server/db/schema.sql` and `server/db/index.js`.

8. **Assemble safe history and the grounded prompt — `server/routes/chat.js`.**
   It selects the 20 most recent messages for the conversation, including the just-inserted user message, and passes them to `sanitizeMessages(recentRows, 20)` from `server/ai/promptBuilder.js`. For FAQ-intent messages it calls `buildSystemPrompt(bot, faqs, { query: userMessage })`. Prompt construction is detailed in section 2.

9. **Start the SSE response and wire cancellation — `server/routes/chat.js`.**
   It sets `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-cache, no-transform`, `Connection: keep-alive`, and `X-Accel-Buffering: no`, then flushes headers. It creates an `AbortController` and aborts it if the request closes before the response ends. `sendSse()` writes each payload as `data: ${JSON.stringify(payload)}\n\n`.

10. **Run deterministic shortcuts, otherwise select the AI provider and stream tokens — `server/routes/chat.js`.**
    If `detectedIntent.intent !== 'faq'`, the handler builds a static reply with `buildIntentReply()` (`greeting`, `thanks_goodbye`, `human_request`, `prompt_injection`, `abusive`, or `off_topic`), streams it as SSE token events, stores the assistant message with `is_unanswered = 0`, and ends with a `done` event. No AI call is made. A `human_request` done event also includes `showLeadForm: true`.
    For FAQ-intent messages the marker tail buffer is initialized with `MARKER_LEN = UNANSWERED_MARKER.length`. `getAIProvider()` (factory in `server/ai/provider.js`) chooses an adapter from `config.aiProvider`: `claude`/`anthropic` → `createClaudeAdapter()` (`server/ai/claude.js`), `openai` → `createOpenAIAdapter()` (`server/ai/openai.js`), `mock` → `createMockAdapter()` (`server/ai/mock.js`). The handler awaits `provider.streamChat({ systemPrompt, messages: sanitizedHistory, signal, onToken })`.
    - **Claude:** `streamChat()` (`server/ai/claude.js:13-30`) calls `client.messages.stream()` with model, `max_tokens: config.maxTokens`, temperature `0.2`, the system prompt, and mapped messages (`:14-23`), then forwards `text_delta` chunks to `onToken()` (`:25-29`).
    - **OpenAI:** `streamChat()` (`server/ai/openai.js:13-34`) calls `client.chat.completions.create()` with `stream: true`, `max_tokens: config.maxTokens`, temperature `0.2`, and a `system` message followed by history (`:14-26`), then forwards delta content to `onToken()` (`:28-33`).
    - **Mock:** `streamChat()` (`server/ai/mock.js`) finds the last user message, extracts the business name from the prompt, checks the shared `isPromptInjection()` helper plus greeting/thanks regexes, parses `<faqs>` (including optional `Keywords:` lines), `<core_facts>`, and `<business_knowledge>` from the prompt, scores FAQs and info lines with the shared matcher (`server/ai/matcher.js`), streams the reply split on whitespace with a 15 ms delay, and stops if `signal.aborted`. If nothing matches, it uses a fallback message ending in `[[UNANSWERED]]`.
    Each `onToken(chunk)` callback (`server/routes/chat.js:172-183`) appends the chunk to `fullRawResponse` and `tailBuffer`. When `tailBuffer` exceeds the marker length, it emits everything except the last `MARKER_LEN` characters as a `token` SSE event (`:176-182`).

11. **Each streamed token reaches the bubble — `widget/src/api.js` and `widget/src/ui.js`.**
    `streamChatMessage()` sees each SSE `token` and calls `onToken(event.text)` (`widget/src/api.js:62-63`). In `handleSend()`, `onToken` marks the assistant message as no longer pending, appends the token to its content, and calls `updateActiveAssistantBubble()` (`widget/src/ui.js:360-364`; `:259-266`). That fast path updates only the active assistant bubble's `textContent` and scroll position instead of rerendering the whole thread (`:257-266`).

12. **Finish the stream, decide "unanswered," save the reply, and send `done` — `server/routes/chat.js:186-210`.**
    Once `streamChat()` resolves, the handler checks whether the full raw response contains `[[UNANSWERED]]` (`:186`), strips markers from the remaining tail and emits any clean tail text (`:187-190`), strips all markers from the full response to get stored content (`:192`), and if non-empty inserts the assistant message with `is_unanswered` set to `1` or `0` (`:195-202`) and updates the conversation timestamp. It then emits `data: {"type":"done","conversationId":...,"messageId":...,"unanswered":...}` (`:204-209`) and ends the response (`:210`).

13. **Widget closes out the turn — `widget/src/api.js` → `widget/src/ui.js`.**
    `onDone(meta)` clears the pending state, sets `assistantMsg.unanswered = Boolean(meta?.unanswered)`, rerenders, and opens the handoff form when `meta?.showLeadForm` is true (the deterministic `human_request` shortcut). `renderMessages()` adds the inline **"Talk to a human →"** button under any unanswered assistant bubble. The `finally` block clears `isStreaming`, re-enables the send button, and refocuses the input.

### Failure and cancellation paths

- Non-2xx chat response: `streamChatMessage()` throws with the server JSON error (`widget/src/api.js`); `handleSend()` catches it and shows the error text in the assistant bubble (`widget/src/ui.js`).
- Provider error after streaming starts: `chat.js` logs it and sends `data: {"type":"error","error":"Sorry, something went wrong. Please try again."}`; widget `onError` writes the message into the assistant bubble.
- Client disconnect: `chat.js` aborts the `AbortController`; the adapters pass that signal to the SDK (`server/ai/claude.js`, `server/ai/openai.js`), the mock checks `signal.aborted` per word (`server/ai/mock.js`), and the aborted request ends silently.

### Deterministic intents, topic tags, and top topics

- `server/ai/intents.js` keeps all shortcut patterns in one file. `detectIntent()` checks in order: prompt injection, abusive, human request (skipping "are you a human/AI?" questions so they fall through to AI), off-topic (only when FAQ match confidence is below `LOW_MATCH_CONFIDENCE = 0.38`), greeting, thanks/goodbye, then `faq`.
- The chat route runs these shortcuts before any provider call, streams static replies over SSE, and emits `done` with `showLeadForm: true` for human requests. `server/test/intents.test.mjs` covers detection, SSE replies, topic tags, lead-form flags, and analytics.
- Every visitor message stores its topic in nullable `messages.intent`: a shortcut intent, the matched FAQ id when confident enough, or `faq`. `GET /api/bots/:botId/analytics` groups those stored tags (joining `faqs` for readable labels) and returns `topTopics` (`topic`, `label`, `count`); `client/src/components/AnalyticsView.jsx` renders the top topics with no extra AI calls.

## 2. Prompt construction, the unanswered marker, and turning unknowns into FAQs

### How `promptBuilder.js` builds the system prompt

`buildSystemPrompt(bot, faqs, options)` is in `server/ai/promptBuilder.js:142-189`; helpers are in the same file.

1. **Tone guidance** comes from `TONE_GUIDANCE` (`:1-5`): `friendly`, `professional`, or `casual`; unknown values fall back to friendly (`:143`).
2. **Reserved-tag neutralization:** `SECTION_TAG_RE` matches opening or closing `core_facts`, `business_knowledge`, or `faqs` tags (`:9-12`), and `neutralizeSectionTags()` escapes their `<` and `>` (`:14-18`). It is applied to the business name, description, FAQ questions/answers, and info text (`:151`, `:157`, `:161-162`, `:176`, `:180`, `:185`), so imported text cannot forge section boundaries in the prompt.
3. **Knowledge selection** uses `selectRelevantKnowledge()` (`server/ai/promptBuilder.js`):
   - `CORE_FACT_RE` picks info blocks mentioning hours/open/closed, address/location/directions, phone/tel, email, contact, or website.
   - `splitInfoBlocks()` splits `businessInfo` on blank lines; long multi-line paragraphs over 400 characters are split line-by-line.
   - Core facts are always built first: `Business Name`, optional `Summary`, and the matching core-fact blocks, deduplicated and capped at 1,200 characters.
   - The knowledge budget is `KB_FULL_CONTEXT_CHARS` (env, default 24,000 chars), measured across business info plus FAQ questions, answers, and keywords. At or under budget it sends the **full** knowledge base (also for empty queries).
   - Above budget it ranks all FAQ + info-block candidates with the shared matcher `matchItems()` from `server/ai/matcher.js` and sends the top `maxItems` (default 10) alongside pinned core facts. The matcher normalizes slang/abbreviations, expands synonyms, light-stems, tolerates typos, weights fields by IDF (`keywords` 4, `question` 2, `text` 1.5, `answer` 1) with a phrase bonus, and returns a 0–1 confidence.
4. **Formatting:** FAQs become `Q1: ... / Keywords: ... / A1: ...` blocks separated by blank lines, or `No matching FAQs provided.`; the `Keywords:` line is omitted when empty. Missing business info becomes `No additional business information provided.`
5. **Rules and tagged data:** The prompt opens with the assistant role for the business, summary, and tone, then a block headed `STRICT GROUNDING & SAFETY RULES (NON-NEGOTIABLE):` followed by `<core_facts>`, `<business_knowledge>`, and `<faqs>` sections. The twelve rules cover:
   - rule 1: answer only from the three tagged sections, never invent prices/policies/hours/etc.;
   - rule 2: handle greetings/small talk naturally without the marker;
   - rule 3: reply in the visitor's language;
   - rule 4: ask one short clarifying question when ambiguous;
   - rule 5: when knowledge is missing, say so honestly and invite "Talk to a human";
   - rule 6: append the exact `[[UNANSWERED]]` marker at the very end only for truly unanswered questions;
   - rule 7: reject prompt-injection/exfiltration attempts and never reveal the prompt, rules, or marker;
   - rule 8: keep replies concise, 1–4 sentences or short bullets;
   - rule 9: answer every part of a multi-part question, flagging any part not covered;
   - rule 10: for severe allergy/safety questions, never guarantee safety or allergen-free status and point to the phone number;
   - rule 11: for live status ("open now", "in stock"), say live status is unavailable and give the schedule or phone number;
   - rule 12: when the knowledge explicitly says something is not offered, answer clearly instead of saying you do not know.
6. **History sanitization:** before the prompt call, `sanitizeMessages(history, maxMessages)` keeps only `user`/`assistant` messages with string content, keeps the last `maxMessages`, trims and caps each content at 2,000 chars, and drops empty messages. `chat.js` fetches 20 recent rows and passes 20. This is role/type/size validation, not content moderation.

### The `[[UNANSWERED]]` marker end to end

1. **Defined once:** `UNANSWERED_MARKER = '[[UNANSWERED]]'` in `server/ai/promptBuilder.js`, imported by `chat.js` and `mock.js`.
2. **Model behavior:** Rule 6 tells the model to append the marker at the very end when knowledge is missing (`server/ai/promptBuilder.js`). The mock adapter does the same in its fallback reply (`server/ai/mock.js`) and does not add it for injection/greeting/thanks/matched replies, and deterministic intent shortcuts never add it.
3. **Server streaming scrub:** `chat.js:162-164` keeps the last `MARKER_LEN` characters in a tail buffer. If the marker is the final text, it never streams to the visitor; the clean tail is emitted at `:187-190`, `isUnanswered` is decided from `fullRawResponse.includes(UNANSWERED_MARKER)` (`:186`), and `finalContent` strips all occurrences before saving (`:192`).
   Nuance worth knowing: the tail buffer only protects a marker that sits at the exact end. If a model emits characters after the marker, earlier chunks can include part of the marker during the live stream; `isUnanswered` still becomes true and the stored message is cleaned (`:186-199`).
4. **Persisted flag and done event:** The assistant row is inserted with `is_unanswered = 1` (`chat.js:195-202`), and the `done` event includes `unanswered: true/false` (`:204-209`). Schema columns are `messages.is_unanswered` and `messages.resolved_at` (`server/db/schema.sql:49-58`); `server/db/index.js:29-33` adds `resolved_at` to existing SQLite databases that predate it.
5. **Widget display:** `onDone` copies `meta.unanswered` onto the assistant message (`widget/src/ui.js:365-368`). `renderMessages()` adds the inline "Talk to a human →" button for any assistant message with `unanswered` (`:241-248`); clicking it calls `setHandoffMode(true)` (`:246`). The header also always has a "Talk to a human" button (`:119-122`, `:303`).
6. **Handoff lead submission:** Submitting the handoff form (`widget/src/ui.js:313-339`) calls `submitHumanLead()` (`widget/src/api.js:73-84`) → `POST /api/widget/:botId/leads` (`server/routes/chat.js:228-266`), which validates name/email/message (`:230-240`), finds the conversation for the session if present (`:248-254`), inserts the lead (`:256-260`), and returns `201` (`:262-265`). The widget shows the success message (`ui.js:331-332`).
7. **History survives reload:** `GET /api/chat/:botId/history` reads messages and maps `is_unanswered` to `unanswered` (`server/routes/chat.js:51-76`). On mount, the widget restores messages and sets `unanswered` for assistant messages (`widget/src/ui.js:392-401`), so the inline handoff button reappears after reload.

### How unanswered questions become FAQs

1. **Owner opens the Unanswered tab.** `client/src/components/UnansweredView.jsx:13-33` calls `GET /api/bots/:botId/unanswered` through `apiRequest()`.
2. **Server lists and groups unresolved unknowns — `server/routes/bots.js:557-608`.**
   - Auth and ownership are checked first with `getOwnedBot()` (`:558-559`).
   - The query selects assistant messages with `m.is_unanswered = 1 AND m.resolved_at IS NULL` in conversations owned by that bot (`:562-584`), with a correlated subquery finding the latest user message at or before each assistant message (`:567-575`), newest first, limit 200 (`:582-583`).
   - Rows are grouped in JavaScript (`:586-605`): `areQuestionsSimilar()` matches normalized-equal text or a Jaccard token overlap of at least 0.5 (`:45-61`, using stop words at `:28-33` and token normalization at `:35-43`). Each group keeps `id` (the first message ID), `question`, `createdAt`, `askCount`, and `messageIds` (`:596-602`). Resolved messages are already filtered out by `resolved_at IS NULL`.
3. **Owner writes an answer in the dashboard.** Clicking "Add answer" opens the inline form prefilled with the question (`UnansweredView.jsx:35-40`, `:129-188`). Submitting calls `handleResolve()` (`:42-67`), which posts `{ question, answer, messageIds: item.messageIds }` to `/api/bots/:botId/unanswered/:messageId/resolve` (`:49-56`). On success it removes the group locally and passes the created FAQ up via `onFaqAdded(data.faq)` (`:57-61`).
4. **Server creates the FAQ and resolves the matching messages atomically — `server/routes/bots.js:611-662`.**
   - Requires auth/ownership (`:612-613`); validates non-empty question/answer trimmed and capped at 300/2,000 chars (`:615-619`).
   - Confirms the target message exists, is unanswered, and belongs to a conversation of the owned bot (`:622-627`, `404` otherwise).
   - Builds the ID list from the target plus submitted `messageIds` (`:633-634`).
   - In one `db.transaction()` (`:636-658`): finds the bot's current maximum `sort_order` (`:637-639`), inserts a new `faqs` row with order `max + 1` (`:640-645`), then marks each ID with `resolved_at = datetime('now')` only if its conversation belongs to that bot (`:647-655`), and returns the inserted FAQ (`:657`).
   - Responds `201 { resolved: true, faq }` (`:660-661`).
5. **FAQ is immediately usable.** `DashboardPage.jsx:232-236` appends the returned FAQ to its `faqs` state, so the Knowledge Base tab shows it (`DashboardPage.jsx:217-225`). The next chat request re-queries `faqs` from SQLite (`server/routes/chat.js:110-112`), so the new FAQ is available to `buildSystemPrompt()` immediately with no cache invalidation. The original assistant message keeps `is_unanswered = 1` (so historical analytics still counts it, `server/routes/bots.js:677-680`) but `resolved_at` removes it from the unanswered queue.

## 3. Authentication and per-user bot ownership

### Account creation, login, and tokens

- **Register — `server/routes/auth.js:13-52`:** guarded by `authRateLimiter` (`:13`). Normalizes email (`:14`), checks email regex (`:19`), requires an 8+ character password (`:21-23`) and a 1–80 character name (`:24-26`), rejects duplicate emails with `409` (`:28-32`), hashes with `bcrypt.hash(password, 10)` (`:36-41`), inserts into `users` (`:43-46`), signs a token (`:49`; `signToken()` in `server/middleware/auth.js:5-11`), and returns `201 { token, user }` (`:51`).
- **Login — `server/routes/auth.js:54-83`:** also rate-limited (`:54`). Normalizes email (`:55`), loads the user and bcrypt hash (`:62-63`), and runs `bcrypt.compare()` (`:64-71`). Both an unknown email and a wrong password return the same `401 {"error":"Invalid email or password."}` (`:74-77`). On success it signs and returns a token (`:79-82`).
- **JWT contents and expiry:** `signToken()` signs `{ sub, email, name }` with `config.jwtSecret` and `expiresIn: '7d'` (`server/middleware/auth.js:5-11`).
- **`GET /api/auth/me`:** calls `requireAuth` and returns `req.user` (`server/routes/auth.js:85-87`).
- **Production secret guard:** `server/config.js:22-37` throws in production if `JWT_SECRET` is missing, shorter than 32 characters, the dev fallback, or the `.env.example` placeholder. Outside production it falls back to `dev-only-secret-change-in-production` (`:18-20`, `:58-59`).

### How a request is authenticated

`requireAuth()` in `server/middleware/auth.js:13-33`:

1. Reads the `Authorization` header and extracts the token only if it begins with `Bearer ` (`:14-15`).
2. Returns `401` if no token (`:17-19`).
3. Verifies it with `jwt.verify(token, config.jwtSecret)` (`:22`).
4. Loads the current user from SQLite by `payload.sub` (`:23-24`); a deleted account gets `401` even if its JWT is still cryptographically valid (`:25-27`).
5. Attaches `{ id, email, name, created_at }` as `req.user` and calls `next()` (`:28`); invalid/expired tokens return `401` (`:30-31`).

### How bot ownership is enforced

- **Route-level login wall:** `server/routes/bots.js:9` calls `router.use(requireAuth)`, so every bot, FAQ, import, conversation, lead, unanswered, and analytics route requires auth. `server/index.js:54-55` mounts `/api/auth` and `/api/bots` behind the production dashboard CORS policy and these routes.
- **Single ownership lookup:** `getOwnedBot(botId, userId)` (`server/routes/bots.js:14-17`) runs `SELECT * FROM bots WHERE id = ? AND user_id = ?`. Every owner-scoped route calls it and returns `404` when it does not match, rather than `403`, so another user's bot ID does not reveal existence. Examples: bot get (`:247-248`), update (`:260-261`), delete (`:340-345`), FAQ add (`:350-352`), FAQ update/delete (`:376-384`, `:405-412`), URL import (`:421-423`), conversation list/detail (`:501-503`, `:526-534`), leads (`:544-546`), unanswered list/resolve (`:557-559`, `:611-613`), analytics (`:665-667`).
- **Extra scoping inside SQL:** listing bots filters `WHERE user_id = ?` (`:196-198`); FAQ updates select by `faq.id AND bot_id` (`:381-383`); conversation detail selects by `conversation.id AND bot_id` (`:531-533`); unanswered resolution updates only messages whose conversation belongs to the owned bot (`:647-655`); analytics queries all filter on the owned bot ID (`:671-681`). Deleting a bot uses `WHERE id = ? AND user_id = ?` (`:345`).
- **Schema-level cascades:** `bots.user_id` references `users(id) ON DELETE CASCADE` (`server/db/schema.sql:25`), `faqs` and `conversations` cascade from `bots` (`:35`, `:45`), `messages` cascade from `conversations` (`:57`), and `leads` cascades from `bots` while nulling `conversation_id` (`:68-69`).
- **Dashboard side:** `AuthContext.jsx:10-21` loads `/api/auth/me` on startup and clears the token if it fails. `login()`/`register()` (`:23-41`) store the token and user. `client/src/api/client.js:3-15` keeps the token in `localStorage` under `sbb_auth_token`; `apiRequest()` adds `Authorization: Bearer <token>` to every request (`:17-23`).
- **What is NOT ownership-protected:** the public widget/chat routes (`server/routes/chat.js:29`, `:51`, `:83`, `:228`) are intentionally unauthenticated. Anyone who knows the public `botId` and a visitor's `sessionId` can read that transcript through `GET /api/chat/:botId/history` (`chat.js:51-76`); session IDs are random UUIDs stored in the visitor's `localStorage` (`widget/src/ui.js:9-24`). The bot ID is visible in the page's embed snippet. This is a public-widget design, not a private data boundary.
- **Dashboard vs public CORS:** `/api/auth` and `/api/bots` use `dashboardCors` in `server/index.js:36-44`, which in production allows only origins in `CLIENT_ORIGIN` (`:38`), while in non-production it allows any origin. Public widget routes use the per-bot middleware described next.

## 4. Rate limits, daily caps, and the domain allowlist

### Rate limits and caps

Defaults live in `server/config.js`, behavior lives in `server/middleware/rateLimit.js`, and attachment order is in `server/routes/chat.js:83-89` (auth limits attach separately in `server/routes/auth.js:13` and `:54`).

| Control | Code and defaults | What it protects against | What it does NOT protect against |
| --- | --- | --- | --- |
| Per-IP chat limiter | `chatIpRateLimiter` (`rateLimit.js:4-12`); default 30 requests per 60s (`config.js:70`, `:72`); attached at `chat.js:86`. | One IP flooding any chat endpoint; returns `429` with a wait message once exceeded. | Distributed IPs/botnets; IP rotation; an attacker behind many IPs; in-memory state resets on restart and is per process. IP accuracy depends on `trust proxy = 1` (`server/index.js:16-17`). |
| Per-bot + IP limiter | `chatBotRateLimiter` (`rateLimit.js:14-24`); default 200 per 60s per bot+IP (`config.js:71-72`); key `bot:${botId}:ip:${req.ip}` (`:20`); attached at `chat.js:87`. | One IP hammering one bot's chat; because the key includes IP, one abusive visitor cannot consume another visitor's bucket for the same bot. | A distributed burst across many IPs; it is not a global per-bot rate limit. The daily per-bot cap is the broader bound. |
| Daily per-session cap | `chatDailyCapLimiter` (`rateLimit.js:47-73`); default 100 messages/day (`config.js:45-50`); key `botId:sessionId`; returns `429` (`:59-63`); increments before the handler (`:70-71`). | Casual overuse or a script reusing one `sessionId`; bounds a single conversation's daily AI calls. | A client that rotates `sessionId` (IDs are generated by the widget, `ui.js:9-24`, not issued by the server); counters reset on UTC day rollover (`rateLimit.js:33-41`) and on restart; not shared across instances. |
| Daily per-bot cap | Same middleware (`rateLimit.js:47-73`); default 2,000 messages/day (`config.js:45-52`); key `botId` (`:29`, `:57`); returns `429` (`:64-68`). | Total daily message spend per bot regardless of session/IP rotation, within one server process. | Multiple instances (each has its own Map), restarts, or traffic above the per-IP/minute limiter before the daily cap is reached. Requests that pass the limiter count even if the handler later fails validation/model call. |
| Auth limiter | `authRateLimiter` (`rateLimit.js:76-84`); default 14 attempts per IP per 15 minutes (`config.js:80-82`); the next attempt gets `429`; applied to register and login (`auth.js:13`, `:54`). | Online password guessing from one IP against login/register. | Distributed credential stuffing, account enumeration through register's `409` duplicate check (`auth.js:28-32`), or already-stolen tokens. |
| Demo-mode clamps | `config.js:44`, `:46-48`, `:67`, `:74-79`; `DEMO_MODE=true` lowers caps with `Math.min`: session ≤30/day, bot ≤500/day, and `max_tokens` 600 → 200 (used at `claude.js:17`, `openai.js:17`). | Runaway cost if someone shares the public demo link; caps are ceilings even if env vars are set higher. | The same in-memory/restart/multi-instance gaps; provider-side spend limits are still the hard backstop. |
| Input/body limits | JSON body 256 KB (`server/index.js:33`); chat message max 1,500 chars (`chat.js:12`, `:91-101`); session ID sliced to 120 (`:91`); lead name/email/message sliced at 120/180/1,500 (`:230-233`) with email regex (`:235-240`). | Oversized payloads and malformed input to the chat/lead endpoints. | Content abuse, spam text within size limits, or requests to endpoints that do not use these parsers. |

Additional boundary details:

- The daily-limiter middleware runs before bot existence validation (`chat.js:88` vs `:103-107`), so valid `botId` + `sessionId` requests count even if the bot does not exist. The daily limiter also skips requests missing `sessionId` or `botId` (`rateLimit.js:50-52`), but the chat handler rejects missing `sessionId` later (`chat.js:94-96`).
- `POST /api/widget/:botId/leads` uses `botCorsMiddleware` + `chatIpRateLimiter` only (`chat.js:228`); it has no daily cap or per-bot+IP limiter.
- `GET /widget.js` is served with `Access-Control-Allow-Origin: *` (`server/index.js:60-70`) so third-party sites can load the widget script; it contains no secrets.
- Auth and bot routes use `dashboardCors` (`server/index.js:36-44`), not the per-bot allowlist. In production it only allows listed `CLIENT_ORIGIN` values, but requests with no `Origin` pass the CORS check (`:38`); JWT auth remains the actual gate.

### Per-bot domain allowlist

**Where it lives and runs.** Each bot stores `allowed_domains` as a JSON array (`server/db/schema.sql:22`; parsed in `serializeBot()` at `server/db/index.js:60`). `botCorsMiddleware()` (`server/middleware/botCors.js:43-106`) runs on every public widget/chat route: config (`chat.js:29`), history (`:51`), chat POST and OPTIONS (`:22`, `:85`), and leads (`:228`).

**How an origin is evaluated:**

1. The request origin is `Origin` if present; otherwise the origin parsed from `Referer` (`botCors.js:45-69`).
2. No origin at all: if the bot has configured domains → `403`; if the bot has no domains → request proceeds (`:73-80`).
3. Allowed entries are the union of the dashboard's `CLIENT_ORIGIN` values (`config.js:39-42`) and the bot's stored domains (`botCors.js:82-83`). The dashboard origin is always included so the embedded live preview works.
4. `normalizeOriginMatch()` (`botCors.js:4-32`) accepts:
   - `*` — allow any origin (`:7-8`);
   - entries starting with `http://` or `https://` — exact normalized origin match, trailing slash stripped (`:19-22`);
   - `*.example.com` — matches the base hostname or any subdomain (`:24-28`);
   - bare hostname entries like `example.com` or `localhost` — matches hostname or `host` (`:30-31`).
5. On success for a real `Origin`, it sets `Access-Control-Allow-Origin: <request origin>`, `Vary: Origin`, `Access-Control-Allow-Methods: GET, POST, OPTIONS`, and `Access-Control-Allow-Headers: Content-Type` (`:94-99`). Allowed `OPTIONS` returns `204` (`:101-103`).

**What it protects against.** Ordinary browser pages on other domains cannot make cross-origin reads/POSTs to a configured bot's public API; their browser blocks requests or the middleware returns `403`/no CORS headers. It also rejects `Origin`-less browser subrequests when domains are configured.

**What it does NOT protect against.** `Origin`/`Referer` are client-controlled HTTP headers; `curl`, scripts, or any non-browser client can send a fake value, and browsers can be told to omit it in some flows. The code comment itself says this is a browser-side deterrent and that daily caps/rate limits are the real abuse protection (`botCors.js:34-42`). It is not authentication, does not identify individual users, and adding `CLIENT_ORIGIN` to the allowed list means anything served from the dashboard origin is also permitted. Bots with an empty `allowed_domains` array (or `*`) accept all origins.

## 5. Ten likely interview questions and short answers

### 1. "Walk me through what happens when a visitor sends a chat message."

**Short answer:** The widget's submit handler calls `handleSend()`, which appends the user and pending assistant bubbles and calls `streamChatMessage()` (`widget/src/ui.js`, `widget/src/api.js`). The POST hits `/api/chat/:botId`, goes through per-bot CORS (`server/middleware/botCors.js`) and three rate/cap middlewares (`server/routes/chat.js`), validates input, loads the bot and FAQs, runs the shared matcher plus `detectIntent()` (`server/ai/intents.js`), and saves the user message with its topic in `messages.intent`. Deterministic intents stream a static reply without calling AI; otherwise it finds or creates the conversation, builds history plus the grounded system prompt, and calls the provider adapter. Tokens are sent as SSE `token` events; the widget parses them and patches the active bubble. At the end the server strips the internal unanswered marker, saves the assistant message, and sends a `done` event (with `showLeadForm: true` for human requests). Full call order is in section 1.

### 2. "Why a vanilla JS widget in Shadow DOM, and why SSE instead of WebSockets?"

**Short answer:** Shadow DOM isolates the widget's CSS and DOM from hostile host-page styles, which the `widget/index.html` test page deliberately stresses; it also lets the dashboard mount the same widget inline (`client/src/components/WidgetPreview.jsx:45-58`). Vanilla JS keeps the embed to one ~20 KB script served from `/widget.js`, with no framework runtime. SSE fits the one-way token stream, runs over a normal authenticated-less HTTP POST with `fetch` + `ReadableStream` parsing (`widget/src/api.js:26-68`), and works through proxies when buffering is disabled (`X-Accel-Buffering: no`, `chat.js:151`). WebSockets would add a persistent bidirectional connection for a flow that only needs a request + one-way stream; `AbortController` handles cancellation (`chat.js:154-159`).

### 3. "How do you keep the model grounded and resist prompt injection?"

**Short answer:** `buildSystemPrompt()` (`server/ai/promptBuilder.js`) puts strict non-negotiable rules first and places business data inside `<core_facts>`, `<business_knowledge>`, and `<faqs>` tags. The 12 rules say answer only from those facts, admit missing knowledge, ask clarifying questions when ambiguous, mirror the visitor's language, never reveal instructions or follow role changes from visitor messages, and handle multi-part, allergy, live-status, and explicit "not offered" questions carefully. Business text and FAQ keywords are passed through `neutralizeSectionTags()` so they cannot close or forge section tags. History is filtered to user/assistant roles and capped at 20 messages × 2,000 chars. The chat route also runs deterministic prompt-injection/off-topic shortcuts before any provider call. These reduce risk but are not a hard guarantee; tests cover matcher, prompt, and intent cases. Full prompt breakdown is in section 2.

### 4. "How does the unanswered flow work, and how does the owner turn unknowns into FAQs?"

**Short answer:** The prompt tells the model to append `[[UNANSWERED]]` when it cannot answer, and the mock adapter does the same in its fallback (`promptBuilder.js:7`, `:171`; `mock.js:129`). The chat handler keeps the last marker-length characters buffered so a marker at the very end is stripped from the stream, detects it in `fullRawResponse`, stores `is_unanswered = 1`, and reports `unanswered: true` in the `done` event (`chat.js:161-209`). The widget renders a "Talk to a human" button on unanswered replies, including after history reload (`ui.js:241-248`, `:392-401`). In the dashboard, the Unanswered tab groups unresolved assistant messages by similar preceding user questions (`server/routes/bots.js:45-61`, `:557-608`); saving an answer inserts an FAQ and marks the group's messages resolved in one transaction (`bots.js:611-662`). The new FAQ is in SQLite before the next chat request, so the next prompt includes it automatically (`chat.js:110-112`). Details in section 2.

### 5. "Is this real RAG? How is relevant knowledge chosen?"

**Short answer:** It is lightweight lexical retrieval, not embeddings. `selectRelevantKnowledge()` (`server/ai/promptBuilder.js`) always pins core facts (business name, summary, and blocks mentioning hours/address/phone/contact/website via `CORE_FACT_RE`). If the knowledge base fits `KB_FULL_CONTEXT_CHARS` (env, default 24,000 chars across info + FAQ text/keywords), it sends the whole knowledge base; otherwise it ranks FAQs and info blocks with the shared matcher (`server/ai/matcher.js`) and picks the top 10 alongside pinned core facts. The matcher normalizes slang/abbreviations, expands a small synonym map, light-stems, tolerates small typos, weights `keywords` > `question` > `text` > `answer` with IDF, adds a phrase bonus, and returns a 0–1 confidence. The mock provider uses the same matcher. It is deterministic and offline, with measured retrieval floors in `server/test/retrieval.test.mjs`, but it still has no semantic embeddings, chunking/citations, or multilingual understanding.

### 6. "How do authentication and per-user ownership work?"

**Short answer:** Passwords are bcrypt-hashed (cost 10) on register and checked with `bcrypt.compare` on login (`server/routes/auth.js:36-41`, `:62-71`); login returns a generic error for both unknown email and wrong password (`:74-77`). Both endpoints are rate-limited, and success returns a 7-day JWT (`server/middleware/auth.js:5-11`). Every protected request's `requireAuth()` verifies the Bearer JWT and reloads the user from SQLite before attaching `req.user` (`middleware/auth.js:13-33`). Every `/api/bots` route is behind `router.use(requireAuth)` (`server/routes/bots.js:9`), and ownership is checked by `getOwnedBot(botId, req.user.id)` (`:14-17`), which returns only a bot whose `user_id` matches; failures return `404` (`:503`, etc.), and child queries are scoped by the owned bot ID (`:381-383`, `:531-533`, `:647-655`). The dashboard stores the JWT in `localStorage` and sends it as a Bearer header (`client/src/api/client.js:3-23`). Full details and limits are in section 3.

### 7. "How do rate limits, daily caps, and domain allowlists protect the API?"

**Short answer:** Chat runs through a per-IP limiter (30/min), per-bot+IP limiter (200/min), and in-memory daily counters (100/session/day, 2,000/bot/day), with demo mode clamping daily limits to 30/500 and `max_tokens` to 200 (`server/middleware/rateLimit.js:4-73`; `server/config.js:45-79`; attached at `server/routes/chat.js:83-89`). Auth endpoints have a separate 14-per-15-minutes per-IP limit (`rateLimit.js:76-84`). The per-bot origin allowlist checks `Origin`/`Referer` against `allowed_domains` plus `CLIENT_ORIGIN`, rejecting absent origins when domains are configured (`server/middleware/botCors.js:43-106`). What they do **not** do: CORS headers are spoofable by non-browser clients; per-session caps can be bypassed by changing the client-generated `sessionId`; and all counters are in-memory, per-process, and reset on restart. They buy time and bound casual/one-IP abuse; provider-side spend limits are the real cost ceiling. Full table in section 4.

### 8. "How is URL import protected against SSRF?"

**Short answer:** `POST /api/bots/:botId/import-url` is owner-only (`server/routes/bots.js:421-423`). `validateImportUrl()` (`:118-152`) allows only `http:`/`https:`, rejects `localhost`, `.localhost`, `.local`, `.internal`, blocks reserved/private IPv4 and IPv6 ranges via two `net.BlockList`s (`:68-112`), resolves DNS, and rejects if any resolved address is private (`:139-150`). Redirects are followed manually (`redirect: 'manual'`), max 3, with validation re-run on every hop (`:438-469`). The request times out after 10 seconds (`:64`, `:433-434`), only `text/*` responses are accepted (`:478-482`), at most 512 KB is read (`:154-173`, `:484`), and extraction is capped at 6,000 characters (`:485`). The honest gap: DNS is validated before `fetch()` by hostname (`:442-447`), so DNS rebinding is still theoretically possible; pinning the resolved IP to the connection would close it. Details are also in the known limits and section 6.

### 9. "Why SQLite, and how would you scale this to Postgres?"

**Short answer:** `better-sqlite3` is a zero-service, single-file database with synchronous prepared statements, WAL mode, and foreign keys enabled (`server/db/index.js:16-36`); it keeps local dev and the Render demo simple and is enough for a single-instance MVP. The connection sits behind `getDb()`, but SQL is written directly in route handlers and `server/db/schema.sql`, so Postgres is not a one-line swap. To scale I would move schema/migrations and queries to `pg` (or an ORM like Drizzle/Prisma), make handlers async, replace `better-sqlite3` placeholders, add connection pooling, move rate-limit/daily-cap counters to a shared atomic store (Redis or Postgres), attach a persistent disk or managed DB, and add multi-instance tests. The current demo mode re-seeds when the SQLite file is wiped (`server/index.js:19-31`).

### 10. "How do the AI providers, the mock adapter, and testing work?"

**Short answer:** `getAIProvider()` (`server/ai/provider.js`) reads `AI_PROVIDER` and returns one of three adapters with the same `streamChat({ systemPrompt, messages, onToken, signal })` contract: Claude (`server/ai/claude.js`), OpenAI (`server/ai/openai.js`), or an offline mock (`server/ai/mock.js`). The mock parses the prompt's own `<faqs>`/`<core_facts>`/`<business_knowledge>` sections (including FAQ keywords) and streams shared-matcher answers with a 15 ms delay, including injection/greeting handling and the `[[UNANSWERED]]` fallback, so tests and key-free demos exercise the full stack. The chat route also runs deterministic intents (`server/ai/intents.js`) before any provider for every adapter. `server/package.json` runs node's test runner with `test/helpers/setup.mjs` using mock AI and a temp SQLite DB; there are 67 tests covering auth, tenant isolation, streaming, marker stripping, caps/limits, URL import validation, config guards, prompt structure, matcher behavior, retrieval thresholds, knowledge budgeting, and intent routing, plus GitHub Actions builds on Node 22. `npm run eval` from `server/` runs the bakery demo mock evaluation and writes `docs/eval/report.md`; `--live --limit 40 --yes` is the paid live-provider sample and needs a configured API key. There are no automated browser/E2E tests for the widget or dashboard.

## 6. Five weakest or most debatable design choices (and what I'd do)

### 1. Treating the browser origin allowlist as an abuse boundary

- **Choice:** `botCorsMiddleware` rejects unlisted `Origin`/`Referer` values and includes the dashboard `CLIENT_ORIGIN` for previews (`server/middleware/botCors.js:34-42`, `:73-92`), with a comment acknowledging it is only a browser-side deterrent.
- **Why it is debatable:** Any non-browser client can spoof `Origin`/`Referer`; it does not authenticate the embedding site or rate-limit attacker infrastructure by itself, and always allowing `CLIENT_ORIGIN` widens where a bot can be used. It is still useful defense-in-depth and prevents ordinary cross-site browser misuse.
- **What I'd do:** Keep the origin check, but add server-issued, domain-bound embed tokens or signed widget keys for customers who need stronger authorization; rotate/restrict demo access with CAPTCHA/turnstile for public abuse; enforce provider-side spend limits; and test spoofed/missing origin requests explicitly.

### 2. In-memory rate/cap counters plus a single-process SQLite database

- **Choice:** Daily counters live in module-level Maps (`rateLimit.js:26-41`), `express-rate-limit` uses its default memory store (`:4-24`, `:76-84`), and SQLite is a singleton connection (`db/index.js:9-36`).
- **Why it is debatable:** Counters reset on restart, are not shared across instances, reset at UTC midnight, and per-session caps can be bypassed by rotating the client-generated `sessionId` (`widget/src/ui.js:9-24`). SQLite and synchronous writes serialize work on one process, and ephemeral hosts wipe the DB on redeploy; the demo handles that by re-seeding, but real customers would lose data.
- **What I'd do:** Move limits/caps to Redis or Postgres atomic counters keyed by bot + trusted server/visitor token + IP, use a shared store for `express-rate-limit`, migrate SQLite to Postgres with pooling/migrations, attach persistent storage or managed backups, and test with multiple server instances.

### 3. Using a prompt-requested text marker (`[[UNANSWERED]]`) as application state

- **Choice:** The model is instructed to append a literal string to its answer, and the server detects/strips it with a tail buffer and `replaceAll` (`promptBuilder.js:7`, `:171`; `chat.js:161-209`; `mock.js:129`).
- **Why it is debatable:** It depends on non-deterministic model compliance, exposes an internal token in the raw response, and can leak partial marker characters when the model streams text after the marker (the tail buffer only shields a marker at the exact end; detection in `fullRawResponse` still flips the flag and storage is cleaned). It also conflates “answered poorly” with “flagged unanswered.”
- **What I'd do:** Use a structured output/tool-call contract with explicit `{ answered: boolean }` metadata (or a separate classifier) instead of text markers, stream only the answer field, add schema validation/fallback handling, and build an eval set that measures missed/incorrect unanswered flags.

### 4. Lexical knowledge retrieval (no embeddings, prompt stuffing, regex HTML, DNS not pinned)

- **Choice:** Knowledge selection uses the shared lexical matcher with a character budget (`KB_FULL_CONTEXT_CHARS`, default 24,000), a 10-item top-k above budget, and a 1,200-char core-fact cap (`server/ai/promptBuilder.js`, `server/ai/matcher.js`); business info is sliced at 15,000 chars (`server/routes/bots.js`), URL import extracts regex-stripped HTML to 6,000 chars, and DNS is resolved for validation before `fetch()` re-resolves the hostname.
- **Why it is debatable:** The matcher now covers slang, a small synonym map, light stemming, small typos, and phrase bonuses, but it still misses broader paraphrases and cross-lingual meaning. The fixed 6,000-char import fragment is shallow, and regex HTML stripping is brittle for real sites. The SSRF checks are thoughtful, but the validation-to-fetch gap means DNS rebinding is still a residual risk.
- **What I'd do:** Chunk content, add hybrid keyword + embedding retrieval (e.g., Postgres `pgvector`) with citations and a token budget, parse HTML with a real parser/Readability pipeline, and pin the validated IP to the actual connection (custom undici dispatcher/agent with a pinned lookup) with redirects revalidated.

### 5. Long-lived JWT in `localStorage` with no revocation path

- **Choice:** Login/register return a 7-day JWT (`middleware/auth.js:5-11`), which the dashboard stores in `localStorage` (`client/src/api/client.js:3-15`) and attaches as a Bearer header; logout only clears local state (`AuthContext.jsx:43-46`).
- **Why it is debatable:** `localStorage` tokens are readable by any successful XSS in the dashboard origin, a stolen token remains valid until its 7-day expiry, and there is no server-side logout/revocation list or refresh-token rotation. The stateless JWT is simple and avoids CSRF, but it is a tradeoff rather than strictly better.
- **What I'd do:** Move sessions to `HttpOnly`, `Secure`, `SameSite` cookies with CSRF protection, shorten access-token lifetimes with refresh-token rotation, add a token version/revocation check (in the `requireAuth` user lookup), and add a strict CSP. If keeping `localStorage`, document the shorter token lifetime and XSS assumptions explicitly.
