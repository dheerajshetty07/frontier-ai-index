-- =============================================================================
-- Seed api_pricing from March 2026 frontier rate card (matches companies refresh)
-- Replaces all rows: DELETE + INSERT snapshot for dashboard testing before n8n runs.
-- Source context: backend/sql/updates/2026-03-25_refresh_top_models_and_pricing.sql
-- =============================================================================

BEGIN;

DELETE FROM api_pricing;

INSERT INTO api_pricing (company_id, model_name, input_price_per_1m, output_price_per_1m, context_window, notes, pricing_url) VALUES
-- Tier 1 — explicit $/1M from vendor-aligned copy
(1, 'GPT-5.4 (flagship, std <270k ctx)', 2.5000, 15.0000, 270000, 'Cached input $0.25/1M; see also mini/nano tiers on pricing page', 'https://openai.com/api/pricing/'),
(1, 'GPT-5.4 mini', 0.7500, 4.5000, NULL, 'From same rate card as GPT-5.4 flagship', 'https://openai.com/api/pricing/'),
(1, 'GPT-5.4 nano', 0.2000, 1.2500, NULL, 'Lowest tier text', 'https://openai.com/api/pricing/'),
(2, 'Claude Opus 4.6', 5.0000, 25.0000, NULL, 'Prompt caching (5m TTL) write/read rates apply', 'https://claude.com/pricing'),
(2, 'Claude Sonnet 4.6', 3.0000, 15.0000, NULL, 'Mid tier API', 'https://claude.com/pricing'),
(2, 'Claude Haiku 4.5', 1.0000, 5.0000, NULL, 'Fast / economical', 'https://claude.com/pricing'),
(3, 'Gemini 3.1 Pro Preview', 2.0000, 12.0000, 200000, '≤200k ctx band; longer prompts may price higher', 'https://ai.google.dev/gemini-api/docs/pricing'),
(4, 'Grok 4.20', 2.0000, 6.0000, 2000000, '2M ctx text', 'https://x.ai/api'),
(4, 'Grok 4.1 Fast', 0.2000, 0.5000, NULL, 'Economical Grok tier', 'https://x.ai/api'),
(8, 'Command R+ (08-2024)', 2.5000, 10.0000, 128000, 'Legacy Command line; newer SKUs may differ', 'https://cohere.com/pricing'),
(9, 'DeepSeek-V3.2 (deepseek-chat, cache miss)', 0.2800, 0.4200, NULL, 'Cache hit in ~$0.028/1M in; APP/WEB SKUs differ', 'https://api-docs.deepseek.com/quick_start/pricing'),
(22, 'Azure OpenAI (OpenAI-class list)', 2.5000, 15.0000, 270000, 'Matches OpenAI list where applicable for frontier class', 'https://azure.microsoft.com/pricing/details/cognitive-services/openai-service/'),
-- Estimates / verify-console (still useful for chart until n8n fills live scrapes)
(7, 'Mistral Large 3 (API est.)', 2.0000, 6.0000, NULL, 'ESTIMATE — verify La Plateforme console for live $/1M', 'https://mistral.ai/pricing'),
(23, 'Amazon Nova 2 Pro (Bedrock on-demand est.)', 0.8500, 3.4000, NULL, 'ESTIMATE — Bedrock is per-model/region; verify AWS table', 'https://aws.amazon.com/bedrock/pricing'),
(26, 'Sonar Pro (API est.)', 0.5000, 0.5000, NULL, 'ESTIMATE — search-augmented calls may differ; verify Perplexity API docs', 'https://docs.perplexity.ai/pricing');

COMMIT;
