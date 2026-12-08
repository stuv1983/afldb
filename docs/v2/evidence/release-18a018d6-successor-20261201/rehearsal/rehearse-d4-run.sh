#!/usr/bin/env bash
# rehearse-d4-run.sh (D4 successor release rehearsal, 1 Dec 2026; PREPARED, NOT RUN): the WORKSTATION driver (Git Bash) of rehearse-d4.sh.
# REHEARSAL ONLY: a disposable workspace on streamanator (the DEV host, 10.0.40.100) as arm; production (alias afldb) is never contacted.
# Usage: bash rehearse-d4-run.sh <T> <RID>
#   <T>   a 40-hex commit that CONTAINS the packet under test: docs/v2/evidence/release-18a018d6-successor-20261201 (scripts/ with its
#         SHA256SUMS, and this rehearsal/ directory) and docs/v2/evidence/release-17822b29-20261124/rehearsal (the stub server and
#         make-release.mjs). EVERY byte shipped comes from git objects of <T> (git archive, git show), never from the working tree.
#   <RID> a run label, 1-24 of A-Za-z0-9-.
# Ships over ONE ssh connection (stdin is a tar): the STAGE tar (git archive of those two directories only), a git bundle, and
# rehearse-d4.sh (git show <T>:..., CR bytes removed). The host unpacks into a fresh `mktemp -d /mnt/ssd/afldb-d4-stage.XXXXXX`,
# which rehearse-d4.sh removes at exit, then runs `bash rehearse-d4.sh <dir>/stage <dir>/rehearse.bundle <node_modules>`.
# The bundle holds ONLY refs of a private scratch repository made here (alternates onto this worktree's object store; no ref is
# created in this worktree's repository): main = BASE dbbfc524 (the PREP tip), d4-cand = CAND 18a018d6, d4-old = 17822b29,
# d4-serve = 7d92042f, d4-tested = 69538980, d4-prev = c8d4202a.
# D4 AMENDED (2 Dec 2026): main = BASE = PREP 1175f212, d4-cand = CAND a21eeb05, plus d4-supc = the superseded 18a018d6 and
# d4-merge1 = the 1 Dec main dbbfc524 (both are ancestors of CAND; the refs only name them).
# DATED PACKET (2 Dec 2026): main = BASE = PREP d28d7160 (the merge of PR #7); 1175f212 stays in the history as the stale PREP.
# CAND5 RE-PIN (8 Dec 2026; owner decision D-R1): main = BASE = 9b4931dd (standing in for the reviewed main), d4-cand = CAND 24a21815,
# plus d4-pcand = the superseded a21eeb05 and d4-dev5 = 0fed73d1 (DEV's commit); d28d7160 stays in the history as the stale PREP.
# Output: docs/v2/evidence/release-18a018d6-successor-20261201/evidence/rehearsal/<RID>-run.txt (.txt: *.log is git-ignored), then,
# after `sleep 6` (the owner's home firewall IPS blocks bursts of ssh connections), a SECOND ssh residue check, a secret scan and the
# host's final verdict line. Exit 0 only when the host verdict is PASS, ssh exited 0, no REH FAIL line, the cleanup and residue lines
# are clean and the secret scan is 0.
set -uo pipefail; export LC_ALL=C   # no MSYS_NO_PATHCONV: git.exe must receive converted /tmp paths (run d4reh1 STOPped on it)
T=${1:?commit (40 hex)}; RID=${2:?run label}
[[ $T =~ ^[0-9a-f]{40}$ ]] || { echo "STOP <T> must be a 40-hex commit id, got '$T'"; exit 2; }
[[ $RID =~ ^[A-Za-z0-9-]{1,24}$ ]] || { echo "STOP bad RID (1-24 of A-Za-z0-9-)"; exit 2; }
WT=${D4REH_WT:-$(cd "$(dirname "$0")" && git rev-parse --show-toplevel)} || { echo "STOP no worktree"; exit 2; }
[ "$(git -C "$WT" cat-file -t "$T" 2> /dev/null)" = commit ] || { echo "STOP $T is not a commit in $WT"; exit 2; }
BASE=9b4931ddf6b6972f1c24450eeda14db9684b51f6; CAND=24a21815706dbff29991bb2bdd32cab253f498db; OLD=17822b29e6de2b6248cd7ada4221800fd81e0003
SUPC=18a018d6c0862f4bf4c24e3f352ece3607bfff65; MERGE1=dbbfc524f1c6436d58d902229042a0b72a977972
PCAND=a21eeb05c18f9885bb7fc7605e056a92201f23de; DEV5=0fed73d17e1283675751c162d1f31ee872113543
SERVE=7d92042fd11010eaa20966e2f49ae7a93e286568; TESTED=6953898083f184e9624996dc97b74884e5262250; PREV=c8d4202a4cb3cf0ccdd1cad01e1227a1610c2d76
for c in $BASE $CAND $PCAND $DEV5 $SUPC $MERGE1 $OLD $SERVE $TESTED $PREV; do
  [ "$(git -C "$WT" rev-parse "$c^{commit}" 2> /dev/null)" = "$c" ] || { echo "STOP commit $c is not in this repository"; exit 2; }
done
SUCC=docs/v2/evidence/release-18a018d6-successor-20261201; RELR=docs/v2/evidence/release-17822b29-20261124/rehearsal
for p in "$SUCC/scripts/SHA256SUMS" "$SUCC/rehearsal/rehearse-d4.sh" "$SUCC/rehearsal/rehearse-d4-run.sh" "$RELR/stub-server.cjs" "$RELR/make-release.mjs"; do
  git -C "$WT" cat-file -e "$T:$p" 2> /dev/null || { echo "STOP $T does not contain $p (is the packet committed and manifested?)"; exit 2; }
done
NMHOST=/mnt/ssd/afldb-verify-20261108T002136Z/node_modules   # the node_modules of the 17822b29 rehearsals (REHEARSAL r5/r7 READMEs); its package-lock is 24a21815's (= a21eeb05's = 18a018d6's; lock 984b4422)
DEVSSH=(ssh -o BatchMode=yes -o ServerAliveInterval=30 -i "$HOME/.ssh/afldb_dev" arm@10.0.40.100)
EV=$WT/$SUCC/evidence/rehearsal; mkdir -p "$EV"; RUN=$EV/$RID-run.txt; : > "$RUN"
KD=$(mktemp -d) || { echo "STOP no private temp directory"; exit 2; }; trap 'rm -rf "$KD"' EXIT
mkdir "$KD/ship" "$KD/chk" "$KD/ship.x"
# the running driver must be <T>'s bytes (CRs ignored: the worktree may be a CRLF checkout)
cmp -s <(tr -d '\r' < "$0") <(git -C "$WT" show "$T:$SUCC/rehearsal/rehearse-d4-run.sh" | tr -d '\r') || { echo "STOP the running $0 is not $T:$SUCC/rehearsal/rehearse-d4-run.sh (run it from a checkout of <T> with no local change)"; exit 2; }
# 1. STAGE: git archive of ONLY the two directories, at <T>
git -C "$WT" archive --format=tar -o "$KD/ship/stage.tar" "$T" "$SUCC" "$RELR" || { echo "STOP git archive failed"; exit 2; }
[ "$(git get-tar-commit-id < "$KD/ship/stage.tar")" = "$T" ] || { echo "STOP the stage tar does not carry commit $T"; exit 2; }
tar -xf "$KD/ship/stage.tar" -C "$KD/chk" || { echo "STOP cannot unpack the stage tar locally"; exit 2; }
# 2. workstation-side pin check of the manifest (the host repeats it) and a CR scan of everything that is executed
PIN=$(cd "$KD/chk/$SUCC/scripts" && sha256sum -c --strict SHA256SUMS 2>&1 | tr '\n' ' ') || true
case $PIN in *FAILED*|*"No such"*|"") echo "STOP the manifest does not verify here: $PIN"; exit 2;; esac
if grep -rIl $'\r' "$KD/chk/$SUCC/scripts" "$KD/chk/$SUCC/rehearsal/rehearse-d4.sh" "$KD/chk/$RELR/stub-server.cjs" "$KD/chk/$RELR/make-release.mjs" > "$KD/cr.txt" 2> /dev/null && [ -s "$KD/cr.txt" ]; then
  echo "STOP CR bytes in the staged scripts: $(tr '\n' ' ' < "$KD/cr.txt")"; exit 2; fi
# 3. the host script, from git bytes, with CRs removed; it must equal the copy inside the stage tar
git -C "$WT" show "$T:$SUCC/rehearsal/rehearse-d4.sh" | tr -d '\r' > "$KD/ship/rehearse-d4.sh"
[ -s "$KD/ship/rehearse-d4.sh" ] && cmp -s "$KD/ship/rehearse-d4.sh" "$KD/chk/$SUCC/rehearsal/rehearse-d4.sh" || { echo "STOP rehearse-d4.sh differs between git show and the stage tar"; exit 2; }
# 4. the bundle: refs of a private scratch repository only
OBJ=$(git -C "$WT" rev-parse --path-format=absolute --git-path objects) && [ -d "$OBJ" ] || { echo "STOP cannot locate the object store of $WT"; exit 2; }
SCR=$KD/scratch.git; git init -q --bare "$SCR" && printf '%s\n' "$OBJ" > "$SCR/objects/info/alternates" || { echo "STOP scratch repository"; exit 2; }
for r in "main $BASE" "d4-cand $CAND" "d4-pcand $PCAND" "d4-dev5 $DEV5" "d4-supc $SUPC" "d4-merge1 $MERGE1" "d4-old $OLD" "d4-serve $SERVE" "d4-tested $TESTED" "d4-prev $PREV"; do
  read -r rname rsha <<< "$r"; git -C "$SCR" update-ref "refs/heads/$rname" "$rsha" || { echo "STOP update-ref $rname"; exit 2; }
done
git -C "$SCR" bundle create "$KD/ship/rehearse.bundle" refs/heads/main refs/heads/d4-cand refs/heads/d4-pcand refs/heads/d4-dev5 refs/heads/d4-supc refs/heads/d4-merge1 refs/heads/d4-old refs/heads/d4-serve refs/heads/d4-tested refs/heads/d4-prev > /dev/null 2>&1 \
  && git -C "$SCR" bundle verify "$KD/ship/rehearse.bundle" > /dev/null 2>&1 || { echo "STOP bundle create/verify failed"; exit 2; }
{ echo "== rehearse-d4-run $RID $(date -u +%FT%TZ) workstation $(hostname); worktree $WT"
  echo "[T] $T   git get-tar-commit-id of the stage tar: $(git get-tar-commit-id < "$KD/ship/stage.tar")"
  echo "[SELF] the running rehearse-d4-run.sh equals $T:$SUCC/rehearsal/rehearse-d4-run.sh (CRs ignored)"
  echo "[STAGE] git archive of $SUCC and $RELR only: $(wc -c < "$KD/ship/stage.tar") bytes, sha256 $(sha256sum < "$KD/ship/stage.tar" | cut -c1-64)"
  echo "[BUNDLE] refs: $(git -C "$SCR" bundle list-heads "$KD/ship/rehearse.bundle" | sed 's/ refs\/heads\// /' | awk '{print $2"="substr($1,1,8)}' | tr '\n' ' '): $(wc -c < "$KD/ship/rehearse.bundle") bytes, sha256 $(sha256sum < "$KD/ship/rehearse.bundle" | cut -c1-64)"
  echo "[HOSTSCRIPT] rehearse-d4.sh (git show, CR removed): sha256 $(sha256sum < "$KD/ship/rehearse-d4.sh" | cut -c1-64)"
  echo "[PIN] workstation: $PIN SHA256SUMS digest $(sha256sum < "$KD/chk/$SUCC/scripts/SHA256SUMS" | cut -c1-64)"
  echo "[NM] $NMHOST (its package-lock.json must hash to CAND 24a21815's; the host checks)"; } | tee -a "$RUN"
# 5. ONE ssh connection: unpack, run, (the host script removes the stage dir at exit)
REMOTE='set -u; S=$(mktemp -d /mnt/ssd/afldb-d4-stage.XXXXXX) || exit 97; if tar -C "$S" -xf - && mkdir "$S/stage" && tar -C "$S/stage" -xf "$S/stage.tar" && rm -f "$S/stage.tar"; then :; else rm -rf "$S"; echo "D4REH TRANSPORT FAILED"; exit 98; fi; exec bash "$S/rehearse-d4.sh" "$S/stage" "$S/rehearse.bundle" '"$NMHOST"
REMOTE=$(printf '%s' "$REMOTE" | tr -d '\r')
tar -C "$KD/ship" -cf - . | "${DEVSSH[@]}" "$REMOTE" 2>&1 | tee -a "$RUN"
RC1=${PIPESTATUS[1]}
echo "== ssh 1 exit $RC1" >> "$RUN"
sleep 6   # the owner's home firewall IPS blocks bursts of SSH connections: keep them few and spaced
RES='echo "D4REH RESIDUE-CHECK $(date -u +%FT%TZ) stage-dirs=$(ls -d /mnt/ssd/afldb-d4-stage.* 2>/dev/null | wc -l) workspaces=$(ls -d /mnt/ssd/afldb-d4-rehearsal.* 2>/dev/null | wc -l) units=$(systemctl --user list-units --all --no-legend "afldb-d4-reh*" 2>/dev/null | wc -l) unitfiles=$(ls -d $HOME/.config/systemd/user/afldb-d4-reh* 2>/dev/null | wc -l)"'
"${DEVSSH[@]}" "$RES" 2>&1 | tr -d '\r' >> "$RUN"
# 6. verdicts
np=$(grep -c '^REH PASS ' "$RUN"); nf=$(grep -c '^REH FAIL ' "$RUN"); ns=$(grep -c '^REH SKIPPED ' "$RUN")
hv=$(grep '^D4 REHEARSAL RESULT ' "$RUN" | tail -n 1); hn=$(grep -c '^D4 REHEARSAL RESULT ' "$RUN")
cl1=$(grep -c '^CLEANUP unit removed: yes; workspace .* removed: yes$' "$RUN"); cl2=$(grep -c '^CLEANUP stage dir .* removed: yes$' "$RUN")
rs=$(grep -c '^D4REH RESIDUE-CHECK .* stage-dirs=0 workspaces=0 units=0 unitfiles=0$' "$RUN")
sec=$(grep -ciE 'PRIVATE KEY|postgres(ql)?://|password=|[A-Z_]*SECRET=[0-9A-Za-z+/_-]{16,}|\$[0-9y]\$[^ ]{8,}' "$RUN")
say() { printf '%s\n' "$*" | tee -a "$RUN"; }
say "secret scan of $RID-run.txt: $sec match(es) for private key blocks, DSNs, password= assignments, SECRET= values or crypt hashes"
say "[host verdict] ${hv:-none printed}"
say "counts in the run file: $np REH PASS, $nf REH FAIL, $ns REH SKIPPED; host cleanup lines $cl1/$cl2; residue line $rs"
if [ "$RC1" = 0 ] && [ "$hn" = 1 ] && [[ $hv == "D4 REHEARSAL RESULT PASS: "* ]] && [ "$nf" = 0 ] && [ "$cl1" = 1 ] && [ "$cl2" = 1 ] && [ "$rs" = 1 ] && [ "$sec" = 0 ]; then
  say "D4 REHEARSAL DRIVER RESULT PASS ($np passed, $ns skipped; residue none; ssh exit 0)"; exit 0
else
  say "D4 REHEARSAL DRIVER RESULT FAIL (ssh exit $RC1; host verdicts $hn; pass=$np fail=$nf skipped=$ns; cleanup $cl1/$cl2; residue $rs; secret matches $sec)"; exit 1
fi
