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

  // Correct Switch v3.2 parameter structure with options inside conditions
  const conditionOptions = {
    caseSensitive: false,
    leftValue: '',
    typeValidation: 'loose',
    version: 2
  };

  const makeRule = (value, outputKey) => ({
    conditions: {
      options: conditionOptions,
      conditions: [{
        id: outputKey,
        leftValue: '={{ $json.feedType }}',
        rightValue: value,
        operator: { type: 'string', operation: 'equals', name: 'filter.operator.equals' }
      }],
      combinator: 'and'
    },
    renameOutput: true,
    outputKey
  });

  wf.nodes = wf.nodes.map(n => {
    if (n.name === 'Route by Type') {
      n.typeVersion = 3.2;
      n.parameters = {
        mode: 'rules',
        rules: {
          values: [
            makeRule('rss',    'rss'),
            makeRule('github', 'github'),
            makeRule('scrape', 'scrape'),
          ]
        },
        options: {}
      };
      console.log('Fixed: Route by Type (Switch node with correct options structure)');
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
  if (result.status === 200) console.log('SUCCESS: Switch node fixed. Re-run the workflow.');
  else console.log('ERROR:', JSON.stringify(result.body).slice(0, 400));
}

main().catch(console.error);
