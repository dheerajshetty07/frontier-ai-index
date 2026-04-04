---
name: n8n-frontier-workflow
description: >
  Build and maintain the Frontier AI Intelligence Pipeline on n8n at
  https://n8n.example.com. Use this skill for ALL n8n API work on this project.
  Encodes every hard-won lesson from the existing digest workflow and the frontier pipeline build.
---

# n8n Frontier Workflow Skill

This skill is the authoritative guide for building and modifying n8n workflows
on `https://n8n.example.com` for the Frontier AI Intelligence Platform.

## Critical Rules (Read Every Time)

1. **Node.js only for POST/PATCH/PUT** — PowerShell and `curl.exe` on Windows
   silently return 500 errors due to `Content-Length` encoding. Always use
   `node script.js`. Never `Invoke-RestMethod` or `curl.exe` for write operations.

2. **Strip readOnly fields from POST body** — `active`, `id`, `pinData`, `meta`,
   `tags`, `createdAt`, `updatedAt` cause `additionalProperties` 400 errors.
   Allowed POST fields: `name`, `nodes`, `connections`, `settings`, `staticData`.

3. **Never use emojis in node names** — Unicode mismatch between JSON serialization
   and the n8n DB causes silent `"Destination node not found"` errors at runtime
   that look fine on the canvas. Strip all emojis with this sanitizer before writing:
   ```js
   function sanitizeName(n) {
     return n.replace(/[^\x00-\x7F]/g,'').replace(/\s{2,}/g,' ').trim();
   }
   nodes.forEach(n => { n.name = sanitizeName(n.name); });
   ```

4. **Always test with minimal POST first** — before building the full workflow,
   verify `POST /api/v1/workflows` works with `{"name":"test","nodes":[],"connections":{},"settings":{}}`.

5. **Write workflows to .js files** — never inline 50+ lines in `node -e "..."`.
   Use the `backend/workflows/` directory.

6. **Code node sandbox blocks fetch()** — the n8n self-hosted sandbox blocks all
   outbound HTTP from Code nodes. Never call APIs from inside Code nodes.
   Use native HTTP Request nodes chained before/after Code nodes instead.

7. **SplitInBatches output indexes are backwards** — output 0 = "done" (fires once
   when queue exhausted), output 1 = "loop" (fires per item). Always wire the
   processing chain to output 1, not output 0.

8. **Always JSON.stringify() LLM payloads** — article titles contain `"` and `\n`
   that break raw JSON templates. Build the payload as a JS object in a Code node
   and call `JSON.stringify()`. The HTTP Request body becomes `={{ $json.nimPayload }}`.

9. **staticData requires runId reset** — at the start of every Code node that uses
   `$getWorkflowStaticData('global')`, check `staticData.lastRunId !== currentRunId`
   and reset all accumulated state. Without this, a failed run corrupts the next run.

10. **freshnessHours: set to 720 when testing** — AI lab blogs post infrequently.
    Setting `freshnessHours: 24` during testing will return 0 articles. Use 720 (30
    days) to confirm the full pipeline, then reset to 24 for production.

11. **Merge node typeVersion 3** — when merging multiple input branches back into one
    stream, use `n8n-nodes-base.merge` with `typeVersion: 3`.

12. **continueOnFail: true on all external calls** — RSS feeds, Firecrawl scrapes, and
    the NIM API all fail intermittently. Every HTTP Request and rssFeedRead node must
    have `continueOnFail: true` to prevent one bad feed from killing the whole pipeline.

13. **After any PUT /workflows/:id, reload in UI** — the canvas sometimes shows stale
    connection state after a programmatic update. Reload the workflow in the browser
    before assuming connections are broken. Check the raw JSON first via
    `GET /api/v1/workflows/:id` before redoing any connection work.

---

## n8n Instance Reference

| Item | Value |
|------|-------|
| Base URL | `https://n8n.example.com` |
| API base | `https://n8n.example.com/api/v1` |
| Auth header | `X-N8N-API-KEY: <token>` (env: `N8N_API_KEY`) |
| Existing digest workflow | ID `hXDMm1fhjVQZWQuO` — "The AI Brief" — **DO NOT MODIFY** |
| Frontier pipeline workflow | Created by `backend/workflows/build-rss-pipeline.js` |

---

## API Endpoints

```
GET    /workflows              — list all workflows
GET    /workflows/:id          — get one workflow (use to verify connections)
POST   /workflows              — create workflow (Node.js only)
PUT    /workflows/:id          — full replace (Node.js only)
PATCH  /workflows/:id          — partial update
DELETE /workflows/:id          — delete
POST   /workflows/:id/activate
POST   /workflows/:id/deactivate
GET    /credentials            — list credentials (IDs needed for wiring)
GET    /executions             — list recent executions
GET    /executions/:id         — get execution details (for debugging)
```

---

## Node Type Reference (confirmed on this instance)

| Purpose | type | typeVersion |
|---------|------|-------------|
| Schedule Trigger | `n8n-nodes-base.scheduleTrigger` | 1.2 |
| Manual Trigger | `n8n-nodes-base.manualTrigger` | 1 |
| Set / Assign | `n8n-nodes-base.set` | 3.4 |
| HTTP Request | `n8n-nodes-base.httpRequest` | 4.2 |
| Code (JS) | `n8n-nodes-base.code` | 2 |
| IF branch | `n8n-nodes-base.if` | 2.2 |
| Switch/Router | `n8n-nodes-base.switch` | 3 |
| Loop/batch | `n8n-nodes-base.splitInBatches` | 3 |
| Read RSS Feed | `n8n-nodes-base.rssFeedRead` | 1.1 |
| Merge branches | `n8n-nodes-base.merge` | 3 |
| Google Sheets | `n8n-nodes-base.googleSheets` | 4.5 |
| Sticky Note | `n8n-nodes-base.stickyNote` | 1 |
| No Operation | `n8n-nodes-base.noOp` | 1 |

---

## Connection Format

```json
"connections": {
  "Source Node Name": {
    "main": [
      [{ "node": "Target Node Name", "type": "main", "index": 0 }]
    ]
  },
  "Switch Node": {
    "main": [
      [{ "node": "Branch A", "type": "main", "index": 0 }],
      [{ "node": "Branch B", "type": "main", "index": 0 }],
      [{ "node": "Branch C", "type": "main", "index": 0 }]
    ]
  },
  "SplitInBatches Node": {
    "main": [
      [],
      [{ "node": "Process Node", "type": "main", "index": 0 }]
    ]
  }
}
```

---

## Frontier Pipeline Architecture

The frontier pipeline workflow (`build-rss-pipeline.js`) follows this flow:

```
Schedule Trigger (14:00 UTC = 10am ET)
  → Feed Config (Set node: 34 feeds array, freshnessHours, runId, credentials)
  → Generate Feed Items (Code: expand array to 34 individual items)
  → Loop Over Feeds (SplitInBatches, batchSize: 1)
    [output 1: loop] → Route by Type (Switch: rss/github/scrape)
      [rss]    → Read RSS Feed (rssFeedRead) ─────────────┐
      [github] → Fetch GitHub Atom (HTTP GET) → Parse Atom │→ Merge Branches
      [scrape] → Firecrawl Scrape (HTTP POST) → Parse MD  ─┘
    → Tag Articles (Code: attach company_id, tier, source_type)
    → Aggregate and Rank (Code: staticData accumulation + scoring)
    → Is Processing Done (IF: waiting !== true)
      [false] → Loop Over Feeds (loopback, input 0)
      [true]  → Any Articles Today (IF: articles.length > 0)
        [false] → No Articles Alert (HTTP: Telegram)
        [true]  → Build NIM Payload (Code: JSON.stringify)
               → Generate Summaries NIM (HTTP: NVIDIA NIM)
               → Build Supabase Rows (Code: parse NIM response)
               → Save to Supabase (HTTP POST: /rest/v1/articles)
               → Pipeline Complete (Set: status/timestamp)
```

---

## staticData Pattern (mandatory for multi-feed aggregation)

```js
const staticData = $getWorkflowStaticData('global');
const currentRunId = $('Feed Config').first().json.runId;

// ALWAYS reset on new execution
if (staticData.lastRunId !== currentRunId) {
  staticData.collected = [];
  staticData.lastRunId = currentRunId;
  staticData.feedCount = 0;
}

// Accumulate and check completion
staticData.collected.push(...newItems);
staticData.feedCount = (staticData.feedCount || 0) + 1;

if (staticData.feedCount < totalFeeds) {
  return [{ json: { waiting: true } }]; // route back to loop
}

// Final run: process everything
const result = processAll(staticData.collected);

// Reset for next execution
staticData.collected = [];
staticData.feedCount = 0;

return [{ json: { done: true, articles: result } }];
```

---

## Debugging Checklist

| Symptom | Likely Cause | Fix |
|---------|-------------|-----|
| 500 from POST | Using PowerShell/curl | Switch to Node.js |
| `additionalProperties` 400 | readOnly field in body | Strip `active`, `id`, `pinData`, `meta` |
| `Destination node not found` | Emoji in node name | Sanitize names, rebuild connections |
| 0 articles after successful run | staticData not reset | Check runId reset logic |
| 0 articles freshness filtered | `freshnessHours: 24` too strict | Set to 720 for testing |
| NIM returns 401 | API key expired | Update `NVIDIA_API_KEY` env var |
| NIM returns 422 | JSON serialization bug | Ensure `JSON.stringify()` in Code node |
| Supabase 409 on INSERT | Duplicate URL | Confirm `Prefer: resolution=ignore-duplicates` header |
| Pipeline stuck at waiting | feedCount not matching totalFeeds | Verify totalFeeds const matches FEEDS array length |

---

## How to Run the Pipeline Builder

```bash
# Set required env vars first (N8N_API_KEY is already in global env)
$env:SUPABASE_URL = "https://YOUR_PROJECT_REF.supabase.co"
$env:SUPABASE_SERVICE_KEY = "your_service_role_key"
$env:FIRECRAWL_API_KEY = "fc-your_key"

# Run from backend/workflows/
cd d:\AI-frontier-intelligence\backend\workflows
node build-rss-pipeline.js
```
