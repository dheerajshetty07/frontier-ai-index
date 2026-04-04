/**
 * Patch Frontier AI pipeline on n8n: fixes Switch (Route by Type), Merge deadlock,
 * defensive Generate Feed Items, then activates the workflow.
 *
 * Run from repo root or backend/workflows:
 *   set N8N_API_KEY=... && node patch-frontier-pipeline-e2e.js
 *
 * Requires: N8N_API_KEY
 */

const https = require("https");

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

/** Switch v3.2 — full options on each rule (fixes caseSensitive undefined). */
function makeRouteByTypeParameters() {
  const conditionOptions = {
    caseSensitive: true,
    leftValue: "",
    typeValidation: "strict",
    version: 2,
  };
  const makeRule = (value, outputKey) => ({
    conditions: {
      options: conditionOptions,
      conditions: [
        {
          id: outputKey,
          leftValue: "={{ $json.feedType }}",
          rightValue: value,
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
    outputKey,
  });
  return {
    mode: "rules",
    rules: {
      values: [
        makeRule("rss", "rss"),
        makeRule("github", "github"),
        makeRule("scrape", "scrape"),
      ],
    },
    options: {},
  };
}

const GENERATE_FEED_ITEMS_CODE = `const config = $input.first().json;
let feeds = config.feeds;
if (typeof feeds === 'string') {
  try { feeds = JSON.parse(feeds); } catch (e) { feeds = []; }
}
if (!Array.isArray(feeds)) feeds = [];
return feeds.map(feed => ({
  json: {
    feedUrl: feed.url,
    feedCompany: feed.company,
    feedCompanyId: feed.companyId,
    feedTier: feed.tier,
    feedType: feed.type
  }
}));`;

async function main() {
  if (!process.env.N8N_API_KEY) {
    console.error("ERROR: Set N8N_API_KEY");
    process.exit(1);
  }

  const { status, body: wf } = await n8nRequest("GET", `/workflows/${WORKFLOW_ID}`);
  if (status !== 200) {
    console.error("GET workflow failed:", status, wf);
    process.exit(1);
  }

  const nodes = wf.nodes
    .filter((n) => n.name !== "Merge Branches")
    .map((n) => {
      if (n.name === "Route by Type") {
        return {
          ...n,
          typeVersion: 3.2,
          parameters: makeRouteByTypeParameters(),
        };
      }
      if (n.name === "Generate Feed Items") {
        return {
          ...n,
          parameters: { ...n.parameters, jsCode: GENERATE_FEED_ITEMS_CODE },
        };
      }
      return n;
    });

  const conn = { ...wf.connections };

  if (conn["Read RSS Feed"]) {
    conn["Read RSS Feed"] = {
      main: [[{ node: "Tag Articles", type: "main", index: 0 }]],
    };
  }
  if (conn["Parse GitHub Atom"]) {
    conn["Parse GitHub Atom"] = {
      main: [[{ node: "Tag Articles", type: "main", index: 0 }]],
    };
  }
  if (conn["Parse Scraped Content"]) {
    conn["Parse Scraped Content"] = {
      main: [[{ node: "Tag Articles", type: "main", index: 0 }]],
    };
  }
  delete conn["Merge Branches"];

  const clean = {
    name: wf.name,
    nodes,
    connections: conn,
    settings: wf.settings || { executionOrder: "v1" },
    staticData: wf.staticData ?? null,
  };

  const put = await n8nRequest("PUT", `/workflows/${WORKFLOW_ID}`, clean);
  if (put.status !== 200) {
    console.error("PUT failed:", put.status, JSON.stringify(put.body).slice(0, 800));
    process.exit(1);
  }
  console.log("PUT workflow: OK");

  const act = await n8nRequest("POST", `/workflows/${WORKFLOW_ID}/activate`);
  if (act.status !== 200) {
    console.warn("Activate response:", act.status, JSON.stringify(act.body).slice(0, 400));
  } else {
    console.log("Activate workflow: OK");
  }

  const verify = await n8nRequest("GET", `/workflows/${WORKFLOW_ID}`);
  console.log("Workflow active:", verify.body?.active);
  console.log("Done. Run a manual execution in n8n to verify Save to Supabase.");
}

main().catch(console.error);
