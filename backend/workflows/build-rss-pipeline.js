/**
 * Frontier AI Intelligence Platform — n8n RSS Pipeline Builder
 * 
 * Creates the company-direct frontier AI pipeline workflow via n8n REST API.
 * Uses Node.js https.request (NOT PowerShell/curl — see AGENT.md Lesson 1).
 * 
 * Run: node build-rss-pipeline.js
 * Requires: N8N_API_KEY env var set, SUPABASE_URL and SUPABASE_SERVICE_KEY env vars
 * 
 * Workflow architecture:
 *   Schedule Trigger (10am ET)
 *   → Feed Config (34 company sources: RSS + GitHub + Firecrawl)
 *   → Generate Feed Items (expand array to individual items)
 *   → Loop Over Feeds (SplitInBatches, 1 at a time)
 *     → Route by Source Type (switch: rss / github / scrape)
 *       → [rss] Read RSS Feed node
 *       → [github] HTTP Request → parse releases.atom
 *       → [scrape] HTTP Request to Firecrawl API
 *     → Tag Articles (attach company_id, tier, source_type)
 *     → Aggregate and Rank (staticData accumulation pattern)
 *     → Is Processing Done? (IF gate)
 *       [true] → Any Articles Today?
 *         [true] → Build NIM Payload → Generate Summaries (NIM)
 *                → Extract Summaries → Save to Supabase (HTTP POST)
 *                → Digest Complete
 *         [false] → No Articles Alert
 *       [false] → Loop Over Feeds (loopback)
 */

const https = require('https');
const { parseScrapedCode } = require('./frontier-loop-branch-code.js');

const N8N_HOST = process.env.N8N_HOST || 'n8n.example.com';
const N8N_API_KEY = process.env.N8N_API_KEY;

if (!N8N_API_KEY) {
  console.error('ERROR: N8N_API_KEY environment variable not set');
  process.exit(1);
}

// ── Sanitize node names (no emojis — see AGENT.md Lesson 7) ──────────────────
function sanitizeName(name) {
  return name.replace(/[^\x00-\x7F]/g, '').replace(/\s{2,}/g, ' ').trim();
}

// ── n8n API helpers ───────────────────────────────────────────────────────────

function n8nRequest(method, path, body) {
  return new Promise((resolve, reject) => {
    const bodyStr = body ? JSON.stringify(body) : null;
    const req = https.request({
      hostname: N8N_HOST,
      port: 443,
      path: `/api/v1${path}`,
      method,
      headers: {
        'X-N8N-API-KEY': N8N_API_KEY,
        'Content-Type': 'application/json',
        ...(bodyStr ? { 'Content-Length': Buffer.byteLength(bodyStr) } : {}),
      },
    }, (res) => {
      let data = '';
      res.on('data', (c) => data += c);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

async function testConnectivity() {
  console.log('Testing n8n connectivity...');
  const { status, body } = await n8nRequest('GET', '/workflows');
  if (status !== 200) throw new Error(`GET /workflows returned ${status}: ${JSON.stringify(body)}`);
  console.log(`Connected. Existing workflows: ${body.data?.length ?? 0}`);
}

// ── Feed configuration (34 companies) ────────────────────────────────────────
const FEEDS = [
  // Tier 1 — US/UK Foundation Labs
  { company: 'OpenAI',              companyId: 1,  tier: 1, type: 'rss',    url: 'https://openai.com/news/rss/' },
  { company: 'Anthropic',           companyId: 2,  tier: 1, type: 'scrape', url: 'https://www.anthropic.com/news' },
  { company: 'Google DeepMind',     companyId: 3,  tier: 1, type: 'rss',    url: 'https://deepmind.google/blog/rss.xml' },
  { company: 'xAI',                 companyId: 4,  tier: 1, type: 'scrape', url: 'https://x.ai/news' },
  { company: 'Meta AI (FAIR)',      companyId: 5,  tier: 1, type: 'scrape', url: 'https://ai.meta.com/blog/' },
  // Tier 2 — Enterprise & Open Source
  { company: 'AI21 Labs',           companyId: 6,  tier: 2, type: 'scrape', url: 'https://www.ai21.com/blog' },
  { company: 'Mistral AI',          companyId: 7,  tier: 2, type: 'rss',    url: 'https://mistral.ai/news/rss.xml' },
  { company: 'Cohere',              companyId: 8,  tier: 2, type: 'rss',    url: 'https://txt.cohere.ai/rss/' },
  // Tier 3 — Chinese Frontier Labs
  { company: 'DeepSeek',            companyId: 9,  tier: 3, type: 'github', url: 'https://github.com/deepseek-ai/DeepSeek-V3/releases.atom' },
  { company: 'Moonshot AI',         companyId: 10, tier: 3, type: 'scrape', url: 'https://www.moonshot.cn/news' },
  { company: 'Alibaba Cloud',       companyId: 11, tier: 3, type: 'github', url: 'https://github.com/QwenLM/Qwen/releases.atom' },
  { company: 'ByteDance',           companyId: 12, tier: 3, type: 'scrape', url: 'https://seed.bytedance.com' },
  { company: 'Tencent',             companyId: 13, tier: 3, type: 'scrape', url: 'https://ai.tencent.com/ailab/en/news' },
  { company: 'Baidu',               companyId: 14, tier: 3, type: 'github', url: 'https://github.com/PaddlePaddle/Paddle/releases.atom' },
  { company: '01.AI',               companyId: 15, tier: 3, type: 'github', url: 'https://github.com/01-ai/Yi/releases.atom' },
  { company: 'Zhipu AI',            companyId: 16, tier: 3, type: 'scrape', url: 'https://www.zhipuai.cn/news' },
  { company: 'Minimax',             companyId: 17, tier: 3, type: 'scrape', url: 'https://www.minimaxi.com/news' },
  { company: 'Baichuan AI',         companyId: 18, tier: 3, type: 'github', url: 'https://github.com/baichuan-inc/Baichuan2/releases.atom' },
  // Tier 4 — Asian Sovereign AI
  { company: 'Sakana AI',           companyId: 19, tier: 4, type: 'scrape', url: 'https://sakana.ai/blog/' },
  { company: 'Naver',               companyId: 20, tier: 4, type: 'scrape', url: 'https://clova.ai/en' },
  { company: 'Sarvam AI',           companyId: 21, tier: 4, type: 'scrape', url: 'https://www.sarvam.ai/blogs' },
  // Tier 5 — Cloud & Infrastructure
  { company: 'Microsoft',           companyId: 22, tier: 5, type: 'rss',    url: 'https://blogs.microsoft.com/ai/feed/' },
  { company: 'Amazon (AWS)',         companyId: 23, tier: 5, type: 'rss',    url: 'https://aws.amazon.com/blogs/machine-learning/feed/' },
  { company: 'NVIDIA',              companyId: 24, tier: 5, type: 'rss',    url: 'https://developer.nvidia.com/blog/feed/' },
  { company: 'Databricks',          companyId: 25, tier: 5, type: 'rss',    url: 'https://www.databricks.com/feed' },
  { company: 'Perplexity',          companyId: 26, tier: 5, type: 'scrape', url: 'https://www.perplexity.ai/hub/blog' },
  // Tier 6 — Embodied & Specialized
  { company: 'Physical Intelligence', companyId: 27, tier: 6, type: 'scrape', url: 'https://www.physicalintelligence.company/blog' },
  { company: 'Figure AI',           companyId: 28, tier: 6, type: 'scrape', url: 'https://www.figure.ai/news' },
  { company: 'Covariant',           companyId: 29, tier: 6, type: 'scrape', url: 'https://covariant.ai/insights' },
  { company: 'Skild AI',            companyId: 30, tier: 6, type: 'scrape', url: 'https://www.skild.ai/blog' },
  { company: 'Magic',               companyId: 31, tier: 6, type: 'scrape', url: 'https://magic.dev/blog' },
  { company: 'Midjourney',          companyId: 32, tier: 6, type: 'scrape', url: 'https://www.midjourney.com/updates' },
  { company: 'Runway',              companyId: 33, tier: 6, type: 'rss',    url: 'https://runwayml.com/blog/rss' },
  { company: 'Stability AI',        companyId: 34, tier: 6, type: 'scrape', url: 'https://stability.ai/news-updates' },
];

// ── Workflow definition ───────────────────────────────────────────────────────

function buildWorkflow(supabaseUrl, supabaseServiceKey, nimApiKey, firecrawlApiKey) {
  const totalFeeds = FEEDS.length;

  // Code node: Generate feed items from config array
  const generateFeedsCode = `
const config = $input.first().json;
const feeds = config.feeds;
return feeds.map(feed => ({
  json: {
    feedUrl: feed.url,
    feedCompany: feed.company,
    feedCompanyId: feed.companyId,
    feedTier: feed.tier,
    feedType: feed.type
  }
}));`.trim();

  // Code node: Tag articles with company metadata
  const tagArticlesCode = `
const items = $input.all();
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
}));`.trim();

  // Code node: Aggregate and rank (staticData pattern)
  const aggregateCode = `
const staticData = $getWorkflowStaticData('global');
const config = $('Feed Config').first().json;
const currentRunId = config.runId;
const totalFeeds = ${totalFeeds};
const freshnessHours = config.freshnessHours || 24;

// Reset on new execution
if (staticData.lastRunId !== currentRunId) {
  staticData.collected = [];
  staticData.lastRunId = currentRunId;
  staticData.feedCount = 0;
}

const now = Date.now();
const freshnessMs = freshnessHours * 60 * 60 * 1000;

const newItems = $input.all()
  .map(i => i.json)
  .filter(a => {
    if (!a.link) return false;
    if (!a.pubDate) return false;
    const t = new Date(a.pubDate).getTime();
    if (Number.isNaN(t)) return false;
    const age = now - t;
    return age >= 0 && age < freshnessMs;
  });

staticData.collected.push(...newItems);
staticData.feedCount = (staticData.feedCount || 0) + 1;

if (staticData.feedCount < totalFeeds) {
  return [{ json: { waiting: true, feedsProcessed: staticData.feedCount, totalFeeds } }];
}

// All feeds processed — score and rank
const seen = new Set();
const deduped = staticData.collected.filter(a => {
  if (seen.has(a.link)) return false;
  seen.add(a.link);
  return true;
});

const KEYWORDS = ['launch','release','raises','new','first','billion','million','beats','surpasses','model','agent','open','announce','breakthrough','partnership'];
const scored = deduped.map(a => {
  const tierPoints = a.tier === 1 ? 5 : a.tier === 2 ? 4 : a.tier === 3 ? 3 : a.tier === 4 ? 2 : 1;
  const ageHours = a.pubDate ? (now - new Date(a.pubDate).getTime()) / 3600000 : 12;
  const recencyBonus = ageHours <= 6 ? 3 : ageHours <= 12 ? 2 : ageHours <= 18 ? 1 : 0;
  const titleLower = (a.title || '').toLowerCase();
  const keywordBonus = KEYWORDS.filter(k => titleLower.includes(k)).length;
  return { ...a, score: tierPoints + recencyBonus + keywordBonus };
});

const topArticles = scored.sort((a, b) => b.score - a.score).slice(0, 20);

// Reset for next run
staticData.collected = [];
staticData.feedCount = 0;

return [{ json: { done: true, articles: topArticles, totalCollected: deduped.length } }];`.trim();

  // Code node: Build NIM payload for batch summarization
  const buildNimPayloadCode = `
const articles = $input.first().json.articles;
const storiesText = articles.map((a, i) =>
  \`[\${i+1}] Company: \${a.companyName}\\nTitle: \${a.title}\\nDate: \${a.pubDate}\\nURL: \${a.link}\\nSnippet: \${(a.description || '').slice(0, 300)}\`
).join('\\n\\n');

const payload = {
  model: 'mistralai/mistral-large-2-instruct',
  messages: [
    {
      role: 'system',
      content: 'You are an AI intelligence analyst summarizing frontier AI lab announcements. For each numbered article, write exactly one sentence (max 120 words) summarizing what was announced, why it matters for AGI development, and the business implication. Return ONLY a JSON array of objects with keys "index" (1-based) and "summary". No other text.'
    },
    {
      role: 'user',
      content: storiesText
    }
  ],
  temperature: 0.3,
  max_tokens: 2000
};

return [{ json: { nimPayload: JSON.stringify(payload), articles } }];`.trim();

  // Code node: Extract summaries and build Supabase insert rows
  const buildSupabaseRowsCode = `
const nimResponse = $input.first().json;
const articles = $('Build NIM Payload').first().json.articles;
let summaries = {};

try {
  const content = nimResponse.choices?.[0]?.message?.content || '[]';
  // Strip markdown code fences if present
  const cleaned = content.replace(/^\`\`\`json\\n?/,'').replace(/\\n?\`\`\`$/,'');
  const parsed = JSON.parse(cleaned);
  parsed.forEach(s => { summaries[s.index] = s.summary; });
} catch(e) {
  console.log('Summary parse error:', e.message);
}

const rows = articles.map((a, i) => ({
  company_id: a.companyId,
  title: (a.title || '').slice(0, 500),
  url: a.link,
  summary: summaries[i + 1] || null,
  published_at: a.pubDate ? new Date(a.pubDate).toISOString() : new Date().toISOString(),
  source_type: a.sourceType,
  tier_score: a.tier || 3,
  relevance_score: a.score || 0
})).filter(r => r.url && r.title);

return [{ json: { rows, count: rows.length } }];`.trim();

  const nodes = [
    {
      parameters: {
        rule: { interval: [{ field: 'cronExpression', expression: '0 14 * * *' }] } // 10am ET = 14:00 UTC
      },
      id: 'n1', name: 'Schedule Trigger',
      type: 'n8n-nodes-base.scheduleTrigger', typeVersion: 1.2,
      position: [200, 300],
    },
    {
      parameters: {
        mode: 'manual',
        assignments: {
          assignments: [
            { id: 'a1', name: 'feeds', value: JSON.stringify(FEEDS), type: 'string' },
            { id: 'a2', name: 'freshnessHours', value: 24, type: 'number' },
            { id: 'a3', name: 'runId', value: '={{ $execution.id }}', type: 'string' },
            { id: 'a4', name: 'supabaseUrl', value: supabaseUrl, type: 'string' },
            { id: 'a5', name: 'supabaseServiceKey', value: supabaseServiceKey, type: 'string' },
            { id: 'a6', name: 'firecrawlApiKey', value: firecrawlApiKey, type: 'string' },
          ]
        },
        options: {}
      },
      id: 'n2', name: 'Feed Config',
      type: 'n8n-nodes-base.set', typeVersion: 3.4,
      position: [400, 300],
    },
    {
      parameters: { jsCode: generateFeedsCode },
      id: 'n3', name: 'Generate Feed Items',
      type: 'n8n-nodes-base.code', typeVersion: 2,
      position: [600, 300],
    },
    {
      parameters: { batchSize: 1, options: {} },
      id: 'n4', name: 'Loop Over Feeds',
      type: 'n8n-nodes-base.splitInBatches', typeVersion: 3,
      position: [800, 300],
    },
    // Route by feed type
    {
      parameters: {
        mode: 'rules',
        rules: {
          values: [
            { conditions: { conditions: [{ leftValue: '={{ $json.feedType }}', rightValue: 'rss', operator: { type: 'string', operation: 'equals' } }], combinator: 'and' }, renameOutput: true, outputKey: 'rss' },
            { conditions: { conditions: [{ leftValue: '={{ $json.feedType }}', rightValue: 'github', operator: { type: 'string', operation: 'equals' } }], combinator: 'and' }, renameOutput: true, outputKey: 'github' },
            { conditions: { conditions: [{ leftValue: '={{ $json.feedType }}', rightValue: 'scrape', operator: { type: 'string', operation: 'equals' } }], combinator: 'and' }, renameOutput: true, outputKey: 'scrape' },
          ]
        },
        options: {}
      },
      id: 'n5', name: 'Route by Type',
      type: 'n8n-nodes-base.switch', typeVersion: 3,
      position: [1000, 300],
    },
    // RSS branch
    {
      parameters: { url: '={{ $json.feedUrl }}', options: {} },
      id: 'n6', name: 'Read RSS Feed',
      type: 'n8n-nodes-base.rssFeedRead', typeVersion: 1.1,
      position: [1200, 180],
      continueOnFail: true,
    },
    // GitHub releases.atom branch
    {
      parameters: {
        method: 'GET', url: '={{ $json.feedUrl }}',
        options: { response: { response: { responseFormat: 'text' } } }
      },
      id: 'n7', name: 'Fetch GitHub Atom',
      type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2,
      position: [1200, 300],
      continueOnFail: true,
    },
    // Parse GitHub Atom XML
    {
      parameters: {
        jsCode: `
const raw = $input.first().json?.data || '';
const entries = [...raw.matchAll(/<entry>([\\s\\S]*?)<\\/entry>/g)];
return entries.slice(0, 10).map(m => {
  const block = m[1];
  const title = (block.match(/<title[^>]*>([\\s\\S]*?)<\\/title>/) || [])[1]?.replace(/<[^>]+>/g,'').trim() || '';
  const link = (block.match(/href="([^"]+)"/) || [])[1] || '';
  const updated = (block.match(/<updated>([^<]+)<\\/updated>/) || [])[1] || '';
  const summary = (block.match(/<summary[^>]*>([\\s\\S]*?)<\\/summary>/) || [])[1]?.replace(/<[^>]+>/g,'').trim().slice(0, 400) || '';
  return { json: { title, link, pubDate: updated, contentSnippet: summary } };
}).filter(i => i.json.title);`.trim()
      },
      id: 'n8', name: 'Parse GitHub Atom',
      type: 'n8n-nodes-base.code', typeVersion: 2,
      position: [1400, 300],
    },
    // Firecrawl scrape branch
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
        body: '={{ JSON.stringify({ url: $json.feedUrl, formats: ["markdown"], onlyMainContent: true, waitFor: 1000 }) }}',
        options: {}
      },
      id: 'n9', name: 'Firecrawl Scrape',
      type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2,
      position: [1200, 420],
      continueOnFail: true,
    },
    // Parse Firecrawl response into article-like items (dates + freshness: see frontier-loop-branch-code.js)
    {
      parameters: {
        jsCode: parseScrapedCode,
      },
      id: 'n10', name: 'Parse Scraped Content',
      type: 'n8n-nodes-base.code', typeVersion: 2,
      position: [1400, 420],
    },
    // Merge all branches back together
    {
      parameters: {},
      id: 'n11', name: 'Merge Branches',
      type: 'n8n-nodes-base.merge', typeVersion: 3,
      position: [1600, 300],
    },
    {
      parameters: { jsCode: tagArticlesCode },
      id: 'n12', name: 'Tag Articles',
      type: 'n8n-nodes-base.code', typeVersion: 2,
      position: [1800, 300],
    },
    {
      parameters: { jsCode: aggregateCode },
      id: 'n13', name: 'Aggregate and Rank',
      type: 'n8n-nodes-base.code', typeVersion: 2,
      position: [2000, 300],
    },
    // Gate: still accumulating or done?
    {
      parameters: {
        conditions: {
          options: { caseSensitive: false, leftValue: '', typeValidation: 'loose', version: 2 },
          conditions: [{ id: 'c1', leftValue: '={{ $json.waiting }}', rightValue: true, operator: { type: 'boolean', operation: 'notEquals' } }],
          combinator: 'and'
        },
        options: {}
      },
      id: 'n14', name: 'Is Processing Done',
      type: 'n8n-nodes-base.if', typeVersion: 2.2,
      position: [2200, 300],
    },
    // Gate: any articles?
    {
      parameters: {
        conditions: {
          options: { caseSensitive: false, leftValue: '', typeValidation: 'loose', version: 2 },
          conditions: [{ id: 'c2', leftValue: '={{ $json.articles.length }}', rightValue: 0, operator: { type: 'number', operation: 'gt' } }],
          combinator: 'and'
        },
        options: {}
      },
      id: 'n15', name: 'Any Articles Today',
      type: 'n8n-nodes-base.if', typeVersion: 2.2,
      position: [2400, 200],
    },
    {
      parameters: { jsCode: buildNimPayloadCode },
      id: 'n16', name: 'Build NIM Payload',
      type: 'n8n-nodes-base.code', typeVersion: 2,
      position: [2600, 200],
    },
    // NIM API call
    {
      parameters: {
        method: 'POST',
        url: 'https://integrate.api.nvidia.com/v1/chat/completions',
        sendHeaders: true,
        headerParameters: {
          parameters: [
            { name: 'Authorization', value: `Bearer ${nimApiKey}` },
            { name: 'Content-Type', value: 'application/json' },
          ]
        },
        sendBody: true,
        contentType: 'raw',
        rawContentType: 'application/json',
        body: '={{ $json.nimPayload }}',
        options: { timeout: 60000 }
      },
      id: 'n17', name: 'Generate Summaries NIM',
      type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2,
      position: [2800, 200],
      continueOnFail: true,
    },
    {
      parameters: { jsCode: buildSupabaseRowsCode },
      id: 'n18', name: 'Build Supabase Rows',
      type: 'n8n-nodes-base.code', typeVersion: 2,
      position: [3000, 200],
    },
    // Save to Supabase articles table
    {
      parameters: {
        method: 'POST',
        url: `${supabaseUrl}/rest/v1/articles`,
        sendHeaders: true,
        headerParameters: {
          parameters: [
            { name: 'apikey', value: supabaseServiceKey },
            { name: 'Authorization', value: `Bearer ${supabaseServiceKey}` },
            { name: 'Content-Type', value: 'application/json' },
            { name: 'Prefer', value: 'resolution=ignore-duplicates' }, // skip URL conflicts
          ]
        },
        sendBody: true,
        contentType: 'raw',
        rawContentType: 'application/json',
        body: '={{ JSON.stringify($json.rows) }}',
        options: {}
      },
      id: 'n19', name: 'Save to Supabase',
      type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2,
      position: [3200, 200],
      continueOnFail: true,
    },
    {
      parameters: {
        mode: 'manual',
        assignments: {
          assignments: [
            { id: 'a1', name: 'status', value: 'Pipeline complete', type: 'string' },
            { id: 'a2', name: 'timestamp', value: '={{ new Date().toISOString() }}', type: 'string' },
          ]
        },
        options: {}
      },
      id: 'n20', name: 'Pipeline Complete',
      type: 'n8n-nodes-base.set', typeVersion: 3.4,
      position: [3400, 200],
    },
    // No articles alert
    {
      parameters: {
        method: 'POST',
        url: 'https://api.telegram.org/bot{{ $vars.telegramBotToken }}/sendMessage',
        sendBody: true,
        contentType: 'raw',
        rawContentType: 'application/json',
        body: '={{ JSON.stringify({ chat_id: $vars.telegramChatId, text: "Frontier AI Pipeline: No fresh articles found in the last 24h. Check feeds." }) }}',
        options: {}
      },
      id: 'n21', name: 'No Articles Alert',
      type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2,
      position: [2400, 420],
      continueOnFail: true,
    },
  ].map(n => ({ ...n, name: sanitizeName(n.name) }));

  const connections = {
    'Schedule Trigger':       { main: [[{ node: 'Feed Config', type: 'main', index: 0 }]] },
    'Feed Config':            { main: [[{ node: 'Generate Feed Items', type: 'main', index: 0 }]] },
    'Generate Feed Items':    { main: [[{ node: 'Loop Over Feeds', type: 'main', index: 0 }]] },
    'Loop Over Feeds':        { main: [[], [{ node: 'Route by Type', type: 'main', index: 0 }]] },
    'Route by Type':          { main: [
      [{ node: 'Read RSS Feed', type: 'main', index: 0 }],
      [{ node: 'Fetch GitHub Atom', type: 'main', index: 0 }],
      [{ node: 'Firecrawl Scrape', type: 'main', index: 0 }],
    ]},
    'Read RSS Feed':          { main: [[{ node: 'Merge Branches', type: 'main', index: 0 }]] },
    'Fetch GitHub Atom':      { main: [[{ node: 'Parse GitHub Atom', type: 'main', index: 0 }]] },
    'Parse GitHub Atom':      { main: [[{ node: 'Merge Branches', type: 'main', index: 1 }]] },
    'Firecrawl Scrape':       { main: [[{ node: 'Parse Scraped Content', type: 'main', index: 0 }]] },
    'Parse Scraped Content':  { main: [[{ node: 'Merge Branches', type: 'main', index: 2 }]] },
    'Merge Branches':         { main: [[{ node: 'Tag Articles', type: 'main', index: 0 }]] },
    'Tag Articles':           { main: [[{ node: 'Aggregate and Rank', type: 'main', index: 0 }]] },
    'Aggregate and Rank':     { main: [[{ node: 'Is Processing Done', type: 'main', index: 0 }]] },
    'Is Processing Done':     { main: [
      [{ node: 'Any Articles Today', type: 'main', index: 0 }],
      [{ node: 'Loop Over Feeds', type: 'main', index: 0 }],
    ]},
    'Any Articles Today':     { main: [
      [{ node: 'Build NIM Payload', type: 'main', index: 0 }],
      [{ node: 'No Articles Alert', type: 'main', index: 0 }],
    ]},
    'Build NIM Payload':      { main: [[{ node: 'Generate Summaries NIM', type: 'main', index: 0 }]] },
    'Generate Summaries NIM': { main: [[{ node: 'Build Supabase Rows', type: 'main', index: 0 }]] },
    'Build Supabase Rows':    { main: [[{ node: 'Save to Supabase', type: 'main', index: 0 }]] },
    'Save to Supabase':       { main: [[{ node: 'Pipeline Complete', type: 'main', index: 0 }]] },
  };

  return {
    name: 'Frontier AI Intelligence Pipeline v1',
    nodes,
    connections,
    settings: {
      executionOrder: 'v1',
      saveManualExecutions: true,
      saveDataSuccessExecution: 'all',
      saveDataErrorExecution: 'all',
    },
    staticData: null,
  };
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  await testConnectivity();

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;
  const nimApiKey = process.env.NVIDIA_API_KEY;
  const firecrawlApiKey = process.env.FIRECRAWL_API_KEY || 'FIRECRAWL_API_KEY_PLACEHOLDER';

  if (!supabaseUrl || !supabaseServiceKey) {
    console.warn('WARNING: SUPABASE_URL or SUPABASE_SERVICE_KEY not set — workflow will be created but Supabase nodes will need credential wiring in n8n UI');
  }

  // Step 1: Minimal POST test
  console.log('\nStep 1: Minimal POST test...');
  const testResult = await n8nRequest('POST', '/workflows', {
    name: 'Frontier AI Test - delete me',
    nodes: [],
    connections: {},
    settings: { executionOrder: 'v1' }
  });
  if (testResult.status !== 200) {
    throw new Error(`Minimal POST failed: ${testResult.status} ${JSON.stringify(testResult.body)}`);
  }
  const testId = testResult.body.id;
  console.log(`  Test workflow created: ${testId}`);

  // Delete test workflow
  await n8nRequest('DELETE', `/workflows/${testId}`);
  console.log('  Test workflow deleted');

  // Step 2: Build full workflow
  console.log('\nStep 2: Building frontier AI pipeline workflow...');
  const workflow = buildWorkflow(
    supabaseUrl || 'https://YOUR_PROJECT_REF.supabase.co',
    supabaseServiceKey || 'YOUR_SERVICE_KEY',
    nimApiKey || process.env.NVIDIA_API_KEY || 'YOUR_NIM_KEY',
    firecrawlApiKey
  );

  const result = await n8nRequest('POST', '/workflows', workflow);
  if (result.status !== 200) {
    throw new Error(`Workflow creation failed: ${result.status} ${JSON.stringify(result.body)}`);
  }

  const workflowId = result.body.id;
  console.log(`\nSUCCESS: Frontier AI Pipeline created`);
  console.log(`  Workflow ID: ${workflowId}`);
  console.log(`  URL: https://${N8N_HOST}/workflow/${workflowId}`);
  console.log(`  Nodes: ${result.body.nodes?.length ?? 0}`);
  console.log('\nNext steps:');
  console.log('  1. Open the workflow in n8n UI and verify all connections visually');
  console.log('  2. Set SUPABASE_URL and SUPABASE_SERVICE_KEY in n8n variables');
  console.log('  3. Set freshnessHours to 720 for first test run');
  console.log('  4. Run manually to test pipeline end-to-end');
  console.log('  5. Activate for daily 10am ET production runs');

  // Save workflow ID for reference
  require('fs').writeFileSync(
    require('path').join(__dirname, 'rss-pipeline.json'),
    JSON.stringify({ workflowId, createdAt: new Date().toISOString(), url: `https://${N8N_HOST}/workflow/${workflowId}` }, null, 2)
  );
}

main().catch((err) => {
  console.error('FATAL:', err.message);
  process.exit(1);
});
