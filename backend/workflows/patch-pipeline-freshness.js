/**
 * Push frontier-loop-branch-code.js into the live n8n workflow (per-branch save pattern).
 *
 *   $env:N8N_API_KEY = "<key>"
 *   node patch-pipeline-freshness.js
 *
 * Optional: $env:N8N_WORKFLOW_ID (default IUP3B7OGN54jTJfT)
 */
const https = require('https');
const {
  parseGitHubAtomCode,
  parseScrapedCode,
  tagRSSCode,
  buildRowsCode,
} = require('./frontier-loop-branch-code.js');

const DEFAULT_ID = 'IUP3B7OGN54jTJfT';
const N8N_HOST = process.env.N8N_HOST || 'n8n.example.com';

const MAP = {
  'Tag RSS Articles': tagRSSCode,
  'Parse GitHub Atom': parseGitHubAtomCode,
  'Parse Scraped Content': parseScrapedCode,
  'Build RSS Rows': buildRowsCode,
  'Build GitHub Rows': buildRowsCode,
  'Build Scrape Rows': buildRowsCode,
};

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

async function main() {
  const id = process.env.N8N_WORKFLOW_ID || DEFAULT_ID;
  const { status: getStatus, body: wf } = await n8nRequest('GET', `/workflows/${id}`);
  if (getStatus !== 200) {
    console.error('GET failed:', getStatus, wf);
    process.exit(1);
  }

  let patched = 0;
  wf.nodes = wf.nodes.map((n) => {
    const code = MAP[n.name];
    if (!code) return n;
    n.parameters = n.parameters || {};
    n.parameters.jsCode = code;
    n.typeVersion = n.typeVersion || 2;
    console.log('Patched:', n.name);
    patched++;
    return n;
  });

  if (patched === 0) {
    console.error('No matching Code nodes found. Expected names:', Object.keys(MAP).join(', '));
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
  console.log('PUT status:', putStatus, 'nodes updated:', patched);
  if (putStatus !== 200) {
    console.error(putBody);
    process.exit(1);
  }
  console.log('OK:', `https://${N8N_HOST}/workflow/${id}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
