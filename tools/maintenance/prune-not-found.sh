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
#   --delete            list first, then delete in chunks of 500 entries per route prefix. The "deleted:" lines are
#                       printed only AFTER every chunk of every prefix has succeeded (they are a success summary, not
#                       a progress log). If a chunk fails, xargs still attempts that prefix's later chunks, the run
#                       stops with a STOP line and xargs' status (123; 124/125 for a killed or 255 child), later
#                       prefixes are not attempted, and NO "deleted:" line is printed although entries were removed:
#                       the next run lists whatever still has a .meta. An entry name containing a newline is deleted
#                       correctly but shows as two display lines.
#   --min-age-minutes N only entries whose .meta is older than N minutes (default 30), so an entry Next has
#                       just written is skipped. N must be a non-negative integer. The age is read when the
#                       list is built: a listed entry that Next re-renders during the delete phase can still
#                       be removed (it is rendered again on the next request). Within a chunk the order is
#                       .html/.rsc/.body, then the recursive removal of up to 500 .segments trees, then the .meta
#                       files. That window is NOT bounded (it is as long as those recursive removals take: normally
#                       well under a second, longer on a loaded disk). An entry Next rewrites inside it can lose its
#                       fresh .meta (leaving regenerated .html/.rsc with no marker, which the next prune cannot see
#                       and the next render of that path repairs) or lose its fresh siblings. .meta is deleted last
#                       so an interrupted run leaves every unfinished entry listed. A residual for the owner's
#                       scheduling decision.
#
# Safety: the target must be an existing directory holding a real players/ directory; only the ISR route
# prefixes below are touched; only regular .meta files directly inside a prefix directory are considered
# (symlinks are never followed or removed as entries); a missing or invalid argument exits 2 before anything
# is touched; a find or grep error while listing (for example a .meta the running user cannot read) exits 4
# before anything is deleted.
#
# Directory identity (Astra review of PR #17, finding 1): each prefix directory is OPENED once, before
# listing, and that open descriptor is held to the end of the run. The script enters the directory through
# the descriptor (/proc/self/fd/N, so Linux only), checks that its physical path is exactly <root>/<prefix>
# (anything else, for example a prefix swapped for a symlink, refuses with exit 3), and from then on every
# list, size and delete operand is a "./name" relative to that held directory. Nothing is ever resolved
# through the prefix's pathname again, so renaming the prefix away or putting a symlink in its place after
# the check cannot redirect a deletion: rm unlinks in the directory that was validated and listed, wherever
# its name now points. Every prefix is opened, validated and listed, and every name is checked to be a
# direct child ("./name", no further slash; anything else exits 3), before the first deletion. The
# per-entry work uses shell builtins only: sizing (one du per prefix) and deletion (one rm per kind per
# chunk) are batched, because one process per entry made the timed 138,000-entry --delete trial miss the
# 300 s threshold (ISSUE-357 DEV trial, 5 Dec 2026).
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
WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT
HELD_PREFIX=(); HELD_FD=()

# enter <fd>: make the directory held open on <fd> the working directory (by descriptor, never by pathname).
enter() { cd -P -- "/proc/self/fd/$1" 2>/dev/null; }

# Stage 1: open, validate and list every prefix. Nothing is deleted here.
for prefix in players matches seasons brownlow clubs venues honour-teams sitemap; do
  dir=$ROOT/$prefix
  if [ ! -d "$dir" ] || [ -L "$dir" ]; then continue; fi
  fd=
  { exec {fd}< "$dir"; } 2>/dev/null || fd=
  if [ -z "$fd" ] || ! enter "$fd"; then
    echo "STOP cannot open and enter $dir; nothing deleted" >&2; exit 4
  fi
  here=$(pwd -P)
  if [ "$here" != "$dir" ]; then
    echo "refusing: $dir resolved to $here, which is outside $ROOT; nothing deleted" >&2; exit 3
  fi
  HELD_PREFIX+=("$prefix"); HELD_FD+=("$fd")
  # list first, delete afterwards. NUL-separated so any file name is safe; every name is ./<name>.meta.
  find . -maxdepth 1 -type f -name '*.meta' -mmin +"$AGE" -print0 > "$WORK/cand" \
    || { echo "STOP find failed under $dir; nothing deleted" >&2; exit 4; }
  # grep exits 1 for "no match" (fine) and 2 for an error; an error becomes 255, which xargs reports as 124.
  rc=0
  xargs -0 -r sh -c 'grep -lZE -e "$0" -- "$@"; r=$?; [ "$r" -le 1 ] || exit 255' "$STATUS_RE" \
    < "$WORK/cand" > "$WORK/list.$prefix" || rc=$?
  case $rc in
    0|123) ;;   # 123: some batch had no match
    *) echo "STOP cannot read the .meta files under $dir (xargs/grep exit $rc); nothing deleted" >&2; exit 4 ;;
  esac
done

# Stage 2: build every list (builtins only per entry) and size it, inside the held directories. Nothing is deleted here.
: > "$WORK/names"
for i in "${!HELD_FD[@]}"; do
  prefix=${HELD_PREFIX[$i]}
  enter "${HELD_FD[$i]}" || { echo "STOP cannot re-enter the held $prefix directory; nothing deleted" >&2; exit 4; }
  : > "$WORK/parts.$prefix"; : > "$WORK/bases.$prefix"
  while IFS= read -r -d '' meta; do
    base=${meta%.meta}
    case "$base" in
      ./*/*) echo "refusing: $prefix/$meta is not a direct child of $ROOT/$prefix; nothing deleted" >&2; exit 3 ;;
      ./?*) ;;
      *) echo "refusing: $prefix/$meta is not a direct child of $ROOT/$prefix; nothing deleted" >&2; exit 3 ;;
    esac
    found=no
    for ext in html meta rsc body segments; do
      if [ -e "$base.$ext" ] || [ -L "$base.$ext" ]; then found=yes; printf '%s\0' "$base.$ext"; fi
    done >> "$WORK/parts.$prefix"
    if [ "$found" = no ]; then continue; fi   # gone since listing (for example a concurrent run)
    n=$((n+1))
    printf '%s\0' "$base" >> "$WORK/bases.$prefix"
    printf '%s\n' "$prefix/${base#./}" >> "$WORK/names"
  done < "$WORK/list.$prefix"
  if [ -s "$WORK/parts.$prefix" ]; then
    k=$({ du -sck --files0-from="$WORK/parts.$prefix" 2>/dev/null || true; } | tail -1 | cut -f1)
    case "$k" in ''|*[!0-9]*) k=0 ;; esac
    kib=$((kib + k))
  fi
done

if [ "$DELETE" = yes ]; then
  # Per prefix, inside its held directory, in chunks of 500 entries: the chunk's .html/.rsc/.body, then its .segments,
  # then its .meta files last, so an interrupted run leaves every entry it did not finish still listed on the next run.
  # Every operand is ./name relative to the held directory. rm never follows a symlink (a linked sibling or .segments
  # loses the link, never its target). A failed rm fails the run.
  for i in "${!HELD_FD[@]}"; do
    prefix=${HELD_PREFIX[$i]}
    enter "${HELD_FD[$i]}" \
      || { echo "STOP cannot re-enter the held $prefix directory; earlier prefixes may already be deleted" >&2; exit 1; }
    rc=0
    xargs -0 -r -n 500 bash -c 's=(); g=(); m=()
      for b; do s+=("$b.html" "$b.rsc" "$b.body"); g+=("$b.segments"); m+=("$b.meta"); done
      rm -f -- "${s[@]}" && rm -rf -- "${g[@]}" && rm -f -- "${m[@]}"' prune-chunk < "$WORK/bases.$prefix" || rc=$?
    if [ "$rc" -ne 0 ]; then
      echo "STOP delete failed under $ROOT/$prefix (xargs exit $rc); some entries were removed and are NOT listed; the next run lists every entry that still has a .meta" >&2
      exit "$rc"
    fi
  done
  sed 's/^/deleted: /' "$WORK/names"
  label=deleted
else
  sed 's/^/would delete: /' "$WORK/names"
  label='would delete (dry run)'
fi
echo "$label: entries=$n disk_KiB=$kib"
