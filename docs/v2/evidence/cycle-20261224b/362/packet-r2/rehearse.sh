#!/usr/bin/env bash
# Rehearsal of the ISSUE-408 verify packet r2 on a private, disposable PostgreSQL with synthetic rows only.
#   rehearse.sh <packet data-repair dir> <pg root made by tools/v2/isolated-pg.ts> <port> <template database, all migrations applied> <new work dir>
# The stand-in is named afldb_prod because the packet's apply files accept no other name. It exists only in that private cluster.
# This script removes no file: the work directory must be new, and files a test is finished with are moved to <work dir>/used.
set -u -o pipefail
umask 077; export LC_ALL=C
[ $# = 5 ] || { echo "five arguments are needed"; exit 2; }
KIT=$(cd "$1" && pwd -P) || exit 2; ROOT=$2; PORT=$3; TPL=$4; W=$5
BIN=${AFLDB_V2_PG_BIN:-/usr/lib/postgresql/16/bin}
mkdir -- "$W" && mkdir "$W/used" "$W/state" || { echo "the work directory must be new"; exit 2; }
export PGHOST=127.0.0.1 PGPORT=$PORT PSQL=$BIN/psql
[ "$(sed -n 4p "$ROOT/data/postmaster.pid")" = "$PORT" ] || { echo "not the private cluster"; exit 2; }
OWNER_PW=$(sed -n 's/.*"afldb_owner": *"\([^"]*\)".*/\1/p' "$ROOT/secrets/roles.json"); [ -n "$OWNER_PW" ] || { echo "no owner role"; exit 2; }
SU() { PGUSER=afldb_v2_super PGPASSWORD=$(cat "$ROOT/secrets/superuser.pw") "$PSQL" -X -w -q -v ON_ERROR_STOP=1 "$@"; }
OW() { PGUSER=afldb_owner PGPASSWORD=$OWNER_PW "$@" < /dev/null; }
S="$W/state"; V="$KIT/r2/i408-verify.sh"; pass=0; fail=0; g=0
aside() { g=$((g+1)); mv -- "$1" "$W/used/$g"; }
ok() { if [ "$2" = "$3" ]; then pass=$((pass+1)); echo "ok   $1"; else fail=$((fail+1)); echo "FAIL $1 (wanted $2, got $3)"; fi; }
# t <name> <wanted exit> <wanted text> <driver arguments...>
t() { local n=$1 rc=$2 text=$3 got; shift 3
  OW bash "$V" "$@" > "$W/one.out" 2>&1; got=$?
  { echo "### $n"; cat "$W/one.out"; } >> "$W/all.out"
  if grep -qF -- "$text" "$W/one.out"; then ok "$n [$text]" "$rc" "$got"; else ok "$n [$text]" "$rc" "$got, text absent"; fi; }
Q() { SU -d afldb_prod -c "SET session_replication_role = replica; $1"; }

echo "== stand-in and synthetic rows"
SU -d postgres -c "CREATE DATABASE afldb_prod OWNER afldb_owner TEMPLATE $TPL" || exit 2
{ echo 'BEGIN; SET LOCAL session_replication_role = replica;'
  # The packets' own target lists, so the stand-in holds exactly the rows they look for.
  sed -n '/^CREATE TEMP TABLE _spec/,/^$/p' "$KIT/01-hof-PROD-apply.sql"
  sed -n '/^CREATE TEMP TABLE _asg/,/^DO \$coach\$/p' "$KIT/02-coach-PROD-apply.sql" | sed '$d'
  cat "$(dirname "${BASH_SOURCE[0]}")/seed.sql"; echo 'COMMIT;'; } > "$W/seed-all.sql"
SU -d afldb_prod -f "$W/seed-all.sql" > "$W/seed.out" 2>&1 || { tail -5 "$W/seed.out"; exit 2; }
AP() { OW "$PSQL" -X -w -v ON_ERROR_STOP=1 -v production_packet_approved=true -v expected_db=afldb_prod "${@:2}" -d afldb_prod -f "$KIT/$1" > "$W/$1.out" 2>&1; ok "packet file $1 runs" 0 $?; }

B="--db afldb_prod --state-dir $S"
# The old scripts' fingerprints equal the new ones (compared here, on this host, never printed).
parity() { local p=$1 old=$2 n
  OW "$PSQL" -X -w -q -At -F'|' -v expected_db=afldb_prod -d afldb_prod -f "$KIT/$old" 2>/dev/null | sed 's/^fingerprint|//' | grep -E '\|[0-9a-f]{32}$' | sort > "$W/old.host-only"
  OW "$PSQL" -X -w -q -v ON_ERROR_STOP=1 -v expected_db=afldb_prod -v actor_email="$(sed -n 's/^  \\set actor_email //p' "$KIT/00-actor-PROD-apply.sql")" -v fp_out="$W/new.raw.host-only" -d afldb_prod -f "$KIT/r2/${old%.sql}-r2.sql" > /dev/null 2>&1
  sed -n 's/^fp|//p' "$W/new.raw.host-only" | sort > "$W/new.host-only"; n=$(wc -l < "$W/old.host-only")
  ok "parity $p ($3): old and r2 fingerprints, $n labels" "same $4" "$(cmp -s "$W/old.host-only" "$W/new.host-only" && echo same || echo different) $n"; }

echo "== no baseline, then baseline, then EQUAL"
for p in hof coach; do
  # The packet's order: the HOF baseline comes before the actor step, the coach baseline after it.
  [ $p = hof ] || AP 00-actor-PROD-apply.sql -v actor_role=super_admin
  t "$p compare without a baseline" 3 "there is no baseline" compare $p $B --expect unchanged
  t "$p baseline" 0 "BASELINE TAKEN" baseline $p $B
  t "$p second baseline is refused" 3 "already exists" baseline $p $B
  t "$p nothing changed" 0 "VERDICT: PASS" compare $p $B --expect unchanged
done
t "hof: --expect applied when only the actor step has run" 1 "NOT AS REQUIRED" compare hof $B --expect applied
ok "   all three repair checks say so" 3 "$(grep -c 'NOT AS REQUIRED' "$W/one.out")"
t "coach: --expect applied before the apply" 1 "NOT AS REQUIRED" compare coach $B --expect applied
parity hof 01-hof-verify.sql "before apply" 6; parity coach 02-coach-verify.sql "before apply" 11
ok "state files are 0600" "600 600" "$(stat -c %a "$S"/*.host-only | xargs)"

echo "== one changed row outside the targets, for every compared table"
# d <packet> <what> <label that must differ> <change> <undo>
d() { Q "$4" || { ok "change: $2" 0 1; return; }
  t "$1: $2" 1 "VERDICT: FAIL" compare $1 $B --expect unchanged
  ok "   the label '$3' says DIFFER" 1 "$(grep -F "$3" "$W/one.out" | grep -c ' DIFFER ')"
  Q "$5"; }
U="WHERE email = 'other@fixture.invalid'"
d hof 'hall_of_fame value' 'hall_of_fame excluding the 10' "UPDATE hall_of_fame SET notes='x' WHERE name='Synthetic Inductee'" "UPDATE hall_of_fame SET notes=NULL WHERE name='Synthetic Inductee'"
d hof 'data_overrides value' 'data_overrides excluding the 6' "UPDATE data_overrides SET is_active=false WHERE entity_key='synthetic'" "UPDATE data_overrides SET is_active=true WHERE entity_key='synthetic'"
d hof 'player_link_resolutions value' 'player_link_resolutions excluding' "UPDATE player_link_resolutions SET note='x' WHERE note='synthetic'" "UPDATE player_link_resolutions SET note='synthetic' WHERE note='x'"
d hof 'data_edits value' 'data_edits excluding hall_of_fame' "UPDATE data_edits SET note='x' WHERE note='synthetic'" "UPDATE data_edits SET note='synthetic' WHERE note='x'"
A='auth_users excluding the actor'
d hof 'auth_users email' "$A" "UPDATE auth_users SET email='changed@fixture.invalid' $U" "UPDATE auth_users SET email='other@fixture.invalid' WHERE email='changed@fixture.invalid'"
d hof 'auth_users role' "$A" "UPDATE auth_users SET role='admin' $U" "UPDATE auth_users SET role='contributor' $U"
d hof 'auth_users disabled' "$A" "UPDATE auth_users SET disabled_at=now() $U" "UPDATE auth_users SET disabled_at=NULL $U"
d hof 'auth_users password presence' "$A" "UPDATE auth_users SET password_hash='synthetic' $U" "UPDATE auth_users SET password_hash=NULL $U"
d hof 'auth_users TOTP presence' "$A" "UPDATE auth_users SET totp_secret='synthetic' $U" "UPDATE auth_users SET totp_secret=NULL $U"
d hof 'auth_users can_manage_admins' "$A" "UPDATE auth_users SET can_manage_admins=true $U" "UPDATE auth_users SET can_manage_admins=false $U"
d hof 'auth_users must_change_password' "$A" "UPDATE auth_users SET must_change_password=true $U" "UPDATE auth_users SET must_change_password=false $U"
d hof 'auth_sessions new row' 'auth_sessions (all)' "INSERT INTO auth_sessions (id,token_hash,user_id,expires_at) OVERRIDING SYSTEM VALUE VALUES (99,'synthetic-99',(SELECT id FROM auth_users $U),now())" "DELETE FROM auth_sessions WHERE id=99"
cx() { d coach "$1 ($2)" "$1 $2" "$3" "$4"; }
for l in 'excluding the target rows' full; do
  cx match_coaches "$l" "UPDATE match_coaches SET source_record_id='x' WHERE source_record_id='synthetic-1'" "UPDATE match_coaches SET source_record_id='synthetic-1' WHERE source_record_id='x'"
  cx coaches "$l" "UPDATE coaches SET notes='x' WHERE name_key='Thomas, Len'" "UPDATE coaches SET notes=NULL WHERE name_key='Thomas, Len'"
  cx players "$l" "UPDATE players SET notes='x' WHERE slug='haydn-bunton'" "UPDATE players SET notes=NULL WHERE slug='haydn-bunton'"
  cx data_overrides "$l" "UPDATE data_overrides SET is_active=false WHERE entity_key='synthetic'" "UPDATE data_overrides SET is_active=true WHERE entity_key='synthetic'"
done
for l in 'excluding the 19 repair rows' full; do
  cx data_edits "$l" "UPDATE data_edits SET note='x' WHERE note='synthetic'" "UPDATE data_edits SET note='synthetic' WHERE note='x'"
done
cx auth_users full "UPDATE auth_users SET totp_last_step=1 $U" "UPDATE auth_users SET totp_last_step=NULL $U"
for p in hof coach; do t "$p: every change undone" 0 "VERDICT: PASS" compare $p $B --expect unchanged; done

echo "== the baseline cannot be used: no verdict"
F="$S/i408-hof-afldb_prod.host-only"; cp -p "$F" "$W/keep.host-only"
H="compare hof $B --expect unchanged"
put() { cp "$W/keep.host-only" "$F"; chmod 600 "$F"; }
reseal() { sed -i '$d' "$F"; echo "sum=$(sha256sum < "$F" | cut -d' ' -f1)" >> "$F"; }
chmod 640 "$F"; t "baseline mode 640" 3 "mode 600" $H; chmod 600 "$F"
chmod 750 "$S"; t "state directory mode 750" 3 "mode 700" $H; chmod 700 "$S"
ln "$F" "$S/link2"; t "baseline has a second hard link" 3 "one link" $H; aside "$S/link2"; aside "$F"; put
mv "$F" "$W/moved"; ln -s "$W/moved" "$F"; t "baseline is a symbolic link" 3 "there is no baseline" $H; aside "$F"; mv "$W/moved" "$F"
ln -s "$S" "$W/slink"; t "state directory is a symbolic link" 3 "is a link" compare hof --db afldb_prod --state-dir "$W/slink" --expect unchanged
mkdir -p "$W/tree/.git" "$W/tree/s"; t "state directory in a Git work tree" 3 "Git work tree" baseline hof --db afldb_prod --state-dir "$W/tree/s"
sed -i "3s/.*/taken=$(( $(date +%s) - 721*60 ))/" "$F"; reseal; t "baseline 721 minutes old" 3 "stale" $H; put
sed -i "3s/.*/taken=$(( $(date +%s) + 3600 ))/" "$F"; reseal; t "baseline from the future" 3 "no valid time" $H; put
sed -i "2s/.*/kit=0/" "$F"; reseal; t "baseline of another packet revision" 3 "another revision" $H; put
cp "$S/i408-coach-afldb_prod.host-only" "$F"; t "baseline of the other packet" 3 "another packet" $H; put
sed -i '5d' "$F"; t "baseline line removed" 3 "damaged" $H; reseal; t "baseline line removed, checksum redone" 3 "expected set" $H; put
: > "$F"; t "baseline empty" 3 "NOT COMPARED" $H; put
t "after restoring the baseline" 0 "VERDICT: PASS" $H

echo "== the run itself fails: no verdict"
t "database that is not allowed" 3 "the verify SQL stopped" baseline hof --db "$TPL" --state-dir "$S"
t "database that is not allowed (coach)" 3 "the verify SQL stopped" baseline coach --db "$TPL" --state-dir "$S"
printf '#!/bin/sh\necho "ERROR: detail 0123456789abcdef0123456789abcdef" >&2\nexit 3\n' > "$W/badpsql"; chmod 700 "$W/badpsql"
PSQL="$W/badpsql" t "psql writes a digest to stderr" 3 "withheld" $H
printf '#!/bin/sh\nexit 0\n' > "$W/badpsql"; PSQL="$W/badpsql" t "psql succeeds but writes no fingerprints" 3 "did not produce" $H
t "compare without --expect" 2 "is required" compare hof $B
cp -r "$KIT" "$W/kit2"; echo '-- x' >> "$W/kit2/02-coach-PROD-apply.sql"; V0=$V; V="$W/kit2/r2/i408-verify.sh"; t "a packet file was altered" 3 "SHA256SUMS" $H; V=$V0
for f in 01-hof-verify-r2.sql 02-coach-verify-r2.sql; do OW "$PSQL" -X -w -v expected_db=afldb_prod -v ON_ERROR_STOP=1 -d afldb_prod -f "$KIT/r2/$f" > "$W/one.out" 2>&1; ok "$f run by hand without fp_out stops" 3 $?; cat "$W/one.out" >> "$W/all.out"; done
SU -d postgres -c 'ALTER DATABASE afldb_prod RENAME TO keep_prod' -c 'CREATE DATABASE afldb_prod OWNER afldb_owner TEMPLATE keep_prod'
t "same name, another database" 3 "different object" $H
SU -d postgres -c 'ALTER DATABASE afldb_prod RENAME TO other_prod' -c 'ALTER DATABASE keep_prod RENAME TO afldb_prod'

echo "== the real sequence: HOF apply, coach apply, rollbacks"
AP 01-hof-PROD-apply.sql
t "hof after its apply" 0 "VERDICT: PASS" compare hof $B --expect applied
t "hof after its apply, judged as unchanged" 1 "VERDICT: FAIL" compare hof $B --expect unchanged
Q "UPDATE hall_of_fame SET legend_year=1997 WHERE name='Haydn Bunton Sr'"; t "hof applied, then one target row changed" 1 "NOT AS REQUIRED" compare hof $B --expect applied; Q "UPDATE hall_of_fame SET legend_year=1996 WHERE name='Haydn Bunton Sr'"
Q "UPDATE data_overrides SET is_active=false WHERE entity_key='wikipedia:Haydn Bunton Sr|1996'"; t "hof applied, then one override inactive" 1 "NOT AS REQUIRED" compare hof $B --expect applied; Q "UPDATE data_overrides SET is_active=true WHERE entity_key='wikipedia:Haydn Bunton Sr|1996'"
Q "UPDATE hall_of_fame SET notes='x' WHERE name='Synthetic Inductee'"; t "hof applied, and one other row changed" 1 "NOT AS REQUIRED" compare hof $B --expect applied; Q "UPDATE hall_of_fame SET notes=NULL WHERE name='Synthetic Inductee'"
mv "$F" "$W/hof-before.host-only"; t "hof baseline taken too late" 0 "BASELINE TAKEN" baseline hof $B; t "hof: a baseline from after the apply cannot show the apply" 1 "NOT AS REQUIRED" compare hof $B --expect applied; aside "$F"; mv "$W/hof-before.host-only" "$F"
t "hof after its apply, original baseline" 0 "VERDICT: PASS" compare hof $B --expect applied
aside "$S/i408-coach-afldb_prod.host-only"; t "coach baseline after the HOF step" 0 "BASELINE TAKEN" baseline coach $B
AP 02-coach-PROD-apply.sql
t "coach after its apply" 0 "VERDICT: PASS" compare coach $B --expect applied
t "coach after its apply, judged as unchanged" 1 "VERDICT: FAIL" compare coach $B --expect unchanged
parity hof 01-hof-verify.sql "after both applies" 6; parity coach 02-coach-verify.sql "after both applies" 11
Q "UPDATE players SET notes='x' WHERE slug='haydn-bunton'"; t "coach applied, and one other player changed" 1 "NOT AS REQUIRED" compare coach $B --expect applied; Q "UPDATE players SET notes=NULL WHERE slug='haydn-bunton'"
AP 02-coach-PROD-rollback.sql; t "coach after its rollback" 0 "VERDICT: PASS" compare coach $B --expect unchanged
AP 01-hof-PROD-rollback.sql; t "hof after its rollback" 0 "VERDICT: PASS" compare hof $B --expect unchanged

echo "== nothing sensitive reached stdout or stderr"
ok "digest-shaped values (32 or more hex digits) in all driver output" 0 "$(grep -cE '[0-9a-fA-F]{32}' "$W/all.out")"
cat "$S"/*.host-only "$W"/*.host-only | grep -oE '[0-9a-f]{32}' | sort -u | cut -c1-8 > "$W/prefixes"
ok "8-character prefixes of $(wc -l < "$W/prefixes") host-only fingerprints in all driver output" 0 "$(grep -cF -f "$W/prefixes" "$W/all.out")"
ok "e-mail addresses in all driver output" 0 "$(grep -cE '[A-Za-z0-9._-]+@[A-Za-z0-9-]+\.' "$W/all.out")"
ok "only the two baselines are in the state directory" 2 "$(ls -A "$S" | wc -l)"
SU -d postgres -c 'DROP DATABASE afldb_prod' -c 'DROP DATABASE other_prod'
echo "TOTAL: $pass passed, $fail failed"
[ $fail = 0 ]
