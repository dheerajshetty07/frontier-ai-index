# Design

## Purpose

Help people who choose, build with or follow AI models answer three questions: what is new, what it costs, and whether they should switch. Every figure must trace back to a source the reader can open.

## Goals

- Trustworthy: read from the lab first, cross-check, show disagreements.
- Fresh without anyone maintaining it.
- Understandable in a minute by someone who isn't technical.

## Not included, on purpose

- **A score of our own.** The old Frontier Score was subjective. Scores now come from Epoch AI and Arena, credited.
- **Model shutdown dates.** Decided against; not relevant to the audience.
- **AI-written summaries.** Summaries are the lab's own words, so nothing can be made up.
- **Valuations and funding.** No free, reliable primary source exists.
- **The rotating globe** and other decoration.

## Choices

| Question | Chosen | Also considered |
| --- | --- | --- |
| Where data lives | JSON in the repo | Supabase: pauses when idle, needs keys, hides history |
| What runs the pipeline | GitHub Actions | n8n: needs a server. Vercel cron: can't commit files |
| How pages render | Static, rebuilt on each data commit | Live queries: slower and one more thing to fail |
| Release dates and specs | models.dev | Scraping every lab: far more fragile for little gain |

## Price rules

1. The lab's own price page wins.
2. If a catalogue agrees, the price is "confirmed". If they differ, the lab's figure is shown and marked as disputed.
3. Without a lab reading, two agreeing catalogues beat one, and the page says which.
4. The standard first-tier price is used: no caching, batch, long-context or regional rates. DeepSeek uses its off-peak rate, and Qwen its international rate.

## Look

The idea is a marked-up document. Yellow highlighter means "read at the source" and is used for nothing else except the frontier line. Archivo is the only typeface, with wider letters for headings. The chart is the one bold element; everything else stays quiet.
