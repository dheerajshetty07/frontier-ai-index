import { parse } from "node-html-parser";
import type { LocalPrice, Price, UpcomingPrice } from "../lib/types.ts";
import { day, dollars, plain, unmark } from "./text.ts";

/** One price as printed on a lab's own page, under the name the lab uses. */
export type OfficialPrice = Price & { model: string; next?: UpcomingPrice; currency?: LocalPrice["currency"]; note?: string; beta?: true; list?: Price; context?: number };

const cells = (line: string) => line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map(unmark);

/** "576k" to 576000 */
function contextSize(cell: string) {
  const m = cell.match(/^([\d.]+)\s*([km])$/i);
  return m ? Number(m[1]) * (m[2].toLowerCase() === "k" ? 1e3 : 1e6) : undefined;
}
const listPrice = (cell: string) => dollars(cell.match(/list price[^)]*/i)?.[0] ?? "")[0];

/** Finds markdown tables whose header has a model, an input and an output column. */
export function markdownTables(md: string): OfficialPrice[] {
  const out: OfficialPrice[] = [];
  // Some pages nest tables in quotes and strike through the pre-discount price.
  const lines = md.split("\n").map((l) => l.replace(/^[>\s]+/, "").replace(/~~.*?~~/g, ""));
  for (let i = 0; i + 1 < lines.length; i++) {
    if (!lines[i].trim().startsWith("|") || !/^\s*\|?[\s:|-]+\|?\s*$/.test(lines[i + 1])) continue;
    const head = cells(lines[i]).map((c) => c.toLowerCase());
    const model = head.findIndex((c) => /model/.test(c));
    const input = head.findIndex((c) => /input/.test(c) && !/cache/.test(c));
    const output = head.findIndex((c) => /output/.test(c));
    const context = head.findIndex((c) => /^context/.test(c));
    for (i += 2; i < lines.length && lines[i].trim().startsWith("|"); i++) {
      if (model < 0 || input < 0 || output < 0) continue;
      const row = cells(lines[i]);
      const [a] = dollars(row[input] ?? "");
      const [b] = dollars(row[output] ?? "");
      // Notes such as "(<272K context)" are fine; "US hosting" is a different product.
      if (a === undefined || b === undefined || /hosting/i.test(row[model])) continue;
      const [listIn, listOut, size] = [listPrice(row[input]), listPrice(row[output]), contextSize(row[context] ?? "")];
      out.push({
        model: row[model].replace(/\s*[(≤≥<>].*$/, ""), input: a, output: b,
        ...(/\(beta\)|[-\s]beta\b/i.test(row[model]) && { beta: true as const }),
        ...(listIn && listOut && { list: { input: listIn, output: listOut } }),
        ...(size && { context: size }),
      });
    }
  }
  return first(out);
}

/** Pages list the standard tier first, then long-context, batch and regional variants. */
function first(rows: OfficialPrice[]): OfficialPrice[] {
  const seen = new Set<string>();
  return rows.filter((r) => {
    const k = r.model.toLowerCase();
    return seen.has(k) ? false : (seen.add(k), true);
  });
}

/** "$1.50 starting January 1, 2027" */
function scheduled(cell: string) {
  const m = plain(cell).match(/\$(\d+(?:\.\d+)?)\s+starting ([A-Z][a-z]+ \d{1,2}, 20\d\d)/);
  const from = m && day(m[2]);
  return m && from ? { price: Number(m[1]), from } : null;
}

/** Gemini: one "## Name {#model-id}" section per model, standard tier first. */
export function gemini(md: string, today = new Date().toISOString().slice(0, 10)): OfficialPrice[] {
  return md.split(/^## /m).slice(1).flatMap((section) => {
    const id = section.match(/\{#([\w.-]+)\}/)?.[1];
    const standard = section.split(/^Batch$/m)[0];
    const inputCell = standard.split(/Input price/)[1]?.split(/Output price/)[0] ?? "";
    const outputCell = standard.split(/Output price/)[1]?.split(/<\/tr>/)[0] ?? "";
    const input = dollars(inputCell)[0];
    const output = dollars(outputCell)[0];
    if (!id || input === undefined || output === undefined) return [];
    const [a, b] = [scheduled(inputCell), scheduled(outputCell)];
    // Google leaves the old price on the page after the new one starts.
    if (a && b && a.from <= today) return [{ model: id, input: a.price, output: b.price }];
    return [{ model: id, input, output, ...(a && b && { next: { input: a.price, output: b.price, from: a.from } }) }];
  });
}

/** Meta: prose naming the model ids, followed by a usage table. */
export function meta(md: string): OfficialPrice[] {
  const out: OfficialPrice[] = [];
  let ids: string[] = [];
  let input: number | undefined;
  for (const line of md.split("\n")) {
    if (/^(Models?:|.*rates:?\s*$|.*has two price tiers)/.test(line)) {
      const found = [...line.matchAll(/`(muse-[\w.-]+)`/g)].map((m) => m[1]);
      if (found.length) [ids, input] = [found, undefined];
    } else if (/^\|\s*Input\b/i.test(line)) input = dollars(line)[0];
    else if (/^\|\s*Output\b/i.test(line) && input !== undefined) {
      const output = dollars(line)[0];
      if (output !== undefined) for (const model of ids) out.push({ model, input, output });
      input = undefined;
    }
  }
  return first(out);
}

/** DeepSeek: models are columns. Prices are off-peak, which is the listed base rate. */
export function deepseek(html: string): OfficialPrice[] {
  const text = plain(html);
  const names = text.match(/MODEL ((?:deepseek-[\w.-]+(?: \(\d\))? ?)+)/)?.[1].match(/deepseek-[\w.-]+/g) ?? [];
  const rate = (label: string) => dollars(text.split(label)[1]?.split("OFF-PEAK")[1]?.split("PEAK")[0] ?? "");
  const input = rate("1M INPUT TOKENS (CACHE MISS)");
  const output = rate("1M OUTPUT TOKENS");
  if (!names.length || input.length !== names.length || output.length !== names.length) return [];
  return names.map((model, i) => ({ model, input: input[i], output: output[i] }));
}

/** HTML table rows shaped "name, input, cached input, output". */
export function mistral(html: string): OfficialPrice[] {
  return first(parse(html).querySelectorAll("tr").flatMap((tr) => {
    const c = tr.querySelectorAll("td,th").map((x) => plain(x.innerHTML));
    if (c.length !== 4) return [];
    const [input] = dollars(c[1]);
    const [output] = dollars(c[3]);
    return input === undefined || output === undefined ? [] : [{ model: c[0], input, output }];
  }));
}

/** Alibaba Cloud: international rate, first (lowest-volume) tier. */
export function qwen(html: string): OfficialPrice[] {
  return first(parse(html).querySelectorAll("tr").flatMap((tr) => {
    const c = tr.querySelectorAll("td,th").map((x) => plain(x.innerHTML));
    const at = c.findIndex((x) => /^International/.test(x));
    const model = c[0]?.match(/^qwen[\w.-]+/)?.[0];
    const d = dollars(c.slice(at + 1).join(" "));
    return at > 0 && model && d.length >= 2 ? [{ model, input: d[0], output: d[1] }] : [];
  }));
}

/** Sarvam: prices in rupees. Only its own models, not the ones it hosts for others. */
export function sarvam(md: string): OfficialPrice[] {
  const own = md.split(/^### Sarvam models$/m)[1]?.split(/^#{2,3} /m)[0] ?? "";
  const until = md.match(/Introductory pricing.*?through the (end of 20\d\d)/s)?.[1];
  const rupee = (s = "") => { const m = s.match(/^₹(\d+(?:\.\d+)?)$/); return m ? Number(m[1]) : null; };
  return own.split("\n").flatMap((line) => {
    const model = line.match(/`(sarvam-[\w.-]+)`/)?.[1];
    if (!model || !line.startsWith("|")) return [];
    const [, a, , b, status = ""] = cells(line);
    const input = rupee(a), output = rupee(b);
    if (!input || !output) return [];
    const intro = /introductory/i.test(status);
    return [{ model, input, output, currency: "INR" as const, ...(intro && { note: `Introductory price${until ? ` through the ${until}` : ""}` }) }];
  });
}

/** Rupees per US dollar, from the European Central Bank's daily rates against the euro. */
export function exchangeRate(xml: string): { date: string; inrPerUsd: number }[] {
  const date = xml.match(/time='(\d{4}-\d{2}-\d{2})'/)?.[1];
  const rate = (c: string) => Number(xml.match(new RegExp(`currency='${c}' rate='([\\d.]+)'`))?.[1]);
  const inrPerUsd = rate("INR") / rate("USD");
  return date && inrPerUsd > 0 ? [{ date, inrPerUsd: Math.round(inrPerUsd * 1e4) / 1e4 }] : [];
}
