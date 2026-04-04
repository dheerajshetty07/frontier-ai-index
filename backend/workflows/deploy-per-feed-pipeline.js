/**
 * Replace Frontier pipeline (tyo0Vz4ucbdfVdSr) with per-feed save + proper SplitInBatches loopback.
 * The old design (Aggregate → IF → loop with {waiting:true}) breaks SplitInBatches.
 *
 * Run:  set N8N_API_KEY=... && node deploy-per-feed-pipeline.js
 */

const https = require("https");
const {
  parseGitHubAtomCode,
  parseScrapedCode,
  tagRSSCode,
  buildRowsCode,
} = require("./frontier-loop-branch-code.js");

const WORKFLOW_ID = "tyo0Vz4ucbdfVdSr";
const N8N_HOST = process.env.N8N_HOST || "n8n.example.com";

function n8nRequest(method, path, body) {
  return new Promise((resolve, reject) => {
    const bodyStr = body ? JSON.stringify(body) : null;
    const req = https.request(
      {
        hostname: N8N_HOST,
        port: 443,
        path: `/api/v1${path}`,
        method,
        headers: {
          "X-N8N-API-KEY": process.env.N8N_API_KEY,
          "Content-Type": "application/json",
          ...(bodyStr ? { "Content-Length": Buffer.byteLength(bodyStr) } : {}),
        },
      },
      (res) => {
        let d = "";
        res.on("data", (c) => (d += c));
        res.on("end", () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(d) });
          } catch {
            resolve({ status: res.statusCode, body: d });
          }
        });
      }
    );
    req.on("error", reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

function sanitize(n) {
  return n.replace(/[^\x00-\x7F]/g, "").replace(/\s{2,}/g, " ").trim();
}

const loopbackCode = `return [{ json: { loop: true } }];`;

/** IF: $json.count > 0 */
function hasRowsIfParameters() {
  return {
    conditions: {
      options: {
        caseSensitive: true,
        leftValue: "",
        typeValidation: "strict",
        version: 2,
      },
      conditions: [
        {
          id: "hasrows",
          leftValue: "={{ $json.count }}",
          rightValue: 0,
          operator: { type: "number", operation: "gt", name: "filter.operator.gt" },
        },
      ],
      combinator: "and",
    },
    options: {},
  };
}

function buildNodes(feedConfigAssignments) {
  const supabaseUrl = process.env.SUPABASE_URL || "https://YOUR_PROJECT_REF.supabase.co";
  return [
    {
      parameters: { rule: { interval: [{ field: "cronExpression", expression: "0 14 * * *" }] } },
      id: "n1",
      name: "Schedule Trigger",
      type: "n8n-nodes-base.scheduleTrigger",
      typeVersion: 1.2,
      position: [200, 300],
    },
    {
      parameters: {
        mode: "manual",
        assignments: { assignments: feedConfigAssignments },
        options: {},
      },
      id: "n2",
      name: "Feed Config",
      type: "n8n-nodes-base.set",
      typeVersion: 3.4,
      position: [400, 300],
    },
    {
      parameters: {
        mode: "runOnceForAllItems",
        jsCode: `const c = $input.first().json;
let feeds = c.feeds;
if (typeof feeds === 'string') { try { feeds = JSON.parse(feeds); } catch (e) { feeds = []; } }
if (!Array.isArray(feeds)) feeds = [];
return feeds.map(f => ({
  json: {
    feedUrl: f.url,
    feedCompany: f.company,
    feedCompanyId: f.companyId,
    feedTier: f.tier,
    feedType: f.type
  }
}));`,
      },
      id: "n3",
      name: "Generate Feed Items",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [600, 300],
    },
    {
      parameters: { batchSize: 1, options: {} },
      id: "n4",
      name: "Loop Over Feeds",
      type: "n8n-nodes-base.splitInBatches",
      typeVersion: 3,
      position: [800, 300],
    },
    {
      parameters: {
        mode: "rules",
        rules: {
          values: [
            {
              conditions: {
                options: {
                  caseSensitive: true,
                  leftValue: "",
                  typeValidation: "strict",
                  version: 2,
                },
                conditions: [
                  {
                    id: "rss",
                    leftValue: "={{ $json.feedType }}",
                    rightValue: "rss",
                    operator: {
                      type: "string",
                      operation: "equals",
                      name: "filter.operator.equals",
                    },
                  },
                ],
                combinator: "and",
              },
              renameOutput: true,
              outputKey: "rss",
            },
            {
              conditions: {
                options: {
                  caseSensitive: true,
                  leftValue: "",
                  typeValidation: "strict",
                  version: 2,
                },
                conditions: [
                  {
                    id: "github",
                    leftValue: "={{ $json.feedType }}",
                    rightValue: "github",
                    operator: {
                      type: "string",
                      operation: "equals",
                      name: "filter.operator.equals",
                    },
                  },
                ],
                combinator: "and",
              },
              renameOutput: true,
              outputKey: "github",
            },
            {
              conditions: {
                options: {
                  caseSensitive: true,
                  leftValue: "",
                  typeValidation: "strict",
                  version: 2,
                },
                conditions: [
                  {
                    id: "scrape",
                    leftValue: "={{ $json.feedType }}",
                    rightValue: "scrape",
                    operator: {
                      type: "string",
                      operation: "equals",
                      name: "filter.operator.equals",
                    },
                  },
                ],
                combinator: "and",
              },
              renameOutput: true,
              outputKey: "scrape",
            },
          ],
        },
        options: {},
      },
      id: "n5",
      name: "Route by Type",
      type: "n8n-nodes-base.switch",
      typeVersion: 3.2,
      position: [1000, 300],
    },
    {
      parameters: { url: "={{ $json.feedUrl }}", options: {} },
      id: "n6",
      name: "Read RSS Feed",
      type: "n8n-nodes-base.rssFeedRead",
      typeVersion: 1.1,
      position: [1200, 80],
      continueOnFail: true,
    },
    {
      parameters: { mode: "runOnceForAllItems", jsCode: tagRSSCode },
      id: "n7",
      name: "Tag RSS Articles",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [1400, 80],
    },
    {
      parameters: { mode: "runOnceForAllItems", jsCode: buildRowsCode },
      id: "n8",
      name: "Build RSS Rows",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [1600, 80],
    },
    {
      parameters: hasRowsIfParameters(),
      id: "n8b",
      name: "RSS Has Rows",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [1760, 80],
    },
    {
      parameters: {
        method: "POST",
        url: `${supabaseUrl}/rest/v1/articles`,
        sendHeaders: true,
        headerParameters: {
          parameters: [
            { name: "apikey", value: "={{ $('Feed Config').first().json.supabaseServiceKey }}" },
            { name: "Authorization", value: "={{ 'Bearer ' + $('Feed Config').first().json.supabaseServiceKey }}" },
            { name: "Content-Type", value: "application/json" },
            { name: "Prefer", value: "resolution=ignore-duplicates" },
          ],
        },
        sendBody: true,
        contentType: "raw",
        rawContentType: "application/json",
        body: "={{ JSON.stringify($json.rows) }}",
        options: {},
      },
      id: "n15",
      name: "Save RSS Articles",
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position: [1940, 40],
      continueOnFail: true,
    },
    {
      parameters: { mode: "runOnceForAllItems", jsCode: loopbackCode },
      id: "lb0",
      name: "Loopback RSS",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [2120, 80],
    },

    {
      parameters: {
        method: "GET",
        url: "={{ $json.feedUrl }}",
        options: { response: { response: { responseFormat: "text" } } },
      },
      id: "n9",
      name: "Fetch GitHub Atom",
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position: [1200, 300],
      continueOnFail: true,
    },
    {
      parameters: { mode: "runOnceForAllItems", jsCode: parseGitHubAtomCode },
      id: "n10",
      name: "Parse GitHub Atom",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [1400, 300],
    },
    {
      parameters: { mode: "runOnceForAllItems", jsCode: buildRowsCode },
      id: "n11",
      name: "Build GitHub Rows",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [1600, 300],
    },
    {
      parameters: hasRowsIfParameters(),
      id: "n11b",
      name: "GitHub Has Rows",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [1760, 300],
    },
    {
      parameters: {
        method: "POST",
        url: `${supabaseUrl}/rest/v1/articles`,
        sendHeaders: true,
        headerParameters: {
          parameters: [
            { name: "apikey", value: "={{ $('Feed Config').first().json.supabaseServiceKey }}" },
            { name: "Authorization", value: "={{ 'Bearer ' + $('Feed Config').first().json.supabaseServiceKey }}" },
            { name: "Content-Type", value: "application/json" },
            { name: "Prefer", value: "resolution=ignore-duplicates" },
          ],
        },
        sendBody: true,
        contentType: "raw",
        rawContentType: "application/json",
        body: "={{ JSON.stringify($json.rows) }}",
        options: {},
      },
      id: "n16",
      name: "Save GitHub Articles",
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position: [1940, 260],
      continueOnFail: true,
    },
    {
      parameters: { mode: "runOnceForAllItems", jsCode: loopbackCode },
      id: "lb1",
      name: "Loopback GitHub",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [2120, 300],
    },

    {
      parameters: {
        method: "POST",
        url: "https://api.firecrawl.dev/v1/scrape",
        sendHeaders: true,
        headerParameters: {
          parameters: [
            { name: "Authorization", value: "={{ 'Bearer ' + $('Feed Config').first().json.firecrawlApiKey }}" },
            { name: "Content-Type", value: "application/json" },
          ],
        },
        sendBody: true,
        contentType: "raw",
        rawContentType: "application/json",
        body:
          '={{ JSON.stringify({ url: $json.feedUrl, formats: ["markdown"], onlyMainContent: true, waitFor: 1000 }) }}',
        options: {},
      },
      id: "n12",
      name: "Firecrawl Scrape",
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position: [1200, 520],
      continueOnFail: true,
    },
    {
      parameters: { mode: "runOnceForAllItems", jsCode: parseScrapedCode },
      id: "n13",
      name: "Parse Scraped Content",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [1400, 520],
    },
    {
      parameters: { mode: "runOnceForAllItems", jsCode: buildRowsCode },
      id: "n14",
      name: "Build Scrape Rows",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [1600, 520],
    },
    {
      parameters: hasRowsIfParameters(),
      id: "n14b",
      name: "Scrape Has Rows",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [1760, 520],
    },
    {
      parameters: {
        method: "POST",
        url: `${supabaseUrl}/rest/v1/articles`,
        sendHeaders: true,
        headerParameters: {
          parameters: [
            { name: "apikey", value: "={{ $('Feed Config').first().json.supabaseServiceKey }}" },
            { name: "Authorization", value: "={{ 'Bearer ' + $('Feed Config').first().json.supabaseServiceKey }}" },
            { name: "Content-Type", value: "application/json" },
            { name: "Prefer", value: "resolution=ignore-duplicates" },
          ],
        },
        sendBody: true,
        contentType: "raw",
        rawContentType: "application/json",
        body: "={{ JSON.stringify($json.rows) }}",
        options: {},
      },
      id: "n17",
      name: "Save Scrape Articles",
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position: [1940, 480],
      continueOnFail: true,
    },
    {
      parameters: { mode: "runOnceForAllItems", jsCode: loopbackCode },
      id: "lb2",
      name: "Loopback Scrape",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [2120, 520],
    },

    {
      parameters: {
        mode: "manual",
        assignments: {
          assignments: [
            { id: "z1", name: "status", value: "Pipeline complete", type: "string" },
            { id: "z2", name: "timestamp", value: "={{ new Date().toISOString() }}", type: "string" },
          ],
        },
        options: {},
      },
      id: "n21",
      name: "Pipeline Complete",
      type: "n8n-nodes-base.set",
      typeVersion: 3.4,
      position: [800, 560],
    },
  ].map((n) => ({ ...n, name: sanitize(n.name) }));
}

function buildConnections() {
  return {
    "Schedule Trigger": { main: [[{ node: "Feed Config", type: "main", index: 0 }]] },
    "Feed Config": { main: [[{ node: "Generate Feed Items", type: "main", index: 0 }]] },
    "Generate Feed Items": { main: [[{ node: "Loop Over Feeds", type: "main", index: 0 }]] },
    "Loop Over Feeds": {
      main: [
        [{ node: "Pipeline Complete", type: "main", index: 0 }],
        [{ node: "Route by Type", type: "main", index: 0 }],
      ],
    },
    "Route by Type": {
      main: [
        [{ node: "Read RSS Feed", type: "main", index: 0 }],
        [{ node: "Fetch GitHub Atom", type: "main", index: 0 }],
        [{ node: "Firecrawl Scrape", type: "main", index: 0 }],
      ],
    },
    "Read RSS Feed": { main: [[{ node: "Tag RSS Articles", type: "main", index: 0 }]] },
    "Tag RSS Articles": { main: [[{ node: "Build RSS Rows", type: "main", index: 0 }]] },
    "Build RSS Rows": { main: [[{ node: "RSS Has Rows", type: "main", index: 0 }]] },
    "RSS Has Rows": {
      main: [
        [{ node: "Save RSS Articles", type: "main", index: 0 }],
        [{ node: "Loopback RSS", type: "main", index: 0 }],
      ],
    },
    "Save RSS Articles": { main: [[{ node: "Loopback RSS", type: "main", index: 0 }]] },
    "Loopback RSS": { main: [[{ node: "Loop Over Feeds", type: "main", index: 0 }]] },

    "Fetch GitHub Atom": { main: [[{ node: "Parse GitHub Atom", type: "main", index: 0 }]] },
    "Parse GitHub Atom": { main: [[{ node: "Build GitHub Rows", type: "main", index: 0 }]] },
    "Build GitHub Rows": { main: [[{ node: "GitHub Has Rows", type: "main", index: 0 }]] },
    "GitHub Has Rows": {
      main: [
        [{ node: "Save GitHub Articles", type: "main", index: 0 }],
        [{ node: "Loopback GitHub", type: "main", index: 0 }],
      ],
    },
    "Save GitHub Articles": { main: [[{ node: "Loopback GitHub", type: "main", index: 0 }]] },
    "Loopback GitHub": { main: [[{ node: "Loop Over Feeds", type: "main", index: 0 }]] },

    "Firecrawl Scrape": { main: [[{ node: "Parse Scraped Content", type: "main", index: 0 }]] },
    "Parse Scraped Content": { main: [[{ node: "Build Scrape Rows", type: "main", index: 0 }]] },
    "Build Scrape Rows": { main: [[{ node: "Scrape Has Rows", type: "main", index: 0 }]] },
    "Scrape Has Rows": {
      main: [
        [{ node: "Save Scrape Articles", type: "main", index: 0 }],
        [{ node: "Loopback Scrape", type: "main", index: 0 }],
      ],
    },
    "Save Scrape Articles": { main: [[{ node: "Loopback Scrape", type: "main", index: 0 }]] },
    "Loopback Scrape": { main: [[{ node: "Loop Over Feeds", type: "main", index: 0 }]] },
  };
}

async function main() {
  if (!process.env.N8N_API_KEY) {
    console.error("Set N8N_API_KEY");
    process.exit(1);
  }

  const cur = await n8nRequest("GET", `/workflows/${WORKFLOW_ID}`);
  if (cur.status !== 200) {
    console.error("GET failed", cur.body);
    process.exit(1);
  }

  const feedNode = cur.body.nodes.find((n) => n.name === "Feed Config");
  const assignments = feedNode?.parameters?.assignments?.assignments;
  if (!assignments?.length) {
    console.error("Could not read Feed Config assignments from live workflow");
    process.exit(1);
  }

  const nodes = buildNodes(assignments);
  const connections = buildConnections();

  const clean = {
    name: cur.body.name || "Frontier AI Intelligence Pipeline v1",
    nodes,
    connections,
    settings: cur.body.settings || {
      executionOrder: "v1",
      saveManualExecutions: true,
      saveDataSuccessExecution: "all",
      saveDataErrorExecution: "all",
    },
    staticData: null,
  };

  const put = await n8nRequest("PUT", `/workflows/${WORKFLOW_ID}`, clean);
  if (put.status !== 200) {
    console.error("PUT failed:", put.status, JSON.stringify(put.body).slice(0, 1200));
    process.exit(1);
  }
  console.log("PUT workflow: OK");

  await n8nRequest("POST", `/workflows/${WORKFLOW_ID}/activate`);
  const v = await n8nRequest("GET", `/workflows/${WORKFLOW_ID}`);
  console.log("Active:", v.body?.active, "| nodes:", v.body?.nodes?.length);
  console.log("Run Execute workflow in n8n. New executions should appear with id > previous.");
}

main().catch(console.error);
