#!/usr/bin/env bash
# r4-test.sh RUNBOOK SCRIPTS-DIR (A13, 30 Dec 2026): the RUNBOOK's r4, as printed, against staged files that change after the section 0 block. Git Bash or Linux;
# nothing is contacted. "Host" is a local bash that reads the script on stdin, as ssh's does. Last line R4 TEST RESULT PASS or FAIL.
set -uo pipefail; export LC_ALL=C; RB=$(realpath "${1:?}"); S=$(realpath "${2:?}"); W=$(mktemp -d) || exit 2; trap 'rm -rf "$W"' EXIT; NP=0; NF=0
F=$(tr -d '\r' < "$RB" | sed -n '/^r4() {/,/exit 9.; fi; }$/p'); [ "$(wc -l <<< "$F")" = 3 ] && eval "$F" || { echo "STOP r4 not found"; exit 2; }
t() { local n=$1; shift; if "$@"; then NP=$((NP + 1)); echo "R4T PASS $n"; else NF=$((NF + 1)); echo "R4T FAIL $n"; fi; }
new() { rm -rf "$W/s"; mkdir "$W/s"; for f in "$S"/*; do tr -d '\r' < "$f" > "$W/s/${f##*/}"; done; SUCC4=$W/s; printf 'echo HOST-RAN\n' > "$W/s/r1-probe.sh"
  printf '%s  r1-probe.sh\n' "$(sha256sum < "$W/s/r1-probe.sh" | cut -c1-64)" >> "$W/s/SHA256SUMS"; SM4=$(sha256sum < "$W/s/SHA256SUMS"); }
go() { r4 "$SUCC4/r1-probe.sh" 2> "$W/err" | bash -s -- x > "$W/out" 2>&1; RC=$?; }
stopped() { ! grep -q HOST-RAN "$W/out" && [ "$RC" != 0 ] && grep -q '^R4 STOP r1-probe.sh ' "$W/err" && grep -q '^R4 STOP the script was not sent' "$W/out"; }
new; go; t "control: the verified script runs" grep -qx HOST-RAN "$W/out"
same() { local f; for f in $(awk '{print $2}' "$SUCC4/SHA256SUMS"); do r4 "$SUCC4/$f" | cmp -s - "$SUCC4/$f" || { echo "  differs: $f"; return 1; }; done; }
t "control: every member of the manifest is sent byte for byte" same
new; echo 'echo HOST-RAN' >> "$W/s/r1-probe.sh"; go; t "one line added after staging: not sent" stopped
new; printf '\n' >> "$W/s/r1-probe.sh"; go; t "one newline added: not sent" stopped
new; : > "$W/s/r1-probe.sh"; go; t "emptied: not sent" stopped
new; rm "$W/s/r1-probe.sh"; go; t "removed: not sent" stopped
new; cp "$W/s/r1-p2-ff.sh" "$W/s/r1-probe.sh"; go; t "another member's bytes under this name: not sent" stopped
new; echo 'echo HOST-RAN; true' > "$W/s/r1-probe.sh"; sed -i '$d' "$W/s/SHA256SUMS"; printf '%s  r1-probe.sh\n' "$(sha256sum < "$W/s/r1-probe.sh" | cut -c1-64)" >> "$W/s/SHA256SUMS"; go; t "script and manifest changed together: not sent" stopped
new; echo 'echo HOST-RAN' > "$W/s/r1-extra.sh"; r4 "$W/s/r1-extra.sh" 2> /dev/null | bash > "$W/out" 2>&1; t "a file that the manifest does not name: not sent" bash -c '! grep -q HOST-RAN "$1"' _ "$W/out"
new; SM4=; go; t "no verified digest in this shell: not sent" stopped
new; (unset SUCC4; r4 "$W/s/r1-probe.sh" 2> /dev/null) | bash > "$W/out" 2>&1; t "SUCC4 unset: not sent" bash -c '! grep -q HOST-RAN "$1"' _ "$W/out"
[ "$NF" = 0 ] && V=PASS || V=FAIL; echo "R4 TEST RESULT $V: $NP passed, $NF failed"; [ "$V" = PASS ]
