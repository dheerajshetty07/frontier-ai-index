import { parse as csv } from "csv-parse/sync";
import { unzipSync, strFromU8 } from "fflate";
import type { LabId, NewsItem, Score, TestId } from "../lib/types.ts";
import { LABS } from "../lib/labs.ts";
import { EPOCH_TESTS, epochResults, type TestResult } from "./benchmarks.ts";
import * as pages from "./html-news.ts";
import * as news from "./news.ts";
import * as prices from "./prices.ts";
import { key } from "./text.ts";

export type CatalogueModel = {
  id: string; name: string; lab: LabId; released: string; openWeights: boolean;
  context: number | null; maxOutput: number | null; inputs: string[]; reasoning: boolean;
  /** Not from the catalogue: see listings.ts. */
  pending?: true;
  input: number | null; output: number | null;
};
export type RouterModel = { lab: LabId; key: string; input: number; output: number; url: string; weights: string | null };
export type NamedScore = Score & { name: string; lab: string; date?: string; limited?: boolean };

export type Source<T = unknown> = {
  id: string;
  name: string;
  /** Page a reader can open to check us. */
  url: string;
  provides: string;
  /** Keep items that drop off a feed, instead of mirroring the latest page. */
  accumulate?: boolean;
  collect: () => Promise<T[]>;
};

export async function get(url: string): Promise<Response> {
  let last: unknown;
  for (const wait of [0, 1500, 5000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    try {
      const r = await fetch(url, {
        headers: { "user-agent": "Mozilla/5.0 (compatible; feed-reader/1.0)" },
        signal: AbortSignal.timeout(25_000),
      });
      if (r.ok) return r;
      last = new Error(`HTTP ${r.status}`);
      if (r.status < 500 && r.status !== 429) break;
    } catch (e) {
      last = e;
    }
  }
  throw last;
}
const text = (url: string) => get(url).then((r) => r.text());

export const SKIP = /healthcare|legal|latest|highspeed|embedding|image|live|translate|customtools|deep-research|asr|-mt-|character|cyber|omni|vision|multi-agent|non-reasoning|^gpt-5\.6$|^glm-[\d.]+v/i;
const usd = (s: string) => Math.round(Number(s) * 1e6 * 1e4) / 1e4;

export async function catalogue(json: string, since: string): Promise<CatalogueModel[]> {
  const db = JSON.parse(json);
  return LABS.flatMap((lab) => {
    const byName = new Map<string, CatalogueModel>();
    for (const m of Object.values(db[lab.catalogue]?.models ?? {}) as any[]) {
      if (!lab.owns.test(m.id) || SKIP.test(m.id) || m.status === "deprecated") continue;
      if (!m.modalities?.output?.includes("text") || !(m.release_date >= since)) continue;
      const priced = m.cost && (m.cost.input > 0 || m.cost.output > 0);
      const name = m.name.replace(/ \(latest\)/, "");
      const old = byName.get(name);
      if (old && old.id.length <= m.id.length) continue;
      byName.set(name, {
        id: m.id, name, lab: lab.id, released: m.release_date, openWeights: !!m.open_weights,
        context: m.limit?.context || null, maxOutput: m.limit?.output || null,
        inputs: m.modalities.input ?? [], reasoning: !!m.reasoning,
        input: priced ? m.cost.input : null, output: priced ? m.cost.output : null,
      });
    }
    return [...byName.values()];
  });
}

const official = (lab: LabId, url: string, raw: string, read: (s: string) => prices.OfficialPrice[]): Source => ({
  id: `price-${lab}`,
  name: `${LABS.find((l) => l.id === lab)!.name} price page`,
  url,
  provides: "Prices",
  collect: async () => read(await text(raw)),
});

const feed = (lab: LabId, id: string, name: string, url: string, provides: string, collect: () => Promise<NewsItem[]>): Source => ({
  id: `news-${id}`, name, url, provides, accumulate: true, collect,
});

const weights = (lab: LabId, org: string): Source =>
  feed(lab, `hf-${lab}`, `${LABS.find((l) => l.id === lab)!.name} on Hugging Face`, `https://huggingface.co/${org}`, "Open weights", async () =>
    news.huggingface(await text(`https://huggingface.co/api/models?author=${org}&sort=createdAt&direction=-1&limit=60`), lab));

const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

/** Epoch publishes everything in one archive, so download it once for both sources. */
let archive: Promise<Record<string, Uint8Array>> | undefined;
async function epochFile(name: string): Promise<string> {
  archive ??= get("https://epoch.ai/data/benchmark_data.zip").then(async (r) => unzipSync(new Uint8Array(await r.arrayBuffer())));
  const files = await archive;
  const path = Object.keys(files).find((f) => f === name || f.endsWith(`/${name}`));
  if (!path) throw new Error(`${name} missing from download`);
  return strFromU8(files[path]);
}

const arena = (category: "overall" | "coding") => async (): Promise<NamedScore[]> => {
  const where = encodeURIComponent(`"category"='${category}'`);
  const page = async (offset: number) => JSON.parse(await text(`https://datasets-server.huggingface.co/filter?dataset=lmarena-ai/leaderboard-dataset&config=text&split=latest&where=${where}&offset=${offset}&length=100`));
  const first = await page(0);
  const rest = await Promise.all(Array.from({ length: Math.ceil(first.num_rows_total / 100) - 1 }, (_, i) => page((i + 1) * 100)));
  return [first, ...rest].flatMap((p) => p.rows).map(({ row: r }: any) => ({ name: r.model_name, lab: r.organization, value: Math.round(r.rating), low: Math.round(r.rating_lower), high: Math.round(r.rating_upper) }));
};

export const SOURCES: Source[] = [
  {
    id: "models-dev", name: "models.dev", url: "https://models.dev", provides: "Model details and prices",
    collect: async () => catalogue(await text("https://models.dev/api.json"), daysAgo(550)),
  },
  {
    id: "openrouter", name: "OpenRouter", url: "https://openrouter.ai/models", provides: "Second price reading",
    collect: async (): Promise<RouterModel[]> => {
      const { data } = JSON.parse(await text("https://openrouter.ai/api/v1/models"));
      return data.flatMap((m: any) => {
        const [vendor, id] = m.id.split("/");
        const lab = LABS.find((l) => l.router === vendor);
        if (!lab || id.includes(":") || !(Number(m.pricing.prompt) > 0)) return [];
        return [{ lab: lab.id, key: key(id), input: usd(m.pricing.prompt), output: usd(m.pricing.completion), url: `https://openrouter.ai/${m.id}`, weights: m.hugging_face_id || null }];
      });
    },
  },
  {
    id: "epoch", name: "Epoch Capabilities Index", url: "https://epoch.ai/benchmarks", provides: "Capability scores",
    collect: async (): Promise<NamedScore[]> => {
      const rows = csv(await epochFile("eci_scores.csv"), { columns: true }) as Record<string, string>[];
      return rows
        .filter((r) => Number(r.eci) > 0)
        .map((r) => ({ name: r["Display name"] || r.Model, lab: r.Organization, value: Number(r.eci), low: Number(r.eci_ci_low), high: Number(r.eci_ci_high), date: r.date, limited: /limited|unreleased/i.test(r["Model accessibility"]) }));
    },
  },
  {
    id: "epoch-tests", name: "Epoch AI test results", url: "https://epoch.ai/benchmarks", provides: "Science, maths and fact tests",
    collect: async (): Promise<TestResult[]> => {
      const metadata = await epochFile("model_metadata.csv");
      const tests = await Promise.all(Object.entries(EPOCH_TESTS).map(async ([id, file]) => epochResults(id as TestId, await epochFile(file), metadata)));
      if (tests.some((t) => !t.length)) throw new Error("A test came back empty");
      return tests.flat();
    },
  },
  { id: "arena", name: "Arena text leaderboard", url: "https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset", provides: "Human preference ratings", collect: arena("overall") },
  { id: "arena-coding", name: "Arena coding leaderboard", url: "https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset", provides: "Human preference ratings", collect: arena("coding") },

  official("openai", "https://developers.openai.com/api/docs/pricing", "https://developers.openai.com/api/docs/pricing.md", prices.markdownTables),
  official("anthropic", "https://platform.claude.com/docs/en/about-claude/pricing", "https://platform.claude.com/docs/en/about-claude/pricing.md", prices.markdownTables),
  official("google", "https://ai.google.dev/gemini-api/docs/pricing", "https://ai.google.dev/gemini-api/docs/pricing.md.txt", prices.gemini),
  official("xai", "https://docs.x.ai/developers/models", "https://docs.x.ai/developers/models.md", prices.markdownTables),
  official("meta", "https://dev.meta.ai/docs/pricing-rate-limits", "https://dev.meta.ai/docs/pricing-rate-limits.md", prices.meta),
  official("mistral", "https://docs.mistral.ai/inference/pricing", "https://docs.mistral.ai/inference/pricing", prices.mistral),
  official("deepseek", "https://api-docs.deepseek.com/quick_start/pricing", "https://api-docs.deepseek.com/quick_start/pricing", prices.deepseek),
  official("qwen", "https://www.alibabacloud.com/help/en/model-studio/model-pricing", "https://www.alibabacloud.com/help/en/model-studio/model-pricing", prices.qwen),
  official("zai", "https://docs.z.ai/guides/overview/pricing", "https://docs.z.ai/guides/overview/pricing.md", prices.markdownTables),
  official("minimax", "https://platform.minimax.io/docs/pricing/overview", "https://platform.minimax.io/docs/pricing/overview.md", prices.markdownTables),

  official("sarvam", "https://docs.sarvam.ai/api/getting-started/pricing", "https://docs.sarvam.ai/api/getting-started/pricing.md", prices.sarvam),
  { id: "exchange-rate", name: "European Central Bank rates", url: "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html", provides: "Rupee to dollar rate", collect: async () => prices.exchangeRate(await text("https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml")) },

  feed("openai", "openai", "OpenAI news", "https://openai.com/news", "Announcements", async () => news.rss(await text("https://openai.com/news/rss.xml"), "openai")),
  feed("anthropic", "anthropic", "Anthropic newsroom", "https://www.anthropic.com/news", "Announcements", async () => pages.anthropic(await text("https://www.anthropic.com/news"))),
  feed("google", "deepmind", "Google DeepMind blog", "https://deepmind.google/blog/", "Announcements", async () => news.rss(await text("https://deepmind.google/blog/rss.xml"), "google")),
  feed("mistral", "mistral", "Mistral news", "https://mistral.ai/news", "Announcements", async () => news.rss(await text("https://mistral.ai/rss.xml"), "mistral")),
  feed("meta", "meta", "AI at Meta blog", "https://ai.meta.com/blog/", "Announcements", async () => pages.metaBlog(await text("https://ai.meta.com/blog/"))),
  // The old address, x.ai/news, refuses automated readers. This one doesn't.
  feed("xai", "xai", "SpaceXSI news", "https://spacexsi.com/news", "Announcements", async () => pages.spacexsi(await text("https://spacexsi.com/news"))),
  feed("sarvam", "sarvam", "Sarvam AI blog", "https://www.sarvam.ai/blogs", "Announcements", async () => news.rss(await text("https://www.sarvam.ai/rss.xml"), "sarvam")),
  feed("anthropic", "claude-api", "Claude release notes", "https://platform.claude.com/docs/en/release-notes/overview", "API changes", async () =>
    news.changelog(await text("https://platform.claude.com/docs/en/release-notes/overview.md"), "anthropic", "https://platform.claude.com/docs/en/release-notes/overview")),
  feed("google", "gemini-api", "Gemini API changelog", "https://ai.google.dev/gemini-api/docs/changelog", "API changes", async () =>
    news.changelog(await text("https://ai.google.dev/gemini-api/docs/changelog.md.txt"), "google", "https://ai.google.dev/gemini-api/docs/changelog")),
  feed("deepseek", "deepseek-api", "DeepSeek changelog", "https://api-docs.deepseek.com/updates", "API changes", async () => news.deepseekLog(await text("https://api-docs.deepseek.com/updates"))),
  feed("cohere", "cohere-api", "Cohere release notes", "https://docs.cohere.com/changelog", "API changes", async () => news.rss(await text("https://docs.cohere.com/changelog.rss"), "cohere", "api")),
  weights("openai", "openai"), weights("google", "google"), weights("meta", "meta-models"), weights("mistral", "mistralai"),
  weights("deepseek", "deepseek-ai"), weights("qwen", "Qwen"), weights("moonshot", "moonshotai"), weights("zai", "zai-org"),
  weights("minimax", "MiniMaxAI"), weights("cohere", "CohereLabs"), weights("sarvam", "sarvamai"),
];
