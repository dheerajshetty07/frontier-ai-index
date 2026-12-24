# Handoff

Read this first when picking the project up. Update it whenever the state changes.

## State (December 23, 2026)

The rebuild is on branch `rebuild`, with a first round of feedback applied and a second round of local testing next. It has not been pushed, merged or deployed.

- Pipeline: 39 sources, all working at the last run.
- Pages: Today, Models, model detail, Compare, lab, Watchlist, Sources, RSS, `/models.json`.
- Automation: `.github/workflows/` is written but has never run on GitHub.

## Next steps

1. Owner tests locally and gives feedback.
2. Push `rebuild`, open a pull request, merge to `main`.
3. Create a Vercel project from this repo. Suggested name: `frontier-ai-index`. Framework is Next.js, with no root directory or environment variables needed.
4. In GitHub, run "Refresh data" once by hand and check that it commits and Vercel deploys.
5. Retire the old Vercel project once the new one works.

## Decisions already made

See `docs/DESIGN.md`. In short: no database, no Frontier Score, no shutdown dates, no globe, no AI-written text.

Possible later: alerts on the Watchlist. It has none today, and the page should not suggest it does.

## Good to know

- `npm run refresh` overwrites `data/`. That's expected. Commit it separately from code.
- `data/sources/news-*.json` builds up over time because feeds drop old posts. Don't delete these files.
- Two entries in `data/price-changes.json` (OpenAI, July 30, 2026) were added by hand from OpenAI's announcement. Everything after that is recorded automatically.
- Themes are set by `data-theme` on `<html>`: pale sage (light) and charcoal (dark). Define colours as variables in `app/globals.css`. Don't use CSS `light-dark()`: the first switch relied on it and didn't work.
- Test results use each model's best tested setting. Not every model has taken every test, and new models often have gaps for a few weeks.
- Speed isn't shown. OpenRouter only returns speed figures with an API key.
- Monthly costs come from `lib/usage.ts`: a task, how many a day, and words in and out. The word counts are our guesses and the page says so. There is no coding agent option because no reliable token figure was found; the $13 a day quoted for Claude Code is typed in by hand (read December 2026), so recheck it now and then.
- Phone styles use `max-sm:` or `sm:hidden`, so they can't affect desktop. Each chart is drawn twice, once per size, and CSS shows one.
- The README is written for hiring managers. Its figures are from December 23, 2026 and don't update themselves. Add the live link at the top once the site is deployed.
- Sarvam charges in rupees. Its price is converted at the ECB daily rate, and price changes are judged on the rupee figure. No Epoch or Arena data covers it yet, so it isn't in the graphs. `sarvam-105b` switched to new weights (1711) on November 22, 2026, but keeps its February release date.
- xAI's news page blocks automated readers, and Moonshot and Cohere don't publish readable token prices. Those models rely on catalogues.
- Qwen's blog feed stopped in September 2025, so Qwen news comes only from Hugging Face uploads.
- The old code is in git history and on the local branch `archive/pre-revamp`. `.archive/` holds untracked leftovers, including old Supabase keys. It is ignored by git and can be deleted.

## Adding a lab

1. Add it to `LabId` in `lib/types.ts` and to `LABS` in `lib/labs.ts`, and give it a light and a dark colour in `app/globals.css` and a dark one in `app/opengraph-image.tsx`.
2. Add its price page and news to `pipeline/sources.ts`.
3. If the price page needs a new parser, add it to `pipeline/prices.ts` with a test.
