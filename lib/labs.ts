import type { LabId } from "./types.ts";

export type Lab = {
  id: LabId;
  name: string;
  /** Shown where readers look a lab up, so the old name still finds it. */
  formerly?: string;
  country: string;
  site: string;
  /** Provider key in models.dev, and vendor prefix on OpenRouter. */
  catalogue: string;
  router: string;
  /** Model ids that belong to this lab. Catalogues also list resold models. */
  owns: RegExp;
};

export const LABS: Lab[] = [
  { id: "openai", name: "OpenAI", country: "United States", site: "https://openai.com", catalogue: "openai", router: "openai", owns: /^(gpt|o\d)/i },
  { id: "anthropic", name: "Anthropic", country: "United States", site: "https://www.anthropic.com", catalogue: "anthropic", router: "anthropic", owns: /^claude/i },
  { id: "google", name: "Google", country: "United States", site: "https://deepmind.google", catalogue: "google", router: "google", owns: /^(gemini|gemma)/i },
  { id: "xai", name: "SpaceXSI", formerly: "xAI", country: "United States", site: "https://spacexsi.com", catalogue: "xai", router: "x-ai", owns: /^grok/i },
  { id: "meta", name: "Meta", country: "United States", site: "https://ai.meta.com", catalogue: "meta", router: "meta", owns: /^(muse|llama)/i },
  { id: "mistral", name: "Mistral", country: "France", site: "https://mistral.ai", catalogue: "mistral", router: "mistralai", owns: /^(mistral|ministral|magistral|codestral|devstral)/i },
  { id: "cohere", name: "Cohere", country: "Canada", site: "https://cohere.com", catalogue: "cohere", router: "cohere", owns: /^(command|north)/i },
  { id: "deepseek", name: "DeepSeek", country: "China", site: "https://www.deepseek.com", catalogue: "deepseek", router: "deepseek", owns: /^deepseek/i },
  { id: "qwen", name: "Qwen", country: "China", site: "https://qwen.ai", catalogue: "alibaba", router: "qwen", owns: /^qwen/i },
  { id: "moonshot", name: "Moonshot AI", country: "China", site: "https://www.moonshot.ai", catalogue: "moonshotai", router: "moonshotai", owns: /^kimi/i },
  { id: "zai", name: "Z.ai", country: "China", site: "https://z.ai", catalogue: "zai", router: "z-ai", owns: /^glm/i },
  { id: "minimax", name: "MiniMax", country: "China", site: "https://www.minimax.io", catalogue: "minimax", router: "minimax", owns: /^minimax/i },
  { id: "sarvam", name: "Sarvam AI", country: "India", site: "https://www.sarvam.ai", catalogue: "sarvam", router: "sarvamai", owns: /^sarvam-\d+b(?!.*conversations)/i },
];

/** "SpaceXSI (formerly xAI)", for menus and headings. Elsewhere the short name is enough. */
export const fullName = (l: Lab) => (l.formerly ? `${l.name} (formerly ${l.formerly})` : l.name);

export const labById = Object.fromEntries(LABS.map((l) => [l.id, l])) as Record<LabId, Lab>;

const ORGANISATIONS: [RegExp, LabId][] = [
  [/openai/i, "openai"], [/anthropic/i, "anthropic"], [/google/i, "google"], [/xai|spacex/i, "xai"], [/meta/i, "meta"],
  [/mistral/i, "mistral"], [/cohere/i, "cohere"], [/deepseek/i, "deepseek"], [/alibaba|qwen/i, "qwen"],
  [/moonshot/i, "moonshot"], [/z\.?ai|zhipu/i, "zai"], [/minimax/i, "minimax"], [/sarvam/i, "sarvam"],
];
export const labForOrganisation = (org: string) => ORGANISATIONS.find(([re]) => re.test(org))?.[1] ?? null;
