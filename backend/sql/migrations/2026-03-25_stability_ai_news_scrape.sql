-- Stability AI: blog RSS at /blog?format=rss returns 404. Use official news index + scrape (Firecrawl).
UPDATE companies
SET rss_feed_url = 'https://stability.ai/news-updates',
    source_type  = 'scrape'
WHERE "Company" = 'Stability AI';
