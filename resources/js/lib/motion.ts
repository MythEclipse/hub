import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * One GSAP registration for the whole app.
 *
 * Plugins register once at module load; every animation component imports
 * `gsap`, `ScrollTrigger` and `useGSAP` from here so no file can forget to
 * register or register twice. `useGSAP` reverts the context (tweens, inline
 * styles, ScrollTriggers) on unmount, which matters under React StrictMode.
 */
if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP, ScrollTrigger);
}

export { gsap, ScrollTrigger, useGSAP };

/** The single easing vocabulary for authored motion. */
export const EASE = {
  out: "power3.out",
  inOut: "power2.inOut",
  soft: "power2.out",
} as const;

/** Matches the CSS gate so JS and CSS agree on "motion allowed". */
export const MOTION_QUERY = "(prefers-reduced-motion: no-preference)";

/** Wide-screen gate for the pinned horizontal work ledger. */
export const LEDGER_QUERY = "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";

function isDocumentVisible(): boolean {
  return (
    typeof document !== "undefined" && document.visibilityState === "visible" && !document.hidden
  );
}

/**
 * GSAP `from()` tweens write their hidden start state immediately, but need
 * requestAnimationFrame to reach the end. A hidden or background tab pauses
 * rAF, so an entrance created there freezes content at `opacity: 0` until the
 * tab is foregrounded. Only build entrances while visible; on any visibility
 * change, revert/commit an in-flight entrance to its natural final state so
 * content is immediately readable without waiting for a frame.
 */
export function visibleEntrance(scope: Element | null | undefined, build: () => void): () => void {
  if (typeof document === "undefined") return () => {};
  let ctx: gsap.Context | null = null;

  const commit = () => {
    ctx?.revert();
    ctx = null;
  };

  const onVisibilityChange = () => {
    if (!isDocumentVisible() || ctx) commit();
  };

  document.addEventListener("visibilitychange", onVisibilityChange);

  if (isDocumentVisible()) {
    ctx = gsap.context(build, scope ?? undefined);
    if (!isDocumentVisible()) commit();
  }

  return () => {
    document.removeEventListener("visibilitychange", onVisibilityChange);
    commit();
  };
}
