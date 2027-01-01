import type { LabId, Model, NewsItem, PriceChange } from "./types.ts";
import { key } from "../pipeline/text.ts";

export type FeedKind = "launch" | "price" | "news" | "weights" | "api";
export type FeedEntry = {
  id: string;
  kind: FeedKind;
  lab: LabId;
  date: string;
  title: string;
  summary: string | null;
  url: string | null;
  models: Pick<Model, "slug" | "name" | "price" | "priceCheck">[];
  change: Pick<PriceChange, "before" | "after"> | null;
};

export const listNames = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/**
 * One timeline from three record types. A launch absorbs the lab's own post
 * about it and the matching weights upload, so nothing appears twice.
 */
export function buildFeed(models: Model[], news: NewsItem[], changes: PriceChange[]): FeedEntry[] {
  const launches = new Map<string, Model[]>();
  for (const m of models) {
    const k = `${m.lab}|${m.released}`;
    launches.set(k, [...(launches.get(k) ?? []), m]);
  }
  const absorbed = new Set(models.flatMap((m) => (m.announcement ? [m.announcement.url + m.announcement.title] : [])));
  const known = new Set(models.flatMap((m) => [key(m.name), key(m.id)]));

  const entries: FeedEntry[] = [...launches].map(([k, ms]) => {
    const post = ms.find((m) => m.announcement)?.announcement;
    return {
      id: `launch|${k}`, kind: "launch", lab: ms[0].lab, date: ms[0].released,
      title: `${listNames(ms.map((m) => m.name))} ${ms.every((m) => m.pending && !m.announcement) ? "now on the price page" : ms.every((m) => m.beta) ? "released in beta" : "released"}`,
      summary: news.find((n) => post && n.url === post.url && n.title === post.title)?.summary ?? null,
      url: post?.url ?? null,
      models: ms.map(({ slug, name, price, priceCheck }) => ({ slug, name, price, priceCheck })), change: null,
    };
  });
  const bySlug = new Map(models.map((m) => [m.id, m]));
  for (const c of changes) {
    const m = bySlug.get(c.modelId);
    const cheaper = c.after.input + c.after.output < c.before.input + c.before.output;
    entries.push({
      id: `price|${c.modelId}|${c.date}|${c.after.input}|${c.after.output}`, kind: "price", lab: c.lab, date: c.date,
      title: `${c.name} ${c.discountEnded ? "discount has ended" : cheaper ? "gets cheaper" : "gets more expensive"}`, summary: null, url: c.url,
      models: m ? [{ slug: m.slug, name: m.name, price: m.price, priceCheck: m.priceCheck }] : [], change: { before: c.before, after: c.after },
    });
  }
  for (const n of news) {
    if (absorbed.has(n.url + n.title) || (n.kind === "weights" && known.has(key(n.title)))) continue;
    entries.push({ id: n.id, kind: n.kind, lab: n.lab, date: n.date, title: n.title, summary: n.summary, url: n.url, models: [], change: null });
  }
  const order: Record<FeedKind, number> = { launch: 0, price: 1, news: 2, weights: 3, api: 4 };
  return entries.sort((a, b) => b.date.localeCompare(a.date) || order[a.kind] - order[b.kind]);
}
