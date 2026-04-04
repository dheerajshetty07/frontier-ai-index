-- api_pricing: store USD/1M with 2 decimal places (was NUMERIC(10,4))
-- Run in Supabase SQL Editor once.
-- model_latest_pricing references these columns; drop and recreate the view.

DROP VIEW IF EXISTS model_latest_pricing;

ALTER TABLE api_pricing
  ALTER COLUMN input_price_per_1m TYPE NUMERIC(10, 2),
  ALTER COLUMN output_price_per_1m TYPE NUMERIC(10, 2);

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
