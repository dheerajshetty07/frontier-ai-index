-- =============================================================================
-- Frontier AI — refresh display-only company fields (March 25, 2026)
-- =============================================================================
-- Updates ONLY: "Top_Models", "Cost_of_Top_Products"
-- Does NOT touch: id, rss_feed_url, source_type, pipeline columns, or any FKs.
--
-- Pricing/model names were cross-checked against vendor pages where available:
--   OpenAI API: https://openai.com/api/pricing/
--   Anthropic / Claude API: https://claude.com/pricing (#api)
--   Google Gemini API: https://ai.google.dev/gemini-api/docs/pricing
--   xAI: https://x.ai/api
--   DeepSeek API: https://api-docs.deepseek.com/quick_start/pricing
-- Others: summarized; re-verify regional/enterprise SKUs before relying on numbers.
--
-- Apply: Supabase SQL Editor → paste → Run once.
-- =============================================================================

BEGIN;

-- 1 OpenAI
UPDATE companies SET
  "Top_Models" = 'GPT-5.4, GPT-5.4 mini, GPT-5.4 nano, GPT-realtime-1.5, GPT-image-1.5, Sora-2, o-series reasoning, Codex',
  "Cost_of_Top_Products" = 'API (GPT-5.4 flagship, std tier, <270k ctx): ~$2.50/1M input, $15/1M output; cached input $0.25/1M; mini $0.75/$4.50; nano $0.20/$1.25. ChatGPT Plus ~$20/mo; Pro ~$200/mo — see openai.com/api/pricing & chatgpt pricing.'
WHERE id = 1;

-- 2 Anthropic
UPDATE companies SET
  "Top_Models" = 'Claude Opus 4.6, Claude Sonnet 4.6, Claude Haiku 4.5, Claude Code, computer use',
  "Cost_of_Top_Products" = 'API (per 1M tok): Opus 4.6 $5 in / $25 out; Sonnet 4.6 $3 / $15; Haiku 4.5 $1 / $5; prompt caching (5m TTL) write/read rates apply. Consumer: Pro ~$20/mo; Max from ~$100/mo — claude.com/pricing.'
WHERE id = 2;

-- 3 Google DeepMind
UPDATE companies SET
  "Top_Models" = 'Gemini 3.1 Pro Preview, Gemini 3 Flash Preview, Gemini 3.1 Flash-Lite Preview, Gemini 3 Pro Image, Gemini 2.5 Pro/Flash, Veo 3.1, Imagen 4, Gemma 3, AlphaFold 3',
  "Cost_of_Top_Products" = 'Gemini Developer API: e.g. Gemini 3.1 Pro Preview paid tier ~$2/$12 per 1M in/out (≤200k ctx; higher for long prompts); Flash-Lite & 2.5 tiers lower — full tables at ai.google.dev/gemini-api/docs/pricing. Vertex AI may differ.'
WHERE id = 3;

-- 4 xAI
UPDATE companies SET
  "Top_Models" = 'Grok 4.20 (reasoning & non-reasoning), Grok 4.1 Fast (reasoning & non-reasoning), voice & Imagine APIs',
  "Cost_of_Top_Products" = 'API (~per 1M tok): Grok 4.20 text $2 in / $6 out (2M ctx); Grok 4.1 Fast $0.20 / $0.50. X Premium+/Grok consumer plans separate — x.ai/api & docs.x.ai.'
WHERE id = 4;

-- 5 Meta AI (FAIR)
UPDATE companies SET
  "Top_Models" = 'Llama 4 family (multimodal MoE), Llama 3.3, Llama Guard / Prompt Guard, Meta AI assistant stack',
  "Cost_of_Top_Products" = 'Open weights (no list API fee from Meta); partner cloud inference pricing varies by host (Azure, AWS, etc.). Consumer Meta AI bundled in apps — see ai.meta.com.'
WHERE id = 5;

-- 6 AI21 Labs
UPDATE companies SET
  "Top_Models" = 'Jamba Reasoning family, Jamba Large / Mini, enterprise Studio routes',
  "Cost_of_Top_Products" = 'SaaS/API via AI21 Studio — per-token pricing tiered by model; verify current $/1M at ai21.com & console (subject to change).'
WHERE id = 6;

-- 7 Mistral AI
UPDATE companies SET
  "Top_Models" = 'Mistral Large 3, Mistral Medium 3, Ministral 3 family, Codestral, Pixtral multimodal',
  "Cost_of_Top_Products" = 'La Chat Pro/Team subscriptions + API platform (La Plateforme) per-token tiers — verify live rates in Mistral console; flagship Large 3 / Codestral stack for code.'
WHERE id = 7;

-- 8 Cohere
UPDATE companies SET
  "Top_Models" = 'Command R+ (08-2024 and prior), Embed, Rerank, Aya Expanse, North platform',
  "Cost_of_Top_Products" = 'Legacy Command lines (FAQ): e.g. Command R+ 08-2024 ~$2.50/1M in & $10/1M out; older Command R/R+ variants differ — cohere.com/pricing & docs. North/Compass enterprise quotes.'
WHERE id = 8;

-- 9 DeepSeek
UPDATE companies SET
  "Top_Models" = 'DeepSeek-V3.2 (API: deepseek-chat non-thinking, deepseek-reasoner thinking), DeepSeek-Coder lineage',
  "Cost_of_Top_Products" = 'API (per 1M): cache miss in ~$0.28, cache hit in ~$0.028, out ~$0.42 — api-docs.deepseek.com/quick_start/pricing. APP/WEB SKUs may differ from API.'
WHERE id = 9;

-- 10 Moonshot (Kimi)
UPDATE companies SET
  "Top_Models" = 'Kimi k2 / k1.5+ reasoning lines, Kimi VL multimodal, long-context agent products',
  "Cost_of_Top_Products" = 'API & consumer pricing published on moonshot.cn / Moonshot Open Platform — verify CNY/USD tiers; long-context billing may include cache fees.'
WHERE id = 10;

-- 11 Alibaba Cloud (Qwen)
UPDATE companies SET
  "Top_Models" = 'Qwen3 / Qwen2.5 families, Qwen-VL, Tongyi, open-weights + DashScope API',
  "Cost_of_Top_Products" = 'DashScope / Alibaba Cloud model studio per-token pricing — regional; check alibabacloud.com & model cards for current $/1M.'
WHERE id = 11;

-- 12 ByteDance Seed
UPDATE companies SET
  "Top_Models" = 'Doubao / 云雀, Seed 1.5–2 era multimodal, Jimeng / video, coding agents (MarsCode)',
  "Cost_of_Top_Products" = 'Volcano Engine / Doubao token billing — PRC list pricing; export SKUs may differ. Verify console.volcengine.com.'
WHERE id = 12;

-- 13 Tencent Hunyuan
UPDATE companies SET
  "Top_Models" = 'Hunyuan-T1 / Hunyuan 3 era MoE, Yuanbao assistant, WeChat integration',
  "Cost_of_Top_Products" = 'Tencent Cloud Hunyuan API & Yuanbao bundles — CNY-heavy; enterprise contact pricing.'
WHERE id = 13;

-- 14 Baidu
UPDATE companies SET
  "Top_Models" = 'ERNIE 5.x / X1 reasoning lines, ERNIE Speed/Lite, PaddlePaddle, Apollo AD stack',
  "Cost_of_Top_Products" = 'Qianfan / Baidu AI Cloud token pricing for ERNIE — verify yiyan.baidu.com & enterprise quotes.'
WHERE id = 14;

-- 15 01.AI
UPDATE companies SET
  "Top_Models" = 'Yi-Large / Yi-VL multimodal, open Yi checkpoints, enterprise fine-tunes',
  "Cost_of_Top_Products" = '01.AI API list pricing — check platform.01.ai; competitive vs global frontier on CN-friendly routes.'
WHERE id = 15;

-- 16 Zhipu AI (GLM)
UPDATE companies SET
  "Top_Models" = 'GLM-4.5 / GLM-4 era, CodeGeeX, Z.ai coding tools, bilingual R&D stack',
  "Cost_of_Top_Products" = 'BigModel.cn / Zhipu API tiers in CNY; international cards may differ — zhipuai.cn.'
WHERE id = 16;

-- 17 MiniMax
UPDATE companies SET
  "Top_Models" = 'MiniMax-M2 / speech-01 / video-01 lines, Hailuo video, agent APIs',
  "Cost_of_Top_Products" = 'API for text/speech/video billed separately — minimax.io / Volcano partner listings; verify token vs second-based audio.'
WHERE id = 17;

-- 18 Baichuan
UPDATE companies SET
  "Top_Models" = 'Baichuan 4 era, domain-tuned medical & scientific models',
  "Cost_of_Top_Products" = 'Baichuan Open Platform pricing — baichuan-ai.com; medical/enterprise contracts common.'
WHERE id = 18;

-- 19 Sakana AI
UPDATE companies SET
  "Top_Models" = 'EvoVLM / EvoLLM (JP), Continuous Thought Machine (CTM) research',
  "Cost_of_Top_Products" = 'Research-first; commercial API limited — contact sakana.ai for evaluation pricing.'
WHERE id = 19;

-- 20 Naver HyperCLOVA
UPDATE companies SET
  "Top_Models" = 'HyperCLOVA X / THINK, CLOVA X assistant, Korean-first multimodal',
  "Cost_of_Top_Products" = 'Naver Cloud & Clova billing — KRW list; enterprise & public sector common.'
WHERE id = 20;

-- 21 Sarvam AI
UPDATE companies SET
  "Top_Models" = 'Sarvam-2.x Indic LLMs, OpenHathi, Bulbul voice, speech-first stack',
  "Cost_of_Top_Products" = 'API usage-based pricing for Indic languages — sarvam.ai; often among lowest $/1M in India region.'
WHERE id = 21;

-- 22 Microsoft
UPDATE companies SET
  "Top_Models" = 'Copilot (Microsoft 365), Azure OpenAI Service (frontier GPT-5.x family when available in region), Phi / small models, GitHub Copilot',
  "Cost_of_Top_Products" = 'Copilot Pro consumer ~$20/mo; Azure OpenAI billed per model deployment & token — see azure.microsoft.com/pricing/details/cognitive-services/openai-service/ (matches OpenAI list where applicable).'
WHERE id = 22;

-- 23 Amazon AWS
UPDATE companies SET
  "Top_Models" = 'Amazon Nova 2 Pro/Lite/Sonic, Bedrock model catalog (incl. third-party), Titan embeddings',
  "Cost_of_Top_Products" = 'Amazon Bedrock on-demand per 1M tokens by model — aws.amazon.com/bedrock/pricing; Trainium/Inferentium infra separate.'
WHERE id = 23;

-- 24 NVIDIA
UPDATE companies SET
  "Top_Models" = 'Nemotron flagship, Cosmos world models, ACE digital humans, NIM microservices',
  "Cost_of_Top_Products" = 'NVIDIA AI Enterprise / NIM packaging; developer API rates vary — developer.nvidia.com & NVIDIA Build.'
WHERE id = 24;

-- 25 Databricks
UPDATE companies SET
  "Top_Models" = 'DBRX-class MoE, Mosaic AI foundation routes, Agent Bricks',
  "Cost_of_Top_Products" = 'Mosaic AI / Databricks model serving tied to DBU consumption — databricks.com/product/pricing; list API $/1M varies by deployment.'
WHERE id = 25;

-- 26 Perplexity
UPDATE companies SET
  "Top_Models" = 'Sonar Pro / Sonar Reasoning, pplx-online research models, Comet browser stack',
  "Cost_of_Top_Products" = 'Pro ~$20/mo consumer; API per-token Sonar lines — docs.perplexity.ai/pricing; verify latest $/1M for search-augmented calls.'
WHERE id = 26;

-- 27 Physical Intelligence
UPDATE companies SET
  "Top_Models" = 'π0.6 / π0.5 VLA robotics, Hi Robot, open-weight π0 releases',
  "Cost_of_Top_Products" = 'Robotics API / licensing — contact sales; not mass-market token API.'
WHERE id = 27;

-- 28 Figure AI
UPDATE companies SET
  "Top_Models" = 'Figure 03 / Figure 02 humanoid stack, Helix VLA, BMW/Ford pilots',
  "Cost_of_Top_Products" = 'Enterprise robotics contracts; subscription N/A for consumers — figure.ai.'
WHERE id = 28;

-- 29 Covariant
UPDATE companies SET
  "Top_Models" = 'RFM-1 robotics foundation, warehouse automation brains',
  "Cost_of_Top_Products" = 'Per-site / per-robot enterprise SaaS — covariant.ai.'
WHERE id = 29;

-- 30 Skild AI
UPDATE companies SET
  "Top_Models" = 'Skild Brain generalist robotic policy',
  "Cost_of_Top_Products" = 'Developer preview / OEM licensing — skild.ai.'
WHERE id = 30;

-- 31 Magic
UPDATE companies SET
  "Top_Models" = 'LTM-2 class long-context code models, superhuman coding agents',
  "Cost_of_Top_Products" = 'Private beta / enterprise — magic.dev; no public token list price.'
WHERE id = 31;

-- 32 Midjourney
UPDATE companies SET
  "Top_Models" = 'V7 image, v6.x lineage, video expansion, Niji aesthetic models',
  "Cost_of_Top_Products" = 'Subscription tiers ~$10–$60/mo; limited API beta — midjourney.com.'
WHERE id = 32;

-- 33 Runway
UPDATE companies SET
  "Top_Models" = 'Gen-4 / Gen-4 Turbo video, Gen-3 Alpha, world-model research',
  "Cost_of_Top_Products" = 'Credit-based video plans + API — runwayml.com/pricing; per-second video API for developers.'
WHERE id = 33;

-- 34 Stability AI
UPDATE companies SET
  "Top_Models" = 'Stable Diffusion 3.5 / SDXL lineage, Stable LM 2, audio & code experiments',
  "Cost_of_Top_Products" = 'Stability API credits & membership — stability.ai; open-weights free, hosted inference metered.'
WHERE id = 34;

COMMIT;

-- =============================================================================
-- Post-check (optional): SELECT id, "Company", "Top_Models" FROM companies ORDER BY id;
-- =============================================================================
