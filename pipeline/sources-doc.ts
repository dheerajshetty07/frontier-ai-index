/**
 * Writes docs/SOURCES.md from the source list, so the document can't drift from
 * what the pipeline reads. Every refresh runs it; `npm run sources` runs it alone.
 */
import { writeFileSync } from "node:fs";
import { SOURCES, type Source } from "./sources.ts";

/** Order and wording of each category, keyed by a source's `provides`. */
const CATEGORIES: Record<string, [title: string, about: string]> = {
  "Prices": ["Lab price pages", "The first choice for every price. Each lab's own page is read directly."],
  "Announcements": ["Lab blogs and newsrooms", "Headlines in the Today feed, each linked to the lab's original post."],
  "API changes": ["Developer release notes", "New features, model changes and retirements that labs announce to developers."],
  "Open weights": ["Open model releases", "Models each lab has published for anyone to download, from its Hugging Face page."],
  "Capability scores": ["Independent capability scores", "One score per model, combined from many tests, with a margin of error."],
  "Science, maths and fact tests": ["Independent test results", "Results on individual tests, used on the Compare page."],
  "Human preference ratings": ["Human preference ratings", "People compare two anonymous answers and vote for the better one."],
  "Model details and prices": ["Main model catalogue", "The list of current models, with release dates and context sizes. Its prices are a cross-check, and a fallback when a lab's page can't be read."],
  "Second price reading": ["Second price check", "Another catalogue, used to confirm or question a price."],
  "Rupee to dollar rate": ["Exchange rate", "Converts prices that a lab publishes in rupees."],
};

const slug = (title: string) => title.toLowerCase().replace(/ /g, "-");

export function sourcesDoc(sources: Pick<Source, "name" | "url" | "provides">[]): string {
  const groups = Map.groupBy(sources, (s) => s.provides);
  const order = [...new Set([...Object.keys(CATEGORIES), ...groups.keys()])].filter((k) => groups.has(k));
  const sections = order.map((k) => ({ title: CATEGORIES[k]?.[0] ?? k, about: CATEGORIES[k]?.[1], list: groups.get(k)! }));
  return `<!-- Written by pipeline/sources-doc.ts. Edit the source list in pipeline/sources.ts, not this file. -->

# Sources

Frontier AI Index reads **${sources.length} public sources**. None needs a key or a paid plan. The live [Sources page](https://frontier-ai-index.vercel.app/sources) shows whether each one worked at the last check.

| Category | Sources |
| --- | ---: |
${sections.map((s) => `| [${s.title}](#${slug(s.title)}) | ${s.list.length} |`).join("\n")}
| **Total** | **${sources.length}** |

${sections.map((s) => `## ${s.title}\n\n${s.about ? `${s.about}\n\n` : ""}${s.list.map((x) => `- [${x.name}](${x.url})`).join("\n")}`).join("\n\n")}

## How this list stays current

This file is generated from [\`pipeline/sources.ts\`](../pipeline/sources.ts), the same list the pipeline reads, and is rewritten on every data refresh. To add, change or remove a source, edit that list and run \`npm run sources\`.
`;
}

export const writeSourcesDoc = () => writeFileSync(new URL("../docs/SOURCES.md", import.meta.url), sourcesDoc(SOURCES));

if (import.meta.main) writeSourcesDoc();
