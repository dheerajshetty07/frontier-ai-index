import type { NewsItem } from "../lib/types.ts";

/** Combines a fresh page with stored items, newest first. Future-dated items wait their turn. */
export function merge(stored: NewsItem[], fresh: NewsItem[], oldest: string, today: string): NewsItem[] {
  const all = new Map([...stored, ...fresh].map((n) => [n.id, n]));
  return [...all.values()].filter((n) => n.date >= oldest && n.date <= today).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}
