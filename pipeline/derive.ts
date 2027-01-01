import type { LabId, Model, NewsItem, PriceChange, PriceCheck, PriceReading } from "../lib/types.ts";
import { money } from "../lib/format.ts";
import { labForOrganisation } from "../lib/labs.ts";
import type { TestResult } from "./benchmarks.ts";
import type { CatalogueModel, NamedScore, RouterModel } from "./sources.ts";
import type { OfficialPrice } from "./prices.ts";
import { key } from "./text.ts";

type Rate = Pick<PriceReading, "input" | "output" | "local">;
/** Converted prices agree within 5%, because every source converts at its own exchange rate. */
const same = (a: Rate, b: Rate) => {
  const near = (x: number, y: number) => Math.abs(x - y) < (a.local || b.local ? 0.05 * Math.max(x, y) : 0.0005);
  return near(a.input, b.input) && near(a.output, b.output);
};

export function checkPrice(readings: PriceReading[]): PriceCheck {
  const official = readings.find((r) => r.source === "official");
  const others = readings.filter((r) => r.source !== "official");
  if (official) {
    if (!others.length) return "official";
    return others.some((r) => same(r, official)) ? "confirmed" : "conflict";
  }
  if (!others.length) return "none";
  if (others.length === 1) return "single";
  return same(others[0], others[1]) ? "catalogues" : "disputed";
}

const DAY = 864e5;

const words = (s: string) =>
  s.toLowerCase().replace(/[\u2010-\u2015]/g, "-").split(/[^a-z0-9.]+/).map((w) => w.replace(/\.+$/, "")).filter(Boolean);

/**
 * The lab's own post about this model: published within a week of release, with
 * every word of the name in the title. "Introducing GPT-6 Sol and Luna" covers
 * GPT-6 Luna; "Claude Opus 5.5" never matches Claude Opus 5.
 */
export function findAnnouncement(model: { name: string; lab: LabId; released: string }, news: NewsItem[]) {
  const name = words(model.name);
  const rank = (n: NewsItem) =>
    (n.kind === "news" ? 0 : 2) + (/^introducing|available|released/i.test(n.title) ? 0 : 1) + (/system card|safety/i.test(n.title) ? 4 : 0);
  // API changelogs mention models constantly; only a launch entry counts.
  const isPost = (n: NewsItem) => n.kind === "news" || (n.kind === "api" && /launched|introducing|generally available|update$/i.test(n.title));
  const best = news
    .filter((n) => n.lab === model.lab && isPost(n) && Math.abs(Date.parse(n.date) - Date.parse(model.released)) <= 7 * DAY)
    .filter((n) => { const t = new Set(words(n.title)); return name.every((w) => t.has(w)); })
    .sort((a, b) => rank(a) - rank(b) || a.title.length - b.title.length)[0];
  return best ? { title: best.title, url: best.url, date: best.date } : null;
}

export type Inputs = {
  catalogue: CatalogueModel[];
  router: RouterModel[];
  official: Partial<Record<LabId, { url: string; rows: OfficialPrice[] }>>;
  epoch: NamedScore[];
  arena: NamedScore[];
  coding: NamedScore[];
  tests: TestResult[];
  /** Null until the first successful read; rupee prices are left out without it. */
  inrPerUsd: number | null;
  news: NewsItem[];
};

export function deriveModels(x: Inputs): Model[] {
  const best = (list: NamedScore[]) => {
    const map = new Map<string, NamedScore>();
    for (const s of list) {
      const k = key(s.name);
      if (!map.has(k) || map.get(k)!.value < s.value) map.set(k, s);
    }
    return map;
  };
  const epoch = best(x.epoch);
  const arena = best(x.arena);
  const coding = best(x.coding);
  const tests = new Map(x.tests.map((t) => [`${t.test}|${key(t.name)}`, t]));

  const listed = new Set(x.catalogue.map((c) => key(c.name)));
  /** Newest upload under this name, or a dated checkpoint of it ("sarvam-105b-1711") that isn't listed as its own model. */
  const uploaded = (c: CatalogueModel, names: Set<string>) => x.news
    .filter((n) => n.kind === "weights" && n.lab === c.lab && (names.has(key(n.title)) || (names.has(key(n.title.replace(/-\d{4}$/, ""))) && !listed.has(key(n.title)))))
    .sort((a, b) => b.date.localeCompare(a.date))[0]?.url ?? null;

  return x.catalogue.map((c): Model => {
    const names = new Set([key(c.id), key(c.name)]);
    const page = x.official[c.lab];
    // A catalogue may drop "beta" from the name before the lab does.
    const printed = page?.rows.find((r) => names.has(key(r.model))) ?? page?.rows.find((r) => r.beta && names.has(key(r.model).replace(/beta$/, "")));
    const routed = x.router.find((r) => r.lab === c.lab && names.has(r.key));

    const readings: PriceReading[] = [];
    if (printed && !printed.currency) readings.push({ source: "official", url: page!.url, input: printed.input, output: printed.output });
    if (printed?.currency && x.inrPerUsd) {
      const usd = (n: number) => Math.round((n / x.inrPerUsd!) * 1e3) / 1e3;
      readings.push({ source: "official", url: page!.url, input: usd(printed.input), output: usd(printed.output), local: { currency: printed.currency, input: printed.input, output: printed.output } });
    }
    if (c.input !== null && c.output !== null) readings.push({ source: "models.dev", url: "https://models.dev", input: c.input, output: c.output });
    // For open weights, OpenRouter lists the cheapest third-party host, not the lab.
    if (routed && !c.openWeights) readings.push({ source: "openrouter", url: routed.url, input: routed.input, output: routed.output });

    const e = epoch.get(key(c.name));
    // Arena lists many vendors, so the lab has to match as well as the name.
    const rated = (list: Map<string, NamedScore>) => { const s = list.get(key(c.name)); return s && labForOrganisation(s.lab) === c.lab ? s : null; };
    const a = rated(arena), code = rated(coding);
    const taken = (["science", "math", "facts"] as const).flatMap((id) => {
      const t = [...names].map((n) => tests.get(`${id}|${n}`)).find(Boolean);
      return t ? [[id, { value: t.value, low: t.low, high: t.high, url: t.url }]] : [];
    });
    return {
      id: c.id, slug: c.id.toLowerCase().replace(/[^a-z0-9.]+/g, "-"), lab: c.lab, name: c.name, released: c.released,
      pending: !!c.pending, beta: !!printed?.beta,
      openWeights: c.openWeights, weightsUrl: routed?.weights ? `https://huggingface.co/${routed.weights}` : uploaded(c, names),
      context: c.context, maxOutput: c.maxOutput, inputs: c.inputs, reasoning: c.reasoning,
      price: readings[0] ? { input: readings[0].input, output: readings[0].output } : null,
      upcomingPrice: printed?.next ?? null, listPrice: printed?.list ?? null, localPrice: readings[0]?.local ?? null,
      priceNote: printed?.note ?? (printed?.list ? `${printed.beta ? "Beta discount" : "Discounted"}. List price: ${money(printed.list.input)} in, ${money(printed.list.output)} out` : null),
      priceReadings: readings, priceCheck: checkPrice(readings),
      epoch: e ? { value: e.value, low: e.low, high: e.high } : null,
      arena: a ? { value: a.value, low: a.low, high: a.high, variant: a.name } : null,
      coding: code ? { value: code.value, low: code.low, high: code.high } : null,
      tests: Object.fromEntries(taken),
      announcement: findAnnouncement(c, x.news),
    };
  }).sort((a, b) => b.released.localeCompare(a.released) || a.name.localeCompare(b.name));
}

/** A lab that charges in rupees hasn't changed its price because the exchange rate moved. */
const unchanged = (a: PriceReading, b: PriceReading) => (a.local && b.local ? a.local.input === b.local.input && a.local.output === b.local.output : same(a, b));

/** Only like-for-like readings count. A better source appearing is not a price change. */
export function priceChanges(before: Model[], after: Model[], date: string): PriceChange[] {
  const old = new Map(before.map((m) => [m.id, m]));
  return after.flatMap((m) => {
    const list = old.get(m.id)?.listPrice;
    const was = old.get(m.id)?.priceReadings[0];
    const now = m.priceReadings[0];
    if (!was || !now || was.source !== now.source || unchanged(was, now)) return [];
    return [{
      modelId: m.id, lab: m.lab, name: m.name, date, source: now.source, url: now.url,
      before: { input: was.input, output: was.output }, after: { input: now.input, output: now.output },
      ...(list && same(list, now) && { discountEnded: true as const }),
    }];
  });
}
