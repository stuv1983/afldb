#!/usr/bin/env bash
# m119-host.sh (CAND5 re-pin, 8 Dec 2026): REAL-DATABASE rehearsal of RUNBOOK row 5a (r1-m119-migrate.sh) and of P4's 119-state
# check, on the DEV host streamanator, against an ISOLATED PostgreSQL 16 cluster restored from the 7 Dec 2026 production dump.
# REHEARSAL ONLY. Nothing here contacts production, DEV services, DEV's database or DEV's .env. The DEV checkout ~/projects/afldb is
# only READ, by one `git fetch` of its refs/remotes/origin/main (= CAND 24a21815) into a private clone (upload-pack; read-only).
# Run by m119-run.sh from the workstation:  bash m119-host.sh <WS>   where <WS> holds scripts/ (the packet's staged scripts at <T>).
# Layout under <WS> (left in place at the end; the cluster is stopped, its data kept):
#   co/   a private clone: HEAD = main = refs/remotes/origin/main = CAND; node_modules -> the retained cand5-check node_modules
#         (READ only; excluded in .git/info/exclude); co/.env holds ONLY AFLDB_OWNER_DATABASE_URL and AFLDB_BACKUP_DATABASE_URL of
#         the isolated database, written by isolated-pg's own `run` (mode 0600; never printed)
#   pgt/  git archive of CAND (no .env: isolated-pg refuses a repository holding one); pg/ the cluster; bk/ row 5a's backups
# The scripts under test are SOURCED with R1_LIB_ONLY=1 for sections 1-4 (main's backup and apply modes need the root-owned
# access-hold lease and never run here: review finding B-05, still open); the test seams M_DB, M_HOST, M_PORT, M_NODE and M_BK are
# set to the isolated database's identity. The lease functions are rehearsed by the phase4 harness and the hook position by the
# refusing-hook case below. Section 5 (review-fixes 8 Dec, B-01) RUNS main() in verify mode in the operator form
# (`bash -s -- verify < script`, as arm, `hostname` answering afldb-prod through an exported function): the SHIPPED bytes undated,
# and FIXTURE copies whose only changed lines are the identity line, the path line and the SITTING_DATE literal, with a PATH-first
# psql shim that records every call (the proof that nothing connects), a mutant without the gate (the proof the shim detects a
# connection attempt), and the real psql on the fixture dated today (the valid path, against the isolated database).
# Cases: the 118 state as read by afldb_backup (F-006 baseline); P4's check refuses at 118; an identity mismatch refuses; the
# runner's own inventory (F-001) refuses an unmerged ref with a colliding 119 and an origin/main holding an extra migration, and so
# does the runner itself, the ledger staying 118; apply without a backup refuses; backup mode; apply with a refusing hook stops
# before the write; apply; the 119 state without tools/db/privileges.ts (F-006); P4's check passes at 119; a re-sit's backup mode
# prints ALREADY APPLIED; apply at 119 refuses; no DSN or password in the output. Review-fixes 8 Dec: B-02 (apply refuses a backup
# directory outside the backup root, one whose file is not a <db>-*.dump, and one whose dump pg_restore cannot list); B-04 (the
# runner's refusal is matched on the runner's own text); B-01 (section 5).
# CAND-M RE-PIN (22 Dec 2026; owner decision D-R1b; the text above is history, kept; review F-006, F-007, F-009):
#   * CAND is CAND-M 3439bb3f. The repository is no longer fetched from the live DEV checkout: m119-run.sh ships a git BUNDLE (refs main = <T> and candm = CAND-M)
#     and `bash m119-host.sh <WS> <T>` clones THAT: the private clone has HEAD = main = CAND-M and refs/remotes/origin/main = <T> (the tested commit: it contains CAND-M, so
#     origin/main "contains" CAND-M; its migrations are CAND-M's, so m119_inventory still finds no finding). <T>'s SHA256SUMS must equal the staged manifest. Nothing here reads
#     /home/arm/projects/afldb, DEV's .env or the DEV database.
#   * The DUMP is the newest verified OFF-HOST production dump /mnt/ssd/afldb-offhost-prod/afldb_prod-20261222-022645.dump (sha256 99270339...); its marker
#     .verified-afldb_prod-20261222-022645.dump must exist beside it; the dump is COPIED into $WS/dump/ (cp; the original is only read, never modified) and the cluster is restored
#     from the COPY, whose sha256 is checked again. The 22 Dec production state is the 118 state (the 22 Dec lifecycle's registry counts 55/0 hold on it).
#   * node_modules: still the retained cand5-check tree (packages from lock 984b4422 = the packages production runs after P2); its lock hash is printed and compared with CAND-M's
#     package-lock.json (b00efd0c): the two must hold the same 553 package entries apart from the root "engines" entry (checked here with node, not assumed).
#   * F-009: every state read now carries the ledger NAMES digest ("namesdigest|..."), the wrapper's expression. Sections 1 and 3 assert it at the 118 state and at the 119 state
#     on the REAL restored dump, against the pinned literals AND against an independent computation from CAND's migration directory (git ls-tree), and a mutant ledger (one
#     name changed, same count and last name) must classify as 'other' (the new gate has teeth).
#   * Workspace names say candm (repin-candm-m119-<UTC>, mode 700); every path this run creates is printed as a CREATED line; the workspace is left in place for the orchestrator to delete.
set -uo pipefail; export LC_ALL=C
WS=${1:?WS}; T=${2:?T (the tested commit, 40 hex)}; [ -d "$WS/scripts" ] || { echo "STOP $WS/scripts missing"; exit 2; }
[[ $T =~ ^[0-9a-f]{40}$ ]] || { echo "STOP <T> must be 40 hex"; exit 2; }
[ "$(hostname)" = streamanator ] || { echo "STOP not streamanator"; exit 2; }
[ "$(stat -c %a "$WS")" = 700 ] || { echo "STOP $WS is not mode 700"; exit 2; }
case $WS in /mnt/ssd/afldb/workspaces/repin-candm-m119-*) ;; *) echo "STOP workspace name must be /mnt/ssd/afldb/workspaces/repin-candm-m119-<UTC> (got $WS)"; exit 2;; esac
export PATH="/usr/lib/postgresql/16/bin:$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
CAND=3439bb3f3c5ebb369deb05b47315a0f8be7c8310; BUNDLE=$WS/m119.bundle
NM=/mnt/ssd/afldb/workspaces/cand5-check-20261208/src/node_modules; LOCK=984b44221f8f72560c7b58f1f8642427cc6ece03d30623a7e2e45d1df23d8e86
CAND_LOCK=b00efd0cd7ad6abd513016c5f8527a8ac41473ce487ce7fbd713c616939d702d   # package-lock.json at CAND-M (S1)
DDIR=/mnt/ssd/afldb-offhost-prod; DNAME=afldb_prod-20261222-022645.dump; DUMP0=$DDIR/$DNAME; MARK=$DDIR/.verified-$DNAME
DSHA=99270339b21767023a571d6b71e429c2d325cc51236c885351ebe19920a92e11; DUMP=$WS/dump/$DNAME
DB=afldb_v2_m119_test; PORT=${M119_PORT:-55819}
CO=$WS/co; PGT=$WS/pgt; BK=$WS/bk; S=$WS/scripts
NP=0; NF=0
t() { local d=$1; shift; if "$@"; then NP=$((NP+1)); echo "M119REH PASS $d"; else NF=$((NF+1)); echo "M119REH FAIL $d"; fi; }
echo "== m119-host $(date -u +%FT%TZ) $(hostname) WS=$WS T=$T port=$PORT node $(node -v) psql $(psql --version | awk '{print $3}')"
echo "CREATED $WS (workspace, mode 700, made by m119-run.sh; everything below is inside it)"
# --- preflight
[ -f "$MARK" ] || { echo "STOP the verification marker $MARK is absent: the dump is not the verified off-host copy"; exit 2; }
echo "PRE marker $MARK present ($(stat -c '%s bytes, mode %a' "$MARK")); it names the dump sha: $(grep -qF "$DSHA" "$MARK" && echo yes || echo 'no (informational: its format is the off-host job's own)')"
[ "$(sha256sum < "$DUMP0" | cut -c1-64)" = "$DSHA" ] || { echo "STOP the 22 Dec off-host dump does not hash to $DSHA"; exit 2; }
DSZ=$(stat -c %s "$DUMP0"); AVB=$(df -B1 --output=avail /mnt/ssd | tail -n 1 | tr -d ' ')
[ "$AVB" -gt $(( DSZ * 2 )) ] || { echo "STOP free space $AVB bytes is not more than twice the dump ($DSZ bytes): the copy and the restore would not fit"; exit 2; }
LKH=$(sha256sum < "$NM/../package-lock.json" | cut -c1-64)
[ "$LKH" = "$LOCK" ] || { echo "STOP $NM/../package-lock.json is not lock ${LOCK:0:8} (it is ${LKH:0:16}): the retained cand5-check tree is no longer the one this harness was written for; escalate, do not substitute"; exit 2; }
[ -z "$(ss -ltn "sport = :$PORT" | tail -n +2)" ] || { echo "STOP port $PORT in use"; exit 2; }
for d in "$CO" "$PGT" "$BK" "$WS/pg" "$WS/dump"; do [ ! -e "$d" ] || { echo "STOP $d exists (fresh workspace required)"; exit 2; }; done
echo "PRE dump $DUMP0 sha256 $DSHA ($DSZ bytes); node_modules $NM lock ${LKH} (hash printed in full); free $(df -BG --output=avail /mnt/ssd | tail -n 1 | tr -d ' ')"
# --- the private clone from the shipped bundle (F-007: no read of the live DEV checkout)
# (22 Dec run 1 fix: git 2.43 refuses `bundle verify` outside a repository, so the clone is initialised first and verifies the bundle)
[ -f "$BUNDLE" ] && git init -q "$CO" && git -C "$CO" bundle verify "$BUNDLE" > /dev/null 2>&1 || { echo "STOP $BUNDLE is absent or does not verify"; exit 2; }
echo "BUNDLE refs: $(git bundle list-heads "$BUNDLE" | sed 's/ refs\/heads\// /' | awk '{print $2"="substr($1,1,8)}' | tr '\n' ' '); sha256 $(sha256sum < "$BUNDLE" | cut -c1-64)"
git -C "$CO" fetch -q --no-tags "$BUNDLE" refs/heads/main:refs/remotes/origin/main refs/heads/candm:refs/heads/candm \
  && [ "$(git -C "$CO" rev-parse refs/remotes/origin/main)" = "$T" ] && [ "$(git -C "$CO" rev-parse refs/heads/candm)" = "$CAND" ] && git -C "$CO" merge-base --is-ancestor "$CAND" "$T" \
  && [ "$(git -C "$CO" show "$T:docs/v2/evidence/release-18a018d6-successor-20261201/scripts/SHA256SUMS" | sha256sum | cut -c1-64)" = "$(sha256sum < "$S/SHA256SUMS" | cut -c1-64)" ] \
  && git -C "$CO" checkout -q -b main "$CAND" && git -C "$CO" branch -q -D candm \
  || { echo "STOP clone from the bundle (origin/main must be <T>, contain CAND-M, and carry the staged manifest)"; exit 2; }
echo "CREATED $CO (private clone: HEAD = main = CAND-M, refs/remotes/origin/main = <T>)"
printf 'node_modules\n' >> "$CO/.git/info/exclude"; ln -s "$NM" "$CO/node_modules"
mkdir "$PGT" "$BK" && git -C "$CO" archive "$CAND" | tar -x -C "$PGT" && ln -s "$NM" "$PGT/node_modules" || { echo "STOP pgt"; exit 2; }
echo "CREATED $PGT (git archive of CAND-M, no .env), $BK (row 5a's backups), $WS/pg (the cluster, below), $WS/dump (the dump copy, below)"
echo "CLONE $CO HEAD $(git -C "$CO" rev-parse HEAD) branch $(git -C "$CO" symbolic-ref --short HEAD); refs: $(git -C "$CO" for-each-ref --format='%(refname)' | tr '\n' ' ')"
# node_modules vs CAND-M's lock: the same package entries apart from the root "engines" (S1: 553 entries); the retained tree's lock is compared, not trusted
CKL=$WS/candm-package-lock.json; git -C "$CO" show "$CAND:package-lock.json" > "$CKL"; echo "CREATED $CKL (CAND-M's package-lock.json, for the comparison)"
t "CAND-M's package-lock.json is b00efd0c ($(sha256sum < "$CKL" | cut -c1-16)) and the retained node_modules' lock is 984b4422 (${LKH:0:16}); apart from the root engines entry they hold the same 553 package entries" \
  node -e '
const a = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")), b = JSON.parse(require("fs").readFileSync(process.argv[2], "utf8"));
const strip = (l) => { const p = { ...l.packages }; p[""] = { ...p[""] }; delete p[""].engines; return p; };
const pa = strip(a), pb = strip(b), ka = Object.keys(pa), kb = Object.keys(pb);
const same = ka.length === kb.length && ka.every((k) => JSON.stringify(pa[k]) === JSON.stringify(pb[k]));
console.log("  lock packages: " + ka.length + " vs " + kb.length + "; identical apart from the root engines: " + same + "; lockfileVersion " + a.lockfileVersion + "/" + b.lockfileVersion);
process.exit(same && ka.length === 553 && a.lockfileVersion === b.lockfileVersion ? 0 : 1);' "$NM/../package-lock.json" "$CKL"
t "CAND-M's package-lock.json hashes to the pinned $CAND_LOCK" test "$(sha256sum < "$CKL" | cut -c1-64)" = "$CAND_LOCK"
# --- the dump is COPIED into the workspace (the original is only read), the copy re-hashed, and the cluster restored from the COPY (isolated-pg prints no DSN or password)
mkdir -m 700 "$WS/dump" && cp -- "$DUMP0" "$DUMP" && [ "$(sha256sum < "$DUMP" | cut -c1-64)" = "$DSHA" ] && [ "$(sha256sum < "$DUMP0" | cut -c1-64)" = "$DSHA" ] \
  || { echo "STOP the dump copy $DUMP does not hash to $DSHA (or the original changed)"; exit 2; }
echo "CREATED $WS/dump (mode 700) and its copy $DUMP ($(stat -c %s "$DUMP") bytes, sha256 $DSHA verified; the original $DUMP0 was only read and still hashes to the same value)"
echo "CREATED $WS/pg (the isolated cluster: data directory and logs; stopped, not removed, at the end)"
ipg() { (cd "$PGT" && AFLDB_V2_PG_ROOT=$WS/pg AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_V2_PG_PORT=$PORT node --import tsx tools/v2/isolated-pg.ts "$@"); }
{ ipg init && ipg start && ipg roles && ipg create-db "$DB"; } > "$WS/ipg-setup.txt" 2>&1 || { tail -n 5 "$WS/ipg-setup.txt"; echo "STOP isolated-pg setup"; exit 2; }
echo "CLUSTER isolated-pg init/start/roles/create-db $DB on 127.0.0.1:$PORT: OK"
ipg run "$DB" -- node tools/v2/gap029-ops/restore.mjs "$DUMP" "$DSHA" 2>&1 | sed 's/^/  restore /'; [ "${PIPESTATUS[0]}" = 0 ] || { echo "STOP restore"; ipg stop > /dev/null 2>&1; exit 2; }
ipg run "$DB" -- bash -c 'umask 077; printf "AFLDB_OWNER_DATABASE_URL=%s\nAFLDB_BACKUP_DATABASE_URL=%s\n" "$AFLDB_OWNER_DATABASE_URL" "$AFLDB_BACKUP_DATABASE_URL" > "$1"' _ "$CO/.env" 2> /dev/null \
  || { echo "STOP .env"; ipg stop > /dev/null 2>&1; exit 2; }
ENVF=$CO/.env
echo "ENV $ENVF mode $(stat -c %a "$ENVF"), $(grep -c . "$ENVF") lines, keys: $(cut -d= -f1 "$ENVF" | tr '\n' ' ')(values not printed)"
# --- the scripts under test, sourced; the seams set to the isolated identity
export R1_LIB_ONLY=1
. "$S/r1-m119-migrate.sh"; M_DB=$DB; M_HOST=127.0.0.1; M_PORT=$PORT; M_NODE=node; M_BK=$BK
p4state() { ( . "$S/r1-p4-gate-promote.sh"; M_DB=$DB; M_HOST=127.0.0.1; M_PORT=$PORT; m119_state "$ENVF" "$1" ); }
blk() { sed -n '/^# --- CAND5 migration 119 state (8 Dec 2026)/,/^# --- end of the CAND5 migration 119 state$/p' "$1" | sha256sum | cut -c1-64; }
t "the migration 119 state block is byte-identical in r1-m119-migrate.sh and r1-p4-gate-promote.sh ($(blk "$S/r1-m119-migrate.sh" | cut -c1-16))" \
  test "$(blk "$S/r1-m119-migrate.sh")" = "$(blk "$S/r1-p4-gate-promote.sh")"
st() { m119_classify "$ENVF" > "$WS/state.txt" 2>&1; cat "$WS/state.txt"; [ "$M_STATE" = "$1" ]; }
mig() { ( m119_dsn "$ENVF" AFLDB_OWNER_DATABASE_URL afldb_owner > /dev/null || exit 9; unset PGUSER PGHOST PGPORT PGDATABASE PGPASSWORD
  cd "$CO" && AFLDB_PROD_DATABASE_URL=$M_DSN node --import tsx tools/db/migrate.ts --target prod "$@" ) 2>&1; }
OUT=; RC=; run() { OUT=$("$@" 2>&1); RC=$?; printf '%s\n' "$OUT" | sed 's/^/    | /'; }
has() { grep -qF -- "$2" <<< "$1"; }
fixc() { # PARENT PATH CONTENT MESSAGE: a fixture commit object (never checked out; plumbing in a temporary index)
  local b x; b=$(printf '%s\n' "$3" | git -C "$CO" hash-object -w --stdin) && x=$(mktemp) && GIT_INDEX_FILE=$x git -C "$CO" read-tree "$1" \
    && GIT_INDEX_FILE=$x git -C "$CO" update-index --add --cacheinfo "100644,$b,$2" && b=$(GIT_INDEX_FILE=$x git -C "$CO" write-tree) && rm -f "$x" \
    && git -C "$CO" -c user.name=m119-rehearsal -c user.email=m119@invalid commit-tree "$b" -p "$1" -m "$4"; }
echo "-- 1. the checkout and the 118 state (F-006 baseline: read as afldb_backup in a read-only transaction)"
t "r1_at_cand: the private clone is a clean CAND" bash -c ". '$S/r1-m119-migrate.sh'; r1_at_cand '$CO' '$CAND'"
run m119_bytes "$CO" "$CAND"; t "m119_bytes: 119 at CAND and in the checkout = the pinned bytes" test "$RC" = 0
run m119_inventory "$CO"; t "m119_inventory (the runner's own migration-safety functions): base origin/main, no finding" test "$RC" = 0
t "the restored 22 Dec production state classifies as EXACTLY 118 (ledger 118, names digest e3ffb49e, no 119 row, registry 55 without the two tables, afldb_app SELECT false on both)" st 118
D118=$M_DIGEST
# F-009: the ledger NAMES digest on the REAL restored dump: the pinned literal, and an independent computation from CAND-M's own migration directory (git ls-tree, C order)
MIGN=$(git -C "$CO" ls-tree --name-only "$CAND" src/db/migrations/ | sed 's#.*/##' | grep '\.sql$' | LC_ALL=C sort)
N118=$(printf '%s\n' "$MIGN" | grep -v '^119_' | sha256sum | cut -c1-64); N119=$(printf '%s\n' "$MIGN" | sha256sum | cut -c1-64)
NAMES118=e3ffb49ed6c57416d7d8773be318c0087edd4a0777a9efccf865e700363d8a0b; NAMES119=e8692e64e5224fef1d191fd6a4551b303f0387cbf05627f53fd1cd72816003cf
t "F-009 at the 118 state: the state line '  state namesdigest|e3ffb49e...' is read from the real restored dump, and equals the sha256 of CAND-M's 118 migration file names computed from git ($(printf '%s\n' "$MIGN" | grep -vc '^119_') names)" \
  bash -c "grep -qx '  state namesdigest|$NAMES118' '$WS/state.txt' && [ '$N118' = '$NAMES118' ] && [ '$N119' = '$NAMES119' ]"
# a ledger row renamed in the ISOLATED cluster (owner role from isolated-pg run's environment; the DSN is never printed): same count, same last name, different names
RNS=$WS/rename.sh; { echo '#!/usr/bin/env bash'; echo '# rename.sh FROM TO: rename one afldb_meta.schema_migrations row in the ISOLATED database only (the owner DSN comes from isolated-pg run'"'"'s environment)'
  echo 'printf "%s\n" "UPDATE afldb_meta.schema_migrations SET name = :'"'"'b'"'"' WHERE name = :'"'"'a'"'"';" | psql -X -q -v ON_ERROR_STOP=1 -v a="$1" -v b="$2" "$AFLDB_OWNER_DATABASE_URL"'; } > "$RNS"
echo "CREATED $RNS (the F-009 ledger-row rename helper for the isolated cluster; it holds no credential)"
FIRST=$(printf '%s\n' "$MIGN" | head -n 1); [ -n "$FIRST" ] || { echo "STOP no first migration name"; exit 2; }
rnm() { ipg run "$DB" -- bash "$RNS" "$1" "$2" 2>&1 | sed 's/^/  rename /'; return "${PIPESTATUS[0]}"; }
t "F-009 NEGATIVE at 118: the first ledger row renamed ($FIRST -> $FIRST.mutant; the count 118 and the last name are unchanged)" rnm "$FIRST" "$FIRST.mutant"
t "  ... the mutant ledger classifies as OTHER (never 118): its namesdigest differs from e3ffb49e although ledger|118|<same head> holds" st other
t "  ... and the mutant's state lines show ledger|118|118_fixtures_unconfirmed_participants.sql with a namesdigest that is not the 118 literal" \
  bash -c "grep -qx '  state ledger|118|118_fixtures_unconfirmed_participants.sql' '$WS/state.txt' && ! grep -qx '  state namesdigest|$NAMES118' '$WS/state.txt'"
t "  ... P4's m119_state 119 and the runner's 118 requirement both STOP on the mutant (m119_state 118 refuses: not exactly the 118 state)" bash -c "! (. '$S/r1-m119-migrate.sh'; M_DB=$DB; M_HOST=127.0.0.1; M_PORT=$PORT; m119_state '$ENVF' 118) > /dev/null 2>&1"
t "  ... the row renamed back" rnm "$FIRST.mutant" "$FIRST"
t "  ... EXACTLY the 118 state again (the restored dump is as it was)" st 118
run p4state 119; t "P4's m119_state 119 at the 118 state: STOP 'RUNBOOK row 5a has not passed' (P4 would not promote)" bash -c "[ $RC = 1 ] && grep -qF 'RUNBOOK row 5a has not passed' <<< \"\$1\"" _ "$OUT"
run bash -c ". '$S/r1-m119-migrate.sh'; M_DB=afldb_prod; M_HOST=127.0.0.1; M_PORT=$PORT; m119_state '$ENVF' 118"
t "identity: with the shipped M_DB afldb_prod the fixture DSN is refused ('names afldb_backup@127.0.0.1:$PORT/$DB, not afldb_backup@127.0.0.1:$PORT/afldb_prod'), nothing read" \
  bash -c "[ $RC = 1 ] && grep -qF 'not afldb_backup@127.0.0.1:$PORT/afldb_prod; nothing was read or changed' <<< \"\$1\"" _ "$OUT"
echo "-- 2. F-001: the runner's ref inventory refuses before any write, and so does the runner itself"
X=$(fixc "$CAND" src/db/migrations/119_draftguru_gate_app_read.sql '-- FIXTURE: a colliding 119 on an unmerged branch' 'FIXTURE collide (never pushed)') \
  && git -C "$CO" update-ref refs/heads/fixture-collide "$X" || { echo "STOP fixture-collide"; exit 2; }
run m119_inventory "$CO"; t "an unmerged ref carrying a DIFFERENT 119: m119_inventory STOPs (finding printed)" bash -c "[ $RC = 1 ] && grep -q '^  finding|' <<< \"\$1\"" _ "$OUT"
run mig; t "  ... and the runner itself refuses to apply (exit non-zero AND its own 'ERROR: migration collision' text, so a broken helper cannot pass: B-04)" bash -c "[ $RC != 0 ] && [ $RC != 9 ] && grep -qF 'ERROR: migration collision across relevant refs/worktrees' <<< \"\$1\"" _ "$OUT"
t "  ... the database is still EXACTLY the 118 state" st 118
git -C "$CO" update-ref -d refs/heads/fixture-collide
X=$(fixc "$CAND" src/db/migrations/120_fixture_extra.sql '-- FIXTURE: a migration on origin/main the checkout lacks' 'FIXTURE origin main + 120 (never pushed)') \
  && git -C "$CO" update-ref refs/remotes/origin/main "$X" || { echo "STOP fixture origin/main"; exit 2; }
run m119_inventory "$CO"; t "origin/main holding an extra migration the checkout lacks: m119_inventory STOPs (missing-base finding)" bash -c "[ $RC = 1 ] && grep -q 'missing-base-migration' <<< \"\$1\"" _ "$OUT"
run mig; t "  ... and the runner itself refuses to apply (exit non-zero AND its own 'ERROR: migration set is not safe to apply' text: B-04)" bash -c "[ $RC != 0 ] && [ $RC != 9 ] && grep -qF 'ERROR: migration set is not safe to apply to target' <<< \"\$1\"" _ "$OUT"
t "  ... the database is still EXACTLY the 118 state" st 118
git -C "$CO" update-ref refs/remotes/origin/main "$T"
run m119_inventory "$CO"; t "fixture refs removed: m119_inventory PASSes again" test "$RC" = 0
echo "-- 3. row 5a: apply needs this row's backup; backup mode; the hook; apply"
run m119_row_apply "$CO" "$ENVF" "$BK/afldb-r1-m119-pre-20261208T000000Z"; t "apply naming a backup directory that does not exist: STOP, nothing changed" bash -c "[ $RC = 1 ] && grep -qF 'is not a backup directory made by row 5a' <<< \"\$1\"" _ "$OUT"
t "  ... the 118 state" st 118
run m119_row_backup "$CO" "$ENVF" "$BK"; BD=$(sed -n 's/^M119 BACKUP DONE \([^ ]*\) .*/\1/p' <<< "$OUT")
t "backup mode at the 118 state: M119 RESULT BACKUP PASS, one verified dump in a new directory, the ledger digest recorded" \
  bash -c "[ $RC = 0 ] && grep -q '^M119 RESULT BACKUP PASS' <<< \"\$1\" && [ -d '$BD' ] && [ \$(ls '$BD'/$DB-*.dump | wc -l) = 1 ] && (cd '$BD' && sha256sum -c --strict --quiet SHA256SUMS) && [ \"\$(cat '$BD/LEDGER-118-DIGEST')\" = '$D118' ]" _ "$OUT"
t "  ... RECORD free-space line printed" has "$OUT" "RECORD free space for the dump: "
echo "-- 3a. B-02: apply accepts only this row's backup (directly under the backup root, one <db>-*.dump that pg_restore lists)"
EL=$WS/elsewhere; mkdir "$EL" && cp -a "$BD" "$EL/" || { echo "STOP elsewhere"; exit 2; }
run m119_row_apply "$CO" "$ENVF" "$EL/${BD##*/}" false; t "a byte-identical copy of the real backup OUTSIDE the backup root: STOP 'directly under', before the status read" bash -c "[ $RC = 1 ] && grep -qF 'is not a backup directory made by row 5a' <<< \"\$1\" && grep -qF '(directly under $BK)' <<< \"\$1\" && ! grep -q 'status-before' <<< \"\$1\"" _ "$OUT"
FA=$BK/afldb-r1-m119-pre-20261208T000001Z; mkdir "$FA" && echo "any one file" > "$FA/notes.txt" && (cd "$FA" && sha256sum notes.txt > SHA256SUMS) && printf '%s\n' "$D118" > "$FA/LEDGER-118-DIGEST" || { echo "STOP forged-a"; exit 2; }
run m119_row_apply "$CO" "$ENVF" "$FA" false; t "a hand-made directory under the root: one file, a matching checksum line, the current ledger digest (the review's B-02 scenario): STOP 'is not a regular <db>-*.dump'" bash -c "[ $RC = 1 ] && grep -qF 'is not a regular $DB-*.dump in that directory' <<< \"\$1\" && ! grep -q 'status-before' <<< \"\$1\"" _ "$OUT"
FB=$BK/afldb-r1-m119-pre-20261208T000002Z; mkdir "$FB" && echo "not a pg_dump archive" > "$FB/$DB-forged.dump" && (cd "$FB" && sha256sum "$DB-forged.dump" > SHA256SUMS) && printf '%s\n' "$D118" > "$FB/LEDGER-118-DIGEST" || { echo "STOP forged-b"; exit 2; }
run m119_row_apply "$CO" "$ENVF" "$FB" false; t "a hand-made directory whose <db>-*.dump is not a dump: STOP at pg_restore --list" bash -c "[ $RC = 1 ] && grep -qF 'pg_restore --list does not name dbname $DB' <<< \"\$1\" && ! grep -q 'status-before' <<< \"\$1\"" _ "$OUT"
t "  ... the 118 state after the three refusals" st 118
rm -rf "$EL" "$FA" "$FB"
run m119_row_apply "$CO" "$ENVF" "$BD" false; t "apply with a refusing hook (the lease re-check stand-in): STOP after the status read, before the write" bash -c "[ $RC = 1 ] && grep -qF 'PENDING  119_draftguru_gate_app_read.sql' <<< \"\$1\" && ! grep -q 'Applied' <<< \"\$1\"" _ "$OUT"
t "  ... the 118 state (nothing written)" st 118
run m119_row_apply "$CO" "$ENVF" "$BD" true
t "apply: status names the owner target, exactly 119 pending, 'Applied 1 migration(s).', 0 pending, then the 119 state: M119 RESULT PASS" \
  bash -c "[ $RC = 0 ] && grep -qxF '  status-before AFLDB migrations -> prod (afldb_owner@127.0.0.1:$PORT/$DB)' <<< \"\$1\" && grep -q '^M119 RESULT PASS ledger 118 -> 119' <<< \"\$1\"" _ "$OUT"
t "F-006: the 119 state (ledger 119 with the pinned checksum, registry 57 with both tables, afldb_app SELECT true on both) WITHOUT tools/db/privileges.ts" st 119
t "F-009 at the 119 state: '  state namesdigest|e8692e64...' is read from the real database after row 5a ran, and equals the sha256 of CAND-M's 119 migration file names computed from git ($(printf '%s\n' "$MIGN" | wc -l) names)" \
  bash -c "grep -qx '  state namesdigest|$NAMES119' '$WS/state.txt' && [ '$N119' = '$NAMES119' ]"
t "F-009 NEGATIVE at 119: the first ledger row renamed (the count 119 and the last name unchanged)" rnm "$FIRST" "$FIRST.mutant"
t "  ... the mutant ledger classifies as OTHER (never 119) although ledger|119|<head>, the stored 119 checksum, registry 57|2 and appselect true|true all still hold" st other
t "  ... and P4's m119_state 119 STOPs on it" bash -c "! (. '$S/r1-m119-migrate.sh'; M_DB=$DB; M_HOST=127.0.0.1; M_PORT=$PORT; m119_state '$ENVF' 119) > /dev/null 2>&1"
t "  ... the row renamed back" rnm "$FIRST.mutant" "$FIRST"
t "  ... EXACTLY the 119 state again" st 119
t "  ... the state lines" bash -c "grep -qx '  state registry|57|2' '$WS/state.txt' && grep -qx '  state appselect|true|true' '$WS/state.txt' && grep -qx '  state checksum119|$M119_SHA' '$WS/state.txt'"
run mig --status; t "the runner's own --status: 0 pending" bash -c "[ $RC = 0 ] && grep -qx '0 pending.' <<< \"\$1\"" _ "$OUT"
echo "-- 4. after row 5a: P4, a re-sit, a repeated apply"
run p4state 119; t "P4's m119_state 119: PASS the 119 state" bash -c "[ $RC = 0 ] && grep -q '^PASS the 119 state' <<< \"\$1\"" _ "$OUT"
NB=$(ls "$BK" | wc -l)
run m119_row_backup "$CO" "$ENVF" "$BK"; t "a re-sit's backup mode at the 119 state: M119 RESULT ALREADY APPLIED, no new backup directory" bash -c "[ $RC = 0 ] && grep -q '^M119 RESULT ALREADY APPLIED' <<< \"\$1\" && [ \$(ls '$BK' | wc -l) = $NB ]" _ "$OUT"
run m119_row_apply "$CO" "$ENVF" "$BD" true; t "apply at the 119 state: STOP 'not exactly the 118 state', nothing changed" bash -c "[ $RC = 1 ] && grep -qF 'is not exactly the 118 state' <<< \"\$1\"" _ "$OUT"
t "  ... still the 119 state" st 119
run m119_state "$ENVF" 119; t "verify mode's check (m119_state 119): PASS" test "$RC" = 0
echo "-- 5. B-01: main() in verify mode, operator form (bash -s -- verify < script), every psql call recorded by a PATH-first shim"
SH=$WS/shim; CALLS=$WS/psql-calls; mkdir "$SH" && printf '#!/bin/bash\necho "psql called: $# argument(s)" >> %s\nexit 3\n' "$CALLS" > "$SH/psql" && chmod 755 "$SH/psql" || { echo "STOP shim"; exit 2; }
opform() { # SCRIPT shim|real: main() of SCRIPT in verify mode, as the RUNBOOK row sends it (stdin, bash -s --)
  ( unset R1_LIB_ONLY; hostname() { echo afldb-prod; }; export -f hostname; [ "$2" = shim ] && PATH="$SH:$PATH"; rm -f "$CALLS"; bash -s -- verify < "$1" ); }
ncalls() { [ -e "$CALLS" ] && wc -l < "$CALLS" || echo 0; }
SDX=$(TZ=Australia/Melbourne date +%F); FXU=$WS/fx-undated.sh; FXM=$WS/fx-mutant.sh; FXO=$WS/fx-otherday.sh; FXD=$WS/fx-dated.sh
sed -e "s|^M_DB=afldb_prod; M_HOST=localhost; M_PORT=5432;|M_DB=$DB; M_HOST=127.0.0.1; M_PORT=$PORT;|" \
    -e "s|^CHK=/home/arm/projects/afldb; ENVF=/home/arm/projects/afldb/.env; BK=/home/arm/backups;|CHK=$CO; ENVF=$ENVF; BK=$BK;|" "$S/r1-m119-migrate.sh" > "$FXU"
sed '/^  verify)$/{n;/r1_sitting_date/d}' "$FXU" > "$FXM"
sed "s|^SITTING_DATE='[^']*'.*\$|SITTING_DATE='2026-01-01'   # FIXTURE-NOT-APPROVED|" "$FXU" > "$FXO"
sed "s|^SITTING_DATE='[^']*'.*\$|SITTING_DATE='$SDX'   # FIXTURE-NOT-APPROVED|" "$FXU" > "$FXD"
dl() { diff "$S/r1-m119-migrate.sh" "$1" | grep -c "^[<>]"; }
t "fixtures: the undated copy differs from the shipped script in exactly 2 lines (identity, paths), the mutant in those and the 1 removed gate line, the dated copies in 3 lines ($(dl "$FXU")/$(dl "$FXM")/$(dl "$FXO")/$(dl "$FXD") diff lines)" \
  test "$(dl "$FXU") $(dl "$FXM") $(dl "$FXO") $(dl "$FXD")" = "4 5 6 6"
t "the shipped literal is SITTING_DATE='PENDING'" grep -qx "SITTING_DATE='PENDING' .*" "$S/r1-m119-migrate.sh"
run opform "$S/r1-m119-migrate.sh" shim
t "SHIPPED bytes, undated, verify: exit 1 with 'STOP sitting date PENDING', no state line, and the database client was NOT invoked (0 psql calls)" \
  bash -c "[ $RC = 1 ] && grep -q '^STOP sitting date PENDING: .*nothing was read or changed' <<< \"\$1\" && ! grep -q 'state \|M119 RESULT' <<< \"\$1\" && [ $(ncalls) = 0 ]" _ "$OUT"
run opform "$FXU" shim
t "fixture-path copy, undated, verify: the same STOP, 0 psql calls" bash -c "[ $RC = 1 ] && grep -q '^STOP sitting date PENDING' <<< \"\$1\" && [ $(ncalls) = 0 ]" _ "$OUT"
run opform "$FXM" shim
t "CONTROL (the pre-fix behaviour: the same copy without the gate line): verify reaches the database client ($(ncalls) psql call) and prints no sitting-date STOP, so the shim does detect a connection attempt" \
  bash -c "[ $RC = 1 ] && ! grep -q 'STOP sitting date' <<< \"\$1\" && [ $(ncalls) = 1 ]" _ "$OUT"
run opform "$FXO" shim
t "fixture dated another day (2026-01-01), verify: STOP 'today is ...', 0 psql calls" bash -c "[ $RC = 1 ] && grep -q '^STOP today is $SDX (Australia/Melbourne), not the approved sitting date 2026-01-01' <<< \"\$1\" && [ $(ncalls) = 0 ]" _ "$OUT"
run opform "$FXD" real
t "VALID PATH: fixture dated today ($SDX), verify, the real psql against the isolated database at the 119 state: 'PASS sitting date', 'PASS the 119 state', 'M119 RESULT VERIFIED', exit 0" \
  bash -c "[ $RC = 0 ] && grep -q '^PASS sitting date $SDX = today' <<< \"\$1\" && grep -q '^PASS the 119 state' <<< \"\$1\" && grep -q '^M119 RESULT VERIFIED' <<< \"\$1\"" _ "$OUT"
t "  ... the sitting-date PASS precedes the first state line" bash -c "[ \"\$(grep -n '^PASS sitting date' <<< \"\$1\" | cut -d: -f1)\" -lt \"\$(grep -n '^  state ' <<< \"\$1\" | head -n 1 | cut -d: -f1)\" ]" _ "$OUT"
t "  ... still the 119 state" st 119
ipg stop > /dev/null 2>&1; echo "CLUSTER stopped (data kept under $WS/pg)"
echo "LEFT IN PLACE (the orchestrator deletes these; nothing outside $WS was created or changed; the production dump original $DUMP0 was only read): $WS and, inside it: co pgt bk pg dump shim rename.sh candm-package-lock.json m119.bundle scripts state.txt psql-calls ipg-setup.txt fx-*.sh"
echo "M119REH RESULT $([ $NF = 0 ] && echo PASS || echo FAIL) ($NP passed, $NF failed); workspace left in place: $WS"
[ $NF = 0 ]
