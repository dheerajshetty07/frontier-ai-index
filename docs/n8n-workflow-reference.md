---
editor_options: 
  markdown: 
    wrap: 72
---

# The AI Brief — Telegram Digest Workflow Documentation

**Workflow:** The AI Brief - Daily Telegram Digest v1\
**Workflow ID:** \
**n8n Instance:** \
**Built by:** \
**Last Updated:** March 2026

------------------------------------------------------------------------

# PART 1: TECHNICAL DOCUMENTATION

------------------------------------------------------------------------

## Section 1: System Architecture

### Full Node List — Execution Order

| \# | Node Name | Node ID | Type | Description |
|---------------|---------------|---------------|---------------|---------------|
| 1 | ⏰ Schedule Trigger1 | `bb54bf09-...` | `scheduleTrigger` | Fires the workflow daily at 10:00 ET (cron: `0 10 * * *`) |
| 2 | 📋 RSS Feed Config1 | `672967b9-...` | `set` | Defines all configuration: feeds, credentials, thresholds, runId |
| 3 | Generate Feed Items | `gen_feeds` | `code` | Unpacks `rssFeeds` array into 18 individual items for the loop |
| 4 | Loop Over Feeds | `loop_feeds` | `splitInBatches` | Iterates over each feed item one at a time (batch size: 1) |
| 5 | Read RSS Feed | `rss_read` | `rssFeedRead` | Fetches and parses the RSS XML for the current feed URL |
| 6 | Tag Articles | `tag_articles` | `code` | Attaches `sourceName` and `tier` to each article from the feed |
| 7 | Aggregate and Rank | `aggregate_rank` | `code` | Accumulates articles across all 18 feed iterations using `staticData`; scores and ranks when all feeds processed |
| 8 | Is Processing Done? | `is_done_check` | `if` | Routes `waiting: true` items back to the loop; routes final results forward |
| 9 | Any Stories Today? | `digest_n2` | `if` | Checks `topStories.length > 0`; routes to NIM or sends no-content alert |
| 10 | Build NIM Payload | `build_payload` | `code` | Constructs the NVIDIA NIM API request payload using `JSON.stringify` |
| 11 | Generate Digest (NIM) | `digest_n4` | `httpRequest` | Calls NVIDIA NIM (Mistral Large) to generate the written digest |
| 12 | Extract Digest | `digest_n5` | `set` | Extracts `digestText`, `topStories`, and `totalCollected` from NIM response |
| 13 | Build Telegram Payload | `build_telegram_payload` | `code` | Wraps LLM content with header/footer; serializes Telegram API payload |
| 14 | Send to Telegram | `digest_n6` | `httpRequest` | Posts the digest to the configured Telegram chat via Bot API |
| 15 | Log Digest to Sheets | `digest_n7` | `googleSheets` | Appends run metadata and story titles to `Digest_Log` Google Sheet tab |
| 16 | Digest Complete | `digest_n9` | `set` | Terminal node; sets status/timestamp/storiesSent for execution log |
| 17 | No Stories Alert | `digest_n3` | `httpRequest` | Sends a fallback Telegram message when no fresh stories were found |
| 18 | Error Log | `digest_n8` | `googleSheets` | Appends error details to `Error_Log` Google Sheet tab |

**Sticky Notes (informational only, not executed):**

| Node Name | ID | Purpose |
|------------------------|------------------------|------------------------|
| Overview | `sticky_overview` | Canvas overview description |
| Feed Config Note | `sticky_feedconfig` | Instructions for editing feeds/freshness |
| Telegram Note | `sticky_telegram` | Telegram configuration reference |
| Sheets Note | `sticky_sheets` | Google Sheets wiring instructions |

------------------------------------------------------------------------

### Connection Map — Complete Data Flow

```         
⏰ Schedule Trigger1
    └──► 📋 RSS Feed Config1
              └──► Generate Feed Items
                        └──► Loop Over Feeds [input 0]
                                   │
                         [output 0: done] ──► (unconnected)
                         [output 1: loop] ──► Read RSS Feed
                                                    └──► Tag Articles
                                                              └──► Aggregate and Rank
                                                                        └──► Is Processing Done?
                                                                                   │
                                                              [true: not waiting] ──► Any Stories Today?
                                                              [false: waiting]    ──► Loop Over Feeds [input 0] (loopback)
                                                                                                │
                                                                               [true: has stories] ──► Build NIM Payload
                                                                                                              └──► Generate Digest (NIM)
                                                                                                                        │
                                                                                                         [success] ──► Extract Digest
                                                                                                                              └──► Build Telegram Payload
                                                                                                                                        └──► Send to Telegram
                                                                                                                                                   │
                                                                                                                              [success] ──► Log Digest to Sheets
                                                                                                                                                  └──► Digest Complete
                                                                                                                              [error]   ──► Error Log

                                                                               [false: no stories] ──► No Stories Alert
```

------------------------------------------------------------------------

### Infrastructure Details

| Item | Value |
|------------------------------------|------------------------------------|
| **Platform** | n8n self-hosted on DigitalOcean |
| **n8n URL** |  |
| **Workflow ID** |  |
| **Workflow Name** | The AI Brief - Daily Telegram Digest v1 |
| **Schedule** | Daily at 10:00 ET(`0 10 * * *`) |
| **Google Sheets credential** | `googleSheetsOAuth2Api` |
| **NVIDIA NIM credential** | `httpHeaderAuth` |
| **Active Google Sheet ID** |  |
| **Telegram Chat ID** |  |
| **LLM Model** | `mistralai/mistral-large-3-675b-instruct-2512` via NVIDIA NIM |

------------------------------------------------------------------------

## Section 2: Node-by-Node Technical Reference

------------------------------------------------------------------------

### ⏰ Schedule Trigger1

**Type:** `n8n-nodes-base.scheduleTrigger` v1.2\
**ID:**

| Field               | Value                                |
|---------------------|--------------------------------------|
| **Input**           | None (trigger node)                  |
| **Cron expression** | `0 10 * * *` — 10:00 ET every day    |
| **Output**          | Single item with execution timestamp |

**Why 10:00 ET:** , delivering the digest to subscribers before their
workday begins.

**Gotcha:** This node only fires when the workflow is **active**. During
development and testing, use the manual "Execute Workflow" button
instead of activating the workflow.

------------------------------------------------------------------------

### 📋 RSS Feed Config1

**Type:** `n8n-nodes-base.set` v3.4\
**ID:** `672967b9-70e1-4aa7-89ee-0684b86f6fdf`

| Field      | Value                                     |
|------------|-------------------------------------------|
| **Input**  | Schedule Trigger output                   |
| **Output** | Single item with all configuration fields |

**Fields set:**

| Field | Value | Notes |
|------------------------|------------------------|------------------------|
| `rssFeeds` | Array of 18 feed objects | Each has `url`, `source`, `tier` |
| `maxPostsPerRun` | `999` | Effectively unlimited — let scoring decide what to include |
| `telegramBotToken` |  | Active bot token |
| `telegramChatId` |  | Personal chat ID for delivery |
| `maxStoriesInDigest` | `5` | Number of top stories to send |
| `freshnessHours` | `24` | Articles older than this are filtered out |
| `googleSheetId` | `GOOGLE_SHEET_ID_PLACEHOLDER` | **Replaced by actual sheet ID in credentials** — the live Google Sheets nodes use the credential directly, not this field |
| `runId` | `={{ $execution.id }}` | Unique ID per execution — used to reset `staticData` between runs |

**Why `runId` matters:** `Aggregate and Rank` uses `staticData`
(persisted across executions) to accumulate articles. Without `runId`, a
failed or interrupted run would corrupt the next run's data. The `runId`
check resets `staticData` at the start of every new execution.

------------------------------------------------------------------------

### Generate Feed Items

**Type:** `n8n-nodes-base.code` v2\
**ID:** `gen_feeds`\
**Mode:** Run Once for All Items

| Field | Value |
|------------------------------------|------------------------------------|
| **Input** | Single item from `RSS Feed Config1` containing `rssFeeds` array |
| **Logic** | Maps `rssFeeds` array into 18 individual items |
| **Output** | 18 items, each: `{ feedUrl, feedSource, feedTier }` |

``` javascript
const config = $input.first().json;
const feeds = config.rssFeeds;
return feeds.map(feed => ({
  json: {
    feedUrl: feed.url,
    feedSource: feed.source,
    feedTier: feed.tier
  }
}));
```

**Why a separate node:** `Loop Over Feeds` (SplitInBatches) requires
individual items as input. This node converts the single config item
with an embedded array into 18 flat items ready for the loop.

------------------------------------------------------------------------

### Loop Over Feeds

**Type:** `n8n-nodes-base.splitInBatches` v3\
**ID:** `loop_feeds`

| Field | Value |
|------------------------------------|------------------------------------|
| **Input (index 0)** | 18 feed items (from `Generate Feed Items`) OR loopback from `Is Processing Done?` false branch |
| **Batch size** | `1` (processes one feed per iteration) |
| **Output 0 ("done")** | Fires once after all 18 items are processed — **unconnected** |
| **Output 1 ("loop")** | Fires 18 times, once per feed item — connected to `Read RSS Feed` |

**Critical note on output indexes:** In n8n `SplitInBatches`: - Output
**0** = "done" (fires when the queue is exhausted) - Output **1** =
"loop" (fires for each batch item)

This is the opposite of what many developers expect. The done output (0)
is **intentionally left unconnected** here because loop termination is
detected inside `Aggregate and Rank` using `feedCount >= totalFeeds`,
not by the SplitInBatches done signal.

------------------------------------------------------------------------

### Read RSS Feed

**Type:** `n8n-nodes-base.rssFeedRead` v1.1\
**ID:** `rss_read`\
**`continueOnFail: true`**

| Field | Value |
|------------------------------------|------------------------------------|
| **Input** | One item: `{ feedUrl, feedSource, feedTier }` |
| **URL parameter** | `={{ $json.feedUrl }}` |
| **Output** | 5–100 items per feed, each with `title`, `link`, `pubDate`, `isoDate`, `contentSnippet`, `content` |

**Why native rssFeedRead instead of HTTP Request + Code:** n8n's Code
node sandbox on this self-hosted instance blocks all outbound HTTP
(`fetch` is not defined). The native `rssFeedRead` node runs outside the
sandbox and handles RSS fetching natively including XML parsing.

**Gotcha:** Some feeds (e.g. VentureBeat) return HTML bot-challenge
pages from datacenter IPs. `continueOnFail: true` ensures these failures
do not break the loop — they are silently skipped.

------------------------------------------------------------------------

### Tag Articles

**Type:** `n8n-nodes-base.code` v2\
**ID:** `tag_articles`\
**Mode:** Run Once for All Items

| Field | Value |
|------------------------------------|------------------------------------|
| **Input** | All articles from current feed iteration |
| **Logic** | Enriches each article with `sourceName` and `tier` pulled from the current `Loop Over Feeds` context |
| **Output** | Same articles with added `sourceName` and `tier` fields |

``` javascript
const items = $input.all();
return items.map(item => {
  const feedSource = $('Loop Over Feeds').item.json.feedSource || 'Unknown';
  const feedTier = $('Loop Over Feeds').item.json.feedTier || 3;
  return {
    json: {
      title: item.json.title || '',
      link: item.json.link || '',
      pubDate: item.json.pubDate || item.json.isoDate || '',
      description: (item.json.contentSnippet || item.json.content || item.json.summary || '').slice(0, 400),
      sourceName: feedSource,
      tier: feedTier
    }
  };
});
```

**Why this node exists:** `Read RSS Feed` outputs raw feed items but has
no knowledge of which source or tier they came from — that context lives
in the loop item, not the RSS item. This node bridges that gap.

------------------------------------------------------------------------

### Aggregate and Rank

**Type:** `n8n-nodes-base.code` v2\
**ID:** `aggregate_rank`\
**Mode:** Run Once for All Items

| Field | Value |
|------------------------------------|------------------------------------|
| **Input** | Articles from `Tag Articles` (called 18 times, one per feed) |
| **Logic** | Accumulates articles in `staticData`; on final feed, scores, filters, deduplicates, and ranks |
| **Output (waiting)** | `{ waiting: true, feedsProcessed: N, totalFeeds: 18 }` |
| **Output (final)** | `{ topStories: [...], totalCollected: N }` or `{ topStories: [], empty: true, totalCollected: N }` |

**Key logic blocks:**

**1. RunId-based reset:**

``` javascript
const staticData = $getWorkflowStaticData('global');
const currentRunId = $('📋 RSS Feed Config1').first().json.runId;
if (staticData.lastRunId !== currentRunId) {
  staticData.collected = [];
  staticData.lastRunId = currentRunId;
  staticData.feedCount = 0;
}
```

**2. Accumulation:**

``` javascript
staticData.collected.push(...newItems);
staticData.feedCount = (staticData.feedCount || 0) + 1;
const allFeedsProcessed = staticData.feedCount >= totalFeeds; // 18
```

**3. When not all feeds done:** Returns `waiting: true` — routed back to
`Loop Over Feeds` via `Is Processing Done?`

**4. Freshness filter:** Articles older than `freshnessHours` (default:
24) are removed.

**5. Scoring algorithm** (additive — higher is better):

| Factor | Points |
|------------------------------------|------------------------------------|
| Tier 1 source (VentureBeat, TechCrunch, etc.) | +3 |
| Tier 2 source (OpenAI, Anthropic, etc.) | +2 |
| Tier 3 source (n8n Blog, Ben's Bites, etc.) | +1 |
| Published ≤ 6 hours ago | +3 |
| Published 6–12 hours ago | +2 |
| Published 12–18 hours ago | +1 |
| Title contains keyword (launch, release, raises, new, etc.) | +1 per keyword |

**6. Final deduplication:** Removes articles with identical `link` URLs
and also near-duplicate titles (first 40 chars).

**7. Reset after final output:** `staticData.collected = []` and
`staticData.feedCount = 0` are cleared after the top 5 are selected to
prepare for the next run.

------------------------------------------------------------------------

### Is Processing Done?

**Type:** `n8n-nodes-base.if` v2.2\
**ID:** `is_done_check`

| Field | Value |
|------------------------------------|------------------------------------|
| **Input** | Output from `Aggregate and Rank` |
| **Condition** | `$json.waiting` is NOT equal to `true` |
| **True branch (output 0)** | `waiting` is absent or false → final results → `Any Stories Today?` |
| **False branch (output 1)** | `waiting: true` → still accumulating → back to `Loop Over Feeds` |

**Why this node exists:** `Aggregate and Rank` runs 18 times but only
produces a usable result on the 18th run. The intermediate
`waiting: true` outputs must be routed back into the loop, not forward
to `Any Stories Today?`. This IF node acts as the gate.

------------------------------------------------------------------------

### Any Stories Today?

**Type:** `n8n-nodes-base.if` v2.2\
**ID:** `digest_n2`

| Field | Value |
|------------------------------------|------------------------------------|
| **Input** | Final output from `Aggregate and Rank` (via `Is Processing Done?`) |
| **Condition** | `$json.topStories.length > 0` |
| **True branch (output 0)** | Has stories → `Build NIM Payload` |
| **False branch (output 1)** | No stories → `No Stories Alert` |

------------------------------------------------------------------------

### Build NIM Payload

**Type:** `n8n-nodes-base.code` v2\
**ID:** `build_payload`\
**Mode:** Run Once for All Items

| Field | Value |
|------------------------------------|------------------------------------|
| **Input** | `{ topStories: [...5 items...], totalCollected: N }` |
| **Logic** | Formats top stories into a structured prompt; constructs full NIM API payload; `JSON.stringify()`s it |
| **Output** | `{ nimPayload: "...", topStories: [...], totalCollected: N }` |

**Why `JSON.stringify()` is critical:** Article titles and descriptions
often contain double quotes (`"`) and newlines (`\n`). If these were
interpolated directly into a raw JSON string (as the HTTP Request node's
`body` parameter), they would break JSON parsing with
`"invalid character quote"`. `JSON.stringify()` escapes all special
characters automatically.

**LLM model:** `mistralai/mistral-large-3-675b-instruct-2512`\
**Temperature:** `0.7` \| **Max tokens:** `1500` \| **Top-p:** `0.9`

**System prompt instructs the model to:** - Write 5 stories with
3-sentence summaries (what happened, why it matters, business
implication) - Include Source and Link for each story - End with
`Today's Signal:` — one insight about the overall theme - **Not**
include header or footer text (those are added by
`Build Telegram Payload`) - Use plain text only — no markdown asterisks,
underscores, or HTML tags

------------------------------------------------------------------------

### Generate Digest (NIM)

**Type:** `n8n-nodes-base.httpRequest` v4.2\
**ID:** `digest_n4`\
**`continueOnFail: true`**

| Field | Value |
|------------------------------------|------------------------------------|
| **Input** | `{ nimPayload: "..." }` from `Build NIM Payload` |
| **Method** | POST |
| **URL** | `https://integrate.api.nvidia.com/v1/chat/completions` |
| **Auth** | `httpHeaderAuth` credential — "Header Auth account" |
| **Body** | `={{ $json.nimPayload }}` (pre-serialized JSON string) |
| **Content-Type** | `application/json` |
| **Success output (0)** | Full NIM API response with `choices[0].message.content` |
| **Error output (1)** | Unconnected in current workflow (errors are lost silently) |

**Note on error output:** `Generate Digest (NIM)` output 1 is currently
unconnected. A future improvement would route it to `Error Log`.

------------------------------------------------------------------------

### Extract Digest

**Type:** `n8n-nodes-base.set` v3.4\
**ID:** `digest_n5`

| Field | Value |
|------------------------------------|------------------------------------|
| **Input** | NIM API response |
| **Fields set** | `digestText`, `topStories`, `totalCollected` |
| **digestText expression** | `={{ $json.choices && $json.choices[0] ? $json.choices[0].message.content.trim() : 'Digest generation failed' }}` |
| **topStories source** | `$('Build NIM Payload').item.json.topStories` |
| **totalCollected source** | `$('Build NIM Payload').item.json.totalCollected` |

**Why pull topStories from Build NIM Payload:** The NIM response only
contains the text — the original story array lives in
`Build NIM Payload`. This node re-attaches it so downstream nodes can
log story titles to Google Sheets.

------------------------------------------------------------------------

### Build Telegram Payload

**Type:** `n8n-nodes-base.code` v2\
**ID:** `build_telegram_payload`

| Field | Value |
|------------------------------------|------------------------------------|
| **Input** | `{ digestText, topStories, totalCollected }` from `Extract Digest` |
| **Logic** | Wraps LLM `digestText` with hardcoded header and footer; builds Telegram API payload; `JSON.stringify()`s it |
| **Output** | `{ telegramPayload: "...", digestText: "...", topStories: [...], totalCollected: N }` |

**Header (hardcoded):**

```         
THE AI BRIEF — Daily Digest
Your signal in the AI noise
─────────────────────────
```

**Footer (hardcoded):**

```         
─────────────────────────
Today's digest curated from 18 AI sources.
Built by
```

**Why hardcode header/footer here instead of in the prompt:** LLMs can
and do deviate from footer formatting instructions (truncating,
rewriting, omitting). By having the Code node own the header/footer,
they are guaranteed to be consistent and correct in every run regardless
of LLM behavior.

**Telegram send parameters:** `parse_mode: 'Markdown'`,
`disable_web_page_preview: true`

------------------------------------------------------------------------

### Send to Telegram

**Type:** `n8n-nodes-base.httpRequest` v4.2\
**ID:** `digest_n6`\
**`continueOnFail: true`**

| Field | Value |
|------------------------------------|------------------------------------|
| **Input** | `{ telegramPayload: "..." }` from `Build Telegram Payload` |
| **Method** | POST |
| **URL** | `={{ 'https://api.telegram.org/bot' + $('📋 RSS Feed Config1').first().json.telegramBotToken + '/sendMessage' }}` |
| **Body** | `={{ $json.telegramPayload }}` |
| **Success output (0)** | `{ ok: true, result: {...} }` → `Log Digest to Sheets` |
| **Error output (1)** | → `Error Log` |

------------------------------------------------------------------------

### Log Digest to Sheets

**Type:** `n8n-nodes-base.googleSheets` v4.5\
**ID:** `digest_n7`\
**`continueOnFail: true`**\
**Credential:** `googleSheetsOAuth2Api` — "Google Sheets account"

| Field         | Value        |
|---------------|--------------|
| **Sheet ID**  |              |
| **Tab**       | `Digest_Log` |
| **Operation** | append       |

Columns logged: `Timestamp`, `Date`, `Stories Count`, `Story 1-5 Title`
(from `Build Telegram Payload`), `Total Articles Collected`,
`Telegram Status`, `Run ID`

------------------------------------------------------------------------

### Digest Complete

**Type:** `n8n-nodes-base.set` v3.4\
**ID:** `digest_n9`

Terminal node. Sets `status: "Digest delivered"`, `timestamp`,
`storiesSent: 5` for the execution log.

------------------------------------------------------------------------

### No Stories Alert

**Type:** `n8n-nodes-base.httpRequest` v4.2\
**ID:** `digest_n3`\
**`continueOnFail: true`**

Sends a fixed Telegram message:
`"No fresh AI stories found in the last 24 hours. Check RSS feeds."`
when `topStories` is empty.

------------------------------------------------------------------------

### Error Log

**Type:** `n8n-nodes-base.googleSheets` v4.5\
**ID:** `digest_n8`\
**`continueOnFail: true`**\
**Credential:** `googleSheetsOAuth2Api` — "Google Sheets account"

| Field         | Value       |
|---------------|-------------|
| **Sheet ID**  |             |
| **Tab**       | `Error_Log` |
| **Operation** | append      |

Currently receives errors from `Send to Telegram` only.

------------------------------------------------------------------------

## Section 3: Key Logic Explained

### Loop Accumulation Pattern (staticData + feedCount)

The workflow needs to aggregate articles from 18 different RSS feeds
before it can score and rank them. The challenge: n8n's `SplitInBatches`
node processes one feed at a time — each iteration is a separate
execution context with no shared memory.

The solution uses `$getWorkflowStaticData('global')`, which persists a
global object across all executions of the workflow on the same n8n
instance:

``` javascript
const staticData = $getWorkflowStaticData('global');
// staticData.collected accumulates articles across 18 calls
// staticData.feedCount tracks how many feeds have been processed
// staticData.lastRunId detects new runs and resets everything
```

Each time `Tag Articles → Aggregate and Rank` runs: 1. Check if `runId`
changed (new execution) → reset `collected` and `feedCount` to zero 2.
Push current feed's articles into `staticData.collected` 3. Increment
`staticData.feedCount` 4. If `feedCount < 18`: return
`{ waiting: true }` → route back to `Loop Over Feeds` 5. If
`feedCount >= 18`: score and rank everything in `staticData.collected` →
return final results 6. Reset `staticData.collected = []` and
`staticData.feedCount = 0`

------------------------------------------------------------------------

### Scoring Algorithm

Each article receives an additive score. Higher scores win.

```         
Score = Tier Points + Recency Bonus + Keyword Bonus
```

**Tier Points** reward articles from established, high-signal sources: -
Tier 1 (VentureBeat, TechCrunch, The Verge, Wired, Ars Technica, Hacker
News, MIT Tech Review, TLDR AI): **+3** - Tier 2 (Hugging Face, OpenAI,
DeepMind, Anthropic, ArXiv AI, Last Week in AI, Import AI): **+2** -
Tier 3 (n8n Blog, Ben's Bites, Product Hunt AI): **+1**

**Recency Bonus** rewards fresh articles: - ≤ 6 hours old: **+3** - 6–12
hours old: **+2** - 12–18 hours old: **+1**

**Keyword Bonus** (+1 per matching keyword in the title): `launch`,
`release`, `raises`, `new`, `first`, `open source`, `billion`,
`million`, `beats`, `surpasses`, `gpt`, `claude`, `gemini`, `llm`,
`agent`, `model`, `open`, `free`, `announce`

Top 5 articles by score are selected. Near-duplicate titles (same first
40 characters) are removed before final selection.

------------------------------------------------------------------------

### Why JSON.stringify for Both NIM and Telegram Payloads

When article titles contain `"` (double quotes) or `\n` (newlines), they
cannot be safely embedded inside a JSON string template like:

```         
"content": "Story: {{ title }}"
```

If `title = 'OpenAI "quietly" removed safety'`, the result is:

```         
"content": "Story: OpenAI "quietly" removed safety"
```

This is invalid JSON — the inner quotes terminate the string early.

`JSON.stringify()` handles all escaping automatically:

``` javascript
const payload = { content: title };  // JavaScript object, no escaping needed
JSON.stringify(payload);
// → '{"content":"OpenAI \\"quietly\\" removed safety"}'
```

This pattern is applied in: - `Build NIM Payload` → produces
`nimPayload` - `Build Telegram Payload` → produces `telegramPayload`

------------------------------------------------------------------------

### Header/Footer Separation

The LLM is instructed to write only the **story content** (numbered
stories + `Today's Signal:`). It is explicitly told NOT to include a
header or footer.

`Build Telegram Payload` then wraps the raw LLM output:

```         
[hardcoded header]
THE AI BRIEF — Daily Digest
Your signal in the AI noise
─────────────────────────

[LLM output — stories + signal]

[hardcoded footer]
─────────────────────────
Today's digest curated from 18 AI sources.
```

This separation guarantees the branding is always present, always
formatted correctly, and never modified or truncated by the LLM.

------------------------------------------------------------------------

### Deduplication with seenLinks Set

Inside `Aggregate and Rank`, after freshness filtering:

``` javascript
const seenLinks = new Set();
const deduped = valid.filter(a => {
  if (seenLinks.has(a.link)) return false;
  seenLinks.add(a.link);
  return true;
});
```

This removes articles that appear in multiple feeds (common for
widely-covered stories). A second deduplication pass removes
near-duplicate titles before final ranking.

------------------------------------------------------------------------

## Section 4: Configuration Reference

All configuration lives in `📋 RSS Feed Config1`. Edit it directly in
the n8n workflow editor.

### rssFeeds Array

Each feed object:

``` json
{
  "url": "https://venturebeat.com/category/ai/feed/",
  "source": "VentureBeat",
  "tier": 1
}
```

**Tier meaning:**

| Tier | Who | Scoring |
|------------------------|------------------------|------------------------|
| 1 | Mainstream tech/AI news outlets with high signal-to-noise | +3 points |
| 2 | Primary source blogs: AI labs, research orgs, curated newsletters | +2 points |
| 3 | Niche or community sources | +1 point |

**Current feeds (18 total):**

| Source | URL | Tier |
|------------------------|----------------------------|------------------------|
| VentureBeat | `https://venturebeat.com/category/ai/feed/` | 1 |
| TechCrunch | `https://techcrunch.com/feed/` | 1 |
| The Verge | `https://www.theverge.com/rss/ai-artificial-intelligence/index.xml` | 1 |
| Wired | `https://www.wired.com/feed/tag/artificial-intelligence/rss` | 1 |
| Ars Technica | `https://feeds.arstechnica.com/arstechnica/index` | 1 |
| Hacker News | `https://hnrss.org/frontpage?points=100` | 1 |
| MIT Tech Review | `https://www.technologyreview.com/feed/` | 1 |
| TLDR AI | `https://tldr.tech/ai/rss` | 1 |
| Hugging Face | `https://huggingface.co/blog/feed.xml` | 2 |
| OpenAI | `https://openai.com/news/rss/` | 2 |
| DeepMind | `https://deepmind.google/blog/rss.xml` | 2 |
| Anthropic | `https://www.anthropic.com/rss.xml` | 2 |
| Arxiv AI | `https://rss.arxiv.org/rss/cs.AI` | 2 |
| Last Week in AI | `https://lastweekin.ai/feed` | 2 |
| Import AI | `https://www.import-ai.net/feed` | 2 |
| n8n Blog | `https://n8n.io/blog/rss/` | 3 |
| Ben's Bites | `https://bensbites.beehiiv.com/feed` | 3 |
| Product Hunt AI | `https://www.producthunt.com/feed?category=ai` | 3 |

### Other Configuration Fields

| Field | Default | Testing Value | Notes |
|------------------|------------------|------------------|------------------|
| `freshnessHours` | `24` | `720` | Set to 720 when testing to allow older articles through |
| `maxPostsPerRun` | `999` | `999` | Not used in current architecture — kept for reference |
| `maxStoriesInDigest` | `5` | `5` | Controls top N in `Aggregate and Rank` — change the `.slice(0, 5)` call there too |
| `telegramBotToken` |  | — | Update when rotating the bot |
| `telegramChatId` |  | — | Change to `@ChannelUsername` for public channels |
| `googleSheetId` | placeholder | — | Sheet ID is hardcoded in both Google Sheets nodes directly |

------------------------------------------------------------------------

## Section 5: Credentials Required

| Credential | Type | n8n Credential Name | ID | Used In |
|---------------|---------------|---------------|---------------|---------------|
| NVIDIA NIM API Key | HTTP Header Auth (`Authorization: Bearer sk-...`) | "Header Auth account" |  | `Generate Digest (NIM)` |
| Google Sheets OAuth2 | OAuth2 | "Google Sheets account" |  | `Log Digest to Sheets`, `Error Log` |
| Telegram Bot | Hardcoded in config | n/a (stored in `RSS Feed Config1`) | n/a | `Send to Telegram`, `No Stories Alert` |

### Setting Up NVIDIA NIM Credential

1.  Sign up at <https://build.nvidia.com>
2.  Generate an API key
3.  In n8n: **Settings → Credentials → New → HTTP Header Auth**
4.  Name: `Header Auth account`
5.  Header Name: `Authorization`
6.  Header Value: `Bearer YOUR_API_KEY`

### Setting Up Google Sheets Credential

1.  In n8n: **Settings → Credentials → New → Google Sheets OAuth2 API**
2.  Follow the OAuth flow — sign in with the Google account that owns
    the target sheet
3.  Grant read/write access to Google Sheets
4.  Name the credential: `Google Sheets account`

### Telegram Bot Setup

The bot token and chat ID are already configured in `RSS Feed Config1`.
To change: - **Bot token:** Replace `telegramBotToken` value in
`RSS Feed Config1` - **Chat ID:** Replace `telegramChatId` with your
personal chat ID or a channel username (`@YourChannel`)

To find your personal chat ID: message the bot, then open
`https://api.telegram.org/bot{TOKEN}/getUpdates` in your browser.

------------------------------------------------------------------------

## Section 6: Google Sheets Schema

### Digest_Log Tab

| Column | Source | Description |
|------------------------|------------------------|------------------------|
| `Timestamp` | `new Date().toISOString()` | ISO timestamp of the run |
| `Date` | `new Date().toLocaleDateString('en-US')` | Human-readable date |
| `Stories Count` | `$('Build Telegram Payload').item.json.topStories.length` | Number of stories sent |
| `Story 1 Title` | `topStories[0]?.title` | Title of top story |
| `Story 2 Title` | `topStories[1]?.title` | Title of 2nd story |
| `Story 3 Title` | `topStories[2]?.title` | Title of 3rd story |
| `Story 4 Title` | `topStories[3]?.title` | Title of 4th story |
| `Story 5 Title` | `topStories[4]?.title` | Title of 5th story |
| `Total Articles Collected` | `$('Build Telegram Payload').item.json.totalCollected` | Total articles before top-5 selection |
| `Telegram Status` | `$('Send to Telegram').item.json.ok ? 'SENT' : 'FAILED'` | Delivery confirmation |
| `Run ID` | `$execution.id` | n8n execution ID for cross-referencing |

### Error_Log Tab

| Column | Source | Description |
|------------------------|------------------------|------------------------|
| `Timestamp` | `new Date().toISOString()` | ISO timestamp of error |
| `Node Name` | `$json.execution?.lastNodeExecuted` | Which node threw the error |
| `Error Message` | `$json.message || $json.error` | Error text (truncated to 300 chars) |
| `Run ID` | `$execution.id` | n8n execution ID |

------------------------------------------------------------------------

------------------------------------------------------------------------

# PART 2: NON-TECHNICAL DOCUMENTATION

------------------------------------------------------------------------

## Section 1: What This Is — Plain English

Every morning, there is an enormous amount of AI news published across
dozens of websites, newsletters, research blogs, and tech publications.
No one has time to read all of it. But if you're a founder or operator,
missing a major AI announcement can mean falling behind competitors who
are already using new tools, models, or techniques.

Think of this system like a personal news assistant that wakes up before
you do. It visits 18 different AI news sources at once, reads through
everything published in the last 24 hours, and picks the 5 stories most
likely to matter to you. Then it hands those 5 stories to an AI writing
assistant (similar to how you'd brief a smart intern), which writes a
clean, punchy summary of each story in plain business language. The
finished digest is then delivered directly to your Telegram — no app to
open, no algorithm deciding what you see, no ads.

The whole process happens automatically every day. Once set up, it runs
itself with no human input needed. The only things that need occasional
attention are refreshing the news sources if a feed goes down, and
wiring in Google Sheets credentials so the logs work.

This was built by as both an internal tool and a proof of concept for
automated content systems that can be white-labeled for clients.

------------------------------------------------------------------------

## Section 2: How It Works — Simplified Step by Step

Every day at 10am (UTC), the following happens automatically:

1.  A timer fires and the workflow wakes up.
2.  The system loads a list of 18 RSS news sources along with all its
    settings.
3.  It breaks that list into 18 individual feed addresses, one per step.
4.  It loops through each feed one at a time.
5.  For each feed, it fetches the RSS XML and reads the article
    headlines and summaries.
6.  It stamps each article with the name and quality tier of the source
    it came from.
7.  It adds each batch of articles to a running list (remembered between
    loop steps).
8.  When all 18 feeds have been processed, it scores every article —
    newer and higher-tier sources score higher.
9.  It removes duplicate articles and picks the top 5 by score.
10. It checks whether any qualifying articles exist — if not, it sends a
    short alert to Telegram saying no stories were found today.
11. If stories were found, it packages the top 5 into a structured
    prompt for the AI writing model.
12. It sends the prompt to NVIDIA's AI API (running the Mistral Large
    model) and receives a written digest.
13. It wraps the AI-written content with a fixed header and footer.
14. It delivers the finished digest to Telegram.
15. It logs the run details (stories sent, titles, delivery status) to
    Google Sheets.
16. It marks itself as complete.

------------------------------------------------------------------------

## Section 3: Node Explanations for Non-Technical People

**Schedule Trigger** — This is the alarm clock. It tells the whole
system to start running once a day at 10am UTC. Without this, nothing
would happen automatically.

**RSS Feed Config** — Think of this as the settings file. It stores the
list of 18 news sources the system reads, how fresh an article needs to
be (24 hours by default), how many stories to include in the digest (5),
and the Telegram details for where to send it. Everything configurable
lives here.

**Generate Feed Items** — The RSS Feed Config holds all 18 sources as a
single list. This node breaks that list apart so the next step can
handle them one at a time, like pulling envelopes out of a stack.

**Loop Over Feeds** — This is the assembly line belt. It takes the 18
feed addresses and passes them to the next step one by one, waiting for
each to finish before sending the next.

**Read RSS Feed** — For each news source, this node visits the source's
RSS address and downloads the latest article headlines and summaries.
RSS is a standard format that most news sites and blogs publish — it's
like a structured list of recent posts.

**Tag Articles** — After downloading articles, the system needs to
remember which source each article came from and whether that source is
high-quality or lower-priority. This node stamps that information onto
each article before passing it along.

**Aggregate and Rank** — This is the editor's desk. It collects articles
from all 18 feeds into one pile (across all 18 loop iterations), removes
articles that are too old, removes duplicates, scores everything based
on source quality and freshness, and picks the top 5. It uses a
behind-the-scenes memory system to accumulate articles across all the
loop steps.

**Is Processing Done?** — After each of the 18 feeds is processed, this
checkpoint asks: "Have all 18 feeds been handled yet?" If no, it sends
the workflow back to keep looping. If yes, it lets the workflow proceed
to the next stage.

**Any Stories Today?** — A simple check: did we end up with at least one
qualifying story? If yes, proceed to writing the digest. If no, send a
short "nothing today" alert to Telegram instead.

**Build NIM Payload** — This node prepares the writing brief for the AI
model. It formats the 5 top stories into a clear, structured list and
writes the instructions for how the AI should write the digest. It also
handles some technical formatting to make sure the message is sent to
the AI correctly, regardless of whether article titles contain unusual
characters.

**Generate Digest (NIM)** — This node sends the writing brief to
NVIDIA's AI API (running the Mistral Large language model) and receives
back the written digest. The AI writes 3-sentence summaries for each
story and a "Today's Signal" closing insight.

**Extract Digest** — After the AI responds, this node pulls out the
written text and makes it available to the next step. It also keeps the
original story list attached so it can be logged later.

**Build Telegram Payload** — This node takes the AI-written content and
wraps it in a standard template: a branded header at the top, the AI
content in the middle, and a branded footer at the bottom. It also
handles the technical formatting needed to send text messages to
Telegram correctly.

**Send to Telegram** — This node delivers the finished digest to the
configured Telegram chat. It uses Telegram's API (the system that powers
Telegram bots) to send the message.

**Log Digest to Sheets** — After delivery, this node records the run
details — timestamp, story titles, total articles collected, and whether
the Telegram send succeeded — in a Google Sheets spreadsheet for
tracking and review.

**Digest Complete** — The final step. It marks the workflow run as
finished with a success status and timestamp.

**No Stories Alert** — If no qualifying stories were found (all feeds
were empty or too old), this node sends a short alert to Telegram so you
know the digest didn't run that day.

**Error Log** — If anything goes wrong during Telegram sending, this
node records the error details in a separate Google Sheets tab for
review.

------------------------------------------------------------------------

## Section 4: What You Can Customize Without Technical Help

### Things you can change directly in the `RSS Feed Config` node

| What to change | Where | How |
|------------------------|------------------------|------------------------|
| Add a new RSS feed | `rssFeeds` array in `RSS Feed Config` | Add a new object: `{ "url": "...", "source": "Name", "tier": 1 }` |
| Remove an RSS feed | `rssFeeds` array in `RSS Feed Config` | Delete the object for that feed |
| Change the delivery time | `Schedule Trigger` node | Change the cron expression (e.g. `0 8 * * *` = 8am UTC) |
| Change number of stories | `maxStoriesInDigest` in `RSS Feed Config` | Change `5` to any number — also update `.slice(0, 5)` in `Aggregate and Rank` code |
| Change freshness window | `freshnessHours` in `RSS Feed Config` | Change `24` to any number of hours (720 = 30 days for testing) |
| Send to a different Telegram account | `telegramChatId` in `RSS Feed Config` | Change to your personal chat ID, or `@YourChannelUsername` for a channel |

### Editing the Header and Footer Text

The header and footer of every digest message are defined in the
`Build Telegram Payload` node. Open the node and find these two
constants:

```         
// EDIT HEADER AND FOOTER HERE ANYTIME
const header = 'THE AI BRIEF — Daily Digest\n...'
const footer = '\n─────────────────────────\n...'
```

Change these strings to whatever you want to appear at the top and
bottom of every digest. No other changes are needed.

------------------------------------------------------------------------

## Section 5: Next Steps

### Next Step 1 — Expanding RSS Feeds

The current 18 feeds provide good coverage of mainstream AI news. Here
are recommended additions:

| Source | URL | Suggested Tier |
|------------------------|------------------------|------------------------|
| Reddit r/MachineLearning | `https://www.reddit.com/r/MachineLearning/.rss` | 2 |
| Reddit r/artificial | `https://www.reddit.com/r/artificial/.rss` | 3 |
| There's An AI For That | `https://theresanaiforthat.com/feed/` | 3 |
| AI Tools FYI | Check for RSS at `https://aitools.fyi` | 3 |
| The Rundown AI | Check for RSS/newsletter feed | 2 |
| AI Supremacy (Substack) | `https://aisupremacy.substack.com/feed` | 2 |
| The Algorithmic Bridge | `https://thealgorithmicbridge.substack.com/feed` | 2 |
| Eye on AI | `https://www.eye-on.ai/podcast-feed` | 2 |

**How to evaluate a new feed:** 1. Open the RSS URL in your browser —
confirm it returns valid XML (not HTML) 2. Check from your server IP if
possible — some feeds are datacenter-blocked 3. Look at posting
frequency — if it posts less than once a week, it may rarely contribute
to the digest 4. Check article quality — scan recent titles for business
signal vs. clickbait

**How to add a feed (low-tech method):** 1. In n8n, open the workflow
editor 2. Click `RSS Feed Config1` node 3. Find the `rssFeeds` array
field 4. Add a new row with `url`, `source`, and `tier` values 5. Save
the node

**Note on feed count:** The `Aggregate and Rank` node uses
`$('📋 RSS Feed Config1').first().json.rssFeeds.length` to know when all
feeds are done. If you add or remove feeds, the count updates
automatically — no code change needed.

------------------------------------------------------------------------

### Next Step 2 — Scaling to a Public Telegram Channel

**What changes are needed:**

To go from personal digest (delivered to you) to a public Telegram
channel (delivered to subscribers):

1.  **Create a Telegram channel** — Open Telegram → New Channel → set a
    name like `@AIBriefByCordexa`
2.  **Add your bot as admin** — Open the channel → Edit → Administrators
    → add your bot with "Post Messages" permission
3.  **Update `telegramChatId`** — In `RSS Feed Config1`, change to
    `@YourChannelUsername`
4.  No other changes are needed — the rest of the workflow is
    channel-agnostic

**Growing a Telegram channel audience:** - Cross-post channel links in
AI communities (Reddit, LinkedIn, Twitter/X) - Add the channel link to
your personal website and email signature - Partner with other AI
newsletters for cross-promotion - Maintain consistency — daily delivery
is the core value proposition; subscribers expect it - Run a launch
campaign: first 7 days free preview, then promote

**Monetization options for a public AI digest channel:** - **Sponsored
placements:** Charge AI tool companies for a sponsored story slot
(common in AI newsletters: \$500–\$5,000 per placement depending on
audience size) - **Premium tier:** Offer a paid Telegram group with
extended digests, deeper analysis, or weekly roundups - **Affiliate
links:** Include affiliate links for AI tools mentioned in the digest -
**Lead gen for Cordexa:** Use the channel to demonstrate Cordexa's
automation capabilities to potential clients

**Future architecture for multiple subscribers with different
preferences:**

A more advanced version could support per-subscriber topic filtering: 1.
Each subscriber registers preferences (e.g. "only research papers" or
"only product launches") 2. A routing layer scores and filters the
ranked stories per subscriber 3. Individual digests are sent via the
Telegram Bot API in a loop

This would require: - A subscriber database (Google Sheets or a
lightweight database) - A modified `Build NIM Payload` node that
generates a prompt per subscriber profile - Replacing the single
`Send to Telegram` node with a loop over subscribers

**This system as a white-label service:**

The current workflow is a working proof of concept for an automated
content distribution system. can offer this as a fully managed service
for: - Media companies wanting automated AI newsletters - Enterprise
teams needing internal AI intelligence briefings - Investors wanting
deal flow monitoring from AI company news - Agencies building content
automation for clients

Contact:

------------------------------------------------------------------------

## Section 6: About This Build

This workflow was designed and built by as an internal tool for daily AI
news monitoring and as a proof of concept for automated content
distribution systems.

The build demonstrates: - Full automation of a content pipeline from
source to delivery - Integration of a large language model (NVIDIA NIM /
Mistral Large) for content generation - Reliable handling of real-world
data quality issues (bot-blocked feeds, special characters in content,
OAuth token management) - Robust loop architecture for aggregating data
across multiple sources before ranking

All source code is managed via the n8n workflow editor and the local
project at `d:\rss-twitter-automation`.

**Website:** \
**Workflow ID:** \
**Platform:** n8n self-hosted on DigitalOcean
