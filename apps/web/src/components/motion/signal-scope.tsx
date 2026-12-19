import { useEffect, useRef } from "react";
import { cn } from "#/lib/cn";

/**
 * A live oscilloscope trace, drawn on a canvas behind the hero monitor.
 *
 * Decorative — aria-hidden and no text — but it is the page's proof of life:
 * the trace moves while the machine answers. It reads its colour from the
 * element's `color` (set by the tone class), stays crisp on retina displays,
 * pauses when scrolled out of view, and draws a single static frame when the
 * visitor asked for reduced motion.
 */
export function SignalScope({
  tone,
  className,
}: {
  tone: "pass" | "pending" | "fail" | "none";
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let width = 0;
    let height = 0;
    let raf = 0;
    let phase = 0;
    let visible = true;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      const color = getComputedStyle(canvas).color;
      const step = 3;
      const midY = Math.round(height / 2 / step) * step;

      // Dotted pixel baseline: the reference the signal is read against.
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = color;
      for (let x = 0; x < width; x += step * 2) {
        ctx.fillRect(x, midY, step, Math.max(1, step - 1));
      }
      ctx.globalAlpha = 1;

      const amp = height * 0.28;
      let prevY = midY;
      for (let x = 0; x <= width; x += step) {
        const u = x / width;
        // A wave that starts quiet at the edges and carries a slow beat.
        const envelope = Math.sin(Math.PI * u) ** 0.6;
        const carrier =
          Math.sin(u * Math.PI * 7 + phase) * 0.62 +
          Math.sin(u * Math.PI * 13 - phase * 0.7) * 0.26 +
          Math.sin(u * Math.PI * 3 + phase * 0.4) * 0.12;
        const y =
          Math.round((height / 2 + carrier * amp * envelope) / step) * step;

        const lo = Math.min(prevY, y);
        const hi = Math.max(prevY, y);
        for (let yy = lo; yy <= hi; yy += step) {
          ctx.fillRect(x, yy, step, step);
        }
        prevY = y;
      }

      // Bright leading pixel cursor at the active edge of the trace.
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = "var(--accent, #c9f74f)";
      if (ctx.fillStyle.startsWith("var")) ctx.fillStyle = color;
      ctx.fillRect(
        Math.floor(width / step) * step - step,
        prevY - 1,
        step,
        step + 2,
      );
      ctx.globalAlpha = 1;
    };

    const loop = () => {
      phase += 0.045;
      draw();
      if (!reduced && visible) raf = requestAnimationFrame(loop);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry?.isIntersecting ?? true;
        if (visible && !reduced) {
          cancelAnimationFrame(raf);
          raf = requestAnimationFrame(loop);
        }
      },
      { threshold: 0.05 },
    );

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    observer.observe(canvas);
    resize();
    if (!reduced) raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      resizeObserver.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={ref}
      className={cn(
        "block h-full w-full",
        {
          pass: "text-pass",
          pending: "text-pending",
          fail: "text-fail",
          none: "text-ink-faint",
        }[tone],
        className,
      )}
    />
  );
}
