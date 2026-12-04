#!/usr/bin/env bash
# AFLDB-ISSUE-357 (F-09): prune the ISR entries Next persisted for a notFound() or a redirect.
# Promoted from docs/v2/evidence/remediation-20261114/run2/caddy357/scripts/prune-not-found.sh
# (the evidence copy stays as it was). NOT installed as a job or timer anywhere: running it on a
# schedule needs an owner decision (cron owner, app user, .next path).
#
# A persisted not-found or redirect is recorded in the entry's .meta with a non-200 status
# ({"headers":{...},"status":404,...}). Next 16 writes page metas compactly ("status":404; a 200 page entry
# has no "status" key) but route-handler metas, such as the sitemap's .xml.meta next to its .body, with
# JSON.stringify(meta, null, 2) ("status": 404, and a 200 route entry carries "status": 200), so the match
# allows whitespace after the colon. Deleting a 404/307/308 entry loses nothing: Next renders it again on
# the next request and the answer is the same 404/307/308.
#
# usage: prune-not-found.sh <path to .next/server/app> [--delete] [--min-age-minutes N]
#   Target the tree the server WRITES to. deploy/server-cluster.mjs runs .next/standalone/server.js, so on a
#   deployed host that is <checkout>/.next/standalone/.next/server/app, not <checkout>/.next/server/app (the
#   build output, which the running server never writes 404 entries into).
#   default is a DRY RUN: it lists every entry it would delete and the disk it would free, deleting nothing.
#   --delete            list first, then delete (each entry is printed as it is removed).
#   --min-age-minutes N only entries whose .meta is older than N minutes (default 30), so an entry Next has
#                       just written is skipped. N must be a non-negative integer. The age is read when the
#                       list is built: a listed entry that Next re-renders during the delete phase can still
#                       be removed (it is rendered again on the next request). If Next rewrites one in the
#                       milliseconds between its first and last rm, its .html/.rsc can be left without a
#                       .meta until the next render; .meta is deleted last so an interrupted run leaves the
#                       entry listed. A residual for the owner's scheduling decision.
#
# Safety: the target must be an existing directory holding a real players/ directory; only the ISR route
# prefixes below are touched; only regular .meta files are considered (symlinks are never followed or
# removed as entries); every path is checked to sit under the canonical target before anything is removed;
# a missing or invalid argument exits 2 before anything is touched; a find or grep error while listing (for
# example a .meta the running user cannot read) exits 4 before anything is deleted. The list is built completely before
# the first deletion (deleting while find is still walking a directory races with it).
set -euo pipefail

usage() {
  echo "usage: prune-not-found.sh <.next/server/app> [--delete] [--min-age-minutes N]" >&2
}

if [ $# -eq 0 ]; then usage; exit 2; fi
case "$1" in -h|--help) usage; exit 0 ;; esac

TARGET=$1; shift
DELETE=no; AGE=30
while [ $# -gt 0 ]; do
  case "$1" in
    --delete) DELETE=yes ;;
    --min-age-minutes)
      if [ $# -lt 2 ]; then echo "--min-age-minutes needs a value" >&2; usage; exit 2; fi
      AGE=$2; shift ;;
    *) echo "unknown argument: $1" >&2; usage; exit 2 ;;
  esac
  shift
done
case "$AGE" in
  ''|*[!0-9]*) echo "--min-age-minutes must be a non-negative integer, got: $AGE" >&2; exit 2 ;;
esac

if [ -z "$TARGET" ] || [ ! -d "$TARGET" ]; then
  echo "refusing: $TARGET is not a directory" >&2; exit 2
fi
ROOT=$(cd -- "$TARGET" && pwd -P)
if [ "$ROOT" = "/" ] || [ ! -d "$ROOT/players" ] || [ -L "$ROOT/players" ]; then
  echo "refusing: $TARGET does not look like .next/server/app" >&2; exit 2
fi

STATUS_RE='"status":[[:space:]]*(404|307|308)([^0-9]|$)'
n=0; kib=0
LIST=$(mktemp); CAND=$(mktemp); trap 'rm -f "$LIST" "$CAND"' EXIT
for prefix in players matches seasons brownlow clubs venues honour-teams sitemap; do
  dir=$ROOT/$prefix
  if [ ! -d "$dir" ] || [ -L "$dir" ]; then continue; fi
  # list first, delete afterwards. NUL-separated so any file name is safe.
  find "$dir" -maxdepth 1 -type f -name '*.meta' -mmin +"$AGE" -print0 > "$CAND" \
    || { echo "STOP find failed under $dir; nothing deleted" >&2; exit 4; }
  # grep exits 1 for "no match" (fine) and 2 for an error; an error becomes 255, which xargs reports as 124.
  rc=0
  xargs -0 -r sh -c 'grep -lZE -e "$0" -- "$@"; r=$?; [ "$r" -le 1 ] || exit 255' "$STATUS_RE" \
    < "$CAND" >> "$LIST" || rc=$?
  case $rc in
    0|123) ;;   # 123: some batch had no match
    *) echo "STOP cannot read the .meta files under $dir (xargs/grep exit $rc); nothing deleted" >&2; exit 4 ;;
  esac
done

while IFS= read -r -d '' meta; do
  base=${meta%.meta}
  case "$base" in
    "$ROOT"/?*/?*) ;;
    *) echo "refusing: $meta is outside $ROOT" >&2; exit 3 ;;
  esac
  parts=()
  for ext in html meta rsc body segments; do
    if [ -e "$base.$ext" ] || [ -L "$base.$ext" ]; then parts+=("$base.$ext"); fi
  done
  if [ ${#parts[@]} -eq 0 ]; then continue; fi   # gone since listing (for example a concurrent run)
  sz=$({ du -sck -- "${parts[@]}" 2>/dev/null || true; } | tail -1 | cut -f1)
  n=$((n+1)); kib=$((kib+${sz:-0}))
  if [ "$DELETE" = yes ]; then
    echo "deleted: ${base#"$ROOT"/}"
    # the .meta goes last: if this is interrupted, the entry is still listed on the next run
    rm -f -- "$base.html" "$base.rsc" "$base.body"
    rm -rf -- "$base.segments"
    rm -f -- "$base.meta"
  else
    echo "would delete: ${base#"$ROOT"/}"
  fi
done < "$LIST"

if [ "$DELETE" = yes ]; then label=deleted; else label='would delete (dry run)'; fi
echo "$label: entries=$n disk_KiB=$kib"
