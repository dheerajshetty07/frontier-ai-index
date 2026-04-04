-- Applied via Supabase MCP — anon read for dashboard pricing + valuations tabs.
ALTER TABLE IF EXISTS api_pricing ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS valuation_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read api_pricing" ON api_pricing;
CREATE POLICY "Allow public read api_pricing"
  ON api_pricing FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow public read valuation_history" ON valuation_history;
CREATE POLICY "Allow public read valuation_history"
  ON valuation_history FOR SELECT
  TO anon, authenticated
  USING (true);
