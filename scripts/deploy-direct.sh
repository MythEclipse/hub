#!/usr/bin/env bash
#
# Direct Rust + Vite + systemd deploy for hub.
#
# .github/workflows/deploy.yml scps THIS file out of the checkout of the commit
# being deployed and runs it on the VPS as:
#
#     bash /tmp/hub-deploy-direct.sh <git-sha> <ref>
#
# The script is shipped from the checkout (never read from the running payload)
# so the deploy logic always matches the commit that is being released.
#
# Flow:
#   1. clone <git-sha> into $RELEASES_DIR/<git-sha>
#   2. npm ci && npm run build, then cargo build --release --locked
#   3. atomically flip the $CURRENT_LINK symlink to the new release
#   4. restart the systemd unit
#   5. health-check GET /healthz with curl --retry (no sleep loops)
#   6. on failure: flip back to the previous release, restart, re-check
#   7. prune old releases (keeps $KEEP_RELEASES newest, never the active one)
#
# Overrides (defaults are the production values; used for verification runs):
#   RELEASES_DIR CURRENT_LINK UNIT HEALTH_URL DEPLOY_REPO_URL KEEP_RELEASES
#   SKIP_RESTART=1  -> skip the systemd restart (verification only)
set -Eeuo pipefail

REPO_URL="${DEPLOY_REPO_URL:-https://github.com/MythEclipse/hub.git}"
RELEASES_DIR="${RELEASES_DIR:-/opt/hub/releases}"
CURRENT_LINK="${CURRENT_LINK:-/opt/hub/current}"
PREV_DIR="${CURRENT_LINK}.previous"
UNIT="${UNIT:-hub}"
PORT="${PORT:-4003}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:${PORT}/healthz}"
# Total on disk, live included: 2 = the live release + one rollback target.
KEEP_RELEASES="${KEEP_RELEASES:-2}"
SKIP_RESTART="${SKIP_RESTART:-0}"

log() { printf '[deploy] %s\n' "$*"; }
die() { printf '[deploy] ERROR: %s\n' "$*" >&2; exit 1; }

SHA="${1:-}"
REF="${2:-main}"
[ -n "$SHA" ] || die "usage: $0 <git-sha> [ref]"

# ── privileges ─────────────────────────────────────────────────────────────
# Writes under /opt/hub and systemctl need root when the deploy user is not
# root itself; use passwordless sudo when available, plain commands otherwise.
as_root() {
  if [ "$(id -u)" -eq 0 ]; then
    "$@"
  elif sudo -n true 2>/dev/null; then
    sudo -n "$@"
  elif command -v sudo >/dev/null 2>&1; then
    sudo "$@"
  else
    "$@"
  fi
}

# ── toolchain ──────────────────────────────────────────────────────────────
command -v node  >/dev/null 2>&1 || die "node not found on PATH"
command -v npm   >/dev/null 2>&1 || die "npm not found on PATH"
command -v cargo >/dev/null 2>&1 || die "cargo not found on PATH"
command -v git   >/dev/null 2>&1 || die "git not found on PATH"
command -v curl  >/dev/null 2>&1 || die "curl not found on PATH"
log "node $(node -v) | npm $(npm -v) | $(cargo --version) | user $(id -un)"

# ── state captured before we touch anything ────────────────────────────────
PREV_TARGET=""
if [ -L "$CURRENT_LINK" ]; then
  PREV_TARGET="$(readlink "$CURRENT_LINK")"
elif [ -d "$CURRENT_LINK" ]; then
  # First deploy: /opt/hub/current is a real directory (pre-symlink payload).
  PREV_TARGET="$PREV_DIR"
fi
ACTIVATED=0

rollback() {
  # Deliberately defensive: never let rollback itself abort the script.
  set +e
  trap - ERR
  log "ROLLING BACK"
  if [ -n "$PREV_TARGET" ] && [ -e "$PREV_TARGET" ]; then
    log "restoring $CURRENT_LINK -> $PREV_TARGET"
    tmp="${CURRENT_LINK}.rollback.$$"
    as_root ln -sfn "$PREV_TARGET" "$tmp" && as_root mv -Tf "$tmp" "$CURRENT_LINK"
  else
    log "no previous release to restore (nothing to roll back to)"
  fi
  if [ "$SKIP_RESTART" != "1" ]; then
    as_root systemctl restart "$UNIT"
    health_check || log "WARNING: service still unhealthy after rollback"
  fi
}

on_error() {
  local rc=$? line="$1"
  log "step failed at line $line (exit $rc)"
  if [ "$ACTIVATED" = "1" ]; then
    rollback
  fi
  exit "$rc"
}
trap 'on_error $LINENO' ERR

health_check() {
  log "health-check $HEALTH_URL"
  # curl's --max-time caps EACH attempt, not the whole sequence, so without
  # the outer timeout the worst case was 15 x (10s + 2s) ~= 3 minutes before
  # rollback. 60s is generous for a node process that is already listening.
  timeout 60 curl --fail --silent --show-error \
    --retry 15 --retry-delay 2 \
    --retry-connrefused --retry-all-errors \
    --max-time 10 \
    -o /dev/null "$HEALTH_URL"
}

# ── 1. check out the release ───────────────────────────────────────────────
RELEASE_DIR="${RELEASES_DIR}/${SHA}"
if [ -d "${RELEASE_DIR}/.git" ]; then
  log "reusing existing checkout $RELEASE_DIR"
else
  if [ ! -d "$RELEASES_DIR" ]; then
    as_root mkdir -p "$RELEASES_DIR"
  fi
  if [ ! -w "$RELEASES_DIR" ]; then
    as_root chown "$(id -u):$(id -g)" "$RELEASES_DIR"
  fi
  log "cloning $SHA from $REPO_URL"
  rm -rf "$RELEASE_DIR"
  mkdir -p "$RELEASE_DIR"
  git -C "$RELEASE_DIR" init -q
  git -C "$RELEASE_DIR" remote add origin "$REPO_URL"
  if ! git -C "$RELEASE_DIR" fetch --quiet --depth 1 origin "$SHA" 2>/dev/null; then
    # Some servers refuse direct SHA fetches; fall back to the branch and walk
    # back to the commit. The depth is generous on purpose (SHAs land on main).
    log "direct SHA fetch refused; fetching $REF instead"
    git -C "$RELEASE_DIR" fetch --quiet --depth 500 origin \
      "+refs/heads/${REF}:refs/remotes/origin/${REF}" \
      || die "could not fetch $REF from $REPO_URL"
  fi
  git -C "$RELEASE_DIR" checkout --quiet --detach "$SHA" \
    || git -C "$RELEASE_DIR" checkout --quiet --detach FETCH_HEAD \
    || die "commit $SHA not found in $REPO_URL"
fi
[ -f "$RELEASE_DIR/package.json" ] || die "$RELEASE_DIR is not a checkout of hub"
log "checked out $(git -C "$RELEASE_DIR" rev-parse --short HEAD)"

# Carry runtime env across (not tracked by git, so a fresh checkout has none).
if [ -f "${CURRENT_LINK}/.env" ] && [ ! -f "${RELEASE_DIR}/.env" ]; then
  cp "${CURRENT_LINK}/.env" "${RELEASE_DIR}/.env"
  log "copied .env from current release"
fi

# ── 2. install + build ─────────────────────────────────────────────────────
# NODE_ENV must NOT be production here: npm would skip devDependencies
# (typescript, tailwind, vite-plus) and the build would fail.
(
  cd "$RELEASE_DIR"
  unset NODE_ENV
  # /tmp is a small tmpfs on this host and shared with other services; keep
  # compiler and npm scratch files on the release disk instead.
  export TMPDIR="$RELEASE_DIR/.tmp"
  mkdir -p "$TMPDIR"
  log "npm ci"
  npm ci
  log "npm run build"
  npm run build
  log "cargo build --release --locked"
  cargo build --release --locked
  mkdir -p bin
  cp target/release/hub bin/hub
  rm -rf target node_modules "$TMPDIR"
)

# Assert the real entrypoints, not just the dist directories: a partial build
# that produced *something* would otherwise pass here and only surface as a
# failed health check after the symlink is already flipped.
[ -x "$RELEASE_DIR/bin/hub" ] \
  || die "build produced no bin/hub"
[ -f "$RELEASE_DIR/public/build/manifest.json" ] \
  || die "build produced no public/build/manifest.json"

# ── 3. activate ────────────────────────────────────────────────────────────
# Preflight: a systemd unit left over from the previous release would keep
# starting the old command and silently serve the old build while this script
# reports success. Checking now means we die with ACTIVATED=0 — no symlink flip,
# no restart, no rollback. Skip with SKIP_RESTART=1 for verification runs.
if [ "$SKIP_RESTART" != "1" ] && command -v systemctl >/dev/null 2>&1; then
  unit_file="/etc/systemd/system/${UNIT}.service"
  if [ -f "$RELEASE_DIR/deploy/hub.service" ] && ! as_root cmp -s "$RELEASE_DIR/deploy/hub.service" "$unit_file"; then
    log "installing unit $unit_file from release"
    as_root install -m 0644 "$RELEASE_DIR/deploy/hub.service" "$unit_file"
    as_root systemctl daemon-reload
  fi
  unit_exec="$(as_root systemctl show "$UNIT" -p ExecStart --value 2>/dev/null || true)"
  case "$unit_exec" in
    *bin/hub*) ;;
    *) die "unit $UNIT ExecStart is stale (expected bin/hub): ${unit_exec:-<unknown>}. Update the unit from deploy/hub.service." ;;
  esac
fi

log "activating $RELEASE_DIR"
NEW_LINK="${CURRENT_LINK}.new.$$"
as_root ln -sfn "$RELEASE_DIR" "$NEW_LINK"
if [ -L "$CURRENT_LINK" ]; then
  as_root mv -Tf "$NEW_LINK" "$CURRENT_LINK"   # atomic rename(2)
elif [ -e "$CURRENT_LINK" ]; then
  as_root mv "$CURRENT_LINK" "$PREV_DIR"       # directory -> symlink, first run
  if ! as_root mv -Tf "$NEW_LINK" "$CURRENT_LINK"; then
    as_root mv "$PREV_DIR" "$CURRENT_LINK"
    die "could not activate $RELEASE_DIR"
  fi
else
  as_root mv -Tf "$NEW_LINK" "$CURRENT_LINK"
fi
[ -e "${CURRENT_LINK}/package.json" ] || die "$CURRENT_LINK does not point at a release"
ACTIVATED=1

# ── 4. restart ─────────────────────────────────────────────────────────────
if [ "$SKIP_RESTART" = "1" ]; then
  log "SKIP_RESTART=1 — not restarting $UNIT"
else
  log "restarting $UNIT"
  as_root systemctl restart "$UNIT"
fi

# ── 5. health check ────────────────────────────────────────────────────────
if health_check; then
  ACTIVATED=0
  log "healthy — deploy of ${SHA:0:7} complete"
else
  # `die` below would skip the ERR trap (plain exit), so roll back explicitly.
  rollback
  die "health check failed after deploying ${SHA:0:7}"
fi

# ── 6. prune old releases ──────────────────────────────────────────────────
# Keep the live release plus exactly ONE rollback target.
#
# A rollback is `ln -sfn releases/<prev> current && systemctl restart`, which
# needs only the single previous release on disk. Everything older is
# unreachable, so keeping more than 2 buys nothing and costs a full checkout
# per deploy — this was 3 x ~700M for scraper alone.
#
# Runs LAST, after the health check, and that ordering is load-bearing: pruning
# first would destroy the rollback target of the release you are rolling back
# TO, turning a failed deploy into an unrecoverable one.
#
# `current` is resolved to its basename before comparing: readlink returns the
# absolute path, while the loop yields `dir/` with a trailing slash, so a
# string compare against the raw target can never match and the LIVE release
# would be pruned by mtime ordering alone.
log "pruning old releases (keeping live + 1 rollback)"
LIVE_SHA="$(basename "$(readlink -f "$CURRENT_LINK" 2>/dev/null || echo "")")"
[ -n "$LIVE_SHA" ] || die "could not resolve the live release from $CURRENT_LINK"

# KEEP_RELEASES is the TOTAL on disk, live included — not "the newest N, plus
# the live one". Taking the newest N and only then skipping the live release
# yields N+1 whenever the live release is older than the N newest, which is
# exactly the rollback case this cap exists to support.
mapfile -t KEEP < <(
  ls -1dt "$RELEASES_DIR"/*/ 2>/dev/null \
    | while read -r d; do printf '%s\t%s\n' "$(stat -c %Y "$d")" "$(basename "$d")"; done \
    | sort -rn \
    | cut -f2 \
    | while read -r name; do
        # The live release is already spoken for; this pass fills the rest of
        # the budget with the newest releases that can still be rolled back TO.
        [ "$name" = "$LIVE_SHA" ] && continue
        printf '%s\n' "$name"
      done \
    | head -n "$((KEEP_RELEASES - 1))"
)
log "  keeping: live=$LIVE_SHA + ${KEEP[*]:-<none>}"

for dir in "$RELEASES_DIR"/*/; do
  [ -d "$dir" ] || continue
  name="$(basename "$dir")"
  [ "$name" = "$LIVE_SHA" ] && continue
  [ "$name" = "$(basename "$RELEASE_DIR")" ] && continue
  if printf '%s\n' "${KEEP[@]:-}" | grep -qx "$name"; then
    continue
  fi
  log "  pruning $name ($(du -sh "$dir" 2>/dev/null | cut -f1))"
  as_root rm -rf "$dir"
done
log "  releases now: $(ls -1 "$RELEASES_DIR" 2>/dev/null | wc -l)"

log "done: $CURRENT_LINK -> $LIVE_SHA"
