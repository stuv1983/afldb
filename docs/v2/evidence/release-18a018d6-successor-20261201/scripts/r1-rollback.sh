#!/usr/bin/env bash
# C8 r12 FORM (1 Jan 2027; answers to review part 5; engineering only: nothing is approved by it; UNDATED; PREPARED, NOT RUN): predecessor this file at SREV4 3c8d2fd1. Changes: the prohibition no longer depends on the removal of the private tool directory, and that removal never changes the result; a failed recording in the private file is reported with the recorder's own exit code, and before the move it stops the emergency form (R11-03).
# C8 r11 FORM (1 Jan 2027; answers to review part 4; engineering only: nothing is approved by it; UNDATED; PREPARED, NOT RUN): predecessor this file at SREV4 e22ab23a. Changes: the emergency form's last line with the prohibition is armed before anything else, so early refusals and errors end with it too; release.mjs's output reaches the private file while it runs (R9-01).
# C8 r10 FORM (31 Dec 2026; answers to review part 3; engineering only: nothing is approved by it; UNDATED; PREPARED, NOT RUN): predecessor this file at SREV4 e8ca2ffb. Changes: the emergency form is settled before anything is read, refuses whenever PostgreSQL answers, keeps release.mjs's own output (it tells the operator to restart) in a private file, and ends every outcome with the prohibition (R9-01, R9-02).
# C8 r9 FORM (31 Dec 2026; answers to review part 2; engineering only: nothing is approved by it; UNDATED; PREPARED, NOT RUN): predecessor this file at SREV4 7245b1bc. Changes: links needs the writer guard and the serving lock (R8-02, R8-03); an explicit emergency form; verify reads the guard too.
# C8 r7 FORM (30 Dec 2026; answers to review part 1, finding A11; engineering only: nothing is approved by it; UNDATED; PREPARED, NOT RUN): predecessor this file at SREV4 19d62434.
# Changes: the D-R5 line names the writer guard; nothing else.
# C8 r6 FORM (30 Dec 2026; answers to review part 1; engineering only: nothing is approved by it; UNDATED; PREPARED, NOT RUN): predecessor this file at SREV4 06fcb8f0. Changes: the links are read after every attempt, whatever the tool's exit code, and the restart obligation is printed first (exit 4 = switched but incomplete); a rerun states what is owed; the ledger verdict is named as one about the supplied head (A01, A12).
# C8 r5 FORM (30 Dec 2026; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 f60ee471. One changed line, the same in r1-p5-accept.sh and r1-rollback.sh: the private tool directory is used by its physical path (a symbolic link in it would make CAND's release.mjs do nothing and exit 0).
# D4 SUCCESSOR FORM (1 Dec 2026; owner decision D4: CAND 18a018d6 replaces the stale candidate 17822b29; PREPARED, NOT RUN, NOT APPROVED): predecessor docs/v2/evidence/release-17822b29-20261124/scripts/r1-rollback.sh at 18a018d6, sha256 d9e2e32a25d3adc3aa58a040c764ad2e7d19da64f0ff65d502e5494da70ba1b7.
# Roles: PREP/main = origin/main = afldb-gate-reviewed^{} ON THE DAY, read and verified by RUNBOOK section 0a and never a packet literal (it was 1175f212, then d28d7160, on 2 Dec); never a release target); CAND = 3439bb3f3c5ebb369deb05b47315a0f8be7c8310 (release id prefix 3439bb3f3c5e-: the release rolled back FROM); the stale candidate 17822b29e6de... is now refused as `current`; SERVE = 7d92042fd110-XWruOm_9nLCSMY8nGPqYU (the rollback target; the OLD variable below names this release, not the stale candidate).
# Executable changes: `current` must match releases/18a018d6c086-*; STOP, usage and PASS messages name 18a018d6 and its BUILD_ID; nothing else.
# D4 AMENDED FORM (2 Dec 2026; the owner amended D4: CAND a21eeb05, PR #8 = 18a018d6 plus the test typings fix, replaces 18a018d6; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 f83c19cc. Amended changes: the shared D4 amended checks block and the bound-tools block: links and verify run release.mjs, post-install-check.sh and revalidate-season.ts from a fresh copy of a21eeb05 verified at the point of use, so a drifted checkout cannot change what runs; links STOPs if the retained target is missing; verify STOPs unless current is the rollback target and <a21eeb05 BUILD_ID> is the BUILD_ID of `previous` (reviewer F-008), and adds the service-state check.
# DATED PACKET (2026-12-02; comment only; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 1ccc333f. Only the role comment changed (PREP is read and verified on the day by RUNBOOK section 0a, never a literal). No code change.
# CAND5 RE-PIN FORM (8 Dec 2026; owner decision D-R1: CAND 24a21815 replaces a21eeb05; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 3ba4f3ea. Changes: the CAND literal, R1_TOOLS_REV and the FROM prefix; LEDGER 119 with --accept-schema-ahead 119_draftguru_gate_app_read.sql (the rollback leaves 119 applied; the 7d92042f release records head 118); the checks-block comment.
# CAND-M RE-PIN FORM (22 Dec 2026; owner decision D-R1b: CAND 3439bb3f replaces 24a21815; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 0da4fe66. Changes: the CAND literal, R1_TOOLS_REV and the FROM prefix; the bound-tools pins as in r1-p5-accept.sh; links prints the link state and the restart instruction whenever release.mjs rollback exits 0, then checks the rollback ledger line (exit 3 on a mismatch) and prints the D-R5 rule; the false no-dependency-change statements are corrected.
# Release 3439bb3f, application rollback to Sunday's accepted release (never touches data, the checkout or .env). PRODUCTION, as arm.
# C8 r9: links moves nothing unless the writer guard is shown to be in force (read as afldb_backup), and never beside a promotion or a clear. links emergency <DECISION> is
# only for a database server that does not answer; it says NOT GUARDED, and never prints a restart instruction, its own or release.mjs's. verify reads the guard again: exit 5 = the release is right, the writers are not stopped.
# Two modes, the owner's restart between them:
#   links   release.mjs rollback --attended --to 7d92042fd110-XWruOm_9nLCSMY8nGPqYU --ledger-head 119_draftguru_gate_app_read.sql --accept-schema-ahead 119_draftguru_gate_app_read.sql
#           (renames current back to the retained 7d92042f release, previous becomes the 3439bb3f release; rebuilds nothing). Then
#           OWNER: the RESTART block of the runbook (systemd then starts `node deploy/server-cluster.mjs` inside the 7d92042f release
#           directory, i.e. the 7d92042f supervisor bytes d82f24c4..., whatever the checkout holds).
#           When release.mjs exits 0 the link state and the owner's RESTART instruction are ALWAYS printed first; only then is the rollback's own
#           printed ledger line checked: `release: ledger: the database is 1 migration(s) ahead of the target (119... applied, target built at
#           118...); accepted with --accept-schema-ahead 119...` prints ROLLBACK LEDGER PASS; anything else (not-checked, target-unknown, any other
#           text) prints ROLLBACK LEDGER CHECK FAIL and exits 3 (the links ARE switched; the restart instruction above stands). The D-R5 rule line follows.
#   verify  1. status --expect 7d92042fd110-XWruOm_9nLCSMY8nGPqYU --confirm-restart-invocation <INV>
#           2. post-install-check.sh against the 3439bb3f BUILD_ID (the rolled-back-from build must answer 404 at the origin)
#           3. identity: primary in releases/7d92042fd110-XWruOm_9nLCSMY8nGPqYU, supervisor d82f24c4..., workers 1 and 2, names 1/1
#           4. season refresh 2/2 with ordinals 1 and 2 (the 3439bb3f CLI sends the unchanged season-only body the 7d92042f route
#              accepts); record only.
#           Then r1-rawhead.sh check none (the 2026 pages, the genuine 404 controls and the sitemap codes must PASS; the ISSUE-367
#           live controls are left out, because the 7d92042f build serves unaccepted years exactly as it did before) and S9 with
#           XWruOm_9nLCSMY8nGPqYU.
# The checkout stays at 3439bb3f (the service runs the release tree, not the checkout). CAND-M is NOT a no-change release: package.json and
# package-lock.json differ from 7d92042f's (the lock only in its root "engines" entry, the package set identical, S1) and the drop-in differs in
# comments only (P2); the tools run here are CAND-M's, pinned and verified at the point of use below. The ONE schema change, migration 119 (RUNBOOK row 5a; additive: two
# app_readable_tables rows and SELECT for afldb_app on player_link_resolutions and data_overrides), has no down path and the rollback
# LEAVES IT APPLIED: 7d92042f records migration head 118, so release.mjs rollback (ISSUE-351, docs/deployment.md section 11, the
# ISSUE-257 guard) refuses the database-ahead state unless --accept-schema-ahead 119_draftguru_gate_app_read.sql is given, which this
# script gives (CAND5 re-pin, 8 Dec 2026). Reason: at 118 afldb_app has no SELECT on either table (the
# m119 rehearsal on the 7 Dec production dump), so 7d92042f, which serves at 118, cannot depend on reading them as afldb_app; two
# more readable tables do not change what it reads. P4 promotes only at ledger 119, so a rollback starts at 119. R6 (NO-GO; a separate owner decision) would then run with outcome `accepted`, CURRENT_ID 7d92042fd110-XWruOm_9nLCSMY8nGPqYU.
# Run: tr -d '\r' < "$SUCC4/r1-rollback.sh" | C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes afldb bash -s -- links
#      tr -d '\r' < "$SUCC4/r1-rollback.sh" | C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes afldb bash -s -- verify <InvocationID> <3439bb3f BUILD_ID>
# Test seam: R1_LIB_ONLY=1 when sourced (serving_identity and revalidate_ordinals, verbatim from r1-p5-accept.sh).

serving_identity() { # unit release-dir supervisor-sha256 [proc-root]
  local unit=$1 rel=$2 sup=$3 proc=${4:-/proc} main cwd argv h w c o k u s n=0 seen=' ' f=0
  main=$(${SC:-systemctl} show "$unit" -p MainPID --value)
  [[ $main =~ ^[1-9][0-9]*$ ]] || { echo "  identity FAIL: $unit has no MainPID"; return 1; }
  cwd=$(readlink "$proc/$main/cwd") || { echo "  identity FAIL: cannot read the primary's cwd"; return 1; }
  argv=$(tr '\0' ' ' < "$proc/$main/cmdline" 2>/dev/null) || argv=unreadable
  echo "  primary pid $main cwd $cwd"; echo "  primary argv $argv"
  [ "$cwd" = "$rel" ] || { echo "  identity FAIL: the primary runs in $cwd, not $rel"; f=1; }
  [[ $argv == *" deploy/server-cluster.mjs "* ]] || { echo "  identity FAIL: argv is not '<node> deploy/server-cluster.mjs'"; f=1; }
  h=$(sha256sum < "$cwd/deploy/server-cluster.mjs" 2>/dev/null | cut -c1-64) || h=missing
  echo "  supervisor in the primary's cwd: sha256 $h"
  [ "$h" = "$sup" ] || { echo "  identity FAIL: supervisor sha256 is not the pinned $sup"; f=1; }
  envc() { tr '\0' '\n' < "$proc/$1/environ" 2>/dev/null | grep -c "$2" || true; }
  envv() { tr '\0' '\n' < "$proc/$1/environ" 2>/dev/null | sed -n "s/^$2=//p" || true; }
  u=$(envc "$main" '^AFLDB_REVALIDATE_URL=[^[:space:]]'); s=$(envc "$main" '^AFLDB_REVALIDATE_SECRET=[^[:space:]]')
  echo "  primary revalidation names (non-empty, counts only): URL $u SECRET $s"; [ "$u/$s" = 1/1 ] || { echo "  identity FAIL: primary names $u/$s"; f=1; }
  for w in $(pgrep -P "$main" || true); do
    n=$((n+1)); c=$(readlink "$proc/$w/cwd" 2>/dev/null || echo '?')
    o=$(envv "$w" AFLDB_WORKER_ID); k=$(envv "$w" AFLDB_WORKER_COUNT)
    u=$(envc "$w" '^AFLDB_REVALIDATE_URL=[^[:space:]]'); s=$(envc "$w" '^AFLDB_REVALIDATE_SECRET=[^[:space:]]')
    echo "  worker pid $w ordinal ${o:-none} count ${k:-none} cwd $c names $u/$s"
    { [ "$c" = "$rel" ] || [ "$c" = "$rel/.next/standalone" ]; } || { echo "  identity FAIL: worker $w runs in $c"; f=1; }
    [[ $o =~ ^[12]$ && $seen != *" $o "* && $k = 2 && $u/$s = 1/1 ]] || { echo "  identity FAIL: worker $w ordinal/count/names"; f=1; }
    seen="$seen$o "
  done
  [[ $n = 2 && ( $seen = ' 1 2 ' || $seen = ' 2 1 ' ) ]] || { echo "  identity FAIL: workers $n, ordinals '$seen' (need exactly 1 and 2)"; f=1; }
  return $f
}

revalidate_ordinals() { # cli-output exit-code season
  local out=$1 rc=$2 season=$3 reached total ords; local -a L O
  [ "$rc" = 0 ] || { echo "  revalidate FAIL: the CLI exited $rc"; return 1; }
  ! grep -q 'INCOMPLETE' <<< "$out" || { echo "  revalidate FAIL: an INCOMPLETE line was printed"; return 1; }
  mapfile -t L < <(sed -n "s/^.*REVALIDATED season $season: \([0-9]*\)\/\([0-9]*\) worker(s) reached (\([^)]*\)) in [0-9]* request(s)\.\$/\1 \2 \3/p" <<< "$out")
  [ "${#L[@]}" = 1 ] || { echo "  revalidate FAIL: ${#L[@]} REVALIDATED lines for season $season (need exactly 1)"; return 1; }
  read -r reached total ords <<< "${L[0]}"
  [ "$reached/$total" = 2/2 ] || { echo "  revalidate FAIL: reached $reached of $total"; return 1; }
  IFS=, read -r -a O <<< "$ords"
  [[ ${#O[@]} = 2 && ( $ords = 1,2 || $ords = 2,1 ) ]] || { echo "  revalidate FAIL: ordinals '$ords' are not workers 1 and 2"; return 1; }
  echo "  revalidate: 2/2, ordinals $ords"
}

# --- D4 amended checks (2 Dec 2026): byte-identical in r1-p1-precheck.sh, r1-p2-ff.sh, r1-p3-build.sh, r1-p3b-build-check.sh,
# r1-p4-gate-promote.sh, r1-p5-accept.sh, r1-rawhead.sh, r1-rollback.sh and r1-m119-migrate.sh. Each check prints PASS only on its own success path and
# returns 1 after a STOP line otherwise; a caller uses `check ... || exit 1` (or `|| return 1`), never a bare test whose failure
# set -e can miss (inside an && list, or as a command substitution inside [ ], a failing command does not stop the script).
r1_clean() { # CHECKOUT: 0 only when `git status` itself exits 0 AND its porcelain output (untracked files included) is empty
  local out rc
  out=$(git -C "$1" status --porcelain --untracked-files=all 2> /dev/null) && rc=0 || rc=$?
  [ "$rc" = 0 ] || { echo "STOP git status failed in $1 (exit $rc), so the checkout's state is unknown; nothing was changed"; return 1; }
  [ -z "$out" ] || { echo "STOP checkout $1 is not clean (git status --porcelain --untracked-files=all); nothing was changed:"; printf '%s\n' "$out" | head -n 20 | sed 's/^/  /'; return 1; }
  return 0
}
r1_at_cand() { # CHECKOUT CAND: 0 only when HEAD is exactly CAND and r1_clean passes
  local h
  h=$(git -C "$1" rev-parse --verify --quiet HEAD) || { echo "STOP cannot read HEAD in $1; nothing was changed"; return 1; }
  [ "$h" = "$2" ] || { echo "STOP checkout HEAD $h is not CAND $2; nothing was changed"; return 1; }
  r1_clean "$1" || return 1
  echo "PASS checkout HEAD = CAND $2, git status exit 0, porcelain empty"
}
r1_start_checkout() { # CHECKOUT SERVE OLD CAND: the start state of P1 and P2: HEAD in {SERVE, OLD, CAND}, branch main, r1_clean
  local h b
  h=$(git -C "$1" rev-parse --verify --quiet HEAD) || { echo "STOP cannot read HEAD in $1; nothing was changed"; return 1; }
  [ "$h" = "$2" ] || [ "$h" = "$3" ] || [ "$h" = "$4" ] || { echo "STOP checkout HEAD $h is none of SERVE ${2:0:8}, OLD ${3:0:8}, CAND ${4:0:8}; nothing was changed"; return 1; }
  b=$(git -C "$1" rev-parse --abbrev-ref HEAD) || { echo "STOP cannot read the branch in $1; nothing was changed"; return 1; }
  [ "$b" = main ] || { echo "STOP checkout $1 is on '$b', not main; nothing was changed"; return 1; }
  r1_clean "$1" || return 1
  echo "PASS start checkout $h on main, git status exit 0, porcelain empty"
}
r1_service_state() { # UNIT: 0 only when ActiveState=active and NRestarts=0; otherwise a STOP line, never a PASS line
  local as nr
  as=$(${SC:-systemctl} show "$1" -p ActiveState --value 2> /dev/null) || as=unreadable
  nr=$(${SC:-systemctl} show "$1" -p NRestarts --value 2> /dev/null) || nr=unreadable
  if [ "$as" = active ] && [ "$nr" = 0 ]; then echo "PASS $1 ActiveState active, NRestarts 0"; return 0; fi
  echo "STOP $1 ActiveState=${as:-empty} NRestarts=${nr:-empty}: need active and 0 (a stopped or failed service, or an automatic restart nobody recorded): owner"
  return 1
}
r1_sitting_date() { # LITERAL: 0 only when the packet's SITTING_DATE literal is today's Australia/Melbourne date (real zone data)
  local lit=$1 today z re='^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
  [ "$lit" != PENDING ] || { echo "STOP sitting date PENDING: no sitting date or window is approved (owner input); nothing was read or changed"; return 1; }
  [[ $lit =~ $re ]] || { echo "STOP sitting date '$lit' is not YYYY-MM-DD; nothing was read or changed"; return 1; }
  today=$(TZ=Australia/Melbourne date +%F) && z=$(TZ=Australia/Melbourne date +%Z) || { echo "STOP cannot read the date; nothing was read or changed"; return 1; }
  [ "$z" = AEDT ] || [ "$z" = AEST ] || { echo "STOP this host has no Australia/Melbourne zone data (zone reads '$z'); nothing was read or changed"; return 1; }
  [ "$today" = "$lit" ] || { echo "STOP today is $today (Australia/Melbourne), not the approved sitting date $lit; nothing was read or changed"; return 1; }
  echo "PASS sitting date $lit = today (Australia/Melbourne, $z)"
}
# --- end of the D4 amended checks
# --- D4 amended bound tools (2 Dec 2026): byte-identical in r1-p5-accept.sh and r1-rollback.sh. The tools P5 and rollback EXECUTE
# are CAND's bytes, verified at the point of use: `git archive` of CAND from the checkout's OBJECT DATABASE (never its working tree)
# into a fresh private directory, every extracted file compared with the sha256 pinned below, then only those copies are run. A
# checkout whose working tree, index or HEAD has drifted neither substitutes a tool nor stops recovery; only a missing CAND object or
# a byte that differs from the pin stops it, before anything runs. .env and node_modules are linked from the checkout (configuration
# and the installed packages, not tools). package.json and package-lock.json DIFFER SERVE..CAND-M (package.json scripts and engines; the lock
# only in its root "engines" entry; the package set is identical, S1), so the node_modules installed from lock 984b4422 hold the package set
# CAND-M's lock b00efd0c names; the bound package.json below is CAND-M's.
R1_TOOLS_REV=3439bb3f3c5ebb369deb05b47315a0f8be7c8310
R1_TOOLS_PINS='06d79995eb289f40bd62bd9e88ecf37fdc48afbdf1279d473c34e0e201e06228  deploy/release.mjs
99ed47c6d673e6dd1f9c789097be202e704162edcc98623e7182bac9d58635c2  tools/build/env-in-standalone.mjs
4cdb7d9a812b012ed0b4b0f806eac61114ac949903cc107dcf99d6f87b629972  deploy/post-install-check.sh
20ee3b452da9cb025a938a75c3200f44101fb094c1ad4662e70673df3d96b14e  tools/maintenance/revalidate-season.ts
bd88c915c2643fc1bc8ec005c5c6825d43af0742b33ca83f0461e9348414dbc9  src/lib/acquisition/season-revalidation.ts
5aba1478ee44dd0c6e48585777ebf0066cf2a97c529b0e4445c7c7d3e9958d6d  tsconfig.json
a80915f43dab33996fc0c9ad56a085265508ca25234a9b800d3fad7179d365d4  package.json'
R1_TB=
r1_bind_tools() { # CHECKOUT: sets R1_TB to a fresh private directory holding CAND's verified tools; a STOP line and 1 otherwise
  local chk=$1 tb paths n
  R1_TB=
  git -C "$chk" cat-file -e "$R1_TOOLS_REV^{commit}" 2> /dev/null || { echo "STOP CAND $R1_TOOLS_REV is not in $chk's object database: the tools cannot be bound; nothing was run"; return 1; }
  tb=$(mktemp -d "${TMPDIR:-/tmp}/r1-tools.XXXXXX") || { echo "STOP cannot make a private tool directory; nothing was run"; return 1; }
  tb=$(cd -- "$tb" && pwd -P) && [ -n "$tb" ] || { echo "STOP cannot resolve the private tool directory; nothing was run"; return 1; }   # C8 r5: release.mjs does nothing, with exit 0, under a path that holds a symbolic link
  paths=$(awk '{print $2}' <<< "$R1_TOOLS_PINS")
  # shellcheck disable=SC2086
  if ! git -C "$chk" archive --format=tar "$R1_TOOLS_REV" -- $paths | tar -x -C "$tb"; then
    rm -rf -- "$tb"; echo "STOP git archive of the tools at CAND failed; nothing was run"; return 1; fi
  if ! (cd "$tb" && sha256sum -c --strict --quiet <<< "$R1_TOOLS_PINS"); then
    rm -rf -- "$tb"; echo "STOP an extracted tool differs from its pin; nothing was run"; return 1; fi
  n=$(find "$tb" -type f | wc -l)
  [ "$n" = "$(grep -c . <<< "$R1_TOOLS_PINS")" ] || { rm -rf -- "$tb"; echo "STOP the tool directory holds $n files, not exactly the pinned set; nothing was run"; return 1; }
  ln -s "$chk/.env" "$tb/.env" && ln -s "$chk/node_modules" "$tb/node_modules" || { rm -rf -- "$tb"; echo "STOP cannot link .env and node_modules; nothing was run"; return 1; }
  R1_TB=$tb
  echo "TOOLS BOUND $tb: $n files of CAND ${R1_TOOLS_REV:0:8} from the object database, each equal to its pin (deploy/release.mjs ${R1_TOOLS_PINS:0:16}...); the checkout's working tree is not executed"
}
# --- end of the D4 amended bound tools
# --- CAND5 migration 119 state (8 Dec 2026): byte-identical in r1-m119-migrate.sh, r1-p4-gate-promote.sh and (C8 r9) r1-rollback.sh
# The database state that RUNBOOK row 5a moves, read in ONE read-only transaction as afldb_backup. M_DB, M_HOST and M_PORT are the
# expected identity (production: afldb_prod on localhost:5432; a rehearsal sets its isolated fixture after sourcing with R1_LIB_ONLY=1).
# Each check prints PASS only on its own success path and returns 1 after a STOP line; a caller uses `check ... || exit 1`. No DSN or
# password is printed or put on a command line: a DSN is read from its ONE .env line (never sourced) into PG* variables of a subshell.
# CAND-M (22 Dec 2026): each state also requires the ledger NAMES digest (the exact expression of tools/v2/gap029-ops/prod-stage.sh: names joined by a newline, a trailing newline included).
M119=119_draftguru_gate_app_read.sql; M118=118_fixtures_unconfirmed_participants.sql
M119_SHA=506dc73e61362ec575c3deff3c77d8c23438295a89bdec8d52fa9cb5820c939a   # sha256 of src/db/migrations/119 at CAND (LF only, so also the canonical-LF checksum the runner stores)
M118_NAMES=e3ffb49ed6c57416d7d8773be318c0087edd4a0777a9efccf865e700363d8a0b; M119_NAMES=e8692e64e5224fef1d191fd6a4551b303f0387cbf05627f53fd1cd72816003cf   # sha256 of the ledger names, each followed by a newline, in COLLATE "C" order (prod-stage.sh's expression; the 118 and 119 name sets of CAND-M, S1)
M_DB=afldb_prod; M_HOST=localhost; M_PORT=5432; M_STATE=; M_DIGEST=; M_DSN=; M_SAFE=
m119_dsn() { # ENVFILE KEY ROLE: call in a subshell; exports PG* from the one KEY= line after checking its identity; sets M_DSN and M_SAFE
  local envf=$1 key=$2 role=$3 n line re='^(postgres|postgresql)://([^:@/]+):([^@]*)@([^/:?]+)(:([0-9]+))?/([^?/]+)$'
  [ -r "$envf" ] || { echo "STOP $envf is not readable; nothing was read or changed"; return 1; }
  n=$(grep -c "^$key=" "$envf") || n=0
  [ "$n" = 1 ] || { echo "STOP $key must appear exactly once in $envf (found $n; value not printed); nothing was read or changed"; return 1; }
  line=$(sed -n "s/^$key=//p" "$envf" | sed 's/^"\(.*\)"$/\1/')
  [[ $line =~ $re ]] || { line=; echo "STOP $key has an unexpected form (value not printed); nothing was read or changed"; return 1; }
  [ -n "${BASH_REMATCH[3]}" ] || { line=; echo "STOP $key has no password (value not printed); nothing was read or changed"; return 1; }
  PGUSER=${BASH_REMATCH[2]}; PGHOST=${BASH_REMATCH[4]}; PGPORT=${BASH_REMATCH[6]:-5432}; PGDATABASE=${BASH_REMATCH[7]}
  M_SAFE="$PGUSER@$PGHOST:${BASH_REMATCH[6]}/$PGDATABASE"
  printf -v PGPASSWORD '%b' "${BASH_REMATCH[3]//\%/\\x}"; M_DSN=$line; line=
  [ "$PGUSER" = "$role" ] && [ "$PGDATABASE" = "$M_DB" ] && [ "$PGHOST" = "$M_HOST" ] && [ "$PGPORT" = "$M_PORT" ] \
    || { M_DSN=; PGPASSWORD=; echo "STOP $key names $PGUSER@$PGHOST:$PGPORT/$PGDATABASE, not $role@$M_HOST:$M_PORT/$M_DB; nothing was read or changed"; return 1; }
  export PGUSER PGHOST PGPORT PGDATABASE PGPASSWORD PGCONNECT_TIMEOUT=10
}
m119_read() { # ENVFILE: prints the state lines (names, counts, digests and booleans only)
  ( m119_dsn "$1" AFLDB_BACKUP_DATABASE_URL afldb_backup || exit 1
    PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=20000' psql -X -q -v ON_ERROR_STOP=1 -At << 'SQL'
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT 'db|'||current_database()||'|'||current_setting('transaction_read_only');
SELECT 'ledger|'||count(*)||'|'||max(name) FROM afldb_meta.schema_migrations;
SELECT 'namesdigest|'||encode(sha256(convert_to(coalesce(string_agg(name, E'\n' ORDER BY name COLLATE "C") || E'\n', ''), 'UTF8')), 'hex') FROM afldb_meta.schema_migrations;
SELECT 'ledgerdigest|'||encode(sha256(convert_to(string_agg(name||' '||checksum, E'\n' ORDER BY name COLLATE "C"), 'UTF8')), 'hex') FROM afldb_meta.schema_migrations;
SELECT 'checksum119|'||coalesce((SELECT checksum FROM afldb_meta.schema_migrations WHERE name = '119_draftguru_gate_app_read.sql'), 'none');
SELECT 'registry|'||count(*)||'|'||count(*) FILTER (WHERE name IN ('player_link_resolutions', 'data_overrides')) FROM afldb_meta.app_readable_tables;
SELECT 'appselect|'||has_table_privilege('afldb_app', 'public.player_link_resolutions', 'SELECT')||'|'||has_table_privilege('afldb_app', 'public.data_overrides', 'SELECT');
ROLLBACK;
SQL
  ); }
m119_classify() { # ENVFILE: one read; sets M_STATE to 118, 119 or other, and M_DIGEST (the ledger digest); prints the state lines
  local s
  M_STATE=; M_DIGEST=
  s=$(m119_read "$1") || { printf '%s\n' "$s" | grep '^STOP' || echo "STOP the read-only state query failed (psql); nothing was changed"; return 1; }
  printf '%s\n' "$s" | sed 's/^/  state /'
  grep -qx "db|$M_DB|on" <<< "$s" || { echo "STOP the state was not read from $M_DB in a read-only transaction; nothing was changed"; return 1; }
  M_DIGEST=$(sed -n 's/^ledgerdigest|//p' <<< "$s")
  [[ $M_DIGEST =~ ^[0-9a-f]{64}$ ]] || { echo "STOP the ledger digest is unreadable; nothing was changed"; return 1; }
  if grep -qx "ledger|118|$M118" <<< "$s" && grep -qx "namesdigest|$M118_NAMES" <<< "$s" && grep -qx 'checksum119|none' <<< "$s" && grep -qx 'registry|55|0' <<< "$s" && grep -qx 'appselect|false|false' <<< "$s"; then M_STATE=118
  elif grep -qx "ledger|119|$M119" <<< "$s" && grep -qx "namesdigest|$M119_NAMES" <<< "$s" && grep -qx "checksum119|$M119_SHA" <<< "$s" && grep -qx 'registry|57|2' <<< "$s" && grep -qx 'appselect|true|true' <<< "$s"; then M_STATE=119
  else M_STATE=other; fi
  return 0
}
m119_state() { # ENVFILE WANT(118|119): requires exactly the 118 state (before row 5a) or the 119 state (after it)
  m119_classify "$1" || return 1
  case $2/$M_STATE in
    118/118) echo "PASS the 118 state: ledger 118 (head $M118, names digest ${M118_NAMES:0:12}), no 119 row, app_readable_tables 55 without player_link_resolutions and data_overrides, afldb_app has no SELECT on either";;
    119/119) echo "PASS the 119 state: ledger 119 (head $M119, names digest ${M119_NAMES:0:12}, stored checksum ${M119_SHA:0:12}), app_readable_tables 57 with player_link_resolutions and data_overrides, afldb_app has SELECT on both";;
    118/*) echo "STOP the database is not exactly the 118 state (it reads as '$M_STATE'): nothing was changed; owner"; return 1;;
    119/*) echo "STOP the database is not the 119 state (it reads as '$M_STATE'): RUNBOOK row 5a has not passed; nothing was changed"; return 1;;
    *) echo "STOP m119_state: want 118 or 119"; return 1;;
  esac
}
m119_guard() { # ENVFILE STAGE (C8 r7, review A11): the writer guard of RUNBOOK row 5g is set for this release, by its own marker, and afldb_import has no session; read as afldb_backup
  local g
  g=$( ( m119_dsn "$1" AFLDB_BACKUP_DATABASE_URL afldb_backup || exit 1
    PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=20000' psql -X -q -v ON_ERROR_STOP=1 -At << 'SQL'
SELECT 'guard|'||r.rolcanlogin||'|'||(coalesce(shobj_description(r.oid, 'pg_authid'), '') ~ '^afldb\.writer_guard\.v1 release=3439bb3f3c5e token=[0-9a-f]{32} set=[0-9TZ:-]{20} was=login attrs=[0-9a-f]{64}( after=[A-Za-z0-9-]{4,64})?( from=[0-9a-f,]{12,} taken=[0-9TZ:-]{20} decision=[A-Za-z0-9-]{4,64})?$')||'|'||(SELECT count(*) FROM pg_stat_activity a WHERE a.usesysid = r.oid)||'|'||(SELECT count(*) FROM pg_auth_members m WHERE m.roleid = r.oid)||'|'||(SELECT count(*) FROM pg_prepared_xacts x WHERE x.owner = 'afldb_import')||'|'||(SELECT coalesce(string_agg(o.rolname, ',' ORDER BY o.rolname), '') FROM pg_roles o WHERE o.rolcanlogin AND NOT o.rolsuper AND o.oid <> r.oid AND has_table_privilege(o.oid, 'public.matches', 'INSERT, UPDATE, DELETE')) FROM pg_roles r WHERE r.rolname = 'afldb_import';
SQL
  ) 2>&1 ) || { echo "STOP ($2) the writer guard could not be read: treat it as not set; nothing was changed"; return 1; }
  [ "$g" = 'guard|false|true|0|0|0|afldb_owner' ] || { echo "STOP ($2) the writer guard is not in force (login allowed | own marker | sessions | members | prepared transactions | other writers: ${g#guard|}; needed false|true|0|0|0|afldb_owner): RUNBOOK row 5g; nothing was changed"; return 1; }
  echo "PASS ($2) the writer guard is in force: afldb_import cannot log in, carries this release's marker and has no session"
}
# --- end of the CAND5 migration 119 state
# --- C8 r9 serving lock: byte-identical in r1-p4-gate-promote.sh, r1-rollback.sh and r1-writer-guard.sh
r1_serving_lock() { # ROOT OWNER-UID make|need SECONDS: one promotion, rollback, clear or lift at a time: an exclusive lock on fd 5 until this process and its children have ended
  local l=$1/.r1-serving.lock
  if [ "$3" = make ] && [ ! -e "$l" ] && [ ! -L "$l" ]; then (set -o noclobber; umask 022; : > "$l") 2> /dev/null || true; fi
  [ ! -L "$l" ] && [ -f "$l" ] && [ "$(stat -c %u "$l")" = "$2" ] || { echo "STOP the serving lock $l is missing or is not a plain file of the release account; nothing was changed"; return 1; }
  { exec 5< "$l"; } 2> /dev/null || { echo "STOP cannot open the serving lock $l; nothing was changed"; return 1; }
  flock -w "$4" 5 || { echo "STOP a promotion, a rollback, a clear or a lift is running (it holds $l): wait for its result; nothing was changed"; return 1; }
  [ "$(stat -Lc %d:%i "/proc/$$/fd/5")" = "$(stat -c %d:%i "$l")" ] || { echo "STOP the serving lock $l was replaced after it was opened; nothing was changed"; return 1; }
}
# --- end of the C8 r9 serving lock
rb_dbdown() { # the server gives no answer at all, over TCP and over its socket (pg_isready 2). A refusal, a bad password or a broken .env line is an answer: the owner can set the guard as root
  local h rc; for h in "$M_HOST" /var/run/postgresql; do rc=0; pg_isready -q -t 5 -h "$h" -p "$M_PORT" || rc=$?; echo "  pg_isready $h:$M_PORT exit $rc"; [ $rc = 2 ] || return 1; done
}
rb_still() { # nothing of AFLDB runs, and no restart of the host or of systemd would start it: otherwise the older release could begin by itself beside open writers (afldb has Restart=always)
  local a e bad
  a=$(systemctl list-units --all --plain --no-legend 'afldb*') && e=$(systemctl list-unit-files --no-legend 'afldb*') && grep -q '^afldb\.service ' <<< "$e" || { echo "STOP systemd does not list the units of AFLDB; nothing was moved"; return 1; }
  bad=$(awk '$1 ~ /\.(service|timer|socket|path)$/ && $3 != "inactive" && $3 != "failed" { print $1 " is " $3 }' <<< "$a"; awk '$1 ~ /\.(service|timer|socket|path)$/ && $2 ~ /^enabled/ { print $1 " would start with the host" }' <<< "$e")
  [ -z "$bad" ] || { printf '%s\n' "$bad" | sed 's/^/  /'; echo "STOP the site and every unit of AFLDB must be stopped AND disabled first (RUNBOOK section 4a, step 2): nothing was moved"; return 1; }
  echo "  no unit of AFLDB runs, and none would start with the host"
}
rb_guard() { # ENVFILE LINKS-NOW [emergency DECISION]: C8 r9 (review R8-02): writers are stopped BEFORE the older release can start. 0 = in force; 5 = explicitly not guarded
  local o
  if [ "${3:-}" = emergency ]; then rb_emergency "$4"; return; fi   # C8 r10 (R9-02): never "guarded": an intact guard is only readable when the database answers, and then the ordinary form applies
  if o=$(m119_guard "$1" before-rollback); then echo "$o"; return 0; fi
  printf '%s\n' "$o"
  echo "STOP ROLLBACK NOT STARTED: the writer guard is not shown to be in force. This run moved nothing; current -> $2, and nothing may be restarted now. Owner, in the root session: set 119 until WG RESULT SET (it works while the site is down), then repeat links (RUNBOOK row Rg)"; return 1
}
rb_form() { # what follows `links`: nothing, or emergency and a decision id. Settled before anything is read, locked or moved
  [ $# != 0 ] || return 0
  [ $# = 2 ] && [ "$1" = emergency ] && [[ $2 =~ ^[A-Za-z0-9-]{4,64}$ ]] || { echo "STOP usage: links [emergency <DECISION>]; nothing was read or moved"; return 1; }
}
rb_answers() { echo "STOP the database server answers (or that cannot be told): the emergency form is only for a database that cannot be reached, whatever the guard says. Owner: the ordinary way, RUNBOOK row Rg (state, or set 119), then links without 'emergency'; nothing was moved"; }
rb_emergency() { # DECISION: 5 = the server does not answer and nothing of AFLDB can run; 1 = refused
  rb_dbdown || { rb_answers; return 1; }
  rb_still || return 1
  echo "ROLLBACK EMERGENCY NOT GUARDED decision=$1 at=$(date -u +%FT%TZ): the database server does not answer, so NOBODY has shown that writers are stopped. This is the owner's own exception, not a guarded rollback. As soon as the database answers: set 119, before any job, edit or stage"
  return 5
}
rb_end() { # the last line of every outcome of the emergency form (review R9-01): also of a refusal, an error and a signal that bash can act on. SIGKILL alone leaves none
  [ "${EMG:-0}" = 1 ] || return 0
  if [ "${RBM:-0}" = 0 ]; then echo "ROLLBACK EMERGENCY END current -> $(readlink "${ROOT:-/nonexistent}/current" 2> /dev/null || echo unreadable): refused before release.mjs was asked to move anything. Do NOT restart or start AFLDB because of this run, and enable no unit, whatever any line or file says. Next is RUNBOOK section 4a"
  else echo "ROLLBACK EMERGENCY END current -> $(readlink "$ROOT/current" 2> /dev/null || echo unreadable): AFLDB STAYS STOPPED. Do NOT restart or start it, and enable no unit, whatever any line or file says. Next is RUNBOOK section 4a: the database, then set 119, then links without 'emergency'"; fi
}
rb_exit() { # the EXIT trap of links and verify (r12, review R11-03): the clean-up may fail, the result stays the one the run had, and the prohibition is printed whatever happened before it
  local rc=$?
  set +e; trap - ERR; trap '' HUP INT TERM
  if [ -n "${TB:-}" ]; then
    timeout -k 5 30 rm -rf -- "$TB"
    if [ -e "$TB" ] || [ -L "$TB" ]; then echo "RECORD the private tool directory $TB could not be removed: it holds only the pinned tools and two links. The result of this run is not changed by that (exit $rc)"; fi
  fi
  rb_end
  exit "$rc"
}
rb_tool() { # COMMAND...: runs release.mjs; TOUT = its output, exit code its own. In the emergency form every line is in the private file as soon as it is printed, also when this script is killed meanwhile
  # RBT = the exit code of the recorder (r12, review R11-03): it is carried out as a last line of its own, and never mixed with the tool's
  RBT=0; if [ "${RBG:-0}" != 5 ]; then TOUT=$("$@" 2>&1); return; fi
  local rc=0; TOUT=$("$@" 2>&1 | tee -p -a -- "$EVF"; s=("${PIPESTATUS[@]}"); printf '\n#recorder=%s' "${s[1]}"; exit "${s[0]}") || rc=$?
  case $TOUT in *$'\n#recorder='*) RBT=${TOUT##*$'\n#recorder='}; TOUT=${TOUT%$'\n#recorder='*};; *) RBT=unknown;; esac
  while [[ $TOUT == *$'\n' ]]; do TOUT=${TOUT%$'\n'}; done
  return $rc
}
rb_recorded() { # TEXT: 0 = the private file is still the one that was made, the recorder wrote without an error, and the file holds TEXT; otherwise a RECORD line says what is missing, and RBX is set
  local why= f; f=$(cat -- "$EVF" 2> /dev/null) || f=
  [ "${RBT:-0}" = 0 ] || why="$why the recorder (tee) ended with exit $RBT;"
  [ "$(stat -c '%d:%i %u %a' -- "$EVF" 2> /dev/null)" = "${EVI:-}" ] || why="$why it is not the file that was made (gone, replaced, or another owner or mode);"
  [[ $f == "# EVIDENCE ONLY."* ]] || why="$why its first line, written when it was made, is not there;"   # a new file can get the number of one that was removed
  [[ $f == *"$1"* ]] || why="$why it does not hold all that release.mjs printed;"
  [ -n "$why" ] || return 0
  RBX=1; echo "RECORD RECORDING FAILED for $EVF:$why it is no complete evidence. The result of release.mjs is not changed by that"; return 1
}
main() {
set -euo pipefail; export LC_ALL=C
EMG=0; RBM=0; TB=; RBX=0; if [ "${1:-}" = links ] && [ "${2:-}" = emergency ]; then EMG=1; trap rb_exit EXIT; fi
trap 'echo "STOP line $LINENO: $BASH_COMMAND"' ERR
N=/home/arm/.nvm/versions/node/v22.23.2/bin/node; export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH; SC=systemctl
CHK=/home/arm/projects/afldb; ROOT=/home/arm/afldb-releases; cd "$CHK"
OLD=7d92042fd110-XWruOm_9nLCSMY8nGPqYU; LEDGER=119_draftguru_gate_app_read.sql
SUP_OLD=d82f24c48e2bc310857826e8fecc2e5ad90381ec3267c0d1ddba5ae19a822865
{ [ "$(hostname)" = afldb-prod ] && [ "$(id -un)" = arm ]; } || { echo "STOP not afldb-prod as arm: refused"; exit 2; }
MODE=${1:?mode}
case $MODE in
  links)
    echo "== R1 rollback links $(date -u +%FT%TZ)"
    rb_form "${@:2}" || exit 1
    r1_serving_lock "$ROOT" "$(id -u)" make 30 || exit 1
    EDEC=${3:-}; rb_guard "$CHK/.env" "$(readlink "$ROOT/current" || echo unreadable)" "${2:-}" "$EDEC" && RBG=0 || RBG=$?
    [ $RBG = 0 ] || [ $RBG = 5 ] || exit 1
    FROM=$(readlink "$ROOT/current"); echo "current before: $FROM"
    # C8 r6 (review A01): the restart is owed as soon as `current` names OLD, whatever release.mjs, `previous` or events.log did afterwards. So the
    # link itself is read after the attempt, whatever the exit code, and the instruction is printed before anything else that can still fail.
    # C8 r10 (review R9-01): in the emergency form nothing that release.mjs prints may reach the operator unread: after a switch it says "restart NOW". Its whole output goes
    # to a private file; only known lines without such an instruction are shown; and the prohibition is the last line of every outcome, also of an unexpected one.
    rb_show() { # TEXT: release.mjs's own output
      [ "${RBG:-0}" = 5 ] || { printf '%s\n' "$1"; return 0; }
      local k h; rb_recorded "$1" || true
      h=$(sha256sum 2> /dev/null < "$EVF" | cut -c1-64) || h=; [ -n "$h" ] || h=unreadable
      k=$(grep -E '^release: (ledger: |ROLLED BACK to |REFUSED: |ERROR: |REFUSE |  REFUSE |WARNING )' <<< "$1" | grep -viE 'restart|systemctl|start ' || true)
      [ -z "$k" ] || printf '%s\n' "$k"
      echo "RECORD release.mjs printed $(grep -c '' <<< "$1") line(s); $(grep -c . <<< "$k" || true) shown, the rest is withheld because it can hold instructions of an ordinary rollback: $EVF sha256=$h"; }
    rb_owed() { [ "${RBG:-0}" != 5 ] || { echo "ROLLBACK RESULT LINKS MOVED, NOT GUARDED $(date -u +%FT%TZ): OWNER: do NOT restart, and enable no unit (RUNBOOK section 4a)"; return 0; }
      echo "ROLLBACK RESULT LINKS SWITCHED $(date -u +%FT%TZ): OWNER NOW: RESTART block (runbook section 4.2)"; }
    DR5="D-R5: no GAP-029 production stage may run while the serving release's migration head (118, 7d92042f) differs from the live ledger head (119); this lasts until a roll-forward, a new reviewed release or a recorded owner decision. The writer guard enforces it, if it is in force (above): the owner runs r1-writer-guard.sh state (root); if it does not print WG STATE SUSPENDED, set 119 (RUNBOOK row R)."
    if [ "$FROM" = "releases/$OLD" ]; then RBM=1   # an earlier run got this far and its output may have been lost
      if [ "${RBG:-0}" != 5 ] && serving_identity afldb "$(realpath "$ROOT/releases/$OLD")" "$SUP_OLD" 2> /dev/null; then
        echo "ROLLBACK RESULT ALREADY RESTARTED: current names $OLD and the running service runs from it: NO restart is owed; go on with verify"
      else echo "current already names $OLD (an earlier run moved it); the running service was not shown to run from it:"; rb_owed; fi
      echo "RECORD previous -> $(readlink "$ROOT/previous" || echo unreadable); this run moved nothing and checked no ledger"
      echo "$DR5"; [ "${RBG:-0}" != 5 ] || exit 6; exit 4
    fi
    [[ $FROM =~ ^releases/3439bb3f3c5e-[A-Za-z0-9_-]{1,64}$ ]] || { echo "STOP current is not an 3439bb3f release: nothing to roll back (record the state; owner)"; exit 1; }
    [ -d "$ROOT/releases/$OLD" ] || { echo "STOP the retained rollback target releases/$OLD is missing (owner)"; exit 1; }
    r1_bind_tools "$CHK" || exit 1; TB=$R1_TB; trap rb_exit EXIT   # D4 amended: CAND's verified tools, never the working tree
    if [ "${RBG:-0}" = 5 ]; then EVF=$(umask 077; mktemp "${HOME:?}/r1-rollback-emergency-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXX") || { echo "STOP the private file for release.mjs's output cannot be made; nothing was moved"; exit 1; }
      echo "# EVIDENCE ONLY. Output of release.mjs in an EMERGENCY rollback, decision ${EDEC:-?}. Any restart instruction below does NOT apply: AFLDB stays stopped (RUNBOOK section 4a)" >> "$EVF" && EVI=$(stat -c '%d:%i %u %a' -- "$EVF") || { echo "STOP the private file $EVF cannot be written; nothing was moved"; exit 1; }
      echo "RECORD release.mjs's own output goes to $EVF while it runs; if this script is killed, read it there, and do NOT restart anything"
      rb_tool "$N" "$TB/deploy/release.mjs" verify "$OLD" && VRC=0 || VRC=$?; rb_show "$TOUT"; [ $VRC = 0 ] || { echo "STOP release.mjs verify exited $VRC: the retained release $OLD is not shown to be whole; nothing was moved"; exit 1; }
      [ "${RBX:-0}" = 0 ] || { echo "STOP the private file cannot be written (above), and nothing was moved yet: make room or repair ${HOME:?}, then repeat the same command"; exit 1; }
      rb_dbdown || { rb_answers; exit 1; }   # directly before the move: the server may have come back meanwhile
      rb_still || exit 1
    else "$N" "$TB/deploy/release.mjs" verify "$OLD"; fi
    RBM=1; rb_tool "$N" "$TB/deploy/release.mjs" rollback --attended --to "$OLD" --ledger-head "$LEDGER" --accept-schema-ahead "$LEDGER" && RRC=0 || RRC=$?; ROUT=$TOUT
    CUR=$(readlink "$ROOT/current") || CUR=unreadable; PREV=$(readlink "$ROOT/previous") || PREV=unreadable
    if [ "$CUR" != "releases/$OLD" ]; then
      rb_show "$ROUT"
      if [ "$CUR" = "$FROM" ]; then echo "STOP release.mjs rollback exited $RRC and current still names ${FROM#releases/}: nothing is rolled back and NO restart is owed; owner"
      else echo "STOP release.mjs rollback exited $RRC and current is '$CUR', neither the old nor the new release: do NOT restart (the service could not start); owner at once"; fi
      echo "links now: current -> $CUR, previous -> $PREV"; exit 1
    fi
    rb_owed
    rb_show "$ROUT"
    INC=   # what did not complete after the switch; none of it takes the restart back
    [ "$RRC" = 0 ] || INC="$INC release.mjs exited $RRC after it had moved current;"
    if [ "$PREV" = "$FROM" ]; then echo "PASS current -> $OLD, previous -> ${FROM#releases/}"
    else INC="$INC previous -> $PREV, not $FROM (do not change it by hand; verify finds the build by its id);"; fi
    LOGL=$(tail -n 1 "$ROOT/events.log" 2> /dev/null) || LOGL=; echo "last event: ${LOGL:-(events.log is unreadable or empty)}"
    [[ $LOGL == *'"op":"rollback","id":"'"$OLD"'"'* ]] || INC="$INC events.log does not end with this rollback;"
    # CAND-M (review F-004): the rollback's ledger line is checked only AFTER the link state and the restart instruction are printed
    LEDGER_OK="release: ledger: the database is 1 migration(s) ahead of the target ($LEDGER applied, target built at 118_fixtures_unconfirmed_participants.sql); accepted with --accept-schema-ahead $LEDGER"
    LL=$(grep '^release: ledger: ' <<< "$ROUT" || true)
    if [ "$(grep -cFx -- "$LEDGER_OK" <<< "$ROUT" || true)" = 1 ] && [ "$(grep -c . <<< "$LL" || true)" = 1 ]; then
      echo "ROLLBACK LEDGER PASS: release.mjs accepted the SUPPLIED ledger head $LEDGER as 1 ahead (target built at 118_fixtures_unconfirmed_participants.sql); the live database was not read"; LRC=0
    else
      case $LL in
        *"ledger head not supplied"*"compatibility NOT checked"*) WHY="not-checked (--ledger-head was not seen by release.mjs)";;
        *"records no migration head"*"compatibility NOT checked"*) WHY="target-unknown (the target release records no migration head)";;
        "") WHY="no ledger line printed";;
        *) WHY="an unexpected ledger line";;
      esac
      echo "ROLLBACK LEDGER CHECK FAIL: $WHY; release.mjs printed: ${LL:-(nothing)}"
      echo "The links ARE switched (current -> $OLD) and $([ "${RBG:-0}" = 5 ] && echo "NOTHING is restarted before the guard is set" || echo "the OWNER RESTART instruction above stands"); the database ledger compatibility of the rolled-back release was NOT confirmed by the tool: owner decides"; LRC=3
    fi
    echo "$DR5"
    if [ -n "$INC" ]; then echo "ROLLBACK INCOMPLETE:$INC $([ "${RBG:-0}" = 5 ] && echo "nothing is restarted before the guard is set" || echo "the restart above is owed all the same; then verify"); owner"; LRC=4; fi
    [ "${RBG:-0}" != 5 ] || LRC=6   # an unguarded move never ends like a rollback
    exit $LRC;;
  verify)
    INV=${2:?InvocationID}; [[ $INV =~ ^[0-9a-f]{32}$ ]]; NEWB=${3:?3439bb3f BUILD_ID}; [[ $NEWB =~ ^[A-Za-z0-9_-]{1,64}$ ]]
    echo "== R1 rollback verify $(date -u +%FT%TZ)"
    [ "$(readlink "$ROOT/current")" = "releases/$OLD" ] || { echo "STOP current is $(readlink "$ROOT/current"), not the rollback target releases/$OLD: run links first (owner)"; exit 1; }
    PREV=$(readlink "$ROOT/previous") || PREV=unreadable
    if [[ ! $PREV =~ ^releases/3439bb3f3c5e-[A-Za-z0-9_-]{1,64}$ ]]; then   # C8 r6: links stopped between the two switches
      echo "RECORD previous -> $PREV is not the rolled-back-from release (an incomplete links run); looking for releases/3439bb3f3c5e-$NEWB instead"; PREV=releases/3439bb3f3c5e-$NEWB; fi
    PB=$(cat "$ROOT/$PREV/.next/standalone/.next/BUILD_ID" 2> /dev/null) || PB=unreadable
    [ "$NEWB" = "$PB" ] || { echo "STOP $NEWB is not the BUILD_ID of the rolled-back-from release ($PREV, BUILD_ID $PB): pass that one (reviewer F-008)"; exit 1; }
    [ "$(systemctl show afldb -p InvocationID --value)" = "$INV" ]; echo "PASS running invocation = the owner's rollback restart $INV"
    r1_bind_tools "$CHK" || exit 1; TB=$R1_TB; trap rb_exit EXIT   # D4 amended: CAND's verified tools, never the working tree
    F=0
    "$N" "$TB/deploy/release.mjs" status --expect "$OLD" --confirm-restart-invocation "$INV" && echo "PASS 1 status --expect $OLD" || { echo "FAIL 1"; F=1; }
    CHECKOUT="$TB" bash "$TB/deploy/post-install-check.sh" --confirm-restart-invocation "$INV" "$OLD" "$NEWB" && echo "PASS 2 post-install-check (3439bb3f build answers 404)" || { echo "FAIL 2"; F=1; }
    serving_identity afldb "$(realpath "$ROOT/releases/$OLD")" "$SUP_OLD" && echo "PASS 3 identity: 7d92042f supervisor in releases/$OLD, workers 1 and 2" || { echo "FAIL 3"; F=1; }
    if r1_service_state afldb; then :; else echo "FAIL 3s service state"; F=1; fi
    OUT=$(cd "$TB" && npx --no-install tsx tools/maintenance/revalidate-season.ts --season 2026 2>&1) && RC=0 || RC=$?
    printf '%s\n' "$OUT" | tail -n 3
    revalidate_ordinals "$OUT" "$RC" 2026 && echo "PASS 4 season refresh 2/2 on the rolled-back release" || echo "RECORD 4 season refresh did not pass (record; owner; never restart again)"
    G=0; m119_guard "$CHK/.env" after-rollback || G=1   # reported whatever the checks above said
    if [ $F != 0 ] && [ $G != 0 ]; then echo "NOT GUARDED as well: 7d92042f is the current release at ledger 119 and writers are not shown to be stopped: owner at once: set 119"; fi
    if [ $F = 0 ] && [ $G != 0 ]; then
      echo "ROLLBACK RESULT VERIFIED (1-3) BUT NOT GUARDED: 7d92042f serves at ledger 119 and writers are not shown to be stopped: owner at once: set 119, then verify again"; exit 5; fi
    [ $F = 0 ] && echo "ROLLBACK RESULT VERIFIED (1-3, writer guard in force): now r1-rawhead.sh check and S9 with $(cut -d- -f2- <<< "$OLD"); the recovery is complete only after r1-m119-migrate.sh verify printed M119 RESULT VERIFIED (links used a supplied ledger head)" || { echo "ROLLBACK RESULT VERIFY FAIL: owner; site state as printed"; exit 1; };;
  *) echo "usage: links [emergency <DECISION>] | verify <InvocationID> <3439bb3f BUILD_ID>"; exit 2;;
esac
}
if [ "${R1_LIB_ONLY:-0}" = 1 ]; then return 0 2>/dev/null || exit 0; fi
main "$@" < /dev/null
