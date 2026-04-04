/**
 * Frontier AI Intelligence Platform — Phase 4: Telegram Digest Adapter
 * 
 * Patches the existing frontier pipeline workflow to ADD Telegram delivery.
 * This does NOT replace the Supabase save step — it runs AFTER it.
 * 
 * Run: node add-telegram-to-pipeline.js
 * Requires: N8N_API_KEY, frontier pipeline workflow ID (from rss-pipeline.json)
 * 
 * What it adds:
 *   Save to Supabase → Build Telegram Payload (Code) → Send to Telegram (HTTP)
 *   
 * Telegram message format:
 *   FRONTIER AI INTELLIGENCE
 *   Intel straight from the labs.
 *   ─────────────────────────
 *   [Top 5 articles with summaries, company, source link]
 *   ─────────────────────────
 *   Today's Signal: [LLM closing insight]
 *   Built by [your name] · n8n + Supabase + NVIDIA NIM
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

const N8N_HOST = process.env.N8N_HOST || 'n8n.example.com';
const N8N_API_KEY = process.env.N8N_API_KEY;

if (!N8N_API_KEY) { console.error('N8N_API_KEY not set'); process.exit(1); }

function sanitizeName(n) {
  return n.replace(/[^\x00-\x7F]/g,'').replace(/\s{2,}/g,' ').trim();
}

function n8nRequest(method, urlPath, body) {
  return new Promise((resolve, reject) => {
    const bodyStr = body ? JSON.stringify(body) : null;
    const req = https.request({
      hostname: N8N_HOST, port: 443,
      path: `/api/v1${urlPath}`, method,
      headers: {
        'X-N8N-API-KEY': N8N_API_KEY,
        'Content-Type': 'application/json',
        ...(bodyStr ? { 'Content-Length': Buffer.byteLength(bodyStr) } : {}),
      },
    }, (res) => {
      let data = '';
      res.on('data', (c) => data += c);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, body: data }); }
      });
    });
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

// Build Telegram Payload Code node
const buildTelegramCode = `
const data = $input.first().json;
// Pull top 5 articles from the Supabase rows built earlier
const articles = $('Build Supabase Rows').first().json.rows?.slice(0, 5) || [];

// Get company names from the articles feed — need to look up from companies
// For now use company_id as reference
const stories = articles.map((a, i) => {
  const summary = a.summary || a.title || 'No summary available';
  return \`\${i + 1}. \${a.title?.slice(0, 120) || 'Update'}\\n\${summary.slice(0, 200)}\\nSource: \${a.url?.slice(0, 80) || ''}\`;
}).join('\\n\\n');

const today = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

const header = 'FRONTIER AI INTELLIGENCE\\nIntel straight from the labs.\\n' + today + '\\n' + '─'.repeat(32);
const footer = '─'.repeat(32) + '\\nMonitoring 34 frontier AI labs · Built by a Masters student in BA&AI';

const digestText = header + '\\n\\n' + (stories || 'No fresh articles today.') + '\\n\\n' + footer;

const telegramPayload = JSON.stringify({
  chat_id: $vars.telegramChatId || '',
  text: digestText,
  parse_mode: 'HTML',
  disable_web_page_preview: true
});

return [{ json: { telegramPayload, digestText, articleCount: articles.length } }];`.trim();

async function main() {
  // Load pipeline workflow ID
  const pipelineFile = path.join(__dirname, 'rss-pipeline.json');
  if (!fs.existsSync(pipelineFile)) {
    console.error('ERROR: rss-pipeline.json not found. Run build-rss-pipeline.js first.');
    process.exit(1);
  }
  const { workflowId } = JSON.parse(fs.readFileSync(pipelineFile, 'utf8'));
  console.log(`Patching workflow ${workflowId} with Telegram delivery...`);

  // Fetch current workflow
  const { status, body: workflow } = await n8nRequest('GET', `/workflows/${workflowId}`);
  if (status !== 200) throw new Error(`Could not fetch workflow: ${status}`);

  const telegramBotToken = process.env.TELEGRAM_BOT_TOKEN || 'SET_IN_N8N_VARS';
  const telegramChatId = process.env.TELEGRAM_CHAT_ID || 'SET_IN_N8N_VARS';

  // Add two new nodes
  const newNodes = [
    {
      parameters: { jsCode: buildTelegramCode },
      id: 'tg1', name: 'Build Telegram Payload',
      type: 'n8n-nodes-base.code', typeVersion: 2,
      position: [3600, 200],
    },
    {
      parameters: {
        method: 'POST',
        url: `https://api.telegram.org/bot${telegramBotToken}/sendMessage`,
        sendBody: true, contentType: 'raw', rawContentType: 'application/json',
        body: '={{ $json.telegramPayload }}',
        options: {}
      },
      id: 'tg2', name: 'Send to Telegram',
      type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2,
      position: [3800, 200],
      continueOnFail: true,
    },
  ].map(n => ({ ...n, name: sanitizeName(n.name) }));

  // Add nodes to existing workflow
  const updatedNodes = [...workflow.nodes, ...newNodes];

  // Add connections: Pipeline Complete → Build Telegram Payload → Send to Telegram
  const updatedConnections = { ...workflow.connections };
  // Find the "Save to Supabase" node and add Telegram branch
  updatedConnections['Save to Supabase'] = {
    main: [
      [...(updatedConnections['Save to Supabase']?.main?.[0] || []), { node: 'Build Telegram Payload', type: 'main', index: 0 }]
    ]
  };
  updatedConnections['Build Telegram Payload'] = { main: [[{ node: 'Send to Telegram', type: 'main', index: 0 }]] };

  // PUT the updated workflow (strip readOnly fields)
  const { active, id, createdAt, updatedAt, tags, pinData, meta, isArchived, ...cleanWorkflow } = workflow;
  const patched = { ...cleanWorkflow, nodes: updatedNodes, connections: updatedConnections };

  const result = await n8nRequest('PUT', `/workflows/${workflowId}`, patched);
  if (result.status !== 200) throw new Error(`Patch failed: ${result.status} ${JSON.stringify(result.body)}`);

  console.log(`SUCCESS: Telegram delivery added to workflow ${workflowId}`);
  console.log(`URL: https://${N8N_HOST}/workflow/${workflowId}`);
  console.log('\nNext steps:');
  console.log('  1. Open the workflow in n8n UI and verify the new Telegram nodes are connected');
  console.log('  2. Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID as n8n workflow variables');
  console.log('  3. Run a manual test with freshnessHours: 720');
  console.log('  4. Check Telegram for the "FRONTIER AI INTELLIGENCE" digest');
}

main().catch((err) => { console.error('FATAL:', err.message); process.exit(1); });
