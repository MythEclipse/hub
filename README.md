# hub

Personal portfolio and live infrastructure monitor.

**Live:** <https://asepharyana.my.id>

One **Laravel for Rust** application crate at the repository root. The server
scrapes systemd and Prometheus and renders Inertia + React pages built by Vite.

## Stack

| Layer   | Tech                                                                  |
| ------- | --------------------------------------------------------------------- |
| Server  | Rust 1.99+, edition 2024, `laravel-rust` 0.4                            |
| Pages   | Inertia v3 + React 19 + TypeScript + Tailwind v4 + Vite Plus           |
| Data    | Rust handlers for systemd, Prometheus, Caddy and the 9router probe     |
| Lint    | `cargo fmt` / `cargo clippy`; `vp check` / `vp fmt`; `tsc --noEmit`    |
| Tests   | `cargo test`; `node --test` for frontend and scripts                   |

No database, no auth, no multi-tenancy — the dashboard is read-only and the
portfolio is public, so none of that machinery has anything to do here.

## Layout

```
src/                 Laravel for Rust app: app.rs, routes/, http/, dashboard/, config/
resources/js/        Inertia pages, components, i18n, dashboard formatting, tests
resources/views/     app.html shell with Vite directives and static head defaults
resources/css/       Signal Room palette and Tailwind entry
public/              brand/, og/, favicons, robots.txt, sitemap.xml, manifest
database/            framework scaffold (no migrations required at runtime)
deploy/              hub.service — the systemd unit the VPS runs
scripts/             deploy-direct.sh, bump-version.mjs, brand generator, tests
tests/               Rust HTTP feature tests
```

The dashboard domain lives under `src/dashboard/` with no HTTP concerns: systemd
discovery and parsing, Prometheus queries, Caddy hostname join, listening-port
filter, LLM probe/telemetry, overview memoization and public access data are
unit-tested with fakes and without host tooling.

## Pages

| Route                             | Description                                                        |
| --------------------------------- | ------------------------------------------------------------------ |
| `/`                               | Redirects to `/id` or `/en` using `Accept-Language` (default `id`) |
| `/id`, `/en`                      | Portfolio landing — hero, about, skills, project catalogue         |
| `/id/dashboard`, `/en/dashboard`  | Live infrastructure monitor — systemd services, Prometheus metrics |
| `/api/overview`                   | Dashboard JSON contract used by the shared 15 s poll               |
| `/healthz`                        | `{status, spa}` readiness JSON with 200/503                        |
| `/up`                             | Framework liveness check (200)                                     |

Unknown API paths answer JSON 404. Missing hashed assets answer a plain 404 and
never the HTML fallback. Unknown client routes render the CRT error page.

The project catalogue is static data in `resources/js/lib/projects.ts`. Every
entry is a project that exists in a repo under `github.com/MythEclipse`, and
every `Live` link was checked against its hostname. `projects.test.ts` guards the
structural invariants (no duplicate names, https-only links, no empty fields);
prose accuracy remains a review responsibility.

The header and both pages share one `OverviewProvider`, seeded from the Inertia
`overview` prop and refreshed from `/api/overview` every 15 s, so the header and
page cost a single request.

## Dev

Requires **Node >= 22.18** (or 24/26), **npm**, **Rust 1.99+** with `rustfmt` and
`clippy`.

```bash
npm ci
npm run dev       # concurrently: cargo run (:4003) + Vite (:5173)
```

- Server: <http://localhost:4003> (health: `/healthz`, `/up`, API: `/api/overview`)
- Vite dev server: <http://localhost:5173>

```bash
npm run check        # lint + format check (vp check)
npm run check:fix    # auto-fix formatting/lint
npm run types:check  # tsc --noEmit
npm run test         # node --test (frontend + scripts)
npm run build        # Vite build -> public/build
cargo test           # Rust unit + HTTP tests
cargo clippy --all-targets -- -D warnings
cargo fmt --check
```

`npm run prepare` installs the lefthook git hooks when run inside a git
checkout. The hooks gate formatting/typecheck on commit and `cargo check` plus
frontend checks on push; version bumps belong to semantic-release on `main`.

## Deploy

`main` pushes run `.github/workflows/deploy.yml`: parallel `rust` and `frontend`
checks (fmt, clippy, tests, route list, deploy script syntax, prune-cap fixture,
lint, typecheck, frontend build), then a `build` job that compiles
`cargo build --release --locked` and the Vite bundle once, packages
`payload.tar.gz` (`bin/hub`, `public/`, `resources/views/`,
`deploy/hub.service`) with `payload.sha256`, and uploads the `hub-release`
artifact. The `deploy` job ships `scripts/deploy-direct.sh` and a short-lived
`GITHUB_TOKEN` over SSH stdin; the VPS pulls the artifact directly from GitHub
Actions, verifies its sha256 digest, installs it under `/opt/hub/releases/<sha>`,
preflights the unit's `ExecStart`, flips the `/opt/hub/current` symlink
atomically, restarts `hub` and health-checks `http://127.0.0.1:4003/healthz`,
rolling back on failure and pruning to the live release plus one rollback
target. No git clone, Node, or Rust toolchain is needed on the VPS.

The Laravel for Rust binary serves both the Inertia pages and the JSON API on
port 4003, so there is one process and no CORS. The health probe is `/healthz`;
it returns 503 when the Vite build manifest is missing, so a broken release
fails the deploy gate instead of serving a blank 200.

### VPS setup

The unit must exist on the host and is versioned at `deploy/hub.service`:

```bash
sudo cp deploy/hub.service /etc/systemd/system/hub.service
sudo systemctl daemon-reload && sudo systemctl enable --now hub
```

Runtime env comes from Bitwarden Secrets Manager via `bws-exec hub` (keys are
stored as `hub_<NAME>` and the prefix is stripped). The release directory has
no `.env`; the unit sets `APP_BASE_PATH=/opt/hub/current` so views, assets and
`public/build` resolve through the `current` symlink. Rollback flips the symlink
back and restarts; binary and assets always travel together.

Secrets used: `VPS_HOST`, `VPS_USER`, `SSH_PRIVATE_KEY`; runtime secrets live in
BWS under the `hub` app.

## Env

| Variable             | Default                           | Notes                                                        |
| -------------------- | --------------------------------- | ------------------------------------------------------------ |
| `SERVER_HOST`        | `127.0.0.1`                       | listen address                                               |
| `SERVER_PORT`        | `4003`                            | `PORT` is read when `SERVER_PORT` is unset (legacy compat)   |
| `PROMETHEUS_URL`     | `http://127.0.0.1:9090`           | Prometheus base URL                                          |
| `GITHUB_REPO_URL`    | `https://github.com/asepharyana/hub` | static dashboard link                                    |
| `LLM_ROUTER_URL`     | `https://ai.asepharyana.my.id/v1` | 9router base URL; trailing slash stripped                    |
| `LLM_ROUTER_MODEL`   | `free`                            | model id sent with every probe and published in the example  |
| `LLM_ROUTER_API_KEY` | published key (in source)         | deliberately not a secret; env var overrides                 |
| `WEB_DIST_PATH`      | unset                             | legacy override for readiness; normal deploys use `public/build/manifest.json` |
| `HUB_CORS_ORIGINS`   | unset                             | comma-separated allowed origins for `/api/*`; empty allows any origin |
| `APP_KEY`            | unset                             | not required: the read-only web group drops cookie/session/CSRF middleware |

### The LLM router reading

The ROUTER block used to be scraped from `llm_api_*` Prometheus series. Those
series stopped existing when the router moved to 9router, so every field
rendered `—` and a dead query looked like a quiet router. It is now measured by
calling the router: one short completion, timed, sampled at most once a minute
and never awaited by the request that reads it.

`LLM_ROUTER_API_KEY` is the **published** credential, not a secret. The endpoint
is open on purpose so a visitor can call the router the dashboard reads, and the
key is the thing the page exists to hand out — so it defaults to the real value
in source and the FREE ACCESS block works on a host with no environment at all.
Making it a required Bitwarden secret only meant the one thing the page
publishes was missing until someone remembered to inject it. Rotate by editing
the default, or set `hub_LLM_ROUTER_API_KEY` to override it.

Service links need no configuration. The hostname is usually not the unit name
(`pr-agent-server` is served at `pr-agent`), so it is not composed from a base
domain: it is read from Caddy's live config and joined to the unit on the port
behind it. A hostname is only offered when `ss` shows that port accepting, so a
retired site drops off the dashboard on its own.

The one manual file is `/etc/hub/unit-ports.conf` (`unit=port`), covering units
whose port `bws-exec` injects from Bitwarden at exec time and which therefore
exists nowhere on disk. Everything else is read live.

## Releases and container images

Every push to `main` is analysed by [semantic-release](https://semantic-release.gitbook.io/).
The commit prefix decides the version bump — nobody types a version number:

| Commit                                             | Result                           |
| -------------------------------------------------- | -------------------------------- |
| `feat(scope): …`                                   | minor bump                       |
| `fix(scope): …`                                    | patch bump                       |
| `BREAKING CHANGE:` in the footer                   | major bump                       |
| `chore`, `ci`, `docs`, `refactor`, `test`, `build` | patch bump, or no release at all |

A release publishes a tag, a GitHub Release and the changelog via
semantic-release. Before committing, `@semantic-release/exec` runs
`node scripts/bump-version.mjs <version>`, which writes the same version into
`package.json`, `package-lock.json`, `Cargo.toml` and `Cargo.lock` so the
release tag, npm manifest and Rust crate can never disagree. Pushing the `v*`
tag (or dispatching `release.yml`) then validates the tag against
`Cargo.toml`, builds the static musl binaries for amd64 and arm64, uploads
`hub-linux-<arch>.tar.gz` to the GitHub Release, and pushes one multi-arch
container image to GHCR at exactly that version, so an image tag always
matches a git tag:

This repo publishes 1 image(s):

| Package | Image                               |
| ------- | ----------------------------------- |
| `hub`   | `ghcr.io/mytheclipse/hub:<version>` |

Pull one without touching the registry UI:

```bash
docker pull ghcr.io/mytheclipse/hub:<version>
```

The release workflow builds frontend assets once, then builds static musl Rust
binaries once each for amd64 and arm64. It packages both binaries and their
assets into GitHub Release archives, then builds a multi-arch `alpine:3.21`
image from those prebuilt binaries (no Node or Rust toolchain in Docker). The
runtime has CA certificates, a non-root `hub` user, `public/` (including
`public/build`), `resources/views`, and a `/healthz` `HEALTHCHECK`. Stable
releases publish both `:<version>` and `:latest`; prereleases do not move
`:latest`.

### Release pipeline

`.github/workflows/release.yml` runs on a `v*` tag push or `workflow_dispatch`:

1. `prepare` validates that the tag equals `[package].version` in `Cargo.toml`
   and creates the GitHub Release if it does not exist.
2. `frontend` builds the Vite assets once and shares them as an artifact.
3. `build` runs a matrix over `x86_64-unknown-linux-musl` (amd64) and
   `aarch64-unknown-linux-musl` (arm64), packaging
   `hub-linux-<arch>.tar.gz` (binary + `public/` + `resources/views` +
   `deploy/hub.service`) and uploading it to the GitHub Release.
4. `docker` stages those prebuilt binaries as `amd64/hub` and `arm64/hub`,
   builds `linux/amd64,linux/arm64` with buildx/QEMU, and pushes
   `ghcr.io/mytheclipse/hub:<version>` (plus `:latest` for stable releases).

Prereleases (`1.2.0-rc.1`) are tagged but never promote `latest`.
`.github/docker-images.json` no longer drives the build; it is kept only as
documentation of the published package.

### If a release fails

Check the run, then fix forward with a normal commit — do not re-tag by hand:

```bash
gh run list --workflow=release.yml --limit 5
gh run view <run-id> --log-failed
```

A release run is triggered only by a `v*` tag or a manual dispatch, and fails
immediately if the tag does not match `Cargo.toml`'s version.
