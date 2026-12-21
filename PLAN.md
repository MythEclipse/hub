# hub — Migration Plan to Laravel Rust (Single Crate, Non-Monorepo)

Status: planned — no implementation started
Reference implementations: `TeleUploader`, `GitFerrum`, `GMW`, `scraper`, `pr-agent-server` (all single-crate Laravel Rust apps)

## 1. Objective

Migrate `hub` from its current **pnpm + moon monorepo** (`apps/api` Hono/oRPC service +
`apps/web` Vite + React + TanStack Router SPA) to **one Laravel Rust application crate at the
repository root**, following the same conventions as TeleUploader, GitFerrum, GMW and the other
migrated repos:

- one `Cargo.toml` at the repository root, `[package] name = "hub"`, `[lib] name = "app"`,
  one binary `hub`;
- `laravel-rust` `0.4.x` is the application framework (routing, handlers, config, middleware,
  Inertia pages, views/head, logging/tracing, lifecycle, testing) instead of Hono + oRPC +
  custom Node bootstrap;
- the frontend becomes Inertia + React built by Vite from `resources/js` (like GMW/GitFerrum),
  not a separate SPA app with its own router and RPC client;
- the `apps/` workspace disappears; no pnpm workspace, no moon, no second crate, no second web
  application, no database;
- the existing public URLs, dashboard data contract, SEO head, visual design, i18n copy and
  deploy behavior are preserved.

### Success criteria

1. Repository root is a single Rust package with `src/main.rs` + `src/app.rs`,
   `laravel-rust` `0.4.x`, Rust `1.99+`, edition `2024`, and no `[workspace]`, `apps/`, pnpm
   workspace, moon config or `tsup`.
2. The public surface remains reachable with the same behavior:
   - `/` enters the localized site (`/id` or `/en`) by the existing language rules;
   - `/id`, `/en` render the portfolio page; `/id/dashboard`, `/en/dashboard` render the live
     infrastructure dashboard;
   - `/healthz` returns the same JSON status contract (`{status, spa}` with 200/503);
   - `/up` answers the framework health check;
   - the dashboard JSON endpoint (or its documented replacement) returns the exact
     `DashboardOverview` shape;
   - static assets (`/assets/*`, `/brand/*`, `/og/*`, favicons, icons, `robots.txt`,
     `sitemap.xml`, `site.webmanifest`) are served with the same content types and cache policy;
   - unknown API paths answer JSON 404, missing hashed assets answer 404 (never the HTML
     fallback), and a broken/missing frontend build fails the health/deploy gate instead of
     serving a blank 200.
3. Dashboard data semantics are preserved exactly: systemd unit discovery and state, Caddy
   hostname join, listening-port filter, `/etc/hub/unit-ports.conf` overrides, Prometheus
   `null`-never-`0` behavior, LLM router probe + 60 s telemetry TTL, 5 s overview memoization and
   in-flight coalescing, and links only for running web services with live hosts.
4. Frontend parity: Signal Room design and pixel-art assets, id/en copy, theme toggle,
   GSAP/motion with reduced-motion path, accessibility, project catalogue, and the shared
   15-second dashboard polling request.
5. SEO parity: server-rendered `<head>` per locale/route with `<html lang>`, title,
   description, canonical, hreflang (id/en/x-default), Open Graph, Twitter Card and JSON-LD
   (Person, WebSite, ProfilePage/WebPage), plus client-side updates on Inertia navigation.
6. All existing tests are ported or replaced by equivalent coverage (15 test files, 148 test
   cases today), Rust and frontend gates pass, CI builds the release artifact, the container
   image builds, and deploy + rollback + prune work.
7. No `hono`, `oRPC`, `@tanstack/react-router`, `@tanstack/react-query`, `zod`, `pino`, `tsup`,
   `moon`, `pnpm`, `biome` or `apps/` layout remains in the final tree (unless a Phase 0 gate
   records why a piece must stay).

### Non-goals (do not do as part of this migration)

- Do not introduce PHP Laravel.
- Do not create a new Cargo workspace, `apps/` directory, microservice split or second binary.
- Do not add a database, auth, accounts, sessions, multi-tenancy, analytics, tracking pixels or
  any new feature. Hub is read-only by design; this migration keeps it read-only.
- Do not redesign the UI, change the Signal Room palette/typography/layout, rewrite copy, or
  add/remove portfolio entries.
- Do not change dashboard semantics: no fake zero, no new metrics, no changed poll cadence
  (15 s), no changed LLM probe cadence (60 s), no changed overview cache (5 s).
- Do not add rate limiting, authentication, CORS relaxation or compression behavior that is
  not present today unless the framework default makes it unavoidable — record it in Phase 0
  if so.
- Do not rewrite the systemd/Prometheus/LLM probe logic beyond the port needed to compile in
  Rust; preserve the pure parsing rules and their test cases.
- Do not remove runtime assets, scripts or host assumptions until audited.

---

## 2. Current State (Baseline)

### 2.1 Repository / build / test / release / deploy

- Root is a **pnpm 10.33.2 + moon 2.6.9 monorepo** with workspace packages `apps/api` and
  `apps/web` (`pnpm-workspace.yaml` includes `apps/*`; `.moon/` holds workspace/project configs).
- Root scripts: `dev`/`build` through moon, `format`/`lint` through Biome, `test`/`typecheck`
  through `pnpm -r --filter "./apps/**"`.
- TypeScript `7.0.2`; Node `>=22.12.0`; `pnpm-lock.yaml` at root; Biome 2.6.10; `tsconfig.base.json`
  shared by both apps.
- `apps/api` builds with `tsup` to `apps/api/dist/main.js` (ESM, `.js` because package is
  `"type": "module"`). `apps/web` builds with Vite 8 to `apps/web/dist`; `routeTree.gen.ts` is
  generated by the TanStack Router plugin and committed.
- Tests use `node --test` on `*.test.ts`: **15 files, 148 test cases** (7 API files, 8 web files).
- `.github/workflows/deploy.yml`: on push to `main`, runs `pnpm install --frozen-lockfile`,
  lint, typecheck, test, `bash scripts/tests/prune-release-cap.sh`, build; then SSHes to the VPS,
  scps `scripts/deploy-direct.sh` and runs it with the SHA. The script clones the SHA under
  `/opt/hub/releases/<sha>`, runs `pnpm install --frozen-lockfile && pnpm build`, asserts
  `apps/api/dist/main.js` and `apps/web/dist/index.html`, preflights the systemd unit
  `ExecStart` (must mention `apps/api/dist/main.js`), atomically flips `/opt/hub/current`,
  restarts `hub`, health-checks `GET /` with `curl --retry`, rolls back on failure, and prunes to
  the live release + one rollback target (`KEEP_RELEASES=2`).
- `deploy/hub.service`: user/group `hub`, `WorkingDirectory=/opt/hub/current`,
  `ExecStart=/usr/local/bin/bws-exec hub /usr/bin/node apps/api/dist/main.js`,
  `NODE_ENV=production`, `PORT=4003`, `Restart=on-failure`, journal logging.
- `.github/workflows/release.yml`: semantic-release (`.releaserc.json`, which already lists
  `Cargo.toml`, `Cargo.lock`, `flake.nix` in the git assets alongside `package.json` and
  `CHANGELOG.md`), then builds/pushes GHCR images from `.github/docker-images.json` (`hub`,
  context `.`, `Dockerfile`).
- `Dockerfile`: multi-stage Node 22/pnpm build; runtime `CMD ["node", "dist/main.js"]`,
  `WEB_DIST_PATH=/app/web`, `HEALTHCHECK` against `/healthz` JSON. Comments still mention
  Next.js/sharp (stale — the app is Hono + Vite SPA).
- `scripts/`: `deploy-direct.sh`, `generate-brand-assets.py` (writes `apps/web/public` brand/OG
  assets), `release-notes-writer.cjs`, `tests/prune-release-cap.sh`.
- `.github/workflows/codeql.yml` analyses `javascript-typescript`; `.github/dependabot.yml` has
  npm at `/` plus generic lanes (including a stale `/apps/tauri` npm lane).

### 2.2 Runtime stack in `apps/api` (Hono + oRPC)

| Concern | Current implementation |
| --- | --- |
| HTTP server | `hono 5.0.1` + `@hono/node-server 2.1.11` |
| RPC | `@orpc/server 1.17.3` `RPCHandler` mounted at `/rpc/*`; procedures `health.ping`, `dashboard.getOverview` |
| Validation/config | `zod 4.6.7` env schema; invalid env aborts startup |
| Logging | `pino 10.4.0` (level debug in dev, info in production, base `{service: "hub-api"}`) |
| Layering | hexagonal: `domain/` (no framework imports), `application/`, `infrastructure/`, `presentation/` |
| Tests | `node --test` with injected fakes for systemd, Prometheus, LLM probe and clock |

Routes and behaviors (`apps/api/src/main.ts`):

- `*` middleware adds `x-request-id` (UUID) to every response.
- `GET /healthz` → `{status: "ok" | "degraded", spa: "ready" | "missing" | "disabled"}` with
  200 or 503; healthy iff `WEB_DIST_PATH` is unset or the SPA `index.html` exists.
- `/rpc/*` strips the `/rpc` prefix before delegating to oRPC; unmatched paths return
  `{error: "unknown procedure", path}` with 404 (never falls through to HTML).
- Production SPA serving when `WEB_DIST_PATH` resolves and `index.html` exists:
  - existing files are served with an explicit content-type map and `Cache-Control`:
    `assets/*` → `public, max-age=31536000, immutable`; everything else →
    `public, max-age=300, must-revalidate`;
  - path traversal is rejected by decoding + resolving inside the dist root;
  - `/assets/*` missing → 404 (not `index.html`);
  - everything else → `index.html` with `withLocaleHead()` rewriting `<head>` per request
    (origin from sanitized `X-Forwarded-Proto`/`X-Forwarded-Host`, locale from path prefix then
    `Accept-Language` q-weights, default `id`);
  - `WEB_DIST_PATH` set but broken → `/` answers 503, never 200;
  - `WEB_DIST_PATH` unset → browser routes answer 503 JSON `{error: "web build unavailable", ...}`.
- Unhandled errors log with request id and answer `{error: "Internal Server Error"}` with 500.

Environment (`apps/api/src/infrastructure/config/env.ts`):

| Variable | Default | Notes |
| --- | --- | --- |
| `PORT` | `4003` | listen port |
| `PROMETHEUS_URL` | `http://127.0.0.1:9090` | Prometheus base URL |
| `GITHUB_REPO_URL` | `https://github.com/asepharyana/hub` | static dashboard link |
| `LLM_ROUTER_URL` | `https://ai.asepharyana.my.id/v1` | 9router base; trailing slash stripped |
| `LLM_ROUTER_MODEL` | `free` | probe model and published example |
| `LLM_ROUTER_API_KEY` | published key default in source | deliberately not a secret; env overrides (bws-exec strips `hub_` prefix) |
| `WEB_DIST_PATH` | unset | absolute path to built SPA; unset = API only |
| `NODE_ENV` | `development` | `development`/`production`/`test` |

Dashboard use case and infrastructure:

- **Systemd discovery** (`infrastructure/systemd/unit-discovery.ts`): reads regular `.service`
  files from `/etc/systemd/system` (excludes symlinks/masks/vendor aliases and `@` template
  units); one batched `systemctl show ... -p Id -p ActiveState -p LoadState -p Type -p Result
  -p ExecStart -p Environment -p LastTriggerUSec -p NextElapseUSecRealtime --no-pager` for both
  services and timers (2 s timeout, 4 MB buffer; partial stdout kept on non-zero exit); drops
  `LoadState=not-found` and units whose `ExecStart` entry point is missing (`ENOENT` means
  uninstalled; `EACCES` is not a signal); parses declared ports from `PORT=`, `*_PORT=`, argv
  (`bws-exec`), `--port`/`--listen-address` (1024–65535, sorted, deduped, ignores ports inside
  URLs); parses timers into `{lastRun, nextRun}` epoch ms only for oneshot, inactive, successful
  units with a timer; joins ports to Caddy hostnames from the live admin API
  (`http://127.0.0.1:2019/config/apps/http/servers/srv0/routes/`, 3 s timeout, recursive route
  walk, upstream dial port) and `ss -ltnH` listening ports (unprivileged, 2 s timeout); applies
  `/etc/hub/unit-ports.conf` (`unit=port`, last line wins, invalid lines ignored); degrades to
  empty results when host tools are unavailable.
- **Prometheus client** (`infrastructure/prometheus/prometheus-client.ts`): 5 s timeout;
  instant `query()` returns `null` on failure/no result; range `queryRange()` returns `[]` on
  failure (currently defined in the port; instant queries are what the overview uses).
- **Overview use case** (`application/dashboard/get-overview.ts`): 5 s TTL cache with in-flight
  coalescing (concurrent tabs share one upstream call; only successful payloads cached); runs
  the 8 rendered PromQL queries concurrently (CPU %, RAM %, root disk %, CPU core count, disk
  size/avail, memory total/avail); builds `Capacity` pairs (`used = total - avail`; any null or
  non-positive total → both null); never turns a failed scrape into `0`; links = static
  `GITHUB_REPO_URL` + one link per live host of each running web service; returns
  `{services, node, links, llm, access}`.
- **LLM telemetry** (`application/llm/llm-telemetry.ts`, `infrastructure/llm/llm-router-probe.ts`):
  probe POSTs `{baseUrl}/chat/completions` with Bearer key, prompt `Reply with the single word:
  ok`, `max_tokens: 16`, 20 s timeout; success requires HTTP 200 and non-empty `choices`;
  records round-trip latency, answered model, `completion_tokens / latency` rounded to 2 decimals
  as `tokSpeed`; failure records `ok: false` (and the model if the body named one); telemetry
  keeps the last sample for 60 s, never blocks `read()` on the network, allows one in-flight
  probe, and returns all-null before the first probe.
- **Public access** (`application/llm/public-access.ts`): `{baseUrl, model, apiKey, curl}` where
  `curl` is built from the same fields with a JSON body `{"model": ..., "messages":[{"role":
  "user","content":"Halo"}]}`.

### 2.3 Runtime stack in `apps/web` (Vite + React SPA)

| Concern | Current implementation |
| --- | --- |
| UI | React `19.3.1`, TanStack Router `1.171.0` (file-based, committed `routeTree.gen.ts`), TanStack Query `5.108.7`, oRPC client `@orpc/tanstack-query` |
| Build | Vite `8.4.2` (rolldown), `@vitejs/plugin-react`, Tailwind v4 via `@tailwindcss/vite`, aliases `#` → `src` and `#api` → `../api/src` (types only), dev proxy `/rpc` → `127.0.0.1:4003`, sourcemaps off, `manualChunks` for TanStack |
| Styling | Tailwind v4 `styles.css` (Signal Room palette, light/dark tokens, reduced-motion rules, self-hosted Geist/Geist Mono/Instrument Serif via `@fontsource`) |
| Motion | GSAP `3.15.1` + `@gsap/react` (`motion.ts`, `MOTION_QUERY`, `ScrollTrigger`), marquee and signal-scope components |
| Theme | `next-themes` (`attribute="class"`, `defaultTheme="dark"`, `enableSystem={false}`), plus an inline pre-paint theme script in `index.html` |
| Icons | `lucide-react` |

Routes and pages:

- `/` redirects client-side to `/$locale` using `navigator.languages` (`detectLocale`, default
  `id`). It renders nothing above `I18nProvider` (guarded by a test).
- `/$locale` layout validates `id`/`en` (invalid → redirect `/`), provides `I18nProvider` and
  `SiteHeader`.
- `/$locale/` → `PortfolioSheet` (hero, about, skills, project ledger, access credentials block).
- `/$locale/dashboard` → `InspectionSheet` (systemd service table, node resources, links, LLM
  router block, access panel).
- Not-found route renders the pixel-art CRT `not-found-crt.png` page with a return link.

State, data and copy:

- `SiteHeader` and the dashboard pages share one TanStack Query key for
  `dashboard.getOverview` with `refetchInterval: 15000`; query client defaults
  `refetchOnWindowFocus: false`, `staleTime: 10_000`, `retry: 1` — one 15 s request serves the
  header and the page.
- i18n: `lib/i18n/{types,en,id,index,context,detect}.ts`; `negotiateLocale` mirrors the server
  `Accept-Language` parser; `interpolate` throws on missing keys.
- Project catalogue: static `lib/projects.ts` (6 projects, bilingual tagline/summary/highlights,
  stack and links); structural tests guard duplicates, https-only links, translation parity.
- Dashboard formatting/verdict logic: `lib/dashboard/{format,verdict}.ts` (null handling,
  thresholds, service verdicts, schedule wording, capacity formatting).

SEO:

- `apps/api/src/presentation/http/locale-head.ts` rewrites the document head per request:
  `lang`, title, description, canonical, `hreflang` id/en/x-default, Open Graph, Twitter Card,
  JSON-LD (`Person` with sameAs GitHub/LinkedIn and `knowsAbout`, `WebSite`,
  `ProfilePage`/`WebPage`), with attribute escaping and `<` escaped in JSON-LD; strips existing
  dynamic tags before inserting so re-runs never duplicate.
- `apps/web/src/lib/seo.ts` (`useDocumentSeo`) updates `document.documentElement.lang`,
  `document.title` and `<meta name="description">` on client-side route transitions.

Static assets (`apps/web/public`):

- `favicon.svg`, `favicon.ico`, `favicon-16x16.png`, `favicon-32x32.png`,
  `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-512-maskable.png`,
  `brand/{console-badge,logo-mark,not-found-crt}.png`, `og/og-{id,en}.png`,
  `og/og-dashboard-{id,en}.png`, `robots.txt` (disallows `/rpc/`), `sitemap.xml` (four localized
  URLs with alternates), `site.webmanifest`.
- `apps/web/index.html` holds static defaults, favicon cache-busting `?v=2`, inline theme
  bootstrap script, and `<div id="root">`.

### 2.4 Tests (baseline: 15 files, 148 cases)

| Suite | Cases | Covers |
| --- | ---: | --- |
| `apps/api/.../get-overview.test.ts` | 12 | null-on-failure, rendered fields only, pass-through, links only for running web services, memoization, query set, capacity pairs |
| `apps/api/.../llm-telemetry.test.ts` | 5 | nulls before first probe, non-blocking read, TTL reuse, single in-flight, rejection recorded |
| `apps/api/.../public-access.test.ts` | 2 | example built from published fields, valid JSON body |
| `apps/api/.../systemd-inspector.test.ts` | 6 | unit names, kind/result, hosts only when named, Caddy hostnames, missing units, degradation |
| `apps/api/.../unit-discovery.test.ts` | 45 | unit directory filtering, ExecStart entry points, port parsing, timestamps, timer scheduling, outcomes, ENOENT/EACCES, overrides, ss parsing |
| `apps/api/.../app.test.ts` | 5 | Hono route shapes, request id, `/healthz` JSON, unknown `/rpc` JSON 404, SPA fallback + asset 404 |
| `apps/api/.../locale-head.test.ts` | 8 | locale/page/kind resolution, forwarded origin sanitization, Accept-Language weights, head tags + JSON-LD, dashboard metadata |
| `apps/web/.../dashboard/format.test.ts` | 28 | magnitude formatting, null rendering, thresholds, verdict/schedule/capacity formatting |
| `apps/web/.../dashboard/verdict.test.ts` | 6 | unreachable/empty/degraded/threshold/normal verdicts |
| `apps/web/.../i18n.copy.test.ts` | 6 | profile copy rules, translation parity, key parity |
| `apps/web/.../i18n/detect.test.ts` | 9 | browser + server locale negotiation agreement |
| `apps/web/.../palette.test.ts` | 4 | contrast floors per theme, token parity, reduced-motion path |
| `apps/web/.../projects.i18n.test.ts` | 3 | translation completeness/quality for catalogue |
| `apps/web/.../projects.test.ts` | 6 | catalogue invariants |
| `apps/web/.../-index.guard.test.ts` | 3 | root route never mounts above provider, redirects to locale layout, delegates detection |

### 2.5 Dead / audit-before-deleting items

- `Dockerfile` comments describing Next.js/sharp and `NEXT_TELEMETRY_DISABLED` are stale.
- `apps/api/src/index.ts` is a type-only barrel for the web app; becomes obsolete once the SPA
  is replaced by Inertia pages.
- `apps/web/src/libs/orpc/`, `apps/web/src/libs/tanstack-query/`, `apps/web/src/router.tsx`,
  `apps/web/src/routeTree.gen.ts`, `apps/web/src/routes/` are TanStack/oRPC plumbing that goes
  away with the framework move.
- `apps/api/src/presentation/orpc/` (`context.ts`, `middleware.ts`, `error-mapping.ts`) and
  `application/shared/errors.ts` are Hono/oRPC error plumbing; replace with framework error
  handling only if an HTTP JSON error contract is still needed.
- `.moon/`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `biome.json`, `apps/*/moon.yml`,
  `apps/api/tsup.config.ts`, `apps/api/dist/`, `apps/web/dist/` are monorepo/build artifacts.
- `graphify-out/` is generated analysis output (ignored); confirm before removing.
- `scripts/tests/prune-release-cap.sh` tests the current deploy script's prune block; it must be
  updated (not silently dropped) for the new deploy script.
- `.github/dependabot.yml`'s `/apps/tauri` npm lane is stale for this repo; audit with the
  template's other lanes before editing.

---

## 3. Target State

### 3.1 Package

- Root `Cargo.toml`:

```toml
[package]
name = "hub"
version = "<current — 1.6.0 at time of writing>"
edition = "2024"
rust-version = "1.99"
publish = false
description = "Asepharyana Hub — personal portfolio and live infrastructure monitor (Laravel for Rust)"

[lib]
name = "app"

[[bin]]
name = "hub"
path = "src/main.rs"

[dependencies]
laravel-rust = { version = "0.4", features = [/* verify in Phase 0 */] }
mimalloc = "0.1"
# domain deps kept/added as needed: serde, serde_json, tokio (process/fs/io/time/sync),
# reqwest or laravel::http client, tracing, chrono/time, thiserror, url, percent-encoding
```

- The starter is generated from the official command `laravel new example-app --rust`
  (laravel-rust `0.4.x`) and then renamed to `hub`, exactly like the reference migrations.
- Phase 0 must verify the exact `laravel-rust` feature set that compiles and boots. Hub has no
  database and no cache requirement, so the preferred target is the default feature set
  (`inertia`, `minijinja`) **without** `database-*`, `redis`, `sqs` or `opentelemetry`. If the
  framework requires a database feature for some path, enable it lazily and record the reason in
  this plan — do not add a reachable database dependency to boot.
- Keep `mimalloc` as the global allocator in `src/main.rs`, matching TeleUploader / GitFerrum /
  GMW.
- No Hono, oRPC, Zod, pino, TanStack, tsup, moon or pnpm dependencies remain.

### 3.2 Directory layout (Laravel Rust conventions)

```text
hub/
├── Cargo.toml / Cargo.lock
├── build.rs                         # starter (migrations/schema build hooks)
├── package.json / package-lock.json # npm, single package (no workspaces)
├── vite.config.ts                   # laravel-vite-plugin + inertia + react + tailwindcss
├── tsconfig.json
├── .npmrc
├── lefthook.yml
├── Dockerfile / .dockerignore
├── deploy/
│   ├── hub.service                  # systemd unit for the single binary
│   └── deploy.sh                    # host-side artifact deploy (GitFerrum/GMW pattern)
├── scripts/
│   ├── bump-version.mjs             # package.json + Cargo.toml + Cargo.lock in sync
│   ├── generate-brand-assets.py     # writes public/brand + public/og
│   ├── release-notes-writer.cjs
│   └── tests/                       # deploy-script prune/rollback tests
├── .env.example
├── AGENTS.md / CLAUDE.md / .agents/skills/   # full starter scaffold, restored
├── .editorconfig / .gitattributes / LICENSE.md
├── database/                        # starter only if required; no domain tables/migrations
├── storage/                         # app/.gitignore, logs/.gitignore
├── public/                          # moved from apps/web/public + Vite build output
│   ├── brand/  og/  favicon*  icon-*  apple-touch-icon.png
│   ├── robots.txt  sitemap.xml  site.webmanifest
│   └── build/                       # generated by `npm run build` (manifest + hashed assets)
├── resources/
│   ├── views/app.html               # Inertia root template (Vite entry + head slots)
│   ├── css/app.css                  # moved from apps/web/src/styles.css
│   └── js/
│       ├── app.tsx                  # createInertiaApp, pages glob, ThemeProvider
│       ├── pages/
│       │   ├── Portfolio.tsx
│       │   ├── Dashboard.tsx
│       │   └── Error.tsx
│       ├── layouts/
│       │   └── SiteShell.tsx        # header + i18n + theme + shared overview poll
│       ├── components/
│       │   ├── portfolio/           # portfolio-sheet, access-panel
│       │   ├── dashboard/           # inspection-sheet
│       │   ├── motion/              # marquee, signal-scope
│       │   ├── shell/               # site-header
│       │   └── ui/                  # brand-logo, form-primitives
│       ├── lib/
│       │   ├── i18n/                # types, en, id, index, context, detect
│       │   ├── dashboard/           # format, verdict (+ tests)
│       │   ├── projects.ts          # static catalogue (+ tests)
│       │   ├── motion.ts
│       │   ├── seo.ts               # client-side title/lang/meta updates
│       │   └── cn.ts
│       └── types/
│           └── hub.ts               # DashboardOverview / Service / ... prop types
├── src/
│   ├── main.rs                      # mimalloc + app::configure().run()
│   ├── lib.rs                       # pub mod app, config, routes, http, dashboard, console, listeners, testing
│   ├── app.rs                       # Application::configure(): routes, middleware, Inertia, head
│   ├── config/
│   │   ├── mod.rs
│   │   ├── app.rs                   # APP_NAME/APP_URL/APP_KEY (if needed)
│   │   ├── server.rs                # SERVER_PORT + legacy PORT mapping (default 4003)
│   │   ├── hub.rs                   # PROMETHEUS_URL, GITHUB_REPO_URL, LLM_ROUTER_*
│   │   ├── cors.rs                  # same-origin / dev behavior
│   │   └── services.rs              # starter logging/services config
│   ├── routes/
│   │   ├── mod.rs
│   │   ├── web.rs                   # locale pages, root redirect, 404, Inertia routes
│   │   └── api.rs                   # healthz, overview JSON, compat endpoints
│   ├── http/
│   │   ├── mod.rs
│   │   ├── handlers/
│   │   │   ├── health.rs            # /healthz (+ /up via framework)
│   │   │   ├── portfolio.rs         # Portfolio Inertia page
│   │   │   ├── dashboard.rs         # Dashboard Inertia page + overview JSON
│   │   │   └── locale.rs            # locale redirect / validation
│   │   ├── middleware/
│   │   │   ├── handle_inertia_requests.rs
│   │   │   ├── request_id.rs        # preserve x-request-id header
│   │   │   └── no_store.rs          # if dashboard JSON needs Cache-Control: no-store
│   │   └── head.rs                  # server SEO head (ported locale-head.ts)
│   ├── dashboard/                   # framework-free domain + application + adapters
│   │   ├── mod.rs
│   │   ├── model.rs                 # Service, Capacity, NodeResources, LlmMetrics, DashboardLink, DashboardOverview, PublicAccess
│   │   ├── ports.rs                 # SystemdInspector, PrometheusClient, LlmRouterProbe traits
│   │   ├── overview.rs              # get-overview use case (5 s memo + in-flight)
│   │   ├── systemd.rs               # discovery + inspector (pure parsers + process calls)
│   │   ├── prometheus.rs            # HTTP client (5 s timeout, null/[] semantics)
│   │   ├── llm_probe.rs             # OpenAI-compatible probe (20 s, 16 tokens)
│   │   ├── llm_telemetry.rs         # 60 s TTL, non-blocking, single in-flight
│   │   └── public_access.rs         # credentials block + curl example
│   ├── console/
│   │   ├── mod.rs
│   │   └── inspire.rs               # starter command (keep if starter provides it)
│   ├── listeners/mod.rs             # starter ExampleEvent (keep starter parity)
│   └── testing.rs                   # for_testing(env!("CARGO_MANIFEST_DIR"))
└── tests/                           # Rust integration/contract tests + fixtures
```

Notes:

- Feature isolation: the dashboard domain stays framework-free (`dashboard/model.rs`,
  `ports.rs`, `overview.rs`) so it can be unit-tested without HTTP or Inertia; only the HTTP
  adapter layer lives in `src/http/handlers/` and stays thin (extract + call use case + render).
- The starter scaffold files (`AGENTS.md`, `CLAUDE.md`, `.agents/skills/*`, `.editorconfig`,
  `.gitattributes`, `.npmrc`, `LICENSE.md`, `storage/*/.gitignore`, `database/seeders/mod.rs`,
  `src/console/inspire.rs`, `src/listeners/mod.rs`, `src/config/services.rs`,
  `resources/js/pages/Welcome.tsx` / `resources/js/welcome/artwork.tsx` if starter expects
  them) are restored and kept where they do not conflict with hub, matching the GMW/scraper
  starter restoration. Welcome is removed or replaced only after hub pages land.
- No `apps/`, no `packages/`, no `workspace`.

### 3.3 Process topology

One binary `hub`, one systemd unit `hub.service`, one HTTP listener on `127.0.0.1:4003`
(Caddy terminates TLS and proxies to it, as today). No worker process, no queue, no scheduler,
no database. The overview memo and LLM telemetry are in-process state; Phase 0 must verify the
framework serves from a single process (or that the state sharing strategy matches the chosen
topology).

---

## 4. Mandatory Architecture Constraints

1. **One crate, one application**: root package `hub`, `[lib] name = "app"`, single `hub`
   binary. Delete `apps/` after the port. No workspace, no second binary crate, no separate
   service.
2. **Laravel Rust owns the lifecycle**: `Application::configure().run()`, typed config sections
   in `src/config/`, framework routing/handlers/middleware, Inertia middleware, views/head,
   logging/tracing and the framework test harness (`#[laravel::test]`).
3. **No framework reimplementation**: do not keep a parallel router, config loader, static file
   server, SPA fallback or logger when the framework has a supported replacement. Keep domain
   logic (systemd/Prometheus/LLM probe parsing and orchestration) and low-level crates
   (`tokio::process`, `reqwest` or framework HTTP client) where the framework is not a
   replacement for the capability.
4. **Wire and UI compatibility are hard gates**: same URLs, status codes, JSON field names and
   types, null semantics, headers, HTML head tags, asset paths and cache headers, i18n copy,
   palette tokens, reduced-motion behavior, polling cadence and overview semantics.
5. **Read the pinned crate's own docs before coding**: `laravel-rust` `0.4.x` is beta; read
   `~/.cargo/registry/src/*/laravel-rust-0.4.*/docs/` (and `docs/upgrade.md`) and the reference
   repos' `src/app.rs`, `src/config/`, `src/routes/`, `tests/`, `deploy/`. Do not code
   framework APIs from memory or from `main`.
6. **No silent behavior changes**: env renames, redirects, session/CSRF removal, trust-host
   rules, cache headers, error formats or compression changes must be called out, decided in
   Phase 0 and covered by tests.
7. **Do not delete runtime assets until audited**: `public/` assets, brand generator script,
   deploy/prune scripts, `/etc/hub/unit-ports.conf`, Caddy admin assumptions and systemd
   discovery rules are production behavior.
8. **No new product features**: no database, auth, CMS, analytics or contact UI in this
   migration; the product stays read-only.
9. **Dockerfile changes are verified through GitHub Actions**: do not run local `docker build`
   for project images; the CI release workflow builds and pushes the image.

---

## 5. Stack Mapping

| Current | Target | Notes |
| --- | --- | --- |
| pnpm 10 + moon 2.6 monorepo, `apps/*` | Root single crate + single npm package | Delete `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `.moon/`, `apps/*/moon.yml`; use `npm` + `package-lock.json` like reference repos |
| `apps/api` Hono 5 + `@hono/node-server` | Laravel Rust `src/app.rs` + routes + handlers | Framework routing, middleware, lifecycle, error handling |
| oRPC `RPCHandler` at `/rpc/*` | Inertia props for pages + explicit JSON endpoint(s) | Decide `/rpc` compatibility in Phase 0; remove `@orpc/*` from frontend |
| Zod env schema | `#[config::section]` files in `src/config/` | Preserve legacy names/defaults (`PORT`, `LLM_ROUTER_*`, ...) |
| pino logger | Framework logging/tracing | Preserve request-id header and error logging level behavior |
| Node/tsup build (`apps/api/dist/main.js`) | `cargo build --release` → `hub` binary | Single binary in release payload |
| React 19 + TanStack Router + TanStack Query SPA | React 19 + Inertia 3 + Vite (`resources/js`) | Pages become Inertia components; no client-side router library |
| `@tanstack/react-query` polling | Inertia partial reload or a small overview hook polling the JSON endpoint | Must keep **one** 15 s request shared by header + dashboard; decide mechanism in Phase 0 |
| `apps/web` Vite config (TanStack plugin, `/rpc` proxy) | `vite.config.ts` with `laravel-vite-plugin`, `@inertiajs/vite`, React, Tailwind | Dev runs `cargo run` + `vite` concurrently; alias `@` → `resources/js` |
| `apps/web/index.html` + `locale-head.ts` injection | `resources/views/app.html` + framework head / view slots | Preserve exact tags, escaping, origin resolution, no duplicate tags |
| `apps/web/public` assets | `public/` | Same paths (`/brand/...`, `/og/...`, favicons, robots, sitemap, manifest) |
| `apps/web/src/styles.css` | `resources/css/app.css` | Same Tailwind v4 + palette + reduced-motion rules |
| `#`/`#api` TS aliases | `@` alias (reference convention) + local `types/hub.ts` | No type import from Rust crate |
| Biome 2.6 | `vite-plus` `vp check` (GitFerrum/GMW/scraper convention) | Or keep Biome if Phase 0 finds vite-plus conflicts; record decision |
| `node:test` (148 cases) | Rust `#[test]` / `#[laravel::test]` for backend; TS tests under `resources/js` for pure frontend logic | Map every existing case (section 7) |
| `scripts/deploy-direct.sh` clone + pnpm build on VPS | CI-built artifact payload + host deploy script | Binary + `public/` + `resources/views` + `storage` dirs; rollback + prune preserved |
| `deploy/hub.service` Node ExecStart | `bws-exec hub /opt/hub/current/hub` | Keep user `hub`, working dir, `PORT=4003` compatibility, add `APP_BASE_PATH` if required |
| `Dockerfile` Node runtime | Multi-stage Rust + Node build, slim Rust runtime | CA certs required for outbound HTTPS; no Node runtime; healthcheck `/healthz` |
| semantic-release npm-only bump | Bump `package.json` + `Cargo.toml` + `Cargo.lock` together | `.releaserc.json` already lists Cargo files; add sync step and test it |
| CodeQL JS/TS on `apps/*` | CodeQL JS/TS on `resources/js` (Rust unsupported) | Keep or drop per fleet template; do not leave a workflow scanning deleted paths |
| Dependabot npm + generic lanes | npm `/` + cargo `/` | Remove stale `/apps/tauri` lane only if template allows; keep fleet lanes intact where possible |

---

## 6. Configuration / Environment Compatibility

Phase 0 must audit the live production unit, `bws-exec hub` secret names and Caddy config,
then record every variable in `.env.example` and `src/config/`.

| Variable(s) | Current behavior | Migration rule |
| --- | --- | --- |
| `PORT` | Listen port, default `4003` (systemd sets `PORT=4003`) | Map to framework `SERVER_PORT` in `src/config/server.rs` / `src/main.rs` (TeleUploader/scraper pattern); keep default `4003` and accept both names |
| `PROMETHEUS_URL` | Default `http://127.0.0.1:9090` | Keep in `src/config/hub.rs`; 5 s query timeout preserved |
| `GITHUB_REPO_URL` | Default `https://github.com/asepharyana/hub` | Keep; feeds static dashboard link |
| `LLM_ROUTER_URL` | Default `https://ai.asepharyana.my.id/v1`; trailing slashes stripped | Keep exact name and normalization |
| `LLM_ROUTER_MODEL` | Default `free` | Keep |
| `LLM_ROUTER_API_KEY` | Published key default in source; env override (bws-exec strips `hub_` prefix) | Keep the published default and env override; never make it a required secret |
| `WEB_DIST_PATH` | Optional absolute SPA path; unset = API-only; broken = 503 | Retire in favor of Vite manifest in `public/build`; if ops still sets it, document as ignored or map compatibly after audit. `/healthz` must report build readiness equivalently |
| `NODE_ENV` | `development`/`production`/`test`; affects log level | Replace with framework `APP_ENV` (`local`/`testing`/`production`) and logging config; document retired variable |
| `APP_ENV`, `APP_URL`, `APP_KEY`, `APP_BASE_PATH`, `SERVER_PORT` | Not present today | Framework vars; document in `.env.example`. Prefer no `APP_KEY` requirement if read-only web group drops sessions/CSRF (Phase 0); otherwise generate with `cargo run -- key:generate` and store in the `hub` BWS app — never commit |
| `RUST_LOG` / framework log env | pino level only | Map to framework tracing; preserve production info level and no secret leakage |
| `DATABASE_URL` / `REDIS_URL` | Not used | Must not become required; boot without them |
| Trusted hosts | Caddy sends `Host: asepharyana.my.id` / `hub.asepharyana.my.id`; health probe uses `127.0.0.1:4003` | Configure `trust_hosts` (public domains + `localhost`, `127.0.0.1`, `[::1]`) or `APP_URL`; verify no 400 on public or loopback requests |
| Trusted proxies | Caddy on loopback forwards `X-Forwarded-*` | `trust_proxies(["127.0.0.1", "::1"])`; SEO origin uses forwarded proto/host with the existing sanitization rules |

Host state read at runtime (not env):

- `/etc/systemd/system` (regular `.service` files; ignore symlinks and `@` templates)
- `systemctl show` (batched, 2 s timeout, 4 MB buffer, keep partial stdout on non-zero exit)
- `ss -ltnH` (2 s timeout, unprivileged)
- `http://127.0.0.1:2019/config/apps/http/servers/srv0/routes/` (Caddy admin API, 3 s timeout)
- `/etc/hub/unit-ports.conf` (`unit=port`, comments/blanks ignored, last valid line wins)

Rule: no production env var or host-state source may silently stop working. Accept legacy
spellings in typed config, and only drop a name after auditing ops scripts and the live unit.

---

## 7. Phased Roadmap

Work happens on a dedicated branch (e.g. `feat/laravel-rust-migration`) so `main` remains
deployable; merge only when the full parity suite is green. Every phase records commands run
and evidence in the PR/commit description; do not mark a gate passed without real output.

### Phase 0 — Baseline, Contract Freeze, Framework Validation

Tasks:

1. Record baseline: Rust/Node/npm versions, `pnpm test` count (148 across 15 files), current
   route inventory, a captured `dashboard.getOverview` JSON fixture (with faked systemd,
   Prometheus, LLM and clock), HTML head snapshots for `/id`, `/en`, `/id/dashboard`,
   `/en/dashboard`, asset response headers (`content-type`, `cache-control`), and `/healthz`
   responses for ready/missing/disabled SPA states. Store fixtures under `tests/fixtures/`.
2. Audit production env and host assumptions: read the live `hub` unit, `bws-exec hub` secret
   names, Caddy config for both public hostnames, `/etc/hub/unit-ports.conf`, and confirm the
   service user's permissions for `systemctl show`, `ss`, `/etc/systemd/system` and the Caddy
   admin API.
3. Inspect the official starter (`laravel new example-app --rust` in scratch) and the pinned
   `laravel-rust 0.4.x` docs (`docs/` in the registry source); inspect reference repos
   (`TeleUploader`, `GitFerrum`, `GMW`, `scraper`) for `Cargo.toml`, `src/app.rs`,
   `src/config/`, `src/routes/`, `src/http/`, `src/testing.rs`, `vite.config.ts`,
   `deploy/`, and CI.
4. Spike/verify the framework capabilities this migration depends on:
   - compile/boot without `database-*`, `redis`, `sqs`, `opentelemetry`; confirm default
     features (`inertia`, `minijinja`) are enough;
   - Inertia page rendering from `resources/js`, root template `resources/views/app.html`,
     partial reloads/props refresh for polling, error page rendering, and whether the web group
     needs sessions/CSRF/`APP_KEY` for GET-only pages (and how to drop them if not);
   - per-request `<head>` injection (title, description, canonical, hreflang, OG, Twitter,
     JSON-LD) with escaping and no duplicate tags; whether the framework head API or view slots
     fit best;
   - routing: locale path params (`{locale}`), validation/redirect, 404 behavior, `/` redirect
     choice, and how Inertia handles client-side navigation between `/id`, `/en` and dashboards;
   - static serving from `public/` with Vite manifest, custom cache headers per path
     (`assets/*` immutable, others `must-revalidate`), 404 for missing `/assets/*`, and a
     clear failure (not a blank 200) when the build is missing;
   - JSON endpoint strategy: Inertia props only vs a JSON endpoint (`/api/overview` or a
     `/rpc/*` compatibility route); exact serialization of the overview shape and headers;
   - config: `PORT`→`SERVER_PORT` mapping, `APP_BASE_PATH`, trust hosts/proxies, `/healthz`
     JSON + framework `/up`;
   - process/HTTP clients: `tokio::process` for `systemctl`/`ss` with timeouts/partial stdout;
     `reqwest` or `laravel::http::client` for Prometheus, Caddy admin API and LLM probe;
   - in-process shared state (overview 5 s memo/in-flight, LLM telemetry 60 s TTL) in the
     framework container; confirm single-process serving or define a sharing strategy;
   - test harness: `#[laravel::test]` with `for_testing`, no-DB test boot, fake ports; frontend
     test runner choice (`node --test` vs `bun test`);
   - deploy: `resources/views`/`public` resolution from `/opt/hub/current` (`APP_BASE_PATH` or
     working directory), `bws-exec hub` env injection, artifact payload contents.
5. Decide and record in this plan: framework feature set, session/`APP_KEY` strategy,
   `/rpc` compatibility vs `/api/overview`, `/` redirect behavior, asset cache-header
   mechanism, package manager/lint (`npm` + `vite-plus` vs Biome), frontend test runner, and
   artifact deploy layout.

Deliverables: baseline fixtures + route inventory, env/host audit, verified spike results,
decisions recorded in this plan.

Exit criteria: every capability above has a verified answer with a citation to the pinned docs
or a runnable spike; no unverified framework assumption remains before Phase 1.

### Phase 1 — Single-Crate Scaffold and Monorepo Removal

Goal: replace the pnpm + moon workspace with the root Laravel Rust crate and npm single-package
layout, without yet porting hub behavior.

Tasks:

1. Record the legacy TypeScript tree SHA (the commit before removal) so old code is recoverable
   from git history, as with previous migrations.
2. Scaffold the root crate from `laravel new example-app --rust` (or the verified equivalent
   starter), rename package to `hub`, set `[lib] name = "app"`, binary `hub`, Rust 1.99+,
   edition 2024, keep starter files (`AGENTS.md`, `CLAUDE.md`, `.agents/skills/`,
   `.editorconfig`, `.gitattributes`, `.npmrc`, `LICENSE.md`, `storage/*/.gitignore`,
   `database/seeders/mod.rs`, `src/console/inspire.rs`, `src/listeners/mod.rs`,
   `src/config/services.rs`, `tests/` starter tests).
3. Move frontend source into `resources/`:
   - `apps/web/src/styles.css` → `resources/css/app.css`;
   - `apps/web/src/{components,lib,libs}` and route components → `resources/js/` (keep pure
     logic modules; TanStack/oRPC plumbing will be removed in Phase 4);
   - `apps/web/public/*` → `public/`;
   - `apps/web/index.html` → `resources/views/app.html` (Inertia root template with Vite entry,
     static head defaults and the inline theme bootstrap script).
4. Rewrite root manifests:
   - `package.json`: npm single package, reference-style scripts (`dev` with `concurrently`
     running `cargo run` + `vite`, `dev:server`, `dev:vite`, `build`, `types:check`, `check`,
     `types`, `bump`, `prepare` lefthook), dependencies for React/Inertia/Tailwind/Vite/GSAP/
     fonts/lucide/next-themes; remove moon/pnpm/TanStack/oRPC/oRPC-query/Biome if switching to
     vite-plus;
   - `vite.config.ts`: `laravel-vite-plugin` (`input: resources/js/app.tsx`,
     `refresh: resources/views/**`, `detectTls: false`), `@inertiajs/vite`, React, Tailwind,
     alias `@` → `resources/js`, host `127.0.0.1`, ignore `storage/**` and `target/**`;
   - `tsconfig.json` for `resources/js` + `vite.config.ts`; remove `tsconfig.base.json` and
     `#api` alias;
   - generate `package-lock.json` with npm; delete `pnpm-lock.yaml`, `pnpm-workspace.yaml`,
     `.moon/`, `biome.json` (if replaced), `apps/api/tsup.config.ts`, `apps/api/moon.yml`,
     `apps/web/moon.yml`.
5. Update `scripts/generate-brand-assets.py` to write `public/` instead of `apps/web/public`;
   update `.gitignore` for `target/`, `public/build`, `public/hot`, `storage/`, `.env*`,
   `node_modules`; add `build.rs`/`database` only as starter requires.
6. Delete `apps/` after the moves (old TS only in git history); remove `apps/api/dist` and
   `apps/web/dist` from the working tree.
7. Update `scripts/bump-version.mjs` (or add it) to keep `package.json`, `Cargo.toml` and
   `Cargo.lock` in sync; update `lefthook.yml` for cargo/npm checks.

Exit criteria: root is a single crate + single npm package; `cargo fmt --check`,
`cargo clippy --all-targets --locked -- -D warnings`, `cargo test --locked`, `cargo build
--release --locked` pass on the scaffold; `npm ci && npm run build` builds
`resources/js/app.tsx` into `public/build`; `cargo run -- route:list` works; no `apps/`,
`pnpm`, `moon` or workspace config remains.

### Phase 2 — Laravel Rust Runtime Skeleton, Config, Health, Head

Tasks:

1. Implement `src/main.rs` (`mimalloc` + `app::configure().run()`) and `src/app.rs`
   (`Application::configure()` with `.with_routing(...)`, `.with_middleware(...)`,
   `.with_head(...)` if used, `.with_services(...)` for dashboard state).
2. Create typed config sections in `src/config/`:
   - `server.rs`: framework server config + `PORT` → `SERVER_PORT` mapping (default 4003);
   - `hub.rs`: `PROMETHEUS_URL`, `GITHUB_REPO_URL`, `LLM_ROUTER_URL` (trailing-slash strip),
     `LLM_ROUTER_MODEL`, `LLM_ROUTER_API_KEY` (published default), optional compat fields;
   - `app.rs` / `services.rs` as needed for `APP_URL`, `APP_ENV`, logging, trust hosts.
3. Configure routing groups: web (Inertia pages + locale routes), API (health/overview),
   framework health `/up`. Configure middleware: trust proxies (`127.0.0.1`, `::1`), trust
   hosts (public domains + loopback, per Phase 0), Inertia middleware, request-id header
   preserving `x-request-id`, and session/CSRF/`APP_KEY` strategy per Phase 0.
4. Port `/healthz` as a framework handler with the exact `{status, spa}` contract:
   `ready` when the Vite build manifest/assets are servable, `missing` when the build is
   missing, `disabled` if the API-only mode is kept; 200/503 mapping preserved. Add `/up`.
5. Set up `src/testing.rs` (`for_testing(env!("CARGO_MANIFEST_DIR"))`, `APP_ENV=testing`,
   no DB/cache requirements) and port one smoke test (healthz + Inertia welcome/starter page).
6. Add `resources/views/app.html` with Vite directives (`vite("resources/js/app.tsx")` per
   starter gotcha), static head defaults, theme bootstrap; confirm no missing-manifest errors.

Exit criteria: app boots with legacy env (`PORT=4003`, `PROMETHEUS_URL`, `LLM_ROUTER_*`) and no
database; `/healthz` returns the expected JSON/status for ready/missing states; `/up` answers
200; an Inertia page renders through Vite; request-id header present; config tests pass.

### Phase 3 — Dashboard Domain and Infrastructure Parity (Rust)

Port the framework-free logic first, then the adapters and orchestration.

3.1 Domain and pure parsing:

- `dashboard/model.rs`: `Service`, `Capacity`, `NodeResources`, `LlmMetrics`, `DashboardLink`,
  `DashboardOverview`, `PublicAccess` with exact field names and nullability (serde
  `rename_all = "camelCase"`, optional fields as `Option<...>`, never default a missing metric
  to `0`).
- `dashboard/ports.rs`: traits `SystemdInspector`, `PrometheusClient`, `LlmRouterProbe`,
  `LlmTelemetry` as needed for fakes.
- Port `unit-discovery.ts` pure functions to `dashboard/systemd.rs` with unit tests for every
  baseline case: unit name filtering (regular `.service`, no symlinks, no `@` templates), dot
  names, ExecStart entry point parsing (program + interpreter script; skip extensionless paths
  and `KEY=value`), declared port parsing (`PORT=`, `*_PORT=`, `bws-exec` argv, `--port`,
  `--listen-address`, ignore URLs, range 1024–65535, sorted/deduped), timestamp parsing
  (`Sun 2026-10-11 04:09:09 WIB` → epoch ms, invalid → null), timer scheduling rules
  (oneshot + inactive + success + timer; last/next trigger), `ss` LISTEN parsing, unit outcome
  (Type/Result), uninstalled check (`ENOENT` vs `EACCES`), override file parsing (comments,
  blanks, typos, last line wins), Caddy route recursion/port join, live host filtering.

3.2 Infrastructure adapters:

- Systemd inspector: read `/etc/systemd/system`; run batched `systemctl show` via
  `tokio::process` with 2 s timeout, 4 MB max output, keep partial stdout on non-zero exit;
  run `ss -ltnH` (2 s); fetch Caddy admin API with a 3 s timeout via HTTP client (no shelling
  to `curl`); read `/etc/hub/unit-ports.conf`; map failures to empty/degraded results, never
  throw; preserve `LoadState=not-found` skip and missing-program drop.
- Prometheus client: 5 s timeout; instant query returns `None` on transport/HTTP/parse error
  or empty result; range query returns empty on failure if retained; parse first result value
  as f64.
- LLM probe: POST `{base_url}/chat/completions` with Bearer key, prompt
  `Reply with the single word: ok`, `max_tokens: 16`, 20 s timeout; require 200 + non-empty
  `choices`; compute latency, model, `tokSpeed = completion_tokens / seconds` rounded to 2
  decimals; failure sample `ok: false`, model if present, null latency/speed, `checkedAt`.
- LLM telemetry: 60 s TTL, single in-flight probe, `read()` never awaits network, starts a
  probe when stale, records rejection as failed sample, all-null before first sample.
- Public access: build `{baseUrl, model, apiKey, curl}` from the same config; JSON body
  `{"model": <model>, "messages":[{"role":"user","content":"Halo"}]}` serialized correctly.

3.3 Overview use case:

- `dashboard/overview.rs`: 5 s TTL memo + in-flight coalescing (only successful payload
  cached); run the same 8 PromQL queries concurrently; capacity pairs null unless total > 0
  and avail present; links = static GitHub link + live hosts of running web services; attach
  `llm` reading and `access`; no field the UI does not render; never fabricate zero.
- Wire concrete adapters and state in `src/app.rs` services/container (Arc/shared instance as
  the framework supports; verify single process).
- Tests: fakes for systemd/prometheus/probe/clock; golden JSON fixture from Phase 0 compared
  by JSON equality (field names, types, nulls).

Exit criteria: all ported dashboard tests pass in Rust with the same case intent as the TS
suites (`get-overview`, `llm-telemetry`, `public-access`, `systemd-inspector`,
`unit-discovery`); golden overview fixture matches; adapters degrade without host tools.

### Phase 4 — Inertia Pages, i18n, SEO Head, Assets, Polling

Tasks:

1. Inertia frontend skeleton in `resources/js/`:
   - `app.tsx`: `createInertiaApp` with `import.meta.glob` page resolution, `ThemeProvider`
     (next-themes) and layout wiring; Vite entry.
   - `pages/Portfolio.tsx` (from `PortfolioSheet`), `pages/Dashboard.tsx` (from
     `InspectionSheet`), `pages/Error.tsx` (CRT not-found/error page).
   - `layouts/SiteShell.tsx`: `SiteHeader`, i18n context provider (locale from Inertia prop),
     theme, shared overview data for header + page.
2. Port components/styles with no visual changes: `portfolio-sheet`, `access-panel`,
   `inspection-sheet`, `site-header`, motion components, `brand-logo`, `form-primitives`,
   `styles.css` → `resources/css/app.css`; preserve fonts, palette tokens, focus-visible,
   aria labels, reduced-motion rules, GSAP matchMedia behavior.
3. Locale routing in Rust:
   - `/` → locale entry by existing rules (server redirect or page-level redirect — record
     decision in Phase 0; default id; explicit path prefix always wins);
   - `/{locale}` portfolio for `id`/`en`; invalid locale redirects `/`;
   - `/{locale}/dashboard` dashboard for `id`/`en`;
   - 404/Error page for unknown routes.
4. Data and polling:
   - Portfolio/Dashboard receive `overview` (and `access` inside it) from the framework
     handler (Inertia props) or fetch the JSON endpoint;
   - preserve **one** 15 s request shared by header and dashboard (no two pollers), query
     staleTime ~10 s, no refetch on focus, single retry semantics if applicable; decide
     Inertia partial reload vs hook in Phase 0 and test the request count.
5. SEO head:
   - port `locale-head.ts` to `src/http/head.rs` (or view-slot helper): locale from path
     prefix then `Accept-Language` q-weights (default `id`), page kind portfolio/dashboard,
     origin from sanitized `X-Forwarded-Proto`/`X-Forwarded-Host`, title/description per
     page/locale, canonical, hreflang id/en/x-default, OG tags (type, site_name, title,
     description, url, locale, locale:alternate, image, image:type/width/height/alt), Twitter
     tags, JSON-LD (`Person` with sameAs GitHub/LinkedIn and knowsAbout, `WebSite`,
     `ProfilePage`/`WebPage`), attribute escaping, `<` escaped in JSON-LD, no duplicate tags;
   - render the resolved head into `resources/views/app.html` on first load and update
     `lang`/title/description on Inertia transitions via `lib/seo.ts`.
6. Static assets:
   - keep `public/` paths and contents (`brand/`, `og/`, favicons with `?v=2`, icons,
     `robots.txt`, `sitemap.xml`, `site.webmanifest`);
   - preserve cache headers: hashed Vite assets immutable 1 year; other public files 5 min
     must-revalidate; content types match the existing map;
   - missing `/assets/*` → 404; no HTML fallback for missing assets.
7. Port frontend tests into `resources/js`: format (28), verdict (6), i18n copy (6), detect
   (9), palette (4), projects i18n (3), projects (6), and replace the route-guard test with
   Inertia locale-routing assertions (Rust or TS). Add Rust tests for head rendering and
   Inertia page props.

Exit criteria: both pages render in both locales with identical copy/layout/design and SEO
tags; locale switch and theme toggle work; dashboard + header use one 15 s poll; all ported
frontend tests and new Inertia/head tests pass; `npm run build` succeeds; no TanStack Router,
TanStack Query, oRPC or `#api` imports remain.

### Phase 5 — HTTP Surface Compatibility, Errors, Cleanup

Tasks:

1. Implement the decided HTTP surface:
   - `GET /healthz` exact JSON/status;
   - `GET /up` framework health;
   - overview JSON endpoint (if chosen: `/api/overview` and/or `/rpc/dashboard.getOverview`
     compatibility) with exact `DashboardOverview` JSON, `GET` only, appropriate cache
     headers (`no-store` if decided), and unknown API paths returning JSON 404, never HTML;
   - `/rpc/health.ping` compatibility only if Phase 0 kept it; otherwise document removal
     and update `robots.txt` (currently `Disallow: /rpc/`) to match the new API prefix;
   - preserve `x-request-id` UUID header on all responses; preserve 500 JSON error shape or
     framework error behavior as decided;
   - preserve SPA/Inertia fallback semantics: valid client routes render, unknown paths render
     the Error page, missing build fails health/deploy;
   - verify path traversal safety for any custom file serving; prefer framework static
     serving with explicit tests.
2. Delete dead TS/framework code after parity: `apps/` leftovers, `presentation/orpc/`,
   `application/shared/errors.ts`, `libs/orpc`, `libs/tanstack-query`, TanStack routes,
   `routeTree.gen.ts`, `tsup.config.ts`, `.moon`, `biome.json`, pnpm files; remove unused
   frontend deps from `package.json` and regenerate `package-lock.json`.
3. Remove starter Welcome page/assets only after Portfolio/Dashboard/Error exist; keep
   starter files that do not conflict.
4. Update `README.md`, `PRODUCT.md`, `DESIGN.md` (if references to `apps/`/Hono/pnpm remain),
   `AGENTS.md`/`CLAUDE.md` to describe the single-crate Laravel Rust project; keep
   `CHANGELOG.md` generated by semantic-release.

Exit criteria: route/surface checklist (section 8) complete; contract tests green; no
references to removed frameworks or paths; `cargo run -- route:list` shows the full surface;
frontend build + tests green.

### Phase 6 — Deployment, CI, Release, Packaging, Documentation

Tasks:

1. `Dockerfile` rewrite: multi-stage (Rust build `cargo build --release --locked`; Node build
   `npm ci && npm run build`); runtime image includes `hub` binary, `public/` (including
   `public/build` and static assets), `resources/views`, CA certificates, non-root user,
   `EXPOSE 4003`, `HEALTHCHECK` against `/healthz` JSON, `CMD ["/app/hub"]` (or equivalent),
   no Node runtime; verify through CI, never local `docker build`.
2. Deploy workflow + host script:
   - CI build job: cargo build release, npm build, assemble payload tarball (binary,
     `public/` without `hot`, `resources/views`, `storage` dirs, deploy script if shipped),
     checksum, upload artifact;
   - deploy job: install restricted SSH key (GitFerrum pattern) or existing VPS SSH flow;
     host deploy script verifies run/SHA + digest, installs `/opt/hub/releases/<sha>`, flips
     `/opt/hub/current` atomically, restarts `hub.service`, health-checks `/` and `/healthz`
     (or `/up` + `/healthz`), rolls back to previous release on failure, prunes old releases
     (keep live + rollback target);
   - `deploy/hub.service`: `ExecStart=/usr/local/bin/bws-exec hub /opt/hub/current/hub`,
     `WorkingDirectory=/opt/hub/current`, `Environment=PORT=4003` (compat) and
     `APP_BASE_PATH` if required, keep `User=hub`, `Restart=on-failure`;
   - update/replace `scripts/deploy-direct.sh` and `scripts/tests/prune-release-cap.sh` to
     test the new prune/rollback logic against fixtures.
3. CI workflows:
   - add/update `ci.yml` (PR + main): Rust job (`cargo fmt --check`,
     `cargo clippy --all-targets --locked -- -D warnings`, `cargo test --locked`,
     `cargo build --release --locked`, `cargo run -- route:list`) and frontend job
     (`npm ci`, `npm run check`, `npm run types:check`, `npm run test`, `npm run build`);
   - update `deploy.yml` to run the same gates before build/deploy; keep `main`-only deploy
     guard (`github.ref == 'refs/heads/main'`);
   - update `release.yml`/`.releaserc.json`: semantic-release bumps `package.json` and syncs
     `Cargo.toml` + `Cargo.lock` (script/hook), commits all three, validates tag against both;
     GHCR image list unchanged (`.github/docker-images.json`); CodeQL decision (JS/TS on
     `resources/js`, or remove per fleet template); Dependabot lanes updated for cargo/npm and
     stale `/apps/tauri` lane audited.
4. npm scripts / hooks: `dev` (concurrently server + vite), `dev:server` (nodemon watching
   `src`, `Cargo.toml`, `.env`, running `cargo run`), `dev:vite`, `build`, `types:check`,
   `check` (`vp check`), `test`, `bump` (`node scripts/bump-version.mjs`), `prepare` (lefthook
   install); `lefthook.yml` pre-commit/pre-push gates matching reference repos.
5. Docs: rewrite README (stack, layout, dev, test, build, env, deploy, release), update
   PRODUCT/DESIGN references to the old monorepo, update `.env.example`, `rustfmt.toml`,
   `.gitignore`, `.dockerignore`.

Exit criteria: CI green from a clean checkout; Docker image builds and serves `/` + `/healthz`
(verified by CI); deploy script dry-run (`SKIP_RESTART=1`/isolated dirs) passes; rollback and
prune tests pass; version bump + release tag validation work with root manifests; all
production env vars map to typed config; docs match the tree.

### Phase 7 — Cutover and Post-Migration Cleanup

Tasks:

1. Merge the migration branch only after Phase 2–6 gates pass; deploy through the workflow and
   watch startup/health/logs.
2. Production smoke checks:
   - `/`, `/id`, `/en`, `/id/dashboard`, `/en/dashboard`, invalid locale, unknown path;
   - SEO tags with `curl` for id/en and portfolio/dashboard (lang, title, description,
     canonical, hreflang, OG, Twitter, JSON-LD, no duplicates), forwarded host/origin;
   - `/healthz` JSON 200, `/up` 200, overview JSON shape (if kept), unknown API JSON 404;
   - static assets, favicons, brand/OG images, robots/sitemap/manifest, cache headers,
     missing asset 404;
   - live dashboard data: systemd units, hostnames from Caddy, Prometheus metrics, LLM router
     probe; 15 s polling; locale switch; theme toggle; mobile viewport; reduced motion;
   - graceful restart/rollback check.
3. Confirm zero remaining references to `apps/`, pnpm, moon, Hono, oRPC, TanStack Router,
   TanStack Query, tsup, Biome, `WEB_DIST_PATH` (unless documented compat); update
   README/CHANGELOG as required.
4. Keep the previous release for rollback; after a stable window remove old workspace build
   artifacts and document the final architecture.

Exit criteria: production confirmed healthy on Laravel Rust; rollback window passed; docs
match the tree; no dead migration scaffolding left behind.

---

## 8. Surface / Contract Migration Checklist

Capture the canonical inventory in Phase 0 from the current app and fixtures. Every item must
be checked off with a test or smoke result:

- [ ] `/` locale entry (language negotiation; redirect or page behavior recorded and tested);
- [ ] `/id`, `/en` portfolio page (Inertia) — copy, layout, theme, motion, accessibility;
- [ ] `/id/dashboard`, `/en/dashboard` dashboard page (Inertia) — live data, null states;
- [ ] invalid locale path redirects to `/`; unknown route renders the CRT error page;
- [ ] `/healthz` JSON `{status, spa}` with 200/503 for ready/missing/disabled;
- [ ] `/up` framework health 200;
- [ ] overview JSON endpoint / Inertia props — exact `DashboardOverview` fields:
      `services[{name,state,kind,result,schedule,hasWeb,hosts}]`,
      `node{cpu,ram,disk,cpuCores,ramBytes{used,total},diskBytes{used,total}}`,
      `links[{url,label}]`, `llm{reachable,model,latencyMs,tokSpeed,checkedAt}`,
      `access{baseUrl,model,apiKey,curl}`;
- [ ] unknown API paths (and `/rpc/*` if removed or kept) answer JSON 404, never HTML;
- [ ] `x-request-id` UUID header on every response;
- [ ] 500 error behavior (JSON/Inertia) without leaking internals;
- [ ] static `/assets/*` hashed files immutable 1 year; missing `/assets/*` → 404;
- [ ] public files content types + 5 min must-revalidate; favicon links unchanged;
- [ ] `robots.txt`, `sitemap.xml`, `site.webmanifest` paths/content preserved (robots updated
      only if API prefix changes);
- [ ] client-route fallback for Inertia pages; broken/missing build fails health/deploy;
- [ ] SEO head tags per locale/page (title, description, canonical, hreflang, OG, Twitter,
      JSON-LD) with escaping and no duplicates; client updates on navigation;
- [ ] dashboard semantics: null never 0, 8 PromQL queries only, capacity pairs, links only
      running web services with live hosts;
- [ ] systemd discovery parity: unit filtering, ENOENT/EACCES, timers, ports, overrides, Caddy
      join, ss filter, degradation;
- [ ] LLM probe parity: timeout, max_tokens, choices check, tokSpeed, failure sample, 60 s TTL,
      non-blocking, single in-flight;
- [ ] overview memo: 5 s TTL + in-flight coalescing, successful-only caching;
- [ ] 15 s single shared poll for header + dashboard; stale/focus/retry behavior;
- [ ] id/en copy parity, project catalogue, theme toggle, reduced-motion path, focus rings,
      aria labels, responsive layout.

---

## 9. Testing Strategy

Port every existing test suite to its target harness, preserving case intent and assertions.

| Existing suite | Cases | Target |
| --- | ---: | --- |
| `get-overview.test.ts` | 12 | Rust unit tests with fake systemd/Prometheus/LLM/clock + golden JSON fixture |
| `llm-telemetry.test.ts` | 5 | Rust unit tests with injected clock and fake probe |
| `public-access.test.ts` | 2 | Rust unit tests for field reuse and JSON body validity |
| `systemd-inspector.test.ts` | 6 | Rust tests with fake discovery inputs and trait fakes |
| `unit-discovery.test.ts` | 45 | Rust pure-function tests (unit names, entry points, ports, timestamps, timers, outcomes, ENOENT/EACCES, overrides, ss, Caddy join) |
| `app.test.ts` | 5 | Rust HTTP tests: route shapes, request id, `/healthz`, unknown API JSON 404, fallback + asset 404 |
| `locale-head.test.ts` | 8 | Rust head tests against the real `resources/views/app.html` template / snapshots |
| `format.test.ts` | 28 | TS tests in `resources/js/lib/dashboard/` (unchanged logic) |
| `verdict.test.ts` | 6 | TS tests in `resources/js/lib/dashboard/` |
| `i18n.copy.test.ts` | 6 | TS tests in `resources/js/lib/` |
| `i18n/detect.test.ts` | 9 | TS tests in `resources/js/lib/i18n/` + Rust negotiation parity test |
| `palette.test.ts` | 4 | TS tests reading `resources/css/app.css` |
| `projects.i18n.test.ts` | 3 | TS tests in `resources/js/lib/` |
| `projects.test.ts` | 6 | TS tests in `resources/js/lib/` |
| `-index.guard.test.ts` | 3 | Replace with Inertia locale-routing tests (Rust integration + TS where applicable) |

Additional required tests:

- overview JSON contract snapshot (keys/types/null cases) compared against the Phase 0 fixture;
- Prometheus failure → null/[]; only the 8 rendered queries; capacity pair null rules;
- links only running web services with live hosts; one link per hostname;
- LLM probe success/failure/401/no-choices/timeout/tokSpeed rounding; telemetry TTL,
  non-blocking read, single in-flight, rejection sample, all-null cold start;
- systemd command timeout/partial stdout/non-zero exit; template/symlink filtering; EACCES vs
  ENOENT; bws-exec port extraction; Caddy route recursion; listening-port join; override parsing;
- SEO: exact tags, escaping, forwarded origin sanitization, Accept-Language q-weights, JSON-LD
  graph types, no duplicate tags after client navigation;
- Inertia pages render both locales with expected props; locale switch preserves subpath;
  theme toggle; reduced-motion CSS path; 15 s polling single request;
- static assets: MIME types, cache headers, 404 for missing hashed assets, traversal safety;
- config: `PORT`/`SERVER_PORT` mapping (default 4003), defaults, trailing slash strip, published
  key default, trust hosts for public domains + loopback;
- deploy script prune/rollback fixture test updated for the new script; release version sync
  test for `package.json`/`Cargo.toml`/`Cargo.lock`.

Gate commands (run before every merge/phase completion):

```bash
cargo fmt --all -- --check
cargo clippy --all-targets --locked -- -D warnings
cargo test --locked
cargo build --release --locked
cargo run -- route:list

npm ci
npm run check
npm run types:check
npm run test
npm run build

bash scripts/tests/prune-release-cap.sh   # or the renamed deploy-script test
```

Dockerfile verification is through GitHub Actions, not local `docker build`. Do not claim
completion from compilation alone; include actual command output in the report.

---

## 10. Risks and Open Questions (resolve in Phase 0)

1. **Framework without a database**: hub has no tables or persistence. Verify `laravel-rust`
   0.4 compiles and boots with default features and no `database-*`. If some starter path
   requires a database feature, keep it lazy and record the reason; never require a reachable
   database to boot.
2. **Sessions / `APP_KEY` / CSRF on read-only pages**: the framework `web` group defaults may
   include cookie encryption, sessions and CSRF, which need `APP_KEY` and can 500 every page
   without it. Hub is GET-only and stateless. Decide whether to drop `EncryptCookies` /
   `StartSession` / `PreventRequestForgery` from the web group (skill-documented pattern) or
   provide `APP_KEY` via `bws-exec hub`. Test production-like boot with and without `APP_KEY`.
3. **Trust hosts / `APP_URL`**: `TrustHosts` rejects unknown `Host` values with 400; production
   uses `asepharyana.my.id` and `hub.asepharyana.my.id`, health checks use `127.0.0.1`. Configure
   trust hosts or `APP_URL` and test both public and loopback requests, plus the exact Host
   used by any external monitor.
4. **oRPC contract**: `/rpc/health.ping` and `/rpc/dashboard.getOverview` are consumed by the
   SPA only. Replacing them with Inertia props / `/api/overview` changes the wire; decide
   whether any external caller relies on `/rpc/*` (also update `robots.txt`). `/healthz` is the
   deploy probe and must remain exact.
5. **Shared 15 s polling**: TanStack Query collapsed header + dashboard into one request via a
   shared key. Inertia partial reload vs a hook polling a JSON endpoint must keep a single
   request per 15 s, avoid full page reload/flicker, and preserve error/stale handling
   (`refetchOnWindowFocus: false`, stale ~10 s, retry 1).
6. **Locale routing behavior**: `/` currently redirects client-side with `navigator.languages`
   while the server head uses `Accept-Language`; a server-side redirect changes observable
   behavior for bots/JS-off and for `/dashboard` (currently not a route). Decide the exact
   contract (server redirect vs Inertia page redirect), test invalid locales and `/dashboard`,
   and keep `/id`/`/en` paths unchanged.
7. **SEO head implementation**: the framework head API may not cover arbitrary meta tags and
   JSON-LD per request. Fall back to rendering a head fragment/slot in `resources/views/app.html`
   from a Rust head function; preserve escaping, origin sanitization, no-duplicate behavior and
   client-side updates.
8. **Static asset serving and cache headers**: Vite emits `public/build/manifest.json` and
   hashed assets; framework static serving may apply different cache headers. Implement explicit
   asset/static handling (or middleware) to match immutable 1-year hashed assets and 5-min
   others, return 404 for missing `/assets/*`, and never serve HTML for missing assets. A
   missing build must fail `/healthz`/deploy, not serve a blank 200.
9. **Host tooling and permissions**: production `hub` user reads `/etc/systemd/system`,
   `/etc/hub/unit-ports.conf`, runs `systemctl show` and `ss -ltnH` unprivileged, and reaches
   Caddy admin API on loopback. Container images lack systemd/Caddy/ss, so dashboard is
   empty/degraded there — document and test with fakes. Keep command timeouts, partial stdout
   behavior and ENOENT/EACCES split.
10. **Framework beta drift**: `laravel-rust 0.4.x` is pre-1.0. Pin the version, read bundled
    docs, re-verify signatures each phase; do not copy APIs from `main`/`0.x`.
11. **Deploy asset resolution**: the release dir has no `.env`; framework resolves
    `resources/views`, `public` and `storage` relative to working directory / `APP_BASE_PATH`.
    Set it in the unit/deploy and verify views, Vite manifest and static assets load from
    `/opt/hub/current`; `bws-exec hub` supplies env; rollback must keep assets and binary in
    the same release directory.
12. **Version sync**: semantic-release bumps `package.json`; `Cargo.toml`/`Cargo.lock` must
    match or release tag validation breaks. Add a sync step and test it; `.releaserc.json`
    already lists Cargo files in git assets.
13. **Dockerfile**: current file is stale (Next.js comments, Node runtime). New image needs CA
    certificates for outbound HTTPS (Prometheus/LLM/Caddy admin), runtime assets, non-root
    user, `/healthz` healthcheck; verify only through CI.
14. **Frontend library swap**: removing TanStack Router/Query and oRPC for Inertia may change
    hydration, scroll restoration (`scrollRestoration: true` today), error/not-found handling,
    theme pre-paint script and GSAP lifecycle. Verify each page and reduced-motion path;
    preserve fonts, pixel-art assets and palette tests.
15. **Test runners and harness**: Rust integration tests must boot without DB; configure
    `APP_ENV=testing`, no external Prometheus/systemd/Caddy needed (fakes). Decide frontend
    runner (`node --test` vs `bun test`) and ensure CI Node version supports TS test files.
16. **Brand generator path**: `scripts/generate-brand-assets.py` writes `apps/web/public`; update
    to `public/` without unintentionally rewriting tracked PNGs.
17. **Workflow/dependency metadata**: CodeQL currently scans `apps/*`; Dependabot has a stale
    `/apps/tauri` lane. Update/remove only after checking the fleet templates so other repos'
    shared workflows are not broken.
18. **Single-process state**: overview memo and LLM telemetry live in memory. Confirm the
    framework serves from one process; if it ever forks/multi-processes, probes could multiply
    and memoization would fragment — record and test.

---

## 11. Operating Rules for Implementation Agents

1. Inspect before editing; read the pinned crate's `docs/` for every framework API you touch.
2. Work in small vertical slices; keep the branch compiling and its tests passing after each
   slice. Do not start the next slice while the previous gate is red.
3. Never invent framework APIs or imports; verify against the installed crate and reference
   repos (`TeleUploader`, `GitFerrum`, `GMW`, `scraper`, `pr-agent-server`).
4. Preserve public behavior and the visual design first; cleanup/refactors second.
5. Keep domain parsing/probe logic intact unless a compile-boundary change requires a minimal
   adapter; do not "improve" dashboard semantics during this migration.
6. Update this plan's checklists/decisions when a phase decision is made (especially Phase 0);
   keep documentation truthful.
7. Report exactly: what changed, files/modules, commands run, pass/fail results, known
   limitations, next task. No completion claims without executed evidence.
8. Do not run local `docker build`; verify Dockerfile changes through GitHub Actions.

---

## 12. Definition of Done

The migration is done only when:

- one root Cargo package `hub` with `[lib] name = "app"` and binary `hub` exists; `apps/`,
  pnpm workspace, moon, tsup and Biome-era config are gone; npm + `package-lock.json` is the
  single frontend package;
- `laravel-rust` owns application startup, routing, config, middleware, Inertia pages,
  views/head, logging and test harness; no Hono/oRPC/TanStack/Zod/pino code remains;
- no database, auth or new product feature was introduced;
- all public URLs, `/healthz`/`/up`, dashboard JSON contract, systemd/Prometheus/LLM semantics,
  static assets/cache headers, SEO head, i18n copy, Signal Room design, theme, motion,
  accessibility and 15 s shared polling are preserved and verified by tests + running smoke
  checks;
- all 148 baseline test cases are ported or replaced with equivalent coverage, and the new
  Rust/frontend contract tests pass;
- CI gates, Docker build (verified via CI), artifact deploy + rollback + prune, release version
  sync and docs updates all pass;
- README/docs/`.env.example`/`PRODUCT.md` describe the actual Laravel Rust single-crate project;
- no known regression, hidden fallback, or unverified framework assumption remains.
