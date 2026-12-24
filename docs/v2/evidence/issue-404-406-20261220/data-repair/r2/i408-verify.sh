#!/usr/bin/env bash
# AFLDB-ISSUE-408 verification, packet revision 2 (AFLDB-ISSUE-362 D-362-3). READ-ONLY on the database.
#
#   i408-verify.sh baseline <hof|coach> --db <name> --state-dir <dir>
#   i408-verify.sh compare  <hof|coach> --db <name> --state-dir <dir> --expect <applied|unchanged> [--max-age-min <n>]
#
# It runs the packet's verify SQL and prints its checks. Every fingerprint (md5) stays in a 0600 file in <dir> on this host;
# the output holds row counts and EQUAL / DIFFER only. Connection: PG* environment (never a password on argv); PSQL may name
# the psql binary. Run as afldb_owner.
#
# --expect applied     after the apply. hof: all six must be EQUAL, and the repair itself must be in place: 10 target rows with the
#                      recorded values, 6 overrides, 1 link decision, all 0 in the baseline. coach: "excluding ..." and auth_users must be EQUAL and the
#                      five "full" tables must DIFFER (the repair writes to all five).
# --expect unchanged   nothing applied since the baseline, or everything rolled back: all must be EQUAL.
#
# Exit: 0 PASS; 1 FAIL (a comparison is not as required); 2 usage; 3 NOT COMPARED (no verdict: missing, stale, foreign,
# damaged or badly protected baseline, SQL error, wrong database). 3 is never a pass.
set +x
set -u -o pipefail
umask 077
export LC_ALL=C PGTZ=UTC PGDATESTYLE=ISO
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P) || exit 3
PSQL=${PSQL:-psql}
TMP=()
trap '[ ${#TMP[@]} -eq 0 ] || rm -f -- "${TMP[@]}"' EXIT
usage() { sed -n '4,5p' "${BASH_SOURCE[0]}" | cut -c3- >&2; [ -z "${1:-}" ] || echo "usage: $1" >&2; exit 2; }
nc() { echo "NOT COMPARED: $*"; echo "VERDICT: NOT COMPARED"; exit 3; }

[ $# -ge 2 ] || usage
MODE=$1; PACKET=$2; shift 2
DB= DIR= EXPECT= MAXAGE=720
while [ $# -gt 0 ]; do
  [ $# -ge 2 ] || usage "$1 needs a value"
  case "$1" in
    --db) DB=$2 ;; --state-dir) DIR=$2 ;; --expect) EXPECT=$2 ;; --max-age-min) MAXAGE=$2 ;;
    *) usage "unknown option $1" ;;
  esac
  shift 2
done
case "$MODE" in baseline|compare) ;; *) usage "mode is baseline or compare" ;; esac
case "$PACKET" in
  hof) SQL=01-hof-verify-r2.sql
    CHECKS='active overrides of this repair on the 6 target keys
link decisions of this repair on Haydn Bunton Jr
target rows holding the values this repair recorded'
    LABELS='auth_sessions (all)
auth_users excluding the actor (credential presence, not values)
data_edits excluding hall_of_fame rows written by this repair
data_overrides excluding the 6 target keys
hall_of_fame excluding the 10 targets
player_link_resolutions excluding hall_of_fame Haydn Bunton Jr' ;;
  coach) SQL=02-coach-verify-r2.sql
    CHECKS=
    LABELS='auth_users full
coaches excluding the target rows
coaches full
data_edits excluding the 19 repair rows
data_edits full
data_overrides excluding the target rows
data_overrides full
match_coaches excluding the target rows
match_coaches full
players excluding the target rows
players full' ;;
  *) usage "packet is hof or coach" ;;
esac
[[ $DB =~ ^[a-z][a-z0-9_]*$ ]] || usage "--db <name> is required"
[[ $DIR == /* ]] || usage "--state-dir must be an absolute path"
[[ $MAXAGE =~ ^[1-9][0-9]{0,4}$ ]] || usage "--max-age-min is a number of minutes"
if [ "$MODE" = compare ]; then case "$EXPECT" in applied|unchanged) ;; *) usage "--expect applied or unchanged is required" ;; esac
else [ -z "$EXPECT" ] || usage "--expect is for compare"; fi

# The packet files are the reviewed ones.
(cd "$HERE" && sha256sum -c --strict --status SHA256SUMS) 2>/dev/null || nc "the packet files do not verify against r2/SHA256SUMS"
KIT=$(sha256sum < "$HERE/SHA256SUMS" | cut -d' ' -f1)
ACTOR=$(sed -n 's/^  \\set actor_email \([^ ]*\)$/\1/p' "$HERE/../00-actor-PROD-apply.sql")
[[ $ACTOR =~ ^[a-z0-9.-]+@[a-z0-9.-]+$ ]] || nc "the actor address was not found exactly once in 00-actor-PROD-apply.sql"

# The state directory: ours, 0700, not a link, outside any Git work tree.
if [ "$MODE" = baseline ] && [ ! -e "$DIR" ] && [ ! -L "$DIR" ]; then mkdir -m 700 -- "$DIR" || nc "cannot create the state directory"; fi
[ ! -L "$DIR" ] && [ -d "$DIR" ] || nc "the state directory is missing or is a link"
[ "$(stat -c '%u %a' -- "$DIR")" = "$(id -u) 700" ] || nc "the state directory must be owned by this user with mode 700"
D=$(cd "$DIR" && pwd -P) || nc "cannot enter the state directory"
p=$D; while :; do [ ! -e "$p/.git" ] || nc "the state directory is inside a Git work tree"; [ "$p" != / ] || break; p=$(dirname "$p"); done
BASE="$D/i408-$PACKET-$DB.host-only"

# A fingerprint set is complete when it holds one database line and exactly the expected labels, each with a count and an md5,
# and exactly the expected repair checks, each with a count.
complete() {
  [ "$(grep -cE '^db\|[^|]+\|[0-9]+$' "$1")" = 1 ] || return 1
  [ "$(grep -c '^db|' "$1")" = 1 ] || return 1
  [ -z "$(grep -vE '^(db\|.*|chk\|[^|]+\|[0-9]+|fp\|[^|]+\|[0-9]+\|[0-9a-f]{32})$' "$1")" ] || return 1
  [ "$(grep '^chk|' "$1" | cut -d'|' -f2 | sort)" = "$CHECKS" ] || return 1
  [ "$(grep '^fp|' "$1" | cut -d'|' -f2 | sort)" = "$LABELS" ]
}

if [ "$MODE" = baseline ]; then
  [ ! -e "$BASE" ] && [ ! -L "$BASE" ] || nc "a baseline already exists; remove it deliberately before taking another"
else
  [ ! -L "$BASE" ] && [ -f "$BASE" ] || nc "there is no baseline for $PACKET on $DB"
  [ "$(stat -c '%u %a %h' -- "$BASE")" = "$(id -u) 600 1" ] || nc "the baseline must be owned by this user, mode 600, with one link"
  OLD=$(mktemp "$D/.old.XXXXXXXX.host-only") || nc "cannot write in the state directory"; TMP+=("$OLD")
  head -n -1 -- "$BASE" > "$OLD"
  [ "$(tail -n 1 -- "$BASE")" = "sum=$(sha256sum < "$OLD" | cut -d' ' -f1)" ] || nc "the baseline is damaged or truncated"
  [ "$(sed -n 1p "$OLD")" = "i408-verify baseline 1 $PACKET $DB" ] || nc "the baseline belongs to another packet or database"
  [ "$(sed -n 2p "$OLD")" = "kit=$KIT" ] || nc "the baseline was taken with another revision of the packet files"
  TAKEN=$(sed -n '3s/^taken=\([0-9]\{1,12\}\)$/\1/p' "$OLD"); NOW=$(date +%s)
  [ -n "$TAKEN" ] && [ "$TAKEN" -le "$NOW" ] || nc "the baseline has no valid time"
  [ $((NOW - TAKEN)) -le $((MAXAGE * 60)) ] || nc "the baseline is stale: older than $MAXAGE minutes"
  sed -i 1,3d "$OLD"
  complete "$OLD" || nc "the baseline does not hold the expected set of fingerprints"
fi

NEW=$(mktemp "$D/.new.XXXXXXXX.host-only") && OUT=$(mktemp "$D/.out.XXXXXXXX.host-only") || nc "cannot write in the state directory"
TMP+=("$NEW" "$OUT")
"$PSQL" -X -w -q -v ON_ERROR_STOP=1 -v expected_db="$DB" -v actor_email="$ACTOR" -v fp_out="$NEW" -d "$DB" -f "$HERE/$SQL" > "$OUT" 2>&1 < /dev/null
RC=$?
# Nothing digest-shaped may reach the screen, whatever psql wrote.
if grep -qE '[0-9a-fA-F]{32}' "$OUT" || { [ -s "$NEW" ] && grep '^fp|' "$NEW" | cut -d'|' -f4 | cut -c1-12 | grep -qF -f - "$OUT"; }; then
  nc "the verify output held a digest-shaped value; it was withheld"
fi
cat "$OUT"
[ $RC = 0 ] || nc "the verify SQL stopped (psql exit $RC)"
complete "$NEW" || nc "the verify SQL did not produce the expected set of fingerprints"

if [ "$MODE" = baseline ]; then
  TAKEN=$(date +%s)
  F=$(mktemp "$D/.base.XXXXXXXX.host-only") || nc "cannot write in the state directory"; TMP+=("$F")
  { printf 'i408-verify baseline 1 %s %s\nkit=%s\ntaken=%s\n' "$PACKET" "$DB" "$KIT" "$TAKEN"; cat "$NEW"; } > "$F" \
    && SUM=$(sha256sum < "$F" | cut -d' ' -f1) && printf 'sum=%s\n' "$SUM" >> "$F" && ln -- "$F" "$BASE" && rm -f -- "$F" || nc "the baseline was not written"
  echo "== baseline taken $(date -u -d "@$TAKEN" +%FT%TZ): row counts (fingerprints are host-only)"
  awk -F'|' '$1 == "chk" { printf "%-66s %8d\n", $2, $3 } $1 == "fp" { printf "%-66s %8d rows\n", $2, $3 }' "$NEW"
  echo "VERDICT: BASELINE TAKEN"
  exit 0
fi

[ "$(grep '^db|' "$OLD")" = "$(grep '^db|' "$NEW")" ] || nc "the baseline was taken on another database (same name, different object)"
echo "== comparison with the baseline of $(date -u -d "@$TAKEN" +%FT%TZ) (--expect $EXPECT)"
awk -F'|' -v expect="$EXPECT" -v packet="$PACKET" '
  BEGIN {
    done["target rows holding the values this repair recorded"] = 10
    done["active overrides of this repair on the 6 target keys"] = 6
    done["link decisions of this repair on Haydn Bunton Jr"] = 1
  }
  $1 != "fp" && $1 != "chk" { next }
  NR == FNR { n[$2] = $3; h[$2] = $4; next }
  $1 == "chk" {
    # applied: from 0 to the full number. unchanged: as in the baseline.
    from = expect == "applied" ? 0 : n[$2]; to = expect == "applied" ? done[$2] : n[$2]
    ok = ($2 in done) && n[$2] + 0 == from + 0 && $3 + 0 == to + 0; bad += !ok
    printf "%-66s %8d -> %8d       (required %d -> %d)%s\n", $2, n[$2], $3, from, to, ok ? "" : "  <-- NOT AS REQUIRED"
    next
  }
  {
    # Compared as text: an md5 such as 0e... must not be read as a number.
    same = ((n[$2] "") == ($3 "") && (h[$2] "") == ($4 "")) ? "EQUAL" : "DIFFER"
    want = (packet == "coach" && expect == "applied" && $2 ~ / full$/ && $2 != "auth_users full") ? "DIFFER" : "EQUAL"
    ok = same == want; bad += !ok; seen++
    printf "%-66s %8d -> %8d rows  %-6s (required %s)%s\n", $2, n[$2], $3, same, want, ok ? "" : "  <-- NOT AS REQUIRED"
  }
  END { if (!seen) exit 3; exit bad ? 1 : 0 }' "$OLD" "$NEW"
case $? in
  0) if [ "$EXPECT" = unchanged ]; then echo "PASS means: nothing compared has changed since the baseline."
     elif [ "$PACKET" = hof ]; then echo "PASS means: the repair is in place on its 10 rows, 6 overrides and 1 link decision, and no row outside its targets changed."
     else echo "PASS means: all five tables the repair writes to have changed, and only on its target rows."; fi
     echo "VERDICT: PASS"; exit 0 ;;
  1) echo "VERDICT: FAIL"; exit 1 ;;
  *) nc "the comparison did not run" ;;
esac
