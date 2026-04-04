const https = require('https');

const WORKFLOW_ID = 'IUP3B7OGN54jTJfT';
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
  const FIRECRAWL_KEY = process.env.FIRECRAWL_API_KEY;
  const SUPABASE_URL = process.env.SUPABASE_URL || 'https://YOUR_PROJECT_REF.supabase.co';
  if (!FIRECRAWL_KEY) {
    console.error('Missing FIRECRAWL_API_KEY. See backend/.env.example.');
    process.exit(1);
  }

  const { body: wf } = await n8nRequest('GET', `/workflows/${WORKFLOW_ID}`);

  wf.nodes = wf.nodes.map(n => {

    // Fix 1: Set freshnessHours to 720 in Feed Config
    if (n.name === 'Feed Config' && n.parameters.assignments) {
      n.parameters.assignments.assignments = n.parameters.assignments.assignments.map(a => {
        if (a.name === 'freshnessHours') {
          console.log('Fixed: freshnessHours 24 → 720');
          return { ...a, value: 720 };
        }
        return a;
      });
    }

    // Fix 2: Firecrawl v1 expects `formats` as a JSON *array*. n8n "Body Parameters"
    // key-value mode stringifies array fields → API error: expected array, received string.
    // Use raw JSON body + JSON.stringify so formats is a real array (same as build-rss-pipeline.js).
    if (n.name === 'Firecrawl Scrape') {
      n.parameters = {
        method: 'POST',
        url: 'https://api.firecrawl.dev/v1/scrape',
        sendHeaders: true,
        headerParameters: {
          parameters: [
            { name: 'Authorization', value: `Bearer ${FIRECRAWL_KEY}` },
            { name: 'Content-Type', value: 'application/json' },
          ]
        },
        sendBody: true,
        contentType: 'raw',
        rawContentType: 'application/json',
        body: '={{ JSON.stringify({ url: $json.feedUrl, formats: ["markdown"], onlyMainContent: true, waitFor: 2000 }) }}',
        options: {
          response: {
            response: {
              neverError: true,
            },
          },
        },
      };
      console.log('Fixed: Firecrawl Scrape (raw JSON body; formats as array)');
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
  if (result.status === 200) console.log('SUCCESS. Re-run — should now get RSS articles (720h) and Firecrawl scrapes.');
  else console.log('ERROR:', JSON.stringify(result.body).slice(0, 400));
}

main().catch(console.error);
