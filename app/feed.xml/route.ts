import { feed } from "@/lib/data";
import { money } from "@/lib/format";
import { labById } from "@/lib/labs";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";

const esc = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function GET() {
  const items = feed.filter((e) => ["launch", "price", "news"].includes(e.kind)).slice(0, 60).map((e) => {
    const link = e.models[0] ? `${SITE}/models/${e.models[0].slug}` : e.url!;
    const text = e.change ? `Input ${money(e.change.before.input)} to ${money(e.change.after.input)}, output ${money(e.change.before.output)} to ${money(e.change.after.output)} per million tokens.` : e.summary ?? "";
    return `<item><title>${esc(`${labById[e.lab].name}: ${e.title}`)}</title><link>${esc(link)}</link><guid isPermaLink="false">${esc(e.id)}</guid><pubDate>${new Date(e.date).toUTCString()}</pubDate><description>${esc(text)}</description></item>`;
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Frontier AI Index</title><link>${SITE}</link><description>New frontier models, price changes and announcements from the labs</description>${items.join("")}</channel></rss>`,
    { headers: { "content-type": "application/rss+xml; charset=utf-8" } },
  );
}
