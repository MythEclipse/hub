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

      // Hairline baseline: the reference the signal is read against.
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = getComputedStyle(canvas).color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.lineWidth = 1.5;
      ctx.lineJoin = "round";
      ctx.beginPath();

      const amp = height * 0.28;
      for (let x = 0; x <= width; x += 2) {
        const u = x / width;
        // A wave that starts quiet at the edges and carries a slow beat.
        const envelope = Math.sin(Math.PI * u) ** 0.6;
        const carrier =
          Math.sin(u * Math.PI * 7 + phase) * 0.62 +
          Math.sin(u * Math.PI * 13 - phase * 0.7) * 0.26 +
          Math.sin(u * Math.PI * 3 + phase * 0.4) * 0.12;
        const y = height / 2 + carrier * amp * envelope;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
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
