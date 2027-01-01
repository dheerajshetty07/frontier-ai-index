/**
 * Refreshes data/. Each source is collected on its own and stored in
 * data/sources/. If one fails, its last good file stays and the failure is
 * recorded in status.json. The site's files are then derived from that store.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { LabId, Model, NewsItem, PriceChange, SourceStatus, Status } from "../lib/types.ts";
import { SOURCES, type CatalogueModel, type Source } from "./sources.ts";
import { deriveModels, priceChanges } from "./derive.ts";
import { pendingModels, trackListings, type Listings } from "./listings.ts";
import { merge } from "./merge.ts";
import { writeSourcesDoc } from "./sources-doc.ts";

const DATA = new URL("../data/", import.meta.url);
const read = <T>(file: string, fallback: T): T => {
  try { return JSON.parse(readFileSync(new URL(file, DATA), "utf8")); }
  catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return fallback;
    throw e;
  }
};
const write = (file: string, value: unknown) => writeFileSync(new URL(file, DATA), JSON.stringify(value, null, 1) + "\n");

const now = new Date().toISOString();
const today = now.slice(0, 10);
const oldest = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10);
mkdirSync(new URL("sources/", DATA), { recursive: true });
const lastStatus = new Map(read<Status>("status.json", { checkedAt: "", sources: [] }).sources.map((s) => [s.id, s]));

async function refresh(s: Source): Promise<SourceStatus> {
  const file = `sources/${s.id}.json`;
  const stored = read<unknown[]>(file, []);
  const base = { id: s.id, name: s.name, url: s.url, provides: s.provides, checkedAt: now };
  try {
    const fresh = await s.collect();
    if (!fresh.length) throw new Error("Page loaded but nothing could be read from it");
    if (!s.accumulate && fresh.length < stored.length / 2) throw new Error(`Only ${fresh.length} records, down from ${stored.length}`);
    const next = s.accumulate ? merge(stored as NewsItem[], fresh as NewsItem[], oldest, today) : fresh;
    write(file, next);
    return { ...base, ok: true, lastSuccess: now, records: next.length, error: null };
  } catch (e) {
    const err = e as Error & { cause?: { code?: string } };
    return { ...base, ok: false, lastSuccess: lastStatus.get(s.id)?.lastSuccess ?? null, records: stored.length, error: err.cause?.code ?? err.message };
  }
}

const sources = await Promise.all(SOURCES.map(refresh));
for (const s of sources) console.log(s.ok ? "ok  " : "FAIL", s.id.padEnd(22), String(s.records).padStart(5), s.error ?? "");

const stored = <T>(id: string) => read<T[]>(`sources/${id}.json`, []);
const news = SOURCES.filter((s) => s.id.startsWith("news-")).flatMap((s) => stored<NewsItem>(s.id)).sort((a, b) => b.date.localeCompare(a.date));
const official = Object.fromEntries(
  SOURCES.filter((s) => s.id.startsWith("price-")).map((s) => [s.id.slice(6) as LabId, { url: s.url, rows: stored<never>(s.id) }]),
);
const before = read<Model[]>("models.json", []);
const listed = stored<CatalogueModel>("models-dev");
const listings = trackListings(read<Listings>("listings.json", {}), official, listed, today);
const models = deriveModels({ catalogue: [...listed, ...pendingModels(listings, official, news)], router: stored("openrouter"), official, epoch: stored("epoch"), arena: stored("arena"), coding: stored("arena-coding"), tests: stored("epoch-tests"), inrPerUsd: stored<{ inrPerUsd: number }>("exchange-rate")[0]?.inrPerUsd ?? null, news });
if (!models.length) throw new Error("No models derived; leaving published data untouched");

const changes = priceChanges(before, models, today);
write("models.json", models);
write("listings.json", listings);
write("news.json", news);
write("price-changes.json", [...changes, ...read<PriceChange[]>("price-changes.json", [])]);
write("status.json", { checkedAt: now, sources } satisfies Status);
writeSourcesDoc();

const failed = sources.filter((s) => !s.ok).length;
console.log(`\n${models.length} models, ${news.length} news items, ${changes.length} price changes, ${failed}/${sources.length} sources failed`);
// Individual failures are normal and shown on the site. A broad outage should alert.
if (failed > sources.length / 2) process.exitCode = 1;
