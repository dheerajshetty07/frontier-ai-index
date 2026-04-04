-- One-time cleanup: remove noisy / index-page rows mistaken for articles.
-- No FK references point TO articles; company rows unchanged.
-- Executed on project DB 2026-03-27.

DELETE FROM articles WHERE id IN (55, 56, 57, 61);
