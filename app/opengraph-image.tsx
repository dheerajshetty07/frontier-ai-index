import { ImageResponse } from "next/og";
import { models, scored } from "@/lib/data";
import { LABS } from "@/lib/labs";
import type { LabId } from "@/lib/types";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Frontier AI Index: every frontier model, checked at the source";

/** The dark theme's lab colours; image rendering can't read CSS variables. */
const COLOR: Record<LabId, string> = {"openai": "#2bb894", "anthropic": "#e68f72", "google": "#6ba1ff", "xai": "#f4f5f7", "meta": "#4b78e6", "mistral": "#ffb627", "deepseek": "#35c4e6", "qwen": "#a183f7", "moonshot": "#9aa3b0", "zai": "#c08f62", "minimax": "#f0609c", "cohere": "#a3c454", "sarvam": "#ff6b5e"};

/** The share image is the site's own chart: the best score so far, drawn from live data. */
export default function Image() {
  const points = scored.filter((p) => p.date >= "2025-01-01");
  const t = (d: string) => Date.parse(d), t0 = t(points[0].date), t1 = t(points.at(-1)!.date);
  const values = points.map((p) => p.value), lo = Math.min(...values), hi = Math.max(...values);
  const x = (d: string) => 20 + ((t(d) - t0) / (t1 - t0)) * 1160, y = (v: number) => 300 - ((v - lo) / (hi - lo)) * 280;
  let best = -Infinity, path = "";
  for (const p of points) if (p.value > best) { path += path ? `H${x(p.date)}V${y(p.value)}` : `M${x(p.date)} ${y(p.value)}`; best = p.value; }
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#17181a", color: "#fff", padding: "56px 0 36px" }}>
      <div style={{ display: "flex", flexDirection: "column", padding: "0 64px" }}>
        <div style={{ fontSize: 76, letterSpacing: -2 }}>Frontier AI Index</div>
        <div style={{ fontSize: 34, color: "#a6abb3", marginTop: 12 }}>{`${models.length} models from ${LABS.length} labs, checked at the source`}</div>
      </div>
      <svg width="1200" height="320" viewBox="0 0 1200 320">
        {points.map((p) => <circle key={p.name} cx={x(p.date)} cy={y(p.value)} r="6" fill={COLOR[p.lab]} />)}
        <path d={path} fill="none" stroke="#f1f2f4" strokeOpacity="0.6" strokeWidth="4" />
      </svg>
    </div>,
    size,
  );
}
