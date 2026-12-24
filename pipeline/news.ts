import { XMLParser } from "fast-xml-parser";
import { parse } from "node-html-parser";
import type { LabId, NewsItem, NewsKind } from "../lib/types.ts";
import { clip, day, plain, unmark } from "./text.ts";

/** Builds a news item, or nothing when the date, title or link is missing. */
export const item = (lab: LabId, kind: NewsKind, date: string | null, title: string, url: string, summary?: string | null): NewsItem[] =>
  date && title && /^https:\/\//.test(url)
    ? [{ id: `${url}|${title}`, lab, kind, date, title: clip(plain(title), 160), summary: summary ? clip(plain(summary)) : null, url }]
    : [];

/** Customer stories, webinars and how-tos are marketing, not news about the lab. */
const MARKETING = /story|startup|webinar|academy|adoption|guides|demos/i;

export function rss(xml: string, lab: LabId, kind: NewsKind = "news"): NewsItem[] {
  const doc = new XMLParser({ isArray: (n) => n === "item" || n === "category", processEntities: true }).parse(xml);
  const items: Record<string, unknown>[] = doc.rss?.channel?.item ?? [];
  return items
    .filter((i) => !((i.category as unknown[]) ?? []).some((c) => MARKETING.test(String(c))))
    .flatMap((i) => item(lab, kind, day(String(i.pubDate ?? "")), String(i.title ?? ""), String(i.link ?? ""), i.description ? String(i.description) : null));
}

export function deepseekLog(html: string): NewsItem[] {
  let date: string | null = null;
  const url = "https://api-docs.deepseek.com/updates";
  return parse(html).querySelectorAll("h2,h3").flatMap((h) => {
    const text = plain(h.innerHTML);
    const d = text.match(/^Date: (\d{4}-\d{2}-\d{2})/);
    if (d) {
      date = d[1];
      return [];
    }
    return date ? item("deepseek", "api", date, text, `${url}#${h.getAttribute("id") ?? ""}`) : [];
  });
}

/** Changelogs in markdown: a dated heading, then bullets. */
export function changelog(md: string, lab: LabId, page: string): NewsItem[] {
  return md.split(/^#{2,3} /m).slice(1).flatMap((section) => {
    const [head, ...body] = section.split("\n");
    const date = day(head.replace(/\{#.*\}/, "").trim());
    if (!date || !/20\d\d/.test(head)) return [];
    const anchor = head.match(/\{#([\w-]+)\}/)?.[1] ?? head.trim().toLowerCase().replace(/,/g, "").replace(/\s+/g, "-");
    return body.join("\n").split(/^\* +/m).slice(1).flatMap((b) => {
      const bold = b.match(/^\*\*([^*]+)\*\*:?/);
      const text = unmark(bold ? b.slice(bold[0].length) : b);
      const title = bold ? unmark(bold[1]).replace(/:$/, "") : clip(text, 140);
      return item(lab, "api", date, title, `${page}#${anchor}`, bold ? text : null);
    });
  });
}

const VARIANT = /[-_](fp8|bf16|fp16|gguf|awq|gptq|int[48]|mlx|nvfp4|\d+bit|onnx|base|eagle\d?|mtp|draft|vllm|executorch|assistant|dspark)([-_]|$)/i;

export function huggingface(json: string, lab: LabId): NewsItem[] {
  return (JSON.parse(json) as { id: string; createdAt: string }[])
    .filter((m) => !VARIANT.test(m.id))
    .flatMap((m) => item(lab, "weights", day(m.createdAt), m.id.split("/")[1], `https://huggingface.co/${m.id}`));
}
