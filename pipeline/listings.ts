import { LABS } from "../lib/labs.ts";
import type { LabId, NewsItem } from "../lib/types.ts";
import { findAnnouncement } from "./derive.ts";
import type { OfficialPrice } from "./prices.ts";
import { SKIP, type CatalogueModel } from "./sources.ts";
import { key } from "./text.ts";

/**
 * Labs often price a model before any catalogue lists it. This remembers every
 * name seen on each price page, so a new one can be shown the same day.
 * A date means "new since then, and no catalogue has it yet"; null means it is
 * not news: there from the start, already in the catalogue, or not a general model.
 */
export type Listings = Partial<Record<LabId, Record<string, string | null>>>;
export type Pages = Partial<Record<LabId, { url: string; rows: OfficialPrice[] }>>;

const SPECIALIST = /tts|transcribe|realtime|audio|nano-banana|robotics|genie|rosalind|ocr|search|moderation|math|[-\s](law|vl|edit)\b/i;
/** More new names than this at once means the page changed its format. */
const TOO_MANY = 6;

/** "grok-5-beta" and "Grok 5" are the same model. */
export const plainName = (s: string) => s.replace(/\([^)]*\)/g, "").trim().replace(/[-\s](beta|preview)$/i, "");
const undated = (s: string) => s.replace(/[-\s](\d{4}-\d{2}-\d{2}|\d{4})$/, "");
const owns = Object.fromEntries(LABS.map((l) => [l.id, l.owns])) as Record<LabId, RegExp>;

export function trackListings(seen: Listings, pages: Pages, catalogue: CatalogueModel[], today: string): Listings {
  const next: Listings = { ...seen };
  for (const [id, page] of Object.entries(pages)) {
    const lab = id as LabId;
    const listed = new Set(catalogue.filter((c) => c.lab === lab).flatMap((c) => [key(c.id), key(c.name), key(plainName(c.id))]));
    const before = seen[lab];
    const known: Record<string, string | null> = { ...before };
    const fresh = page!.rows.filter((r) => !(key(r.model) in known));
    const baseline = !before || fresh.length > TOO_MANY;
    if (before && baseline) console.log(`warn ${lab}: ${fresh.length} new names on the price page, so treating it as a format change`);
    for (const r of fresh) {
      const copy = undated(r.model) !== r.model && (key(undated(r.model)) in known || listed.has(key(undated(r.model))));
      known[key(r.model)] = baseline || copy || !owns[lab].test(r.model) || SKIP.test(r.model) || SPECIALIST.test(r.model) ? null : today;
    }
    for (const r of page!.rows) if (listed.has(key(r.model)) || listed.has(key(plainName(r.model)))) known[key(r.model)] = null;
    next[lab] = known;
  }
  return next;
}

/** "gpt-6.4-astra" to "GPT-6.4 Astra". Names already printed for readers are left alone. */
export function displayName(model: string): string {
  const name = plainName(model);
  if (/[A-Z\s]/.test(name)) return name;
  const word = (w: string) => (/^a?\d+(\.\d+)?[bt]$/.test(w) ? w.toUpperCase() : w === "deepseek" ? "DeepSeek" : w[0].toUpperCase() + w.slice(1)); // 35b, a3b: sizes
  return name.replace(/^(gpt|glm)-/, (_, s) => `${s.toUpperCase()}_`).split("-").map(word).join(" ").replace("_", "-");
}

/** Models known only from a price page. Everything else about them is unknown, and stays blank. */
export function pendingModels(seen: Listings, pages: Pages, news: NewsItem[]): CatalogueModel[] {
  return Object.entries(pages).flatMap(([id, page]) => {
    const lab = id as LabId;
    return page!.rows.flatMap((r): CatalogueModel[] => {
      const since = seen[lab]?.[key(r.model)];
      if (!since) return [];
      const name = displayName(r.model);
      // The id models.dev will most likely use, so links and watchlists survive the handover.
      const modelId = lab === "minimax" ? r.model : r.model.toLowerCase().replace(lab === "anthropic" ? /[\s.]+/g : /\s+/g, "-");
      return [{
        id: modelId, name, lab, released: findAnnouncement({ name, lab, released: since }, news)?.date ?? since, pending: true,
        openWeights: false, context: r.context ?? null, maxOutput: null, inputs: [], reasoning: false, input: null, output: null,
      }];
    });
  });
}
