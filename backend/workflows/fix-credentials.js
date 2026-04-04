const https = require('https');

function n8nRequest(method, path, body) {
  return new Promise((resolve, reject) => {
    const bodyStr = body ? JSON.stringify(body) : null;
    const req = https.request({
      hostname: process.env.N8N_HOST || 'n8n.example.com', port: 443,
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
  const SUPABASE_URL = process.env.SUPABASE_URL || 'https://YOUR_PROJECT_REF.supabase.co';
  const FIRECRAWL_KEY = process.env.FIRECRAWL_API_KEY;
  if (!FIRECRAWL_KEY) {
    console.error('Missing FIRECRAWL_API_KEY. See backend/.env.example.');
    process.exit(1);
  }

  const { body: wf } = await n8nRequest('GET', '/workflows/tyo0Vz4ucbdfVdSr');
  const keyExpr = "={{ $('Feed Config').first().json.supabaseServiceKey }}";
  const bearerExpr = "={{ 'Bearer ' + $('Feed Config').first().json.supabaseServiceKey }}";

  wf.nodes = wf.nodes.map(n => {
    if (n.name === 'Firecrawl Scrape' && n.parameters.headerParameters) {
      n.parameters.headerParameters.parameters = n.parameters.headerParameters.parameters.map(h =>
        h.name === 'Authorization' ? { ...h, value: 'Bearer ' + FIRECRAWL_KEY } : h
      );
      console.log('Fixed: Firecrawl Scrape');
    }
    if (n.name === 'Save to Supabase') {
      n.parameters.url = SUPABASE_URL + '/rest/v1/articles';
      n.parameters.headerParameters.parameters = n.parameters.headerParameters.parameters.map(h => {
        if (h.name === 'apikey')        return { ...h, value: keyExpr };
        if (h.name === 'Authorization') return { ...h, value: bearerExpr };
        return h;
      });
      console.log('Fixed: Save to Supabase');
    }
    return n;
  });

  // Strip ALL readOnly / extra fields n8n rejects
  const clean = {
    name: wf.name,
    nodes: wf.nodes,
    connections: wf.connections,
    settings: wf.settings,
    staticData: wf.staticData || null,
  };

  const result = await n8nRequest('PUT', '/workflows/tyo0Vz4ucbdfVdSr', clean);
  console.log('PUT status:', result.status);
  if (result.status === 200) {
    console.log('SUCCESS: Pipeline credentials updated and ready.');
  } else {
    console.log('ERROR:', JSON.stringify(result.body).slice(0, 400));
  }
}

main().catch(console.error);
