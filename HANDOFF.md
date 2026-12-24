# Handoff

Read this first when picking the project up. Update it whenever the state changes.

## State (December 23, 2026)

The rebuild is on branch `rebuild`, waiting for local testing and feedback. It has not been pushed, merged or deployed.

- Pipeline: 33 sources, all working at the last run.
- Pages: Today, Models, model detail, lab, My models, Sources, RSS, `/models.json`.
- Automation: `.github/workflows/` is written but has never run on GitHub.

## Next steps

1. Owner tests locally and gives feedback.
2. Push `rebuild`, open a pull request, merge to `main`.
3. Create a Vercel project from this repo. Suggested name: `frontier-ai-index`. Framework is Next.js, with no root directory or environment variables needed.
4. In GitHub, run "Refresh data" once by hand and check that it commits and Vercel deploys.
5. Retire the old Vercel project once the new one works.

## Decisions already made

See `docs/DESIGN.md`. In short: no database, no Frontier Score, no shutdown dates, no globe, no AI-written text.

## Good to know

- `npm run refresh` overwrites `data/`. That's expected. Commit it separately from code.
- `data/sources/news-*.json` builds up over time because feeds drop old posts. Don't delete these files.
- Two entries in `data/price-changes.json` (OpenAI, July 30, 2026) were added by hand from OpenAI's announcement. Everything after that is recorded automatically.
- xAI's news page blocks automated readers, and Moonshot and Cohere don't publish readable token prices. Those models rely on catalogues.
- Qwen's blog feed stopped in September 2025, so Qwen news comes only from Hugging Face uploads.
- The old code is in git history and on the local branch `archive/pre-revamp`. `.archive/` holds untracked leftovers, including old Supabase keys. It is ignored by git and can be deleted.

## Adding a lab

1. Add it to `LabId` in `lib/types.ts` and to `LABS` in `lib/labs.ts`.
2. Add its price page and news to `pipeline/sources.ts`.
3. If the price page needs a new parser, add it to `pipeline/prices.ts` with a test.
