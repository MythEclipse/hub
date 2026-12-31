import { useEffect, useRef } from "react";
import { cn } from "#/lib/cn";
import { TONE_TEXT, type Tone } from "#/lib/tone";

const STEP = 3;

/**
 * A live oscilloscope trace, drawn on a canvas inside the instrument panel.
 *
 * Decorative — aria-hidden and no text — but it is the page's proof of life:
 * the trace moves while the machine answers. It reads its colour from the
 * element's `color` (set by the tone class), stays crisp on retina displays,
 * pauses when scrolled out of view, and draws a single static frame when the
 * visitor asked for reduced motion.
 */
export function SignalScope({ tone, className }: { tone: Tone; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = motionQuery.matches;
    let width = 0;
    let height = 0;
    let raf = 0;
    let phase = 0;
    let visible = true;

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      const color = getComputedStyle(canvas).color;
      const midY = Math.round(height / 2 / STEP) * STEP;

      // Dotted pixel baseline: the reference the signal is read against.
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = color;
      for (let x = 0; x < width; x += STEP * 2) {
        ctx.fillRect(x, midY, STEP, Math.max(1, STEP - 1));
      }
      ctx.globalAlpha = 1;

      const amp = height * 0.28;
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

      // Bright leading pixel cursor at the active edge of the trace.
      ctx.globalAlpha = 0.9;
      ctx.fillRect(Math.floor(width / STEP) * STEP - STEP, prevY - 1, STEP, STEP + 2);
      ctx.globalAlpha = 1;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(STEP, rect.width);
      height = Math.max(STEP, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    };

    const loop = () => {
      phase += 0.045;
      draw();
      if (!reduced && visible) raf = requestAnimationFrame(loop);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry?.isIntersecting ?? true;
        cancelAnimationFrame(raf);
        if (visible && !reduced) raf = requestAnimationFrame(loop);
      },
      { threshold: 0.05 },
    );

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    observer.observe(canvas);

    const themeObserver = new MutationObserver(draw);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const onMotionChange = () => {
      reduced = motionQuery.matches;
      cancelAnimationFrame(raf);
      if (!reduced && visible) raf = requestAnimationFrame(loop);
      else draw();
    };
    motionQuery.addEventListener("change", onMotionChange);

    resize();
    if (!reduced) raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      resizeObserver.disconnect();
      themeObserver.disconnect();
      motionQuery.removeEventListener("change", onMotionChange);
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
