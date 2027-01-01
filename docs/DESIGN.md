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
| Models the catalogue doesn't have yet | Shown from the lab's price page, marked "details pending" | Waiting for the catalogue: Grok 5 was missed at launch |

## Price rules

1. The lab's own price page wins.
2. If a catalogue agrees, the price is "confirmed". If they differ, the lab's figure is shown and marked as disputed.
3. Without a lab reading, two agreeing catalogues beat one, and the page says which.
4. The standard first-tier price is used: no caching, batch, long-context or regional rates. DeepSeek uses its off-peak rate, and Qwen its international rate.

5. Prices in another currency are converted at the European Central Bank's daily rate, with the printed price shown beside them. Converted prices agree with a catalogue when they are within 5%.

## Usage

People don't know how many tokens they use, so the site asks what they do and how often. Every assumption is visible and editable, and developers can still enter tokens. 100 tokens count as 75 words, OpenAI's rule of thumb.

## Performance rules

1. Only independent results count, never a lab's own claims.
2. Overall, science, maths and facts come from Epoch AI. Coding comes from Arena, where people pick the better of two answers.
3. Each model is shown at its best tested setting, with a margin of error.
4. A model is called best only if no other model's margin reaches its score. Otherwise they are tied.
5. OpenAI funded the maths test, FrontierMath, and has exclusive access to part of it. The site says so next to the score.
6. No radar charts: their shape depends on the order of the axes, and they hide the margin of error.

## Look

The idea is a marked-up document. Yellow highlighter means "read at the source" and is used for nothing else. Light mode is pale sage and dark mode is charcoal. Archivo is the only typeface, with wider letters for headings. The charts are the bold element; everything else stays quiet.

Each lab has a colour inspired by its brand, moved where two brands clash, with at least 3:1 contrast against the card. Colour is never the only clue: names appear on hover, on focus and in the key, and choosing a lab in the key fades the rest.
