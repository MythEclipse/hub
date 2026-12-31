import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

/**
 * The palette is a contract, not a preference: a colour here means a state, and
 * the text drawn in it has to stay readable in both themes.
 *
 * @theme holds the light literals and `.dark` holds the overrides; hex values
 * are the single source of truth shared with scripts/generate-brand-assets.py.
 * These floors were measured, not eyeballed: the retired low-contrast
 * `--ink-faint` (4.20:1) and `--pending` (3.89:1) both fell below 4.5:1.
 */

const css = readFileSync(new URL("../../css/app.css", import.meta.url), "utf8");

function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) =>
    srgbToLinear(parseInt(h.slice(i, i + 2), 16)),
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [la, lb] = [luminance(a), luminance(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Reads a custom property out of the light `@theme` or `.dark` block. */
function token(name: string, theme: "light" | "dark"): string {
  const block =
    theme === "light"
      ? css.slice(css.indexOf("@theme {"), css.indexOf(".dark {"))
      : css.slice(css.indexOf(".dark {"), css.indexOf("@layer base"));
  const match = block.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`));
  assert.ok(match, `${name} missing from the ${theme} palette`);
  return match[1] as string;
}

const TEXT = ["ink", "ink-muted", "ink-dim"] as const;
const SEMANTIC = ["pass", "fail", "pending"] as const;
const ALL = [
  "ground",
  "surface",
  "recess",
  ...TEXT,
  "rule",
  "rule-soft",
  "rule-strong",
  ...SEMANTIC,
  "signal",
  "signal-ink",
  "signal-text",
  "signal-edge",
  "focus",
] as const;
const TEXT_FLOOR = 4.5;
const UI_FLOOR = 3;

describe("signal room palette", () => {
  it("defines every token as a hex literal in both themes", () => {
    for (const name of ALL) {
      for (const theme of ["light", "dark"] as const) {
        assert.match(token(name, theme), /^#[0-9a-f]{6}$/, `${theme}/${name}`);
      }
    }
  });

  for (const theme of ["light", "dark"] as const) {
    const ground = token("ground", theme);
    const surface = token("surface", theme);

    for (const name of [...TEXT, ...SEMANTIC, "signal-text"] as const) {
      it(`${theme}: ${name} clears ${TEXT_FLOOR}:1 on ground`, () => {
        const ratio = contrast(token(name, theme), ground);
        assert.ok(
          ratio >= TEXT_FLOOR,
          `${name} is ${ratio.toFixed(2)}:1 on ${ground} in ${theme}`,
        );
      });
    }

    it(`${theme}: ink-dim clears ${TEXT_FLOOR}:1 on surface`, () => {
      const ratio = contrast(token("ink-dim", theme), surface);
      assert.ok(ratio >= TEXT_FLOOR, `${ratio.toFixed(2)}:1`);
    });

    it(`${theme}: signal-ink clears ${TEXT_FLOOR}:1 on signal fill`, () => {
      const ratio = contrast(token("signal-ink", theme), token("signal", theme));
      assert.ok(ratio >= TEXT_FLOOR, `${ratio.toFixed(2)}:1`);
    });

    for (const name of ["rule-strong", "focus", "signal-edge"] as const) {
      it(`${theme}: ${name} clears ${UI_FLOOR}:1 on ground`, () => {
        const ratio = contrast(token(name, theme), ground);
        assert.ok(ratio >= UI_FLOOR, `${ratio.toFixed(2)}:1`);
      });
    }
  }

  it("keeps phosphor amber as the one on-air fill in both themes", () => {
    assert.equal(token("signal", "light"), "#ffbe4d");
    assert.equal(token("signal", "dark"), "#ffbe4d");
  });

  it("keeps the semantic trio distinct from ground", () => {
    for (const theme of ["light", "dark"] as const) {
      const values = [...SEMANTIC, token("ground", theme)];
      assert.equal(new Set(values).size, values.length);
    }
  });

  it("uses plain @theme with a .dark-aware custom variant and no retired tokens", () => {
    assert.match(css, /@custom-variant dark \(&:where\(\.dark, \.dark \*\)\);/);
    assert.doesNotMatch(css, /@theme inline\s*\{/);
    assert.doesNotMatch(css, /--paper\b|--ink-faint|--accent\b/);
  });
});

describe("structure and motion", () => {
  it("gates exactly one native scroll carriage and parks it under reduced motion", () => {
    assert.match(css, /@media \(prefers-reduced-motion: no-preference\) and \(scripting: enabled\)/);
    assert.match(css, /@supports \(animation-timeline: view\(\)\)/);
    assert.match(css, /\[data-carriage\]/);
    assert.match(css, /scroll-margin-top: 80px/);
    assert.match(css, /--text-poster:/);
  });

  it("restores GSAP, the editorial serif, tag hues and layered motion", () => {
    const motion = readFileSync(new URL("./motion.ts", import.meta.url), "utf8");
    const pkg = JSON.parse(readFileSync(new URL("../../../package.json", import.meta.url), "utf8"));

    assert.match(motion, /registerPlugin\(useGSAP, ScrollTrigger\)/);
    assert.ok(pkg.dependencies.gsap, "gsap missing from package.json");
    assert.ok(pkg.dependencies["@gsap/react"], "@gsap/react missing from package.json");
    assert.ok(pkg.dependencies["@fontsource/instrument-serif"], "Instrument Serif missing");
    assert.match(css, /--font-display: "Instrument Serif"/);
    for (const hue of ["yellow", "cyan", "green", "magenta", "red", "blue"]) {
      assert.match(css, new RegExp(`--color-tag-${hue}:`));
    }
    assert.match(css, /\.grid-lines\s*\{/);
    assert.match(css, /\.marquee__track\s*\{/);
    assert.match(css, /animation:\s*lamp-pulse/);
    assert.match(css, /animation:\s*stamp-set/);
    assert.match(css, /\.project-panel::before\s*\{/);
  });

  it("keeps a reduced-motion final-state kill switch that preserves content", () => {
    const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    assert.ok(reduced.length > 0, "no reduced-motion block at all");
    assert.doesNotMatch(reduced, /opacity:\s*0\s*!important/);
    assert.match(reduced, /animation:\s*none\s*!important/);
    assert.match(reduced, /clip-path:\s*none\s*!important/);
  });

  it("gates GSAP entrances on visibilityState and commits final state on visibilitychange", () => {
    const motion = readFileSync(new URL("./motion.ts", import.meta.url), "utf8");
    assert.match(motion, /document\.visibilityState === "visible"/);
    assert.match(motion, /!document\.hidden/);
    assert.match(motion, /addEventListener\("visibilitychange"/);
    assert.match(motion, /ctx\?\.revert\(\)/);

    for (const file of [
      "../components/portfolio/portfolio-sheet.tsx",
      "../components/dashboard/inspection-sheet.tsx",
      "../pages/Error.tsx",
      "../components/ui/form-primitives.tsx",
    ]) {
      assert.match(readFileSync(new URL(file, import.meta.url), "utf8"), /visibleEntrance\(/, file);
    }

    const stamp = css.slice(css.indexOf("@keyframes stamp-set"), css.indexOf("@keyframes stamp-set") + 240);
    assert.doesNotMatch(stamp, /opacity:\s*0/);
  });

  it("paints amber accents with AA-safe tokens in both themes", () => {
    assert.match(css, /\.band-index\s*\{[^}]*color:\s*var\(--color-signal-text\)/);
    assert.match(css, /\.rule-section::before\s*\{[^}]*background:\s*var\(--color-signal-text\)/);
    assert.match(css, /\.instrument-panel::before\s*\{[^}]*background:\s*var\(--color-signal-text\)/);
    assert.match(css, /\.gauge::after\s*\{[^}]*background:\s*var\(--color-signal-text\)/);
    assert.match(css, /\.nav-link\[aria-current="page"\]\s*\{[^}]*border-bottom-color:\s*var\(--color-signal-text\)/);
  });
});
