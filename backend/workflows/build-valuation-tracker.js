/**
 * Frontier AI Intelligence Platform — Valuation Tracker + API Pricing Monitor
 * 
 * Creates TWO additional n8n workflows:
 *   1. Valuation Tracker (weekly) — Firecrawl scrape funding news → INSERT valuation_history
 *   2. API Pricing Monitor (daily) — scrape pricing pages → INSERT api_pricing
 * 
 * Run: node build-valuation-tracker.js
 * Requires: N8N_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_KEY env vars
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

const N8N_HOST = process.env.N8N_HOST || 'n8n.example.com';
const N8N_API_KEY = process.env.N8N_API_KEY;

if (!N8N_API_KEY) { console.error('N8N_API_KEY not set'); process.exit(1); }

function sanitizeName(n) {
  return n.replace(/[^\x00-\x7F]/g, '').replace(/\s{2,}/g, ' ').trim();
}

function n8nRequest(method, path, body) {
  return new Promise((resolve, reject) => {
    const bodyStr = body ? JSON.stringify(body) : null;
    const req = https.request({
      hostname: N8N_HOST, port: 443,
      path: `/api/v1${path}`, method,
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

// ── Valuation Tracker Workflow ────────────────────────────────────────────────

const VALUATION_SOURCES = [
  // Company name, Crunchbase/funding news URLs to scrape
  { company: 'OpenAI', id: 1, url: 'https://www.crunchbase.com/organization/openai/funding_rounds/funding_rounds_list' },
  { company: 'Anthropic', id: 2, url: 'https://www.crunchbase.com/organization/anthropic/funding_rounds/funding_rounds_list' },
  { company: 'xAI', id: 4, url: 'https://www.crunchbase.com/organization/x-ai/funding_rounds/funding_rounds_list' },
  { company: 'Mistral AI', id: 7, url: 'https://www.crunchbase.com/organization/mistral-ai/funding_rounds/funding_rounds_list' },
  { company: 'DeepSeek', id: 9, url: 'https://www.crunchbase.com/organization/deepseek/funding_rounds/funding_rounds_list' },
];

// Pricing pages to scrape
const PRICING_SOURCES = [
  { company: 'OpenAI', id: 1, url: 'https://openai.com/api/pricing' },
  { company: 'Anthropic', id: 2, url: 'https://www.anthropic.com/pricing' },
  { company: 'Google DeepMind', id: 3, url: 'https://ai.google.dev/gemini-api/docs/pricing' },
  { company: 'Mistral AI', id: 7, url: 'https://mistral.ai/pricing' },
  { company: 'Cohere', id: 8, url: 'https://cohere.com/pricing' },
  { company: 'DeepSeek', id: 9, url: 'https://platform.deepseek.com/api-docs/pricing/' },
];

function buildValuationWorkflow(supabaseUrl, supabaseServiceKey, firecrawlApiKey) {
  const parseValuationCode = `
const markdown = $input.first().json?.data?.markdown || '';
const ctx = $('Generate Sources').item.json;

// Extract funding round mentions from markdown
const patterns = [
  /\\$(\\d+(?:\\.\\d+)?)[BbMm](?:illion)?\\s+(?:valuation|at\\s+(?:a\\s+)?valuation)/gi,
  /valued\\s+at\\s+\\$(\\d+(?:\\.\\d+)?)[BbMm]/gi,
  /\\$(\\d+(?:\\.\\d+)?)[BbMm](?:illion)?\\s+(?:series|round|raise)/gi,
];

let valUsd = null;
let valLabel = null;
for (const pattern of patterns) {
  const match = markdown.match(pattern);
  if (match) {
    const numMatch = match[0].match(/(\\d+(?:\\.\\d+)?)[BbMm]/);
    if (numMatch) {
      const num = parseFloat(numMatch[1]);
      const multiplier = numMatch[0].toLowerCase().endsWith('b') ? 1e9 : 1e6;
      valUsd = Math.round(num * multiplier);
      valLabel = '$' + numMatch[1] + (numMatch[0].toLowerCase().endsWith('b') ? 'B' : 'M');
      break;
    }
  }
}

if (!valUsd) return [];

return [{ json: {
  company_id: ctx.id,
  valuation_usd: valUsd,
  valuation_label: valLabel,
  source_url: ctx.url,
  source_note: 'Scraped weekly by n8n valuation tracker'
} }];`.trim();

  const nodes = [
    {
      parameters: { rule: { interval: [{ field: 'cronExpression', expression: '0 12 * * 1' }] } }, // Monday noon UTC
      id: 'v1', name: 'Weekly Trigger',
      type: 'n8n-nodes-base.scheduleTrigger', typeVersion: 1.2,
      position: [200, 300],
    },
    {
      parameters: {
        mode: 'manual',
        assignments: {
          assignments: [
            { id: 'a1', name: 'sources', value: JSON.stringify(VALUATION_SOURCES), type: 'string' },
            { id: 'a2', name: 'firecrawlApiKey', value: firecrawlApiKey, type: 'string' },
          ]
        },
        options: {}
      },
      id: 'v2', name: 'Valuation Config',
      type: 'n8n-nodes-base.set', typeVersion: 3.4,
      position: [400, 300],
    },
    {
      parameters: {
        jsCode: `
const config = $input.first().json;
return JSON.parse(config.sources).map(s => ({ json: { ...s, firecrawlApiKey: config.firecrawlApiKey } }));`
      },
      id: 'v3', name: 'Generate Sources',
      type: 'n8n-nodes-base.code', typeVersion: 2,
      position: [600, 300],
    },
    {
      parameters: { batchSize: 1, options: {} },
      id: 'v4', name: 'Loop Sources',
      type: 'n8n-nodes-base.splitInBatches', typeVersion: 3,
      position: [800, 300],
    },
    {
      parameters: {
        method: 'POST',
        url: 'https://api.firecrawl.dev/v1/scrape',
        sendHeaders: true,
        headerParameters: {
          parameters: [
            { name: 'Authorization', value: `Bearer ${firecrawlApiKey}` },
            { name: 'Content-Type', value: 'application/json' },
          ]
        },
        sendBody: true,
        contentType: 'raw',
        rawContentType: 'application/json',
        body: '={{ JSON.stringify({ url: $json.url, formats: ["markdown"], onlyMainContent: true }) }}',
        options: {}
      },
      id: 'v5', name: 'Scrape Funding Page',
      type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2,
      position: [1000, 300],
      continueOnFail: true,
    },
    {
      parameters: { jsCode: parseValuationCode },
      id: 'v6', name: 'Parse Valuation',
      type: 'n8n-nodes-base.code', typeVersion: 2,
      position: [1200, 300],
    },
    {
      parameters: {
        conditions: {
          options: { caseSensitive: false, leftValue: '', typeValidation: 'loose', version: 2 },
          conditions: [{ id: 'c1', leftValue: '={{ $json.valuation_usd }}', rightValue: 0, operator: { type: 'number', operation: 'gt' } }],
          combinator: 'and'
        },
        options: {}
      },
      id: 'v7', name: 'Has Valuation',
      type: 'n8n-nodes-base.if', typeVersion: 2.2,
      position: [1400, 300],
    },
    {
      parameters: {
        method: 'POST',
        url: `${supabaseUrl}/rest/v1/valuation_history`,
        sendHeaders: true,
        headerParameters: {
          parameters: [
            { name: 'apikey', value: supabaseServiceKey },
            { name: 'Authorization', value: `Bearer ${supabaseServiceKey}` },
            { name: 'Content-Type', value: 'application/json' },
          ]
        },
        sendBody: true,
        contentType: 'raw',
        rawContentType: 'application/json',
        body: '={{ JSON.stringify([$json]) }}',
        options: {}
      },
      id: 'v8', name: 'Save Valuation',
      type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2,
      position: [1600, 200],
      continueOnFail: true,
    },
    {
      parameters: { jsCode: `return [{ json: { status: 'Loop back', item: $json } }]` },
      id: 'v9', name: 'Continue Loop',
      type: 'n8n-nodes-base.code', typeVersion: 2,
      position: [1800, 200],
    },
  ].map(n => ({ ...n, name: sanitizeName(n.name) }));

  const connections = {
    'Weekly Trigger':    { main: [[{ node: 'Valuation Config', type: 'main', index: 0 }]] },
    'Valuation Config':  { main: [[{ node: 'Generate Sources', type: 'main', index: 0 }]] },
    'Generate Sources':  { main: [[{ node: 'Loop Sources', type: 'main', index: 0 }]] },
    'Loop Sources':      { main: [[], [{ node: 'Scrape Funding Page', type: 'main', index: 0 }]] },
    'Scrape Funding Page': { main: [[{ node: 'Parse Valuation', type: 'main', index: 0 }]] },
    'Parse Valuation':   { main: [[{ node: 'Has Valuation', type: 'main', index: 0 }]] },
    'Has Valuation':     { main: [
      [{ node: 'Save Valuation', type: 'main', index: 0 }],
      [{ node: 'Continue Loop', type: 'main', index: 0 }],
    ]},
    'Save Valuation':    { main: [[{ node: 'Continue Loop', type: 'main', index: 0 }]] },
    'Continue Loop':     { main: [[{ node: 'Loop Sources', type: 'main', index: 0 }]] },
  };

  return {
    name: 'Frontier AI Valuation Tracker v1',
    nodes, connections,
    settings: { executionOrder: 'v1', saveManualExecutions: true, saveDataSuccessExecution: 'all', saveDataErrorExecution: 'all' },
    staticData: null,
  };
}

function buildPricingWorkflow(supabaseUrl, supabaseServiceKey, firecrawlApiKey, nimApiKey) {
  const parsePricingCode = `
const markdown = $input.first().json?.data?.markdown || '';
const ctx = $('Generate Pricing Sources').item.json;

// v2: stricter than loose "$...$" matching (which picked up image dimensions, % stats, etc.)
function isNoiseLine(line) {
  if (!line || line.length > 420) return true;
  const s = line.trim();
  if (/_next\\/image|\\.webp\\?|w=\\d{4,}|og:|twitter:|favicon|width=null|height=null/i.test(s)) return true;
  if (/^!\\[|^\\[.*\\]\\(https?:\\/\\//i.test(s)) return true;
  return false;
}

function looksLikeModelName(name) {
  if (!name || typeof name !== 'string') return false;
  const t = name.replace(/\\*+/g, '').replace(/\\s+/g, ' ').trim();
  if (t.length < 3 || t.length > 96) return false;
  if (/^(model|pricing|input|output|per|token|features|description|free|paid)$/i.test(t)) return false;
  if (/^\\d+[\\d.]*$/.test(t)) return false;
  if (!/[a-zA-Z]/.test(t)) return false;
  return true;
}

function validTokenPrice(n) {
  return Number.isFinite(n) && n >= 0.0001 && n <= 1000;
}

const lines = markdown.split('\\n');
const rows = [];
const seen = new Set();

for (const line of lines) {
  if (isNoiseLine(line)) continue;

  const parts = line.split('|').map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 3) {
    const modelPart = parts[0].replace(/^[*\\s]+|[*\\s]+$/g, '');
    const p1 = parts[1].match(/\\$\\s*([\\d.]+)/);
    const p2 = parts[2].match(/\\$\\s*([\\d.]+)/);
    if (p1 && p2 && looksLikeModelName(modelPart)) {
      const inp = parseFloat(p1[1]);
      const out = parseFloat(p2[1]);
      if (validTokenPrice(inp) && validTokenPrice(out)) {
        const key = modelPart.slice(0, 96) + '|' + inp + '|' + out;
        if (seen.has(key)) continue;
        seen.add(key);
        rows.push({
          company_id: ctx.id,
          model_name: modelPart.slice(0, 96),
          input_price_per_1m: inp,
          output_price_per_1m: out,
          context_window: null,
          pricing_url: ctx.url,
          notes: 'pipe-table v2'
        });
      }
    }
    continue;
  }

  const m = line.match(/\\$\\s*([\\d.]+)[^\\d$]{0,180}\\$\\s*([\\d.]+)/);
  if (!m) continue;
  const inp = parseFloat(m[1]);
  const out = parseFloat(m[2]);
  if (!validTokenPrice(inp) || !validTokenPrice(out)) continue;

  const hint = line.match(
    /(GPT[-\\s]?[\\w.-]+|Claude[-\\s]?[\\w.\\s]+|Gemini[\\s\\w.-]+|Grok[\\s\\w.-]+|Mistral[\\s\\w.-]+|DeepSeek[\\w.-]+|Command[\\s\\w.-]+|Cohere[\\s\\w.-]+|o\\d[\\w.-]*|Ministral[\\w.-]+|Nova[\\s\\w.-]+|text-embedding[\\w.-]+)/i
  );
  if (!hint || !looksLikeModelName(hint[0])) continue;

  const name = hint[0].trim().slice(0, 96);
  const key = name + '|' + inp + '|' + out;
  if (seen.has(key)) continue;
  seen.add(key);
  rows.push({
    company_id: ctx.id,
    model_name: name,
    input_price_per_1m: inp,
    output_price_per_1m: out,
    context_window: null,
    pricing_url: ctx.url,
    notes: 'line-regex v2'
  });
}

return rows.slice(0, 15).map((r) => ({ json: r }));`.trim();

  const nodes = [
    {
      parameters: { rule: { interval: [{ field: 'cronExpression', expression: '0 15 * * *' }] } }, // 3pm UTC daily
      id: 'p1', name: 'Daily Pricing Trigger',
      type: 'n8n-nodes-base.scheduleTrigger', typeVersion: 1.2,
      position: [200, 300],
    },
    {
      parameters: {
        mode: 'manual',
        assignments: { assignments: [
          { id: 'a1', name: 'sources', value: JSON.stringify(PRICING_SOURCES), type: 'string' },
          { id: 'a2', name: 'firecrawlApiKey', value: firecrawlApiKey, type: 'string' },
        ]},
        options: {}
      },
      id: 'p2', name: 'Pricing Config',
      type: 'n8n-nodes-base.set', typeVersion: 3.4,
      position: [400, 300],
    },
    {
      parameters: { jsCode: `const c=$input.first().json; return JSON.parse(c.sources).map(s=>({json:{...s,firecrawlApiKey:c.firecrawlApiKey}}));` },
      id: 'p3', name: 'Generate Pricing Sources',
      type: 'n8n-nodes-base.code', typeVersion: 2,
      position: [600, 300],
    },
    {
      parameters: { batchSize: 1, options: {} },
      id: 'p4', name: 'Loop Pricing',
      type: 'n8n-nodes-base.splitInBatches', typeVersion: 3,
      position: [800, 300],
    },
    {
      parameters: {
        method: 'POST',
        url: 'https://api.firecrawl.dev/v1/scrape',
        sendHeaders: true,
        headerParameters: { parameters: [
          { name: 'Authorization', value: `Bearer ${firecrawlApiKey}` },
          { name: 'Content-Type', value: 'application/json' },
        ]},
        sendBody: true, contentType: 'raw', rawContentType: 'application/json',
        body: '={{ JSON.stringify({ url: $json.url, formats: ["markdown"], onlyMainContent: true }) }}',
        options: {}
      },
      id: 'p5', name: 'Scrape Pricing Page',
      type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2,
      position: [1000, 300], continueOnFail: true,
    },
    {
      parameters: { jsCode: parsePricingCode },
      id: 'p6', name: 'Parse Pricing',
      type: 'n8n-nodes-base.code', typeVersion: 2,
      position: [1200, 300],
    },
    {
      parameters: {
        method: 'POST',
        url: `${supabaseUrl}/rest/v1/api_pricing`,
        sendHeaders: true,
        headerParameters: { parameters: [
          { name: 'apikey', value: supabaseServiceKey },
          { name: 'Authorization', value: `Bearer ${supabaseServiceKey}` },
          { name: 'Content-Type', value: 'application/json' },
          { name: 'Prefer', value: 'return=representation' },
        ]},
        sendBody: true, contentType: 'raw', rawContentType: 'application/json',
        body: '={{ JSON.stringify([$json]) }}',
        options: {}
      },
      id: 'p7', name: 'Save Pricing',
      type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2,
      position: [1400, 300], continueOnFail: true,
    },
    {
      parameters: { jsCode: `return [{ json: { loopBack: true } }]` },
      id: 'p8', name: 'Continue Pricing Loop',
      type: 'n8n-nodes-base.code', typeVersion: 2,
      position: [1600, 300],
    },
  ].map(n => ({ ...n, name: sanitizeName(n.name) }));

  const connections = {
    'Daily Pricing Trigger':   { main: [[{ node: 'Pricing Config', type: 'main', index: 0 }]] },
    'Pricing Config':          { main: [[{ node: 'Generate Pricing Sources', type: 'main', index: 0 }]] },
    'Generate Pricing Sources':{ main: [[{ node: 'Loop Pricing', type: 'main', index: 0 }]] },
    'Loop Pricing':            { main: [[], [{ node: 'Scrape Pricing Page', type: 'main', index: 0 }]] },
    'Scrape Pricing Page':     { main: [[{ node: 'Parse Pricing', type: 'main', index: 0 }]] },
    'Parse Pricing':           { main: [[{ node: 'Save Pricing', type: 'main', index: 0 }]] },
    'Save Pricing':            { main: [[{ node: 'Continue Pricing Loop', type: 'main', index: 0 }]] },
    'Continue Pricing Loop':   { main: [[{ node: 'Loop Pricing', type: 'main', index: 0 }]] },
  };

  return {
    name: 'Frontier AI API Pricing Monitor v1',
    nodes, connections,
    settings: { executionOrder: 'v1', saveManualExecutions: true, saveDataSuccessExecution: 'all', saveDataErrorExecution: 'all' },
    staticData: null,
  };
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  const supabaseUrl = process.env.SUPABASE_URL || 'https://YOUR_PROJECT_REF.supabase.co';
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY || 'YOUR_SERVICE_KEY';
  const nimApiKey = process.env.NVIDIA_API_KEY;
  const firecrawlApiKey = process.env.FIRECRAWL_API_KEY || 'FIRECRAWL_KEY_PLACEHOLDER';

  console.log('Creating Valuation Tracker workflow...');
  const valResult = await n8nRequest('POST', '/workflows', buildValuationWorkflow(supabaseUrl, supabaseServiceKey, firecrawlApiKey));
  if (valResult.status !== 200) throw new Error(`Valuation workflow failed: ${valResult.status} ${JSON.stringify(valResult.body)}`);
  console.log(`  Valuation Tracker created: ${valResult.body.id}`);
  console.log(`  URL: https://${N8N_HOST}/workflow/${valResult.body.id}`);

  console.log('\nCreating API Pricing Monitor workflow...');
  const priceResult = await n8nRequest('POST', '/workflows', buildPricingWorkflow(supabaseUrl, supabaseServiceKey, firecrawlApiKey, nimApiKey));
  if (priceResult.status !== 200) throw new Error(`Pricing workflow failed: ${priceResult.status} ${JSON.stringify(priceResult.body)}`);
  console.log(`  API Pricing Monitor created: ${priceResult.body.id}`);
  console.log(`  URL: https://${N8N_HOST}/workflow/${priceResult.body.id}`);

  fs.writeFileSync(
    path.join(__dirname, 'valuation-tracker.json'),
    JSON.stringify({
      valuationWorkflowId: valResult.body.id,
      pricingWorkflowId: priceResult.body.id,
      createdAt: new Date().toISOString()
    }, null, 2)
  );
  console.log('\nWorkflow IDs saved to valuation-tracker.json');
}

main().catch((err) => { console.error('FATAL:', err.message); process.exit(1); });
