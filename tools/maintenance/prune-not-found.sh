#!/usr/bin/env bash
# AFLDB-ISSUE-357 (F-09): prune the ISR entries Next persisted for a notFound() or a redirect.
# Promoted from docs/v2/evidence/remediation-20261114/run2/caddy357/scripts/prune-not-found.sh
# (the evidence copy stays as it was). Scheduled only through deploy/afldb-isr-prune.sh and its units (operating
# proposal P1-P11, owner-approved 5 Dec 2026 for implementation; installation is a separate owner approval).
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
#   --delete            list first, then delete in chunks of 500 entries; each entry is printed once its chunk
#                       has been removed.
#   --min-age-minutes N only entries whose .meta is older than N minutes (default 30), so an entry Next has
#                       just written is skipped. N must be a non-negative integer. The age is read when the
#                       list is built: a listed entry that Next re-renders during the delete phase can still
#                       be removed (it is rendered again on the next request). If Next rewrites one between
#                       its chunk's sibling rm and .meta rm (milliseconds: one rm of up to 1,500 paths), its
#                       .html/.rsc can be left without a .meta until the next render; .meta is deleted last
#                       so an interrupted run leaves the entry listed. A residual for the owner's scheduling
#                       decision.
#
# Safety: the target must be an existing directory holding a real players/ directory; only the ISR route
# prefixes below are touched; only regular .meta files are considered (symlinks are never followed or
# removed as entries); every path is checked to sit under the canonical target before anything is removed;
# a missing or invalid argument exits 2 before anything is touched; a find or grep error while listing (for
# example a .meta the running user cannot read) exits 4 before anything is deleted. The list is built completely before
# the first deletion (deleting while find is still walking a directory races with it), and a path outside the target
# refuses (exit 3) before the first deletion. The per-entry work uses shell builtins only: sizing (one du) and
# deletion (one rm per kind per chunk) are batched, because one process per entry made the timed 138,000-entry
# --delete trial miss the 300 s threshold (ISSUE-357 DEV trial, 5 Dec 2026).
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

# Build every list before touching anything (builtins only per entry), then size and delete in batches.
PARTS=$(mktemp); BASES=$(mktemp); NAMES=$(mktemp)
trap 'rm -f "$LIST" "$CAND" "$PARTS" "$BASES" "$NAMES"' EXIT
while IFS= read -r -d '' meta; do
  base=${meta%.meta}
  case "$base" in
    "$ROOT"/?*/?*) ;;
    *) echo "refusing: $meta is outside $ROOT" >&2; exit 3 ;;
  esac
  found=no
  for ext in html meta rsc body segments; do
    if [ -e "$base.$ext" ] || [ -L "$base.$ext" ]; then found=yes; printf '%s\0' "$base.$ext"; fi
  done >> "$PARTS"
  if [ "$found" = no ]; then continue; fi   # gone since listing (for example a concurrent run)
  n=$((n+1))
  printf '%s\0' "$base" >> "$BASES"
  printf '%s\n' "${base#"$ROOT"/}" >> "$NAMES"
done < "$LIST"

if [ "$n" -gt 0 ]; then
  kib=$({ du -sck --files0-from="$PARTS" 2>/dev/null || true; } | tail -1 | cut -f1)
  kib=${kib:-0}
fi

if [ "$DELETE" = yes ]; then
  # In chunks of 500 entries: the chunk's .html/.rsc/.body, then its .segments, then its .meta files last, so an
  # interrupted run leaves every entry it did not finish still listed on the next run. rm never follows a symlink (a
  # linked sibling or .segments loses the link, never its target). A failed rm fails the run (xargs 123, set -e).
  xargs -0 -r -n 500 bash -c 's=(); g=(); m=()
    for b; do s+=("$b.html" "$b.rsc" "$b.body"); g+=("$b.segments"); m+=("$b.meta"); done
    rm -f -- "${s[@]}" && rm -rf -- "${g[@]}" && rm -f -- "${m[@]}"' prune-chunk < "$BASES"
  sed 's/^/deleted: /' "$NAMES"
  label=deleted
else
  sed 's/^/would delete: /' "$NAMES"
  label='would delete (dry run)'
fi
echo "$label: entries=$n disk_KiB=$kib"
