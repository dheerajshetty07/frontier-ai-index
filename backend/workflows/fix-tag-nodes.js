const https = require('https');
const N8N_HOST = process.env.N8N_HOST || 'n8n.example.com';

function n8nRequest(method, path, body) {
  return new Promise((resolve, reject) => {
    const bodyStr = body ? JSON.stringify(body) : null;
    const req = https.request({
      hostname: N8N_HOST, port: 443,
      path: '/api/v1' + path, method,
      headers: {
        'X-N8N-API-KEY': process.env.N8N_API_KEY,
        'Content-Type': 'application/json',
        ...(bodyStr ? { 'Content-Length': Buffer.byteLength(bodyStr) } : {})
      }
    }, (res) => {
      let d = ''; res.on('data', c => d += c);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(d) }); }
        catch { resolve({ status: res.statusCode, body: d }); }
      });
    });
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

const WORKFLOW_ID = 'IUP3B7OGN54jTJfT';

// Tag RSS Articles — always outputs at least 1 item even on 403/empty
const tagRSSCode = `
const ctx = $('Loop Over Feeds').item.json;
const freshnessMs = ($('Feed Config').first().json.freshnessHours || 720) * 3600000;
const now = Date.now();

// Handle error items from continueOnFail (403, timeout, etc.)
const validItems = $input.all().filter(i => !i.json.error && !i.error);

if (validItems.length === 0) {
  return [{ json: { skip: true, reason: 'feed_error_or_empty', companyId: ctx.feedCompanyId, companyName: ctx.feedCompany } }];
}

const tagged = validItems.map(item => ({
  json: {
    title: item.json.title || '',
    link: item.json.link || item.json.url || '',
    pubDate: item.json.pubDate || item.json.isoDate || new Date().toISOString(),
    contentSnippet: (item.json.contentSnippet || item.json.content || '').slice(0, 400),
    companyId: ctx.feedCompanyId,
    companyName: ctx.feedCompany,
    tier: ctx.feedTier,
    sourceType: 'rss'
  }
})).filter(a => {
  if (!a.json.link) return false;
  if (!a.json.pubDate) return true;
  return (now - new Date(a.json.pubDate).getTime()) < freshnessMs;
});

return tagged.length > 0 ? tagged : [{ json: { skip: true, reason: 'all_filtered_by_freshness', companyId: ctx.feedCompanyId } }];
`.trim();

// Build Rows — shared for all 3 branches, handles skip items gracefully
const buildRowsCode = `
const items = $input.all().filter(i => !i.json.skip && i.json.link);
if (items.length === 0) return [{ json: { rows: [], count: 0 } }];
const rows = items.map(a => ({
  company_id: a.json.companyId,
  title: (a.json.title || '').slice(0, 500),
  url: a.json.link,
  summary: null,
  published_at: a.json.pubDate ? new Date(a.json.pubDate).toISOString() : new Date().toISOString(),
  source_type: a.json.sourceType || 'scrape',
  tier_score: a.json.tier || 3,
  relevance_score: 0
}));
return [{ json: { rows, count: rows.length } }];
`.trim();

// Save node body — skip POST if no rows
const saveBody = '={{ $json.count > 0 ? JSON.stringify($json.rows) : "[]" }}';

async function main() {
  const { body: wf } = await n8nRequest('GET', `/workflows/${WORKFLOW_ID}`);

  wf.nodes = wf.nodes.map(n => {
    if (n.name === 'Tag RSS Articles') {
      n.parameters.jsCode = tagRSSCode;
      console.log('Fixed: Tag RSS Articles (always outputs 1 item)');
    }
    // Apply consistent buildRowsCode to all Build nodes
    if (['Build RSS Rows', 'Build GitHub Rows', 'Build Scrape Rows'].includes(n.name)) {
      n.parameters.jsCode = buildRowsCode;
      console.log('Fixed:', n.name, '(skip-aware)');
    }
    // Fix Save nodes: skip empty POSTs gracefully
    if (['Save RSS Articles', 'Save GitHub Articles', 'Save Scrape Articles'].includes(n.name)) {
      if (n.parameters.body !== undefined) {
        n.parameters.body = saveBody;
        console.log('Fixed:', n.name, '(skip empty POST)');
      }
    }
    return n;
  });

  const clean = {
    name: wf.name,
    nodes: wf.nodes,
    connections: wf.connections,
    settings: wf.settings,
    staticData: wf.staticData || null,
  };

  const result = await n8nRequest('PUT', `/workflows/${WORKFLOW_ID}`, clean);
  console.log('PUT status:', result.status);
  if (result.status === 200) console.log('SUCCESS. Re-run the workflow.');
  else console.log('ERROR:', JSON.stringify(result.body).slice(0, 400));
}

main().catch(console.error);
