"""One-off: sync data/companies_rows.csv Top_Models + Cost_of_Top_Products from 2026-03-25 refresh."""
import csv
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]  # .../backend/sql/updates -> project root
CSV_PATH = ROOT / "data" / "companies_rows.csv"

PATCH = {
    1: (
        "GPT-5.4, GPT-5.4 mini, GPT-5.4 nano, GPT-realtime-1.5, GPT-image-1.5, Sora-2, o-series reasoning, Codex",
        "API (GPT-5.4 flagship, std tier, <270k ctx): ~$2.50/1M input, $15/1M output; cached input $0.25/1M; mini $0.75/$4.50; nano $0.20/$1.25. ChatGPT Plus ~$20/mo; Pro ~$200/mo — see openai.com/api/pricing & chatgpt pricing.",
    ),
    2: (
        "Claude Opus 4.6, Claude Sonnet 4.6, Claude Haiku 4.5, Claude Code, computer use",
        "API (per 1M tok): Opus 4.6 $5 in / $25 out; Sonnet 4.6 $3 / $15; Haiku 4.5 $1 / $5; prompt caching (5m TTL) write/read rates apply. Consumer: Pro ~$20/mo; Max from ~$100/mo — claude.com/pricing.",
    ),
    3: (
        "Gemini 3.1 Pro Preview, Gemini 3 Flash Preview, Gemini 3.1 Flash-Lite Preview, Gemini 3 Pro Image, Gemini 2.5 Pro/Flash, Veo 3.1, Imagen 4, Gemma 3, AlphaFold 3",
        "Gemini Developer API: e.g. Gemini 3.1 Pro Preview paid tier ~$2/$12 per 1M in/out (≤200k ctx; higher for long prompts); Flash-Lite & 2.5 tiers lower — full tables at ai.google.dev/gemini-api/docs/pricing. Vertex AI may differ.",
    ),
    4: (
        "Grok 4.20 (reasoning & non-reasoning), Grok 4.1 Fast (reasoning & non-reasoning), voice & Imagine APIs",
        "API (~per 1M tok): Grok 4.20 text $2 in / $6 out (2M ctx); Grok 4.1 Fast $0.20 / $0.50. X Premium+/Grok consumer plans separate — x.ai/api & docs.x.ai.",
    ),
    5: (
        "Llama 4 family (multimodal MoE), Llama 3.3, Llama Guard / Prompt Guard, Meta AI assistant stack",
        "Open weights (no list API fee from Meta); partner cloud inference pricing varies by host (Azure, AWS, etc.). Consumer Meta AI bundled in apps — see ai.meta.com.",
    ),
    6: (
        "Jamba Reasoning family, Jamba Large / Mini, enterprise Studio routes",
        "SaaS/API via AI21 Studio — per-token pricing tiered by model; verify current $/1M at ai21.com & console (subject to change).",
    ),
    7: (
        "Mistral Large 3, Mistral Medium 3, Ministral 3 family, Codestral, Pixtral multimodal",
        "La Chat Pro/Team subscriptions + API platform (La Plateforme) per-token tiers — verify live rates in Mistral console; flagship Large 3 / Codestral stack for code.",
    ),
    8: (
        "Command R+ (08-2024 and prior), Embed, Rerank, Aya Expanse, North platform",
        "Legacy Command lines (FAQ): e.g. Command R+ 08-2024 ~$2.50/1M in & $10/1M out; older Command R/R+ variants differ — cohere.com/pricing & docs. North/Compass enterprise quotes.",
    ),
    9: (
        "DeepSeek-V3.2 (API: deepseek-chat non-thinking, deepseek-reasoner thinking), DeepSeek-Coder lineage",
        "API (per 1M): cache miss in ~$0.28, cache hit in ~$0.028, out ~$0.42 — api-docs.deepseek.com/quick_start/pricing. APP/WEB SKUs may differ from API.",
    ),
    10: (
        "Kimi k2 / k1.5+ reasoning lines, Kimi VL multimodal, long-context agent products",
        "API & consumer pricing published on moonshot.cn / Moonshot Open Platform — verify CNY/USD tiers; long-context billing may include cache fees.",
    ),
    11: (
        "Qwen3 / Qwen2.5 families, Qwen-VL, Tongyi, open-weights + DashScope API",
        "DashScope / Alibaba Cloud model studio per-token pricing — regional; check alibabacloud.com & model cards for current $/1M.",
    ),
    12: (
        "Doubao / 云雀, Seed 1.5–2 era multimodal, Jimeng / video, coding agents (MarsCode)",
        "Volcano Engine / Doubao token billing — PRC list pricing; export SKUs may differ. Verify console.volcengine.com.",
    ),
    13: (
        "Hunyuan-T1 / Hunyuan 3 era MoE, Yuanbao assistant, WeChat integration",
        "Tencent Cloud Hunyuan API & Yuanbao bundles — CNY-heavy; enterprise contact pricing.",
    ),
    14: (
        "ERNIE 5.x / X1 reasoning lines, ERNIE Speed/Lite, PaddlePaddle, Apollo AD stack",
        "Qianfan / Baidu AI Cloud token pricing for ERNIE — verify yiyan.baidu.com & enterprise quotes.",
    ),
    15: (
        "Yi-Large / Yi-VL multimodal, open Yi checkpoints, enterprise fine-tunes",
        "01.AI API list pricing — check platform.01.ai; competitive vs global frontier on CN-friendly routes.",
    ),
    16: (
        "GLM-4.5 / GLM-4 era, CodeGeeX, Z.ai coding tools, bilingual R&D stack",
        "BigModel.cn / Zhipu API tiers in CNY; international cards may differ — zhipuai.cn.",
    ),
    17: (
        "MiniMax-M2 / speech-01 / video-01 lines, Hailuo video, agent APIs",
        "API for text/speech/video billed separately — minimax.io / Volcano partner listings; verify token vs second-based audio.",
    ),
    18: (
        "Baichuan 4 era, domain-tuned medical & scientific models",
        "Baichuan Open Platform pricing — baichuan-ai.com; medical/enterprise contracts common.",
    ),
    19: (
        "EvoVLM / EvoLLM (JP), Continuous Thought Machine (CTM) research",
        "Research-first; commercial API limited — contact sakana.ai for evaluation pricing.",
    ),
    20: (
        "HyperCLOVA X / THINK, CLOVA X assistant, Korean-first multimodal",
        "Naver Cloud & Clova billing — KRW list; enterprise & public sector common.",
    ),
    21: (
        "Sarvam-2.x Indic LLMs, OpenHathi, Bulbul voice, speech-first stack",
        "API usage-based pricing for Indic languages — sarvam.ai; often among lowest $/1M in India region.",
    ),
    22: (
        "Copilot (Microsoft 365), Azure OpenAI Service (frontier GPT-5.x family when available in region), Phi / small models, GitHub Copilot",
        "Copilot Pro consumer ~$20/mo; Azure OpenAI billed per model deployment & token — see azure.microsoft.com/pricing/details/cognitive-services/openai-service/ (matches OpenAI list where applicable).",
    ),
    23: (
        "Amazon Nova 2 Pro/Lite/Sonic, Bedrock model catalog (incl. third-party), Titan embeddings",
        "Amazon Bedrock on-demand per 1M tokens by model — aws.amazon.com/bedrock/pricing; Trainium/Inferentium infra separate.",
    ),
    24: (
        "Nemotron flagship, Cosmos world models, ACE digital humans, NIM microservices",
        "NVIDIA AI Enterprise / NIM packaging; developer API rates vary — developer.nvidia.com & NVIDIA Build.",
    ),
    25: (
        "DBRX-class MoE, Mosaic AI foundation routes, Agent Bricks",
        "Mosaic AI / Databricks model serving tied to DBU consumption — databricks.com/product/pricing; list API $/1M varies by deployment.",
    ),
    26: (
        "Sonar Pro / Sonar Reasoning, pplx-online research models, Comet browser stack",
        "Pro ~$20/mo consumer; API per-token Sonar lines — docs.perplexity.ai/pricing; verify latest $/1M for search-augmented calls.",
    ),
    27: (
        "π0.6 / π0.5 VLA robotics, Hi Robot, open-weight π0 releases",
        "Robotics API / licensing — contact sales; not mass-market token API.",
    ),
    28: (
        "Figure 03 / Figure 02 humanoid stack, Helix VLA, BMW/Ford pilots",
        "Enterprise robotics contracts; subscription N/A for consumers — figure.ai.",
    ),
    29: (
        "RFM-1 robotics foundation, warehouse automation brains",
        "Per-site / per-robot enterprise SaaS — covariant.ai.",
    ),
    30: (
        "Skild Brain generalist robotic policy",
        "Developer preview / OEM licensing — skild.ai.",
    ),
    31: (
        "LTM-2 class long-context code models, superhuman coding agents",
        "Private beta / enterprise — magic.dev; no public token list price.",
    ),
    32: (
        "V7 image, v6.x lineage, video expansion, Niji aesthetic models",
        "Subscription tiers ~$10–$60/mo; limited API beta — midjourney.com.",
    ),
    33: (
        "Gen-4 / Gen-4 Turbo video, Gen-3 Alpha, world-model research",
        "Credit-based video plans + API — runwayml.com/pricing; per-second video API for developers.",
    ),
    34: (
        "Stable Diffusion 3.5 / SDXL lineage, Stable LM 2, audio & code experiments",
        "Stability API credits & membership — stability.ai; open-weights free, hosted inference metered.",
    ),
}


def main() -> None:
    rows = list(csv.DictReader(CSV_PATH.open(newline="", encoding="utf-8")))
    fieldnames = list(rows[0].keys())
    for r in rows:
        cid = int(r["id"])
        if cid in PATCH:
            tm, cp = PATCH[cid]
            r["Top_Models"] = tm
            r["Cost_of_Top_Products"] = cp
    with CSV_PATH.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames, quoting=csv.QUOTE_MINIMAL)
        w.writeheader()
        w.writerows(rows)
    print(f"Updated {CSV_PATH}")


if __name__ == "__main__":
    main()
