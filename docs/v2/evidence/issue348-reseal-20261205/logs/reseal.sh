#!/usr/bin/env bash
# ISSUE-348 re-seal candidate: end-to-end rehearsal of the UNMODIFIED re-sealed runner from a clean checkout of the pushed
# commit, on a fresh isolated copy of the 5 Dec 2026 backup (cluster 127.0.0.1:61655, template restored from
# afldb_prod-20261205-022542.dump). No production contact; the DEV app and database are not touched.
set -uo pipefail; export LC_ALL=C PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH
HEAD_EXPECT=daba3fe9302b3a93ecddfa30765d679b5345cfe9
S1=/mnt/ssd/afldb-followon-20261205-seq; G=$S1/gcand; W=/mnt/ssd/afldb-issue348-reseal-20261205
export AFLDB_V2_PG_ROOT=$S1-pg AFLDB_V2_PG_PORT=61655 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
TPL=afldb_v2_seq5_tpl_test DB=afldb_v2_r348_reh_test
IR() { (cd "$G" && node --import tsx tools/v2/isolated-pg.ts "$@"); }
strip() { sed -e 's#postgres\(ql\)\?://[^ ]*#<dsn>#g'; }
[ -e "$W" ] && { echo "STOP $W exists"; exit 1; }
mkdir -p "$W/root/in" "$W/ev" && chmod 700 "$W"
git clone -q --no-checkout "$G" "$W/root/cand" && cd "$W/root/cand" && git fetch -q "$S1/in/reseal.bundle" refs/heads/claude/issue-348-reseal-20261205:refs/heads/reseal \
  && git -c advice.detachedHead=false checkout -q --detach "$HEAD_EXPECT" || { echo "STOP checkout"; exit 1; }
echo "checkout HEAD $(git rev-parse HEAD) status-lines=$(git status --porcelain | wc -l)"
SEAL=$W/root/cand/docs/v2/evidence/backlog-20261121/issue348-acquisition/sealed
PC=$W/root/cand/docs/v2/evidence/backlog-20261121/issue348-acquisition/i348-postload-check.sh
echo "runner sha256 $(sha256sum "$SEAL/i348-load.sh" | cut -c1-64)"
echo "postload-check sha256 $(sha256sum "$PC" | cut -c1-64)"
cp -a "$S1/in/i348-transfer.tar" "$W/root/in/"
ss -ltnH "sport = :61655" | grep -q . || { IR start > "$W/ev/pg-start.out" 2>&1 < /dev/null; sleep 3; }
IR list 2>&1 | grep -q "^$DB	" && { echo "STOP $DB exists"; exit 1; }
IR create-db "$DB" --template "$TPL" 2>&1 | tail -1
umask 077
IR run "$DB" -- bash -c 'printf "AFLDB_BACKUP_DATABASE_URL=\"%s\"\nAFLDB_IMPORT_DATABASE_URL=\"%s\"\n" "$AFLDB_BACKUP_DATABASE_URL" "$AFLDB_IMPORT_DATABASE_URL" > '"$W"'/fake.env' 2>&1 | grep -v "^isolated-pg:"
export I348_ROOT=$W/root I348_ENV_FILE=$W/fake.env I348_EXPECT_DB=$DB I348_EXPECT_HOST=$(hostname) I348_PYTHON=/mnt/ssd/afldb-backlog-20261122b-348/venv/bin/python
L="bash $SEAL/i348-load.sh"
echo "### T1 verify";        $L verify 2>&1 | strip | grep -v "^  " | tail -4; echo "rc=${PIPESTATUS[0]}"
echo "### T2 digest pre";    $L digest pre 2>&1 | strip | tail -1; echo "rc=${PIPESTATUS[0]}"
echo "### T3 postload snap pre"; bash "$PC" snap pre "$W/ev/pc-pre" 2>&1 | strip | tail -1; echo "rc=${PIPESTATUS[0]}"
echo "### T4 load";          $L load 2>&1 | strip | grep -E "snapshot|reload guard|import rc=|STOP"; echo "rc=${PIPESTATUS[0]}"
echo "### T5 digest post";   $L digest post 2>&1 | strip | tail -1; echo "rc=${PIPESTATUS[0]}"
echo "### T6 postload snap post"; bash "$PC" snap post "$W/ev/pc-post" 2>&1 | strip | tail -1; echo "rc=${PIPESTATUS[0]}"
echo "### T7 postload compare"; bash "$PC" compare "$W/ev/pc-pre" "$W/ev/pc-post" > "$W/ev/compare.out" 2>&1; echo "rc=$?"; grep -c "^PASS" "$W/ev/compare.out"; grep -c "^FAIL" "$W/ev/compare.out"; tail -1 "$W/ev/compare.out"
echo "### T8 second load (expect STOP 5)"; $L load 2>&1 | strip | tail -1; echo "rc=${PIPESTATUS[0]}"
cp "$W/root/load.log" "$W/root/digest-pre.txt" "$W/root/digest-post.txt" "$W/ev/" 2>/dev/null
grep -c "postgres" "$W/ev/load.log" "$W/ev/digest-pre.txt" "$W/ev/digest-post.txt"
shred -u "$W/fake.env" 2>/dev/null || rm -f "$W/fake.env"
IR stop 2>&1 | tail -1
