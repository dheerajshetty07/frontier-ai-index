# Error Handling & Debugging Guide — The AI Brief Telegram Digest

**Workflow:** The AI Brief - Daily Telegram Digest v1  
**Workflow ID:** ``  
**n8n Instance:**   
**Last Updated:** March 2026 (Frontier AI pipeline section added 2026-03-25)

---

## 1. Overview

This guide documents errors encountered during the build and operation of **(A)** the AI Brief Telegram Digest workflow and **(B)** the **Frontier AI Intelligence Pipeline** (company-direct RSS / GitHub Atom / Firecrawl → Supabase `articles`). For Frontier architecture and IDs, see `docs/PROJECT_HANDOFF.md` and `backend/workflows/rss-pipeline.json`. It covers root causes, applied fixes, and prevention strategies.

**Audience:** Developers and operators maintaining or extending this workflow. If you're running your first test and nothing is working, start at [Section 3 — How to Debug a Failed Run](#3-how-to-debug-a-failed-run).

**What this guide is not:** This is not a setup guide. For setup, see `documentation.md`.

---

## 2. Known Issues Encountered During Build

### Issue 1 — `fetch()` Not Available in n8n Code Node Sandbox

| Field | Detail |
|---|---|
| **Symptom** | Code node throws `ReferenceError: fetch is not defined` when attempting any HTTP call inside a Code node |
| **Root cause** | n8n's self-hosted Code node sandbox deliberately blocks all outbound HTTP from within `$() => Code` execution. This applies to both the native `fetch()` API and `$helpers.httpRequest()`. The restriction is enforced at the VM sandbox level — it is not a network/firewall issue. |
| **Fix applied** | Replaced all Code-node-based HTTP fetching with the native `n8n-nodes-base.rssFeedRead` node, which runs outside the sandbox and handles HTTP natively. |
| **Prevention** | Never write HTTP calls inside Code nodes on this instance. For RSS: use `Read RSS Feed`. For other APIs: use HTTP Request nodes chained before or after the Code node. |

---

### Issue 2 — `$helpers.httpRequest()` Returning `totalFetched: 0` Silently

| Field | Detail |
|---|---|
| **Symptom** | Workflow completed without errors but `totalFetched` was always 0. No exception thrown. |
| **Root cause** | `$helpers.httpRequest()` is also sandboxed on this self-hosted instance. The call was silently swallowed — no exception, no data, just an empty result. This is distinct from Issue 1 because there was no error thrown to catch. |
| **Fix applied** | Same as Issue 1 — switched to native `rssFeedRead` node. |
| **Prevention** | Do not rely on silent failure absence as confirmation that `$helpers.httpRequest()` works. Always verify by checking actual item counts in Code node output. |

---

### Issue 3 — SplitInBatches Loop/Done Output Index Confusion

| Field | Detail |
|---|---|
| **Symptom** | Articles from RSS feeds never reached `Aggregate and Rank`. The aggregator received an empty "done" signal instead of article data. |
| **Root cause** | `SplitInBatches` outputs are counterintuitive: **output index 0 = "done"** (fires once when all items are processed), **output index 1 = "loop"** (fires once per batch). The initial connection had the processing chain wired to output 0, meaning it only fired after all items were exhausted — receiving no data. |
| **Fix applied** | Rewired: `Loop Over Feeds` output 1 (loop) → `Read RSS Feed`. The "done" output (index 0) is intentionally left unconnected in the current architecture — the loop termination signal is instead handled by `Aggregate and Rank` counting feeds via `staticData.feedCount`. |
| **Prevention** | Always double-check SplitInBatches output indexes. In n8n UI: output 0 is the top wire ("done"), output 1 is the bottom wire ("loop"). When in doubt, inspect the node's source in the [n8n GitHub repo](https://github.com/n8n-io/n8n/tree/master/packages/nodes-base/nodes/SplitInBatches). |

---

### Issue 4 — Emoji Characters in Node Names Causing "Destination Node Not Found"

| Field | Detail |
|---|---|
| **Symptom** | A node appeared visually connected on the canvas but threw `"Destination node not found"` at runtime. The error referenced a node name that looked identical to the visible name. |
| **Root cause** | n8n uses node names as connection keys. When a node name contains emoji characters (e.g. `🔀 Content Mode Router`), the encoding of the emoji can differ between the connection key written by a script/API call and the key stored in the node's `name` property. Even a single byte difference causes a lookup failure that is invisible on the canvas. |
| **Fix applied** | Deleted the corrupted node entirely, recreated it with an emoji-free name, and rebuilt all connections to it. |
| **Prevention** | **Never use emojis in n8n node names.** This is a hard rule for this project. When receiving prompts that include emoji node names, strip them before writing to the API. Use this helper in any fix script: `function sanitizeName(name) { return name.replace(/[^\x00-\x7F]/g, '').replace(/\s{2,}/g, ' ').trim(); }` |

> **Note:** Several nodes in this workflow still carry emoji prefixes (e.g. `📋 RSS Feed Config1`, `⏰ Schedule Trigger1`). These were part of the original workflow and have not caused issues in this specific instance. Do not rename them without rebuilding all connection references — node name changes break connections silently.

---

### Issue 5 — Raw JSON Body Interpolation Breaking on Special Characters (NIM API)

| Field | Detail |
|---|---|
| **Symptom** | `Generate Digest (NIM)` node failed with: `"failed to decode json body: invalid character quote"`. The error appeared on articles with apostrophes or double quotes in titles (e.g. `OpenAI's own mental health experts unanimously opposed "naughty" ChatGPT launch`). |
| **Root cause** | The HTTP Request node's `body` field was a raw JSON template string with dynamic expressions like `={{ $json.topStories.map(...) }}` interpolated directly into it. When article titles contained `"` or `\n`, the injected text broke the surrounding JSON structure. |
| **Fix applied** | Added `Build NIM Payload` Code node before `Generate Digest (NIM)`. This node builds the entire API payload as a JavaScript object and calls `JSON.stringify()` on it — which automatically escapes all special characters. The HTTP Request node's `body` is now simply `={{ $json.nimPayload }}` (a pre-serialized string). |
| **Prevention** | Never interpolate user-generated or external content directly into a raw JSON body string. Always pre-serialize with `JSON.stringify()` in a Code node and pass the result as a single expression reference. |

---

### Issue 6 — Send to Telegram Failing with Same Raw JSON Issue

| Field | Detail |
|---|---|
| **Symptom** | `Send to Telegram` node failed to deliver. The `digestText` field (the LLM-generated digest) contains newlines, markdown, apostrophes, and occasionally quotes — all of which broke the raw JSON body. |
| **Root cause** | Same root cause as Issue 5. The `body` parameter of `Send to Telegram` embedded `digestText` directly into a raw JSON template string. |
| **Fix applied** | Added `Build Telegram Payload` Code node between `Extract Digest` and `Send to Telegram`. This node also wraps the payload with `JSON.stringify()`. It additionally prepends a hardcoded header and appends a hardcoded footer so the LLM never controls those sections. |
| **Prevention** | Same as Issue 5. Additionally: any LLM output that will be used in an HTTP body should always be routed through a `JSON.stringify()` step first. |

---

### Issue 7 — staticData Deduplication Blocking All Articles on Repeated Test Runs

| Field | Detail |
|---|---|
| **Symptom** | After the first successful test run, subsequent runs returned 0 articles. The `Aggregate and Rank` node reported `totalCollected: 0` or `topStories: []`. |
| **Root cause** | The `seenLinks` deduplication Set in `Aggregate and Rank` was previously persisted to `staticData`. On the next run, all articles from all feeds matched previously seen links and were filtered out. |
| **Fix applied** | The current implementation resets `staticData.collected` and `staticData.feedCount` to empty/0 at the end of each successful aggregation run (after `top5` is extracted). The reset only happens when all feeds have been processed. Additionally, `staticData` is reset at the start of each run when `runId` changes: `if (staticData.lastRunId !== currentRunId) { staticData.collected = []; ... }` |
| **Prevention** | Always verify that `staticData` is reset at the end of each run and at the start of a new run by checking `runId`. When testing, you can manually clear `staticData` by running a test execution with a fresh `$execution.id`. |

---

### Issue 8 — freshnessHours Filter Blocking All Articles During Testing

| Field | Detail |
|---|---|
| **Symptom** | `Aggregate and Rank` produced 0 valid articles despite RSS feeds successfully returning data. |
| **Root cause** | Many RSS feeds (especially lab blogs like OpenAI, DeepMind, Anthropic) are updated infrequently. Setting `freshnessHours: 24` meant that on a given test day, no articles passed the recency filter because the most recent posts were 2-5 days old. |
| **Fix applied** | Temporarily set `freshnessHours` to `720` (30 days) in `RSS Feed Config1` to confirm the full pipeline worked end-to-end. Reset to `24` for production. |
| **Prevention** | When testing the pipeline after any change, temporarily set `freshnessHours: 720` in the `RSS Feed Config1` node. Reset to `24` before activating for production. Never test the full pipeline with `freshnessHours: 24` unless you know fresh articles exist in the feeds that day. |

---

### Issue 9 — Google Sheets OAuth Token Expiry Mid-Build

| Field | Detail |
|---|---|
| **Symptom** | `Log Digest to Sheets` or `Error Log` nodes threw authentication errors mid-session after previously working. |
| **Root cause** | Google OAuth2 access tokens expire after 1 hour. n8n handles refresh automatically under normal conditions, but token refresh can fail if the credential was set up without an active refresh token (e.g. using service account JSON instead of OAuth flow). |
| **Fix applied** | Re-authenticated the Google Sheets credential (`id:`, name: "Google Sheets account") via the n8n credentials UI. |
| **Prevention** | Use Google OAuth2 (not service account) for Google Sheets credentials in n8n so automatic refresh works. Do not reuse credentials across multiple n8n instances. |

---

### Issue 10 — Twitter API Requiring Payment on Free Tier (Unresolved)

| Field | Detail |
|---|---|
| **Symptom** | Twitter/X API calls for posting tweets returned `403 Forbidden` or required payment plan upgrade even on the "free" developer tier. |
| **Root cause** | Twitter changed its API pricing in 2023. The Basic tier ($100/month) is required for write access (posting tweets). The free tier is read-only. This affects the original `` workflow (the Twitter automation). The current workflow (`hXDMm1fhjVQZWQuO`) does not post to Twitter and is not affected. |
| **Fix applied** | This workflow pivoted to Telegram as the delivery channel. Twitter posting remains unimplemented. |
| **Status** | **Unresolved / by design.** Twitter automation requires a paid API subscription. |

---

### Issue 11 — VentureBeat Returning Vercel Security Checkpoint Instead of RSS XML

| Field | Detail |
|---|---|
| **Symptom** | The VentureBeat feed (`https://venturebeat.com/category/ai/feed/`) returned an HTML page (Vercel bot challenge) instead of RSS XML when fetched from the n8n server IP. |
| **Root cause** | VentureBeat (and several other media sites) serve Vercel/Cloudflare bot protection challenges to datacenter IP ranges. The n8n instance runs on DigitalOcean, whose IP ranges are flagged by these services. |
| **Fix applied** | The `Read RSS Feed` node has `continueOnFail: true` set. When VentureBeat blocks the request, the feed simply returns 0 articles and the loop continues with the next feed. The missing articles are not logged as errors. |
| **Status** | **Partially resolved.** VentureBeat articles may be intermittently missing from the digest. A future fix could route requests through a residential proxy or RSS proxy service. |
| **Prevention** | When evaluating new RSS feeds, test them manually with `curl` from the server IP before adding to the config. Some feeds work fine from datacenter IPs; others do not. |

---

### Issue 12 — Generate Digest (NIM) Connections Dropping After API Edits

| Field | Detail |
|---|---|
| **Symptom** | After editing the workflow via the n8n REST API, the `Generate Digest (NIM)` node appeared on the canvas with both outputs disconnected (no wires visible). The workflow could not run. |
| **Root cause** | This was a UI rendering glitch. The connections were correctly stored in the workflow JSON but the n8n canvas did not re-render them after a `PUT /api/v1/workflows/:id` call. The canvas showed a stale state. |
| **Fix applied** | Performed a no-op `PUT` (sending back the exact same workflow JSON) to force the n8n frontend to re-render the canvas. After the second save the connections appeared correctly. |
| **Prevention** | After any programmatic workflow edit, reload the workflow in the n8n browser UI and visually verify all connections. If connections appear missing, check the raw JSON first (`GET /api/v1/workflows/:id`) before assuming the connections are actually broken. |

---

### Issue 13 — LLM Outputting Duplicate Header/Footer

| Field | Detail |
|---|---|
| **Symptom** | The delivered Telegram message contained "THE AI BRIEF" and "Built by" appearing twice — once from the LLM output and once from the hardcoded wrapper. |
| **Root cause** | The system prompt instructed the LLM to include "THE AI BRIEF" as a header and "Built by" as a footer. The `Build Telegram Payload` node also prepended and appended these. This resulted in duplication. |
| **Fix applied** | The `Build Telegram Payload` node now owns the header and footer entirely. The system prompt no longer includes these lines. The LLM generates only the numbered stories and `Today's Signal:` section. The `Build Telegram Payload` wraps the raw LLM output with: `header + rawDigest + footer`. |
| **Prevention** | Treat the LLM as responsible for content only (the numbered stories section). Treat `Build Telegram Payload` as responsible for all structural formatting (header, separator lines, footer, branding). Do not let the system prompt include text that `Build Telegram Payload` also outputs. |

---

## 3. How to Debug a Failed Run

Follow these steps in order. Most issues are visible at the first failing node.

### Step 1 — Open Execution History

In n8n, go to **Executions** in the left sidebar. Find the most recent run. Click on it to open the execution detail view.

### Step 2 — Identify the First Red Node

Scroll through the execution canvas. The first node showing a red error badge is your starting point. Nodes after it may show as grey (never ran) or also red (downstream effects).

### Step 3 — Check the Node Output

Click the failing node. In the **Output** tab, you'll see either:
- An error message (look for `message`, `error`, or `statusCode` fields)
- Empty output (0 items) — this often means the upstream data was filtered or the node received nothing

### Step 4 — Check the Node Input

Click the **Input** tab on the same node. Confirm it received data. If Input is empty, the problem is upstream — move back one node.

### Step 5 — Common Failure Patterns

| Symptom | Most Likely Cause | Where to look |
|---|---|---|
| `RSS Feed Config1` → 0 items output | Never happens — it's a Set node | Check Schedule Trigger ran |
| `Loop Over Feeds` output 1 = 0 items | All feeds processed in previous iteration | Check `staticData.feedCount` — may need reset |
| `Tag Articles` → 0 items | `Read RSS Feed` got bot-blocked or returned 0 articles | Check `Read RSS Feed` output for HTML content |
| `Aggregate and Rank` → `waiting: true` for all iterations | `feedCount` tracking broken | Check that `currentRunId` matches in `staticData` |
| `Aggregate and Rank` → `topStories: []` | All articles filtered by freshness | Set `freshnessHours` to `720` for testing |
| `Generate Digest (NIM)` → 401 | NVIDIA NIM API key expired or wrong | Check `Header Auth account` credential in n8n |
| `Generate Digest (NIM)` → 422 | JSON serialization issue | Check `nimPayload` in `Build NIM Payload` output |
| `Send to Telegram` → 400 | `telegramPayload` malformed | Check `telegramPayload` in `Build Telegram Payload` output |
| `Log Digest to Sheets` → 401 | Google OAuth token expired | Re-authenticate `Google Sheets account` credential |

### Step 6 — Manual Node Testing

You can test individual nodes by:
1. Opening the workflow in the editor
2. Right-clicking any node → **Execute Node** (this uses pinned data from previous runs if available)
3. Or pinning test data to an upstream node and running from there

### Step 7 — Check staticData State

If the loop seems stuck or is processing 0 articles after a previous successful run, the `staticData` may be in a bad state. To inspect it:

Run a minimal test execution — the `Aggregate and Rank` node logs `feedsProcessed` and `totalFeeds` in its output when in `waiting` state. If `feedsProcessed` starts at 17 instead of 0, a previous run did not fully reset.

To force a reset: manually trigger the workflow (which generates a new `$execution.id`). The `runId` check at the top of `Aggregate and Rank` will clear `staticData` automatically.

---

## 4. Node-Specific Error Reference

### ⏰ Schedule Trigger1

| State | Output |
|---|---|
| **Healthy** | Fires at 10:00 UTC daily; single item with timestamp |
| **Failed** | Does not fire — check n8n process is running and cron is enabled |
| **Most likely cause of failure** | n8n server restarted and workflow was left inactive |
| **Fix** | Activate the workflow; confirm server is running |

---

### 📋 RSS Feed Config1

| State | Output |
|---|---|
| **Healthy** | Single item with `rssFeeds` (array of 18), `freshnessHours: 24`, `runId`, `telegramBotToken`, `telegramChatId`, `maxStoriesInDigest: 5` |
| **Failed** | Cannot fail — it's a Set node with hardcoded values |
| **Note** | If `googleSheetId` still shows `GOOGLE_SHEET_ID_PLACEHOLDER`, Google Sheets logging will fail silently (with `continueOnFail: true`) |

---

### Generate Feed Items

| State | Output |
|---|---|
| **Healthy** | 18 items, each with `feedUrl`, `feedSource`, `feedTier` |
| **Failed** | 0 items — `rssFeeds` array in config is empty |
| **Fix** | Check `RSS Feed Config1` has a valid `rssFeeds` array |

---

### Loop Over Feeds

| State | Output |
|---|---|
| **Healthy** | Output 1 fires 18 times (once per feed), each with one `feedUrl/feedSource/feedTier` item |
| **Failed** | Fires 0 times — input had 0 items |
| **Note** | Output 0 ("done") is unconnected — termination is handled by `feedCount` in `Aggregate and Rank` |

---

### Read RSS Feed

| State | Output |
|---|---|
| **Healthy** | 5–50 items per feed, each with `title`, `link`, `pubDate`, `contentSnippet` fields |
| **Bot-blocked** | 1 item containing HTML with "Vercel" or "Cloudflare" in the content |
| **Empty feed** | 0 items — feed URL is valid but has no recent articles |
| **Network error** | Error output fires (routed to nothing in current connections — lost silently) |
| **Most likely cause** | Datacenter IP blocked by publisher's CDN |
| **Fix** | `continueOnFail: true` is set — blocked feeds are skipped. No action needed. |

---

### Tag Articles

| State | Output |
|---|---|
| **Healthy** | Same count as `Read RSS Feed` input, each item enriched with `sourceName` and `tier` |
| **Failed** | 0 items — `Read RSS Feed` produced 0 items |
| **Note** | References `$('Loop Over Feeds').item.json.feedSource` — if Loop Over Feeds item context is lost, `sourceName` will be `'Unknown'` |

---

### Aggregate and Rank

| State | Output — waiting |
|---|---|
| **Still collecting** | `{ waiting: true, feedsProcessed: N, totalFeeds: 18 }` |
| **All feeds done** | `{ topStories: [...5 items...], totalCollected: N }` |
| **No valid stories** | `{ topStories: [], empty: true, totalCollected: N }` |
| **Most likely failure** | `feedCount` not resetting → `feedsProcessed` starts at wrong number |
| **Fix** | New execution generates new `runId`, triggering `staticData` reset |

---

### Is Processing Done?

| State | Output |
|---|---|
| **Healthy (true branch)** | Passes `topStories` / `totalCollected` to `Any Stories Today?` |
| **Healthy (false branch)** | Passes `waiting: true` item back to `Loop Over Feeds` |
| **Failed** | Condition expression error — check `$json.waiting` exists |

---

### Any Stories Today?

| State | Output |
|---|---|
| **Healthy (true)** | `topStories.length > 0` — passes to `Build NIM Payload` |
| **Healthy (false)** | `topStories.length === 0` — passes to `No Stories Alert` |

---

### Build NIM Payload

| State | Output |
|---|---|
| **Healthy** | `nimPayload` (valid JSON string), `topStories` array, `totalCollected` number |
| **Failed** | `stories` is null/undefined — `topStories` not passed from `Any Stories Today?` |
| **Fix** | Check `Any Stories Today?` true branch is connected to `Build NIM Payload` |

---

### Generate Digest (NIM)

| State | Output |
|---|---|
| **Healthy** | `{ choices: [{ message: { content: "THE AI BRIEF\n..." } }] }` |
| **401 Unauthorized** | NVIDIA NIM API key expired or wrong credential wired |
| **422 Unprocessable** | `nimPayload` contains malformed JSON |
| **Timeout** | Model taking >30s — increase timeout in HTTP Request node options |
| **Fix for 401** | Update API key in `Header Auth account` credential (`id: zTXjSj3yvDcbHHfG`) |

---

### Build Telegram Payload

| State | Output |
|---|---|
| **Healthy** | `telegramPayload` (valid JSON string), `digestText` (header + LLM content + footer), `topStories`, `totalCollected` |
| **Failed** | `digestText` undefined — `Extract Digest` not connected, or `Generate Digest (NIM)` failed |

---

### Send to Telegram

| State | Output |
|---|---|
| **Healthy** | `{ ok: true, result: { message_id: N, ... } }` |
| **400 Bad Request** | `telegramPayload` is malformed — check `Build Telegram Payload` output |
| **401 Unauthorized** | Bot token invalid — update `telegramBotToken` in `RSS Feed Config1` |
| **403 Forbidden** | Bot not in chat/channel, or chat ID wrong |
| **Fix** | Verify `telegramChatId` by messaging the bot directly and checking the chat ID via `https://api.telegram.org/bot{TOKEN}/getUpdates` |

---

### Log Digest to Sheets

| State | Output |
|---|---|
| **Healthy** | Row appended to `Digest_Log` tab; output confirms append |
| **401** | Google OAuth token expired — re-authenticate credential |
| **404** | Sheet ID or tab name wrong — confirm `Digest_Log` tab exists in the sheet |
| **Note** | `continueOnFail: true` is set — failures are silent and do not block `Digest Complete` |

---

### Error Log

| State | Output |
|---|---|
| **Healthy** | Row appended to `Error_Log` tab |
| **Receives input from** | `Send to Telegram` error branch only (in current connections) |
| **Not receiving input from** | `Read RSS Feed` errors, `Generate Digest (NIM)` errors — those wires are unconnected in current state |
| **Note** | `continueOnFail: true` is set |

---

## 5. Testing Checklist

Use this checklist before every test run. Run through it top-to-bottom.

### Pre-Test Setup

- [ ] Set `freshnessHours` to `720` in `RSS Feed Config1` (prevents empty results from stale feeds)
- [ ] Confirm `staticData` will reset: verify workflow will generate a new `$execution.id` (it always will for a new manual trigger)
- [ ] Confirm NVIDIA NIM API key is valid (test with a simple curl to `https://integrate.api.nvidia.com/v1/chat/completions`)
- [ ] Confirm Telegram bot token is active (send a test message via `https://api.telegram.org/bot{TOKEN}/sendMessage`)
- [ ] Confirm Google Sheets OAuth is not expired (open the credential in n8n and verify last used timestamp)
- [ ] Keep workflow **INACTIVE** during testing — use the "Execute Workflow" button (triangle play icon), not the activation toggle

### During Execution

- [ ] Watch `Generate Feed Items` — confirm output shows 18 items
- [ ] Watch `Loop Over Feeds` cycle through — confirm it fires 18 times
- [ ] Watch `Read RSS Feed` — spot-check 2-3 feeds for real article titles (not HTML)
- [ ] Watch `Aggregate and Rank` — confirm final output has `topStories` array with 5 items and `waiting` is absent/false
- [ ] Watch `Build NIM Payload` — confirm `nimPayload` is a non-empty string
- [ ] Watch `Generate Digest (NIM)` — confirm `choices[0].message.content` contains real digest text
- [ ] Watch `Build Telegram Payload` — confirm `telegramPayload` is valid JSON with `text` field populated
- [ ] Check Telegram — confirm message delivered to chat ID `6086655485`
- [ ] Check Google Sheets — confirm row appended to `Digest_Log`

### Post-Test Cleanup

- [ ] Reset `freshnessHours` back to `24` in `RSS Feed Config1`
- [ ] Review the delivered Telegram message for quality (header, 5 stories, signal, footer all present)
- [ ] If activating for production: enable the workflow toggle, confirm cron shows next run at 10:00 UTC

---

## 6. Frontier AI Intelligence Pipeline — Errors & Fixes

**Workflow pattern:** `Schedule` → `Feed Config` → `Generate Feed Items` → `Loop Over Feeds` → `Route by Type` → three branches (RSS / GitHub / Firecrawl scrape) → per-branch save → `Loopback` → … → `Pipeline Complete`.  
**Reference workflow ID (instance):** see `backend/workflows/rss-pipeline.json` after you run a build script (replace placeholders with your workflow ID on your n8n host).  
**Code source of truth (loop + freshness):** `backend/workflows/frontier-loop-branch-code.js` (imported by `rebuild-pipeline-simple.js`; pushed to n8n via `patch-pipeline-freshness.js`).

### Issue F1 — Firecrawl API `BAD_REQUEST`: `formats` expected array, received string

| Field | Detail |
|---|---|
| **Symptom** | `Firecrawl Scrape` HTTP node returns JSON: `success: false`, `code: "BAD_REQUEST"`, `details` path `["formats"]`, message `Invalid input: expected array, received string`. |
| **Root cause** | Firecrawl `/v1/scrape` expects `formats` as a JSON **array** (e.g. `["markdown"]`). n8n **Body Parameters** (key/value) often serializes array fields as **strings**, which breaks the API contract. |
| **Fix applied** | Set body to **Raw** JSON with an expression that serializes a real array: `={{ JSON.stringify({ url: $json.feedUrl, formats: ["markdown"], onlyMainContent: true, waitFor: 2000 }) }}`. Keep `Content-Type: application/json` and `Authorization: Bearer <FIRECRAWL_API_KEY>`. |
| **Automation** | `backend/workflows/patch-firecrawl-node.js` updates the existing workflow’s `Firecrawl Scrape` node via n8n REST API. |
| **Prevention** | Do not use key-value JSON body fields for `formats`. Always use `JSON.stringify({ ..., formats: ["markdown"], ... })` in a single expression. |

---

### Issue F2 — `Save Scrape Articles` output `[{}]` and no new Supabase rows

| Field | Detail |
|---|---|
| **Symptom** | Save node shows green checkmark but output is `[{}]`; `articles` table unchanged for scrape path. |
| **Root cause** | Often **not** a failed POST: **nothing to insert**. Upstream `Build Scrape Rows` returned `rows: []`, `count: 0` (empty body or PostgREST minimal response). |
| **Fix applied** | Fix **Firecrawl** (F1) and **parse** logic first (`Parse Scraped Content`). Confirm **service role** on Supabase headers for inserts. |
| **Prevention** | Inspect **input** to `Save Scrape Articles` for `count` and `rows` before assuming HTTP failure. |

---

### Issue F3 — `Build Scrape Rows` with `skip: true` and `count: 0`

| Field | Detail |
|---|---|
| **Symptom** | Code node input shows `skip: true`; filter `!i.json.skip && i.json.link` yields no items. |
| **Root cause** | **Downstream of failed scrape or empty parse.** `Parse Scraped Content` sets `skip: true` when Firecrawl returns no markdown or no usable blocks. Not a bug in `Build Scrape Rows` itself. |
| **Fix applied** | Resolve F1 + ensure feed URL returns content (see F4). |
| **Prevention** | Trace **Firecrawl Scrape** output before `Parse Scraped Content`. |

---

### Issue F4 — `Read RSS Feed` 404 (dead feed URL)

| Field | Detail |
|---|---|
| **Symptom** | `Read RSS Feed` returns `error: "Status code 404"` for a configured URL. |
| **Root cause** | Publisher moved or removed the feed (example: `https://stability.ai/blog?format=rss` returned 404). |
| **Fix applied** | Update `companies.rss_feed_url` / `Feed Config` feeds array: either a **working** RSS/Atom URL or switch `source_type` to **`scrape`** and point `rss_feed_url` at a **single HTML page** the Firecrawl branch can scrape (e.g. Stability AI → `https://stability.ai/news-updates`). SQL migration: `backend/sql/migrations/2026-03-25_stability_ai_news_scrape.sql`. |
| **Prevention** | Re-validate feed URLs periodically; treat 404 in `Read RSS Feed` as data/config, not n8n. |

---

### Issue F5 — `freshnessHours` ignored: old GitHub releases and “fresh” scrape rows (March 2026)

| Field | Detail |
|---|---|
| **Symptom** | Inserts include **old** GitHub releases; scrape items look **recent** in DB but titles are old news; changing `Feed Config` → `freshnessHours` seems to do nothing for GitHub/scrape. |
| **Root cause** | In the **per-branch** workflow: **only `Tag RSS Articles` applied freshness.** **`Parse GitHub Atom` did not filter by date.** **`Parse Scraped Content` set `pubDate` to `new Date()` for every block**, so every scrape row passed any recency check. **`Tag RSS Articles`** also used `if (!pubDate) return true` and defaulted missing dates to “now”, letting bad rows through. |
| **Fix applied** | Centralized logic in `frontier-loop-branch-code.js`: filter GitHub entries by `<updated>` vs `freshnessHours`; extract real dates from scrape markdown (skip blocks without parseable dates); strict RSS date handling; **`Build RSS Rows` / `Build GitHub Rows` / `Build Scrape Rows`** all re-apply the same freshness window. Pushed to n8n with `patch-pipeline-freshness.js`. Merge-style workflow (`build-rss-pipeline.js`): aggregate step no longer keeps items with missing `pubDate`; `Parse Scraped Content` reuses the same scrape parser module. |
| **Prevention** | Any new branch must apply **`Feed Config` → `freshnessHours`** before insert, or rely on the shared **`buildRowsCode`** filter. |

---

### Issue F6 — `/brief` shows “9 months ago” for rows inserted today (UX vs query)

| Field | Detail |
|---|---|
| **Symptom** | Dashboard lists articles with **old** relative times even after freshness fixes. |
| **Root cause** | Next.js `/brief` **queries** by **`created_at`** (last 7 days) but **displays** **`formatDistanceToNow(article.published_at)`**. A GitHub release ingested today keeps **`published_at` = release date** (e.g. 9 months ago). |
| **Fix applied** | **Behavioral:** freshness filters now align **`published_at`** with the ingest window so fewer stale-dated rows insert. **Optional product change (not required for correctness):** filter or sort by `published_at` in the query, or show both timestamps — see `frontend/app/brief/page.tsx`. |
| **Prevention** | Do not assume the chip “X ago” matches the “last 7 days” window; it reflects **publication** time, not insert time. |

---

### Issue F7 — Stale rows cluttering tests after logic changes

| Field | Detail |
|---|---|
| **Symptom** | After fixing freshness, UI still confusing because old rows remain in `articles`. |
| **Root cause** | Historical data inserted before fixes. |
| **Fix applied** | One-time `TRUNCATE TABLE articles RESTART IDENTITY;` (see `backend/sql/migrations/2026-03-25_truncate_articles_for_fresh_test.sql`). **Only run in dev/staging or when you intentionally wipe production news history.** |
| **Prevention** | Truncate or `DELETE` with a clear backup/export policy before major pipeline tests. |

---

### Issue F8 — Loopback nodes output `{ looped: true, branch: N }`

| Field | Detail |
|---|---|
| **Symptom** | `Loopback 0` / `1` / `2` output looks like a useless control object. |
| **Root cause** | **Not an error.** These Code nodes exist only to reconnect each branch to `Loop Over Feeds` after save. |
| **Fix applied** | None required. |
| **Prevention** | Do not treat loopback JSON as article data. |

---

### Issue F9 — Supabase: `ALTER` on columns used by a view

| Field | Detail |
|---|---|
| **Symptom** | SQL error: `cannot alter type of a column used by a view or rule` when changing `api_pricing` column types. |
| **Root cause** | PostgreSQL blocks `ALTER COLUMN ... TYPE` when a view depends on those columns. |
| **Fix applied** | `DROP VIEW IF EXISTS model_latest_pricing;` → `ALTER TABLE` → `CREATE OR REPLACE VIEW model_latest_pricing AS ...` (see `backend/sql/migrations/2026-03-27_api_pricing_two_decimal_places.sql`). |
| **Prevention** | For DDL on referenced columns, drop or recreate dependent views first. |

---

### Frontier pipeline — quick reference scripts

| Script | Purpose |
|--------|---------|
| `backend/workflows/patch-firecrawl-node.js` | PUT: fix `Firecrawl Scrape` raw JSON body (`formats` array). |
| `backend/workflows/patch-pipeline-freshness.js` | PUT: sync all loop-branch Code nodes from `frontier-loop-branch-code.js`. |
| `backend/workflows/fix-freshness-and-firecrawl.js` | Older patch (Firecrawl + freshnessHours); **superseded** for Firecrawl body — prefer `patch-firecrawl-node.js` + `frontier-loop-branch-code.js`. |

**Env:** `N8N_API_KEY` required; optional `N8N_WORKFLOW_ID` if not using default ID in scripts.
