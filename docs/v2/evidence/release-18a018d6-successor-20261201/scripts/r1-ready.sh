#!/usr/bin/env bash
# r1-ready.sh (D4 amended, 2 Dec 2026, re-pin r2, Astra r1, whole-file approval; NEW member; PREPARED, NOT RUN, NOT APPROVED). RUNBOOK section 4 row 0: the readiness gate.
# CAND5 RE-PIN FORM (8 Dec 2026; owner decision D-R1: CAND 24a21815 replaces a21eeb05; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 3ba4f3ea. Changes: the CAND literal; the sitting-date input also reads r1-m119-migrate.sh (five scripts; reviewer F-003); the approval sentence now ends 'inside an access hold, including migration 119_draftguru_gate_app_read.sql. Production release only; R6, the reboot and the 383/384 data steps are not approved.'
# CAND-M RE-PIN FORM (22 Dec 2026; owner decision D-R1b: CAND 3439bb3f replaces 24a21815; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 0da4fe66. Changes: the CAND literal (the approval statement and the TC_EVIDENCE check name CAND-M); comments only otherwise.
# C8 FIX A-PRIME FORM (24 Dec 2026; owner decision OD-R1 of 24 Dec: implementation and isolated qualification only, NOT production release approval; UNDATED; PREPARED, NOT RUN): predecessor this file at SREV4 bb6bcb24. Changes: input 8 (refs: the pinned excluded migration 120 and the collision set of row 5a's A-prime bracket; review RR3 MED-2, the read-only pre-freeze ref check); the C8 excluded-migration block, byte-identical in r1-m119-migrate.sh. Inputs 0-7 are unchanged.
# C8 r5 OPTION-4 FORM (30 Dec 2026; engineering only: no policy, sitting or release is approved by it; UNDATED; PREPARED, NOT RUN): predecessor this file at SREV4 f60ee471. Changes: input 5 judges ONE named backup class, given as the new, required fourth argument; inputs 0-4 and 6-8 are unchanged.
# C8 r6 FORM (30 Dec 2026; answers to review part 1; engineering only: nothing is approved by it; UNDATED; PREPARED, NOT RUN): predecessor this file at SREV4 06fcb8f0. Changes: input 8 also compares the clone's branches with origin's as listed now and refuses a migration number above 120 on any of them (A10); new mode `refs <CK>` runs that input alone; `timer-pause`: pending while r1-next-morning.sh's pause record is open (A09).
# WORKSTATION (Git Bash), READ-ONLY: it reads only the staged scripts beside it (the directory the section 0 block verified against the
# manifest pin) and Git objects of the owner's clone CK. The ONE network contact is `git ls-remote --heads origin` (input 8). It contacts no
# production host and writes nothing.
# It checks every mandatory packet input BEFORE the first row that contacts or changes production (row 1, the owner's G0 path, then
# row 2, the access hold, the first production state change). While any input is PENDING it prints one PENDING line per input and
# `READY RESULT STOP ...` and exits 1, and the RUNBOOK forbids every later row. The inputs:
#   0. the packet (re-pin r2, independent review R2-001): the staged directory beside this script verifies against its own
#      SHA256SUMS, that manifest's sha256 is the <manifest digest> argument, and <SREV4>:scripts/SHA256SUMS in CK is the same
#      manifest. So the SREV4 and digest the approval is checked against (input 4) are those of the bytes actually staged;
#   1. the sitting date: the SITTING_DATE literal of r1-p1-precheck.sh, r1-p2-ff.sh, r1-p3-build.sh, r1-rawhead.sh and
#      r1-m119-migrate.sh (one value, a real date, the same in all five; CAND5 re-pin, reviewer F-003);
#   2. the promotion window: CUTOFF_LOCAL and RESTART_BY_LOCAL of r1-p4-gate-promote.sh (on the sitting date; restart-by after the
#      cutoff and at most 30 minutes after it);
#   3. the type-check evidence: TC_EVIDENCE of r1-p3-build.sh names the full CAND;
#   4. the owner approval (Astra r1 MED 3; the WHOLE file, after the review of 576b0ba2):
#      docs/v2/evidence/release-18a018d6-successor-20261201/APPROVAL-<SITTING_DATE>.md at CK's HEAD must be a regular file (mode
#      100644; not a symlink, submodule or directory) of plain ASCII: printable characters, tab, CR and LF only (a byte-order mark,
#      UTF-16, NUL, a non-breaking space or any other byte is refused). NORMALISED (CR removed, tabs and newlines made spaces, runs of
#      spaces made one, leading and trailing whitespace dropped; nothing else is removed), it must BE the one complete RUNBOOK section 6
#      statement and nothing else: the anchored template matches the entire normalised file, case-sensitively (nocasematch is unset
#      above, whatever BASHOPTS says). A heading, a label, a note, a decision, backticks or any other text before, after or inside it,
#      a second statement and a partial, reworded or split one are refused. RUNBOOK section 6 prints no heading, so none is
#      permitted; explanatory notes belong in the sitting record. Every field
#      must equal its packet input: CAND; the sitting date (input 1); the Melbourne start and end HH:MM (no packet literal exists for
#      them: they must be real times, start before end, start before the cutoff time and the restart deadline no later than the end);
#      the cutoff and restart deadline (input 2); SREV4 and the manifest digest (input 0); the verify packet = sha256 of
#      review-fixes-r7-20261128/verify/SHA256SUMS at CK's HEAD (the packet input 6 reads), which must also be the one P_VERIFY= value
#      in review-fixes-r8-20261128/OWNER-PROCEDURE.md at CK's HEAD (the reviewed pin the owner's G0 and acceptance calls pass; review
#      A1-002). A <...> placeholder or PENDING anywhere in the file is reported as an unfilled template;
#   5. the backup class of the sitting (C8 r5), the fourth argument. There is no default, and the two classes are never exchanged:
#      qualified-endpoint: review-fixes-r9-20261128/offhost/QUALIFIED-ENDPOINT at CK's HEAD is PRESENT (Astra r1, R2-012a) and
#        OWNER-HELD-COPY is ABSENT; whether the endpoint is qualified is G0's to judge (row 1), not row 0's;
#      owner-held-copy (option 4): QUALIFIED-ENDPOINT is ABSENT, and at CK's HEAD there are, as regular files, the policy
#        offhost/OWNER-HELD-COPY and the owner's four statements offhost/records/{ohc-E,ohc-F1,ohc-F2,ohc-sitting-<SITTING_DATE>}.txt.
#        Each statement file is EXACTLY the agreed wording with its fields filled and nothing else (whitespace and backticks aside).
#        E and F1 name a commit whose OWNER-DECISION.md holds the class text this script pins (R1_CLASS_SHA); F2 names the reviewed
#        commit whose verify and accept packets are byte-identical to CK's HEAD, and the result PASS; the sitting statement names
#        this date, CAND, SREV4 and manifest, and the dates of preparations a to d and of the weekly restore, each inside its limit.
#        A policy file alone is therefore never enough. What this check CANNOT know: who wrote a statement, and whether it is true.
#        Those stay with the owner and the reviewer of the commit; the copy itself is judged by G0 at row 1 and again at row N;
#   6. the G0 gate date: the G0 core and the wrapper of the reviewed verify packet at CK's HEAD accept the sitting date and the next
#      day (row N). The INSTALLED bundle on production is the owner's reinstall (RUNBOOK section 5 item 2); G0 itself refuses an
#      un-reinstalled one, so this check is necessary, not sufficient.
#   7. no unclosed next-morning cycle (re-pin r2, R2-002): ~/afldb-r9-accept/.r1-next-morning must not exist (an earlier cycle's
#      row N step (6) close was not run; this sitting's row 1 would otherwise write into that morning's directory).
#   8. (C8, fix A-prime; review RR3 MED-2) the refs, with PREP = CK's HEAD: (a) r1_excluded: CAND..HEAD changes src/db/migrations by
#      exactly the pinned excluded migration (so no migration has merged to main since C8, none is missing, none changed); (b) the
#      widened collision set row 5a's bracket gives the runner's inventory, read from CK's refs/remotes/origin/* (what P2's fetch
#      brings to the production checkout): CAND, PREP and every such ref that is not an ancestor of CAND must give one blob per
#      migration file name, one name per number, and only NNN_description.sql names (at least as strict as the runner: blob identity,
#      not CRLF-normalised content). A stale ref of a deleted branch is included, which can only STOP (`git fetch --prune origin`).
#      Refs that exist only in the production checkout are not visible here; row 5a's in-bracket inventory still checks them.
#      Run row 0 also before the tag move (C11), at the commit the tag will name: its refs line is independent of the other inputs.
# Usage: bash "$SUCC4/r1-ready.sh" <CK> <SREV4 40 hex> <manifest digest 64 hex> <qualified-endpoint | owner-held-copy>
set -uo pipefail; export LC_ALL=C; shopt -u nocasematch   # case-sensitive matching even if BASHOPTS exported nocasematch
CAND=3439bb3f3c5ebb369deb05b47315a0f8be7c8310
PKT=docs/v2/evidence/release-18a018d6-successor-20261201
R7=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128
R9=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r9-20261128
R8=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r8-20261128
lit() { # FILE NAME: the single-quoted value of the one top-level NAME='...' line; prints MISSING or MULTIPLE otherwise
  local v; v=$(sed -n "s/^$2='\([^']*\)'.*\$/\1/p" "$D/$1" 2> /dev/null)
  case $(grep -c . <<< "$v") in 1) printf '%s' "$v";; 0) printf MISSING;; *) printf MULTIPLE;; esac; }
isdate() { [[ $1 =~ ^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$ ]] && [ "$(date -u -d "$1" +%F 2> /dev/null)" = "$1" ]; }

# --- C8 excluded migration (24 Dec 2026, fix A-prime): byte-identical in r1-m119-migrate.sh and r1-ready.sh
# main carries a migration CAND does not ship. The release excludes EXACTLY one, pinned by name, Git blob and sha256: the migration
# delta CAND..REF (git diff-tree -r --name-status, src/db/migrations) must be exactly the one line `A <path>` with these bytes. Any
# other difference STOPs and is never accepted: a 121 (or any migration) merged to main after C8, a missing, renamed or deleted
# migration, a changed 119 or earlier file, a 120 with other bytes. A different exclusion is new bytes: a new SREV4, manifest and review.
R1_X_NAME=120_data_issue_adjudications.sql; R1_X_PATH=src/db/migrations/120_data_issue_adjudications.sql
R1_X_BLOB=db11d48da3a8aecf12cda86f2fc5fe796e320131; R1_X_SHA=8b28942ea99337c9a753de7f8bf551ef4dd8ce39779619b8129fb207021b4ccf   # 120 at main 85b96b41 onwards (cycle-20261223b/351)
r1_excluded() { # CHECKOUT CAND REF: 0 only when REF is a commit that descends from CAND and CAND..REF changes src/db/migrations by exactly the excluded migration
  local r d b s
  r=$(git -C "$1" rev-parse --verify --quiet "$3^{commit}") || { echo "STOP $3 is not a commit in $1; nothing was changed"; return 1; }
  git -C "$1" merge-base --is-ancestor "$2" "$r" 2> /dev/null || { echo "STOP CAND $2 is not an ancestor of $r; nothing was changed"; return 1; }
  d=$(git -C "$1" diff-tree -r --no-renames --name-status "$2" "$r" -- src/db/migrations 2> /dev/null) || { echo "STOP git diff-tree CAND..${r:0:12} failed; nothing was changed"; return 1; }
  [ "$d" = $'A\t'"$R1_X_PATH" ] || { echo "STOP the migration delta CAND..${r:0:12} is not exactly the one excluded migration (A $R1_X_PATH); it is:"; printf '%s\n' "${d:-(empty)}" | head -n 20 | sed 's/^/  /'
    echo "  nothing was changed; a migration added to, removed from or changed on main since C8 needs a new reviewed revision (owner)"; return 1; }
  b=$(git -C "$1" rev-parse --verify --quiet "$r:$R1_X_PATH") || b=none
  s=$(git -C "$1" cat-file blob "$r:$R1_X_PATH" 2> /dev/null | sha256sum | cut -c1-64) || s=unreadable
  [ "$b" = "$R1_X_BLOB" ] && [ "$s" = "$R1_X_SHA" ] || { echo "STOP $R1_X_NAME at ${r:0:12} is blob $b sha256 $s, not the pinned blob $R1_X_BLOB sha256 $R1_X_SHA; nothing was changed"; return 1; }
  echo "PASS the migration delta CAND..${r:0:12} is exactly the excluded A $R1_X_NAME (blob ${R1_X_BLOB:0:12}, sha256 ${R1_X_SHA:0:12}): this release does not ship it"
}
# --- end of the C8 excluded migration
# C8 (fix A-prime, review RR3 MED-2): the collision set the row 5a bracket will hand the runner's inventory, read from CK's Git objects
r1_refscan() { # CK CAND PREP: the migration files of CAND, PREP and every refs/remotes/origin/* ref (not */HEAD) that is not an ancestor of CAND
  local ck=$1 c=$2 p=$3 oid ref lt rows= bad e n=2
  local -a sel=("$c CAND" "$p PREP")
  local all live have
  # C8 r6 (review A10): the branches come from GitHub itself, now, and the clone must hold exactly those: a branch nobody fetched is not a clean branch
  all=$(git -C "$ck" for-each-ref --format='%(objectname) %(refname)' refs/remotes/origin/ 2> /dev/null) && [ -n "$all" ] || { echo "cannot list refs/remotes/origin/* of $ck, or there are none"; return 1; }
  live=$(GIT_TERMINAL_PROMPT=0 git -C "$ck" ls-remote --heads origin 2> /dev/null) && [ -n "$live" ] || { echo "cannot list the branches of origin (git ls-remote --heads origin): without them nothing is known about the freeze"; return 1; }
  live=$(awk '{ sub(/^refs\/heads\//, "refs/remotes/origin/", $2); print $1, $2 }' <<< "$live" | sort); have=$(grep -v '/HEAD$' <<< "$all" | sort)
  [ "$live" = "$have" ] || { echo "the clone's branches are not origin's as they are now (run git fetch --prune origin, then repeat):"; diff <(echo "$have") <(echo "$live") | grep '^[<>]' | head -n 20; return 1; }
  while read -r oid ref; do
    [ -n "$ref" ] || continue
    case $ref in */HEAD) continue;; esac
    if git -C "$ck" merge-base --is-ancestor "$oid" "$c" 2> /dev/null; then continue; fi
    sel+=("$oid $ref"); n=$((n + 1))
  done <<< "$all"
  for e in "${sel[@]}"; do
    lt=$(git -C "$ck" ls-tree -r --full-tree "${e%% *}" -- src/db/migrations 2> /dev/null) || { echo "cannot list src/db/migrations at ${e#* } (${e%% *})"; return 1; }
    rows+=$(awk -F'\t' -v l="${e#* }" 'NF == 2 { split($1, a, " "); f = $2; sub(/.*\//, "", f); print f "\t" a[3] "\t" l }' <<< "$lt")$'\n'
  done
  bad=$(awk -F'\t' 'NF == 3 {
    if ($1 !~ /^[0-9]+_[A-Za-z0-9][A-Za-z0-9_-]*\.sql$/) { print "invalid-name " $1 " at " $3; next }
    num = $1; sub(/_.*/, "", num)
    if (num + 0 > 120) print "frozen-number " $1 " at " $3 " (no branch may hold a migration above 120 from the freeze until row N has passed)"
    if (!(($1, $2) in pair)) { pair[$1, $2] = 1; if (++blobs[$1] == 2) print "duplicate-name " $1 " has different contents (a second blob at " $3 ")" }
    if (!((num, $1) in claim)) { claim[num, $1] = 1; if (++names[num] == 2) print "duplicate-number " num " is claimed by two names (second: " $1 " at " $3 ")" } }' <<< "$rows")
  [ -z "$bad" ] || { printf '%s\n' "$bad" | head -n 20; return 1; }
  echo "$n refs (CAND, PREP and $((n - 2)) refs/remotes/origin/* not merged into CAND): one blob per migration name, one name per number, every name NNN_description.sql, none above 120; the branches are origin's as listed just now"
}
if [ "${1:-}" = refs ]; then   # C8 r6: input 8 alone, for the freeze boundary and again right before row N: PREP is origin/main
  [ $# = 2 ] && git -C "$2" rev-parse --verify --quiet HEAD > /dev/null || { echo "STOP usage: r1-ready.sh refs <CK>"; exit 2; }
  echo "== R1 REFS $(date -u +%FT%TZ) CK=$2 (contacts only the Git remote)"
  if r1_excluded "$2" "$CAND" refs/remotes/origin/main && r1_refscan "$2" "$CAND" "$(git -C "$2" rev-parse refs/remotes/origin/main)"; then echo "REFS RESULT PASS"; exit 0; fi
  echo "REFS RESULT STOP: the migration freeze does not hold, or could not be checked"; exit 1
fi

CK=${1:?CK (the owner clone)}; SREV=${2:?SREV4}; MAN=${3:?manifest digest}; BC=${4:-}
[[ $# = 4 && $SREV =~ ^[0-9a-f]{40}$ && $MAN =~ ^[0-9a-f]{64}$ && $BC =~ ^(qualified-endpoint|owner-held-copy)$ ]] || { echo "STOP usage: r1-ready.sh <CK> <SREV4 40 hex> <manifest digest 64 hex> <qualified-endpoint | owner-held-copy> (the backup class has no default)"; exit 2; }
D=$(cd "$(dirname "$0")" && pwd) || { echo "STOP cannot locate the staged scripts"; exit 2; }
H=$(git -C "$CK" rev-parse --verify --quiet HEAD) || { echo "STOP $CK is not a Git work tree"; exit 2; }
echo "== R1 READY $(date -u +%FT%TZ) CK=$CK HEAD=$H scripts=$D backup-class=$BC (contacts only the Git remote)"
P=(); pend() { P+=("$1"); echo "PENDING $1: $2"; }; ok() { echo "READY $1 PASS $2"; }
PO=$HOME/afldb-od16-pause-outstanding   # C8 r6 (review A09): written before row 0p, removed only by the closing check of row Z
if [ -e "$PO" ] || [ -L "$PO" ]; then pend timer-pause "an earlier sitting's pause of droplet-agent-update.timer was never closed ($(head -c 60 "$PO" 2> /dev/null | tr -c '\40-\176' ' ')): do RUNBOOK section 4c steps 5 and 6 first"; fi

# 0. the packet: the staged bytes, the digest argument and SREV4 in CK name one manifest
MS=$(sha256sum < "$D/SHA256SUMS" 2> /dev/null | cut -c1-64); MC=$(git -C "$CK" show "$SREV:$PKT/scripts/SHA256SUMS" 2> /dev/null | tr -d '\r' | sha256sum | cut -c1-64)
if ! (cd "$D" && sha256sum -c --strict --quiet SHA256SUMS > /dev/null 2>&1); then pend packet "the staged scripts in $D do not verify against their SHA256SUMS: re-run the section 0 block"
elif [ "$MS" != "$MAN" ]; then pend packet "the staged SHA256SUMS is ${MS:-unreadable}, not the manifest digest argument $MAN (an approval for other bytes?)"
elif [ "$MC" != "$MAN" ]; then pend packet "$SREV:$PKT/scripts/SHA256SUMS in $CK is not the manifest $MAN (wrong SREV4, or the commit is absent)"
else ok packet "staged scripts verify; manifest $MAN = SHA256SUMS at SREV4 ${SREV:0:12}"; fi
# 1. the sitting date
SD=$(lit r1-p1-precheck.sh SITTING_DATE); SD_OK=0
for f in r1-p2-ff.sh r1-p3-build.sh r1-rawhead.sh r1-m119-migrate.sh; do [ "$(lit "$f" SITTING_DATE)" = "$SD" ] || SD=DIFFERS; done
if [ "$SD" = PENDING ]; then pend sitting-date "SITTING_DATE is PENDING in P1, P2, P3, r1-rawhead.sh and r1-m119-migrate.sh (owner input; new bytes, a new SREV4 and a new review)"
elif [ "$SD" = DIFFERS ] || ! isdate "$SD"; then pend sitting-date "the SITTING_DATE literals are not one real YYYY-MM-DD date in all five scripts"
else SD_OK=1; ok sitting-date "$SD in P1, P2, P3, r1-rawhead.sh and r1-m119-migrate.sh"; fi

# 2. the promotion window
CU=$(lit r1-p4-gate-promote.sh CUTOFF_LOCAL); RB=$(lit r1-p4-gate-promote.sh RESTART_BY_LOCAL); WIN_OK=0
re='^(20[0-9]{2}-[0-9]{2}-[0-9]{2}) ([01][0-9]|2[0-3]):([0-5][0-9])$'
if [ "$CU" = PENDING ] || [ "$RB" = PENDING ]; then pend window "CUTOFF_LOCAL='$CU' RESTART_BY_LOCAL='$RB' in r1-p4-gate-promote.sh (owner input)"
elif [[ $CU =~ $re ]] && cd_=${BASH_REMATCH[1]} && cm=$((10#${BASH_REMATCH[2]} * 60 + 10#${BASH_REMATCH[3]})) && [[ $RB =~ $re ]] \
  && rd_=${BASH_REMATCH[1]} && rm_=$((10#${BASH_REMATCH[2]} * 60 + 10#${BASH_REMATCH[3]})) && [ "$SD_OK" = 1 ] && [ "$cd_" = "$SD" ] && [ "$rd_" = "$SD" ] \
  && [ "$rm_" -gt "$cm" ] && [ $((rm_ - cm)) -le 30 ]; then WIN_OK=1; ok window "cutoff $CU, restart by $RB (Australia/Melbourne)"
else pend window "CUTOFF_LOCAL='$CU' RESTART_BY_LOCAL='$RB' are not both on the sitting date with the restart 1-30 minutes after the cutoff"; fi

# 3. the type-check evidence
TC=$(lit r1-p3-build.sh TC_EVIDENCE)
if [ "$TC" != PENDING ] && [[ $TC == *"$CAND"* ]]; then ok type-check "TC_EVIDENCE names CAND $CAND"
else pend type-check "TC_EVIDENCE in r1-p3-build.sh is PENDING or does not name CAND $CAND"; fi

# 4. the owner approval statement, committed at CK's HEAD: the whole file is ONE complete RUNBOOK section 6 statement (Astra r1 MED 3)
APH='I approve the attended release'; APS='Production release only'   # diagnostics only; the gate is the anchored $apre
apre='^I approve the attended release of CAND ([0-9a-f]{40}) on (20[0-9]{2}-[0-9]{2}-[0-9]{2}) between ([0-9]{2}:[0-9]{2}) and ([0-9]{2}:[0-9]{2}) Australia/Melbourne, with promotion cutoff (20[0-9]{2}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}) and restart deadline (20[0-9]{2}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}), using the successor scripts at SREV4 ([0-9a-f]{40}) with manifest ([0-9a-f]{64}), G0 by my owner path with the reviewed verify packet ([0-9a-f]{64}), inside an access hold, including migration 119_draftguru_gate_app_read\.sql\. Production release only; R6, the reboot and the 383/384 data steps are not approved\.$'
hm() { [[ $1 =~ ^([01][0-9]|2[0-3]):([0-5][0-9])$ ]] && echo $((10#${BASH_REMATCH[1]} * 60 + 10#${BASH_REMATCH[2]})); }   # HH:MM -> minutes
nocc() { grep -oF -- "$1" <<< "$2" | wc -l; }   # occurrences of the fixed string $1 in $2
if [ "$SD_OK" != 1 ] || [ "$WIN_OK" != 1 ]; then pend approval "no approval can be checked without a sitting date and window ($PKT/APPROVAL-<SITTING_DATE>.md at CK HEAD)"
elif ! AM=$(git -C "$CK" ls-tree --full-tree HEAD -- "$PKT/APPROVAL-$SD.md" 2> /dev/null) || [ -z "$AM" ]; then pend approval "$PKT/APPROVAL-$SD.md is not committed at CK HEAD ${H:0:12} (owner)"
elif are=$'^100644 blob ([0-9a-f]{40,64})\t'; [[ ! $AM =~ $are ]]; then
  pend approval "$PKT/APPROVAL-$SD.md at CK HEAD is not a regular file (${AM%%$'\t'*}): a symlink, submodule, directory or executable file is refused"
elif AB=${BASH_REMATCH[1]}; NB=$(git -C "$CK" cat-file blob "$AB" 2> /dev/null | tr -d '\t\n\r -~' | wc -c); NB=${NB//[!0-9]/}; [ "${NB:-x}" != 0 ]; then
  pend approval "$PKT/APPROVAL-$SD.md holds ${NB:-unreadable} byte(s) other than printable ASCII, tab, CR and LF (a UTF-8 byte-order mark, UTF-16, NUL, a non-breaking space or another non-ASCII character): save it as plain ASCII text"
elif ! A=$(git -C "$CK" cat-file blob "$AB" 2> /dev/null); then pend approval "$PKT/APPROVAL-$SD.md cannot be read at CK HEAD"
elif ! git -C "$CK" cat-file -e "HEAD:$R7/verify/SHA256SUMS" 2> /dev/null || ! PV=$(git -C "$CK" cat-file blob "HEAD:$R7/verify/SHA256SUMS" | sha256sum | cut -c1-64) || [[ ! $PV =~ ^[0-9a-f]{64}$ ]]; then
  pend approval "$R7/verify/SHA256SUMS is absent at CK HEAD: the approval's verify packet cannot be checked"
elif PVR=$(git -C "$CK" show "HEAD:$R8/OWNER-PROCEDURE.md" 2> /dev/null | grep -oE 'P_VERIFY=[0-9a-f]{64}' | sort -u); [ "$(grep -c . <<< "$PVR")" != 1 ] || [ "${PVR#P_VERIFY=}" != "$PV" ]; then
  pend approval "the reviewed verify-packet pin (P_VERIFY= in $R8/OWNER-PROCEDURE.md at CK HEAD: ${PVR//$'\n'/ }) is absent, not one value, or not ${PV:0:12} (the sha256 of $R7/verify/SHA256SUMS at CK HEAD): the approval's verify packet cannot be checked as the reviewed one"
else
  T=$(printf '%s\n' "$A" | tr -d '\r' | tr '\t\n' '  ' | tr -s ' '); T=${T# }; T=${T% }   # the WHOLE file, normalised (whitespace only)
  if [[ $T == *'<'*'>'* || $T == *PENDING* ]]; then pend approval "$PKT/APPROVAL-$SD.md still holds a <...> placeholder or PENDING (an unfilled template is not an approval)"
  elif [[ ! $T =~ $apre ]]; then   # anchored at both ends against the entire normalised file: nothing before or after the statement
    pend approval "$PKT/APPROVAL-$SD.md is not exactly one RUNBOOK section 6 statement and nothing else ('$APH' $(nocc "$APH" "$T") times, '$APS' $(nocc "$APS" "$T") times in the normalised file): a heading, note, decision or other text around it, or a second, partial, reworded or split statement, is refused"
  else
    a_cand=${BASH_REMATCH[1]} a_sd=${BASH_REMATCH[2]} a_st=${BASH_REMATCH[3]} a_en=${BASH_REMATCH[4]} a_cu=${BASH_REMATCH[5]} a_rb=${BASH_REMATCH[6]} a_srev=${BASH_REMATCH[7]} a_man=${BASH_REMATCH[8]} a_pv=${BASH_REMATCH[9]}
    sm=$(hm "$a_st"); em=$(hm "$a_en"); bad=
    [ "$a_cand" = "$CAND" ] || bad="$bad CAND(${a_cand:0:12})"
    [ "$a_sd" = "$SD" ] || bad="$bad date($a_sd, not the sitting date $SD)"
    { [ -n "$sm" ] && [ -n "$em" ] && [ "$sm" -lt "$em" ]; } || bad="$bad start/end($a_st-$a_en: not real times with start before end)"
    { [ -n "$sm" ] && [ "$sm" -lt "$cm" ]; } || bad="$bad start($a_st, not before the cutoff ${CU#* })"
    { [ -n "$em" ] && [ "$rm_" -le "$em" ]; } || bad="$bad end($a_en, before the restart deadline ${RB#* })"
    [ "$a_cu" = "$CU" ] || bad="$bad cutoff($a_cu, not CUTOFF_LOCAL $CU)"
    [ "$a_rb" = "$RB" ] || bad="$bad restart-deadline($a_rb, not RESTART_BY_LOCAL $RB)"
    [ "$a_srev" = "$SREV" ] || bad="$bad SREV4(${a_srev:0:12}, not ${SREV:0:12})"
    [ "$a_man" = "$MAN" ] || bad="$bad manifest(${a_man:0:12}, not ${MAN:0:12})"
    [ "$a_pv" = "$PV" ] || bad="$bad verify-packet(${a_pv:0:12}, not ${PV:0:12} = $R7/verify/SHA256SUMS at CK HEAD)"
    if [ -z "$bad" ]; then ok approval "$PKT/APPROVAL-$SD.md is exactly one complete statement and nothing else: CAND, $SD $a_st-$a_en, cutoff $CU, restart by $RB, SREV4 ${SREV:0:12}, manifest ${MAN:0:12}, verify packet ${PV:0:12} (= P_VERIFY in $R8/OWNER-PROCEDURE.md = sha256 of $R7/verify/SHA256SUMS, both at CK HEAD), production release only"
    else pend approval "$PKT/APPROVAL-$SD.md does not match its packet inputs:$bad"; fi
  fi
fi

# 5. the backup class of the sitting (C8 r5): exactly the one named by the fourth argument
OD=docs/v2/evidence/cycle-20261228/backup/OWNER-DECISION.md; AP=docs/v2/evidence/cycle-20261230b/backup/APPROVALS.md
R1_CLASS_SHA=beb315801a3b3e6c28eaa8180678b180fa93da65a3a0518b8f6d80a36b144c2e   # OWNER-DECISION.md at c02658ae: section 1 from its heading to the line before "Conditions 5 to 8 rest" (CR removed)
R1_CLASS_END=2027-06-30   # the class ends here, or when an endpoint is qualified
classtext() { git -C "$CK" cat-file blob "$1:$OD" 2> /dev/null | tr -d '\r' | awk '/^## 1\. Exact policy wording/ {p = 1} /^Conditions 5 to 8 rest/ {exit} p' | sha256sum | cut -c1-64; }
blobsha() { git -C "$CK" cat-file blob "$1:$2" 2> /dev/null | sha256sum | cut -c1-64; }
day() { date -u -d "$1 $2 day" +%F 2> /dev/null; }   # DATE +N|-N
ohc_text() { # NAME: OT = records/NAME at CK HEAD, normalised (CR and backticks removed, whitespace runs made one space); 1 and OW otherwise
  local m n re=$'^100644 blob ([0-9a-f]{40,64})\t' p=$R9/offhost/records/$1
  OT=; m=$(git -C "$CK" ls-tree --full-tree HEAD -- "$p" 2> /dev/null); [ -n "$m" ] || { OW="records/$1 is not committed (owner)"; return 1; }
  [[ $m =~ $re ]] || { OW="records/$1 is not a regular file"; return 1; }
  n=$(git -C "$CK" cat-file blob "${BASH_REMATCH[1]}" 2> /dev/null | tr -d '\t\n\r -~' | wc -c); [ "${n//[!0-9]/}" = 0 ] || { OW="records/$1 is not plain ASCII text"; return 1; }
  OT=$(git -C "$CK" cat-file blob "${BASH_REMATCH[1]}" | tr -d '\r`' | tr '\t\n' '  ' | tr -s ' '); OT=${OT# }; OT=${OT% }
}
ohc_stmt() { # NAME WORDING [LATER [FIRST]]: OT must be WORDING with every [FIELD] filled, and nothing else; the values, in order, in OF[]. No date may lie in the future, except LATER (the copy's last day) and, as the first value only, FIRST (the sitting itself: row 0 may be run on an earlier day)
  local name=$1 re=$2 k v i=0
  ohc_text "$name" || return 1
  [[ $OT != *'['* ]] || { OW="records/$name still holds a [...] placeholder (an unfilled template is not a statement)"; return 1; }
  re=$(sed -E 's/[.()?*+|^$]/\\&/g' <<< "$re")
  for k in 'REV=([0-9a-f]{40})' 'REVIEWED COMMIT=([0-9a-f]{40})' 'SHA=([0-9a-f]{64})' 'DATE=(20[0-9]{2}-[0-9]{2}-[0-9]{2})' 'RESULT=([A-Za-z0-9-]{1,40})'; do
    v=${k#*=}; re=${re//"[${k%%=*}]"/$v}; done
  [[ $OT =~ ^$re$ ]] || { OW="records/$name is not exactly the agreed statement and nothing else (a changed, added or missing word is refused)"; return 1; }
  OF=("${BASH_REMATCH[@]:1}")
  for v in "${OF[@]}"; do [[ ! $v =~ ^20[0-9]{2}-[0-9]{2}-[0-9]{2}$ ]] || { isdate "$v" && { [[ ! $v > $TODAY ]] || [ "$v" = "${3:-}" ] || { [ $i = 0 ] && [ "$v" = "${4:-}" ]; }; }; } || { OW="records/$name: $v is not a real date, or lies in the future"; return 1; }; i=$((i + 1)); done
}
OHC_E='E: D-R2 and OD-1: I adopt the backup policy worded in section 1 of docs/v2/evidence/cycle-20261228/backup/OWNER-DECISION.md at [REV]. I buy nothing. The seven nights were accepted on [DATE]. I have read section 3 of the approval paper, SHA-256 [SHA], and accept its risks 1 to 12, among them: my workstation is a single point of trust; there is no third location; after a takeover of streamanator combined with a loss of production everything since the last proved copy is lost; and without the recovery key the encrypted copies are useless. This changes no release gate.'
OHC_F1="F1: For release G0 and row N, only for sittings I name, I approve the class 'owner-held copy' with its preparations a to d and its nine conditions, as worded in section 1 of docs/v2/evidence/cycle-20261228/backup/OWNER-DECISION.md at [REV], until 30 June 2027 or until an endpoint is qualified. This sets aside my decision of 5 December for that class only; streamanator stays refused. I know that my workstation can make the gate say PASS. I make each gate call myself and keep the transcript. This approves no merge, no sitting and no release."
OHC_F2='F2: After F1, I approve merging the verifier change at commit [REVIEWED COMMIT], which Astra reviewed on [DATE] with the result [RESULT]. This approves no sitting and no release.'
# the sitting statement: PROPOSED wording (C8 r5); it is the owner's to accept or change (a change is a new SREV4)
OHC_S="S: I name the sitting on [DATE] for the class 'owner-held copy' of F1: CAND [REV], successor scripts at SREV4 [REV] with manifest [SHA]. Preparation a: production's Phases 0 to 4 were done on [DATE]. Preparation b: in the same session as Phase 3, on [DATE], the 03:10 pull was switched to the new directory, and on [DATE] a new dump had arrived. Preparation c: production's administration key was removed from streamanator and replaced on [DATE]. Preparation d: on [DATE] the archives reported healthy, the newest workstation copy was of [DATE], and a decryption check passed on [DATE]. I read on production that its scheduled weekly restore last succeeded on [DATE]. Nothing on streamanator reaches my workstation: no shared folder, no login, no backup made by it. The disk that will hold the copy is inside my workstation. I will make each gate call myself, keep the transcript and keep the copy until row N has passed, and then delete it, at the latest on [DATE]. This approves no merge, no other sitting and no release."
ohc_ready() { # sets OW on refusal, OP_SHA on success
  local m k v line n=0 re=$'^100644 blob ([0-9a-f]{40,64})\t' x rec=ohc-sitting-$SD.txt; local -A P5=()
  TODAY=$(date -u -d "@$(($(date -u +%s) + 39600))" +%F)   # Melbourne's date at +11:00: the latest it can be (Git Bash has no time zone data)
  # the policy file: the exact keys and values the reviewed wrapper takes; the wrapper judges them again in the gate call
  m=$(git -C "$CK" ls-tree --full-tree HEAD -- "$R9/offhost/OWNER-HELD-COPY" 2> /dev/null); [ -n "$m" ] || { OW="$R9/offhost/OWNER-HELD-COPY is absent at CK HEAD: no owner-held-copy policy"; return 1; }
  [[ $m =~ $re ]] || { OW="OWNER-HELD-COPY is not a regular file"; return 1; }
  m=${BASH_REMATCH[1]}; [ "$(git -C "$CK" cat-file blob "$m" | tr -d '\n -~' | wc -c | tr -dc 0-9)" = 0 ] || { OW="OWNER-HELD-COPY is not plain ASCII with LF line ends"; return 1; }
  while IFS= read -r line; do
    [[ -n $line && $line != '#'* ]] || continue
    [[ $line =~ ^([a-z0-9-]{1,40})=([!-~]{1,200})$ ]] || { OW="OWNER-HELD-COPY: malformed line"; return 1; }
    k=${BASH_REMATCH[1]}; [ -z "${P5[$k]+x}" ] || { OW="OWNER-HELD-COPY: key $k appears twice"; return 1; }
    P5[$k]=${BASH_REMATCH[2]}; n=$((n + 1))
  done < <(git -C "$CK" cat-file blob "$m")
  for k in format=afldb-owner-held-copy-v1 endpoint=owner-held-copy independent-storage=yes independent-administration=no workstation-inbound=none "record-file=records/$rec" "sitting=$SD"; do
    [ "${P5[${k%%=*}]:-none}" = "${k#*=}" ] || { OW="OWNER-HELD-COPY: ${k%%=*}=${P5[${k%%=*}]:-none}, need ${k#*=}"; return 1; }; done
  for k in accepted-on policy-expires prod-restore-on; do isdate "${P5[$k]:-}" || { OW="OWNER-HELD-COPY: $k= is not a date"; return 1; }; done
  [ "$n" = 11 ] && [ -n "${P5[record-sha256]:-}" ] || { OW="OWNER-HELD-COPY: $n keys, need exactly the eleven of the format"; return 1; }
  [ "${P5[record-sha256]}" = "$(blobsha HEAD "$R9/offhost/records/$rec")" ] || { OW="OWNER-HELD-COPY: record-sha256 is not the sha256 of records/$rec at CK HEAD (changed after it was signed, or absent)"; return 1; }
  [[ ! ${P5[policy-expires]} > $R1_CLASS_END ]] || { OW="OWNER-HELD-COPY: policy-expires=${P5[policy-expires]} is after $R1_CLASS_END, the end of the class"; return 1; }
  [[ ! $(day "$SD" +1) > ${P5[policy-expires]} ]] || { OW="OWNER-HELD-COPY expires on ${P5[policy-expires]}, before row N of $SD"; return 1; }
  [[ ! ${P5[accepted-on]} > $SD && ! ${P5[accepted-on]} > $TODAY ]] || { OW="OWNER-HELD-COPY: accepted-on=${P5[accepted-on]} is after the sitting or in the future"; return 1; }
  [[ ! $(date -u -d "@$(($(date -u +%s) + 36000))" +%F) > $(day "$SD" +1) ]] || { OW="the policy covered the sitting $SD and the next day only: it has expired"; return 1; }
  # E and F1: the statements, and the class text they name
  ohc_stmt ohc-E.txt "$OHC_E" || return 1
  [ "$(classtext "${OF[0]}")" = "$R1_CLASS_SHA" ] || { OW="records/ohc-E.txt names ${OF[0]:0:12}, whose OWNER-DECISION.md does not hold the pinned policy and class text"; return 1; }
  [ "$(blobsha "${OF[0]}" "$AP")" = "${OF[2]}" ] || { OW="records/ohc-E.txt: SHA-256 ${OF[2]:0:12} is not the approval paper at ${OF[0]:0:12}"; return 1; }
  [[ ! ${OF[1]} > ${P5[accepted-on]} ]] || { OW="records/ohc-E.txt: the seven nights were accepted on ${OF[1]}, after accepted-on=${P5[accepted-on]}"; return 1; }
  ohc_stmt ohc-F1.txt "$OHC_F1" || return 1
  [ "$(classtext "${OF[0]}")" = "$R1_CLASS_SHA" ] || { OW="records/ohc-F1.txt names ${OF[0]:0:12}, whose OWNER-DECISION.md does not hold the pinned policy and class text"; return 1; }
  # F2: the reviewed verifier is the one at CK HEAD
  ohc_stmt ohc-F2.txt "$OHC_F2" || return 1
  [ "${OF[2]}" = PASS ] || { OW="records/ohc-F2.txt: the review result is ${OF[2]}, not PASS"; return 1; }
  [[ ! ${OF[1]} > $SD ]] || { OW="records/ohc-F2.txt: reviewed on ${OF[1]}, after the sitting"; return 1; }
  git -C "$CK" cat-file -e "${OF[0]}^{commit}" 2> /dev/null || { OW="records/ohc-F2.txt: ${OF[0]:0:12} is not a commit in $CK"; return 1; }
  for x in "$R7/verify" "$R9/accept"; do k=$(git -C "$CK" rev-parse --verify --quiet "${OF[0]}:$x"); v=$(git -C "$CK" rev-parse --verify --quiet "HEAD:$x")
    [ -n "$k" ] && [ "$k" = "$v" ] || { OW="records/ohc-F2.txt: $x at the reviewed commit ${OF[0]:0:12} is not byte-identical to CK HEAD's: a changed verifier needs a new review and a new F2"; return 1; }; done
  # the sitting statement: identities, preparations a-d and the weekly restore
  ohc_stmt "$rec" "$OHC_S" "$(day "$SD" +3)" "$SD" || return 1
  [ "${OF[0]}" = "$SD" ] && [ "${OF[1]}" = "$CAND" ] && [ "${OF[2]}" = "$SREV" ] && [ "${OF[3]}" = "$MAN" ] || { OW="records/$rec names another sitting, CAND, SREV4 or manifest (${OF[0]}, ${OF[1]:0:12}, ${OF[2]:0:12}, ${OF[3]:0:12})"; return 1; }
  local p4=${OF[4]} sw=${OF[5]} nd=${OF[6]} key=${OF[7]} hl=${OF[8]} cp=${OF[9]} dc=${OF[10]} wr=${OF[11]} del=${OF[12]}
  [[ ! $p4 > $SD && ! $sw > $p4 ]] || { OW="preparation a/b: Phase 3 on $sw and Phase 4 on $p4 are not in order before the sitting"; return 1; }
  [ "$nd" = "$(day "$sw" +1)" ] && [[ ! $nd > $SD ]] || { OW="preparation b: the new dump of $nd is not that of the morning after the switch on $sw, at the latest the sitting day"; return 1; }
  [[ $key < $SD ]] || { OW="preparation c: the administration key was replaced on $key, not before the sitting's dump was made"; return 1; }
  [[ ! $hl > $SD && ! $cp > $hl && ! $cp < $(day "$SD" -3) ]] || { OW="preparation d: the newest workstation copy ($cp, read on $hl) is more than 3 days older than the sitting, or the dates are out of order"; return 1; }
  [[ ! $dc > $SD && ! $dc < $(day "$SD" -7) ]] || { OW="preparation d: the decryption check of $dc is not within the 7 days before the sitting"; return 1; }
  [ "$wr" = "${P5[prod-restore-on]}" ] && [[ ! $wr > $SD && ! $wr < $(day "$SD" -9) ]] || { OW="condition 8: the weekly restore of $wr is not within the 9 days before the sitting, or is not the policy's prod-restore-on=${P5[prod-restore-on]}"; return 1; }
  [ "$del" = "$(day "$SD" +3)" ] || { OW="condition 7: the copy's last day is $del, not $(day "$SD" +3) (the sitting + 3 days)"; return 1; }
  OP_SHA=$(blobsha HEAD "$R9/offhost/OWNER-HELD-COPY")
}
hasq=0; hasc=0
[ -z "$(git -C "$CK" ls-tree --full-tree HEAD -- "$R9/offhost/QUALIFIED-ENDPOINT" 2> /dev/null)" ] || hasq=1
[ -z "$(git -C "$CK" ls-tree --full-tree HEAD -- "$R9/offhost/OWNER-HELD-COPY" 2> /dev/null)" ] || hasc=1
if [ $hasq$hasc = 11 ]; then pend endpoint "QUALIFIED-ENDPOINT and OWNER-HELD-COPY are both committed in $R9/offhost at CK HEAD: exactly one class may exist (a qualified endpoint ends the owner-held-copy class)"
elif [ "$BC" = qualified-endpoint ]; then
  if [ $hasq = 1 ]; then ok endpoint "pin present: $R9/offhost/QUALIFIED-ENDPOINT is committed at CK HEAD (whether it is qualified is judged by G0 at row 1, not here)"
  else pend endpoint "$R9/offhost/QUALIFIED-ENDPOINT is absent at CK HEAD: G0 answers qualification=none (owner qualification act, QUALIFY-OFFHOST.md)$([ $hasc = 0 ] || echo "; an owner-held-copy policy is committed, but this run was asked for class qualified-endpoint")"; fi
elif [ $hasq = 1 ]; then pend endpoint "class owner-held-copy was asked for, but a qualified endpoint is committed at CK HEAD: the class has ended"
elif [ "$SD_OK" != 1 ]; then pend endpoint "no owner-held-copy policy can be checked without a sitting date"
elif ohc_ready; then ok endpoint "class owner-held-copy: policy and the statements E, F1, F2 and S for $SD are complete and agree (endpoint=owner-held-copy independent-storage=yes independent-administration=no; NOT a qualified endpoint; who wrote the statements is not proved here; the copy is judged by G0 at rows 1 and N) policy-sha256=$OP_SHA"
else pend endpoint "class owner-held-copy: $OW"; fi

# 6. the G0 gate date (the reviewed verify packet at CK HEAD; the installed copy is the owner's reinstall)
g0re=$(git -C "$CK" show "HEAD:$R7/verify/bundle/g0-core.sh" 2> /dev/null | sed -n 's/^DAY=\${1:-}; \[\[ \$DAY =~ \(\^[^ ]*\$\) \]\].*$/\1/p' | head -n 1)
wre=$(git -C "$CK" show "HEAD:$R7/verify/afldb-verify-call.sh" 2> /dev/null | sed -n 's/^ *\[ \$# = 1 \] && \[\[ \$1 =~ \(\^[^ ]*\$\) \]\] || usage; D=\$1$/\1/p' | head -n 1)
if [ -z "$g0re" ] || [ -z "$wre" ]; then pend g0-date "cannot read the G0 date rule at CK HEAD (g0-core.sh / afldb-verify-call.sh changed shape): review by hand"
elif [ "$SD_OK" != 1 ]; then pend g0-date "the verify packet accepts only $g0re (core) and $wre (wrapper); no sitting date to test"
else ND=$(date -u -d "$SD + 1 day" +%F)
  if [[ $SD =~ $g0re && $ND =~ $g0re && $SD =~ $wre && $ND =~ $wre ]]; then ok g0-date "the reviewed G0 core and wrapper accept $SD and the next-morning $ND (the installed copy must be the reinstalled one)"
  else pend g0-date "the reviewed G0 core ($g0re) and wrapper ($wre) do not accept both $SD and $ND: re-date the verify packet, review, owner reinstall (RUNBOOK section 5 item 2)"; fi; fi

# 7. no unclosed next-morning cycle on this workstation
NMK=$HOME/afldb-r9-accept/.r1-next-morning
if [ -e "$NMK" ] || [ -L "$NMK" ]; then pend next-morning "$NMK exists ($(sed -n "s/^sitting=//p" "$NMK" 2> /dev/null | head -n 1)): run that cycle's row N step (6) close first (owner)"
else ok next-morning "no unclosed next-morning marker under $HOME"; fi

# 8. C8 (fix A-prime): the excluded migration and the refs row 5a's bracket will see. PREP = CK's HEAD (section 0a verified HEAD = main
#    = the tag; before the tag move, run this at the commit the tag will name)
if ! XO=$(r1_excluded "$CK" "$CAND" "$H"); then printf '%s\n' "$XO" | sed 's/^/  /'
  pend refs "CAND..HEAD ${H:0:12} is not exactly the pinned exclusion A $R1_X_NAME (above): no migration may merge to main between C8 and row N without a new reviewed revision"
elif ! RO=$(r1_refscan "$CK" "$CAND" "$H"); then printf '%s\n' "$RO" | sed 's/^/  /'
  pend refs "the A-prime bracket's widened collision set would make row 5a STOP (above; review RR3 MED-2): delete or advance each named ref on origin, then git fetch --prune origin and repeat"
else ok refs "$(sed -n 's/^PASS //p' <<< "$XO"); $RO"; fi

if [ ${#P[@]} = 0 ]; then echo "READY RESULT PASS: every mandatory packet input is present; continue with row 1"; exit 0; fi
echo "READY RESULT STOP: ${#P[@]} input(s) pending (${P[*]}): do not run row 1 or any later row; nothing was contacted or changed"; exit 1
