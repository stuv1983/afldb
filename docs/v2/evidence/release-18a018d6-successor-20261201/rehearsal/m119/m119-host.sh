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
# C8 FIX A-PRIME (24 Dec 2026; owner decision OD-R1: remediation and isolated qualification only; the text above is history, kept):
#   * <T> now descends from main 4930000b, which carries migration 120 (CAND-M does not). The clone is the SITTING SHAPE after P2: HEAD = main =
#     CAND-M, refs/remotes/origin/main = <T> = PREP. Without the bracket the runner's own inventory and the runner refuse (section 1, the
#     cycle-20261223b finding, reproduced here on the real database); row 5a's backup and apply now run inside the shipped A-prime bracket
#     (M_CAND = CAND-M, M_PREP = <T> after sourcing), and after EVERY row call the refs are asserted restored (origin/main = <T>, no
#     refs/remotes/r1-hold/*). The CAND5-era cases keep their meaning inside the bracket (sections 2-5); section 2's "origin/main holding an
#     extra migration" is now the bracket's delta refusal.
#   * Section 6 (new): the delta pin (a synthetic 121 on PREP, 120 missing, 120 with other bytes, 120 renamed, 119 changed or deleted on PREP,
#     origin/main not PREP, a wrong CAND); the widened collision set (the historic 120 contents at b2677109 and 15435116: duplicate-name STOP in
#     the packet function AND the runner); attempts to include 120 (an untracked 120 in the checkout, the checkout at PREP); interrupted
#     brackets (SIGKILL, then the repair; a stale hold; an unexpected hold ref; SIGTERM and SIGHUP through main's own trap line); a mid-row
#     fetch (back at PREP: accepted; moved elsewhere: STOP); r1-ready.sh's input 8 (the pre-freeze ref check) on fixture clones, each verdict
#     compared with the runner's own inventory inside the bracket. Section 7 (new): application rollback with ledger 119 retained, CAND-M's
#     release.mjs on a sandbox root, the ledger head read from the real database.
#   * Workspace /mnt/ssd/afldb-cycle-20261224b/351/repin-c8-m119-<UTC> (stream 351 of cycle c24b, mode 700; C8 r3) and port 55905 (its range).
set -uo pipefail; export LC_ALL=C
WS=${1:?WS}; T=${2:?T (the tested commit, 40 hex)}; [ -d "$WS/scripts" ] || { echo "STOP $WS/scripts missing"; exit 2; }
[[ $T =~ ^[0-9a-f]{40}$ ]] || { echo "STOP <T> must be 40 hex"; exit 2; }
[ "$(hostname)" = streamanator ] || { echo "STOP not streamanator"; exit 2; }
[ "$(stat -c %a "$WS")" = 700 ] || { echo "STOP $WS is not mode 700"; exit 2; }
case $WS in /mnt/ssd/afldb-cycle-20261224b/351/repin-c8-m119-*) ;; *) echo "STOP workspace name must be /mnt/ssd/afldb-cycle-20261224b/351/repin-c8-m119-<UTC> (got $WS)"; exit 2;; esac
export PATH="/usr/lib/postgresql/16/bin:$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
CAND=3439bb3f3c5ebb369deb05b47315a0f8be7c8310; BUNDLE=$WS/m119.bundle
NM=/mnt/ssd/afldb/workspaces/cand5-check-20261208/src/node_modules; LOCK=984b44221f8f72560c7b58f1f8642427cc6ece03d30623a7e2e45d1df23d8e86
CAND_LOCK=b00efd0cd7ad6abd513016c5f8527a8ac41473ce487ce7fbd713c616939d702d   # package-lock.json at CAND-M (S1)
DDIR=/mnt/ssd/afldb-offhost-prod; DNAME=afldb_prod-20261222-022645.dump; DUMP0=$DDIR/$DNAME; MARK=$DDIR/.verified-$DNAME
DSHA=99270339b21767023a571d6b71e429c2d325cc51236c885351ebe19920a92e11; DUMP=$WS/dump/$DNAME
DB=afldb_v2_m119_test; PORT=${M119_PORT:-55905}
M120=120_data_issue_adjudications.sql; B120=db11d48da3a8aecf12cda86f2fc5fe796e320131; B120_OLD1=2c7ab702a6c0502ff6ddb7c2697c4a1d9b3c982f; B120_OLD2=c8abe4d30aa4f84b4c940f9b36243f0243329d36
H267=b2677109; H154=15435116; CAND5=24a21815706dbff29991bb2bdd32cab253f498db; SERVE=7d92042fd11010eaa20966e2f49ae7a93e286568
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
M_CAND=$CAND; M_PREP=$T   # C8: the bracket's seams, as main sets them from CAND and the PREP argument
OM=refs/remotes/origin/main
refsok() { [ "$(git -C "$CO" rev-parse --verify --quiet $OM)" = "$T" ] && [ -z "$(git -C "$CO" for-each-ref refs/remotes/r1-hold/)" ]; }   # the sitting shape's refs
refsline() { echo "    refs: origin/main=$(git -C "$CO" rev-parse --short=12 --verify --quiet $OM || echo none) r1-hold: $(git -C "$CO" for-each-ref --format='%(refname)=%(objectname:short=12)' refs/remotes/r1-hold/ | paste -sd' ')"; }
inb() { # CMD...: CMD inside the SHIPPED bracket functions (open, CMD, close); prints CMD's output; returns CMD's status, or 9 when the bracket failed
  local o rc; m119_bracket_open "$CO" || return 9; o=$("$@" 2>&1); rc=$?; printf '%s\n' "$o"; m119_bracket_close "$CO" || return 9; return $rc; }
setom() { git -C "$CO" update-ref $OM "$1"; }
rowrefs() { # after a row 5a call: refs restored, and any RESULT line printed after the bracket's final 'PASS refs:' line
  refsok && { ! grep -q '^M119 RESULT' <<< "$OUT" || [ "$(grep -n 'PASS refs: ' <<< "$OUT" | tail -n 1 | cut -d: -f1)" -lt "$(grep -n '^M119 RESULT' <<< "$OUT" | cut -d: -f1)" ]; }; }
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
t "C8: the clone is the sitting shape after P2: HEAD = CAND-M, origin/main = <T> = PREP, no refs/remotes/r1-hold/*; CAND..<T> adds exactly $M120" \
  bash -c "[ \"\$(git -C '$CO' rev-parse HEAD)\" = '$CAND' ] && [ \"\$(git -C '$CO' rev-parse $OM)\" = '$T' ] && [ -z \"\$(git -C '$CO' for-each-ref refs/remotes/r1-hold/)\" ] && [ \"\$(git -C '$CO' diff-tree -r --name-status '$CAND' '$T' -- src/db/migrations)\" = \"\$(printf 'A\tsrc/db/migrations/$M120')\" ]"
run m119_inventory "$CO"; t "C8 WITHOUT the bracket (the c23b finding, on the real-database harness): m119_inventory STOPs 'missing-base-migration ... $M120 from ref:refs/remotes/origin/main'" \
  bash -c "[ $RC = 1 ] && grep -qF \"is missing $M120 from ref:refs/remotes/origin/main\" <<< \"\$1\" && grep -qF 'STOP the migration inventory has findings' <<< \"\$1\"" _ "$OUT"
run mig; t "  ... and the runner itself refuses to apply ('ERROR: migration set is not safe to apply to target', exit non-zero, before any write)" bash -c "[ $RC != 0 ] && [ $RC != 9 ] && grep -qF 'ERROR: migration set is not safe to apply to target' <<< \"\$1\"" _ "$OUT"
run inb m119_inventory "$CO"; t "C8 INSIDE the shipped bracket: BRACKET OPEN, the pinned delta PASS, m119_inventory PASS with base origin/main = CAND-M, then the bracket closed" \
  bash -c "[ $RC = 0 ] && grep -q '^BRACKET OPEN ' <<< \"\$1\" && grep -q '^PASS the migration delta CAND..' <<< \"\$1\" && grep -qF 'base refs/remotes/origin/main = $CAND (inside the C8 bracket: CAND)' <<< \"\$1\" && grep -qF 'PASS refs: refs/remotes/origin/main = PREP $T' <<< \"\$1\"" _ "$OUT"
t "  ... the refs are restored (origin/main = <T>, no r1-hold ref)" refsok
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
run inb m119_inventory "$CO"; t "an unmerged ref carrying a DIFFERENT 119, inside the C8 bracket: m119_inventory STOPs (finding printed)" bash -c "[ $RC = 1 ] && grep -q '^  finding|' <<< \"\$1\"" _ "$OUT"
run inb mig; t "  ... and the runner itself refuses to apply inside the bracket (exit non-zero AND its own 'ERROR: migration collision' text, so a broken helper cannot pass: B-04)" bash -c "[ $RC != 0 ] && [ $RC != 9 ] && grep -qF 'ERROR: migration collision across relevant refs/worktrees' <<< \"\$1\"" _ "$OUT"
t "  ... the refs are restored after both" refsok
t "  ... the database is still EXACTLY the 118 state" st 118
git -C "$CO" update-ref -d refs/heads/fixture-collide
X=$(fixc "$T" src/db/migrations/121_fixture_extra.sql '-- FIXTURE: a migration merged to main after C8' 'FIXTURE PREP + 121 (never pushed)') \
  && setom "$X" || { echo "STOP fixture origin/main"; exit 2; }
NB0=$(ls "$BK" | wc -l)
run eval 'M_PREP=$X; m119_row_backup "$CO" "$ENVF" "$BK"'
t "C8: PREP (= origin/main) carrying a 121 merged after C8: row 5a backup STOPs at the pinned delta ('is not exactly the one excluded migration', the A 121 line printed) before any state read, backup or ref change" \
  bash -c "[ $RC = 1 ] && grep -qF 'is not exactly the one excluded migration' <<< \"\$1\" && grep -qF 'A	src/db/migrations/121_fixture_extra.sql' <<< \"\$1\" && ! grep -q '  state \|BRACKET OPEN\|M119 RESULT' <<< \"\$1\" && [ \"\$(git -C '$CO' rev-parse $OM)\" = '$X' ] && [ -z \"\$(git -C '$CO' for-each-ref refs/remotes/r1-hold/)\" ] && [ \$(ls '$BK' | wc -l) = $NB0 ]" _ "$OUT"
run mig; t "  ... and without any bracket the runner itself refuses that origin/main (exit non-zero AND 'ERROR: migration set is not safe to apply': B-04)" bash -c "[ $RC != 0 ] && [ $RC != 9 ] && grep -qF 'ERROR: migration set is not safe to apply to target' <<< \"\$1\"" _ "$OUT"
t "  ... the database is still EXACTLY the 118 state" st 118
setom "$T"
run inb m119_inventory "$CO"; t "fixture refs removed: m119_inventory PASSes again inside the bracket, and the refs are restored" bash -c "[ $RC = 0 ] && grep -qF 'PASS refs: ' <<< \"\$1\"" _ "$OUT"
t "  ... refs" refsok
echo "-- 3. row 5a: apply needs this row's backup; backup mode; the hook; apply"
run m119_row_apply "$CO" "$ENVF" "$BK/afldb-r1-m119-pre-20261208T000000Z"; t "apply naming a backup directory that does not exist: STOP, nothing changed" bash -c "[ $RC = 1 ] && grep -qF 'is not a backup directory made by row 5a' <<< \"\$1\"" _ "$OUT"
t "  ... C8: the bracket closed, the refs restored, the RESULT line (if any) after the final PASS refs line" rowrefs
t "  ... the 118 state" st 118
run m119_row_backup "$CO" "$ENVF" "$BK"; BD=$(sed -n 's/^M119 BACKUP DONE \([^ ]*\) .*/\1/p' <<< "$OUT")
t "backup mode at the 118 state: M119 RESULT BACKUP PASS, one verified dump in a new directory, the ledger digest recorded" \
  bash -c "[ $RC = 0 ] && grep -q '^M119 RESULT BACKUP PASS' <<< \"\$1\" && [ -d '$BD' ] && [ \$(ls '$BD'/$DB-*.dump | wc -l) = 1 ] && (cd '$BD' && sha256sum -c --strict --quiet SHA256SUMS) && [ \"\$(cat '$BD/LEDGER-118-DIGEST')\" = '$D118' ]" _ "$OUT"
t "  ... C8: the bracket closed, the refs restored, the RESULT line (if any) after the final PASS refs line" rowrefs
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
t "  ... C8: the bracket closed, the refs restored, the RESULT line (if any) after the final PASS refs line" rowrefs
t "  ... the 118 state (nothing written)" st 118
run m119_row_apply "$CO" "$ENVF" "$BD" true
t "apply: status names the owner target, exactly 119 pending, 'Applied 1 migration(s).', 0 pending, then the 119 state: M119 RESULT PASS" \
  bash -c "[ $RC = 0 ] && grep -qxF '  status-before AFLDB migrations -> prod (afldb_owner@127.0.0.1:$PORT/$DB)' <<< \"\$1\" && grep -q '^M119 RESULT PASS ledger 118 -> 119' <<< \"\$1\"" _ "$OUT"
t "  ... C8: the bracket closed, the refs restored, the RESULT line (if any) after the final PASS refs line" rowrefs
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
t "  ... C8: the bracket closed, the refs restored, the RESULT line (if any) after the final PASS refs line" rowrefs
run m119_row_apply "$CO" "$ENVF" "$BD" true; t "apply at the 119 state: STOP 'not exactly the 118 state', nothing changed" bash -c "[ $RC = 1 ] && grep -qF 'is not exactly the 118 state' <<< \"\$1\"" _ "$OUT"
t "  ... C8: the bracket closed, the refs restored, the RESULT line (if any) after the final PASS refs line" rowrefs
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
echo "-- 6. C8 fix A-prime: the delta pin, the widened collision set, attempts to include 120, interrupted brackets, mid-row fetches, r1-ready input 8"
fixb() { # PARENT PATH BLOB MESSAGE: a fixture commit object whose PATH is the existing BLOB (never checked out; plumbing in a temporary index)
  local b x; x=$(mktemp) && GIT_INDEX_FILE=$x git -C "$CO" read-tree "$1" \
    && GIT_INDEX_FILE=$x git -C "$CO" update-index --add --cacheinfo "100644,$3,$2" && b=$(GIT_INDEX_FILE=$x git -C "$CO" write-tree) && rm -f "$x" \
    && git -C "$CO" -c user.name=m119-rehearsal -c user.email=m119@invalid commit-tree "$b" -p "$1" -m "$4"; }
fixrm() { # PARENT PATH MESSAGE: a fixture commit object without PATH
  local b x; x=$(mktemp) && GIT_INDEX_FILE=$x git -C "$CO" read-tree "$1" \
    && GIT_INDEX_FILE=$x git -C "$CO" update-index --force-remove "$2" && b=$(GIT_INDEX_FILE=$x git -C "$CO" write-tree) && rm -f "$x" \
    && git -C "$CO" -c user.name=m119-rehearsal -c user.email=m119@invalid commit-tree "$b" -p "$1" -m "$3"; }
P120=src/db/migrations/$M120; P119=src/db/migrations/119_draftguru_gate_app_read.sql; P118=src/db/migrations/118_fixtures_unconfirmed_participants.sql
t "the pins: $M120 at <T> is blob $B120 with the pinned sha256; the historic contents at b2677109 / 15435116 are blobs ${B120_OLD1:0:8} / ${B120_OLD2:0:8}; both commits are ancestors of <T> and not of CAND-M" \
  bash -c "[ \"\$(git -C '$CO' rev-parse '$T:$P120')\" = $B120 ] && [ \"\$(git -C '$CO' cat-file blob '$T:$P120' | sha256sum | cut -c1-64)\" = '$R1_X_SHA' ] && [ \"\$(git -C '$CO' rev-parse '$H267:$P120')\" = $B120_OLD1 ] && [ \"\$(git -C '$CO' rev-parse '$H154:$P120')\" = $B120_OLD2 ] \
    && git -C '$CO' merge-base --is-ancestor $H267 '$T' && git -C '$CO' merge-base --is-ancestor $H154 '$T' && ! git -C '$CO' merge-base --is-ancestor $H267 '$CAND' && ! git -C '$CO' merge-base --is-ancestor $H154 '$CAND'"
echo "-- 6a. the delta pin (r1_excluded) and the bracket's refusal to open"
run r1_excluded "$CO" "$CAND" "$T"; t "POSITIVE: CAND..<T> is exactly A $M120 with the pinned blob and sha256: r1_excluded PASS" bash -c "[ $RC = 0 ] && grep -q '^PASS the migration delta CAND\.\.' <<< \"\$1\"" _ "$OUT"
xneg() { # LABEL REF EXPECTED: r1_excluded CAND REF STOPs printing EXPECTED; with origin/main = PREP = REF the bracket refuses to open and changes no ref
  local d=$1 x=$2 e=$3
  run r1_excluded "$CO" "$CAND" "$x"; t "C8 delta pin, $d: r1_excluded STOPs ('$e')" bash -c "[ $RC = 1 ] && grep -qF -- \"\$2\" <<< \"\$1\"" _ "$OUT" "$e"
  setom "$x"; run eval 'M_PREP=$x; m119_bracket_open "$CO"'
  t "  ... with origin/main = PREP = that commit the bracket refuses to open: no BRACKET OPEN, origin/main unchanged, no r1-hold ref" \
    bash -c "[ $RC = 1 ] && ! grep -q '^BRACKET OPEN' <<< \"\$1\" && [ \"\$(git -C '$CO' rev-parse $OM)\" = '$x' ] && [ -z \"\$(git -C '$CO' for-each-ref refs/remotes/r1-hold/)\" ]" _ "$OUT"
  setom "$T"; }
X=$(fixc "$T" src/db/migrations/121_c8_fixture.sql '-- FIXTURE: a 121 merged to main after C8' 'FIXTURE PREP + 121') || exit 2
xneg "a synthetic 121 on PREP (merged to main after C8)" "$X" $'A\tsrc/db/migrations/121_c8_fixture.sql'
X=$(fixrm "$T" "$P120" 'FIXTURE PREP without 120') || exit 2
xneg "the excluded 120 missing from PREP" "$X" '(empty)'
X=$(fixc "$T" "$P120" '-- FIXTURE: 120 with other bytes' 'FIXTURE PREP 120 changed') || exit 2
xneg "120 with other bytes on PREP (sha mismatch)" "$X" "is blob $(git -C "$CO" rev-parse "$X:$P120") sha256"
X=$(fixb "$T" "$P120" "$B120_OLD1" 'FIXTURE PREP 120 = the b2677109 contents') || exit 2
xneg "120 holding the historic b2677109 contents on PREP" "$X" "is blob $B120_OLD1 sha256"
CR=$(git -C "$CO" cat-file blob "$T:$P120" | sed 's/$/\r/' | git -C "$CO" hash-object -w --stdin) && X=$(fixb "$T" "$P120" "$CR" 'FIXTURE PREP 120 CRLF') || exit 2
xneg "120 with CRLF line ends (the runner's contentId would normalise it; the packet pin does not)" "$X" "is blob $CR sha256"
X=$(fixrm "$T" "$P120" 'FIXTURE rename 1') && X=$(fixb "$X" "src/db/migrations/120_data_issue_adjudications_v2.sql" "$B120" 'FIXTURE PREP 120 renamed') || exit 2
xneg "120 renamed on PREP (same bytes, another name)" "$X" $'A\tsrc/db/migrations/120_data_issue_adjudications_v2.sql'
X=$(fixc "$T" "$P119" '-- FIXTURE: 119 changed on main' 'FIXTURE PREP 119 changed') || exit 2
xneg "119 changed on PREP" "$X" $'M\t'"$P119"
X=$(fixrm "$T" "$P118" 'FIXTURE PREP without 118') || exit 2
xneg "118 deleted on PREP" "$X" $'D\t'"$P118"
run r1_excluded "$CO" "$CAND" "$SERVE"; t "C8 delta pin, a REF that does not descend from CAND-M (7d92042f): STOP 'is not an ancestor'" bash -c "[ $RC = 1 ] && grep -qF 'is not an ancestor of' <<< \"\$1\"" _ "$OUT"
run eval 'M_CAND=$T; m119_bracket_open "$CO"'; t "incorrect candidate selection: CAND = PREP (the candidate replaced by main): the bracket STOPs ('two different'), no ref changed" bash -c "[ $RC = 1 ] && grep -qF 'must be two different 40-hex commits' <<< \"\$1\"" _ "$OUT"
t "  ... refs" refsok
# (c8-t1 run: this case first expected a STOP; CAND5 24a21815 already carries 119, so CAND5..PREP is exactly 120 as well. Corrected
#  expectation, with the bracket closed by inb: the delta pin does not select the candidate; main's CAND literal, r1_at_cand and P2 do.)
run eval 'M_CAND=$CAND5; inb r1_excluded "$CO" "$CAND5" "$T"'; t "candidate selection: CAND5 24a21815 carries 119 too (the same migration set as CAND-M), so CAND5..PREP is exactly 120 and the delta pin passes: the candidate is fixed by main's CAND literal, r1_at_cand and P2, not by the pin" \
  bash -c "[ $RC = 0 ] && grep -qF 'PASS the migration delta CAND..' <<< \"\$1\" && [ \"\$(git -C '$CO' rev-parse '$CAND5:$P119')\" = \"\$(git -C '$CO' rev-parse '$CAND:$P119')\" ] && [ \"\$(sed -n 's/^CAND=\\([0-9a-f]*\\)\$/\\1/p' '$S/r1-m119-migrate.sh')\" = '$CAND' ]" _ "$OUT"
t "  ... refs" refsok
run eval 'M_CAND=$SERVE; m119_bracket_open "$CO"'; t "incorrect candidate selection: CAND = the serving 7d92042f: STOP, no ref changed" bash -c "[ $RC = 1 ] && grep -qF 'is not exactly the one excluded migration' <<< \"\$1\"" _ "$OUT"
t "  ... refs" refsok
run r1_at_cand "$CO" "$CAND5"; t "incorrect candidate selection: r1_at_cand with CAND5 against the CAND-M checkout STOPs" bash -c "[ $RC = 1 ] && grep -qF 'is not CAND' <<< \"\$1\"" _ "$OUT"
t "  ... the 119 state throughout" st 119
echo "-- 6b. the widened collision set (review RR3 MED-2): refs in CAND..PREP"
git -C "$CO" update-ref refs/heads/fx-old120 "$H267"
run m119_inventory "$CO"; t "a branch left at b2677109 (historic 120, blob ${B120_OLD1:0:8}), WITHOUT the bracket: merged into origin/main = <T>, so it adds no finding (only the known missing-base 120 of section 1)" bash -c "[ $RC = 1 ] && grep -q 'missing-base-migration' <<< \"\$1\" && ! grep -q 'duplicate-name' <<< \"\$1\"" _ "$OUT"
run inb m119_inventory "$CO"; t "  ... INSIDE the bracket it is unmerged into CAND-M and its 120 differs from PREP's: m119_inventory STOPs (duplicate-name $M120)" bash -c "[ $RC = 1 ] && grep -q 'duplicate-name' <<< \"\$1\" && grep -qF '$M120' <<< \"\$1\"" _ "$OUT"
run inb mig; t "  ... and the runner itself refuses inside the bracket ('ERROR: migration collision across relevant refs/worktrees'), before any write" bash -c "[ $RC != 0 ] && [ $RC != 9 ] && grep -qF 'ERROR: migration collision across relevant refs/worktrees' <<< \"\$1\"" _ "$OUT"
t "  ... refs restored after both" refsok
git -C "$CO" update-ref -d refs/heads/fx-old120; git -C "$CO" update-ref refs/heads/fx-old120b "$H154"
run inb m119_inventory "$CO"; t "a branch left at 15435116 (historic 120, blob ${B120_OLD2:0:8}) inside the bracket: STOP duplicate-name" bash -c "[ $RC = 1 ] && grep -q 'duplicate-name' <<< \"\$1\"" _ "$OUT"
git -C "$CO" update-ref -d refs/heads/fx-old120b; TM=$(git -C "$CO" rev-parse "$T~1"); git -C "$CO" update-ref refs/heads/fx-mid "$TM"
run inb m119_inventory "$CO"; t "a branch at <T>~1 (in CAND..PREP, its 120 = the pinned bytes) inside the bracket: no finding, PASS" test "$RC" = 0
git -C "$CO" update-ref -d refs/heads/fx-mid; git -C "$CO" update-ref refs/heads/fx-cand5 "$CAND5"
run inb m119_inventory "$CO"; t "a branch at CAND5 (an ancestor of CAND-M) inside the bracket: merged, ignored, PASS" test "$RC" = 0
git -C "$CO" update-ref -d refs/heads/fx-cand5
nofx() { refsok && [ -z "$(git -C "$CO" for-each-ref 'refs/heads/fx-*' 'refs/remotes/origin/fx*')" ]; }
t "  ... refs restored, no fixture ref left" nofx
echo "-- 6c. attempts to include 120"
git -C "$CO" checkout -q --detach "$T" || exit 2
run r1_at_cand "$CO" "$CAND"; t "the checkout at PREP (<T>, which carries 120): r1_at_cand STOPs (main never reaches the bracket)" bash -c "[ $RC = 1 ] && grep -qF 'is not CAND' <<< \"\$1\"" _ "$OUT"
run inb m119_inventory "$CO"; t "  ... defence in depth: inside the bracket the inventory STOPs (the checkout's 120 is not in the base CAND-M: branch-local-migration)" bash -c "[ $RC = 1 ] && grep -q 'branch-local-migration' <<< \"\$1\" && grep -qF '$M120' <<< \"\$1\"" _ "$OUT"
run inb mig; t "  ... and the runner itself refuses ('ERROR: migration set is not safe to apply'), so 120 is never applied" bash -c "[ $RC != 0 ] && [ $RC != 9 ] && grep -qF 'ERROR: migration set is not safe to apply to target' <<< \"\$1\"" _ "$OUT"
t "  ... still EXACTLY the 119 state (no 120 in the ledger)" st 119
git -C "$CO" checkout -q main || exit 2
t "  ... the checkout is back at main = CAND-M, clean" bash -c ". '$S/r1-m119-migrate.sh'; r1_at_cand '$CO' '$CAND'"
U120=$CO/$P120; git -C "$CO" show "$T:$P120" > "$U120" || exit 2; echo "CREATED $U120 (fixture, removed below)"
run r1_at_cand "$CO" "$CAND"; t "an untracked copy of 120 in the CAND-M checkout: r1_at_cand STOPs (the tree is not clean)" test "$RC" = 1
run inb m119_inventory "$CO"; t "  ... inside the bracket the inventory STOPs (branch-local-migration $M120)" bash -c "[ $RC = 1 ] && grep -q 'branch-local-migration' <<< \"\$1\"" _ "$OUT"
run inb mig; t "  ... and the runner refuses ('not safe to apply'); 120 is not applied" bash -c "[ $RC != 0 ] && [ $RC != 9 ] && grep -qF 'ERROR: migration set is not safe to apply to target' <<< \"\$1\"" _ "$OUT"
rm -f -- "$U120"; echo "REMOVED $U120 (the fixture created above)"
t "  ... the checkout is a clean CAND-M again" bash -c ". '$S/r1-m119-migrate.sh'; r1_at_cand '$CO' '$CAND' > /dev/null"
t "  ... still EXACTLY the 119 state" st 119
echo "-- 6d. interrupted brackets: signals through main's own trap line, SIGKILL and the repair, a stale or unexpected hold, a fetch during the row"
TRAPL=$(grep -oF "trap 'm119_bracket_trap \"\$CHK\"' EXIT; trap 'exit 129' HUP; trap 'exit 130' INT; trap 'exit 143' TERM" "$S/r1-m119-migrate.sh" | sort -u)
t "main sets one trap line, in backup and in apply (EXIT closes an open bracket; HUP, INT and TERM are turned into exits)" bash -c "[ -n \"\$1\" ] && [ \"\$(grep -cF -- \"\$1\" '$S/r1-m119-migrate.sh')\" = 2 ]" _ "$TRAPL"
sigrun() { # SIGNAL: a child bash run as main runs (main's set -euo pipefail, then main's trap line), the bracket opened, then SIGNAL while it waits
  local f=$WS/sig-$1.out p i=0; : > "$f"   # (C8 r2, review RR M-2: the child now carries main's errexit; output alive here, dead below)
  R1_LIB_ONLY=1 bash -c '. "$1"; set -euo pipefail; CHK=$2; M_CAND=$3; M_PREP=$4; eval "$5"; m119_bracket_open "$CHK" || exit 7; echo OPENED; while :; do sleep 0.2; done' _ "$S/r1-m119-migrate.sh" "$CO" "$CAND" "$T" "$TRAPL" > "$f" 2>&1 &
  p=$!; while ! grep -q '^OPENED' "$f" && [ $i -lt 150 ]; do sleep 0.1; i=$((i+1)); done
  SIGMID=$(git -C "$CO" rev-parse $OM); kill -"$1" "$p"; wait "$p"; SIGRC=$?; sed 's/^/    sig| /' "$f"; SIGOUT=$(cat "$f"); }
for SG in TERM HUP; do
  sigrun $SG
  t "SIG$SG while the bracket is open (origin/main read CAND-M: $([ "$SIGMID" = "$CAND" ] && echo yes || echo NO)): the trap closes it ('TRAP ...', 'PASS refs:'), exit $SIGRC" \
    bash -c "[ '$SIGMID' = '$CAND' ] && grep -q '^TRAP the row ended with the bracket open' <<< \"\$1\" && grep -qF 'PASS refs: ' <<< \"\$1\" && [ $SIGRC -ge 129 ]" _ "$SIGOUT"
  t "  ... refs restored (origin/main = <T>, no r1-hold ref)" refsok
done
# C8 r2 (review RR M-1/M-2): the session's output dies mid-row, as on an ssh drop or Ctrl-C on `| ssh ... bash -s` (sshd closes the
# pipes; the remote shell gets EPIPE/SIGPIPE on its next write, or a later SIGHUP with nowhere to write). The child runs as main runs
# (set -euo pipefail, main's trap line); its stdout (and in two modes its stderr) is a pipe whose reader exits after OPENED. Each mode
# runs on the shipped bytes (refs must be restored) and, as a control, on the 659f92e3 bytes (the M-1 defect: refs left OPEN), so the
# case is shown to discriminate.
SIGBODY='. "$1"; set -euo pipefail; CHK=$2; M_CAND=$3; M_PREP=$4; eval "$5"; echo $$ > "$7"; m119_bracket_open "$CHK" || exit 7; echo OPENED; while :; do sleep 0.2; [ -z "$6" ] || echo "$6"; done'
sigreader() { local l; while IFS= read -r l; do printf '%s\n' "$l" >> "$1"; [ "$l" = OPENED ] && return 0; done; }
OLD8=$WS/r1-m119-migrate-659f92e3.sh
git -C "$CO" show "659f92e3371eae2316517a09753122a08d0ca65e:docs/v2/evidence/release-18a018d6-successor-20261201/scripts/r1-m119-migrate.sh" > "$OLD8" || exit 2
echo "CREATED $OLD8 (the C8 r1 bytes, for the M-1 control)"
t "the control script is the C8 r1 member (sha256 407a7bf9..., SREV4 659f92e3)" test "$(sha256sum < "$OLD8" | cut -c1-64)" = 407a7bf980a265b1e23bb9ab77271eb5acd037043249cefc3c94d45912a6b592
sigdead() { # SCRIPT MODE: out = stdout dead (stderr to a file), the row writes next; both = stdout and stderr dead, the row writes next;
            # hup = stdout and stderr dead, the row stays silent, then SIGHUP. Sets DRC (the child's status, or hung) and DOUT.
  local sc=$1 m=$2 f=$WS/sigdead-$2-$(basename "$1").out pf w=tick i=0 p j; pf=$f.pid; : > "$f"; : > "$f.err"; rm -f -- "$pf" "$f.rc"
  [ "$m" != hup ] || w=
  if [ "$m" = out ]; then
    ( R1_LIB_ONLY=1 bash -c "$SIGBODY" _ "$sc" "$CO" "$CAND" "$T" "$TRAPL" "$w" "$pf" 2> "$f.err"; echo $? > "$f.rc" ) | sigreader "$f" & j=$!
  else
    ( R1_LIB_ONLY=1 bash -c "$SIGBODY" _ "$sc" "$CO" "$CAND" "$T" "$TRAPL" "$w" "$pf" 2>&1; echo $? > "$f.rc" ) | sigreader "$f" & j=$!
  fi
  while ! grep -q '^OPENED' "$f" && [ $i -lt 150 ]; do sleep 0.1; i=$((i+1)); done
  sleep 1; p=$(cat "$pf" 2> /dev/null)
  [ "$m" != hup ] || kill -HUP "$p"
  i=0; while [ ! -s "$f.rc" ] && [ $i -lt 150 ]; do sleep 0.1; i=$((i+1)); done
  if [ -s "$f.rc" ]; then DRC=$(cat "$f.rc"); else DRC=hung; kill -KILL "$p" 2> /dev/null; sleep 0.5; fi
  wait "$j" 2> /dev/null; sed 's/^/    dead| /' "$f" "$f.err"; DOUT=$(cat "$f" "$f.err"); }
openleft() { [ "$(git -C "$CO" rev-parse $OM)" = "$CAND" ] && [ "$(git -C "$CO" rev-parse --verify --quiet refs/remotes/r1-hold/prep)" = "$T" ]; }
for DM in out both hup; do
  case $DM in out) DD="stdout dead, stderr alive, the row writes (SIGPIPE)";; both) DD="stdout and stderr dead, the row writes (SIGPIPE)";; hup) DD="stdout and stderr dead, then SIGHUP";; esac
  sigdead "$OLD8" $DM
  t "M-1 CONTROL at the 659f92e3 bytes, $DD: the trap dies on its first write under errexit and the refs are left OPEN (exit $DRC): the case discriminates" \
    bash -c "grep -q '^OPENED' <<< \"\$1\" && [ '$DRC' != hung ] && [ '$DRC' != 0 ] && [ \"\$(git -C '$CO' rev-parse $OM)\" = '$CAND' ] && [ \"\$(git -C '$CO' rev-parse --verify --quiet refs/remotes/r1-hold/prep)\" = '$T' ]" _ "$DOUT"
  openleft && printf 'update %s %s %s\ndelete %s %s\n' $OM "$T" "$CAND" refs/remotes/r1-hold/prep "$T" | git -C "$CO" update-ref --stdin; refsline
  t "  ... the control's refs put back by the harness" refsok
  sigdead "$S/r1-m119-migrate.sh" $DM
  t "shipped bytes, $DD: the trap closes the bracket with no session (exit $DRC)" bash -c "grep -q '^OPENED' <<< \"\$1\" && [ '$DRC' != hung ] && [ '$DRC' != 0 ]" _ "$DOUT"
  refsline; t "  ... refs restored (origin/main = <T>, no r1-hold ref)" refsok
done
sigrun KILL
t "SIGKILL while the bracket is open (no trap can run): exit $SIGRC, the refs are left OPEN (origin/main = CAND-M, refs/remotes/r1-hold/prep = <T>)" \
  bash -c "[ $SIGRC = 137 ] && [ \"\$(git -C '$CO' rev-parse $OM)\" = '$CAND' ] && [ \"\$(git -C '$CO' rev-parse refs/remotes/r1-hold/prep)\" = '$T' ]"
run m119_refs_assert "$CO"; t "  ... m119_refs_assert STOPs on that state" test "$RC" = 1
NB=$(ls "$BK" | wc -l)
run m119_row_backup "$CO" "$ENVF" "$BK"; t "  ... the next row 5a (a re-sit's backup at 119) repairs first ('REPAIR an interrupted bracket'), then opens, ALREADY APPLIED, closes; no new backup" \
  bash -c "[ $RC = 0 ] && grep -q '^REPAIR an interrupted bracket of an earlier run' <<< \"\$1\" && grep -q '^BRACKET OPEN' <<< \"\$1\" && grep -q '^M119 RESULT ALREADY APPLIED' <<< \"\$1\" && [ \$(ls '$BK' | wc -l) = $NB ]" _ "$OUT"
t "  ... refs restored" refsok
sigrun KILL; setom "$T"
t "SIGKILL, then a fetch during the gap (origin/main back at <T>, the hold still present)" bash -c "[ \"\$(git -C '$CO' rev-parse refs/remotes/r1-hold/prep)\" = '$T' ] && [ \"\$(git -C '$CO' rev-parse $OM)\" = '$T' ]"
run inb m119_inventory "$CO"; t "  ... the next bracket repairs it (origin/main 'was PREP already', the hold deleted), then opens and the inventory PASSes" bash -c "[ $RC = 0 ] && grep -q '^REPAIR an interrupted bracket of an earlier run: .* was PREP already, refs/remotes/r1-hold/prep deleted' <<< \"\$1\"" _ "$OUT"
t "  ... refs restored" refsok
git -C "$CO" update-ref refs/remotes/r1-hold/prep "$CAND5"
run inb m119_inventory "$CO"; t "C8 r6 (A03): a hold naming another commit (CAND5), origin/main = <T>: 'STOP unexplained refs', nothing repaired, both refs kept" bash -c "[ $RC = 9 ] && grep -q '^STOP unexplained refs' <<< \"\$1\" && ! grep -q '^REPAIR\|^BRACKET OPEN' <<< \"\$1\" && [ \"\$(git -C '$CO' rev-parse refs/remotes/r1-hold/prep)\" = '$CAND5' ] && [ \"\$(git -C '$CO' rev-parse $OM)\" = '$T' ]" _ "$OUT"
git -C "$CO" update-ref -d refs/remotes/r1-hold/prep "$CAND5"   # the harness's own fixture ref
t "  ... refs restored" refsok
git -C "$CO" update-ref refs/remotes/r1-hold/other "$T"
run inb m119_inventory "$CO"; t "an unexpected ref under refs/remotes/r1-hold/ (other): STOP before any change" bash -c "[ $RC = 9 ] && grep -qF 'unexpected ref(s) under refs/remotes/r1-hold/: refs/remotes/r1-hold/other' <<< \"\$1\" && [ \"\$(git -C '$CO' rev-parse $OM)\" = '$T' ]" _ "$OUT"
git -C "$CO" update-ref -d refs/remotes/r1-hold/other; t "  ... refs (after the fixture ref is deleted)" refsok
run eval 'm119_bracket_open "$CO" && setom "$T" && m119_bracket_close "$CO"'
t "a fetch DURING the row (origin/main back at PREP before the close): the close accepts it ('RECORD ... already back at PREP') and restores" bash -c "[ $RC = 0 ] && grep -q '^RECORD refs/remotes/origin/main was already back at PREP' <<< \"\$1\" && grep -qF 'PASS refs: ' <<< \"\$1\"" _ "$OUT"
t "  ... refs restored" refsok
X=$(fixc "$T" src/db/migrations/121_c8_fixture.sql '-- FIXTURE: main moved on' 'FIXTURE P-prime') || exit 2
run eval 'm119_bracket_open "$CO" && setom "$X" && m119_bracket_close "$CO"; echo "M_BRK=$M_BRK"'
t "origin/main moved to ANOTHER commit during the row (a fetch after a new merge): the close STOPs ('cannot be closed safely') and touches nothing; state stuck" \
  bash -c "grep -qF 'STOP the bracket cannot be closed safely' <<< \"\$1\" && grep -qx 'M_BRK=stuck' <<< \"\$1\" && [ \"\$(git -C '$CO' rev-parse $OM)\" = '$X' ] && [ \"\$(git -C '$CO' rev-parse refs/remotes/r1-hold/prep)\" = '$T' ]" _ "$OUT"
run eval 'm119_bracket_open "$CO"'
t "C8 r6 (A03)  ... the next bracket: 'STOP unexplained refs'; the newer origin/main and the hold are both kept, nothing opened" bash -c "[ $RC = 1 ] && grep -q '^STOP unexplained refs' <<< \"\$1\" && ! grep -q '^REPAIR\|^BRACKET OPEN' <<< \"\$1\" && [ \"\$(git -C '$CO' rev-parse $OM)\" = '$X' ] && [ \"\$(git -C '$CO' rev-parse refs/remotes/r1-hold/prep)\" = '$T' ]" _ "$OUT"
setom "$T"; git -C "$CO" update-ref -d refs/remotes/r1-hold/prep "$T"; t "  ... refs (after the harness has removed its own fixture state)" refsok
t "  ... the 119 state after every interruption" st 119
echo "-- 6e. r1-ready.sh input 8 (the read-only pre-freeze ref check) on fixture refs, each verdict compared with the runner's inventory inside the bracket"
RS=$WS/refscan-lib.sh; { sed -n '/^# --- C8 excluded migration (24 Dec 2026, fix A-prime)/,/^# --- end of the C8 excluded migration$/p' "$S/r1-ready.sh"; sed -n '/^r1_refscan() {/,/^}$/p' "$S/r1-ready.sh"; } > "$RS"; echo "CREATED $RS (r1-ready.sh's shipped functions, extracted)"
xb() { sed -n '/^# --- C8 excluded migration (24 Dec 2026, fix A-prime)/,/^# --- end of the C8 excluded migration$/p' "$1" | sha256sum | cut -c1-64; }
t "the C8 excluded-migration block is byte-identical in r1-m119-migrate.sh and r1-ready.sh ($(xb "$S/r1-ready.sh" | cut -c1-12)), and r1_refscan was extracted" bash -c "[ '$(xb "$S/r1-m119-migrate.sh")' = '$(xb "$S/r1-ready.sh")' ] && grep -q '^r1_refscan() {' '$RS'"
# C8 r6 (A10): the check compares the clone with origin as it is now; here origin is a private bare repository holding exactly the clone's refs/remotes/origin/*
ROG=$WS/refs-origin.git; git init -q --bare "$ROG" && echo "$(git -C "$CO" rev-parse --path-format=absolute --git-path objects)" > "$ROG/objects/info/alternates"; echo "CREATED $ROG (fixture origin of section 6e)"
rog() { git -C "$ROG" for-each-ref --format='delete %(refname)' refs/heads/ | git -C "$ROG" update-ref --stdin; git -C "$CO" for-each-ref --format='create refs/heads/%(refname:lstrip=3) %(objectname)' refs/remotes/origin/ | grep -v '^create refs/heads/HEAD ' | git -C "$ROG" update-ref --stdin; }
rscan() { [ "${1:-}" = keep ] || rog; GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0="url.$ROG.insteadOf" GIT_CONFIG_VALUE_0="$(git -C "$CO" config --get remote.origin.url || echo origin)" bash -c '. "$1"; r1_refscan "$2" "$3" "$4"' _ "$RS" "$CO" "$CAND" "$T"; }
run rscan; t "input 8 (b) on the sitting-shape clone: PASS" bash -c "[ $RC = 0 ] && grep -q 'one blob per migration name' <<< \"\$1\"" _ "$OUT"
cmpinv() { # LABEL REF EXPECTED-CODE|PASS: a refs/remotes/origin/fx ref at REF; input 8 (b) and the in-bracket inventory must agree
  git -C "$CO" update-ref refs/remotes/origin/fx "$2"
  run rscan; local a=$RC ao=$OUT; run inb m119_inventory "$CO"; local b=$RC bo=$OUT
  if [ "$3" = PASS ]; then t "input 8 and the in-bracket inventory agree, $1: both PASS ($a/$b)" test "$a $b" = "0 0"
  else t "input 8 and the in-bracket inventory agree, $1: both STOP with $3 ($a/$b)" bash -c "[ $a = 1 ] && [ $b = 1 ] && grep -q -- '$3' <<< \"\$1\" && grep -q -- '$3' <<< \"\$2\"" _ "$ao" "$bo"; fi
  git -C "$CO" update-ref -d refs/remotes/origin/fx; }
cmpinv "origin/fx at b2677109 (historic 120)" "$H267" duplicate-name
cmpinv "origin/fx at 15435116 (historic 120)" "$H154" duplicate-name
cmpinv "origin/fx at CAND5 (merged into CAND-M)" "$CAND5" PASS
cmpinv "origin/fx at <T>~1 (pinned 120)" "$(git -C "$CO" rev-parse "$T~1")" PASS
X=$(fixc "$T" src/db/migrations/120_c8_other.sql '-- FIXTURE: a second 120' 'FIXTURE dup number') || exit 2
cmpinv "origin/fx with a second 120 under another name" "$X" duplicate-number
X=$(fixc "$T" src/db/migrations/notes.txt 'FIXTURE' 'FIXTURE bad name') || exit 2
cmpinv "origin/fx with a non-migration file in src/db/migrations" "$X" invalid-name
rog; git -C "$ROG" update-ref refs/heads/unfetched "$T"; run rscan keep; t "C8 r6 (A10): origin has a branch the clone never fetched: STOP" bash -c "[ $RC = 1 ] && grep -qF \"are not origin's as they are now\" <<< \"\$1\"" _ "$OUT"
t "  ... refs restored after every comparison" refsok
echo "-- 7. application rollback with ledger 119 RETAINED: CAND-M's own deploy/release.mjs on a sandbox root, the ledger head read from the real database"
RB=$WS/rb; ROOT=$RB/root; mkdir -p "$RB/candtree" "$ROOT/releases" \
  && git -C "$CO" archive "$CAND" deploy/release.mjs tools/build/env-in-standalone.mjs | tar -x -C "$RB/candtree" \
  && git -C "$CO" show "$T:docs/v2/evidence/release-17822b29-20261124/rehearsal/make-release.mjs" > "$RB/make-release.mjs" \
  && git -C "$CO" show "$T:docs/v2/evidence/release-17822b29-20261124/rehearsal/stub-server.cjs" > "$RB/stub-server.cjs" || { echo "STOP rollback sandbox"; exit 2; }
echo "CREATED $RB (CAND-M's release.mjs, the 17822b29 rehearsal's make-release.mjs and stub server, and the sandbox release root)"
CREL=$RB/candtree/deploy/release.mjs
SERVE_ID=$(sed -n 's/^OLD=\([0-9a-f]\{12\}-[A-Za-z0-9_-]*\); LEDGER=.*/\1/p' "$S/r1-rollback.sh"); RLED=$(sed -n 's/^OLD=[^;]*; LEDGER=\(.*\)$/\1/p' "$S/r1-rollback.sh")
LOKT=$(sed -n 's/^    LEDGER_OK="\(.*\)"$/\1/p' "$S/r1-rollback.sh"); NEW=3439bb3f3c5e-R1C8x
mkr() { local d=$ROOT/releases/$1; mkdir -p "$d/deploy" "$d/.next/standalone/.next" && git -C "$CO" show "$2:deploy/server-cluster.mjs" > "$d/deploy/server-cluster.mjs" \
  && cp "$RB/stub-server.cjs" "$d/.next/standalone/server.js" && printf '%s' "$3" > "$d/.next/standalone/.next/BUILD_ID" && node "$RB/make-release.mjs" "$RB/candtree" "$d" "$1" "$2" "$3"; }
mkr "$SERVE_ID" "$SERVE" c8serveBUILD && mkr "$NEW" "$CAND" c8candBUILD && ln -s "releases/$NEW" "$ROOT/current" && ln -s "releases/$SERVE_ID" "$ROOT/previous" || { echo "STOP sandbox releases"; exit 2; }
links_are() { [ "$(readlink "$ROOT/current")" = "releases/$1" ] && [ "$(readlink "$ROOT/previous")" = "releases/$2" ]; }
st 119 > /dev/null; LH=$(sed -n 's/^  state ledger|[0-9]*|//p' "$WS/state.txt")
t "the real database's ledger head after row 5a is $LH = r1-rollback.sh's LEDGER literal ($RLED); the rollback target is r1-rollback.sh's OLD ($SERVE_ID)" bash -c "[ '$LH' = 119_draftguru_gate_app_read.sql ] && [ '$RLED' = '$LH' ] && [ -n '$SERVE_ID' ]"
LM=$(CREL=$CREL node --input-type=module -e "const { checkRollbackLedger: c } = await import(process.env.CREL); const t = '118_fixtures_unconfirmed_participants.sql';
const r = [c({ targetHead: t, ledgerHead: t }), c({ targetHead: t, ledgerHead: '$LH' }), c({ targetHead: t, ledgerHead: '$LH', accept: '$LH' })]; console.log(r.map((x) => x.status + '/' + x.ok).join(' '));" 2>&1)   # c8-t1: the path is passed in the environment, so release.mjs's CLI guard (process.argv[1]) does not start its main
t "CAND-M's checkRollbackLedger: ledger 118 with the existing release (head 118) = match; ledger 119 without and with the acceptance = mismatch, accepted ($LM)" test "$LM" = "match/true mismatch/false accepted/true"
rbx() { RBO=$(node "$CREL" rollback --attended --to "$SERVE_ID" --root "$ROOT" --skip-host-gate "c8 rehearsal sandbox" "$@" 2>&1); RBC=$?; printf '%s\n' "$RBO" | grep -E 'ledger|ROLLED|refus|Refus|already' | head -n 4 | sed 's/^/    rb| /'; }
t "release.mjs verify $SERVE_ID (the retained rollback target, sandbox root)" node "$CREL" verify "$SERVE_ID" --root "$ROOT"
rbx --ledger-head "$LH"; t "rollback at ledger $LH WITHOUT --accept-schema-ahead: refused (1 migration ahead), links unchanged" bash -c "[ $RBC != 0 ] && grep -qF 'the database is 1 migration(s) ahead of the target' <<< \"\$1\"" _ "$RBO"
t "  ... links current=$NEW previous=$SERVE_ID" links_are "$NEW" "$SERVE_ID"
rbx --ledger-head "$LH" --accept-schema-ahead 118_fixtures_unconfirmed_participants.sql; t "rollback accepting 118 (not the ledger head): refused, links unchanged" bash -c "[ $RBC != 0 ] && grep -qF 'repeat with --accept-schema-ahead $LH' <<< \"\$1\"" _ "$RBO"
t "  ... links" links_are "$NEW" "$SERVE_ID"
rbx --ledger-head "$M120" --accept-schema-ahead "$LH"; t "rollback with ledger 120 (as if 120 had been applied) and the packet's 119 acceptance: refused (2 ahead, the acceptance names another head)" bash -c "[ $RBC != 0 ] && grep -qF 'the database is 2 migration(s) ahead of the target' <<< \"\$1\"" _ "$RBO"
t "  ... links" links_are "$NEW" "$SERVE_ID"
rbx --ledger-head 118_c8_diverged.sql --accept-schema-ahead 118_c8_diverged.sql; t "rollback with a diverged 118 name: refused (name-mismatch: no acknowledgement accepts it)" bash -c "[ $RBC != 0 ] && grep -qF 'share number 118 but not the name' <<< \"\$1\"" _ "$RBO"
t "  ... links" links_are "$NEW" "$SERVE_ID"
LOK=${LOKT//\$LEDGER/$LH}
rbx --ledger-head "$LH" --accept-schema-ahead "$LH"
t "POSITIVE, as r1-rollback.sh links: --ledger-head $LH --accept-schema-ahead $LH: exit 0, exactly one ledger line and it is r1-rollback.sh's LEDGER_OK text (ROLLBACK LEDGER PASS)" \
  bash -c "[ $RBC = 0 ] && [ \"\$(grep -cFx -- \"\$2\" <<< \"\$1\")\" = 1 ] && [ \"\$(grep -c '^release: ledger: ' <<< \"\$1\")\" = 1 ]" _ "$RBO" "$LOK"
t "  ... links current=$SERVE_ID previous=$NEW" links_are "$SERVE_ID" "$NEW"
t "  ... the database is untouched by the rollback: EXACTLY the 119 state (ledger 119 retained, schema ahead of the serving release)" st 119
run mig --status; t "  ... the runner's own --status from the CAND-M checkout: 0 pending" bash -c "[ $RC = 0 ] && grep -qx '0 pending.' <<< \"\$1\"" _ "$OUT"
rbx --ledger-head "$LH" --accept-schema-ahead "$LH"; t "re-run of the rollback: refused ('already current'), links unchanged" bash -c "[ $RBC != 0 ] && grep -qF 'is already current' <<< \"\$1\"" _ "$RBO"
t "  ... links" links_are "$SERVE_ID" "$NEW"
NB=$(ls "$BK" | wc -l); run m119_row_backup "$CO" "$ENVF" "$BK"
t "row 5a after the application rollback (a later re-sit): inside the bracket, ALREADY APPLIED, no new backup, refs restored" bash -c "[ $RC = 0 ] && grep -q '^M119 RESULT ALREADY APPLIED' <<< \"\$1\" && [ \$(ls '$BK' | wc -l) = $NB ]" _ "$OUT"
t "  ... refs" refsok
run m119_row_apply "$CO" "$ENVF" "$BD" true; t "row 5a apply after the rollback: STOP 'not exactly the 118 state' (no second apply), refs restored" bash -c "[ $RC = 1 ] && grep -qF 'is not exactly the 118 state' <<< \"\$1\"" _ "$OUT"
t "  ... refs" refsok
t "  ... EXACTLY the 119 state at the end" st 119
ipg stop > /dev/null 2>&1; echo "CLUSTER stopped (data kept under $WS/pg)"
echo "C8: also inside $WS: rb (rollback sandbox), refscan-lib.sh, sig-TERM.out sig-HUP.out sig-KILL.out"
echo "LEFT IN PLACE (the orchestrator deletes these; nothing outside $WS was created or changed; the production dump original $DUMP0 was only read): $WS and, inside it: co pgt bk pg dump shim rename.sh candm-package-lock.json m119.bundle scripts state.txt psql-calls ipg-setup.txt fx-*.sh"
echo "M119REH RESULT $([ $NF = 0 ] && echo PASS || echo FAIL) ($NP passed, $NF failed); workspace left in place: $WS"
[ $NF = 0 ]
