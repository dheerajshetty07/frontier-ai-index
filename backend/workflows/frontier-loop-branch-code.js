/**
 * Code node bodies for the per-branch Frontier pipeline (Loop Over Feeds → save each branch).
 * Single source of truth for rebuild-pipeline-simple.js and n8n API patches.
 *
 * Freshness: Feed Config `freshnessHours` applies to RSS, GitHub, and scrape before insert.
 */

// Parse GitHub Atom XML → one item per entry; filter by freshness (same window as RSS).
const parseGitHubAtomCode = `
const raw = $input.first().json?.data || $input.first().json?.body || '';
const ctx = $('Loop Over Feeds').item.json;
const freshnessMs = ($('Feed Config').first().json.freshnessHours || 24) * 3600000;
const now = Date.now();
const entries = [...raw.matchAll(/<entry>([\\s\\S]*?)<\\/entry>/g)];
const results = entries.slice(0, 15).map(m => {
  const block = m[1];
  const title = (block.match(/<title[^>]*>([\\s\\S]*?)<\\/title>/) || [])[1]?.replace(/<[^>]+>/g,'').trim() || '';
  const link = (block.match(/href="([^"]+)"/) || [])[1] || '';
  const updated = (block.match(/<updated>([^<]+)<\\/updated>/) || [])[1] || '';
  const summary = (block.match(/<summary[^>]*>([\\s\\S]*?)<\\/summary>/) || [])[1]?.replace(/<[^>]+>/g,'').trim().slice(0,400) || '';
  return { json: { title, link, pubDate: updated, contentSnippet: summary, companyId: ctx.feedCompanyId, companyName: ctx.feedCompany, tier: ctx.feedTier, sourceType: 'github' } };
}).filter(i => i.json.title).filter(r => {
  const p = r.json.pubDate;
  if (!p) return false;
  const t = new Date(p).getTime();
  if (Number.isNaN(t)) return false;
  const age = now - t;
  return age >= 0 && age < freshnessMs;
});
return results.length > 0 ? results : [{ json: { skip: true, companyId: ctx.feedCompanyId } }];
`.trim();

// Firecrawl markdown → article-like rows; pubDate from content, never "now" for everything.
const parseScrapedCode = `
const ctx = $('Loop Over Feeds').item.json;
const freshnessMs = ($('Feed Config').first().json.freshnessHours || 24) * 3600000;
const now = Date.now();
const markdown = $input.first().json?.data?.markdown || $input.first().json?.markdown || '';
if (!markdown || markdown.length < 100) {
  return [{ json: { skip: true, companyId: ctx.feedCompanyId, companyName: ctx.feedCompany } }];
}
function extractDate(block) {
  const iso = block.match(/\\b(20\\d{2}-\\d{2}-\\d{2})\\b/);
  if (iso) { const d = new Date(iso[1] + 'T12:00:00Z'); if (!Number.isNaN(d.getTime())) return d.toISOString(); }
  const long = block.match(/(?:January|February|March|April|May|June|July|August|September|October|November|December)[a-z]*\\s+\\d{1,2},\\s*(20\\d{2})/i);
  if (long) { const d = new Date(long[0]); if (!Number.isNaN(d.getTime())) return d.toISOString(); }
  const short = block.match(/(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\s+\\d{1,2},\\s*(20\\d{2})/i);
  if (short) { const d = new Date(short[0]); if (!Number.isNaN(d.getTime())) return d.toISOString(); }
  return null;
}
const blocks = markdown.split(/\\n(?=##? )/).slice(1, 12);
const out = [];
for (const block of blocks) {
  const lines = block.split('\\n').filter(Boolean);
  const title = lines[0]?.replace(/^#+\\s*/, '').trim() || '';
  if (!title || title.length < 5) continue;
  const pubDate = extractDate(block);
  if (!pubDate) continue;
  const t = new Date(pubDate).getTime();
  if (Number.isNaN(t) || (now - t) < 0 || (now - t) >= freshnessMs) continue;
  const snippet = lines.slice(1, 4).join(' ').replace(/[#*\\[\\]]/g,'').trim().slice(0, 400);
  const linkMatch = block.match(/\\(https?:\\/\\/[^)]+\\)/);
  const link = linkMatch ? linkMatch[0].slice(1,-1) : ctx.feedUrl;
  out.push({ json: { title, link, pubDate, contentSnippet: snippet, companyId: ctx.feedCompanyId, companyName: ctx.feedCompany, tier: ctx.feedTier, sourceType: 'scrape' } });
}
return out.length > 0 ? out : [{ json: { skip: true, companyId: ctx.feedCompanyId, companyName: ctx.feedCompany } }];
`.trim();

const tagRSSCode = `
const ctx = $('Loop Over Feeds').item.json;
const freshnessMs = ($('Feed Config').first().json.freshnessHours || 24) * 3600000;
const now = Date.now();
const rows = $input.all().map(item => ({
  json: {
    title: item.json.title || '',
    link: item.json.link || item.json.url || '',
    pubDate: item.json.pubDate || item.json.isoDate || '',
    contentSnippet: (item.json.contentSnippet || item.json.content || '').slice(0, 400),
    companyId: ctx.feedCompanyId,
    companyName: ctx.feedCompany,
    tier: ctx.feedTier,
    sourceType: 'rss'
  }
})).filter(a => {
  if (!a.json.link) return false;
  const p = a.json.pubDate;
  if (!p) return false;
  const t = new Date(p).getTime();
  if (Number.isNaN(t)) return false;
  const age = now - t;
  return age >= 0 && age < freshnessMs;
});
if (rows.length === 0) return [{ json: { skip: true, companyId: ctx.feedCompanyId } }];
return rows;
`.trim();

// Safety net: all branches must pass freshness before insert (requires valid pubDate).
const buildRowsCode = `
const cfg = $('Feed Config').first().json;
const freshnessMs = (cfg.freshnessHours || 24) * 3600000;
const now = Date.now();
const items = $input.all()
  .filter(i => !i.json.skip && i.json.link)
  .filter(i => {
    const p = i.json.pubDate;
    if (!p) return false;
    const t = new Date(p).getTime();
    if (Number.isNaN(t)) return false;
    const age = now - t;
    return age >= 0 && age < freshnessMs;
  });
if (items.length === 0) return [{ json: { rows: [], count: 0 } }];
const rows = items.map(a => ({
  company_id: a.json.companyId,
  title: (a.json.title || '').slice(0, 500),
  url: a.json.link,
  summary: null,
  published_at: new Date(a.json.pubDate).toISOString(),
  source_type: a.json.sourceType || 'scrape',
  tier_score: a.json.tier || 3,
  relevance_score: 0
}));
return [{ json: { rows, count: rows.length } }];
`.trim();

module.exports = {
  parseGitHubAtomCode,
  parseScrapedCode,
  tagRSSCode,
  buildRowsCode,
};
