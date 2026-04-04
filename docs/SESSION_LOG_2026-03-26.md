# Session log — 2026-03-26

Work completed in this session (cosmetic copy, database hygiene, production deploy). No application code was changed during the Vercel step beyond what was already in `frontend/` at deploy time.

---

## 1. UI copy: “Brief” → “Feed”

Display text was updated so the product says **Feed** instead of **Brief**, while the route stayed **`/brief`** (URLs unchanged).

**Files touched (frontend):**

- `frontend/app/page.tsx` — hero/section labels and CTAs (e.g. “Open the Feed”, “Feed” pillar card).
- `frontend/components/site-header.tsx` — desktop nav label “Feed” (still links to `/brief`).
- `frontend/app/brief/page.tsx` — page intro/metadata (“Primary-source feed”, etc.).

**Build:** `npm run build` in `frontend/` completed successfully before deploy.

---

## 2. Supabase: remove four test / pipeline rows from `articles`

**Goal:** Keep `articles` aligned with the curated set **ids 1–15** after removing rows inserted by a recent n8n run.

**Action:** `DELETE FROM articles WHERE id IN (41, 42, 43, 51);`

| id | company_id | source_type | Notes |
|----|------------|---------------|--------|
| 41 | 14 (Baidu) | github | Paddle release `v3.3.1` (GitHub Atom branch). |
| 42 | 20 (Naver) | scrape | Firecrawl scrape of CLOVA page. |
| 43 | 21 (Sarvam) | scrape | Firecrawl scrape (noisy/image URL). |
| 51 | 28 (Figure AI) | scrape | Firecrawl scrape (noisy title). |

**Result:** Table contained **15 rows** with **min(id)=1**, **max(id)=15** after deletion.

**n8n execution ID:** Not stored in `articles`; rows shared `created_at` within seconds (~2026-03-26 18:00 UTC), consistent with **one** Frontier pipeline execution. To find the exact run, use n8n **Executions** filtered by workflow and that time window.

---

## 3. Vercel production deploy

Deployment was performed with the **Vercel CLI** from `frontend/` (for example `npx vercel deploy --prod`). Environment variables for Supabase remain in the **Vercel project dashboard** (`NEXT_PUBLIC_SUPABASE_*`). This GitHub repository is **documentation-only** and is not required for Vercel; connect GitHub to Vercel only if you want automated deploys.

---

## 4. What was not changed

- Git history may exist in a clone of [frontier-ai-index](https://github.com/dheerajshetty07/frontier-ai-index); secrets are not committed.
- No n8n workflow or backend script edits this session.
- No schema migrations; only the four `DELETE` statements above on `articles`.

---

*End of session log.*
