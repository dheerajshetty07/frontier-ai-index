import modelsJson from "@/data/models.json";
import newsJson from "@/data/news.json";
import changesJson from "@/data/price-changes.json";
import statusJson from "@/data/status.json";
import epochJson from "@/data/sources/epoch.json";
import type { LabId, Model, NewsItem, PriceChange, Status } from "./types";
import { labForOrganisation } from "./labs";
import { buildFeed } from "./feed";
import { key } from "../pipeline/text";

export const models = modelsJson as Model[];
export const news = newsJson as NewsItem[];
export const priceChanges = changesJson as PriceChange[];
export const status = statusJson as Status;
export const feed = buildFeed(models, news, priceChanges);

export const modelBySlug = new Map(models.map((m) => [m.slug, m]));

export type ScoredPoint = { name: string; lab: LabId; date: string; value: number; low: number; high: number; limited: boolean; slug: string | null };

const slugByName = new Map(models.flatMap((m) => [[key(m.name), m.slug], [key(m.id), m.slug]] as const));

/** Every model Epoch has scored from the labs we follow, including retired ones. */
export const scored: ScoredPoint[] = (epochJson as { name: string; lab: string; date: string; value: number; low: number; high: number; limited: boolean }[])
  .flatMap((e) => {
    const lab = labForOrganisation(e.lab);
    return lab && e.date ? [{ ...e, lab, slug: slugByName.get(key(e.name)) ?? null }] : [];
  })
  .sort((a, b) => a.date.localeCompare(b.date) || a.value - b.value);

/** Days between a date and the last data check, so pages stay correct between builds. */
export const daysBefore = (n: number) => new Date(Date.parse(status.checkedAt) - n * 864e5).toISOString().slice(0, 10);
