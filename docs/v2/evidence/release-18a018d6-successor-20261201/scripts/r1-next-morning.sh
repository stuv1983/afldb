#!/usr/bin/env bash
# C8 r11 FORM (1 Jan 2027; answers to review part 4; engineering only: nothing is approved by it; UNDATED; PREPARED, NOT RUN): predecessor this file at SREV4 e22ab23a. Changes: AEST or AEDT must be right for the date, and times are compared as instants, also in the repeated hour (R10-04).
# C8 r10 FORM (31 Dec 2026; answers to review part 3; engineering only: nothing is approved by it; UNDATED; PREPARED, NOT RUN): predecessor this file at SREV4 e8ca2ffb. Changes: pause-close takes only od16-state's complete line (ran= is needed), every time in it must exist, and no run may lie in the future (R9-08).
# C8 r9 FORM (31 Dec 2026; answers to review part 2; engineering only: nothing is approved by it; UNDATED; PREPARED, NOT RUN): predecessor this file at SREV4 7245b1bc. Changes: a failed update no longer closes the pause (R8-01): pause-close needs a future run, pause-close-failed a second failure and a decision; decide-by gives the last moment of a decision (R8-05).
# C8 r6 FORM (30 Dec 2026; answers to review part 1; engineering only: nothing is approved by it; UNDATED; PREPARED, NOT RUN): predecessor this file at SREV4 06fcb8f0. Changes: modes pause-open, pause-close and pause-check keep a record of the paused droplet-agent timer on the workstation; preserve refuses while it is open (A09).
# r1-next-morning.sh (D4 amended, 2 Dec 2026, re-pin r2, Astra r1; NEW member; PREPARED, NOT RUN, NOT APPROVED). RUNBOOK section 4 row N: the next-morning
# CAND-M RE-PIN FORM (22 Dec 2026; owner decision D-R1b: CAND 3439bb3f replaces 24a21815; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 0da4fe66. Changes: no CAND literal in this file, so no code change; this line only records the re-pin.
# C8 r5 OPTION-4 FORM (30 Dec 2026; engineering only; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 f60ee471. Changes: classify reads the
# wrapper's outcome= field and never a reason text, ends with one NEXT-MORNING OUTCOME line, and binds the morning to the class, policy and dump of the sitting; preserve records them.
# backup acceptance, required whenever P2 ran (P2 changes the checkout's tools/maintenance/scheduled-backup.sh, which the nightly
# backup units run). WORKSTATION (Git Bash), local files only: it contacts no host and changes nothing on production.
# It keeps the owner's G0 path byte-for-byte (OWNER-PROCEDURE section A blocks; no installed bundle is touched) and adds three
# workstation steps around it:
#   preserve <SITTING_DATE>  BEFORE the morning's 4.4 (Astra r1: SITTING_DATE must be the SITTING_DATE literal of the staged
#                            r1-p2-ff.sh beside this script, else STOP, exit 2, nothing moved): moves the sitting's evidence directory ~/afldb-r9-accept (AC, ws-vars) to
#                            ~/afldb-r9-accept-sitting-<SITTING_DATE> (refused if that exists: never overwritten, never merged), then
#                            makes a NEW empty AC holding only the marker .r1-next-morning (the move time). So the sitting's 4.4, 4.5,
#                            4.6, gate and acceptance files are kept as they were, and nothing from the sitting can be re-used.
#   check                    AFTER 4.4, 4.5, 4.5a and ws-4.6, BEFORE the gate call: afldb-r9-4.4.txt, -4.5.txt and -4.6.txt must be in
#                            the new AC, newer than the marker, not byte-equal to the preserved sitting copies, 4.4 and 4.5 starting
#                            with BOOT-ID and ACCESS-EPOCH lines. Otherwise: EVIDENCE STOP (stale or missing OWNER evidence; repeat
#                            4.4-4.6; NOT a backup failure).
#   classify <NEXT_DATE>     AFTER ws-gate-g0 (G0DATE=<NEXT_DATE>) and ws-accept. Astra r1 (MED 2): NEXT_DATE must be the next
#                            calendar date after the marker's sitting= date (derived here, month and year ends included), else STOP,
#                            exit 2, nothing classified. Then one verdict line that separates
#                              PASS            GATE ACCEPT RELEASE-G0 GO transport=production carrying checker-rev=,
#                                              authority-record= and wrapper-packet= (OWNER-PROCEDURE ws-accept), exit 0, AND g0.txt
#                                              has exactly one line beginning "OWNER VERDICT " (as the checker requires), an "OWNER
#                                              VERDICT G0 PASS transport=production" line with exactly one date= field equal to
#                                              NEXT_DATE and g0a-at= equal to the GO line's verdict-at=: the first sealed backup
#                                              under CAND's script is accepted;
#                              WRONG-DATE      that GO, but its verdict date= is another day: not an acceptance, not a failure (owner);
#                              (a GO whose verdict line or date= is missing or ambiguous is EVIDENCE: repeat the gate);
#                              BACKUP FAILURE  the G0 core reports a failed backup check (a FAIL line of the sealed origin, PID 1's
#                                              Result=, the FAILED marker or arm's state; or G0 PROD RESULT FAIL) AND the wrapper's own
#                                              verdict is OWNER VERDICT G0 STOP "the production verifier answered STOP": an incident
#                                              for AFLDB-ISSUE-352 before any further sitting;
#                              BLOCKED         the gate never judged the backup: the installed G0 refuses the date (not re-dated) or no
#                                              off-host endpoint is qualified (RUNBOOK section 5 items 2 and 3);
#                              EVIDENCE        NO-GO only on owner-evidence parts (owner-checks, reverify, version, fresh, access,
#                                              confirm, wrapper, pin, authority): stale or missing owner evidence; repeat 4.4-4.6 and
#                                              the gate; NOT a backup failure;
#                              UNCLASSIFIED    anything else: the owner reads g0.txt and accept.txt (treated as a possible incident).
#                            C8 r5: classify's LAST line is one machine-readable word, NEXT-MORNING OUTCOME <word>: PASS (exit 0, and only
#                            then); FAIL (a verifier judged the backup or its copy and answered no); STOP (refused before judging, or
#                            the owner must decide); NOT-JUDGED (nobody judged it: never a success); MISSING-EVIDENCE;
#                            INVALID-EVIDENCE; EXECUTION-FAILURE (a call or tool did not answer). A PASS also needs: g0.exit 0,
#                            outcome=pass, the class and policy or pin digest of the sitting (marker), a dump that is not the
#                            sitting's, and for the class owner-held-copy the checker's own class label on the GO line. So the sitting's
#                            evidence, or another class than the sitting's, is never this morning's.
#   close <NEXT_DATE>        LAST, whatever classify said (re-pin r2, independent review R2-002): moves the morning's AC, marker
#                            included, to ~/afldb-r9-accept-morning-<NEXT_DATE> (refused if that exists), leaving NO AC. Astra r1:
#                            NEXT_DATE must be the same derived date as classify's (else STOP, exit 2, AC and marker left in place). So a later
#                            sitting starts a fresh AC, its row 1 cannot overwrite this morning's record, and its own next morning
#                            cannot be judged against this cycle's marker. r1-ready.sh (row 0) STOPs while an unclosed marker exists.
#   pause-open, pause-close, pause-check   (C8 r6) the outstanding-pause record of RUNBOOK section 4c; preserve refuses while one is open
# Usage: bash "$SUCC4/r1-next-morning.sh" preserve <SITTING_DATE> | check | classify <NEXT_DATE> | close <NEXT_DATE>
set -uo pipefail; export LC_ALL=C
AC=$HOME/afldb-r9-accept; MK=$AC/.r1-next-morning
isdate() { [[ $1 =~ ^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$ ]] && [ "$(date -u -d "$1" +%F 2> /dev/null)" = "$1" ]; }
mk() { sed -n "s/^$1=//p" "$MK" 2> /dev/null | head -n 1; }
nextday() { date -u -d "$1 + 1 day" +%F 2> /dev/null; }   # the next calendar date (month and year ends included)
morning() { # NEXT_DATE MODE: sets SDM (the marker's sitting date) and DND (its next calendar date); 0 only when NEXT_DATE is DND
  SDM=$(mk sitting); DND=
  isdate "$SDM" && DND=$(nextday "$SDM") && isdate "$DND" || { echo "STOP marker $MK names no valid sitting date (${SDM:-none}), so the next morning cannot be derived; nothing was $3"; return 1; }
  [ "$1" = "$DND" ] || { echo "STOP $2 $1: the next morning of the preserved sitting $SDM (marker $MK) is $DND, and $2 takes exactly that date (the gate's G0DATE); nothing was $3"; return 1; }
}
LAB='endpoint=owner-held-copy independent-storage=yes independent-administration=no'
# g0line <g0.txt>: from the ONE line beginning "OWNER VERDICT G0": Z_V (PASS or STOP), Z_OUT (outcome=), Z_CL (class), Z_Q (policy or pin sha256), Z_DUMP, Z_SHA.
# The fields that decide stand at the END of the line, after every quoted reason, so no reason text can supply them. 1 if it is not such a line.
g0line() {
  local l re="^OWNER VERDICT G0 (PASS|STOP) transport=([a-z-]+) (.*) outcome=([a-z-]+)( $LAB)? qualification=([A-Za-z-]+) qual-sha256=([0-9a-f]{64}|none)\$"
  Z_V=; Z_TR=; Z_OUT=; Z_CL=; Z_Q=; Z_DUMP=; Z_SHA=
  l=$(grep -E '^OWNER VERDICT ' "$1" 2> /dev/null); [ "$(grep -c . <<< "$l")" = 1 ] && [[ $l =~ $re ]] || return 1
  Z_V=${BASH_REMATCH[1]}; Z_TR=${BASH_REMATCH[2]}; Z_OUT=${BASH_REMATCH[4]}; Z_Q=${BASH_REMATCH[7]}
  case "${BASH_REMATCH[5]:+L}${BASH_REMATCH[6]}" in pinned) Z_CL=qualified-endpoint;; Lowner-held-copy) Z_CL=owner-held-copy;; none) Z_CL=none;; *) Z_CL=refused;; esac
  [[ $l =~ \ dump=([A-Za-z0-9._-]+)\ sha256=([0-9a-f]{64})\  ]] && { Z_DUMP=${BASH_REMATCH[1]}; Z_SHA=${BASH_REMATCH[2]}; }
  return 0
}
fin() { echo "NEXT-MORNING OUTCOME $1"; [ "$1" = PASS ] && exit 0; exit 1; }   # classify's last line
MODE=${1:-}
# C8 r6 (review A09): the pause of droplet-agent-update.timer (OD-16) leaves a file on THIS workstation from before the pause until the closing check has seen
# a next run in the future. A cut session cannot remove it; row 0 (r1-ready.sh), closure and row N stop while it is there. It contacts no host: the owner's own
# od16-state line is what closes it.
PO=$HOME/afldb-od16-pause-outstanding
case $MODE in
pause-open)
  SD=${2:-}; isdate "$SD" || { echo "STOP usage: pause-open <SITTING_DATE YYYY-MM-DD>"; exit 2; }
  (set -o noclobber; printf 'sitting=%s opened=%s\n' "$SD" "$(date -u +%FT%TZ)" > "$PO") 2> /dev/null || { echo "STOP $PO exists already, or cannot be written: an earlier pause was never closed (RUNBOOK section 4c steps 5 and 6)"; exit 1; }
  echo "PAUSE OUTSTANDING $PO: now od16-pause (row 0p)";;
pause-close|pause-close-failed)
  # C8 r9 (review R8-01): two separate facts. The SCHEDULE: only a next run in the future closes a pause. The last RUN: a failed one is written down and keeps the pause
  # outstanding until a later run ended well, or a later run failed too and the owner closes it by an own decision with that line. Everything stays in one file until one rename.
  DEC=; if [ "$MODE" = pause-close-failed ]; then DEC=${2:-}; [[ $DEC =~ ^[A-Za-z0-9-]{4,64}$ ]] || { echo "STOP usage: pause-close-failed <DECISION> '<the OD16 line>'"; exit 2; }; shift; fi
  L=${2:-}; [ -f "$PO" ] && [ ! -L "$PO" ] || { echo "STOP there is no outstanding pause ($PO)"; exit 1; }
  NOWE=$(date +%s); ts='([A-Z][a-z]{2} 20[0-9]{2}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2} AE[DS]T)'
  no() { echo "PAUSE STOP $1: '${L:0:160}'. The pause stays outstanding: RUNBOOK section 4c steps 5 and 6"; exit 1; }
  # C8 r10 (review R9-08): only od16-state's complete line counts, with ran= in it, and every time in it must exist in the calendar of that zone
  # C8 r11 (review R10-04): the instant of 'Thu 2026-12-31 07:00:00 AEDT'. The label gives the offset, and the instant, written again in that zone, must be the same text: so a wrong
  # weekday, a day or an hour that does not exist and a label of the other season all fail, and the two passes of the repeated hour are two instants
  inst() { local o e; case ${1##* } in AEST) o=+1000;; AEDT) o=+1100;; *) return 1;; esac
    e=$(LC_ALL=C date -d "${1:4:19} $o" +%s 2> /dev/null) && [ "$(TZ=AEST-10AEDT,M10.1.0/2,M4.1.0/3 LC_ALL=C date -d "@$e" '+%a %F %T %Z')" = "$1" ] && printf '%s\n' "$e"; }
  F0=$(sed -n 's/^failed ran=\(.*\) next=.* seen=.*/\1/p' "$PO" | head -n 1); N0=$(sed -n 's/^failed ran=.* next=\(.*\) seen=.*/\1/p' "$PO" | head -n 1); F0E=; N0E=
  if grep -q '^failed' "$PO"; then F0E=$(inst "$F0") && N0E=$(inst "$N0") || no "the recorded failure in $PO cannot be read"; fi
  re1="^OD16 RUNNING next=$ts ran=(never|$ts)\$"; re2="^OD16 FAILED next=$ts ran=$ts\$"
  if [[ $L =~ $re1 ]]; then NX=${BASH_REMATCH[1]}; RAN=${BASH_REMATCH[2]}
    NXE=$(inst "$NX") && { [ "$RAN" = never ] && RANE=0 || RANE=$(inst "$RAN"); } || no "a time in it does not exist, or its AEST/AEDT is wrong for that date"
    [ "$NXE" -gt "$NOWE" ] || no "the next run is not in the future"
    [ "$RANE" -le "$NOWE" ] || no "the last run lies in the future"
    [ -z "$F0E" ] || [ "$RANE" -gt "$F0E" ] || no "an update failed at $F0 and no later run is shown (ran=)"
    [ -z "$DEC" ] || no "the timer runs and its last update did not fail: use pause-close"; W=running
  elif [[ $L =~ $re2 ]]; then NX=${BASH_REMATCH[1]}; RAN=${BASH_REMATCH[2]}
    NXE=$(inst "$NX") && RANE=$(inst "$RAN") || no "a time in it does not exist, or its AEST/AEDT is wrong for that date"
    [ "$NXE" -gt "$NOWE" ] || no "the next run is not in the future"
    [ "$RANE" -le "$NOWE" ] || no "the failed run lies in the future"
    if [ -z "$F0E" ]; then
      printf 'failed ran=%s next=%s seen=%s\n' "$RAN" "$NX" "$(date -u +%FT%TZ)" >> "$PO" || { echo "STOP cannot write $PO"; exit 1; }
      echo "PAUSE OUTSTANDING the timer has a next run, $NX, but the update of $RAN failed. Repeat od16-state and pause-close after that run"; exit 1; fi
    [ "$RANE" -gt "$F0E" ] && [ "$N0E" -le "$NOWE" ] || no "no later run than the failed one of $F0 has been seen yet (it is due $N0)"
    [ -n "$DEC" ] || no "a later run ($RAN) failed too: reading the update log and closing it is the owner's decision (pause-close-failed <DECISION>)"
    W="failed-twice decision=$DEC first=$F0 second=$RAN"
  else no "this is not od16-state's line for a timer with a next run"; fi
  D=$PO.closed-$(date -u +%Y%m%dT%H%M%SZ); [ ! -e "$D" ] && printf 'closed=%s as=%s line=%s\n' "$(date -u +%FT%TZ)" "$W" "$L" >> "$PO" && mv -T -- "$PO" "$D" || { echo "STOP cannot write $PO or rename it to $D: the pause stays outstanding"; exit 1; }
  echo "PAUSE CLOSED $D ($W)";;
decide-by)   # C8 r9 (review R8-05): how long a failed or missing check of rows 10 to 15 may stay undecided. All times Australia/Melbourne, YYYY-MM-DD HH:MM
  Zm=AEST-10AEDT,M10.1.0/2,M4.1.0/3; ep() { [[ $1 =~ ^20[0-9]{2}-[0-9]{2}-[0-9]{2}\ [0-9]{2}:[0-9]{2}$ ]] && [ "$(TZ=$Zm date -d "$1" '+%F %H:%M' 2> /dev/null)" = "$1" ] && TZ=$Zm date -d "$1" +%s; }
  FA=$(ep "${2:-}") && WE=$(ep "${3:-}") && { [ -z "${4:-}" ] || HD=$(ep "$4"); } || { echo "STOP usage: decide-by '<FAILED OR MISSED AT>' '<WINDOW END>' ['<EARLIER HARD DEADLINE>'], each YYYY-MM-DD HH:MM Australia/Melbourne"; exit 2; }
  NOWE=$(date +%s); [ "$FA" -le "$NOWE" ] || { echo "STOP the failure lies in the future: ${2}"; exit 2; }
  BY=$((FA + 1800)); WHY="30 minutes after the failure"
  [ $((WE - 900)) -ge "$BY" ] || { BY=$((WE - 900)); WHY="the latest safe start of a rollback, 15 minutes before the window ends"; }
  [ -z "${HD:-}" ] || [ "$HD" -ge "$BY" ] || { BY=$HD; WHY="the earlier hard deadline given"; }
  BL=$(TZ=$Zm date -d "@$BY" '+%F %H:%M')
  if [ "$NOWE" -lt "$BY" ]; then echo "DECIDE BY $BL ($WHY): $(( (BY - NOWE) / 60 )) minute(s) left. A repeat of the row does not move this time"; exit 0; fi
  echo "DECIDE NOW: $BL has passed ($WHY). No further investigation and no repeat: row Rg, then row R at once, unless the owner has already written why the new release stays"; exit 3;;
pause-check)
  [ ! -e "$PO" ] && [ ! -L "$PO" ] || { echo "PAUSE ESCALATE droplet-agent-update.timer was paused and never shown running again: $(head -n 1 "$PO" 2> /dev/null). The owner does steps 5 and 6 of RUNBOOK section 4c now; row N does not start before that"; exit 1; }
  echo "PAUSE NONE no pause is outstanding on this workstation";;
preserve)
  bash "$0" pause-check || exit 1
  SD=${2:-}; isdate "$SD" || { echo "STOP usage: preserve <SITTING_DATE YYYY-MM-DD>"; exit 2; }
  # Astra r1 MED 2: the marker's sitting date is bound to the packet, not only typed: it must be the SITTING_DATE literal of the
  # staged r1-p2-ff.sh beside this script (the P2 that ran), so the next morning derived from it is the first one after P2.
  LS=$(sed -n "s/^SITTING_DATE='\([^']*\)'.*\$/\1/p" "$(dirname "$0")/r1-p2-ff.sh" 2> /dev/null)
  [ "$(grep -c . <<< "$LS")" = 1 ] && [ "$LS" = "$SD" ] || { echo "STOP $SD is not the staged packet's sitting date (r1-p2-ff.sh beside this script has SITTING_DATE '${LS:-unreadable}'): preserve takes exactly the sitting at which P2 ran; nothing was moved"; exit 2; }
  DEST=$HOME/afldb-r9-accept-sitting-$SD
  [ -d "$AC" ] && [ ! -L "$AC" ] || { echo "STOP $AC is not a directory: there is no sitting evidence to preserve (owner); nothing was moved"; exit 1; }
  [ ! -e "$MK" ] || { echo "STOP $AC already holds a next-morning marker (sitting $(mk sitting), preserved at $(mk at)): preserve runs once per morning; if that is an earlier cycle, its row N step (6) close was not run (owner); nothing was moved"; exit 1; }
  [ ! -e "$DEST" ] && [ ! -L "$DEST" ] || { echo "STOP $DEST already exists: the sitting's evidence is never overwritten or merged; nothing was moved"; exit 1; }
  Z_CLASS=unknown; Z_Q=none; Z_DUMP=none; Z_SHA=none   # C8 r5: what the sitting's own G0 PASS was judged under
  if g0line "$AC/g0.txt" && [ "$Z_V" = PASS ] && [ "$Z_TR" = production ] && [ "$Z_OUT" = pass ] && [[ $Z_CL =~ ^(qualified-endpoint|owner-held-copy)$ && $Z_Q != none && -n $Z_DUMP ]]; then Z_CLASS=$Z_CL; else Z_Q=none; Z_DUMP=none; Z_SHA=none; fi
  mv -T -- "$AC" "$DEST" || { echo "STOP cannot move $AC to $DEST; check both by hand"; exit 1; }
  mkdir -- "$AC" || { echo "STOP the sitting evidence is at $DEST, but a new $AC cannot be made"; exit 1; }
  printf 'sitting=%s\npreserved=%s\nat=%s\nclass=%s\nqual-sha256=%s\ndump=%s\nsha256=%s\n' "$SD" "$DEST" "$(date -u +%s)" "$Z_CLASS" "$Z_Q" "$Z_DUMP" "$Z_SHA" > "$MK" || { echo "STOP cannot write $MK"; exit 1; }
  echo "NEXT-MORNING PRESERVED $DEST ($(find "$DEST" -maxdepth 1 -type f | wc -l) files, kept unchanged):"
  (cd "$DEST" && find . -maxdepth 1 -type f -printf '%f\n' | sort | while read -r f; do printf '  %s  %s\n' "$(sha256sum < "$f" | cut -c1-64)" "$f"; done)
  echo "NEXT-MORNING CLASS $Z_CLASS (policy or pin sha256 $Z_Q; the sitting's dump $Z_DUMP): this morning's gate must run under the same class and digest, on a new dump"
  [ "$Z_CLASS" != unknown ] || echo "WARNING the sitting's g0.txt holds no G0 PASS this script can read: classify cannot answer PASS this morning (owner: find the sitting's transcript)"
  echo "NEXT-MORNING NEW $AC (empty but for the marker): now 4.4, 4.5, 4.5a, ws-4.6, then check";;
check)
  [ -f "$MK" ] || { echo "NEXT-MORNING EVIDENCE STOP: no marker $MK (run preserve first): the evidence in $AC cannot be told from the sitting's; NOT a backup failure"; exit 1; }
  AT=$(mk at); DEST=$(mk preserved); [[ $AT =~ ^[0-9]{9,}$ ]] && [ -d "$DEST" ] || { echo "NEXT-MORNING EVIDENCE STOP: marker $MK is malformed or the preserved directory is gone"; exit 1; }
  bad=()
  for n in afldb-r9-4.4.txt afldb-r9-4.5.txt afldb-r9-4.6.txt; do
    f=$AC/$n
    if [ ! -s "$f" ]; then bad+=("$n MISSING"); continue; fi
    [ "$(stat -c %Y "$f")" -gt "$AT" ] || { bad+=("$n STALE (not newer than the preserve marker)"); continue; }
    if [ -f "$DEST/$n" ] && cmp -s "$f" "$DEST/$n"; then bad+=("$n STALE (byte-equal to the sitting's copy)"); continue; fi
    case $n in *4.4.txt|*4.5.txt)
      { sed -n 1p "$f" | grep -qE '^BOOT-ID [0-9a-f]{32}$' && sed -n 2p "$f" | grep -qE '^ACCESS-EPOCH [0-9a-f]{32}$'; } || bad+=("$n MALFORMED (no BOOT-ID / ACCESS-EPOCH first lines)");;
    esac
  done
  if [ ${#bad[@]} = 0 ]; then echo "NEXT-MORNING EVIDENCE FRESH: 4.4, 4.5 and 4.6 are this morning's (newer than the marker, unlike the sitting's copies): now ws-gate-g0 and ws-accept"; exit 0; fi
  printf '  %s\n' "${bad[@]}"
  echo "NEXT-MORNING EVIDENCE STOP: stale or missing OWNER evidence (${#bad[@]}): repeat 4.4, 4.5, 4.5a and ws-4.6 into $AC; this is NOT a backup failure"; exit 1;;
classify)
  ND=${2:-}; isdate "$ND" || { echo "STOP usage: classify <NEXT_DATE YYYY-MM-DD> (the G0DATE used)"; exit 2; }
  [ -f "$MK" ] || { echo "NEXT-MORNING RESULT UNCLASSIFIED: no marker $MK: these files cannot be told from the sitting's"; fin MISSING-EVIDENCE; }
  morning "$ND" classify classified || exit 2   # Astra r1 MED 2: the date is derived from the preserved sitting, never only typed
  [ ! -s "$AC/g0.txt" ] || [ "$(stat -c %Y "$AC/g0.txt")" -le "$(mk at)" ] || { [ -s "$AC/g0.exit" ] && [ "$(stat -c %Y "$AC/g0.exit")" -gt "$(mk at)" ]; } \
    || { echo "NEXT-MORNING RESULT EVIDENCE: $AC/g0.exit is missing or older than the marker: the G0 call was interrupted before it ended; repeat ws-gate-g0 and ws-accept; NOT a backup failure"; fin EXECUTION-FAILURE; }
  for n in g0.txt accept.txt accept.exit; do [ -s "$AC/$n" ] && [ "$(stat -c %Y "$AC/$n")" -gt "$(mk at)" ] || { echo "NEXT-MORNING RESULT EVIDENCE: $AC/$n is missing or older than the marker: run ws-gate-g0 and ws-accept this morning; NOT a backup failure"; fin MISSING-EVIDENCE; }; done
  GX=$(tr -dc 0-9 < "$AC/g0.exit"); g0line "$AC/g0.txt" || Z_OUT=
  G=$(cat "$AC/g0.txt"); A=$(cat "$AC/accept.txt"); AX=$(tr -dc 0-9 < "$AC/accept.exit")
  LAST=$(grep -E '^GATE ACCEPT ' <<< "$A" | tail -n 1)
  # Astra r1 MED 2: as the acceptance checker requires (afldb-gate-accept.sh (d)), g0.txt holds exactly one line that begins "OWNER
  # VERDICT " (the wrapper's own; relayed host copies are prefixed "[relayed, neutralised] "). For a PASS it must be the G0 PASS of
  # transport=production, with exactly one date= field (the date the gate judged) equal to ND, and its g0a-at= must equal the GO
  # line's verdict-at= (so g0.txt is the transcript the checker accepted, not one regenerated after ws-accept).
  VL=$(grep -E '^OWNER VERDICT ' <<< "$G"); VN=$(grep -c . <<< "$VL"); VD=$(grep -oE '(^| )date=[^ ]*' <<< "$VL" | sed 's/^ //'); GD=
  VA=$(grep -oE ' g0a-at=[^ ]+' <<< "$VL" | sed 's/^ g0a-at=//'); LA=$(grep -oE ' verdict-at=[^ ]+' <<< "$LAST" | sed 's/^ verdict-at=//')
  if [ "$VN" = 1 ] && [ "$(grep -c . <<< "$VD")" = 1 ] && [[ $VD =~ ^date=([0-9]{4}-[0-9]{2}-[0-9]{2})$ ]]; then GD=${BASH_REMATCH[1]}; fi
  if [ "$AX" = 0 ] && [[ $LAST == "GATE ACCEPT RELEASE-G0 GO transport=production "* && $LAST == *" checker-rev="* && $LAST == *" authority-record="* && $LAST == *" wrapper-packet="* ]]; then
    if [ -z "$GD" ] || [[ $VL != "OWNER VERDICT G0 PASS transport=production "* ]]; then
      echo "NEXT-MORNING RESULT EVIDENCE: the GO cannot be bound to $ND: g0.txt has $VN line(s) beginning 'OWNER VERDICT' with $(grep -c . <<< "$VD") date= field(s) (need exactly one, an OWNER VERDICT G0 PASS transport=production line with one date=); repeat ws-gate-g0 with G0DATE=$ND and ws-accept; NOT a backup failure, NOT an acceptance"; fin INVALID-EVIDENCE; fi
    if [ "$(grep -c . <<< "$VA")" != 1 ] || [ "$(grep -c . <<< "$LA")" != 1 ] || [ "$VA" != "$LA" ]; then
      echo "NEXT-MORNING RESULT EVIDENCE: g0.txt is not the verdict the checker accepted (g0a-at=${VA:-none}, the GO line's verdict-at=${LA:-none}); repeat ws-gate-g0 with G0DATE=$ND and ws-accept; NOT a backup failure, NOT an acceptance"; fin INVALID-EVIDENCE; fi
    if [ "$GD" != "$ND" ]; then
      echo "NEXT-MORNING RESULT WRONG-DATE: the gate accepted a G0 verdict for $GD, not $ND (the next morning of the sitting $SDM): NOT an acceptance of the first backup after P2 and NOT a backup failure; a G0 for $ND can run only on $ND: the owner decides"; fin STOP; fi
    # C8 r5: this morning's own machine-readable result, under the sitting's class and digest, on another dump
    bad=
    [ "$GX" = 0 ] || bad="$bad; g0.exit is ${GX:-empty}, not 0"
    [ "$Z_OUT" = pass ] || bad="$bad; the verdict line carries outcome=${Z_OUT:-none}, not outcome=pass"
    MC=$(mk class); MQ=$(mk qual-sha256); MS=$(mk sha256); MP=$(mk dump)
    [[ $MC =~ ^(qualified-endpoint|owner-held-copy)$ ]] || bad="$bad; the marker names no backup class of the sitting (${MC:-none})"
    [ "$Z_CL" = "$MC" ] && [ -n "$Z_Q" ] && [ "$Z_Q" = "$MQ" ] || bad="$bad; the class or digest (${Z_CL:-none} ${Z_Q:-none}) is not the sitting's (${MC:-none} ${MQ:-none})"
    [[ $Z_DUMP == "afldb_prod-${ND//-/}-"* ]] && [ -n "$Z_SHA" ] && [ "$Z_DUMP" != "$MP" ] && [ "$Z_SHA" != "$MS" ] || bad="$bad; the dump (${Z_DUMP:-none}) is not a new one of $ND"
    if [ "$Z_CL" = owner-held-copy ]; then [[ $LAST == *" $LAB owner-held-copy=$Z_Q" && $VL == *" offhost=none copy-sha256=$Z_SHA "* ]] || bad="$bad; the GO line does not end with the class label and this policy, or the copy's sha256 is not the dump's"
    else [[ $LAST != *owner-held-copy* ]] || bad="$bad; the GO line is one of the class owner-held-copy"; fi
    if [ -n "$bad" ]; then echo "NEXT-MORNING RESULT EVIDENCE: the GO is not this morning's under the sitting's terms${bad}; NOT a backup failure, NOT an acceptance (owner)"; fin INVALID-EVIDENCE; fi
    echo "NEXT-MORNING RESULT PASS: $LAST"
    if [ "$Z_CL" = owner-held-copy ]; then echo "  class owner-held-copy: the copy is on the owner's workstation; no endpoint is qualified ($LAB)"; fi
    echo "  the first sealed backup and its off-host copy after P2, for $ND (the next morning of the sitting $SDM; G0 verdict date=$GD), are accepted"; fin PASS; fi
  # The core's FAIL lines are relayed host text (afldb-verify-call.sh show() prints them unprefixed); they count only beside the
  # wrapper's own authenticated verdict that the production verifier answered STOP.
  BF=$(grep -E '^(FAIL (scheduled origin|afldb-backup\.service|FAILED marker|arm.s backup state)|G0 PROD RESULT FAIL)' <<< "$G")
  if [ -n "$BF" ] && grep -qE '^OWNER VERDICT G0 STOP .*reason="the production verifier answered STOP"' <<< "$G"; then printf '%s\n' "$BF" | sed 's/^/  /'
    echo "NEXT-MORNING RESULT BACKUP FAILURE: the G0 verdict for $ND reports a failed backup check: an incident for AFLDB-ISSUE-352 before any further sitting (owner)"; fin FAIL; fi
  # C8 r5: by outcome=, not by the words of the reason; without a verdict line only the two usage refusals (wrapper, installed core) count
  if [ "$Z_OUT" = not-judged ] || grep -qE '^(STOP usage: <YYYY-MM-DD Melbourne date|usage: afldb-verify-call\.sh )' <<< "$G"; then
    grep -E '^(STOP usage: |usage: afldb-verify-call|OWNER VERDICT G0 STOP )' <<< "$G" | head -n 3 | cut -c1-200 | sed 's/^/  /'
    echo "NEXT-MORNING RESULT BLOCKED: the gate did not judge the backup for $ND (G0 date not accepted by the installed bundle, or no qualified off-host endpoint; RUNBOOK section 5 items 2 and 3); NOT a backup failure, and NOT an acceptance"; fin NOT-JUDGED; fi
  WL=$(grep -E '^OWNER VERDICT G0 STOP ' <<< "$G" | head -n 1 | cut -c1-400)
  case "$Z_OUT $WL" in   # the endpoint's half: nothing the owner could put in place by hand
    missing-evidence*' step=G0b '*|invalid-evidence*' step=G0b '*) echo "  $WL"; echo "NEXT-MORNING RESULT EVIDENCE: the endpoint did not show a complete scheduled transfer for $ND: NOT an acceptance, and not to be repaired by hand: a possible incident for AFLDB-ISSUE-352 (owner)"; [ "$Z_OUT" = missing-evidence ] && fin MISSING-EVIDENCE; fin INVALID-EVIDENCE;;
  esac
  case $Z_OUT in
    missing-evidence) echo "  $WL"; echo "NEXT-MORNING RESULT EVIDENCE: the gate did not find the local copy for $ND: NOT an acceptance; put this morning's own dump in place and repeat ws-gate-g0 and ws-accept"; fin MISSING-EVIDENCE;;
    invalid-evidence) echo "  $WL"; echo "NEXT-MORNING RESULT EVIDENCE: what the gate looked at for $ND is wrong, altered, stale or not bound to the call: NOT an acceptance; fetch the dump again and repeat once; if the checksum differs again it is a possible incident for AFLDB-ISSUE-352 (owner)"; fin INVALID-EVIDENCE;;
    execution-failure) echo "  $WL"; echo "NEXT-MORNING RESULT UNCLASSIFIED: a call or tool did not answer, so the backup for $ND was not judged: NOT an acceptance; repeat ws-gate-g0 and ws-accept; the owner reads $AC/g0.txt"; fin EXECUTION-FAILURE;;
  esac
  FL=$(sed -n 's/^GATE ACCEPT RELEASE-G0 NO-GO failed=\([^ ]*\) .*$/\1/p' <<< "$LAST")
  if [ -n "$FL" ]; then ev=1; IFS=, read -r -a parts <<< "$FL"
    for p in "${parts[@]}"; do case $p in owner-checks|reverify|version|fresh|access|confirm|wrapper|pin|authority) ;; *) ev=0;; esac; done
    if [ "$ev" = 1 ]; then echo "NEXT-MORNING RESULT EVIDENCE: NO-GO on owner-evidence parts only (failed=$FL): stale or missing owner evidence; repeat 4.4-4.6 and the gate; NOT a backup failure"; fin INVALID-EVIDENCE; fi; fi
  echo "NEXT-MORNING RESULT UNCLASSIFIED: ${LAST:-no GATE ACCEPT line}: the owner reads $AC/g0.txt and $AC/accept.txt (a possible incident for AFLDB-ISSUE-352)"
  [ "$Z_OUT" != fail ] || fin FAIL; fin STOP;;
close)
  ND=${2:-}; isdate "$ND" || { echo "STOP usage: close <NEXT_DATE YYYY-MM-DD> (the G0DATE used)"; exit 2; }
  [ -d "$AC" ] && [ ! -L "$AC" ] && [ -f "$MK" ] || { echo "STOP $AC holds no next-morning marker: nothing to close (run preserve first); nothing was moved"; exit 1; }
  morning "$ND" close moved || exit 2   # Astra r1 MED 2: the same derived date as classify; the archive is named by it
  MD=$HOME/afldb-r9-accept-morning-$DND
  [ ! -e "$MD" ] && [ ! -L "$MD" ] || { echo "STOP $MD already exists: never overwritten or merged; nothing was moved"; exit 1; }
  mv -T -- "$AC" "$MD" || { echo "STOP cannot move $AC to $MD; check both by hand"; exit 1; }
  echo "NEXT-MORNING CLOSED $MD (sitting $SDM, $(find "$MD" -maxdepth 1 -type f | wc -l) files incl. the marker, kept unchanged); there is no $AC now"
  [ "$(sed -n 's/^class=//p' "$MD/.r1-next-morning" | head -n 1)" != owner-held-copy ] || echo "OWNER the plain copies of $SDM and $DND on this workstation are deleted on the day row N passes, at the latest on $(date -u -d "$SDM + 3 day" +%F); write the deletion in the sitting record";;
*) echo "STOP usage: r1-next-morning.sh pause-open <SITTING_DATE> | pause-close '<the OD16 line>' | pause-close-failed <DECISION> '<the OD16 line>' | pause-check | decide-by '<FAILED AT>' '<WINDOW END>' ['<HARD DEADLINE>'] | preserve <SITTING_DATE> | check | classify <NEXT_DATE> | close <NEXT_DATE>"; exit 2;;
esac
