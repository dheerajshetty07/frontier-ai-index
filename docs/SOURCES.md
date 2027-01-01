<!-- Written by pipeline/sources-doc.ts. Edit the source list in pipeline/sources.ts, not this file. -->

# Sources

Frontier AI Index reads **40 public sources**. None needs a key or a paid plan. The live [Sources page](https://frontier-ai-index.vercel.app/sources) shows whether each one worked at the last check.

| Category | Sources |
| --- | ---: |
| [Lab price pages](#lab-price-pages) | 11 |
| [Lab blogs and newsrooms](#lab-blogs-and-newsrooms) | 7 |
| [Developer release notes](#developer-release-notes) | 4 |
| [Open model releases](#open-model-releases) | 11 |
| [Independent capability scores](#independent-capability-scores) | 1 |
| [Independent test results](#independent-test-results) | 1 |
| [Human preference ratings](#human-preference-ratings) | 2 |
| [Main model catalogue](#main-model-catalogue) | 1 |
| [Second price check](#second-price-check) | 1 |
| [Exchange rate](#exchange-rate) | 1 |
| **Total** | **40** |

## Lab price pages

The first choice for every price. Each lab's own page is read directly.

- [OpenAI price page](https://developers.openai.com/api/docs/pricing)
- [Anthropic price page](https://platform.claude.com/docs/en/about-claude/pricing)
- [Google price page](https://ai.google.dev/gemini-api/docs/pricing)
- [SpaceXSI price page](https://docs.x.ai/developers/models)
- [Meta price page](https://dev.meta.ai/docs/pricing-rate-limits)
- [Mistral price page](https://docs.mistral.ai/inference/pricing)
- [DeepSeek price page](https://api-docs.deepseek.com/quick_start/pricing)
- [Qwen price page](https://www.alibabacloud.com/help/en/model-studio/model-pricing)
- [Z.ai price page](https://docs.z.ai/guides/overview/pricing)
- [MiniMax price page](https://platform.minimax.io/docs/pricing/overview)
- [Sarvam AI price page](https://docs.sarvam.ai/api/getting-started/pricing)

## Lab blogs and newsrooms

Headlines in the Today feed, each linked to the lab's original post.

- [OpenAI news](https://openai.com/news)
- [Anthropic newsroom](https://www.anthropic.com/news)
- [Google DeepMind blog](https://deepmind.google/blog/)
- [Mistral news](https://mistral.ai/news)
- [AI at Meta blog](https://ai.meta.com/blog/)
- [SpaceXSI news](https://spacexsi.com/news)
- [Sarvam AI blog](https://www.sarvam.ai/blogs)

## Developer release notes

New features, model changes and retirements that labs announce to developers.

- [Claude release notes](https://platform.claude.com/docs/en/release-notes/overview)
- [Gemini API changelog](https://ai.google.dev/gemini-api/docs/changelog)
- [DeepSeek changelog](https://api-docs.deepseek.com/updates)
- [Cohere release notes](https://docs.cohere.com/changelog)

## Open model releases

Models each lab has published for anyone to download, from its Hugging Face page.

- [OpenAI on Hugging Face](https://huggingface.co/openai)
- [Google on Hugging Face](https://huggingface.co/google)
- [Meta on Hugging Face](https://huggingface.co/meta-models)
- [Mistral on Hugging Face](https://huggingface.co/mistralai)
- [DeepSeek on Hugging Face](https://huggingface.co/deepseek-ai)
- [Qwen on Hugging Face](https://huggingface.co/Qwen)
- [Moonshot AI on Hugging Face](https://huggingface.co/moonshotai)
- [Z.ai on Hugging Face](https://huggingface.co/zai-org)
- [MiniMax on Hugging Face](https://huggingface.co/MiniMaxAI)
- [Cohere on Hugging Face](https://huggingface.co/CohereLabs)
- [Sarvam AI on Hugging Face](https://huggingface.co/sarvamai)

## Independent capability scores

One score per model, combined from many tests, with a margin of error.

- [Epoch Capabilities Index](https://epoch.ai/benchmarks)

## Independent test results

Results on individual tests, used on the Compare page.

- [Epoch AI test results](https://epoch.ai/benchmarks)

## Human preference ratings

People compare two anonymous answers and vote for the better one.

- [Arena text leaderboard](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset)
- [Arena coding leaderboard](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset)

## Main model catalogue

The list of current models, with release dates and context sizes. Its prices are a cross-check, and a fallback when a lab's page can't be read.

- [models.dev](https://models.dev)

## Second price check

Another catalogue, used to confirm or question a price.

- [OpenRouter](https://openrouter.ai/models)

## Exchange rate

Converts prices that a lab publishes in rupees.

- [European Central Bank rates](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html)

## How this list stays current

This file is generated from [`pipeline/sources.ts`](../pipeline/sources.ts), the same list the pipeline reads, and is rewritten on every data refresh. To add, change or remove a source, edit that list and run `npm run sources`.
