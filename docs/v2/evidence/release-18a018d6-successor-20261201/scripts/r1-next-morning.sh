#!/usr/bin/env bash
# r1-next-morning.sh (D4 amended, 2 Dec 2026, re-pin r2, Astra r1; NEW member; PREPARED, NOT RUN, NOT APPROVED). RUNBOOK section 4 row N: the next-morning
# CAND-M RE-PIN FORM (22 Dec 2026; owner decision D-R1b: CAND 3439bb3f replaces 24a21815; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 0da4fe66. Changes: no CAND literal in this file, so no code change; this line only records the re-pin.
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
#   close <NEXT_DATE>        LAST, whatever classify said (re-pin r2, independent review R2-002): moves the morning's AC, marker
#                            included, to ~/afldb-r9-accept-morning-<NEXT_DATE> (refused if that exists), leaving NO AC. Astra r1:
#                            NEXT_DATE must be the same derived date as classify's (else STOP, exit 2, AC and marker left in place). So a later
#                            sitting starts a fresh AC, its row 1 cannot overwrite this morning's record, and its own next morning
#                            cannot be judged against this cycle's marker. r1-ready.sh (row 0) STOPs while an unclosed marker exists.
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
MODE=${1:-}
case $MODE in
preserve)
  SD=${2:-}; isdate "$SD" || { echo "STOP usage: preserve <SITTING_DATE YYYY-MM-DD>"; exit 2; }
  # Astra r1 MED 2: the marker's sitting date is bound to the packet, not only typed: it must be the SITTING_DATE literal of the
  # staged r1-p2-ff.sh beside this script (the P2 that ran), so the next morning derived from it is the first one after P2.
  LS=$(sed -n "s/^SITTING_DATE='\([^']*\)'.*\$/\1/p" "$(dirname "$0")/r1-p2-ff.sh" 2> /dev/null)
  [ "$(grep -c . <<< "$LS")" = 1 ] && [ "$LS" = "$SD" ] || { echo "STOP $SD is not the staged packet's sitting date (r1-p2-ff.sh beside this script has SITTING_DATE '${LS:-unreadable}'): preserve takes exactly the sitting at which P2 ran; nothing was moved"; exit 2; }
  DEST=$HOME/afldb-r9-accept-sitting-$SD
  [ -d "$AC" ] && [ ! -L "$AC" ] || { echo "STOP $AC is not a directory: there is no sitting evidence to preserve (owner); nothing was moved"; exit 1; }
  [ ! -e "$MK" ] || { echo "STOP $AC already holds a next-morning marker (sitting $(mk sitting), preserved at $(mk at)): preserve runs once per morning; if that is an earlier cycle, its row N step (6) close was not run (owner); nothing was moved"; exit 1; }
  [ ! -e "$DEST" ] && [ ! -L "$DEST" ] || { echo "STOP $DEST already exists: the sitting's evidence is never overwritten or merged; nothing was moved"; exit 1; }
  mv -T -- "$AC" "$DEST" || { echo "STOP cannot move $AC to $DEST; check both by hand"; exit 1; }
  mkdir -- "$AC" || { echo "STOP the sitting evidence is at $DEST, but a new $AC cannot be made"; exit 1; }
  printf 'sitting=%s\npreserved=%s\nat=%s\n' "$SD" "$DEST" "$(date -u +%s)" > "$MK" || { echo "STOP cannot write $MK"; exit 1; }
  echo "NEXT-MORNING PRESERVED $DEST ($(find "$DEST" -maxdepth 1 -type f | wc -l) files, kept unchanged):"
  (cd "$DEST" && find . -maxdepth 1 -type f -printf '%f\n' | sort | while read -r f; do printf '  %s  %s\n' "$(sha256sum < "$f" | cut -c1-64)" "$f"; done)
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
  [ -f "$MK" ] || { echo "NEXT-MORNING RESULT UNCLASSIFIED: no marker $MK: these files cannot be told from the sitting's"; exit 1; }
  morning "$ND" classify classified || exit 2   # Astra r1 MED 2: the date is derived from the preserved sitting, never only typed
  for n in g0.txt accept.txt accept.exit; do [ -s "$AC/$n" ] && [ "$(stat -c %Y "$AC/$n")" -gt "$(mk at)" ] || { echo "NEXT-MORNING RESULT EVIDENCE: $AC/$n is missing or older than the marker: run ws-gate-g0 and ws-accept this morning; NOT a backup failure"; exit 1; }; done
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
      echo "NEXT-MORNING RESULT EVIDENCE: the GO cannot be bound to $ND: g0.txt has $VN line(s) beginning 'OWNER VERDICT' with $(grep -c . <<< "$VD") date= field(s) (need exactly one, an OWNER VERDICT G0 PASS transport=production line with one date=); repeat ws-gate-g0 with G0DATE=$ND and ws-accept; NOT a backup failure, NOT an acceptance"; exit 1; fi
    if [ "$(grep -c . <<< "$VA")" != 1 ] || [ "$(grep -c . <<< "$LA")" != 1 ] || [ "$VA" != "$LA" ]; then
      echo "NEXT-MORNING RESULT EVIDENCE: g0.txt is not the verdict the checker accepted (g0a-at=${VA:-none}, the GO line's verdict-at=${LA:-none}); repeat ws-gate-g0 with G0DATE=$ND and ws-accept; NOT a backup failure, NOT an acceptance"; exit 1; fi
    if [ "$GD" != "$ND" ]; then
      echo "NEXT-MORNING RESULT WRONG-DATE: the gate accepted a G0 verdict for $GD, not $ND (the next morning of the sitting $SDM): NOT an acceptance of the first backup after P2 and NOT a backup failure; a G0 for $ND can run only on $ND: the owner decides"; exit 1; fi
    echo "NEXT-MORNING RESULT PASS: $LAST"; echo "  the first sealed backup and its off-host copy after P2, for $ND (the next morning of the sitting $SDM; G0 verdict date=$GD), are accepted"; exit 0; fi
  # The core's FAIL lines are relayed host text (afldb-verify-call.sh show() prints them unprefixed); they count only beside the
  # wrapper's own authenticated verdict that the production verifier answered STOP.
  BF=$(grep -E '^(FAIL (scheduled origin|afldb-backup\.service|FAILED marker|arm.s backup state)|G0 PROD RESULT FAIL)' <<< "$G")
  if [ -n "$BF" ] && grep -qE '^OWNER VERDICT G0 STOP .*reason="the production verifier answered STOP"' <<< "$G"; then printf '%s\n' "$BF" | sed 's/^/  /'
    echo "NEXT-MORNING RESULT BACKUP FAILURE: the G0 verdict for $ND reports a failed backup check: an incident for AFLDB-ISSUE-352 before any further sitting (owner)"; exit 1; fi
  if grep -qE '^(STOP usage: <YYYY-MM-DD Melbourne date|usage: afldb-verify-call\.sh )|^OWNER VERDICT G0 STOP .*reason="no qualified off-host endpoint' <<< "$G"; then
    grep -E '^(STOP usage: |usage: afldb-verify-call|OWNER VERDICT G0 STOP )' <<< "$G" | head -n 3 | cut -c1-200 | sed 's/^/  /'
    echo "NEXT-MORNING RESULT BLOCKED: the gate did not judge the backup for $ND (G0 date not accepted by the installed bundle, or no qualified off-host endpoint; RUNBOOK section 5 items 2 and 3); NOT a backup failure, and NOT an acceptance"; exit 1; fi
  FL=$(sed -n 's/^GATE ACCEPT RELEASE-G0 NO-GO failed=\([^ ]*\) .*$/\1/p' <<< "$LAST")
  if [ -n "$FL" ]; then ev=1; IFS=, read -r -a parts <<< "$FL"
    for p in "${parts[@]}"; do case $p in owner-checks|reverify|version|fresh|access|confirm|wrapper|pin|authority) ;; *) ev=0;; esac; done
    if [ "$ev" = 1 ]; then echo "NEXT-MORNING RESULT EVIDENCE: NO-GO on owner-evidence parts only (failed=$FL): stale or missing owner evidence; repeat 4.4-4.6 and the gate; NOT a backup failure"; exit 1; fi; fi
  echo "NEXT-MORNING RESULT UNCLASSIFIED: ${LAST:-no GATE ACCEPT line}: the owner reads $AC/g0.txt and $AC/accept.txt (a possible incident for AFLDB-ISSUE-352)"; exit 1;;
close)
  ND=${2:-}; isdate "$ND" || { echo "STOP usage: close <NEXT_DATE YYYY-MM-DD> (the G0DATE used)"; exit 2; }
  [ -d "$AC" ] && [ ! -L "$AC" ] && [ -f "$MK" ] || { echo "STOP $AC holds no next-morning marker: nothing to close (run preserve first); nothing was moved"; exit 1; }
  morning "$ND" close moved || exit 2   # Astra r1 MED 2: the same derived date as classify; the archive is named by it
  MD=$HOME/afldb-r9-accept-morning-$DND
  [ ! -e "$MD" ] && [ ! -L "$MD" ] || { echo "STOP $MD already exists: never overwritten or merged; nothing was moved"; exit 1; }
  mv -T -- "$AC" "$MD" || { echo "STOP cannot move $AC to $MD; check both by hand"; exit 1; }
  echo "NEXT-MORNING CLOSED $MD (sitting $SDM, $(find "$MD" -maxdepth 1 -type f | wc -l) files incl. the marker, kept unchanged); there is no $AC now";;
*) echo "STOP usage: r1-next-morning.sh preserve <SITTING_DATE> | check | classify <NEXT_DATE> | close <NEXT_DATE>"; exit 2;;
esac
