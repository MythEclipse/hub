---
version: alpha
name: Signal Room
description: Blue-slate instrument enclosure, Instrument Serif editorial voice, phosphor amber on air, GSAP choreography and one native scroll carriage.
colors:
  ground: "#0e1722"
  surface: "#16212f"
  recess: "#09111a"
  primary: "#edf2f7"
  secondary: "#a9b8c9"
  muted: "#8495a9"
  border: "#2d3e52"
  border-strong: "#5a708c"
  pass: "#6ee0a8"
  fail: "#ff7d6e"
  pending: "#8ab8ff"
  accent: "#ffbe4d"
  on-accent: "#101924"
  accent-text: "#ffcc6b"
  focus: "#ffcc6b"
typography:
  display:
    fontFamily: Instrument Serif
    fontSize: 8.6rem
    fontWeight: 400
    lineHeight: 0.84
    letterSpacing: "-0.02em"
  poster:
    fontFamily: Geist Mono Variable
    fontSize: 8.5rem
    fontWeight: 500
    lineHeight: 0.9
    letterSpacing: "-0.06em"
  h2:
    fontFamily: Instrument Serif
    fontSize: 4.2rem
    fontWeight: 400
    lineHeight: 0.95
    letterSpacing: "-0.02em"
  h3:
    fontFamily: Instrument Serif
    fontSize: 2.9rem
    fontWeight: 400
    lineHeight: 0.95
    letterSpacing: "-0.01em"
  body-md:
    fontFamily: Geist Variable
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.6
  row:
    fontFamily: Geist Mono Variable
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.5
  label-caps:
    fontFamily: Geist Mono Variable
    fontSize: 11px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0.10em"
rounded:
  none: 0px
  stamp: 2px
  control: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  xxl: 32px
  section: 64px
  max: 128px
components:
  cta:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.signal-ink}"
    border: "2px {colors.signal-edge}"
    rounded: "0px"
    padding: 12px
  nav-link:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.secondary}"
    padding: 12px
  focus-ring:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.focus}"
    padding: 0
  field-label:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.muted}"
    padding: 0
  crt-well:
    backgroundColor: "{colors.recess}"
    textColor: "{colors.primary}"
    padding: 12px
  hairline-cells:
    backgroundColor: "{colors.border}"
    textColor: "{colors.primary}"
    padding: 1px
  gauge-track:
    backgroundColor: "{colors.border-strong}"
    textColor: "{colors.primary}"
    padding: 0
  status-verified:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.pass}"
    padding: 0
  status-fault:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.fail}"
    padding: 0
  no-data:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.pending}"
    padding: 4px
  stamp:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.accent-text}"
    rounded: "{rounded.stamp}"
    padding: 8px
---

## Overview

The Signal Room is the front panel of a machine that is running right now. A
recruiter arrives, reads one thesis and a live `healthy/total` reading, and can
reach the owner in one action. The frontend values are the six decisions below;
frontmatter tokens describe the dark default, with the light inversion in the
color table.

**1. Business + first action.** Recruiter replies. One primary CTA on the first
screen: `mailto:superaseph@gmail.com` labelled `Email Asep` (active verb,
id/en). The dashboard link moves to header nav and inline evidence, never a
competing amber pill. The first viewport shows the name, one-sentence thesis,
the mail CTA, and a live `healthy/total` from `host1760805970`.

**2. Typefaces by role.** Three faces, all self-hosted. `Instrument Serif` is
the editorial voice (three-line masked hero name, section and project titles,
italic footer wordmark). `Geist Variable` carries prose and buttons. `Geist
Mono Variable` carries every label, figure, timestamp, unit name, status word,
poster readout. Poster numeral `clamp(4.5rem, 2rem + 10vw, 8.5rem)` at `0.9` /
`-0.06em` / Mono 500; display `clamp(3.6rem, 9vw, 8.6rem)` at `0.84` /
`-0.02em` / Serif 400; h2 `clamp(2.2rem, 4.6vw, 4.2rem)`; h3
`clamp(1.9rem, 3.2vw, 2.9rem)`; lead `clamp(1.0625rem, 1rem + 0.4vw, 1.25rem)` /
`1.5`; body `15px/1.6` at `68ch`; row `13px`; label `11px` / `+0.10em` / Mono 600
uppercase. **11px hard floor.**
Spacing base 4px: `4/8/12/16/24/32/48/64/96/128`; gutter
`clamp(20px, 4vw, 56px)`; max-width `1320px`; section-y
`clamp(64px, 8vw, 128px)`; control height `48px` (44px touch minimum).

**3. Colors with jobs (5).** Blue-slate ground `#0e1722` / `#eef1f5` (enclosure,
not void, not cream); ink `#edf2f7` / `#101924` (all words + 2px spine);
phosphor amber `#ffbe4d` (**on air only**: live lamp, current-row carriage,
primary contact CTA fill with dark ink on it, changed-telemetry underline);
pass green `#6ee0a8` / `#146b43` (verified reading / Live link); fail coral
`#ff7d6e` / `#b02b22` (fault / `API unreachable`). Pending blue `#8ab8ff` /
`#2b589c` is the third state reading (waiting, never decoration). **Amber never
paints a status; status never paints an action.** Six fixed project identity
hues (`--color-tag-*`) mark the work panels and ticker dots, distinct from the
semantic trio.

**4. Layered GSAP motion + one native carriage.** `@gsap/react` and `gsap`
(plus `ScrollTrigger`) drive the console's choreography, registered once in
`resources/js/lib/motion.ts`: a boot timeline lifts the masked serif name lines
in reading order and wipes the hero instrument in; `[data-reveal]` section
headlines arrive once on scroll; the work ledger pins and translates
horizontally on wide screens with a live `01→05` index and amber progress rail;
the header hides on scroll down and returns up; changed 15s telemetry figures
and newly inserted service rows animate via `useValueChange` / `useNewRows`.
A live `SignalScope` canvas trace (`requestAnimationFrame`, paused off-screen),
`Marquee` ticker, `lamp-pulse`, `stamp-set` and tactile hover/press states give
the room its background hum. The 3px amber calibration carriage still travels
the 2px spine on `scroll(root block)` gated on `@media
(prefers-reduced-motion: no-preference) and (scripting: enabled)` and
`@supports (animation-timeline: view()) and (order: sibling-index())`.
Every GSAP scene lives in `gsap.matchMedia()` under `MOTION_QUERY` with
`mm.revert()` cleanup; reduced motion or unsupported engines show the complete
static layout in its final state.

**5. Section order + counts.** Portfolio, 7 bands: ① static 64px header with
GSAP direction-aware hide → ② evidence header (three-line serif name, thesis,
mail CTA, 7:5 `HeroMonitor` with poster `healthy/total`, live CRT scope, stamp)
→ ③ `Marquee` ticker → ④ claim ledger (5 projects as `ProjectPanel` cards on a
pinned horizontal track, 2-col grid below 1024px) → ⑤ open router access (3
fields + curl `<pre>`) → ⑥ profile (3 paragraphs, 2 columns) → ⑦ contact band
+ clipped italic wordmark footer. Dashboard, 4 bands: ① poster verdict +
verdict word → ② 3 threshold gauges (CPU/RAM/DISK) + 3 router readouts → ③
service ledger (29 live systemd units, grouped daemon / timer-oneshot) → ④
compact footer. Error: status code + CRT art + 2 next actions. Elsewhere: 2
languages, 1 primary action, 3 node + 3 router readings, 0 invented
stats/logos/reviews.

**6. Missing owner facts (ask, never invent).** Target role/seniority,
availability and timezone for the CTA; confirmation that project hostnames are
live at deploy time and which one leads the evidence row; whether the published
router key may remain public and its quota/rotation terms; CV PDF decision;
whether "Teknik Informatika student" is still current. Contact values are
already confirmed in `resources/js/lib/i18n/{en,id}.ts`.

### Studied mechanisms (closed set)

Three different examples from the `web-design` v6.1.0 study set were borrowed
from, then closed: no layout skeleton, palette, font pairing, section order or
copy came from any of them.

| Source | Borrowed mechanism | Explicitly not carried over |
|---|---|---|
| `evenkeel.md` (accounting firm) | One continuous vertical rule as the page spine (~336px from container left at 1440px); headings and ledger rows hang on it instead of cards on a uniform grid. | Single grotesque type system, sentence case, red accent, month ruler, 3D sphere. |
| `vernis.md` (near-black car detailing studio) | Measured proof as the primary content form: reading rows (label, bar/gauge, value with unit), stated with figures and dated checks rather than adjectives. | Near-black + deep-green grounds, wide wordmark, square-everything radius, sheen loop. |
| `hundred.md` (Pilates studio) | Travelling carriage on a rail: one filled marker moves with scroll to mark whatever is current, adapted to the spine. | Coral frame, 22px radii, all other scroll scenes. |

### Surface mode per page

| Page | Mode | First-viewport posture |
|---|---|---|
| Portfolio (`/id`, `/en`) | Persuade | Expressive, one thesis, one unmistakable email action; no 100vh hero. |
| Dashboard (`/id/dashboard`, `/en/dashboard`) | Operate | Opens straight into the verdict at poster scale; dense, quiet, scannable. |
| Error | Operate — recovery | Top-aligned on the same spine inside `SiteHeader`; status code + two next actions. |

## Colors

CSS is plain `@theme` with light literals at root and `.dark` overrides;
`@custom-variant dark (&:where(.dark, .dark *));` makes the toggle live. Hex
literals stay the single source of truth with `scripts/generate-brand-assets.py`
and `palette.test.ts`.

| Token | Light hex · OKLCH | Dark hex · OKLCH | Job |
|---|---|---|---|
| `--color-ground` | `#eef1f5` · `oklch(0.957 0.006 255.5)` | `#0e1722` · `oklch(0.202 0.026 253.9)` | Page ground / blueprint stock; never pure `#000` |
| `--color-surface` | `#ffffff` · `oklch(1 0 0)` | `#16212f` · `oklch(0.244 0.031 254.8)` | One step up: CRT bezel, `<pre>` well, raised band |
| `--color-recess` | `#dfe6ee` · `oklch(0.922 0.013 251.6)` | `#09111a` · `oklch(0.174 0.022 251.9)` | Instrument recess / terminal well / closing band |
| `--color-ink` | `#101924` · `oklch(0.210 0.026 253.9)` | `#edf2f7` · `oklch(0.959 0.009 247.9)` | Primary type, 2px spine, light CTA border |
| `--color-ink-muted` | `#3f5064` · `oklch(0.425 0.040 252.8)` | `#a9b8c9` · `oklch(0.776 0.029 251.5)` | Prose, secondary copy |
| `--color-ink-dim` | `#55677d` · `oklch(0.507 0.041 253.7)` | `#8495a9` · `oklch(0.663 0.036 252.6)` | Field labels, timestamps, denominators; ≥4.5:1 floor |
| `--color-rule` | `#b9c6d4` · `oklch(0.821 0.024 250.1)` | `#2d3e52` · `oklch(0.358 0.041 252.9)` | 2px section rules, continuous spine |
| `--color-rule-soft` | `#d7e0ea` · `oklch(0.903 0.017 250.9)` | `#202e40` · `oklch(0.297 0.038 255.0)` | 1px row dividers |
| `--color-rule-strong` | `#6f839b` · `oklch(0.603 0.044 253.2)` | `#5a708c` · `oklch(0.538 0.051 254.7)` | ≥3:1 control borders, 80% gauge tick, dashed NO DATA |
| `--color-pass` | `#146b43` · `oklch(0.468 0.102 157.6)` | `#6ee0a8` · `oklch(0.825 0.132 160.1)` | Verified / running / Live link |
| `--color-fail` | `#b02b22` · `oklch(0.500 0.171 28.7)` | `#ff7d6e` · `oklch(0.737 0.161 28.3)` | Fault / unreachable / 404 status |
| `--color-pending` | `#2b589c` · `oklch(0.465 0.121 258.6)` | `#8ab8ff` · `oklch(0.778 0.114 258.9)` | Degraded / queued / `NO DATA` word (cool, never green) |
| `--color-signal` | `#ffbe4d` · `oklch(0.842 0.146 78.0)` | `#ffbe4d` · `oklch(0.842 0.146 78.0)` | Fill only: live lamp, carriage, contact CTA |
| `--color-signal-ink` | `#101924` · `oklch(0.210 0.026 253.9)` | `#101924` · `oklch(0.210 0.026 253.9)` | Type on `--color-signal` |
| `--color-signal-text` | `#7a4a00` · `oklch(0.454 0.100 68.1)` | `#ffcc6b` · `oklch(0.871 0.128 81.8)` | Amber used as text / inline rule: active nav, band index and spine notch, ticker frame, live instrument edge, threshold tick, dashboard numerator |
| `--color-signal-edge` | `#101924` · `oklch(0.210 0.026 253.9)` | `#ffcc6b` · `oklch(0.871 0.128 81.8)` | 2px border around amber CTA so fill has ≥3:1 edge |
| `--color-focus` | `#7a4a00` · `oklch(0.454 0.100 68.1)` | `#ffcc6b` · `oklch(0.871 0.128 81.8)` | 2px `:focus-visible` ring, offset 2px |

Measured WCAG AA pairs (all text ≥4.5:1; UI/focus ≥3:1):

| Pair | Light | Dark |
|---|---|---|
| `ink` on `ground` | 15.62:1 | 16.01:1 |
| `ink-muted` on `ground` | 7.29:1 | 8.92:1 |
| `ink-dim` on `ground` | 5.12:1 | 5.89:1 |
| `ink-dim` on `surface` | 5.80:1 | 5.30:1 |
| `pass` on `ground` | 5.77:1 | 11.07:1 |
| `fail` on `ground` | 5.77:1 | 7.22:1 |
| `pending` on `ground` | 6.22:1 | 8.92:1 |
| `signal-text` on `ground` | 6.60:1 | 12.11:1 |
| `signal-ink` on `signal` (CTA) | 10.72:1 | 10.72:1 |
| `focus` on `ground` | 6.60:1 | 12.11:1 |
| `rule-strong` on `ground` (UI) | 3.44:1 | 3.55:1 |

## Typography

**Instrument Serif** carries the editorial voice (masked three-line hero name,
section and project headlines, italic footer wordmark); **Geist Variable**
carries prose and buttons; **Geist Mono Variable** carries every machine
reading, with `tabular-nums` on all changing figures. Three distinct display
scales, an italic closing word and an oversized clipped wordmark give the page
a real typographic rhythm; 11px is the hard floor.

## Layout

One 1320px container with gutter `clamp(20px, 4vw, 56px)`. A continuous 2px
`--color-rule` vertical spine sits at `clamp(0px, 26vw, 336px)` inside the
container on `>=900px`, and on the left gutter below 900px. A static calibration
ruler and band index (`01..07`) fill the margin left of the spine; the hero
uses a 7:5 grid with `.grid-lines` bench and a bordered `HeroMonitor` card; the
work ledger pins horizontally on wide screens. 2px section rules, 1px row
dividers, `gap-px` hairline cells, and alternating `--ground` /
`--surface` / `--recess` bands — no card-inside-card. Section anchors get
`scroll-margin-top: 80px`.

## Elevation & Depth

Depth comes from surface bands, the 72px hairline `.grid-lines` bench, a faint
glow on the live lamp and the instrument panel, and 2px registration ticks —
never glass or gradient text.

## Shapes

Corners are `0px` for structure, `999px` for controls only, `2px` for the
verification stamp. The stamp lands at `rotate(-2.5deg)` via `stamp-set`;
`Lamp` is an 8px glowing dot that pulses on a fault; `CheckMark` is a drawn
square with a stroke.

## Motion & Micro-interaction

GSAP (`@gsap/react`, `ScrollTrigger`, registered once in
`resources/js/lib/motion.ts`) owns layered choreography: the boot timeline
(masked name lines, monitor clip-path wipe), `[data-reveal]` scroll reveals,
the pinned horizontal work ledger with live index and progress rail, the
direction-aware header, the dashboard deal-in, and changed-value / new-row
transitions on the 15s poll. The `SignalScope` canvas trace, `Marquee` ticker,
`lamp-pulse`, `stamp-set` and `@media (hover: hover)` tactile states supply
continuous liveness and feedback; the 3px amber `[data-carriage]` travels the
vertical spine on `scroll(root block)` with native CSS
`@media (prefers-reduced-motion: no-preference) and (scripting: enabled)` plus
`@supports (animation-timeline: view()) and (order: sibling-index())`.
All GSAP scenes use `gsap.matchMedia()` + `mm.revert()` so React StrictMode
and reduced motion leave clean final state: everything visible, no transforms,
carriage parked, stamp holding its tilt. Entrances that set a hidden `from()`
state are additionally gated by `visibleEntrance` on `document.visibilityState`:
background tabs pause `requestAnimationFrame`, so no entrance is created while
hidden and any in-flight entrance is committed to its final state on
`visibilitychange` — content is never left at `opacity: 0`. The stamp keyframe
never fades opacity, and the reduced-motion kill switch forces `opacity: 1`.

## Voice & Content Strategy

First person, mechanism over adjective, falsifiable over impressive. Every
claim is either a link or a live reading; no testimonials, prices, star
counts, logo walls or invented benchmarks. Indonesian and English are
first-class copy in `resources/js/lib/i18n/`, not machine translations of each
other. Contact values live there too, never hardcoded in a component.

## Components

- `Spine` — the structural wrapper with the calibration ruler and `[data-carriage]` marker.
- `PosterVerdict` — filled numeral + outlined `/{total}` + lamp and verdict word.
- `ThresholdGauge` — 0–100 bar with an 80% tick; `null` is dashed `NO DATA`.
- `RuleRow` — one 1px-divided ledger row hanging from the spine.
- `ChangedValue` — GSAP-filled telemetry figure that animates only when its value changes.
- `.cta` is the single contact action per viewport; amber fill, dark
  ink, 2px `--color-signal-edge`, ≥48px tall.

## Brand & Pixel Assets

`scripts/generate-brand-assets.py` regenerates the 16-bit pixel suite
deterministically with `Image.NEAREST` from the same dark hex constants:
`/brand/logo-mark.png`, `/brand/console-badge.png`, `/brand/not-found-crt.png`,
`/favicon.{svg,ico}`, `/favicon-{16x16,32x32}.png`, `/apple-touch-icon.png`,
`/icon-{192,512}.png`, `/icon-512-maskable.png`, and the four localized
`/og/*.png` cards (1200×630). Art is phosphor amber `#ffbe4d` on blue-slate
`#0e1722` with pass green `#6ee0a8` LEDs and fail coral `#ff7d6e` on the 404
CRT; all `<img>` tags carry explicit width/height and nearest-neighbor scaling.

## Do's and Don'ts

- **Do** use semantic tokens and shared primitives; keep the hex literals in
  `@theme` / `.dark` as the single source of truth for generator and tests.
- **Do** pair every colour status with a non-colour carrier (word, `CheckMark`,
  `Lamp`, dashed `NO DATA`), and render `null` as `—`, never `0` or green.
- **Do** gate every GSAP scene on `MOTION_QUERY` with `mm.revert()` cleanup,
  and gate hover styles on `@media (hover: hover)` so they never stick on touch.
- **Don't** let decorative tag hues or the amber on-air fill paint a semantic
  status, or use opaque glass / gradient text.
