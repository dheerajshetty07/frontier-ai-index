# Frontier AI Index

**[Open the live site](https://frontier-ai-index.vercel.app/)**

**Which AI model is best, what does it cost, and can you trust the numbers?** Frontier AI Index tracks 101 current models from 13 labs. It brings the labs' own announcements into one feed, reads prices from their pages where it can, checks those against independent sources, and links every figure back to where it came from.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/home-dark.png">
  <img alt="Homepage: a chart of model capability over time, with each lab in its own colour and a line following the best score to date" src="docs/images/home-light.png">
</picture>

## Executive summary

**The problem.** The 13 labs tracked here released 10 models in the 30 days to December 23, 2026. Keeping up means following a long list of blogs, release notes and model pages, and published prices don't always agree. On December 23, both public catalogues this project checks listed a higher price for Gemini 3.8 Flash than Google's own page did. One showed double.

**The solution.** An automated pipeline goes to the source first. It collects announcements, prices and test results from 39 places, cross-checks prices, flags disagreements instead of hiding them, and publishes a website that needs no server or database.

**The result.** A reader can see what launched, open the labs' own posts, compare models on independent tests, and estimate their own monthly cost in everyday terms, such as "20 chats a day".

| | As of December 2026 |
| --- | --- |
| Models with a price read on the lab's own page | 88 of the 95 with a published price |
| Of those, confirmed by a second source | 85 |
| Of those, where sources disagree and the site says so | 3 |
| Sources read on each run | [39](https://frontier-ai-index.vercel.app/sources) ([full list](docs/SOURCES.md)), of which 21 follow the labs' own news and releases |
| Paid services, API keys and databases | None |

## What it does

- **Today:** new models, price changes and lab announcements in one feed, with a chart of how the frontier has moved. The news comes straight from the labs' own blogs, release notes and Hugging Face pages, and links to the original.
- **Models:** search, filter and sort every model. Each has a page listing every price reading and its source.
- **Compare:** up to four models side by side on independent tests, price and context size, with a shareable link.
- **Watchlist:** choose the models you use and how often, then see your monthly cost and cheaper models that score as well.
- **Sources:** every page the site reads, and whether it worked last time.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/compare-dark.png">
  <img alt="Compare page: three models side by side on five independent tests, each with its margin of error, showing which are best or tied" src="docs/images/compare-light.png">
</picture>

*A model is only called best when its lead is larger than the margin of error. Otherwise the site calls it a tie.*

## Architecture

```mermaid
flowchart TB
  subgraph sources["39 public sources"]
    direction LR
    labs["Lab websites<br/>prices, news, changelogs"]
    catalogues["Catalogues<br/>models.dev, OpenRouter"]
    tests["Independent tests<br/>Epoch AI, Arena"]
    other["Hugging Face releases<br/>ECB exchange rate"]
    labs ~~~ catalogues ~~~ tests ~~~ other
  end

  subgraph pipeline["Data pipeline: GitHub Actions, every 6 hours"]
    direction TB
    collect["Collect<br/>each source on its own, with retries"]
    guard{"Looks<br/>healthy?"}
    store["Save as latest good copy"]
    keep["Keep last good copy<br/>and report the failure"]
    derive["Match names, check prices,<br/>detect changes"]
    gate{"Site<br/>builds?"}
  end

  repo[("JSON in Git<br/>full history of every change")]

  subgraph delivery["What people use"]
    direction LR
    site["Static Next.js site on Vercel"]
    feeds["RSS feed and open JSON"]
    site ~~~ feeds
  end

  stop["Nothing published,<br/>run marked as failed"]

  sources --> pipeline
  collect --> guard
  guard -- yes --> store --> derive
  guard -- no --> keep --> derive
  derive --> gate
  gate -- yes --> repo
  gate -- no --> stop
  repo --> delivery
```

The data changes a few times a day and everyone sees the same thing, so there is nothing for a live server to do. Building the site in advance makes it fast, cheap and hard to break, and Git records every change to the data for free.

## Engineering decisions

| Decision | Why | Trade-off accepted |
| --- | --- | --- |
| Store data as files in Git, not a database | No hosting cost or keys, and a public record of every change | Suits hundreds of models, not millions of rows |
| Read each lab's page first and use catalogues as a check | Catalogues can be out of date | 11 price pages to maintain as labs redesign them |
| Show disagreements | Hiding uncertainty would undermine the whole point | The interface has to explain it |
| Use scores from independent testers | Readers can check the method and the results themselves | Very new models have gaps until someone tests them |
| No AI-written text | No risk of a model inventing facts | Summaries are only as good as the lab's own |

### Built to fail safely

- **One broken source can't take down the rest.** Its last good data stays, and the failure appears on the public Sources page.
- **Suspicious results are rejected.** A page that suddenly returns nothing, or under half its usual records, counts as a failure.
- **Parsers return nothing rather than guess.** For example, if the columns in a price table don't line up, no price is published.
- **False price changes are prevented.** Switching source, or a move in the rupee exchange rate, is never reported as a lab changing its price.
- **Data that breaks the site is never published.** Tests run before each refresh, and the full site must build before new data is saved.

## Repository guide

```text
.github/workflows/   Scheduled data refresh, and checks on every change
pipeline/            Collects, parses and cross-checks the data
data/                Published data, and the last good copy of each source
lib/                 Shared types and logic
app/                 Pages, RSS feed and JSON endpoint
components/          Charts, tables and other interface parts
docs/                Source list, design reasoning, working notes and screenshots
```

### Files worth opening

| To see | Open |
| --- | --- |
| How prices are cross-checked and models matched across sources | [`pipeline/derive.ts`](pipeline/derive.ts) |
| How messy web pages become clean data | [`pipeline/prices.ts`](pipeline/prices.ts) |
| How failures are contained | [`pipeline/run.ts`](pipeline/run.ts) |
| Tests, many based on real problems found while building | [`pipeline/pipeline.test.ts`](pipeline/pipeline.test.ts) |
| Interactive charts, built without a chart library | [`components/frontier-chart.tsx`](components/frontier-chart.tsx) |
| Automation | [`.github/workflows/refresh.yml`](.github/workflows/refresh.yml) |
| Every source, by category, with links | [`docs/SOURCES.md`](docs/SOURCES.md) |
| Product and design reasoning | [`docs/DESIGN.md`](docs/DESIGN.md) |

**Built with** TypeScript, Next.js 16, React 19, Tailwind CSS 4, Node.js 24, GitHub Actions and Vercel.

**How it was made.** I set the product direction, scope and design choices, and tested each version. I used Claude Code as an AI pair programmer for research and implementation.

## Known limits

- Response speed isn't compared, because I found no free source I trust.
- Seven models' prices come only from a public catalogue, because the pipeline couldn't read them on the lab's own page. They aren't highlighted as read at the source.
- Monthly costs are estimates from list prices. The assumptions are shown and can be edited.

<details>
<summary>Run it locally</summary>

Needs Node.js 24 or later. No keys or setup.

```bash
npm install
npm run dev       # http://localhost:3000
npm run refresh   # collect fresh data
npm test
```

</details>

## Data credits

Scores and test results from [Epoch AI](https://epoch.ai/benchmarks) (CC BY 4.0). Ratings from the [LMArena leaderboard dataset](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) (CC BY 4.0). Model details from [models.dev](https://models.dev) (MIT). Exchange rates from the European Central Bank. This project is independent and not affiliated with any lab.
