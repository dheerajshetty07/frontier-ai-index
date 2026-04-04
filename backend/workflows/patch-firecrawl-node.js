/**
 * Patch only the "Firecrawl Scrape" HTTP node on an existing n8n workflow.
 * Fixes Firecrawl v1 error: formats must be a JSON array (use raw body + JSON.stringify).
 *
 * Usage (from backend/workflows):
 *   $env:N8N_API_KEY = "<n8n Settings → API>"
 *   node patch-firecrawl-node.js
 *
 * Optional: $env:N8N_WORKFLOW_ID = "<id>" (default: Frontier pipeline ID in rss-pipeline.json)
 */
const https = require('https');

const DEFAULT_WORKFLOW_ID = 'IUP3B7OGN54jTJfT';
const N8N_HOST = process.env.N8N_HOST || 'n8n.example.com';

function n8nRequest(method, path, body) {
  return new Promise((resolve, reject) => {
    const bodyStr = body ? JSON.stringify(body) : null;
    const apiKey = process.env.N8N_API_KEY;
    if (!apiKey) {
      reject(new Error('N8N_API_KEY is not set'));
      return;
    }
    const req = https.request(
      {
        hostname: N8N_HOST,
        port: 443,
        path: '/api/v1' + path,
        method,
        headers: {
          'X-N8N-API-KEY': apiKey,
          'Content-Type': 'application/json',
          ...(bodyStr ? { 'Content-Length': Buffer.byteLength(bodyStr) } : {}),
        },
      },
      (res) => {
        let d = '';
        res.on('data', (c) => (d += c));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(d) });
          } catch {
            resolve({ status: res.statusCode, body: d });
          }
        });
      }
    );
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

function patchFirecrawlParameters(existing) {
  const p = existing && typeof existing === 'object' ? { ...existing } : {};
  // Remove key-value body mode that stringifies `formats` incorrectly
  delete p.bodyParameters;
  delete p.specifyBody;

  p.method = 'POST';
  p.url = 'https://api.firecrawl.dev/v1/scrape';
  p.sendBody = true;
  p.contentType = 'raw';
  p.rawContentType = 'application/json';
  p.body =
    '={{ JSON.stringify({ url: $json.feedUrl, formats: ["markdown"], onlyMainContent: true, waitFor: 2000 }) }}';

  p.sendHeaders = true;
  if (!p.headerParameters) p.headerParameters = { parameters: [] };
  const headers = p.headerParameters.parameters || [];
  const hasContentType = headers.some((h) => h.name && h.name.toLowerCase() === 'content-type');
  const hasAuthz = headers.some((h) => h.name && h.name.toLowerCase() === 'authorization');
  if (!hasContentType) {
    headers.push({ name: 'Content-Type', value: 'application/json' });
  }
  if (!hasAuthz && process.env.FIRECRAWL_API_KEY) {
    headers.push({
      name: 'Authorization',
      value: `Bearer ${process.env.FIRECRAWL_API_KEY}`,
    });
  }
  p.headerParameters.parameters = headers;

  if (!p.options) p.options = {};
  if (!p.options.response) p.options.response = {};
  if (!p.options.response.response) p.options.response.response = {};
  p.options.response.response.neverError = true;

  return p;
}

async function main() {
  const id = process.env.N8N_WORKFLOW_ID || DEFAULT_WORKFLOW_ID;
  console.log('GET workflow', id);
  const { status: getStatus, body: wf } = await n8nRequest('GET', `/workflows/${id}`);
  if (getStatus !== 200) {
    console.error('GET failed:', getStatus, typeof wf === 'string' ? wf.slice(0, 300) : wf);
    process.exit(1);
  }

  let found = false;
  wf.nodes = wf.nodes.map((n) => {
    if (n.name !== 'Firecrawl Scrape') return n;
    found = true;
    const before = JSON.stringify(n.parameters).slice(0, 120);
    n.parameters = patchFirecrawlParameters(n.parameters);
    console.log('Patched Firecrawl Scrape');
    console.log('  before (prefix):', before + '...');
    return n;
  });

  if (!found) {
    console.error('No node named "Firecrawl Scrape" in this workflow.');
    process.exit(1);
  }

  const clean = {
    name: wf.name,
    nodes: wf.nodes,
    connections: wf.connections,
    settings: wf.settings,
    staticData: wf.staticData ?? null,
  };

  const { status: putStatus, body: putBody } = await n8nRequest('PUT', `/workflows/${id}`, clean);
  console.log('PUT status:', putStatus);
  if (putStatus === 200) {
    console.log('SUCCESS. Open:', `https://${N8N_HOST}/workflow/${id}`);
    console.log('Run the workflow manually to verify Firecrawl returns success.');
  } else {
    console.error('PUT failed:', typeof putBody === 'string' ? putBody.slice(0, 500) : JSON.stringify(putBody).slice(0, 500));
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
