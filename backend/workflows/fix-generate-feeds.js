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

async function main() {
  const { body: wf } = await n8nRequest('GET', '/workflows/tyo0Vz4ucbdfVdSr');

  // Fixed code: JSON.parse() the feeds string before mapping
  const fixedCode = `const config = $input.first().json;
const feeds = typeof config.feeds === 'string' ? JSON.parse(config.feeds) : config.feeds;
return feeds.map(feed => ({
  json: {
    feedUrl: feed.url,
    feedCompany: feed.company,
    feedCompanyId: feed.companyId,
    feedTier: feed.tier,
    feedType: feed.type
  }
}));`;

  // Also fix Tag Articles and Parse Scraped Content which reference 'Loop Over Feeds'
  // and Aggregate node which references Feed Config
  const fixedTagCode = `const items = $input.all();
const ctx = $('Loop Over Feeds').item.json;
return items.map(item => ({
  json: {
    title: item.json.title || item.json.name || '',
    link: item.json.link || item.json.url || item.json.html_url || '',
    pubDate: item.json.pubDate || item.json.isoDate || item.json.published_at || '',
    description: (item.json.contentSnippet || item.json.content || item.json.body || item.json.description || '').slice(0, 500),
    companyId: ctx.feedCompanyId,
    companyName: ctx.feedCompany,
    tier: ctx.feedTier,
    sourceType: ctx.feedType
  }
}));`;

  wf.nodes = wf.nodes.map(n => {
    if (n.name === 'Generate Feed Items') {
      n.parameters.jsCode = fixedCode;
      console.log('Fixed: Generate Feed Items (JSON.parse feeds)');
    }
    if (n.name === 'Tag Articles') {
      n.parameters.jsCode = fixedTagCode;
      console.log('Fixed: Tag Articles (ensure correct field mapping)');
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

  const result = await n8nRequest('PUT', '/workflows/tyo0Vz4ucbdfVdSr', clean);
  console.log('PUT status:', result.status);
  if (result.status === 200) console.log('SUCCESS: Nodes fixed. Re-run the workflow.');
  else console.log('ERROR:', JSON.stringify(result.body).slice(0, 300));
}

main().catch(console.error);
