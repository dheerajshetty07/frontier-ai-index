-- ============================================================
-- Frontier AI Intelligence Platform — Full Database Schema
-- Supabase PostgreSQL
-- Run this after the companies table already exists
-- ============================================================

-- Enable pgvector extension (for Phase 5 embeddings)
CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================================
-- TABLE: articles
-- Populated by n8n frontier pipeline (daily)
-- ============================================================

CREATE TABLE IF NOT EXISTS articles (
  id              SERIAL PRIMARY KEY,
  company_id      INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  title           TEXT NOT NULL,
  url             TEXT NOT NULL UNIQUE,
  summary         TEXT,                          -- 100-word NIM-generated summary
  published_at    TIMESTAMP WITH TIME ZONE,
  source_type     TEXT CHECK (source_type IN ('rss', 'github', 'scrape')),
  sentiment       TEXT CHECK (sentiment IN ('positive', 'neutral', 'negative')),
  tier_score      INTEGER DEFAULT 0,             -- computed from company tier at insert time
  relevance_score NUMERIC(4,2) DEFAULT 0,        -- combined score used for ranking
  embedding       vector(768),                   -- Phase 5: NVIDIA NIM embeddings
  created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for fast "last 24 hours" queries on the /brief page
CREATE INDEX IF NOT EXISTS idx_articles_published_at ON articles (published_at DESC);
-- Index for company feed queries
CREATE INDEX IF NOT EXISTS idx_articles_company_id ON articles (company_id);
-- Index for source type filtering
CREATE INDEX IF NOT EXISTS idx_articles_source_type ON articles (source_type);

-- Enable Realtime on this table (required for Next.js live updates)
ALTER TABLE articles REPLICA IDENTITY FULL;

-- ============================================================
-- TABLE: valuation_history
-- Populated by n8n valuation tracker (weekly)
-- ============================================================

CREATE TABLE IF NOT EXISTS valuation_history (
  id               SERIAL PRIMARY KEY,
  company_id       INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  valuation_usd    BIGINT,                        -- stored in full dollars (840000000000 = $840B)
  valuation_label  TEXT,                          -- human label: "$840B", "$2T+" etc.
  source_url       TEXT,                          -- news article or filing that confirms valuation
  source_note      TEXT,                          -- brief note: "Series E", "market cap", etc.
  recorded_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_valuation_company_id ON valuation_history (company_id);
CREATE INDEX IF NOT EXISTS idx_valuation_recorded_at ON valuation_history (recorded_at DESC);

-- Seed initial valuation data from companies table
-- (Run after this migration — one-time backfill)
-- INSERT INTO valuation_history (company_id, valuation_label, source_note, recorded_at)
-- SELECT id, "Valuation_USD", 'Initial seed from companies table', NOW()
-- FROM companies
-- WHERE "Valuation_USD" IS NOT NULL AND "Valuation_USD" != '';

-- ============================================================
-- TABLE: api_pricing
-- Populated by n8n pricing monitor (daily)
-- ============================================================

CREATE TABLE IF NOT EXISTS api_pricing (
  id                       SERIAL PRIMARY KEY,
  company_id               INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  model_name               TEXT NOT NULL,
  input_price_per_1m       NUMERIC(10, 2),        -- USD per 1M input tokens
  output_price_per_1m      NUMERIC(10, 2),        -- USD per 1M output tokens
  context_window           INTEGER,               -- max context in tokens
  notes                    TEXT,                  -- e.g. "cached input 50% discount"
  pricing_url              TEXT,                  -- source page URL
  recorded_at              TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pricing_company_id ON api_pricing (company_id);
CREATE INDEX IF NOT EXISTS idx_pricing_recorded_at ON api_pricing (recorded_at DESC);
-- For "latest pricing per model" queries
CREATE INDEX IF NOT EXISTS idx_pricing_model ON api_pricing (company_id, model_name, recorded_at DESC);

-- ============================================================
-- TABLE: rss_validation_log
-- Written by the RSS validation script (Phase 1)
-- Tracks which feeds work, which are blocked, which need Firecrawl
-- ============================================================

CREATE TABLE IF NOT EXISTS rss_validation_log (
  id            SERIAL PRIMARY KEY,
  company_id    INTEGER NOT NULL REFERENCES companies(id),
  feed_url      TEXT NOT NULL,
  status        TEXT CHECK (status IN ('ok', 'blocked', 'empty', 'error', 'firecrawl')),
  http_status   INTEGER,
  article_count INTEGER DEFAULT 0,
  last_tested   TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  notes         TEXT
);

-- ============================================================
-- HELPER VIEWS
-- ============================================================

-- Latest article per company (used by company directory page)
CREATE OR REPLACE VIEW company_latest_article AS
SELECT DISTINCT ON (company_id)
  a.company_id,
  c."Company" AS company_name,
  a.title,
  a.url,
  a.published_at,
  a.source_type
FROM articles a
JOIN companies c ON c.id = a.company_id
ORDER BY company_id, published_at DESC;

-- Latest valuation per company (used by valuation tracker page)
CREATE OR REPLACE VIEW company_latest_valuation AS
SELECT DISTINCT ON (company_id)
  v.company_id,
  c."Company" AS company_name,
  c."Tier" AS tier,
  c."Country" AS country,
  v.valuation_usd,
  v.valuation_label,
  v.recorded_at
FROM valuation_history v
JOIN companies c ON c.id = v.company_id
ORDER BY company_id, recorded_at DESC;

-- Latest pricing per model (used by price war monitor page)
CREATE OR REPLACE VIEW model_latest_pricing AS
SELECT DISTINCT ON (company_id, model_name)
  p.company_id,
  c."Company" AS company_name,
  p.model_name,
  p.input_price_per_1m,
  p.output_price_per_1m,
  p.context_window,
  p.notes,
  p.recorded_at
FROM api_pricing p
JOIN companies c ON c.id = p.company_id
ORDER BY company_id, model_name, recorded_at DESC;
