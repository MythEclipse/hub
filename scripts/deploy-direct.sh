#!/usr/bin/env bash
#
# Artifact-pull systemd deploy for hub.
#
# .github/workflows/deploy.yml ships THIS file and a short-lived GitHub token
# over the SSH command channel, then runs it on the VPS as:
#
#     bash /tmp/hub-deploy-direct.sh <artifact-id> <owner/repo> <git-sha>
#
# The VPS pulls the CI-built `hub-release` artifact directly from GitHub
# Actions, verifies its sha256 digest, installs it under
# $RELEASES_DIR/<git-sha>, atomically flips $CURRENT_LINK, restarts systemd,
# health-checks /healthz, rolls back on failure, and prunes old releases.
# No git, node, npm, or cargo toolchain is required on the VPS.
#
# Overrides (defaults are the production values; used for verification runs):
#   RELEASES_DIR CURRENT_LINK UNIT PORT HEALTH_URL KEEP_RELEASES
#   HUB_GH_TOKEN_FILE SKIP_RESTART=1
set -Eeuo pipefail

RELEASES_DIR="${RELEASES_DIR:-/opt/hub/releases}"
CURRENT_LINK="${CURRENT_LINK:-/opt/hub/current}"
PREV_DIR="${CURRENT_LINK}.previous"
UNIT="${UNIT:-hub}"
PORT="${PORT:-4003}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:${PORT}/healthz}"
# Total on disk, live included: 2 = the live release + one rollback target.
KEEP_RELEASES="${KEEP_RELEASES:-2}"
TOKEN_FILE="${HUB_GH_TOKEN_FILE:-/tmp/hub-gh-token}"
SKIP_RESTART="${SKIP_RESTART:-0}"

log() { printf '[deploy] %s\n' "$*"; }
die() { printf '[deploy] ERROR: %s\n' "$*" >&2; exit 1; }

ARTIFACT_ID="${1:-}"
REPO="${2:-}"
SHA="${3:-}"
[[ "$ARTIFACT_ID" =~ ^[0-9]+$ ]] \
  || die "usage: $0 <artifact-id> <owner/repo> <git-sha>"
[[ "$REPO" =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]] \
  || die "invalid repository '$REPO'"
[[ "$SHA" =~ ^[0-9a-f]{7,40}$ ]] \
  || die "invalid git sha '$SHA'"

# ── privileges ─────────────────────────────────────────────────────────────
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

# ── requirements ───────────────────────────────────────────────────────────
[[ -r "$TOKEN_FILE" ]] || die "missing GitHub token file $TOKEN_FILE"
command -v curl >/dev/null 2>&1 || die "curl not found on PATH"
command -v unzip >/dev/null 2>&1 || die "unzip not found on PATH"
command -v sha256sum >/dev/null 2>&1 || die "sha256sum not found on PATH"
command -v tar >/dev/null 2>&1 || die "tar not found on PATH"
log "user $(id -un) | repo $REPO | artifact $ARTIFACT_ID | sha ${SHA:0:7}"

WORK="$(mktemp -d /tmp/hub-release.XXXXXX)"
cleanup() { rm -rf "$WORK"; }
trap cleanup EXIT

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
  local rc="$1" line="$2"
  log "step failed at line $line (exit $rc)"
  if [ "$ACTIVATED" = "1" ]; then
    rollback
  fi
  exit "$rc"
}
trap 'rc=$?; on_error "$rc" "$LINENO"' ERR

health_check() {
  log "health-check $HEALTH_URL"
  timeout 60 curl --fail --silent --show-error \
    --retry 15 --retry-delay 2 \
    --retry-connrefused --retry-all-errors \
    --max-time 10 \
    -o /dev/null "$HEALTH_URL"
}

# ── 1. pull and verify the CI artifact ─────────────────────────────────────
TOKEN="$(tr -d '\r\n' < "$TOKEN_FILE")"
log "downloading artifact $ARTIFACT_ID from $REPO"
curl -L --fail --silent --show-error \
  --retry 3 --retry-delay 2 --retry-all-errors \
  --max-time 300 --connect-timeout 20 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Accept: application/vnd.github+json" \
  -o "$WORK/artifact.zip" \
  "https://api.github.com/repos/${REPO}/actions/artifacts/${ARTIFACT_ID}/zip"

mkdir -p "$WORK/stage" "$WORK/payload"
unzip -q "$WORK/artifact.zip" -d "$WORK/stage"

[ -f "$WORK/stage/payload.tar.gz" ] || die "artifact zip missing payload.tar.gz"
[ -f "$WORK/stage/payload.sha256" ] || die "artifact zip missing payload.sha256"

expected="$(tr -d '[:space:]' < "$WORK/stage/payload.sha256")"
actual="$(sha256sum "$WORK/stage/payload.tar.gz" | awk '{print $1}')"
[ "$actual" = "$expected" ] || die "payload digest mismatch: got $actual want $expected"
log "verified payload sha256 $actual"

tar -C "$WORK/payload" -xzf "$WORK/stage/payload.tar.gz"

# Sanity-check before touching /opt/hub.
[ -x "$WORK/payload/bin/hub" ] || die "payload missing executable bin/hub"
[ -f "$WORK/payload/public/build/manifest.json" ] || die "payload missing public/build/manifest.json"
[ -f "$WORK/payload/resources/views/app.html" ] || die "payload missing resources/views/app.html"
[ -f "$WORK/payload/deploy/hub.service" ] || die "payload missing deploy/hub.service"
[ -f "$WORK/payload/public/favicon.ico" ] || die "payload missing public/favicon.ico"
[ -f "$WORK/payload/public/site.webmanifest" ] || die "payload missing public/site.webmanifest"
[ ! -e "$WORK/payload/public/hot" ] || die "payload must not contain public/hot"

# ── 2. install the release directory ───────────────────────────────────────
RELEASE_DIR="${RELEASES_DIR}/${SHA}"
as_root mkdir -p "$RELEASES_DIR"
as_root rm -rf "${RELEASE_DIR}.new" "$RELEASE_DIR"
as_root mkdir -p "${RELEASE_DIR}.new"
as_root cp -a "$WORK/payload/." "${RELEASE_DIR}.new/"
as_root chown -R root:root "${RELEASE_DIR}.new"
as_root chmod -R a+rX "${RELEASE_DIR}.new"
as_root chmod 0755 "${RELEASE_DIR}.new/bin/hub"

# Preserve runtime .env permissions if present on the current release.
if [ -f "${CURRENT_LINK}/.env" ] && [ ! -f "${RELEASE_DIR}.new/.env" ]; then
  as_root cp -a "${CURRENT_LINK}/.env" "${RELEASE_DIR}.new/.env"
  log "copied .env from current release"
fi

as_root mv "${RELEASE_DIR}.new" "$RELEASE_DIR"
log "installed release at $RELEASE_DIR"

# ── 3. activate ────────────────────────────────────────────────────────────
# Preflight systemd unit before flipping the symlink so a stale ExecStart fails
# with ACTIVATED=0.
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
  as_root mv -Tf "$NEW_LINK" "$CURRENT_LINK"
elif [ -e "$CURRENT_LINK" ]; then
  as_root mv "$CURRENT_LINK" "$PREV_DIR"
  if ! as_root mv -Tf "$NEW_LINK" "$CURRENT_LINK"; then
    as_root mv "$PREV_DIR" "$CURRENT_LINK"
    die "could not activate $RELEASE_DIR"
  fi
else
  as_root mv -Tf "$NEW_LINK" "$CURRENT_LINK"
fi
[ -x "${CURRENT_LINK}/bin/hub" ] || die "$CURRENT_LINK does not point at a valid release"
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
  if command -v systemctl >/dev/null 2>&1; then
    as_root systemctl --no-pager -l status "$UNIT" | head -50 || true
    as_root journalctl -u "$UNIT" -n 50 --no-pager || true
  fi
  rollback
  die "health check failed after deploying ${SHA:0:7}"
fi

# ── 6. prune old releases ──────────────────────────────────────────────────
# Keep the live release plus exactly ONE rollback target.
#
# A rollback is `ln -sfn releases/<prev> current && systemctl restart`, which
# needs only the single previous release on disk. Everything older is
# unreachable, so keeping more than 2 buys nothing.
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
