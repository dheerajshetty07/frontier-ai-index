-- One-time: remove stale pipeline rows so /brief reflects only new inserts after freshness fixes.
-- Safe: no other tables reference articles as FK in this schema.
-- Alternative: DELETE FROM articles WHERE created_at < now() - interval '7 days';

TRUNCATE TABLE articles RESTART IDENTITY;
