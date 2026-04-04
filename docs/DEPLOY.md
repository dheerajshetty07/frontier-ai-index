# Deployment Guide — Frontier AI Intelligence Platform

## Live URLs

| Item | URL |
|------|-----|
| Frontend (Vercel) | https://frontend-murex-seven-18.vercel.app |
| Frontier AI Pipeline (n8n) | https://n8n.example.com/workflow/tyo0Vz4ucbdfVdSr |
| Valuation Tracker (n8n) | https://n8n.example.com/workflow/cXV7CflDfgMJTDic |
| API Pricing Monitor (n8n) | https://n8n.example.com/workflow/kjniOUoFrT59seTx |

---

## Frontend Deployment (Vercel)

### Prerequisites
- Vercel account linked to GitHub Student Pack
- Supabase project running with all tables created
- `frontend/` folder is the Next.js app

### Step 1 — Install Vercel CLI

```bash
npm install -g vercel
```

### Step 2 — Set Environment Variables in Vercel Dashboard

Go to `vercel.com/dashboard` → Your project → Settings → Environment Variables:

| Variable | Value | Environment |
|----------|-------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://YOUR_PROJECT_REF.supabase.co` | All |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase anon key | All |

Get these from: `app.supabase.com/project/YOUR_REF/settings/api`

### Step 3 — Deploy from frontend/ folder

```bash
cd d:\AI-frontier-intelligence\frontend
vercel --prod
```

On first run: Vercel will ask to link to a project. Select "Create new project" and
name it `frontier-ai-intelligence`.

### Step 4 — Set Up Supabase Realtime

In Supabase dashboard → Database → Replication → enable Realtime for the `articles` table.
The `/brief` page subscribes to INSERT events — this is how it auto-refreshes.

---

## Database Setup (Supabase)

### Step 1 — Run schema.sql
In Supabase Dashboard → SQL Editor → New Query → paste contents of `backend/sql/schema.sql` → Run.

### Step 2 — Run seed-rss-urls.sql
In Supabase Dashboard → SQL Editor → New Query → paste contents of `backend/sql/seed-rss-urls.sql` → Run.

### Step 3 — Enable Realtime
Database → Replication → Source → toggle ON for `articles` table.

### Step 4 — Seed initial valuations (optional one-time backfill)
```sql
INSERT INTO valuation_history (company_id, valuation_label, source_note, recorded_at)
SELECT id, "Valuation_USD", 'Initial seed from companies table', NOW()
FROM companies
WHERE "Valuation_USD" IS NOT NULL AND "Valuation_USD" != '';
```

---

## n8n Workflows (DigitalOcean)

### Step 1 — Set environment variables (PowerShell)
```powershell
$env:SUPABASE_URL = "https://YOUR_PROJECT_REF.supabase.co"
$env:SUPABASE_SERVICE_KEY = "your_service_role_key"  # from Supabase → Settings → API
$env:FIRECRAWL_API_KEY = "fc-your_key"
# N8N_API_KEY and NVIDIA_API_KEY already set in global env
```

### Step 2 — Create the frontier pipeline
```bash
cd d:\AI-frontier-intelligence\backend\workflows
node build-rss-pipeline.js
```

### Step 3 — Create valuation + pricing workflows
```bash
node build-valuation-tracker.js
```

### Step 4 — Wire credentials in n8n UI
Open `https://n8n.example.com` and verify:
- NVIDIA NIM Header Auth credential is wired to "Generate Summaries NIM" node
- Supabase URLs in "Save to Supabase" node are correct

### Step 5 — Test run
In n8n:
1. Open the Frontier AI Intelligence Pipeline workflow
2. Open "Feed Config" node → set `freshnessHours` to `720`
3. Click "Execute Workflow" (triangle button — NOT the activation toggle)
4. Verify articles appear in Supabase `articles` table
5. Open `https://YOUR_VERCEL_APP.vercel.app/brief` → articles should appear
6. Reset `freshnessHours` back to `24`
7. Activate the workflow (toggle) for daily production runs

---

## MCP Credentials (fill in claude_desktop_config.json)

File: `C:\Users\Dheer\AppData\Roaming\Cursor\User\Claude\claude_desktop_config.json`

Replace these placeholders:
- `SUPABASE_PROJECT_REF_HERE` → from `app.supabase.com/project/YOUR_REF` URL
- `FIRECRAWL_API_KEY_HERE` → from `firecrawl.dev/app/api-keys`
- `GITHUB_PAT_HERE` → from `github.com/settings/tokens` (Fine-grained, public repos)

After filling in: **restart Cursor** → Settings → Tools & MCP → all 3 should show green.
