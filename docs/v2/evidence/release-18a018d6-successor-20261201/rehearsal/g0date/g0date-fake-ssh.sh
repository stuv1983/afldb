#!/usr/bin/env bash
# g0date-fake-ssh.sh: the RECORDING FAKE ssh client of the G0 date proof (g0date-run.sh). It is passed to the owner wrapper through the
# wrapper's own test seam, AFLDB_VERIFY_SSH (afldb-verify-call.sh:92 SSHBIN=${AFLDB_VERIFY_SSH:-C:/Windows/System32/OpenSSH/ssh.exe}).
# It never opens a connection. Every invocation appends ONE line to $G0DATE_FAKE_LOG:
#   FAKE-G    <argv>   the wrapper's `ssh -G <alias>` address resolution (production transport only): answered with the TEST-NET-1
#                      documentation address 192.0.2.7 (RFC 5737, not routable) and exit 0, because without an answer the wrapper stops
#                      at "cannot resolve the production address" (afldb-verify-call.sh:~134) before it reaches the date check
#   FAKE-CALL  <argv>  any other invocation (the verifier call itself): answers nothing and exits 255, like an unreachable host
# A ssh found through PATH instead of this file is the driver's trap (g0date-run.sh writes TRAP lines), never this script.
set -u
LOG=${G0DATE_FAKE_LOG:?G0DATE_FAKE_LOG is not set}
kind=FAKE-CALL; for a in "$@"; do [ "$a" = -G ] && kind=FAKE-G; done
{ printf '%s' "$kind"; printf ' [%s]' "$@"; printf '\n'; } >> "$LOG"
if [ "$kind" = FAKE-G ]; then printf 'hostname 192.0.2.7\nuserknownhostsfile none\n'; exit 0; fi
exit 255
