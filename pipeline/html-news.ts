import { parse, type HTMLElement } from "node-html-parser";
import type { NewsItem } from "../lib/types.ts";
import { item } from "./news.ts";
import { day, plain } from "./text.ts";

/** Newsrooms without a feed. These read headings and dates, not CSS classes. */

const DATE = /\b[A-Z][a-z]{2,8} \d{1,2}, 20\d\d\b/g;

/** The date printed nearest to a link, found by widening outwards from it. */
function nearestDate(el: HTMLElement): string | null {
  let box: HTMLElement | null = el;
  for (let i = 0; box && i < 9; i++, box = box.parentNode) {
    const found = new Set(plain(box.innerHTML).match(DATE) ?? []);
    if (found.size > 1) return null; // reached a list of several posts
    if (found.size === 1) return day([...found][0]);
  }
  return null;
}

/** Every post is a link around a heading. Launch posts live at the site root, not under /news/. */
export function anthropic(html: string): NewsItem[] {
  const out = new Map<string, NewsItem>();
  for (const a of parse(html).querySelectorAll('a[href^="/"]')) {
    const heading = a.querySelector("h2,h3,h4");
    if (!heading) continue;
    const url = `https://www.anthropic.com${a.getAttribute("href")}`;
    const summary = a.querySelector("p")?.innerHTML ?? out.get(url)?.summary;
    for (const n of item("anthropic", "news", nearestDate(a), plain(heading.innerHTML), url, summary)) out.set(url, n);
  }
  return [...out.values()];
}

export function metaBlog(html: string): NewsItem[] {
  const out = new Map<string, NewsItem>();
  for (const a of parse(html).querySelectorAll('a[href^="https://ai.meta.com/blog/"]')) {
    const title = plain(a.innerHTML);
    const url = a.getAttribute("href")!;
    if (title.length < 20 || out.has(url)) continue;
    for (const n of item("meta", "news", nearestDate(a), title, url)) out.set(url, n);
  }
  return [...out.values()];
}
