import { px } from "@/lib/format";

export type Box = { w: number; h: number; top: number; right: number; bottom: number; left: number; phone: boolean };

/** Places a 0 to 1 position inside a chart's plotting area. */
export const place = (b: Box) => ({
  x: (t: number) => px(b.left + t * (b.w - b.left - b.right)),
  y: (t: number) => px(b.h - b.bottom - t * (b.h - b.top - b.bottom)),
});

/** Fingers are less precise than a mouse, so a tap on a phone chart picks the closest dot. */
export function nearest<T>(e: React.MouseEvent<SVGSVGElement>, b: Box, dots: { x: number; y: number; item: T }[]): T | null {
  const r = e.currentTarget.getBoundingClientRect(), k = b.w / r.width;
  const x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
  const [best] = dots.map((d) => ({ d, far: Math.hypot(d.x - x, d.y - y) })).sort((p, q) => p.far - q.far);
  return best && best.far < 32 ? best.d.item : null;
}
