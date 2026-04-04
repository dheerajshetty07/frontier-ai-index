"use client";

import { useEffect, useRef } from "react";
import createGlobe from "cobe";
import { cn } from "@/lib/utils";

/**
 * Magic UI–style Globe (cobe WebGL).
 * @see https://magicui.design/docs/components/globe
 *
 * cobe v2 does **not** use `onRender` in options — you must call `globe.update({...})`
 * every frame (requestAnimationFrame). Passing `onRender` is ignored, which caused
 * only marker dots / partial draws without the full rotating sphere.
 */
export function Globe({ className }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const globeRef = useRef<ReturnType<typeof createGlobe> | null>(null);
  const phiRef = useRef(0);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let cancelled = false;

    const stopLoop = () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };

    const tick = () => {
      if (cancelled || !globeRef.current) return;
      const w = container.offsetWidth;
      if (w < 8) {
        rafRef.current = requestAnimationFrame(tick);
        return;
      }
      phiRef.current += 0.005;
      globeRef.current.update({
        phi: phiRef.current,
        theta: 0.3,
        width: w * 2,
        height: w * 2,
      });
      rafRef.current = requestAnimationFrame(tick);
    };

    const init = () => {
      if (cancelled) return;
      const w = container.offsetWidth;
      if (w < 8) return;

      stopLoop();
      globeRef.current?.destroy();
      globeRef.current = null;
      phiRef.current = 0;

      const globe = createGlobe(canvas, {
        devicePixelRatio: 2,
        width: w * 2,
        height: w * 2,
        phi: 0,
        theta: 0.3,
        dark: 1,
        diffuse: 1.2,
        mapSamples: 16000,
        mapBrightness: 6,
        baseColor: [0.3, 0.3, 0.3],
        markerColor: [0.85, 0.85, 0.95],
        glowColor: [0.25, 0.25, 0.35],
        markers: [
          { location: [14.5995, 120.9842], size: 0.03 },
          { location: [19.076, 72.8777], size: 0.1 },
          { location: [23.8103, 90.4125], size: 0.05 },
          { location: [30.0444, 31.2357], size: 0.07 },
          { location: [39.9042, 116.4074], size: 0.08 },
          { location: [-23.5505, -46.6333], size: 0.1 },
          { location: [19.4326, -99.1332], size: 0.1 },
          { location: [40.7128, -74.006], size: 0.1 },
        ],
      });

      globeRef.current = globe;
      canvas.style.opacity = "1";
      rafRef.current = requestAnimationFrame(tick);
    };

    const ro = new ResizeObserver(() => {
      requestAnimationFrame(init);
    });

    ro.observe(container);
    requestAnimationFrame(init);

    return () => {
      cancelled = true;
      stopLoop();
      ro.disconnect();
      globeRef.current?.destroy();
      globeRef.current = null;
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative mx-auto aspect-square w-full max-w-full",
        className
      )}
    >
      <canvas
        ref={canvasRef}
        className="h-full w-full opacity-0 transition-opacity duration-700"
        style={{ width: "100%", height: "100%" }}
      />
    </div>
  );
}
