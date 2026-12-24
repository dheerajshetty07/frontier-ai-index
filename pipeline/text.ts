/** Comparison key: "Claude Opus 5.6", "claude-opus-5-6" and "claude-opus-5.6" all match. */
export const key = (s: string) =>
  s.replace(/\([^)]*\)/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", hellip: "…" };

export const plain = (s: string) =>
  s.replace(/<[^>]+>/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n] ?? m)
    .replace(/\u200b/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** Markdown inline formatting to plain text. */
export const unmark = (s: string) =>
  plain(s.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*`]/g, "").replace(/\\([$|_])/g, "$1"));

export function clip(s: string, max = 220): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const stop = cut.lastIndexOf(". ");
  if (stop > max * 0.45) return cut.slice(0, stop + 1);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "") + "…";
}

/** ISO day, or null when the text is not a real date. */
export function day(s: string): string | null {
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return iso[0];
  const t = Date.parse(/\d{1,2}:\d{2}/.test(s) ? s : `${s} UTC`);
  return Number.isNaN(t) ? null : new Date(t).toISOString().slice(0, 10);
}

export const dollars = (s: string): number[] =>
  [...s.replace(/\\/g, "").matchAll(/\$\s*(\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
