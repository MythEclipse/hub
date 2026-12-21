import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * One GSAP registration for the whole app.
 *
 * Plugins register once at module load; every animation component imports
 * `gsap`, `ScrollTrigger` and `useGSAP` from here so no file can forget to
 * register or register twice. `useGSAP` reverts the context (tweens, inline
 * styles, ScrollTriggers) on unmount, which matters under React StrictMode:
 * effects run twice in development and a hand-rolled cleanup is easy to miss.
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

/** Matches the CSS gate in styles.css so JS and CSS agree on "motion allowed". */
export const MOTION_QUERY = "(prefers-reduced-motion: no-preference)";
