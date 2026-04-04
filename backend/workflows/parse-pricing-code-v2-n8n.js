/**
 * Paste this entire file into the n8n "Parse Pricing" Code node (JavaScript).
 * Replaces v1 loose regex that created junk rows (numbers-only "model" names, image $ amounts).
 *
 * Also update "Pricing Config" URLs in n8n Set node to match build-valuation-tracker.js PRICING_SOURCES
 * (e.g. Mistral: https://mistral.ai/pricing — not /technology/).
 *
 * Set "Save Pricing" HTTP header Prefer: return=representation to see inserted rows instead of {}.
 */
const markdown = $input.first().json?.data?.markdown || '';
const ctx = $('Generate Pricing Sources').item.json;

function isNoiseLine(line) {
  if (!line || line.length > 420) return true;
  const s = line.trim();
  if (/_next\/image|\.webp\?|w=\d{4,}|og:|twitter:|favicon|width=null|height=null/i.test(s)) return true;
  if (/^!\[|^\[.*\]\(https?:\/\//i.test(s)) return true;
  return false;
}

function looksLikeModelName(name) {
  if (!name || typeof name !== 'string') return false;
  const t = name.replace(/\*+/g, '').replace(/\s+/g, ' ').trim();
  if (t.length < 3 || t.length > 96) return false;
  if (/^(model|pricing|input|output|per|token|features|description|free|paid)$/i.test(t)) return false;
  if (/^\d+[\d.]*$/.test(t)) return false;
  if (!/[a-zA-Z]/.test(t)) return false;
  return true;
}

function validTokenPrice(n) {
  return Number.isFinite(n) && n >= 0.0001 && n <= 1000;
}

const lines = markdown.split('\n');
const rows = [];
const seen = new Set();

for (const line of lines) {
  if (isNoiseLine(line)) continue;

  const parts = line.split('|').map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 3) {
    const modelPart = parts[0].replace(/^[*\s]+|[*\s]+$/g, '');
    const p1 = parts[1].match(/\$\s*([\d.]+)/);
    const p2 = parts[2].match(/\$\s*([\d.]+)/);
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
          notes: 'pipe-table v2',
        });
      }
    }
    continue;
  }

  const m = line.match(/\$\s*([\d.]+)[^\d$]{0,180}\$\s*([\d.]+)/);
  if (!m) continue;
  const inp = parseFloat(m[1]);
  const out = parseFloat(m[2]);
  if (!validTokenPrice(inp) || !validTokenPrice(out)) continue;

  const hint = line.match(
    /(GPT[-\s]?[\w.-]+|Claude[-\s]?[\w.\s]+|Gemini[\s\w.-]+|Grok[\s\w.-]+|Mistral[\s\w.-]+|DeepSeek[\w.-]+|Command[\s\w.-]+|Cohere[\s\w.-]+|o\d[\w.-]*|Ministral[\w.-]+|Nova[\s\w.-]+|text-embedding[\w.-]+)/i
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
    notes: 'line-regex v2',
  });
}

return rows.slice(0, 15).map((r) => ({ json: r }));
