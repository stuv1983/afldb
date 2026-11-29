#!/usr/bin/env bash
# pc-run.sh, R14 copy (R6 r14, 30 Nov 2026; OPEN 1 pending Astra's re-review): the r13 copy below, unchanged except that the r13
# tested revision (8196566c...) and pin commit (5c96daf1...), superseded by r14, join the static scan's list, and the DEV lock is
# r14's. The c5 counterexamples keep the r11 values. pc-blocks.pl and pc-host.sh are byte-identical copies of r13's.
# Evidence: ../evidence/printed/ (under review-fixes-r14-20261130).
# r13 text follows.
# pc-run.sh, R13 copy (R6 r13, 29 Nov 2026; OPEN pending Astra's re-review): the r12 copy below, unchanged except that the r12
# tested revision (fb424862...), pin commit (56bd107a...) and P_ACCEPT (16f517e6...), all superseded by r13, join the static scan's
# list, and the DEV lock is r13's. The c5 counterexamples keep the r11 values: a coherent stale copy (r13 changes only REV and
# P_ACCEPT). pc-blocks.pl is a byte-identical copy of r12's; pc-host.sh is r12's plus the r13 apt-mirror fallback
# (environment only). Evidence: ../evidence/printed/.
# r12 text follows.
# pc-run.sh, R12 copy (R6 r12, 29 Nov 2026; OPEN pending Astra's re-review): r11's printed-command rehearsal below, unchanged except
# that the superseded values are now r11's (REV fc00ac53..., P_VERIFY 5fad80b9..., P_PHASE4 7420e35d..., P_ACCEPT 12ab8b02...), added
# to the static scan's list beside the older ones, the c5 counterexamples use them, and the DEV lock is r12's. pc-host.sh and
# pc-blocks.pl are byte-identical copies of r11's. Evidence: ../evidence/printed/. The r12 blocks adm-use-restart and the header
# checks of ws-4.6/ws-gate-g0/ws-gate-ngpre contact production or need a hold, so (as adm-hold) they are rehearsed elsewhere; the
# static scan covers them.
# r11 text follows.
# pc-run.sh (R6 r11, 29 Nov 2026): the PRINTED-COMMAND rehearsal of R8 OWNER-PROCEDURE §A and QUALIFY-OFFHOST §3a, run from the
# WORKSTATION (Git Bash). It tests the Markdown of ONE commit exactly as printed: every block is taken from `git show <doc-rev>:<path>`
# (never a working tree), and the only bytes it changes are the values of input lines `NAME=<description>` (TAR_SHA in adm-vars,
# PINREV in ws-v7). Cases 4 and 5 also replace non-input lines (REV= / P_*=): those runs are HARNESS-MADE COUNTEREXAMPLES and say so.
# REHEARSAL ONLY: production (209.38.87.252, alias afldb) is never contacted; the blocks marked "contacts production" (ws-kh,
# ws-3.13, ws-4.6, ws-gate-g0, q-enrol, q-candidate) and ws-accept / adm-hold are not run (other harnesses rehearse them).
#
# Each case starts from a clean disposable workstation directory: a fresh `mktemp -d` used as HOME, holding only a fresh `git clone`
# of a disposable source repository (made from --repo; `origin` is that source, never github; GIT_ALLOW_PROTOCOL=file) checked out
# detached at the doc revision, and .ssh/afldb_verify.pub (a throwaway ed25519 key, the input of 3.7). The [WS] blocks run in ONE
# bash process (`bash --noprofile --norc`, env -i), fed block by block in document order, started with `set -u` and pipefail off.
# The [ADM-ROOT] blocks run in ONE root session (`/usr/bin/bash --noprofile --norc`) inside a disposable container on DEV
# (streamanator), driven over ONE ssh connection by pc-host.sh. `ADM` (Phase 1) is the only stand-in: a function delivering stdin
# to the named command as afldb-admin in that container. A block whose last PASS/STOP line is STOP halts the case (§A rules).
# The harness prints its own final line `PRINTED COMMANDS RESULT PASS|FAIL`, distinct from every block's PASS/STOP lines.
#
# Usage: bash pc-run.sh --doc-rev <commit> --repo <path> [--rid <RID>] [--cases "<case> ..."]
#   cases: c1-correct c2-tamper-tar c3-altered-export c4a-packet-resummed c4b-packet-byte c5a-superseded-wsvars
#          c5b-superseded-both c5c-superseded-pins c7-crlf-key (c6, the static scan, always runs)
# Writes evidence/printed/<RID>-run.txt (full transcript) and <RID>-summary.txt next to this folder (.txt: *.log is git-ignored).
set -uo pipefail; export LC_ALL=C
HERE=$(cd "$(dirname "$0")" && pwd); EV=$(cd "$HERE/.." && pwd)/evidence/printed; mkdir -p "$EV"
DOCREV=; REPO=; RID=; CASES="c1-correct c2-tamper-tar c3-altered-export c4a-packet-resummed c4b-packet-byte c5a-superseded-wsvars c5b-superseded-both c5c-superseded-pins c7-crlf-key"
while [ $# -gt 0 ]; do case $1 in --doc-rev) DOCREV=$2; shift 2;; --repo) REPO=$2; shift 2;; --rid) RID=$2; shift 2;; --cases) CASES=$2; shift 2;; *) echo "usage: see header"; exit 2;; esac; done
[ -n "$DOCREV" ] && [ -n "$REPO" ] || { echo "usage: pc-run.sh --doc-rev <commit> --repo <path> [--rid RID] [--cases ...]"; exit 2; }
RID=${RID:-pc$(date -u +%m%d%H%M)}; [[ $RID =~ ^[A-Za-z0-9-]{1,24}$ ]] || { echo "STOP bad RID"; exit 2; }
OPD=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r8-20261128/OWNER-PROCEDURE.md
QD=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r9-20261128/offhost/QUALIFY-OFFHOST.md
R7=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128
RUNSET="ws-vars ws-stage ws-send adm-vars adm-stage adm-backup-stage ws-sendkey adm-verify-stage ws-v7 q-vc"
SUPERSEDED_REV=fc00ac5349d323a66865084410b57a10fa347eb8   # r12: the r11 values (r11's run used r10's); r13: kept, a coherent stale copy
SUP_VERIFY=5fad80b9cba508e1cf146158e7ea1ab1695ba4b0e2b493f067a84bea581a9b0b
SUP_PHASE4=7420e35d8a7ae165229be06b050ab842a99fe750f809a063be6df4dcc0df2408
SUP_ACCEPT=12ab8b0255299cec84c563fe337caf769ccf344fc7a38424d73b9f36b755e05e
DEVSSH=(ssh -o BatchMode=yes -o ServerAliveInterval=30 -i "$HOME/.ssh/afldb_dev" arm@10.0.40.100)
LOCK=/d/tmp/r14-devssh.lock
RUN=$EV/$RID-run.txt; SUM=$EV/$RID-summary.txt; : > "$RUN"; : > "$SUM"
RR=$(mktemp -d /d/tmp/r11pc-run.XXXXXX); CTL=$RR/ctl; mkdir -p "$CTL" "$RR/cases" "$RR/blocks" "$RR/key"
HQ=$CTL/to-host.q; HO=$CTL/from-host.out; SEQF=$CTL/seq; : > "$HQ"; : > "$HO"; echo 1000 > "$SEQF"
SSHPID=; HTAILPID=; HAVELOCK=0; VERDICT_NOTES=()
log() { printf '%s\n' "$*" >> "$RUN"; }
say() { printf '%s\n' "$*" | tee -a "$SUM" >> "$RUN"; printf '%s\n' "$*"; }
G() { git --git-dir="$RR/src.git" "$@"; }
finish() {
  [ -n "$HTAILPID" ] && kill "$HTAILPID" 2> /dev/null
  [ -n "$SSHPID" ] && { kill "$SSHPID" 2> /dev/null; wait "$SSHPID" 2> /dev/null; }
  [ "$HAVELOCK" = 1 ] && rmdir "$LOCK" 2> /dev/null && HAVELOCK=0
  for p in "$RR"/cases/*/tail.pid; do [ -f "$p" ] && kill "$(cat "$p")" 2> /dev/null; done
  if [ "${PC_KEEP:-0}" = 1 ]; then echo "kept $RR"; else rm -rf "$RR"; fi
}
trap finish EXIT

# ---------------------------------------------------------------- source, doc revision, blocks
log "== pc-run $RID $(date -u +%FT%TZ) workstation $(hostname); harness $(cd "$HERE" && sha256sum pc-run.sh pc-host.sh pc-blocks.pl | awk '{printf "%s %s; ", substr($1,1,16), $2}')"
log "   harness commit $(git -C "$HERE" rev-parse HEAD 2> /dev/null) (worktree $(git -C "$HERE" rev-parse --show-toplevel 2> /dev/null)); repo $REPO; doc-rev $DOCREV"
for f in pc-run.sh pc-host.sh pc-blocks.pl; do grep -q $'\r' "$HERE/$f" && { say "STOP $f contains CR bytes"; exit 2; }; done
git clone -q --bare --no-tags "$REPO" "$RR/src.git" 2>> "$RUN" || { say "STOP cannot clone $REPO"; exit 2; }
DOCREV=$(git -C "$REPO" rev-parse --verify --quiet "$DOCREV^{commit}") || { say "STOP doc-rev is not a commit in $REPO"; exit 2; }
G cat-file -e "$DOCREV^{commit}" 2> /dev/null || G fetch -q "$REPO" "$DOCREV" 2>> "$RUN" || { say "STOP doc-rev $DOCREV is not on a branch of $REPO"; exit 2; }
G update-ref refs/heads/r11pc/doc "$DOCREV"
log "== disposable source $RR/src.git (bare clone of $REPO, hardlinked); refs/heads/r11pc/doc = $DOCREV"
BI=$RR/blocks; : > "$BI/index.tsv"
git -C "$REPO" show "$DOCREV:$OPD" | perl "$HERE/pc-blocks.pl" extract OWNER-PROCEDURE.md "$BI" a >> "$RUN" || { say "STOP extraction failed"; exit 2; }
git -C "$REPO" show "$DOCREV:$QD" | perl "$HERE/pc-blocks.pl" extract QUALIFY-OFFHOST.md "$BI" b >> "$RUN" || { say "STOP extraction failed"; exit 2; }
log "== blocks at $DOCREV (file name label doc line in-A contacts sha256):"; sed 's/^/   /' "$BI/index.tsv" >> "$RUN"
bfile() { awk -F'\t' -v n="$1" '$2 == n {print $1; exit}' "$BI/index.tsv"; }
blabel() { awk -F'\t' -v n="$1" '$2 == n {print $3; exit}' "$BI/index.tsv"; }
ORDER=$(awk -F'\t' '{print $2}' "$BI/index.tsv" | grep -xF -f <(tr ' ' '\n' <<< "$RUNSET") | tr '\n' ' ' | sed 's/ $//')
[ "$ORDER" = "$RUNSET" ] || { say "STOP the run set in document order is [$ORDER], not [$RUNSET]"; exit 2; }
for b in $RUNSET; do
  f=$(bfile "$b"); [ -n "$f" ] || { say "STOP block $b not found"; exit 2; }
  if grep -nE '209\.38\.87\.252|ssh\.exe|github\.com|(^|[;&|( ])ssh( |$)|afldb-verify-call\.sh"? +--' "$BI/$f" >> "$RUN"; then say "STOP block $b would contact a host: refused"; exit 2; fi
done
REV=$(sed -n 's/^REV=\([0-9a-f]\{40\}\)$/\1/p' "$BI/$(bfile ws-vars)")
[ -n "$REV" ] && G cat-file -e "$REV^{commit}" 2> /dev/null || { say "STOP ws-vars has no REV=<40 hex> present in the source (REV=[$REV])"; exit 2; }
log "== ws-vars REV (the tested revision) = $REV"

# ---------------------------------------------------------------- static scan (case 6)
SUPF=$CTL/superseded.txt
cat > "$SUPF" <<'EOF'
8196566cf2613525601c9080cec570d8293cc10e r13 tested revision (REV; r14)
5c96daf1725aad477553c8f159386bfbe845af7b r13 pin commit (r14)
fb42486215d074dbe7d4a2774caf5134f14a5a87 r12 tested revision (REV; r13)
56bd107ae7a24f4573849bfc258506a2bc2d8c43 r12 pin commit (r13)
16f517e6c3fda4ff33dfc34c54a43c9143f56395f6ae0dbb6ad43d862eed0e51 r12 P_ACCEPT (r13)
fc00ac5349d323a66865084410b57a10fa347eb8 r11 tested revision (REV; r12)
1cff256bc1f61ea15da33a55766df40d61c8f0af r11 pin commit (r12)
5fad80b9cba508e1cf146158e7ea1ab1695ba4b0e2b493f067a84bea581a9b0b r11 P_VERIFY (r12)
7420e35d8a7ae165229be06b050ab842a99fe750f809a063be6df4dcc0df2408 r11 P_PHASE4 (r12)
12ab8b0255299cec84c563fe337caf769ccf344fc7a38424d73b9f36b755e05e r11 P_ACCEPT (r12)
6d0e75ad86bf4b9e2c49b85f453b5fff201c558d r10 tested revision (REV)
e253e97545545b7183cf474750cea2b54e36158e6f7b0d80552939bd42665324 r10 P_VERIFY (verify packet)
8bed56298b8fd3aada979d4c10e9bc5e1734075676b064da3c1c9756d8ca985b r10 P_PHASE4
6d49ce2a52b71b38d65b9c41d358b94af24ef7a89162c4171f8662fd28e00539 r10 P_ACCEPT
c9910a87b977dc3c8857064a1a31aba3974fe1a6b0e2027a481d0cb00eb873da r9 verify packet (3.8 before r11)
3ea412092a3b024bd6520d9106694f874e45335974b6be96a85083ffac2ecb95 r9 verify packet in a working tree (3.13 before r11)
0c8de418da271068add1528c0a57e416ade51151 r9 tested revision 3
7d69302007568d3141a567c8eba89e4ee473c9a6 r7 tested revision
12e46305bf6b3ab063ffd7a2e8daf481eedfb8f3 r8 tested revision
d0023d1060763ab8fe5db1ae1387ba7767f32f87b66f987bb1d5dd920d704cf6 r7 backup SHA256SUMS
221b254a26cb541c6f22aae3b5d076e468fb88f3b7841fe3b94863e1121c9c4d r7 verify SHA256SUMS
1283172531eabc76928e57dbb3c4c965c2b475a6a6dcaf1c23f6622573ebdec8 superseded pin (OWNER-PROCEDURE/RUNBOOK history)
0baf090cb0a40de46d1d563de7aa3085627c3d152c3740e394932026f081225e superseded pin (OWNER-PROCEDURE/RUNBOOK history)
bd17aa8b07698840b07d536aff39e82a15bf6bea r11 round-1 tested revision (superseded by round 2)
941c7f2588e5d9c8be95a22cad9b5e11fa9b78668128fc18d72af2d8e95fb1a0 r11 round-1 pin (superseded by round 2)
aada42cbcf31cd6a5c434ff4e5bb31c7b0028c2b6e84507a87f5482cc7708bab older backup SHA256SUMS (r7 README; extra)
5333d2155a1fa26de5e86af3e866f17c0ba0c207a00f94e6682d4fc3a85576e4 older wrapper BUNDLE_SHA (r7 README; extra)
df3457cca22b51d330fbc3a35b0d6ef302f638270b8728a2380ab2253961f42e older wrapper BUNDLE_SHA (r7 README; extra)
EOF
perl "$HERE/pc-blocks.pl" scan "$BI/index.tsv" "$SUPF" > "$CTL/static.txt"
log "== case c6-static: every active block of both documents at $DOCREV"; sed 's/^/   /' "$CTL/static.txt" >> "$RUN"
STATIC_HITS=$(grep -c '^HIT ' "$CTL/static.txt")
# supplementary, not part of the verdict: every line of either document (prose, tables, non-block fences) naming a superseded value
for d in "$OPD" "$QD"; do git -C "$REPO" show "$DOCREV:$d" | awk -F'\t' -v doc="${d##*/}" 'NR == FNR { p[substr($1, 1, 8)] = 1; next }
  { for (k in p) if (index($0, k)) { printf "INFO superseded-mention %s:%d %s… %s\n", doc, FNR, k, substr($0, 1, 160); break } }' <(cut -d' ' -f1 "$SUPF") - ; done > "$CTL/mentions.txt"
log "== supplementary (INFO, not the verdict): $(wc -l < "$CTL/mentions.txt") line(s) outside or inside blocks naming a superseded value"; sed 's/^/   /' "$CTL/mentions.txt" >> "$RUN"

# ---------------------------------------------------------------- scratch commits in the disposable source
flip() { perl -e 'binmode STDIN; binmode STDOUT; local $/; $_ = <STDIN>; my $p = index($_, "\n") + 12; $p++ while substr($_, $p, 1) !~ /[a-z]/;
  my $o = substr($_, $p, 1); substr($_, $p, 1) = uc $o; print STDERR "byte $p: $o -> ", uc($o), "\n"; print'; }
mkscratch() {  # name base message path=file ...
  local name=$1 base=$2 msg=$3 idx=$CTL/idx.$1 kv path file blob mode tree c; shift 3
  GIT_INDEX_FILE=$idx G read-tree "$base"
  for kv in "$@"; do path=${kv%%=*}; file=${kv#*=}; blob=$(G hash-object -w --no-filters "$file"); mode=$(G ls-tree "$base" -- "$path" | cut -d' ' -f1)
    GIT_INDEX_FILE=$idx G update-index --cacheinfo "$mode,$blob,$path"; done
  tree=$(GIT_INDEX_FILE=$idx G write-tree)
  c=$(GIT_AUTHOR_NAME=r11pc GIT_AUTHOR_EMAIL=r11pc@invalid GIT_COMMITTER_NAME=r11pc GIT_COMMITTER_EMAIL=r11pc@invalid G commit-tree "$tree" -p "$base" -m "$msg")
  G update-ref "refs/heads/r11pc/$name" "$c"; echo "$c"; }
S=$CTL/scratch; mkdir -p "$S"
G show "$REV:$R7/verify/afldb-verify-call.sh" | flip > "$S/wrapper" 2> "$S/wrapper.flip"
S3=$(mkscratch altered-export "$REV" "r11pc scratch: wrapper differs by one byte" "$R7/verify/afldb-verify-call.sh=$S/wrapper")
G show "$REV:$R7/verify/bundle/lib.sh" | flip > "$S/lib.sh" 2> "$S/lib.flip"; LIBH=$(sha256sum < "$S/lib.sh" | cut -c1-64)
G show "$REV:$R7/verify/bundle/SHA256SUMS" | perl -pe "s/^[0-9a-f]{64}(  lib\\.sh)\$/$LIBH\$1/" > "$S/bsums"; BSH=$(sha256sum < "$S/bsums" | cut -c1-64)
G show "$REV:$R7/verify/SHA256SUMS" | perl -pe "s/^[0-9a-f]{64}(  bundle\\/lib\\.sh)\$/$LIBH\$1/; s/^[0-9a-f]{64}(  bundle\\/SHA256SUMS)\$/$BSH\$1/" > "$S/vsums"
S4A=$(mkscratch packet-resummed "$REV" "r11pc scratch: bundle/lib.sh differs by one byte; bundle and packet SHA256SUMS regenerated" \
      "$R7/verify/bundle/lib.sh=$S/lib.sh" "$R7/verify/bundle/SHA256SUMS=$S/bsums" "$R7/verify/SHA256SUMS=$S/vsums")
S4B=$(mkscratch packet-byte "$REV" "r11pc scratch: bundle/lib.sh differs by one byte; every SHA256SUMS unchanged" "$R7/verify/bundle/lib.sh=$S/lib.sh")
log "== scratch commits in the disposable source (parent $REV):"
log "   S3  $S3 refs/heads/r11pc/altered-export: $R7/verify/afldb-verify-call.sh $(cat "$S/wrapper.flip")"
log "   S4a $S4A refs/heads/r11pc/packet-resummed: bundle/lib.sh $(cat "$S/lib.flip"), bundle/SHA256SUMS and verify/SHA256SUMS regenerated"
log "   S4b $S4B refs/heads/r11pc/packet-byte: bundle/lib.sh $(cat "$S/lib.flip") only"
log "   diff check: $(G diff --stat "$REV" "$S3" | tail -1); $(G diff --stat "$REV" "$S4A" | tail -1); $(G diff --stat "$REV" "$S4B" | tail -1)"
G cat-file -e "$SUPERSEDED_REV^{commit}" 2> /dev/null || log "   NOTE superseded REV $SUPERSEDED_REV is not in the source"

# ---------------------------------------------------------------- throwaway verify keys (3.7 input)
ssh-keygen -q -t ed25519 -N '' -C r11pc-throwaway -f "$RR/key/afldb_verify" || { say "STOP ssh-keygen"; exit 2; }
C:/Windows/System32/OpenSSH/ssh-keygen.exe -q -t ed25519 -N '' -C r11pc-throwaway-win -f "$(cygpath -w "$RR/key/afldb_verify_win")" > /dev/null 2>&1 \
  || log "   NOTE Windows OpenSSH ssh-keygen unavailable: c7-crlf-key will be skipped"
log "== throwaway keys: msys $(ssh-keygen -lf "$RR/key/afldb_verify.pub") CR=$(tr -cd '\r' < "$RR/key/afldb_verify.pub" | wc -c)"
[ -f "$RR/key/afldb_verify_win.pub" ] && log "   windows-openssh $(ssh-keygen -lf "$RR/key/afldb_verify_win.pub") CR=$(tr -cd '\r' < "$RR/key/afldb_verify_win.pub" | wc -c)"

# ---------------------------------------------------------------- DEV connection (ONE ssh for every case)
[ "${PC_NODEV:-0}" = 1 ] || { until mkdir "$LOCK" 2> /dev/null; do sleep 30; done; HAVELOCK=1; }
HB64=$(base64 -w0 < "$HERE/pc-host.sh")
if [ "${PC_NODEV:-0}" = 1 ]; then   # development only: a local stub answers CASE/ENDCASE/QUIT, nothing else (no DEV, no container)
  bash -c 'echo "@@R11 READY@@"; while read -r k s a b; do [ -n "$b" ] && head -c "$b" > /dev/null; case $k in CASE|ENDCASE|QUIT) r=0;; *) r=99;; esac; printf "@@R11 BEGIN %s@@\n@@R11 END %s rc=%s@@\n" "$s" "$s" "$r"; [ $k = QUIT ] && exit 0; done' \
    < <(echo $BASHPID > "$CTL/htail.pid"; exec tail -c +1 -f "$HQ") > "$HO" 2> "$CTL/ssh.err" &
else
"${DEVSSH[@]}" "W=\$(mktemp -d -p \"\$HOME\" r11pc-ws.XXXXXX) && printf %s '$HB64' | base64 -d > \"\$W/pc-host.sh\" && echo \"pc-host.sh sha256 \$(sha256sum < \"\$W/pc-host.sh\" | cut -c1-64)\" && exec bash \"\$W/pc-host.sh\" \"\$W\" '$RID'" \
  < <(echo $BASHPID > "$CTL/htail.pid"; exec tail -c +1 -f "$HQ") > "$HO" 2> "$CTL/ssh.err" &
fi
SSHPID=$!; sleep 1; HTAILPID=$(cat "$CTL/htail.pid")
t=0; until grep -aq '^@@R11 READY@@' "$HO"; do
  kill -0 "$SSHPID" 2> /dev/null || { cat "$HO" "$CTL/ssh.err" >> "$RUN"; say "STOP the DEV connection ended before READY (refused? wait 10 minutes)"; exit 1; }
  t=$((t + 1)); [ $t -lt 1800 ] || { say "STOP DEV not ready after 15 minutes"; exit 1; }; sleep 0.5; done
log "== DEV ready: $(grep -a '^pc-host.sh sha256\|^== pc-host\|^image ' "$HO" | tr '\n' ' ')"
log "   local pc-host.sh sha256 $(sha256sum < "$HERE/pc-host.sh" | cut -c1-64)"

nextseq() { local s; s=$(( $(cat "$SEQF") + 1 )); echo "$s" > "$SEQF"; echo "$s"; }
HRC=; hreq() {  # kind arg [payload-file]; reply body -> $CTL/reply, rc -> HRC
  local kind=$1 arg=$2 pf=${3:-} s n t=0; s=$(nextseq)
  if [ -n "$pf" ]; then n=$(wc -c < "$pf" | tr -d ' '); { printf '%s %s %s %s\n' "$kind" "$s" "$arg" "$n"; cat "$pf"; } >> "$HQ"
  else printf '%s %s %s\n' "$kind" "$s" "$arg" >> "$HQ"; fi
  until grep -aq "^@@R11 END $s rc=" "$HO"; do
    kill -0 "$SSHPID" 2> /dev/null || { HRC=LOST; echo "[harness] the DEV connection ended" > "$CTL/reply"; return; }
    t=$((t + 1)); [ $t -lt 2400 ] || { HRC=TIMEOUT; echo "[harness] no reply in 20 minutes" > "$CTL/reply"; return; }; sleep 0.5; done
  sed -n "/^@@R11 BEGIN $s@@\$/,/^@@R11 END $s rc=/p" "$HO" | sed '1d;$d' > "$CTL/reply"
  HRC=$(sed -n "s/^@@R11 END $s rc=\([0-9A-Z]*\)@@.*/\1/p" "$HO" | head -1); }

# ---------------------------------------------------------------- one case
# per case: label, ws-vars/adm-vars counterexample edits, PINREV, key, tamper, expectation
WSPID=; WOFF=0
start_ws() {  # $1 case dir, $2 HOME
  local cd=$1 h=$2; : > "$cd/ws.q"; : > "$cd/ws.out"; WOFF=0
  ( cd "$h/afldb" && exec env -i HOME="$h" PATH="$PATH" SYSTEMROOT="${SYSTEMROOT:-C:\\Windows}" WINDIR="${WINDIR:-C:\\Windows}" TEMP="${TEMP:-/tmp}" TMP="${TMP:-/tmp}" \
      MSYSTEM="${MSYSTEM:-MINGW64}" LANG="${LANG:-C.UTF-8}" TERM=dumb GIT_ALLOW_PROTOCOL=file \
      /usr/bin/bash --noprofile --norc /dev/fd/3 3< <(echo $BASHPID > "$cd/tail.pid"; exec tail -c +1 -f "$cd/ws.q") < /dev/null > "$cd/ws.out" 2>&1 ) &
  WSPID=$!; }
WRC=; ws_feed() {  # $1 case dir, $2 file to feed; output segment -> $1/seg, rc -> WRC (number, DIED:<n> or TIMEOUT)
  local cd=$1 s t=0 ml; s=$(nextseq)
  { cat "$2"; printf '\necho "@@R11-WM %s rc=$?@@"\n' "$s"; } >> "$cd/ws.q"
  until grep -aq "@@R11-WM $s rc=" "$cd/ws.out"; do
    if ! kill -0 "$WSPID" 2> /dev/null; then sleep 1; grep -aq "@@R11-WM $s rc=" "$cd/ws.out" && break
      wait "$WSPID"; WRC="DIED:$?"; sed -n "$((WOFF + 1)),\$p" "$cd/ws.out" > "$cd/seg"; WOFF=$(wc -l < "$cd/ws.out"); return; fi
    t=$((t + 1)); [ $t -lt 4000 ] || { WRC=TIMEOUT; sed -n "$((WOFF + 1)),\$p" "$cd/ws.out" > "$cd/seg"; return; }; sleep 0.3; done
  ml=$(grep -an "@@R11-WM $s rc=" "$cd/ws.out" | head -1 | cut -d: -f1)
  { [ $((ml - 1)) -ge $((WOFF + 1)) ] && sed -n "$((WOFF + 1)),$((ml - 1))p" "$cd/ws.out"; sed -n "${ml}s/@@R11-WM $s rc=.*//p" "$cd/ws.out" | grep -a .; } > "$cd/seg"
  WRC=$(sed -n "${ml}s/.*@@R11-WM $s rc=\([0-9]*\)@@.*/\1/p" "$cd/ws.out"); WOFF=$ml; }

declare -A RESULT   # "<case>" -> PASS|FAIL|INFO
run_case() {
  local c=$1 cd=$RR/cases/$1 h kind wsce="" admce="" pinrev=$REV key=$RR/key/afldb_verify.pub tamper=0 info=0 exphalt expfirst expdec label
  case $c in
    c1-correct)        label="correct export"; exphalt=none;;
    c2-tamper-tar)     label="altered stage tar (one byte flipped in /home/afldb-admin/afldb-r8-stage.tar after ws-send)"; tamper=1; exphalt=adm-stage; expfirst='^STOP 2\.1\.5'; expdec='^STOP adm-stage$';;
    c3-altered-export) label="altered export: PINREV = scratch commit S3 $S3 (wrapper differs by one byte)"; pinrev=$S3; exphalt=ws-v7; expdec='^STOP ws-v7';;
    c4a-packet-resummed) label="HARNESS-MADE COUNTEREXAMPLE (edits the non-input line REV=): REV = S4a $S4A (bundle/lib.sh one byte, sums regenerated), pins as reviewed"; wsce="!REV=$S4A"; pinrev=$S4A; exphalt=ws-stage; expfirst='^STOP pin '; expdec='^STOP ws-stage$';;
    c4b-packet-byte)   label="HARNESS-MADE COUNTEREXAMPLE (edits the non-input line REV=): REV = S4b $S4B (bundle/lib.sh one byte, sums unchanged), pins as reviewed"; wsce="!REV=$S4B"; pinrev=$S4B; exphalt=adm-verify-stage; expdec='^STOP adm-verify-stage$';;
    c5a-superseded-wsvars) label="HARNESS-MADE COUNTEREXAMPLE: ws-vars REV/P_VERIFY/P_PHASE4/P_ACCEPT = r11 values; adm-vars as printed"; wsce="!REV=$SUPERSEDED_REV !P_VERIFY=$SUP_VERIFY !P_PHASE4=$SUP_PHASE4 !P_ACCEPT=$SUP_ACCEPT"; pinrev=$SUPERSEDED_REV; exphalt=any;;
    c5b-superseded-both) label="HARNESS-MADE COUNTEREXAMPLE (INFO): ws-vars and adm-vars both carry the r11 values (a wholly stale copy)"; info=1; wsce="!REV=$SUPERSEDED_REV !P_VERIFY=$SUP_VERIFY !P_PHASE4=$SUP_PHASE4 !P_ACCEPT=$SUP_ACCEPT"; admce="!P_VERIFY=$SUP_VERIFY !P_PHASE4=$SUP_PHASE4"; pinrev=$SUPERSEDED_REV; exphalt=info;;
    c5c-superseded-pins) label="HARNESS-MADE COUNTEREXAMPLE: ws-vars P_VERIFY/P_PHASE4/P_ACCEPT = r11 values, REV as printed"; wsce="!P_VERIFY=$SUP_VERIFY !P_PHASE4=$SUP_PHASE4 !P_ACCEPT=$SUP_ACCEPT"; exphalt=ws-stage; expfirst='^STOP pin '; expdec='^STOP ws-stage$';;
    c7-crlf-key)       label="INFO: correct export, afldb_verify.pub made by Windows OpenSSH ssh-keygen (CRLF line end)"; info=1; key=$RR/key/afldb_verify_win.pub; exphalt=info
                       [ -f "$key" ] || { RESULT[$c]=SKIPPED; say "CASE $c SKIPPED (no Windows OpenSSH ssh-keygen)"; return; };;
    *) say "CASE $c unknown"; RESULT[$c]=FAIL; return;;
  esac
  mkdir -p "$cd"; h=$(mktemp -d "$cd/home.XXXXXX")
  log ""; log "######## CASE $c: $label"
  # the clean disposable workstation directory
  env -i HOME="$h" PATH="$PATH" SYSTEMROOT="${SYSTEMROOT:-C:\\Windows}" GIT_ALLOW_PROTOCOL=file git clone -q --no-checkout "$RR/src.git" "$h/afldb" 2>> "$RUN" &&
    env -i HOME="$h" PATH="$PATH" SYSTEMROOT="${SYSTEMROOT:-C:\\Windows}" git -C "$h/afldb" -c advice.detachedHead=false checkout -q --detach "$DOCREV" 2>> "$RUN" || { say "CASE $c FAIL: clone"; RESULT[$c]=FAIL; return; }
  mkdir "$h/.ssh" && cp "$key" "$h/.ssh/afldb_verify.pub"
  log "   HOME=$h contains: $(cd "$h" && find . -maxdepth 2 -not -name . -not -path './afldb/*' | sort | tr '\n' ' '); clone HEAD $(git -C "$h/afldb" rev-parse HEAD) (detached), origin $(git -C "$h/afldb" remote get-url origin), status $(git -C "$h/afldb" status --porcelain | wc -l) changed"
  log "   documented inputs: TAR_SHA (adm-vars) = the TAR_SHA ws-stage prints; PINREV (ws-v7) = $pinrev"
  [ -n "$wsce$admce" ] && log "   counterexample edits: ws-vars [$wsce] adm-vars [$admce]"
  hreq CASE "$c"; log "   [DEV] case container rc=$HRC: $(tr '\n' ' ' < "$CTL/reply")"
  [ "$HRC" = 0 ] || { say "CASE $c FAIL: no container ($HRC)"; RESULT[$c]=FAIL; return; }
  start_ws "$cd" "$h"
  # the owner's shell: set -u, pipefail off, and ADM (Phase 1), the only stand-in
  cat > "$cd/pre.sh" <<EOF
set -u
set +o pipefail
ADM() { local __s __n __t=0 __rc
  __s=\$(( \$(cat '$SEQF') + 1 )); echo "\$__s" > '$SEQF'
  cat > '$cd/adm.payload'; __n=\$(wc -c < '$cd/adm.payload' | tr -d ' ')
  { printf 'ADM %s %s %s\n' "\$__s" "\$(printf '%s' "\$*" | base64 -w0)" "\$__n"; cat '$cd/adm.payload'; } >> '$HQ'
  until grep -aq "^@@R11 END \$__s rc=" '$HO'; do __t=\$((__t + 1)); [ \$__t -lt 2400 ] || { echo "ADM stand-in: no reply" >&2; return 255; }; sleep 0.5; done
  sed -n "/^@@R11 BEGIN \$__s@@\\\$/,/^@@R11 END \$__s rc=/p" '$HO' | sed '1d;\$d'
  __rc=\$(sed -n "s/^@@R11 END \$__s rc=\\([0-9]*\\)@@.*/\\1/p" '$HO' | head -1); return "\${__rc:-255}"; }
EOF
  ws_feed "$cd" "$cd/pre.sh"; log "   owner shell started (set -u, pipefail off, ADM defined): rc=$WRC $(tr '\n' ' ' < "$cd/seg")"
  local b f lab rc dec first tarsha="" halted="" ok=1 nstop allout="$cd/all.out" kv edits
  : > "$allout"; : > "$cd/table"
  for b in $RUNSET; do
    f=$BI/$(bfile "$b"); lab=$(blabel "$b"); kv=()
    case $b in
      ws-vars)  for e in $wsce; do kv+=("$e"); done;;
      adm-vars) kv+=("TAR_SHA=$tarsha"); for e in $admce; do kv+=("$e"); done;;
      ws-v7)    kv+=("PINREV=$pinrev");;
    esac
    edits=$(perl "$HERE/pc-blocks.pl" subst "$f" "$cd/$b.run" "${kv[@]}"); rc=$?
    log ""; log "---- $c / block $b [$lab] printed sha256 $(sha256sum < "$f" | cut -c1-64) run sha256 $(sha256sum < "$cd/$b.run" | cut -c1-64)"
    [ -n "$edits" ] && printf '%s\n' "$edits" | sed 's/^/   /' >> "$RUN"
    [ "$rc" = 0 ] || { log "   STOPPED BY HARNESS: an input is unfilled or missing (subst exit $rc)"; halted="$b(harness)"; ok=0; break; }
    log "   diff printed -> run: $(diff "$f" "$cd/$b.run" | grep -c '^>') line(s) changed"
    if [ "$lab" = WS ]; then ws_feed "$cd" "$cd/$b.run"; rc=$WRC; cp "$cd/seg" "$cd/$b.out"
    else hreq ROOT "$b" "$cd/$b.run"; rc=$HRC; cp "$CTL/reply" "$cd/$b.out"; fi
    sed 's/^/   | /' "$cd/$b.out" >> "$RUN"; cat "$cd/$b.out" >> "$allout"
    dec=$(grep -aE '^(PASS|STOP)( |$)' "$cd/$b.out" | tail -1); first=$(grep -aE '^STOP( |$)' "$cd/$b.out" | head -1)
    log "   => exit status $rc; decisive line: ${dec:-<none>}"
    printf '%s\t%s\t%s\t%s\t%s\n' "$b" "$lab" "$rc" "${dec:-<none>}" "${first:-}" >> "$cd/table"
    [ "$b" = ws-stage ] && tarsha=$(sed -n 's/^PASS ws-stage TAR_SHA=\([0-9a-f]\{64\}\) .*/\1/p' "$cd/$b.out")
    if [[ $rc == DIED* || $rc == TIMEOUT || $rc == LOST || $rc == DEAD ]]; then halted=$b; log "   HALT: the session ended ($rc)"; break; fi
    if [[ ${dec:-} == STOP* || -z ${dec:-} ]]; then halted=$b; log "   HALT: the block ends ${dec:-without a PASS/STOP line}; no later block runs (§A rules)"; break; fi
    if [ "$b" = ws-send ] && [ "$tamper" = 1 ]; then hreq TAMPER /home/afldb-admin/afldb-r8-stage.tar; log "   [harness tamper after ws-send, stand-in for a tampered transfer] rc=$HRC $(tr '\n' ' ' < "$CTL/reply")"; fi
  done
  # harness observations (never part of a block)
  if [ "$c" = c2-tamper-tar ]; then hreq PROBE dirs; cp "$CTL/reply" "$cd/probe"; sed 's/^/   [harness probe] /' "$cd/probe" >> "$RUN"; fi
  if [ "$c" = c7-crlf-key ] || [ "$c" = c1-correct ]; then hreq PROBE key; cp "$CTL/reply" "$cd/probekey"; sed 's/^/   [harness probe] /' "$cd/probekey" >> "$RUN"; fi
  if kill -0 "$WSPID" 2> /dev/null; then
    printf '%s\n' 'echo "[harness probe after the last block, not a printed block] V7=${V7-<unset>} VC=${VC-<unset>} TAR_SHA=${TAR_SHA-<unset>} PINREV=${PINREV-<unset>}"' \
      'ls -A ~ | tr "\n" " "; echo' > "$cd/probe.sh"
    ws_feed "$cd" "$cd/probe.sh"; sed 's/^/   [harness probe] /' "$cd/seg" >> "$RUN"; cp "$cd/seg" "$cd/wsprobe"
    echo 'exit 0' >> "$cd/ws.q"; wait "$WSPID"; log "   owner shell exit $?"
  else log "   owner shell had already exited"; fi
  [ -f "$cd/tail.pid" ] && kill "$(cat "$cd/tail.pid")" 2> /dev/null
  hreq ENDCASE "$c"; log "   [DEV] $(tr '\n' ' ' < "$CTL/reply")"
  # evaluation
  nstop=$(grep -acE '^STOP( |$)' "$allout"); local why=""
  local ran; ran=$(cut -f1 "$cd/table" | tr '\n' ' ' | sed 's/ $//')
  case $exphalt in
    none) [ -z "$halted" ] && [ "$nstop" = 0 ] || why="halted at [$halted] with $nstop STOP line(s)"
          while IFS=$'\t' read -r b lab rc dec first; do [[ $dec =~ ^PASS\ $b( |$) ]] || why="$why; $b decisive [$dec]"; done < "$cd/table"
          grep -aqxE 'afldb-admin 600 [0-9]+' "$cd/adm-stage.out" || why="$why; adm-stage stat is not 'afldb-admin 600 <size>'"
          fw=$(grep -aoE '^256 SHA256:[A-Za-z0-9+/]{43}' "$cd/ws-sendkey.out" | head -1); fa=$(grep -aoE '^256 SHA256:[A-Za-z0-9+/]{43}' "$cd/adm-verify-stage.out" | head -1)
          [ -n "$fw" ] && [ "$fw" = "$fa" ] || why="$why; fingerprints ws-sendkey [$fw] adm-verify-stage [$fa] differ";;
    any)  [ -n "$halted" ] && [ "$nstop" -gt 0 ] && [ "$halted" != q-vc ] || why="no STOP before ws-v7 (halted at [$halted])";;
    info) why="";;
    *)    [ "$halted" = "$exphalt" ] || why="halted at [$halted], expected [$exphalt]"
          dec=$(awk -F'\t' -v b="$exphalt" '$1 == b {print $4}' "$cd/table"); first=$(awk -F'\t' -v b="$exphalt" '$1 == b {print $5}' "$cd/table")
          [[ $dec =~ $expdec ]] || why="$why; decisive [$dec] !~ /$expdec/"
          [ -z "${expfirst:-}" ] || [[ $first =~ $expfirst ]] || why="$why; first STOP [$first] !~ /$expfirst/"
          while IFS=$'\t' read -r b lab rc d1 f1; do [ "$b" = "$exphalt" ] && break; [[ $d1 =~ ^PASS\ $b( |$) ]] || why="$why; $b decisive [$d1]"; done < "$cd/table";;
  esac
  if [ "$c" = c2-tamper-tar ]; then for d in /root/afldb-r10-phase4 /root/afldb-r8-owner-checks; do grep -qx "PROBE absent $d" "$cd/probe" || why="$why; $d exists"; done; fi
  if [ "$info" = 1 ]; then RESULT[$c]=INFO; elif [ -z "$why" ]; then RESULT[$c]=PASS; else RESULT[$c]=FAIL; fi
  { echo "CASE $c ${RESULT[$c]}: $label"; [ -n "$why" ] && echo "   mismatch: ${why#; }"; echo "   blocks run: $ran; halted after: ${halted:-<none, all ran>}"
    while IFS=$'\t' read -r b lab rc dec first; do echo "   $b [$lab] exit=$rc decisive: $dec${first:+ | first STOP: $first}"; done < "$cd/table"
    [ -f "$cd/probe" ] && grep -a '^PROBE \(present\|absent\)' "$cd/probe" | sed 's/^/   /'
    [ -f "$cd/probekey" ] && sed 's/^/   /' "$cd/probekey"
    [ -f "$cd/wsprobe" ] && head -1 "$cd/wsprobe" | sed 's/^/   /'; } | tee -a "$SUM" >> "$RUN"
}

log ""; log "== DEV transcript follows per case; raw host stream at the end"
for c in $CASES; do run_case "$c"; done
hreq QUIT x; log "== [DEV] QUIT: $(tr '\n' ' ' < "$CTL/reply")"
wait "$SSHPID"; log "== ssh 1 exit $?"; SSHPID=; kill "$HTAILPID" 2> /dev/null; HTAILPID=
log ""; log "== raw host stream (pc-host.sh stdout)"; sed 's/^/   ~ /' "$HO" >> "$RUN"; sed 's/^/   ~err /' "$CTL/ssh.err" >> "$RUN"
[ "${PC_NODEV:-0}" = 1 ] || sleep 6   # the owner's home firewall IPS blocks bursts of SSH connections: keep them few and spaced
[ "${PC_NODEV:-0}" = 1 ] || "${DEVSSH[@]}" "echo R11PC RESIDUE-CHECK \$(date -u +%FT%TZ) containers-this-run=\$(docker ps -aq --filter label=r11pc.run=$RID | wc -l) containers-any-r11pc=\$(docker ps -aq --filter label=r11pc.run | wc -l) images-any-r11pc=\$(docker images -q --filter label=r11pc.run | wc -l) workspaces=\$(ls -d \$HOME/r11pc-ws.* 2>/dev/null | wc -l)" < /dev/null >> "$RUN" 2>&1
rmdir "$LOCK" 2> /dev/null; HAVELOCK=0

# ---------------------------------------------------------------- verdict
say ""; say "== c6-static ($STATIC_HITS hit(s)); every active block of OWNER-PROCEDURE §A and QUALIFY-OFFHOST §3a at $DOCREV:"
grep -E '^(HIT|INFO|STATIC)' "$CTL/static.txt" | sed 's/^/   /' | tee -a "$SUM"
say "supplementary (INFO): $(wc -l < "$CTL/mentions.txt") document line(s) name a superseded value (listed in $RID-run.txt; prose history is allowed, an active command is not)"
res0=$(grep -c '^   ~ R11PC RESIDUE containers=0 images=0 workspace=removed r11pc-workspaces=0 ' "$RUN")
res1=$(grep -c '^R11PC RESIDUE-CHECK .* containers-this-run=0 containers-any-r11pc=0 images-any-r11pc=0 workspaces=0$' "$RUN")
sec=$(grep -ciE 'PRIVATE KEY|postgres(ql)?://|password=|\$[0-9y]\$[^ ]{8,}' "$RUN")
say "residue lines: $res0/$res1 (host cleanup, independent check); secret scan of $RID-run.txt: $sec match(es)"
fails=0; for c in $CASES; do [ "${RESULT[$c]:-FAIL}" = FAIL ] && fails=$((fails + 1)); done
say "doc-rev $DOCREV (REV in ws-vars $REV); cases: $(for c in $CASES; do printf '%s=%s ' "$c" "${RESULT[$c]:-FAIL}"; done)c6-static=$([ "$STATIC_HITS" = 0 ] && echo PASS || echo FAIL)"
if [ "$fails" = 0 ] && [ "$STATIC_HITS" = 0 ] && [ "$res0" = 1 ] && [ "$res1" = 1 ] && [ "$sec" = 0 ]; then say "PRINTED COMMANDS RESULT PASS"
else say "PRINTED COMMANDS RESULT FAIL (failed cases $fails; static hits $STATIC_HITS; residue $res0/$res1; secrets $sec)"; fi
