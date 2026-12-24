# Frontier AI Index

Launches, prices and capability scores for current AI models from 13 labs, read from the labs' own pages and refreshed every six hours.

Most model trackers copy each other. This one reads each lab's price page, compares it with two independent catalogues, and shows you where every figure came from, including when sources disagree.

## What you can do with it

- **Today:** see what launched, what changed price, and how the frontier has moved.
- **Models:** sort and filter every current model by price, score, context size or lab. Each model page lists every price reading with a link to its source.
- **Compare:** put up to four models side by side on independent tests, price and context size, see score against price for every model, and share the link.
- **Watchlist:** pick the models you use and say what you do with AI and how often, to see your monthly cost, and newer or cheaper models that score as well.
- **Sources:** see every page the site reads and whether it worked last time.

There is also an RSS feed at `/feed.xml` and the full model data at `/models.json`.

## How it works

```mermaid
flowchart LR
  A[Lab price pages, blogs, changelogs] --> C[Collect each source separately]
  B[models.dev, OpenRouter, Epoch AI, Arena, Hugging Face] --> C
  C --> D[Compare and combine]
  D --> E[JSON committed to this repo]
  E --> F[Static Next.js site on Vercel]
```

GitHub Actions runs the pipeline on a schedule and commits the result, which triggers a new deploy. There is no database, server or API key, so there is little to break and nothing to pay for. The commit history of `data/` is the audit trail.

How it stays reliable:

- **One source failing never breaks the rest.** Its last good data stays in place, and the Sources page shows the failure.
- **Suspicious results are rejected.** If a page suddenly gives nothing, or less than half its usual records, it counts as a failure.
- **Parsers would rather give nothing than guess.** Each bug found while building has a test.
- **A price change needs the same source to report a new number.** Switching sources never creates a false price change.
- **Data that breaks the build is never published.** Tests and a full build run before each data commit.

## Run it

You need Node 24 or later.

```bash
npm install
npm run dev       # http://localhost:3000
npm run refresh   # collect fresh data (about 5 seconds)
npm test
```

## Find your way around

| Path | What it holds |
| --- | --- |
| `pipeline/` | Collectors, price parsers, cross-checking, tests |
| `data/` | Published data, plus the last good copy of each source |
| `lib/` | Types and shared logic |
| `app/`, `components/` | The site |
| `docs/DESIGN.md` | Why it is built this way |
| `HANDOFF.md` | Current state and next steps |

## Data credits

- Capability scores and science, maths and fact tests: [Epoch AI](https://epoch.ai/benchmarks), CC BY 4.0
- Overall and coding ratings from Arena: [LMArena leaderboard dataset](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset), CC BY 4.0
- Exchange rate: European Central Bank
- Model details: [models.dev](https://models.dev), MIT

This project is independent and not affiliated with any lab.
