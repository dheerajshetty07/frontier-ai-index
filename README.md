# Frontier AI Index

Primary-source intelligence dashboard for tracking frontier AI companies: curated **feed** of announcements, **API pricing**, **valuations**, and an **AGI score** view. The UI is a **Next.js** app backed by **Supabase**; optional **n8n** workflows ingest RSS, GitHub Atom, and Firecrawl scrapes into the database.

This repository is intended for **documentation and portfolio** reference. It is **not** wired to continuous deployment: keep your production secrets in Supabase, Vercel, and n8n—not in git.

## Repository layout

| Path | Purpose |
|------|---------|
| `frontend/` | Next.js 16 app (App Router, Tailwind, shadcn-style UI, Recharts) |
| `backend/sql/` | Schema, migrations, and seed SQL for Supabase |
| `backend/workflows/` | Node.js helpers to create or patch **n8n** workflows via REST API |
| `docs/` | Architecture, deployment notes, and handoff documentation |
| `skills/` | Agent skill notes used during development (n8n, RSS, design) |

## Prerequisites

- **Node.js** 20+ (for Next.js and workflow scripts)
- A **Supabase** project (Postgres + API keys)
- (Optional) **n8n** instance with API access, **Firecrawl** API key, and **NVIDIA NIM** if you reproduce the full ingestion stack

## Quick start — frontend only

1. **Clone**

   ```bash
   git clone https://github.com/dheerajshetty07/frontier-ai-index.git
   cd frontier-ai-index/frontend
   ```

2. **Install**

   ```bash
   npm install
   ```

3. **Environment**

   Copy the example file and fill in values from the Supabase dashboard (**Settings → API**):

   ```bash
   cp .env.local.example .env.local
   ```

   Required variables:

   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

   Never commit `.env.local`.

4. **Database**

   Apply SQL from `backend/sql/` to your Supabase project in an order that matches your environment (see `docs/README.md` and `docs/DEPLOY.md` for the full pipeline). At minimum you need tables the app queries (`companies`, `articles`, etc.) and RLS policies that allow **read** with the anon key.

5. **Run**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

6. **Production build (local check)**

   ```bash
   npm run build && npm start
   ```

## Optional — n8n workflow scripts

Scripts under `backend/workflows/` talk to the n8n REST API and embed pipeline configuration. They expect environment variables documented in `backend/.env.example`.

Typical pattern:

```bash
cd backend
# Copy backend/.env.example to backend/.env and fill in values, then:
set N8N_API_KEY=...           # Windows PowerShell: $env:N8N_API_KEY="..."
set N8N_HOST=your-n8n.host
set SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
set FIRECRAWL_API_KEY=...
node workflows/fix-credentials.js
```

Default hostname in code is `n8n.example.com` until you set `N8N_HOST`.

## Deployment (Vercel or other)

- Configure `NEXT_PUBLIC_SUPABASE_*` in your host’s environment (e.g. Vercel project settings).
- This GitHub repo can stay **disconnected** from Vercel if you only want a public code snapshot; deploy manually with the Vercel CLI or connect the repo later if you want preview/production automation.
- `frontend/vercel.json` only sets the framework and build command; it does not grant access to secrets.

## Security notes

- **Do not** commit `.env`, `.env.local`, or `backend/.env`.
- **Do not** commit API keys in workflow scripts; use environment variables (the repo has been scrubbed accordingly).
- Ignore build output: `frontend/.next/` is listed in `.gitignore` (it can embed env values from local builds).

## Further reading

- [`docs/README.md`](docs/README.md) — system overview  
- [`docs/DEPLOY.md`](docs/DEPLOY.md) — deployment checklist  
- [`docs/PROJECT_HANDOFF.md`](docs/PROJECT_HANDOFF.md) — deep handoff  

## License

Project licensing is not set in this snapshot; add a `LICENSE` file if you want a standard OSS terms.

---

**Maintainer:** [dheerajshetty07](https://github.com/dheerajshetty07) · **Repository:** [frontier-ai-index](https://github.com/dheerajshetty07/frontier-ai-index)
