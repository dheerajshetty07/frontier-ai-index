/**
 * Simplified Frontier AI Pipeline — rebuild
 * 
 * New architecture: process + save each feed inside the loop, one at a time.
 * No staticData accumulation. No Merge node. Bulletproof.
 * 
 * Flow:
 *   Schedule → Feed Config → Generate Items → Loop (per-item output 1)
 *     → Route by Type
 *       [rss]    → Read RSS Feed → Ensure Items → Tag + Save
 *       [github] → Fetch Atom → Parse Atom → Ensure Items → Tag + Save
 *       [scrape] → Firecrawl → Parse Content → Ensure Items → Tag + Save
 *     → loopback (Loop input 0)
 *   Loop done (output 0) → NIM Summarize Unsummarized → Pipeline Complete
 */

const https = require('https');
const fs = require('fs');
const path = require('path');
const {
  parseGitHubAtomCode,
  parseScrapedCode,
  tagRSSCode,
  buildRowsCode,
} = require('./frontier-loop-branch-code.js');

const N8N_HOST = process.env.N8N_HOST || 'n8n.example.com';
const WORKFLOW_ID = 'tyo0Vz4ucbdfVdSr';

function n8nRequest(method, urlPath, body) {
  return new Promise((resolve, reject) => {
    const bodyStr = body ? JSON.stringify(body) : null;
    const req = https.request({
      hostname: N8N_HOST, port: 443,
      path: '/api/v1' + urlPath, method,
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

function sanitize(n) { return n.replace(/[^\x00-\x7F]/g, '').replace(/\s{2,}/g, ' ').trim(); }

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://YOUR_PROJECT_REF.supabase.co';
const FIRECRAWL_KEY = process.env.FIRECRAWL_API_KEY || '';

const FEEDS = [
  { company:'OpenAI',               companyId:1,  tier:1, type:'rss',    url:'https://openai.com/news/rss/' },
  { company:'Anthropic',            companyId:2,  tier:1, type:'scrape', url:'https://www.anthropic.com/news' },
  { company:'Google DeepMind',      companyId:3,  tier:1, type:'rss',    url:'https://deepmind.google/blog/rss.xml' },
  { company:'xAI',                  companyId:4,  tier:1, type:'scrape', url:'https://x.ai/news' },
  { company:'Meta AI (FAIR)',        companyId:5,  tier:1, type:'scrape', url:'https://ai.meta.com/blog/' },
  { company:'AI21 Labs',            companyId:6,  tier:2, type:'scrape', url:'https://www.ai21.com/blog' },
  { company:'Mistral AI',           companyId:7,  tier:2, type:'rss',    url:'https://mistral.ai/news/rss.xml' },
  { company:'Cohere',               companyId:8,  tier:2, type:'rss',    url:'https://txt.cohere.ai/rss/' },
  { company:'DeepSeek',             companyId:9,  tier:3, type:'github', url:'https://github.com/deepseek-ai/DeepSeek-V3/releases.atom' },
  { company:'Moonshot AI',          companyId:10, tier:3, type:'scrape', url:'https://www.moonshot.cn/news' },
  { company:'Alibaba Cloud',        companyId:11, tier:3, type:'github', url:'https://github.com/QwenLM/Qwen/releases.atom' },
  { company:'ByteDance',            companyId:12, tier:3, type:'scrape', url:'https://seed.bytedance.com' },
  { company:'Tencent',              companyId:13, tier:3, type:'scrape', url:'https://ai.tencent.com/ailab/en/news' },
  { company:'Baidu',                companyId:14, tier:3, type:'github', url:'https://github.com/PaddlePaddle/Paddle/releases.atom' },
  { company:'01.AI',                companyId:15, tier:3, type:'github', url:'https://github.com/01-ai/Yi/releases.atom' },
  { company:'Zhipu AI',             companyId:16, tier:3, type:'scrape', url:'https://www.zhipuai.cn/news' },
  { company:'Minimax',              companyId:17, tier:3, type:'scrape', url:'https://www.minimaxi.com/news' },
  { company:'Baichuan AI',          companyId:18, tier:3, type:'github', url:'https://github.com/baichuan-inc/Baichuan2/releases.atom' },
  { company:'Sakana AI',            companyId:19, tier:4, type:'scrape', url:'https://sakana.ai/blog/' },
  { company:'Naver',                companyId:20, tier:4, type:'scrape', url:'https://clova.ai/en' },
  { company:'Sarvam AI',            companyId:21, tier:4, type:'scrape', url:'https://www.sarvam.ai/blogs' },
  { company:'Microsoft',            companyId:22, tier:5, type:'rss',    url:'https://blogs.microsoft.com/ai/feed/' },
  { company:'Amazon (AWS)',         companyId:23, tier:5, type:'rss',    url:'https://aws.amazon.com/blogs/machine-learning/feed/' },
  { company:'NVIDIA',               companyId:24, tier:5, type:'rss',    url:'https://developer.nvidia.com/blog/feed/' },
  { company:'Databricks',           companyId:25, tier:5, type:'rss',    url:'https://www.databricks.com/feed' },
  { company:'Perplexity',           companyId:26, tier:5, type:'scrape', url:'https://www.perplexity.ai/hub/blog' },
  { company:'Physical Intelligence',companyId:27, tier:6, type:'scrape', url:'https://www.physicalintelligence.company/blog' },
  { company:'Figure AI',            companyId:28, tier:6, type:'scrape', url:'https://www.figure.ai/news' },
  { company:'Covariant',            companyId:29, tier:6, type:'scrape', url:'https://covariant.ai/insights' },
  { company:'Skild AI',             companyId:30, tier:6, type:'scrape', url:'https://www.skild.ai/blog' },
  { company:'Magic',                companyId:31, tier:6, type:'scrape', url:'https://magic.dev/blog' },
  { company:'Midjourney',           companyId:32, tier:6, type:'scrape', url:'https://www.midjourney.com/updates' },
  { company:'Runway',               companyId:33, tier:6, type:'rss',    url:'https://runwayml.com/blog/rss' },
  { company:'Stability AI',         companyId:34, tier:6, type:'scrape', url:'https://stability.ai/news-updates' },
];

// Code: NIM summarize articles saved today (runs after loop completes)
const nimSummarizeCode = `
const supabaseUrl = $('Feed Config').first().json.supabaseUrl;
const supabaseKey = $('Feed Config').first().json.supabaseServiceKey;
// Fetch today's unsummarized articles
const since = new Date(Date.now() - 24*3600000).toISOString();
// Return config for HTTP node to fetch + summarize
return [{ json: { supabaseUrl, supabaseKey, since, status: 'Pipeline complete - NIM summarization runs as separate step' } }];
`.trim();

const nodes = [
  {
    parameters: { rule: { interval: [{ field: 'cronExpression', expression: '0 14 * * *' }] } },
    id: 'n1', name: 'Schedule Trigger',
    type: 'n8n-nodes-base.scheduleTrigger', typeVersion: 1.2,
    position: [200, 300],
  },
  {
    parameters: {
      mode: 'manual',
      assignments: { assignments: [
        { id: 'a1', name: 'feeds', value: JSON.stringify(FEEDS), type: 'string' },
        { id: 'a2', name: 'freshnessHours', value: 24, type: 'number' },
        { id: 'a3', name: 'runId', value: '={{ $execution.id }}', type: 'string' },
        { id: 'a4', name: 'supabaseUrl', value: SUPABASE_URL, type: 'string' },
        { id: 'a5', name: 'supabaseServiceKey', value: 'YOUR_SERVICE_KEY', type: 'string' },
        { id: 'a6', name: 'firecrawlApiKey', value: FIRECRAWL_KEY, type: 'string' },
      ]},
      options: {}
    },
    id: 'n2', name: 'Feed Config',
    type: 'n8n-nodes-base.set', typeVersion: 3.4,
    position: [420, 300],
  },
  {
    parameters: { jsCode: `const c=$input.first().json; const feeds=typeof c.feeds==='string'?JSON.parse(c.feeds):c.feeds; return feeds.map(f=>({ json:{ feedUrl:f.url, feedCompany:f.company, feedCompanyId:f.companyId, feedTier:f.tier, feedType:f.type } }));` },
    id: 'n3', name: 'Generate Feed Items',
    type: 'n8n-nodes-base.code', typeVersion: 2,
    position: [640, 300],
  },
  {
    parameters: { batchSize: 1, options: {} },
    id: 'n4', name: 'Loop Over Feeds',
    type: 'n8n-nodes-base.splitInBatches', typeVersion: 3,
    position: [860, 300],
  },
  // Switch/Route by type
  {
    parameters: {
      mode: 'rules',
      rules: {
        values: [
          { conditions: { options: { caseSensitive: false, leftValue: '', typeValidation: 'loose', version: 2 }, conditions: [{ id: 'rss', leftValue: '={{ $json.feedType }}', rightValue: 'rss', operator: { type: 'string', operation: 'equals', name: 'filter.operator.equals' } }], combinator: 'and' }, renameOutput: true, outputKey: 'rss' },
          { conditions: { options: { caseSensitive: false, leftValue: '', typeValidation: 'loose', version: 2 }, conditions: [{ id: 'gh', leftValue: '={{ $json.feedType }}', rightValue: 'github', operator: { type: 'string', operation: 'equals', name: 'filter.operator.equals' } }], combinator: 'and' }, renameOutput: true, outputKey: 'github' },
          { conditions: { options: { caseSensitive: false, leftValue: '', typeValidation: 'loose', version: 2 }, conditions: [{ id: 'sc', leftValue: '={{ $json.feedType }}', rightValue: 'scrape', operator: { type: 'string', operation: 'equals', name: 'filter.operator.equals' } }], combinator: 'and' }, renameOutput: true, outputKey: 'scrape' },
        ]
      },
      options: {}
    },
    id: 'n5', name: 'Route by Type',
    type: 'n8n-nodes-base.switch', typeVersion: 3.2,
    position: [1080, 300],
  },
  // RSS branch
  {
    parameters: { url: '={{ $json.feedUrl }}', options: {} },
    id: 'n6', name: 'Read RSS Feed',
    type: 'n8n-nodes-base.rssFeedRead', typeVersion: 1.1,
    position: [1300, 160],
    continueOnFail: true,
  },
  { parameters: { jsCode: tagRSSCode }, id: 'n7', name: 'Tag RSS Articles', type: 'n8n-nodes-base.code', typeVersion: 2, position: [1520, 160] },
  { parameters: { jsCode: buildRowsCode }, id: 'n8', name: 'Build RSS Rows', type: 'n8n-nodes-base.code', typeVersion: 2, position: [1740, 160] },

  // GitHub branch
  {
    parameters: {
      method: 'GET', url: '={{ $json.feedUrl }}',
      options: { response: { response: { responseFormat: 'text' } } }
    },
    id: 'n9', name: 'Fetch GitHub Atom',
    type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2,
    position: [1300, 300],
    continueOnFail: true,
  },
  { parameters: { jsCode: parseGitHubAtomCode }, id: 'n10', name: 'Parse GitHub Atom', type: 'n8n-nodes-base.code', typeVersion: 2, position: [1520, 300] },
  { parameters: { jsCode: buildRowsCode }, id: 'n11', name: 'Build GitHub Rows', type: 'n8n-nodes-base.code', typeVersion: 2, position: [1740, 300] },

  // Scrape branch
  {
    parameters: {
      method: 'POST', url: 'https://api.firecrawl.dev/v1/scrape',
      sendHeaders: true,
      headerParameters: { parameters: [
        { name: 'Authorization', value: 'Bearer ' + FIRECRAWL_KEY },
        { name: 'Content-Type', value: 'application/json' },
      ]},
      sendBody: true, contentType: 'raw', rawContentType: 'application/json',
      body: '={{ JSON.stringify({ url: $json.feedUrl, formats: ["markdown"], onlyMainContent: true, waitFor: 1000 }) }}',
      options: {}
    },
    id: 'n12', name: 'Firecrawl Scrape',
    type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2,
    position: [1300, 440],
    continueOnFail: true,
  },
  { parameters: { jsCode: parseScrapedCode }, id: 'n13', name: 'Parse Scraped Content', type: 'n8n-nodes-base.code', typeVersion: 2, position: [1520, 440] },
  { parameters: { jsCode: buildRowsCode }, id: 'n14', name: 'Build Scrape Rows', type: 'n8n-nodes-base.code', typeVersion: 2, position: [1740, 440] },

  // Save to Supabase — 3 instances (one per branch so loop continues regardless)
  ...[['n15','Save RSS Articles',160], ['n16','Save GitHub Articles',300], ['n17','Save Scrape Articles',440]].map(([id, name, y]) => ({
    parameters: {
      method: 'POST',
      url: SUPABASE_URL + '/rest/v1/articles',
      sendHeaders: true,
      headerParameters: { parameters: [
        { name: 'apikey', value: "={{ $('Feed Config').first().json.supabaseServiceKey }}" },
        { name: 'Authorization', value: "={{ 'Bearer ' + $('Feed Config').first().json.supabaseServiceKey }}" },
        { name: 'Content-Type', value: 'application/json' },
        { name: 'Prefer', value: 'resolution=ignore-duplicates' },
      ]},
      sendBody: true, contentType: 'raw', rawContentType: 'application/json',
      body: '={{ $json.count > 0 ? JSON.stringify($json.rows) : JSON.stringify([]) }}',
      options: {}
    },
    id, name,
    type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2,
    position: [1960, y],
    continueOnFail: true,
  })),

  // Loop back nodes (1 per branch to restart loop)
  ...['n18','n19','n20'].map((id, i) => ({
    parameters: { jsCode: `return [{ json: { looped: true, branch: ${i} } }];` },
    id, name: `Loopback ${i}`,
    type: 'n8n-nodes-base.code', typeVersion: 2,
    position: [2180, [160,300,440][i]],
  })),

  // Pipeline complete (fires when SplitInBatches output 0 = done)
  {
    parameters: { mode: 'manual', assignments: { assignments: [
      { id: 'z1', name: 'status', value: 'Pipeline complete', type: 'string' },
      { id: 'z2', name: 'timestamp', value: '={{ new Date().toISOString() }}', type: 'string' },
    ]}, options: {} },
    id: 'n21', name: 'Pipeline Complete',
    type: 'n8n-nodes-base.set', typeVersion: 3.4,
    position: [1080, 520],
  },
].map(n => ({ ...n, name: sanitize(n.name) }));

const connections = {
  'Schedule Trigger':       { main: [[{ node: 'Feed Config', type: 'main', index: 0 }]] },
  'Feed Config':            { main: [[{ node: 'Generate Feed Items', type: 'main', index: 0 }]] },
  'Generate Feed Items':    { main: [[{ node: 'Loop Over Feeds', type: 'main', index: 0 }]] },
  'Loop Over Feeds':        { main: [
    [{ node: 'Pipeline Complete', type: 'main', index: 0 }],   // output 0: done
    [{ node: 'Route by Type', type: 'main', index: 0 }],       // output 1: per-item
  ]},
  'Route by Type':          { main: [
    [{ node: 'Read RSS Feed', type: 'main', index: 0 }],
    [{ node: 'Fetch GitHub Atom', type: 'main', index: 0 }],
    [{ node: 'Firecrawl Scrape', type: 'main', index: 0 }],
  ]},
  'Read RSS Feed':          { main: [[{ node: 'Tag RSS Articles', type: 'main', index: 0 }]] },
  'Tag RSS Articles':       { main: [[{ node: 'Build RSS Rows', type: 'main', index: 0 }]] },
  'Build RSS Rows':         { main: [[{ node: 'Save RSS Articles', type: 'main', index: 0 }]] },
  'Save RSS Articles':      { main: [[{ node: 'Loopback 0', type: 'main', index: 0 }]] },
  'Loopback 0':             { main: [[{ node: 'Loop Over Feeds', type: 'main', index: 0 }]] },

  'Fetch GitHub Atom':      { main: [[{ node: 'Parse GitHub Atom', type: 'main', index: 0 }]] },
  'Parse GitHub Atom':      { main: [[{ node: 'Build GitHub Rows', type: 'main', index: 0 }]] },
  'Build GitHub Rows':      { main: [[{ node: 'Save GitHub Articles', type: 'main', index: 0 }]] },
  'Save GitHub Articles':   { main: [[{ node: 'Loopback 1', type: 'main', index: 0 }]] },
  'Loopback 1':             { main: [[{ node: 'Loop Over Feeds', type: 'main', index: 0 }]] },

  'Firecrawl Scrape':       { main: [[{ node: 'Parse Scraped Content', type: 'main', index: 0 }]] },
  'Parse Scraped Content':  { main: [[{ node: 'Build Scrape Rows', type: 'main', index: 0 }]] },
  'Build Scrape Rows':      { main: [[{ node: 'Save Scrape Articles', type: 'main', index: 0 }]] },
  'Save Scrape Articles':   { main: [[{ node: 'Loopback 2', type: 'main', index: 0 }]] },
  'Loopback 2':             { main: [[{ node: 'Loop Over Feeds', type: 'main', index: 0 }]] },
};

async function main() {
  console.log('Rebuilding pipeline with simplified loop architecture...');

  if (!process.env.FIRECRAWL_API_KEY) {
    console.error('Missing FIRECRAWL_API_KEY. Set it in the environment (see backend/.env.example).');
    process.exit(1);
  }

  const workflow = {
    name: 'Frontier AI Intelligence Pipeline v2',
    nodes,
    connections,
    settings: { executionOrder: 'v1', saveManualExecutions: true, saveDataSuccessExecution: 'all', saveDataErrorExecution: 'all' },
    staticData: null,
  };

  // Deactivate old workflow
  await n8nRequest('POST', `/workflows/${WORKFLOW_ID}/deactivate`);

  // Create new workflow
  const result = await n8nRequest('POST', '/workflows', workflow);
  if (result.status !== 200) {
    console.error('Create failed:', result.status, JSON.stringify(result.body).slice(0, 400));
    return;
  }

  const newId = result.body.id;
  console.log('New workflow ID:', newId);
  console.log('URL: https://' + N8N_HOST + '/workflow/' + newId);

  // Save new ID
  fs.writeFileSync(path.join(__dirname, 'rss-pipeline.json'),
    JSON.stringify({ workflowId: newId, previousId: WORKFLOW_ID, createdAt: new Date().toISOString(), url: 'https://' + N8N_HOST + '/workflow/' + newId }, null, 2));

  console.log('\nSUCCESS. Next steps:');
  console.log('1. Open the workflow and fill in supabaseServiceKey in Feed Config node');
  console.log('2. Change freshnessHours to 720 for first test run');
  console.log('3. Execute manually');
}

main().catch(console.error);
