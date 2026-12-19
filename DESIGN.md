# Design system

<!-- impeccable:design-schema 1 -->

The Signal Room. The portfolio is the front panel of a machine that is running
right now — a night-shift operations console that happens to also be a person's
portfolio.

## Physical scene

A backend engineer opens a console at night. The screen is a deep ink ground,
a single phosphor-lime trace says the host is alive, and every figure on the
page is a real reading from the box serving it. Nothing is a mock-up: the
hero's oscilloscope, the tally and the dashboard are all the same live
measurement.

Dark is the default; light is the same instrument in daylight — warm paper
stock, ink type, the same lime accent and semantic trio.

## Color

| Token             | Light     | Dark      | Role                                       |
| ----------------- | --------- | --------- | ------------------------------------------ |
| `--paper`         | `#f2efe6` | `#0b0e0c` | the ground                                 |
| `--paper-raised`  | `#fbf9f3` | `#121712` | a panel sitting above the ground           |
| `--ink`           | `#11140f` | `#eef2e4` | primary type                               |
| `--ink-soft`      | `#3a4137` | `#b6beac` | secondary type                             |
| `--ink-faint`     | `#59614f` | `#8b9485` | field labels, metadata                     |
| `--rule`          | `#cfc9ba` | `#222a22` | hairline separators                        |
| `--rule-soft`     | `#e0dacb` | `#181e18` | inside a panel                             |
| `--pass`          | `#17683a` | `#7fe08b` | running, verified, up                      |
| `--fail`          | `#ad2c20` | `#ff7d6e` | degraded, failed, down                     |
| `--pending`       | `#845710` | `#f2c45a` | pending, stale, queued                     |
| `--accent`        | `#c9f74f` | `#c9f74f` | the live signal — fills, dots, primary CTA |
| `--accent-ink`    | `#11140f` | `#0b0e0c` | type on the accent                         |
| `--accent-strong` | `#3d6b00` | `#c9f74f` | accent used as type / rules                |

Signal tags (`--color-tag-yellow` … `--color-tag-blue`) are fixed in both
themes and identify a project row; they are the only other saturated colour on
the page.

**The rule that carries the world:** colour is a reading, never a decoration.
The semantic trio reports state; the lime accent marks what is on air (the live
lamp, the primary action, the ticker dots, the scroll progress). Every text
pair clears 4.5:1 on its ground in both themes.

## Type

Three faces, all self-hosted from the project's own dependency tree.

- **Instrument Serif** — the editorial voice: the name, section headlines, the
  footer wordmark, the 404. Set large (clamp 2.4–8.6rem), tight leading 0.84–1,
  italic for the closing word.
- **Geist** — prose only: the profile paragraphs, project summaries, notes.
- **Geist Mono** — every label, figure, index, timestamp, status mark and
  stack chip. Tabular numerals everywhere a number changes on poll.

Labels are 10px, `letter-spacing: .18em`, uppercase, and only where they name
a field. Body copy never drops below 12px.

## Shape and depth

- **Panels are bounded, not floating.** 1px hairline borders, square corners;
  depth does not exist. Chips and buttons are pills (`rounded-full`), so the
  shape language has two roles: square for structure, round for controls.
- **The hero monitor** carries four registration ticks and a canvas
  oscilloscope; it is the one panel that is allowed to feel like an instrument.
- **The stamp** is the page's one piece of hand presence: a 2px box set at
  `rotate(-2.5deg)`, marking a reading verified at a time.
- **The terminal** frames the published router credentials: title bar, three
  dots, credential cells, a `$` prompt on the curl example.

## Layout

One max-width container (1320px) with a fluid gutter (`px-5` → `px-8`).
Sections are separated by full-width hairlines, not cards.

1. **Header** — form number, nav, live verdict, clock, theme toggle; hides on
   scroll down and returns on scroll up.
2. **Hero** — 7:5 split: masked serif name + statement + countersign (lime
   primary pill, then a row of underlined mono contact links) on the left,
   live monitor on the right, faint hairline grid behind.
3. **Ticker** — the background hum.
4. **Work ledger** — a grid on small screens and under reduced motion; on a
   wide screen with motion allowed, GSAP pins the stage while the track rides
   horizontally, with a lime progress line.
5. **Access** — the terminal with base URL, model, key and curl example.
6. **Profile** — label gutter + serif headline + two-column prose.
7. **Footer CTA** — the big serif action, stamp, back-to-top, and a clipped
   oversized wordmark.

## Motion

One idea, held: **the console boots, then the work ledger rides a horizontal
track while the page holds.**

- Boot (GSAP timeline, ~1.5s): kicker fades, the three name lines lift out of
  their masks, statement and actions rise, the monitor clips open and its
  contents settle.
- The oscilloscope draws a live trace while visible; it pauses off-screen.
- The ledger pins and scrubs horizontally on `min-width: 1024px` with motion
  allowed; a lime progress line fills with scroll.
- Section headlines arrive once on scroll (three moments only — not every
  block).
- Dashboard: head, tiles and service rows deal in on load; readings fill on
  the 15s poll.
- The ticker loops with CSS; hover pauses it.

Every animation is gated by `prefers-reduced-motion: no-preference` (GSAP
`matchMedia` + the CSS gate). With reduced motion the finished static layout
reads in full: no pin, no hidden content, the stamp stays askew, the ticker
stops.

## Brand & Pixel Assets

The Signal Room pairs its editorial serif and mono typography with a cohesive
**16-bit pixelated instrument** mark suite generated deterministically by
`scripts/generate-brand-assets.py` (integer-scaled via `Image.NEAREST`, rendered
with `.pixel-art`):

- **Crest (`BrandLogo`):** `/brand/logo-mark.png` (32×32 scaled 4×) — CRT bezel,
  phosphor-lime `AH` monogram, live `#7fe08b` LED, corner registration ticks.
  Matches `/favicon.svg`, `/favicon-16x16.png`, `/favicon-32x32.png`,
  `/favicon.ico`, `/apple-touch-icon.png`, and the PWA icons.
- **Console sprite (`BrandConsoleBadge`):** `/brand/console-badge.png` — mini
  CRT oscilloscope paired with a 3-blade server rack used in the hero monitor
  and dashboard header.
- **404 CRT (`/brand/not-found-crt.png`):** retro monitor with static snow,
  bold pixel `404`, and a `#ff7d6e` `NO SIGNAL` bar.
- **Oscilloscope (`SignalScope`):** quantized to crisp `3px` pixel blocks with a
  dotted baseline and leading cursor pixel.
- **Social cards (`/og/og-{id,en}.png`, `/og/og-dashboard-{id,en}.png`):**
  1200×630 (400×210 native pixel canvas scaled 3×) with embedded 5×7 bitmap
  typography, live host workstation art, and Signal Room stack tags.

## What this world refuses

No soft drop shadows. No gradient headline. No glowing blobs. No frosted glass
cards. No equal card grid of icon-plus-heading-plus-text. No purple-to-blue
gradient. No accent colour used as decoration: lime means live, the trio means
state, tags mean project identity.
