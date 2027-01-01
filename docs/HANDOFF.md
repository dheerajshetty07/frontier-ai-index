# Handoff

Read this first when picking the project up. Update it whenever the state changes.

## State (January 1, 2027)

The rebuild is merged into `main` and live at https://frontier-ai-index.vercel.app/ from a Vercel project connected to this repo.

- Pipeline: 40 sources, all working at the last run. `SOURCES.md` lists them by category.
- Pages: Today, Models, model detail, Compare, lab, Watchlist, Sources, RSS, `/models.json`.
- Automation: the "Check" workflow passes on GitHub. "Refresh data" commits and deploys by itself. It is scheduled four times a day, but GitHub starts it late and completes about three.

## Next steps

1. Update the link in the repo's About box, then retire the old Vercel project once the new one works.

## Decisions already made

See `DESIGN.md`. In short: no database, no Frontier Score, no shutdown dates, no globe, no AI-written text.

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
- The README is written for hiring managers. Its figures are from December 23, 2026 and don't update themselves.
- Sarvam charges in rupees. Its price is converted at the ECB daily rate, and price changes are judged on the rupee figure. No Epoch or Arena data covers it yet, so it isn't in the graphs. `sarvam-105b` switched to new weights (1711) on November 22, 2026, but keeps its February release date.
- xAI is now SpaceXSI (SpaceX Super Intelligence). The site shows the new name, with "formerly xAI" in menus and on the lab page. The internal id is still `xai`, so `/labs/xai` links keep working. Scores match under either name.
- SpaceXSI's news comes from `spacexsi.com/news`. The old address, `x.ai/news`, refuses automated readers.
- New models appear as soon as a lab's price page lists them, marked "details pending" until models.dev has them. `pipeline/listings.ts` does this by remembering every name each page has listed, in `data/listings.json`. Don't delete that file: without it the next refresh starts over and treats everything listed that day as old. Moonshot and Cohere have no readable price page, so their models still wait for models.dev.
- More than six new names on one price page in one refresh is treated as a format change, not launches. The refresh log says so with a line starting "warn".
- Beta labels and list prices are read from the lab's price page. When a printed discount ends, the feed says the discount has ended rather than reporting a plain price rise.
- Moonshot and Cohere don't publish readable token prices. Those models rely on catalogues.
- Qwen's blog feed stopped in September 2025, so Qwen news comes only from Hugging Face uploads.
- The old code is in git history and on the local branch `archive/pre-revamp`. `.archive/` holds untracked leftovers, including old Supabase keys. It is ignored by git and can be deleted.
- `docs/SOURCES.md` is generated from `pipeline/sources.ts` on every refresh, so don't edit it by hand. After changing a source, run `npm run sources`, and update the counts of 40 (three places) and 22 in the README, which are typed in.

## Adding a lab

1. Add it to `LabId` in `lib/types.ts` and to `LABS` in `lib/labs.ts`, and give it a light and a dark colour in `app/globals.css` and a dark one in `app/opengraph-image.tsx`.
2. Add its price page and news to `pipeline/sources.ts`, then run `npm run sources`.
3. If the price page needs a new parser, add it to `pipeline/prices.ts` with a test.
