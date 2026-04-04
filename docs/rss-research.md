# RSS Feed Validation Log

Last updated: March 2026

## Summary
| Status | Count |
|--------|-------|
| Confirmed RSS | 9 |
| GitHub Atom | 5 |
| Firecrawl scrape | 20 |
| Blocked/empty | 0 (pending validation from DO server) |

## How to Validate
1. SSH into DigitalOcean droplet hosting n8n
2. Run: `curl -s -A "Mozilla/5.0" --max-time 15 "FEED_URL" | head -c 300`
3. Update status column below
4. Run `backend/sql/seed-rss-urls.sql` in Supabase to write validated URLs

---

## Per-Company Feed Status

| # | Company | Tier | Source Type | Feed URL | Status | Articles | DO-Tested | Notes |
|---|---------|------|-------------|----------|--------|----------|-----------|-------|
| 1 | OpenAI | T1 | rss | https://openai.com/news/rss/ | pending | — | No | Official feed exists |
| 2 | Anthropic | T1 | scrape | https://www.anthropic.com/news | pending | — | No | No public RSS |
| 3 | Google DeepMind | T1 | rss | https://deepmind.google/blog/rss.xml | pending | — | No | Confirmed working |
| 4 | xAI | T1 | scrape | https://x.ai/news | pending | — | No | No RSS |
| 5 | Meta AI (FAIR) | T1 | scrape | https://ai.meta.com/blog/ | pending | — | No | No RSS, may need Firecrawl |
| 6 | AI21 Labs | T2 | scrape | https://www.ai21.com/blog | pending | — | No | |
| 7 | Mistral AI | T2 | rss | https://mistral.ai/news/rss.xml | pending | — | No | |
| 8 | Cohere | T2 | rss | https://txt.cohere.ai/rss/ | pending | — | No | |
| 9 | DeepSeek | T3 | github | https://github.com/deepseek-ai/DeepSeek-V3/releases.atom | pending | — | No | |
| 10 | Moonshot AI | T3 | scrape | https://www.moonshot.cn/news | pending | — | No | Chinese language |
| 11 | Alibaba/Qwen | T3 | github | https://github.com/QwenLM/Qwen/releases.atom | pending | — | No | |
| 12 | ByteDance | T3 | scrape | https://seed.bytedance.com | pending | — | No | |
| 13 | Tencent | T3 | scrape | https://ai.tencent.com/ailab/en/news | pending | — | No | |
| 14 | Baidu | T3 | github | https://github.com/PaddlePaddle/Paddle/releases.atom | pending | — | No | |
| 15 | 01.AI | T3 | github | https://github.com/01-ai/Yi/releases.atom | pending | — | No | |
| 16 | Zhipu AI | T3 | scrape | https://www.zhipuai.cn/news | pending | — | No | Chinese language |
| 17 | Minimax | T3 | scrape | https://www.minimaxi.com/news | pending | — | No | |
| 18 | Baichuan | T3 | github | https://github.com/baichuan-inc/Baichuan2/releases.atom | pending | — | No | |
| 19 | Sakana AI | T4 | scrape | https://sakana.ai/blog/ | pending | — | No | |
| 20 | Naver | T4 | scrape | https://clova.ai/en | pending | — | No | |
| 21 | Sarvam AI | T4 | scrape | https://www.sarvam.ai/blogs | pending | — | No | |
| 22 | Microsoft | T5 | rss | https://blogs.microsoft.com/ai/feed/ | pending | — | No | |
| 23 | Amazon (AWS) | T5 | rss | https://aws.amazon.com/blogs/machine-learning/feed/ | pending | — | No | |
| 24 | NVIDIA | T5 | rss | https://developer.nvidia.com/blog/feed/ | pending | — | No | |
| 25 | Databricks | T5 | rss | https://www.databricks.com/feed | pending | — | No | |
| 26 | Perplexity | T5 | scrape | https://www.perplexity.ai/hub/blog | pending | — | No | |
| 27 | Physical Intelligence | T6 | scrape | https://www.physicalintelligence.company/blog | pending | — | No | |
| 28 | Figure AI | T6 | scrape | https://www.figure.ai/news | pending | — | No | |
| 29 | Covariant | T6 | scrape | https://covariant.ai/insights | pending | — | No | |
| 30 | Skild AI | T6 | scrape | https://www.skild.ai/blog | pending | — | No | New company |
| 31 | Magic | T6 | scrape | https://magic.dev/blog | pending | — | No | |
| 32 | Midjourney | T6 | scrape | https://www.midjourney.com/updates | pending | — | No | |
| 33 | Runway | T6 | rss | https://runwayml.com/blog/rss | pending | — | No | |
| 34 | Stability AI | T6 | scrape | https://stability.ai/news-updates | pending | — | No | Blog RSS 404; use news index + Firecrawl |

---

## Firecrawl Credit Budget (20,000 credits)

| Phase | Operation | Est. Credits per Day | Days of Budget |
|-------|-----------|---------------------|----------------|
| Testing | Manual scrape of 20 sites | ~20/test | 1,000 test runs |
| Production | 20 sites/day × 1 credit | 20/day | 1,000 days |
| Validation | 34 sites × 1 credit | 34 one-time | Near zero |
| **Total daily production** | 20 scrapes | 20/day | **1,000 days** |

Credits are more than adequate. The 20 scrape-only companies cost 20 credits/day in production.
