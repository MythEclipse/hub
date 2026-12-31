import { useEffect, useRef } from "react";
import { cn } from "#/lib/cn";
import { TONE_TEXT, type Tone } from "#/lib/tone";

const STEP = 3;

/**
 * One static, 3px pixel-quantized CRT frame.
 *
 * Decorative instrument art, not an animation: liveliness on the sheet comes
 * from the 15-second readings, so reduced motion receives the identical
 * finished frame. DPR scaling, resize and class changes redraw the same frame
 * with the current semantic tone colour — no `requestAnimationFrame` loop.
 */
export function SignalScope({ tone, className }: { tone: Tone; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(STEP, rect.width);
      const height = Math.max(STEP, rect.height);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const color = getComputedStyle(canvas).color;
      const midY = Math.round(height / 2 / STEP) * STEP;
      const amp = height * 0.28;
      const phase = 0;

      ctx.fillStyle = color;

      // Dotted pixel baseline: the reference the trace is read against.
      ctx.globalAlpha = 0.3;
      for (let x = 0; x < width; x += STEP * 2) {
        ctx.fillRect(x, midY, STEP, Math.max(1, STEP - 1));
      }
      ctx.globalAlpha = 1;

      let prevY = midY;
      for (let x = 0; x <= width; x += STEP) {
        const u = x / width;
        const envelope = Math.sin(Math.PI * u) ** 0.6;
        const carrier =
          Math.sin(u * Math.PI * 7 + phase) * 0.62 +
          Math.sin(u * Math.PI * 13 - phase * 0.7) * 0.26 +
          Math.sin(u * Math.PI * 3 + phase * 0.4) * 0.12;
        const y = Math.round((height / 2 + carrier * amp * envelope) / STEP) * STEP;

        for (let yy = Math.min(prevY, y); yy <= Math.max(prevY, y); yy += STEP) {
          ctx.fillRect(x, yy, STEP, STEP);
        }
        prevY = y;
      }

      // Fixed leading cursor at the active edge of the trace.
      ctx.globalAlpha = 0.9;
      ctx.fillRect(Math.floor(width / STEP) * STEP - STEP, prevY - 1, STEP, STEP + 2);
      ctx.globalAlpha = 1;
    };

    draw();
    const resizeObserver = new ResizeObserver(draw);
    resizeObserver.observe(canvas);
    const themeObserver = new MutationObserver(draw);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    motionQuery.addEventListener("change", draw);

    return () => {
      resizeObserver.disconnect();
      themeObserver.disconnect();
      motionQuery.removeEventListener("change", draw);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={cn("block h-full w-full", TONE_TEXT[tone], className)}
    />
  );
}
