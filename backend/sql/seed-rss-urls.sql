-- ============================================================
-- Frontier AI Intelligence Platform — RSS Feed URL Seeds
-- Run this in Supabase SQL editor or via Supabase MCP execute_sql
-- Populates rss_feed_url and source_type for all 34 companies
-- ============================================================

-- We add a source_type column if it doesn't exist
-- to distinguish rss / github / scrape strategy
ALTER TABLE companies ADD COLUMN IF NOT EXISTS source_type TEXT 
  CHECK (source_type IN ('rss', 'github', 'scrape'));

-- ============================================================
-- TIER 1 — US/UK Foundation Labs
-- ============================================================

UPDATE companies
SET rss_feed_url = 'https://openai.com/news/rss/',
    source_type  = 'rss'
WHERE "Company" = 'OpenAI';

UPDATE companies
SET rss_feed_url = 'https://www.anthropic.com/news',
    source_type  = 'scrape'
WHERE "Company" = 'Anthropic';

UPDATE companies
SET rss_feed_url = 'https://deepmind.google/blog/rss.xml',
    source_type  = 'rss'
WHERE "Company" = 'Google DeepMind';

UPDATE companies
SET rss_feed_url = 'https://x.ai/news',
    source_type  = 'scrape'
WHERE "Company" = 'xAI';

UPDATE companies
SET rss_feed_url = 'https://ai.meta.com/blog/',
    source_type  = 'scrape'
WHERE "Company" = 'Meta AI (FAIR)';

-- ============================================================
-- TIER 2 — Enterprise & Open Source
-- ============================================================

UPDATE companies
SET rss_feed_url = 'https://www.ai21.com/blog',
    source_type  = 'scrape'
WHERE "Company" = 'AI21 Labs';

UPDATE companies
SET rss_feed_url = 'https://mistral.ai/news/rss.xml',
    source_type  = 'rss'
WHERE "Company" = 'Mistral AI';

UPDATE companies
SET rss_feed_url = 'https://txt.cohere.ai/rss/',
    source_type  = 'rss'
WHERE "Company" = 'Cohere';

-- ============================================================
-- TIER 3 — Chinese Frontier Labs
-- ============================================================

UPDATE companies
SET rss_feed_url = 'https://github.com/deepseek-ai/DeepSeek-V3/releases.atom',
    source_type  = 'github'
WHERE "Company" = 'DeepSeek';

UPDATE companies
SET rss_feed_url = 'https://www.moonshot.cn/news',
    source_type  = 'scrape'
WHERE "Company" = 'Moonshot AI';

UPDATE companies
SET rss_feed_url = 'https://github.com/QwenLM/Qwen/releases.atom',
    source_type  = 'github'
WHERE "Company" = 'Alibaba Cloud';

UPDATE companies
SET rss_feed_url = 'https://seed.bytedance.com',
    source_type  = 'scrape'
WHERE "Company" = 'ByteDance';

UPDATE companies
SET rss_feed_url = 'https://ai.tencent.com/ailab/en/news',
    source_type  = 'scrape'
WHERE "Company" = 'Tencent';

UPDATE companies
SET rss_feed_url = 'https://github.com/PaddlePaddle/Paddle/releases.atom',
    source_type  = 'github'
WHERE "Company" = 'Baidu';

UPDATE companies
SET rss_feed_url = 'https://github.com/01-ai/Yi/releases.atom',
    source_type  = 'github'
WHERE "Company" = '01.AI';

UPDATE companies
SET rss_feed_url = 'https://www.zhipuai.cn/news',
    source_type  = 'scrape'
WHERE "Company" = 'Zhipu AI';

UPDATE companies
SET rss_feed_url = 'https://www.minimaxi.com/news',
    source_type  = 'scrape'
WHERE "Company" = 'Minimax';

UPDATE companies
SET rss_feed_url = 'https://github.com/baichuan-inc/Baichuan2/releases.atom',
    source_type  = 'github'
WHERE "Company" = 'Baichuan AI';

-- ============================================================
-- TIER 4 — Asian Sovereign AI
-- ============================================================

UPDATE companies
SET rss_feed_url = 'https://sakana.ai/blog/',
    source_type  = 'scrape'
WHERE "Company" = 'Sakana AI';

UPDATE companies
SET rss_feed_url = 'https://clova.ai/en',
    source_type  = 'scrape'
WHERE "Company" = 'Naver';

UPDATE companies
SET rss_feed_url = 'https://www.sarvam.ai/blogs',
    source_type  = 'scrape'
WHERE "Company" = 'Sarvam AI';

-- ============================================================
-- TIER 5 — Cloud & Infrastructure
-- ============================================================

UPDATE companies
SET rss_feed_url = 'https://blogs.microsoft.com/ai/feed/',
    source_type  = 'rss'
WHERE "Company" = 'Microsoft';

UPDATE companies
SET rss_feed_url = 'https://aws.amazon.com/blogs/machine-learning/feed/',
    source_type  = 'rss'
WHERE "Company" = 'Amazon (AWS)';

UPDATE companies
SET rss_feed_url = 'https://developer.nvidia.com/blog/feed/',
    source_type  = 'rss'
WHERE "Company" = 'NVIDIA';

UPDATE companies
SET rss_feed_url = 'https://www.databricks.com/feed',
    source_type  = 'rss'
WHERE "Company" = 'Databricks';

UPDATE companies
SET rss_feed_url = 'https://www.perplexity.ai/hub/blog',
    source_type  = 'scrape'
WHERE "Company" = 'Perplexity';

-- ============================================================
-- TIER 6 — Embodied & Specialized
-- ============================================================

UPDATE companies
SET rss_feed_url = 'https://www.physicalintelligence.company/blog',
    source_type  = 'scrape'
WHERE "Company" = 'Physical Intelligence';

UPDATE companies
SET rss_feed_url = 'https://www.figure.ai/news',
    source_type  = 'scrape'
WHERE "Company" = 'Figure AI';

UPDATE companies
SET rss_feed_url = 'https://covariant.ai/insights',
    source_type  = 'scrape'
WHERE "Company" = 'Covariant';

UPDATE companies
SET rss_feed_url = 'https://www.skild.ai/blog',
    source_type  = 'scrape'
WHERE "Company" = 'Skild AI';

UPDATE companies
SET rss_feed_url = 'https://magic.dev/blog',
    source_type  = 'scrape'
WHERE "Company" = 'Magic';

UPDATE companies
SET rss_feed_url = 'https://www.midjourney.com/updates',
    source_type  = 'scrape'
WHERE "Company" = 'Midjourney';

UPDATE companies
SET rss_feed_url = 'https://runwayml.com/blog/rss',
    source_type  = 'rss'
WHERE "Company" = 'Runway';

UPDATE companies
SET rss_feed_url = 'https://stability.ai/news-updates',
    source_type  = 'scrape'
WHERE "Company" = 'Stability AI';

-- ============================================================
-- VERIFY — Run this SELECT to confirm all 34 rows are updated
-- ============================================================

SELECT 
  id,
  "Company",
  "Tier",
  source_type,
  CASE WHEN rss_feed_url IS NOT NULL THEN 'SET' ELSE 'MISSING' END AS url_status,
  LEFT(rss_feed_url, 60) AS rss_feed_url_preview
FROM companies
ORDER BY id;
