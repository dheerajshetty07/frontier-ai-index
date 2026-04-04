-- Allow Next.js (anon key) to read articles + companies for the dashboard.
-- Run once in Supabase SQL Editor if the /brief page returns 0 rows but data exists in Table Editor.

ALTER TABLE IF EXISTS articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS companies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read articles" ON articles;
CREATE POLICY "Allow public read articles"
  ON articles FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow public read companies" ON companies;
CREATE POLICY "Allow public read companies"
  ON companies FOR SELECT
  TO anon, authenticated
  USING (true);
