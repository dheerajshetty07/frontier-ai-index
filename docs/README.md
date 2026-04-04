# Frontier AI — Project Guide

**Purpose:** One place to understand how the platform works, how data moves through it, and what to run when you change the database or automation. For deploy URLs and step-by-step Vercel setup, see [`DEPLOY.md`](./DEPLOY.md). For deep technical handoff to developers, see [`PROJECT_HANDOFF.md`](./PROJECT_HANDOFF.md).

---

## Executive summary (non-technical)

**Frontier AI** is a live dashboard that tracks **34 leading AI companies** and surfaces **news and signals** from their official sources—not generic tech blogs. A scheduled automation (**n8n**) collects articles and metrics, stores them in a managed database (**Supabase**), and the public website (**Next.js on Vercel**) reads that same database to show briefings, company profiles, valuations, and API pricing views.

**In one sentence:** *Robots collect and label intelligence in the background; humans see a clean, always-updating dashboard—without anyone manually copying data into the app.*

### Automation vs manual review

**Most of the product is automated:** n8n pulls feeds, scrapes where configured, generates summaries, and writes to Supabase on a schedule; the Next.js app only reads the database, so the dashboard updates without manual data entry. **Manual work is still needed** when something breaks or changes in the real world: you verify credentials after key rotation, spot-check article quality (feeds go quiet, sites change layout, or the LLM summary is off), adjust **Feed Config** or company rows when a vendor changes URLs, run **SQL** when you intentionally change schema or bulk-edit `companies`, and use **manual “Execute workflow”** in n8n for testing before relying on schedules. Nothing in this stack auto-approves content for correctness—treat the pipeline as *assistive ingestion*, not a substitute for occasional human sanity checks on high-stakes numbers (valuations, pricing).

---

## How the pipeline works (end to end)

1. **Sources** — Each company is configured with a feed strategy: RSS, GitHub release Atom, or web scraping (via Firecrawl) depending on `source_type` (`rss` \| `github` \| `scrape`) in the `companies` table.

2. **Ingestion (n8n)** — On a schedule (or manual run), the **Frontier AI Intelligence Pipeline** workflow loops over feeds, fetches new items, optionally scrapes pages, tags rows with `company_id`, deduplicates, and may call an LLM (e.g. NVIDIA NIM) to produce summaries.

3. **Persistence** — n8n writes to Supabase using the **service role** over the REST API (`POST` to `/rest/v1/articles`, etc.). Rows land in `articles` (and optionally `valuation_history`, `api_pricing` from other workflows).

4. **Dashboard** — The Next.js app runs in the browser with the **anon** Supabase key only. It **reads** `companies`, `articles`, `valuation_history`, and `api_pricing`. The `/brief` page can subscribe to **Realtime** on `articles` so new items appear without a full page reload.

5. **Optional digest** — A Telegram step can post a summary after the pipeline saves to Supabase (if configured).

**Nothing in this flow requires the website to talk to n8n directly.** The shared contract is **Supabase tables** and column names.

---

## Architecture (Mermaid)

```mermaid
flowchart LR
  subgraph sources [Sources]
    RSS[RSS / Atom feeds]
    GH[GitHub releases]
    FC[Firecrawl scrape]
  end

  subgraph n8n [n8n scheduled jobs]
    P[Frontier pipeline]
    V[Valuation tracker]
    A[API pricing monitor]
  end

  subgraph supa [Supabase]
    C[(companies)]
    AR[(articles)]
    VH[(valuation_history)]
    AP[(api_pricing)]
  end

  subgraph web [Next.js on Vercel]
    UI[Dashboard pages]
  end

  RSS --> P
  GH --> P
  FC --> P
  FC --> V
  FC --> A

  P -->|service role REST| AR
  V -->|service role REST| VH
  A -->|service role REST| AP

  C -->|read| UI
  AR -->|read + Realtime| UI
  VH -->|read| UI
  AP -->|read| UI
```

**Roles:**

| Component | Writes | Reads |
|-----------|--------|-------|
| n8n | Yes (Supabase REST, service role) | Feeds / external APIs |
| Next.js (browser) | No (by design) | Supabase (anon key) |
| You (SQL Editor / CLI) | Yes (DDL/DML as needed) | Schema + data |

---

## Backend and frontend integration (simple explanation)

- **Backend** here means **Supabase (PostgreSQL)** plus **automation** (n8n) that fills tables. There is no separate custom API server in this repo.

- **Frontend** is the **Next.js** app under `frontend/`. It uses `@supabase/supabase-js` with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to query tables.

- **Why two keys?** The **anon** key is safe in the browser and respects **RLS** (row-level security). The **service role** key must **only** live in n8n (or server-side scripts) because it bypasses RLS for inserts/updates from pipelines.

- **If you change a table or column:** update **both** `backend/sql/schema.sql` (or migrations) **and** any matching types/queries in `frontend/lib/supabase.ts` and pages that use those fields.

---

## Commands you can run (migrations, updates, deploy)

Paths assume the project root: `d:\AI-frontier-intelligence\` (adjust for your machine).

### Apply database SQL (migrations / one-off updates)

- **Supabase Dashboard (most common)**  
  1. Open [Supabase](https://app.supabase.com) → your project → **SQL Editor**.  
  2. Paste the contents of the file you want (e.g. `backend/sql/schema.sql` for a fresh DB, or `backend/sql/updates/2026-03-25_refresh_top_models_and_pricing.sql` for a targeted update).  
  3. **Run** once.  
  - **Note:** Vercel does **not** run SQL for you; only the database change drives what the app shows on next load.

- **Local copy of SQL** — Keep authoritative scripts in `backend/sql/` and `backend/sql/migrations/` (and `backend/sql/updates/` for dated patches) so you can re-apply or audit changes.

### Sync local CSV after editing company display fields (optional)

If you maintain `data/companies_rows.csv` and use the helper script to align CSV columns with a patch:

```powershell
cd d:\AI-frontier-intelligence
py backend\sql\updates\_apply_csv_models_patch.py
```

On some Windows setups use `python` instead of `py`. Edit the script if your patch logic changes—it is **not** a generic migrator.

### Run the frontend locally

```powershell
cd d:\AI-frontier-intelligence\frontend
npm install
npm run dev
```

### Deploy the frontend to Vercel

```powershell
cd d:\AI-frontier-intelligence\frontend
npx vercel --prod
```

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in the Vercel project settings (see [`DEPLOY.md`](./DEPLOY.md)).

---

## n8n workflow handling

**Instance (reference):** `https://n8n.example.com` — one n8n server hosts **multiple workflows**; each workflow has its **own** schedule (or you run it by hand). Workflow IDs and deep links are in [`DEPLOY.md`](./DEPLOY.md) and [`PROJECT_HANDOFF.md`](./PROJECT_HANDOFF.md).

### Which workflow runs when, and what it does

These are the **default cron expressions** created by the builder scripts in `backend/workflows/` (`scheduleTrigger` nodes). You can change times in the n8n UI; the workflow must be **activated** (toggle) for schedules to fire—**manual runs** (Execute Workflow) work even when the schedule is off.

| Workflow | Default trigger (UTC) | What it does | Writes to |
|----------|-------------------------|----------------|-----------|
| **Frontier AI Intelligence Pipeline** (`build-rss-pipeline.js`) | **Daily** `0 14 * * *` — 14:00 UTC every day | Loops RSS / GitHub Atom / Firecrawl feeds from **Feed Config**, tags `company_id`, dedupes, optional NIM summaries, saves news rows | `articles` |
| **Valuation tracker** (part of `build-valuation-tracker.js`) | **Weekly** `0 12 * * 1` — Monday 12:00 UTC | Scrapes/parses valuation-related sources per workflow design, appends history | `valuation_history` |
| **API pricing monitor** (part of `build-valuation-tracker.js`) | **Daily** `0 15 * * *` — 15:00 UTC every day | Scrapes/parses pricing pages, records model pricing fields | `api_pricing` |
| **Telegram digest** (optional, `add-telegram-to-pipeline.js`) | **No separate schedule** — runs **after** the Frontier pipeline step that saves to Supabase (if you add this branch) | Sends a digest message to Telegram | *(none — notification only)* |

**Frontend mapping:** `/brief` shows **`articles`**; `/valuations` shows **`valuation_history`**; `/pricing` shows **`api_pricing`**. Until a scheduled run completes (or you execute the workflow manually), those pages only show what is already in the database.

### Environment variables (before running builder scripts)

In **PowerShell** (same session as `node`):

```powershell
$env:N8N_API_KEY = "<from n8n Settings → API>"
$env:SUPABASE_URL = "https://YOUR_PROJECT_REF.supabase.co"
$env:SUPABASE_SERVICE_KEY = "<service role from Supabase → Settings → API>"
$env:FIRECRAWL_API_KEY = "fc-..."
# If workflows use NVIDIA NIM:
$env:NVIDIA_API_KEY = "<your key>"
```

### Create or refresh workflows via API (from this repo)

```powershell
cd d:\AI-frontier-intelligence\backend\workflows
node build-rss-pipeline.js
node build-valuation-tracker.js
```

Optional Telegram attachment after the pipeline:

```powershell
node add-telegram-to-pipeline.js
```

Use **Node.js** for these scripts (not raw curl on Windows for POST bodies). See **`skills/n8n-frontier-workflow/SKILL.md`** for API rules, SplitInBatches wiring, and stripping read-only fields from workflow JSON.

### Operational checklist in the n8n UI

1. **Feed Config** — Contains the feed list, `freshnessHours`, and fields downstream nodes expect.  
2. **HTTP nodes** — Firecrawl: `Authorization: Bearer <FIRECRAWL_API_KEY>`. Supabase: `apikey` + `Authorization: Bearer <service role>` for writes.  
3. **Test run** — Execute workflow manually (triangle), confirm rows in Supabase, then enable the schedule.  
4. **Production** — Use `freshnessHours` around **24** for normal runs; use **~720** only when testing sparse feeds.

### JSON exports (for diff / backup)

- `backend/workflows/rss-pipeline.json`  
- `backend/workflows/valuation-tracker.json`  

Fix/patch scripts (`fix-*.js`, `rebuild-pipeline-simple.js`) exist for maintenance—treat as templates; verify against your live workflow IDs.

---

## File and folder dictionary

One line each for **important** paths (repo root = `AI-frontier-intelligence`).

| Path | What it is |
|------|------------|
| **`docs/`** | Human-facing documentation (this guide, deploy, handoff, n8n notes). |
| **`docs/README.md`** | This comprehensive project guide (architecture, commands, dictionary). |
| **`docs/DEPLOY.md`** | Vercel + Supabase + n8n env vars, test-run checklist, live URLs. |
| **`docs/PROJECT_HANDOFF.md`** | Maintainer handoff: invariants, schema summary, workflow IDs, risks. |
| **`docs/n8n-error-handling.md`** | Debugging n8n runs and failures. |
| **`docs/n8n-workflow-reference.md`** | Reference for workflow structure and nodes. |
| **`docs/rss-research.md`** | Notes on RSS/feed research for companies. |
| **`data/`** | Static datasets shipped with the repo. |
| **`data/companies_rows.csv`** | Snapshot of company rows (e.g. CSV export / backup); keep in sync with DB if you use it. |
| **`backend/`** | Everything that is not the Next.js UI: SQL and automation scripts. |
| **`backend/sql/schema.sql`** | Authoritative DDL for core tables (`companies`, `articles`, etc.). |
| **`backend/sql/seed-rss-urls.sql`** | Seed or patch RSS URLs and related columns for `companies`. |
| **`backend/sql/migrations/`** | RLS and incremental SQL (e.g. public read policies). |
| **`backend/sql/updates/`** | Dated one-off SQL patches and optional Python CSV helpers. |
| **`backend/sql/updates/2026-03-26_seed_api_pricing_from_frontier_rates.sql`** | Seeds `api_pricing` from the same March 2026 rate card as the companies refresh (replaces all rows; run in SQL Editor if you need to reapply). |
| **`backend/sql/updates/_apply_csv_models_patch.py`** | Helper to sync `Top_Models` / `Cost_of_Top_Products` into `data/companies_rows.csv` from embedded patch map. |
| **`backend/workflows/build-rss-pipeline.js`** | Creates/updates the main Frontier n8n pipeline via API. |
| **`backend/workflows/build-valuation-tracker.js`** | Creates/updates valuation + API pricing n8n workflows. |
| **`backend/workflows/add-telegram-to-pipeline.js`** | Optional Telegram step after Supabase save. |
| **`backend/workflows/rss-pipeline.json`** | Exported frontier pipeline JSON (backup / diff). |
| **`backend/workflows/valuation-tracker.json`** | Exported valuation/pricing workflows JSON. |
| **`backend/workflows/fix-*.js`** | One-off credential or node fixes (use as templates). |
| **`backend/workflows/rebuild-pipeline-simple.js`** | Simplified pipeline rebuild helper. |
| **`frontend/`** | Next.js app (Vercel root directory). |
| **`frontend/app/`** | App Router pages (routes, layouts, global styles). |
| **`frontend/app/page.tsx`** | Landing / hero. |
| **`frontend/app/brief/page.tsx`** | Article feed with Realtime. |
| **`frontend/app/companies/page.tsx`** | Company table and detail modal. |
| **`frontend/app/valuations/page.tsx`** | Valuation history view. |
| **`frontend/app/pricing/page.tsx`** | API pricing view. |
| **`frontend/app/agi-score/page.tsx`** | AGI score ranking. |
| **`frontend/app/layout.tsx`** | Root layout + fonts/metadata. |
| **`frontend/app/globals.css`** | Global CSS / theme tokens. |
| **`frontend/components/`** | Shared UI: shell, header, page intro, chips. |
| **`frontend/components/site-header.tsx`** | Top navigation + links to main routes. |
| **`frontend/components/app-shell.tsx`** | Layout wrapper for pages. |
| **`frontend/components/page-intro.tsx`** | Reusable page title/description block. |
| **`frontend/components/country-chip.tsx`** | Country display chip. |
| **`frontend/lib/supabase.ts`** | Supabase client, shared types (`Company`, etc.), `computeAgiScore`. |
| **`frontend/lib/country-display.ts`** | Helpers for company/country display names. |
| **`frontend/lib/utils.ts`** | Small shared utilities. |
| **`frontend/.env.local`** | Local env vars (not committed); copy from `.env.local.example`. |
| **`frontend/.env.local.example`** | Template for `NEXT_PUBLIC_SUPABASE_*`. |
| **`skills/rss-discovery/SKILL.md`** | How to discover and validate RSS/GitHub feeds. |
| **`skills/n8n-frontier-workflow/SKILL.md`** | Authoritative n8n API and pipeline conventions for this project. |

---

## Related reading (short)

| Doc | Use when |
|-----|----------|
| [`DEPLOY.md`](./DEPLOY.md) | First-time deploy, env vars, Realtime, n8n test order. |
| [`PROJECT_HANDOFF.md`](./PROJECT_HANDOFF.md) | Changing schema, RLS, or workflows without breaking production. |
| `skills/n8n-frontier-workflow/SKILL.md` | Editing workflows via API or UI safely. |

---

*Last updated: March 2026. Update workflow URLs and file names if your fork diverges.*
