# Frontier AI — Project Handoff

**Product name (UI):** Frontier AI  
**Project type:** Full-stack intelligence platform (Supabase + n8n + Next.js + optional Telegram)  
**Last updated:** March 2026  
**Primary workspace:** `d:\AI-frontier-intelligence\`  
**n8n:** `https://n8n.example.com`  

**Companion doc:** [`DEPLOY.md`](./DEPLOY.md) — Vercel deploy, Supabase Realtime, n8n test-run checklist.

---

## 0. For agentic coding systems (read first)

Use this section to **continue development without breaking production behavior**.

### Architectural invariant (do not violate)

- **n8n writes** → **Supabase** (service role / REST).  
- **Next.js reads** → **Supabase** (anon key, browser-safe).  
- **No direct coupling** between n8n and the Next.js app except through shared tables.

Changing RLS policies, table shapes, or n8n HTTP targets without updating **both** the pipeline and the frontend will break the dashboard.

### Before you change anything

1. Read **`skills/n8n-frontier-workflow/SKILL.md`** before editing or creating n8n workflows via API.
2. Prefer **Node.js scripts** in `backend/workflows/` for `POST`/`PUT` to n8n (Windows PowerShell/curl can break requests).
3. Frontend code lives in **`frontend/`** only; database DDL in **`backend/sql/`**.
4. **Do not commit secrets.** Use environment variables and n8n credentials UI — never paste service keys into markdown or public repos.

### Safe extension points

| Area | Safe to extend |
|------|----------------|
| UI | `frontend/app/`, `frontend/components/` — styling and layout only if backend contracts unchanged |
| New dashboard pages | Add route under `frontend/app/` + nav in `frontend/components/site-header.tsx` |
| n8n | New nodes after existing steps; use same Supabase REST patterns and column names as `schema.sql` |
| Docs | `docs/` updates |

### High-risk areas (extra care)

| Area | Risk |
|------|------|
| `articles` / `api_pricing` / `valuation_history` columns | Frontend `lib/supabase.ts` types and queries must match |
| n8n **Feed Config** JSON | Contains feed list length, `freshnessHours`, keys — must stay consistent with loop/`totalFeeds` logic |
| **SplitInBatches** wiring | Output `1` = loop branch (see skill) |

### Repository note

The workspace may **not** be a git repository. Deployments can use **Vercel CLI** (`npx vercel deploy --prod` from `frontend/`). Initializing git is optional for linking GitHub → Vercel.

---

## 1. Executive vision (unchanged)

**Tagline:** Intel straight from the labs, not the tech press.

- **34 frontier AI companies** in tiers (see CSV / `companies` table).
- **Dashboard:** Next.js app on Vercel reading Supabase.
- **Ingestion:** n8n on a self-hosted instance (scheduled jobs).
- **Telegram:** optional daily digest after the main pipeline (Phase 4 style).

---

## 2. What has been built (as of March 2026)

### 2.1 Database (Supabase PostgreSQL)

| Item | Status |
|------|--------|
| `companies` | **Live** — 34 rows; includes `rss_feed_url`, `source_type`, tier fields |
| `articles` | **Live** — filled by frontier pipeline; supports Realtime |
| `valuation_history` | **Live** — intended for weekly valuation tracker |
| `api_pricing` | **Live** — intended for daily pricing monitor (`context_window`, `pricing_url`, etc.) |
| `rss_validation_log` | **Optional** — from RSS validation tooling |
| Schema source of truth | `backend/sql/schema.sql` |

**Embeddings:** `articles.embedding` column exists for future NIM/pgvector use (Phase 5).

### 2.2 n8n workflows (operational IDs)

| Workflow | Purpose | Link pattern |
|----------|---------|----------------|
| Frontier AI pipeline | RSS + GitHub Atom + Firecrawl → NIM summaries → `articles` | `https://n8n.example.com/workflow/tyo0Vz4ucbdfVdSr` |
| Valuation tracker | Weekly → `valuation_history` | `https://n8n.example.com/workflow/cXV7CflDfgMJTDic` |
| API pricing monitor | Daily → `api_pricing` | `https://n8n.example.com/workflow/kjniOUoFrT59seTx` |

Builder scripts (run from `backend/workflows/` with env vars set):

- `node build-rss-pipeline.js` — frontier pipeline
- `node build-valuation-tracker.js` — valuation + pricing workflows
- `node add-telegram-to-pipeline.js` — **optional** Telegram step after Supabase save

JSON exports also exist: `rss-pipeline.json`, `valuation-tracker.json`.

### 2.3 Frontend (Next.js)

| Item | Details |
|------|---------|
| Location | `frontend/` |
| Framework | Next.js **16** (App Router), TypeScript, Tailwind CSS |
| UI | Custom dark theme; Syne + IBM Plex Sans/Mono; **not** Tremor (deps: Recharts, Lucide) |
| Routes | `/` hero · `/brief` · `/companies` · `/valuations` · `/pricing` · `/agi-score` |
| Data | `@supabase/supabase-js`; `/brief` uses **Realtime** on `articles` inserts |
| Deploy | Vercel — see [`DEPLOY.md`](./DEPLOY.md) for env vars and production URL |

### 2.4 Documentation & skills

| Path | Role |
|------|------|
| `docs/DEPLOY.md` | Vercel + Supabase + n8n runbook |
| `docs/n8n-error-handling.md` | Debugging n8n |
| `skills/n8n-frontier-workflow/SKILL.md` | **Authoritative** n8n API and pipeline rules |
| `skills/rss-discovery/SKILL.md` | RSS / feed discovery |

### 2.5 MCP tooling (local dev)

Cursor (or Claude Desktop) can use Supabase, Firecrawl, GitHub MCPs for SQL and research. **Placeholders** in MCP config must be replaced with real project ref and API keys; restart the IDE after edits. Exact file path depends on the client — see §6.

---

## 3. What remains (prioritized)

### 3.1 Ops & credentials (always relevant)

- [ ] Confirm **Vercel** project has `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for **Production** (and Preview if used).
- [ ] Confirm **Supabase** → Database → Replication → **Realtime enabled** for `articles`.
- [ ] After rotating keys, update **n8n** nodes (Feed Config / HTTP Request) per §5 — pipeline failures are often auth-related.

### 3.2 n8n workflows

- [ ] **Activate** schedules only after a successful manual test (see `DEPLOY.md`).
- [ ] **Valuation / pricing:** Verify Firecrawl + Supabase INSERT nodes match current URLs and **service role** key (scraping sites change layout; parsers may need updates).
- [ ] **Telegram (optional):** Run `add-telegram-to-pipeline.js` if not already applied; configure bot token + chat ID in the new HTTP/Code nodes (never commit tokens).

### 3.3 Product / engineering backlog

| Phase | Item | Notes |
|-------|------|--------|
| 4 | Telegram digest polish | Branding, truncation, error handling |
| 5 | AGI score | Algorithm uses heuristics in `computeAgiScore()` — can enrich with GitHub API |
| 5 | Embeddings deduplication | Use `articles.embedding` + NIM |
| 5 | `/graph` 3D network | Not scaffolded; was aspirational in early plan |
| — | Git + CI | Optional; enables preview deploys on push |

### 3.4 Legacy / do not resurrect blindly

- Old **“The AI Brief”** 18-feed tech-news workflow (ID in skill: `hXDMm1fhjVQZWQuO`) — **do not modify** unless the owner explicitly retires it.

---

## 4. How to wire credentials (n8n + env)

### 4.1 Environment variables (host / CI / shell)

Set before running workflow **builder** scripts:

| Variable | Purpose |
|----------|---------|
| `N8N_API_KEY` | `X-N8N-API-KEY` for `https://n8n.example.com/api/v1` |
| `SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `SUPABASE_SERVICE_KEY` | **Service role** key — required for n8n `INSERT`/`POST` to REST |
| `FIRECRAWL_API_KEY` | `fc-...` — Firecrawl HTTP nodes |
| `NVIDIA_API_KEY` | NIM / LLM HTTP nodes (if used in pipeline) |

**PowerShell example:**

```powershell
$env:N8N_API_KEY = "<from n8n Settings → API>"
$env:SUPABASE_URL = "https://YOUR_PROJECT_REF.supabase.co"
$env:SUPABASE_SERVICE_KEY = "<service_role from Supabase → Settings → API>"
$env:FIRECRAWL_API_KEY = "fc-..."
```

### 4.2 Frontier pipeline — what to wire in the n8n UI

Open the **Frontier AI Intelligence Pipeline** workflow and verify:

1. **Feed Config** (Set node)  
   - Contains the feeds array, `freshnessHours`, and fields used by downstream expressions (e.g. service key references).  
   - If keys are embedded here, **rotate** them in Supabase and update this node in lockstep.

2. **Firecrawl Scrape** (HTTP Request)  
   - Header **`Authorization`**: `Bearer <FIRECRAWL_API_KEY>`  
   - Use a **Credential** in n8n or an expression that pulls from Feed Config — avoid hardcoding in exported JSON if the repo is shared.

3. **Generate Summaries NIM** (or equivalent HTTP node)  
   - **Header auth** for NVIDIA NIM as configured on the instance (often `Authorization: Bearer` with API key).  
   - Must match `NVIDIA_API_KEY` / credential stored in n8n.

4. **Save to Supabase** (HTTP Request)  
   - **URL:** `{SUPABASE_URL}/rest/v1/articles`  
   - **Headers:**  
     - `apikey`: service role key (or expression resolving to it)  
     - `Authorization`: `Bearer <service_role>`  
     - `Content-Type`: `application/json`  
     - `Prefer`: return/representation as needed  
   - Use **service role**, not anon key — RLS may block inserts from anon.

5. **Optional Telegram nodes** (if Phase 4 added)  
   - Bot token: Telegram Bot API — store as n8n **Credential**, not plaintext in repo.

A **programmatic patch** example exists in `backend/workflows/fix-credentials.js` — use it as a **template** only; replace placeholders with env-driven values and **never** commit real keys.

### 4.3 Valuation tracker & API pricing workflows

Same pattern:

- **Firecrawl** nodes: `Authorization: Bearer <FIRECRAWL_API_KEY>`.
- **Supabase REST** nodes: `POST`/`PATCH` to `{SUPABASE_URL}/rest/v1/valuation_history` or `api_pricing` with **service role** in `apikey` + `Authorization`.

After credential changes: **execute manually once**, then enable the schedule.

### 4.4 Frontend (Vercel / local)

| Variable | Where |
|----------|--------|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel → Project → Settings → Environment Variables |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Same — **anon** only (public) |

Never put the **service role** key in `NEXT_PUBLIC_*` or client-side code.

---

## 5. Architecture diagram (data flow)

```
n8n (scheduled)
  → RSS / GitHub Atom / Firecrawl
  → Code nodes (tag company_id, dedupe, NIM summary)
  → HTTP POST → Supabase REST → articles

n8n (weekly/daily)
  → Firecrawl / HTTP → parse → HTTP POST → valuation_history | api_pricing

Next.js (Vercel)
  → Supabase JS (anon) → read tables + Realtime on articles
```

---

## 6. MCP configuration (IDE)

MCP server definitions are **local** to the user’s machine. Typical placeholders:

| Placeholder | Replace with |
|-------------|----------------|
| `SUPABASE_PROJECT_REF_HERE` | Project ref from Supabase dashboard URL |
| `FIRECRAWL_API_KEY_HERE` | From `firecrawl.dev` |
| `GITHUB_PAT_HERE` | Fine-grained PAT for public repo read |

After editing: restart the IDE and confirm MCP servers show connected.

---

## 7. Database schema (summary)

Authoritative DDL: **`backend/sql/schema.sql`**.

**`articles`:** `company_id`, `title`, `url` (unique), `summary`, `published_at`, `source_type` (`rss` \| `github` \| `scrape`), `sentiment`, `tier_score`, `relevance_score`, `embedding`, `created_at`.

**`valuation_history`:** `company_id`, `valuation_usd`, `valuation_label`, `source_url`, `source_note`, `recorded_at`.

**`api_pricing`:** `company_id`, `model_name`, `input_price_per_1m`, `output_price_per_1m`, `context_window`, `notes`, `pricing_url`, `recorded_at`.

---

## 8. Dashboard routes (frontend)

| Route | Data |
|-------|------|
| `/` | Marketing hero; links to `/brief`, `/companies` |
| `/brief` | `articles` (7-day window on `created_at`), tier filter, Realtime refresh |
| `/companies` | `companies` + filters; AGI heuristic from `computeAgiScore()` |
| `/valuations` | `valuation_history` + companies |
| `/pricing` | `api_pricing` + companies |
| `/agi-score` | Ranked list from `companies` + radar chart |

---

## 9. n8n hard rules (short list)

Full detail: **`skills/n8n-frontier-workflow/SKILL.md`**.

1. Node.js only for n8n API writes (no PowerShell/curl for POST body on Windows).  
2. Strip read-only fields from workflow JSON before POST/PUT.  
3. No emojis in node names.  
4. No `fetch()` inside n8n Code nodes — use HTTP Request nodes.  
5. SplitInBatches: wire the **loop** output (index `1`).  
6. LLM bodies: build JSON in Code, pass as stringified payload.  
7. `freshnessHours`: use **~720** for testing sparse feeds, then **24** for production.

---

## 10. Folder layout (reference)

```
d:\AI-frontier-intelligence\
├── docs/
│   ├── PROJECT_HANDOFF.md      ← This file
│   ├── DEPLOY.md               ← Deploy + env + n8n test steps
│   ├── n8n-workflow-reference.md
│   ├── n8n-error-handling.md
│   └── rss-research.md
├── data/
│   └── companies_rows.csv
├── backend/
│   ├── sql/
│   │   ├── schema.sql
│   │   ├── seed-rss-urls.sql
│   │   └── migrations/
│   └── workflows/            ← build-*.js, fix-*.js, *.json exports
├── frontend/                 ← Next.js app (Vercel root = this folder)
│   ├── app/
│   ├── components/
│   ├── lib/
│   └── package.json
└── skills/
    ├── rss-discovery/
    └── n8n-frontier-workflow/
```

---

## 11. Success criteria (maintenance checklist)

### Done

- [x] Supabase schema for `articles`, `valuation_history`, `api_pricing`
- [x] Company RSS / source strategy implemented in pipeline (feeds in n8n config)
- [x] Frontier n8n pipeline created and wired to Supabase
- [x] Valuation + pricing workflows exist in n8n
- [x] Next.js dashboard deployed (Vercel); multiple pages live
- [x] `/brief` Realtime subscription (requires Replication on `articles`)

### Ongoing / verify per environment

- [ ] All n8n credentials and env vars valid after any key rotation
- [ ] Scheduled runs succeed; data appears in Supabase
- [ ] Vercel env matches Supabase project
- [ ] Optional: Telegram digest end-to-end

### Future (Phase 5+)

- [ ] Embedding-based deduplication
- [ ] Richer AGI scoring (e.g. GitHub signals)
- [ ] 3D graph page (if product still wants it)

---

## 12. Quick links

| Resource | URL |
|----------|-----|
| n8n UI | https://n8n.example.com |
| Supabase | https://app.supabase.com |
| Vercel dashboard | https://vercel.com/dashboard |

Production frontend URL: see **`DEPLOY.md`** (may change per deployment alias).

---

*End of handoff — update this file when schema, workflow IDs, or deployment URLs change.*
