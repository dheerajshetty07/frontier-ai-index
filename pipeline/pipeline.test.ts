import assert from "node:assert/strict";
import { test } from "node:test";
import { labForOrganisation } from "../lib/labs.ts";
import type { Model, NewsItem, PriceReading } from "../lib/types.ts";
import { checkPrice, findAnnouncement, priceChanges } from "./derive.ts";
import * as pages from "./html-news.ts";
import { epochResults } from "./benchmarks.ts";
import { displayName, pendingModels, trackListings } from "./listings.ts";
import { merge } from "./merge.ts";
import * as news from "./news.ts";
import * as prices from "./prices.ts";
import { sourcesDoc } from "./sources-doc.ts";
import { SOURCES, type CatalogueModel } from "./sources.ts";
import { clip, day, key } from "./text.ts";

test("names match across sources but versions stay distinct", () => {
  assert.equal(key("Claude Opus 5.6"), key("claude-opus-5-6"));
  assert.equal(key("GPT-6.3 Astra (Max)"), key("gpt-6.3-astra"));
  assert.notEqual(key("Claude Opus 5"), key("Claude Opus 5.5"));
});

test("the sources document lists every source, even in a category it doesn't know", () => {
  const extra = { name: "Example", url: "https://example.com", provides: "Something new" };
  const doc = sourcesDoc([...SOURCES, extra]);
  for (const s of [...SOURCES, extra]) assert.ok(doc.includes(`- [${s.name}](${s.url})`), s.name);
  assert.equal(doc.match(/^- \[/gm)!.length, SOURCES.length + 1);
});

test("dates come out as days, and non-dates as null", () => {
  assert.equal(day("Wed, 23 Dec 2026 00:00:00 GMT"), "2026-12-23");
  assert.equal(day("December 18, 2026"), "2026-12-18");
  assert.equal(day("What's new"), null);
});

test("clip ends on a sentence or a whole word", () => {
  assert.equal(clip("One two three. Four five six.", 20), "One two three.");
  assert.equal(clip("alpha beta gamma", 12), "alpha beta…");
});

test("markdown price table: ignores cache columns and keeps the first tier", () => {
  const md = `| Model | Base input tokens | Cache hits and refreshes | Output tokens |
| :-- | :-- | :-- | :-- |
| Claude Opus 5.6 | $4 / MTok | $0.20 / MTok<sup>2</sup> | $20 / MTok |
| Claude Opus 5.6 | $2 / MTok | $0.10 / MTok | $10 / MTok |`;
  assert.deepEqual(prices.markdownTables(md), [{ model: "Claude Opus 5.6", input: 4, output: 20 }]);
});

test("markdown price table: beta label, list price and context size", () => {
  const md = `| Model | Context | Input / 1M tokens | Cached input / 1M tokens | Output / 1M tokens |
| --- | --- | --- | --- | --- |
| grok-5-beta (Beta) (< 256k prompt tokens) | 576k | $1.00 (list price $2.00) | $0.10 (list price $0.20) | $3.00 (list price $6.00) |`;
  assert.deepEqual(prices.markdownTables(md), [{ model: "grok-5-beta", input: 1, output: 3, beta: true, list: { input: 2, output: 6 }, context: 576000 }]);
});

test("a new name on a price page becomes a model until the catalogue has it", () => {
  const row = (model: string) => ({ model, input: 1, output: 3 });
  const page = (...names: string[]) => ({ xai: { url: "https://x", rows: names.map(row) } });
  const listed = [{ id: "grok-4.7", name: "Grok 4.7", lab: "xai" }] as CatalogueModel[];
  const post: NewsItem = { id: "p", lab: "xai", kind: "news", date: "2026-12-31", title: "Introducing Grok 5", summary: null, url: "https://p" };
  // The first read is a baseline: old models missing from the catalogue aren't news.
  const start = trackListings({}, page("grok-4.7", "grok-2"), listed, "2026-12-23");
  assert.deepEqual(pendingModels(start, page("grok-4.7", "grok-2"), []), []);

  const now = page("grok-5-beta", "grok-4.7", "grok-4.7-1222", "grok-5-tts", "other-model", "grok-2");
  const seen = trackListings(start, now, listed, "2027-01-01");
  const found = pendingModels(seen, now, [post]);
  assert.deepEqual(found.map((m) => [m.id, m.name, m.released, m.pending]), [["grok-5-beta", "Grok 5", "2026-12-31", true]]);
  // No launch post: dated by when it was first seen, and that date sticks.
  const later = trackListings(seen, now, listed, "2027-01-05");
  assert.equal(pendingModels(later, now, [])[0].released, "2027-01-01");

  // Once a catalogue lists it, even without "beta", it's gone for good.
  const covered = trackListings(later, now, [...listed, { id: "grok-5", name: "Grok 5", lab: "xai" } as CatalogueModel], "2027-01-06");
  assert.deepEqual(pendingModels(covered, now, []), []);
  assert.deepEqual(pendingModels(trackListings(covered, now, listed, "2027-02-01"), now, []), []);
});

test("a price page that changes its format doesn't announce old models as new", () => {
  const rows = (prefix: string) => ({ xai: { url: "https://x", rows: [1, 2, 3, 4, 5, 6, 7].map((n) => ({ model: `grok-${n}${prefix}`, input: 1, output: 1 })) } });
  const seen = trackListings(trackListings({}, rows(""), [], "2026-12-23"), rows("-text"), [], "2027-01-01");
  assert.deepEqual(pendingModels(seen, rows("-text"), []), []);
});

test("price page ids become readable names", () => {
  assert.deepEqual(["gpt-6.4-astra", "grok-5-beta", "gemini-4-neon-preview", "Claude Opus 5.7", "glm-5.5", "qwen4-35b-a3b", "deepseek-v5-pro"].map(displayName),
    ["GPT-6.4 Astra", "Grok 5", "Gemini 4 Neon", "Claude Opus 5.7", "GLM-5.5", "Qwen4 35B A3B", "DeepSeek V5 Pro"]);
});

test("the end of a printed discount isn't reported as a plain price rise", () => {
  const at = (input: number, output: number, listPrice: object | null) => ({ id: "a", name: "A", lab: "xai", listPrice, priceReadings: [{ source: "official", url: "u", input, output }] }) as unknown as Model;
  assert.equal(priceChanges([at(1, 3, { input: 2, output: 6 })], [at(2, 6, null)], "2027-02-01")[0].discountEnded, true);
  assert.equal(priceChanges([at(1, 3, null)], [at(2, 6, null)], "2027-02-01")[0].discountEnded, undefined);
});

test("markdown price table: quoted rows and struck-through list prices", () => {
  const md = `> > | **Model** | **Input** | **Output** |
> > | :- | :-: | :-: |
> > | **MiniMax-M3** ≤ 512k input tokens Permanent 50% off | ~~\\$0.60~~ \\$0.30 | ~~\\$2.40~~ \\$1.20 |
> > | **MiniMax-M4** US Hosting (by partners) | \\$1.20 | \\$4.65 |`;
  assert.deepEqual(prices.markdownTables(md), [{ model: "MiniMax-M3", input: 0.3, output: 1.2 }]);
});

test("Gemini: reads today's price and the scheduled one, and switches on the day", () => {
  const cell = (a: string, b: string) => `<td>\nFree of charge\n</td><td>\n$${a} through December 31, 2026. $${b} starting January 1, 2027.\n</td></tr>`;
  const md = `## Gemini 3.8 Flash {#gemini-3.8-flash}\nStandard\n<tr>Input price ${cell("0.75", "1.50")}<tr>Output price (including thinking tokens) ${cell("3.75", "7.50")}\nBatch\nInput price $0.1 Output price $0.2</tr>`;
  assert.deepEqual(prices.gemini(md, "2026-12-31"), [
    { model: "gemini-3.8-flash", input: 0.75, output: 3.75, next: { input: 1.5, output: 7.5, from: "2027-01-01" } },
  ]);
  assert.deepEqual(prices.gemini(md, "2027-01-01"), [{ model: "gemini-3.8-flash", input: 1.5, output: 7.5 }]);
});

test("Meta: a price table applies to every model named above it", () => {
  const md = "Models: `muse-spark-1.3` and `muse-spark-1.2`.\n| Cached input | $0.15 |\n| Input | $1.25 |\n| Output | $4.25 |";
  assert.deepEqual(prices.meta(md).map((p) => p.model), ["muse-spark-1.3", "muse-spark-1.2"]);
});

test("DeepSeek: columns that don't line up give nothing, not a guess", () => {
  const html = "<p>MODEL deepseek-flash (1) deepseek-v4-pro BASE URL 1M INPUT TOKENS (CACHE MISS) OFF-PEAK $0.15 PEAK $0.3 1M OUTPUT TOKENS OFF-PEAK $0.6 PEAK $1.2</p>";
  assert.deepEqual(prices.deepseek(html), []);
});

test("Anthropic: launch posts outside /news/ are included, with the right date", () => {
  const html = `<div><article><time>Dec 21, 2026</time><a href="/claude-opus-5-6"><h2>Introducing Claude Opus 5.6</h2><p>More intelligent.</p></a></article>
  <article><time>Dec 17, 2026</time><a href="/news/conjectures"><h3>Introducing Claude Conjectures</h3></a></article></div>`;
  assert.deepEqual(pages.anthropic(html).map((n) => [n.date, n.url]), [
    ["2026-12-21", "https://www.anthropic.com/claude-opus-5-6"],
    ["2026-12-17", "https://www.anthropic.com/news/conjectures"],
  ]);
});

test("SpaceXSI: cards and archive rows give a title, the release timeline doesn't", () => {
  const html = `<main><article><p><span>Product</span><time dateTime="2026-12-31">Dec 31, 2026</time></p><h2>Introducing Grok 5</h2><a href="/news/grok-5"><span>Read post<span>: Introducing Grok 5</span></span></a></article>
  <ol><li><a href="/news/grok-5"><span><span>Grok 5</span><time dateTime="2026-12-31">Dec 2026</time></span></a></li></ol>
  <ul><li><a href="/news/grok-4-6-amazon-bedrock"><span><span>Product</span><span><time dateTime="2026-08-19">Aug 19, 2026</time></span></span><span>Grok 4.6 on Amazon Bedrock</span><span></span></a></li>
  <li><a href="/news/grok-4-6"><span><span>Product</span><span><time dateTime="2026-08-12">Aug 12, 2026</time></span></span><span>Introducing Grok 4.6</span><span></span></a></li></ul></main>`;
  assert.deepEqual(pages.spacexsi(html).map((n) => [n.date, n.title, n.url]), [
    ["2026-12-31", "Introducing Grok 5", "https://spacexsi.com/news/grok-5"],
    ["2026-08-19", "Grok 4.6 on Amazon Bedrock", "https://spacexsi.com/news/grok-4-6-amazon-bedrock"],
    ["2026-08-12", "Introducing Grok 4.6", "https://spacexsi.com/news/grok-4-6"],
  ]);
});

test("a renamed lab is recognised by any of its names", () => {
  for (const name of ["xAI", "SpaceXAI", "SpaceXSI", "SpaceX Super Intelligence"]) assert.equal(labForOrganisation(name), "xai");
  assert.equal(labForOrganisation("alibaba"), "qwen");
});

test("changelog: dated headings only", () => {
  const md = "## What's new\n* **Undated**: skip\n## December 18, 2026 {#12-18-2026}\n*   **Gemini Helium**: Released [it](/x).";
  assert.deepEqual(news.changelog(md, "google", "https://a.b/c").map((n) => [n.title, n.summary, n.url]), [
    ["Gemini Helium", "Released it.", "https://a.b/c#12-18-2026"],
  ]);
});

test("Hugging Face: quantised copies are not new releases", () => {
  const json = JSON.stringify([
    { id: "Qwen/Qwen4-35B-A3B", createdAt: "2026-12-03T00:00:00Z" },
    { id: "Qwen/Qwen4-35B-A3B-FP8", createdAt: "2026-12-03T00:00:00Z" },
  ]);
  assert.equal(news.huggingface(json, "qwen").length, 1);
});

const post = (title: string, date: string): NewsItem => ({ id: title, lab: "openai", kind: "news", date, title, summary: null, url: "https://openai.com/x" });

test("announcements: shared launch posts, odd hyphens, no version mix-ups", () => {
  const model = (name: string) => ({ name, lab: "openai" as const, released: "2026-12-11" });
  assert.ok(findAnnouncement(model("GPT-6.3 Astra"), [post("Introducing GPT\u20116.3 Astra", "2026-12-11")]));
  assert.ok(findAnnouncement(model("GPT-6 Luna"), [post("Introducing GPT-6 Sol and Luna", "2026-12-10")]));
  assert.equal(findAnnouncement(model("GPT-6 Astra"), [post("Introducing GPT-6.3 Astra", "2026-12-11")]), null);
  assert.equal(findAnnouncement(model("GPT-6.3 Astra"), [post("Introducing GPT-6.3 Astra", "2026-11-01")]), null);
});

const r = (source: PriceReading["source"], input: number, output: number): PriceReading => ({ source, input, output, url: "" });

test("price check outcomes", () => {
  assert.equal(checkPrice([r("official", 4, 20), r("models.dev", 4, 20)]), "confirmed");
  assert.equal(checkPrice([r("official", 1.5, 4.5), r("models.dev", 1.413, 4.24)]), "conflict");
  assert.equal(checkPrice([r("models.dev", 1, 2), r("openrouter", 1, 2)]), "catalogues");
  assert.equal(checkPrice([r("models.dev", 1, 2), r("openrouter", 2, 4)]), "disputed");
  assert.equal(checkPrice([r("models.dev", 1, 2)]), "single");
  assert.equal(checkPrice([]), "none");
});

test("a new source is not a price change; a new number is", () => {
  const m = (p: PriceReading) => [{ id: "x", lab: "openai", name: "X", priceReadings: [p] } as unknown as Model];
  assert.equal(priceChanges(m(r("models.dev", 1, 2)), m(r("official", 1.1, 2)), "2026-12-24").length, 0);
  assert.deepEqual(priceChanges(m(r("official", 10, 50)), m(r("official", 8, 40)), "2026-12-24")[0].after, { input: 8, output: 40 });
});

test("merge keeps items that dropped off the page, and skips old and future ones", () => {
  const kept = merge([post("A", "2026-12-01"), post("Old", "2025-01-01")], [post("B", "2026-12-05"), post("Soon", "2027-01-01")], "2026-01-01", "2026-12-23");
  assert.deepEqual(kept.map((n) => n.title), ["B", "A"]);
});

test("test results: best run per model, in percent, and only real log links", () => {
  const metadata = "model_version,model_group\nopus-5-6_low,Claude Opus 5.6\nopus-5-6_max,Claude Opus 5.6\n";
  const results = `Model version,Best score (across scorers),stderr,Log viewer
opus-5-6_low,0.70,0.01,https://logs.epoch.ai/a
opus-5-6_max,0.90,0.10,javascript:alert(1)
unknown,0.99,0.01,
opus-5-6_max,,0.01,`;
  assert.deepEqual(epochResults("math", results, metadata), [{ test: "math", name: "Claude Opus 5.6", setting: "opus-5-6_max", value: 90, low: 70.4, high: 100, url: null }]);
});

test("Sarvam: its own rupee prices only, with the introductory note", () => {
  const md = `> **Introductory pricing** applies to \`sarvam-105b\` through the end of 2026.

### Sarvam models

| Model | Input | Cached input | Output | Status |
| --- | ---: | ---: | ---: | --- |
| Sarvam 105B (\`sarvam-105b\`) | ₹10 | ₹0.25 | ₹25 | Serverless · <mark>Introductory pricing</mark> |
| Sarvam Prism (\`sarvam-prism\`) | ₹4 | — | ₹0 | Serverless |

### Open-weight models

| GLM-5.3 (\`glm5.3\`) | ₹126 | ₹20 | ₹390 | Serverless |`;
  assert.deepEqual(prices.sarvam(md), [{ model: "sarvam-105b", input: 10, output: 25, currency: "INR", note: "Introductory price through the end of 2026" }]);
});

test("exchange rate: rupees per dollar, or nothing when a rate is missing", () => {
  const xml = (usd: string) => `<Cube time='2026-12-23'>${usd}<Cube currency='INR' rate='99.0'/></Cube>`;
  assert.deepEqual(prices.exchangeRate(xml("<Cube currency='USD' rate='1.1'/>")), [{ date: "2026-12-23", inrPerUsd: 90 }]);
  assert.deepEqual(prices.exchangeRate(xml("")), []);
});

test("an exchange rate move is not a price change or a conflict", () => {
  const inr = (rate: number, input = 10): PriceReading => ({ source: "official", url: "", input: input / rate, output: 25 / rate, local: { currency: "INR", input, output: 25 } });
  const m = (p: PriceReading) => [{ id: "x", lab: "sarvam", name: "X", priceReadings: [p] } as unknown as Model];
  assert.equal(priceChanges(m(inr(93)), m(inr(80)), "2026-12-24").length, 0);
  assert.equal(priceChanges(m(inr(93)), m(inr(93, 10.2)), "2026-12-24").length, 1);
  assert.equal(checkPrice([inr(92.85), r("models.dev", 0.1064, 0.266)]), "confirmed");
  assert.equal(checkPrice([inr(92.85), r("models.dev", 0.2, 0.5)]), "conflict");
});
