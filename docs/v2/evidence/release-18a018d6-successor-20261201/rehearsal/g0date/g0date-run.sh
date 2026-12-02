#!/usr/bin/env bash
# g0date-run.sh: the G0 DATE PROOF for a re-dated verify packet (successor packet, 2 Dec 2026). PREPARED, NOT RUN AT THE SITTING.
# Usage (workstation Git Bash, inside the worktree that holds this file):   bash g0date-run.sh <REV> <RID>
#   REV  the commit whose bytes are tested. EVERY byte tested comes from git objects of REV (git show / git archive); the working tree is
#        never read, and this running file must equal REV's copy of itself (else STOP before anything else).
#   RID  a lowercase run id (a-z0-9, 2-16 characters), used for the DEV workspace and container label.
# It derives the two accepted dates from REV's bundle/g0-core.sh line 18: DAY=${1:-}; [[ $DAY =~ ^(D|N)$ ]] || { echo "STOP usage: ...
# <YYYY-MM-DD Melbourne date of the run, ...>"; exit 2; }, with N = D + 1 day (GNU date), and cross-checks D against the SITTING_DATE
# literal of REV's r1-p1-precheck.sh (p2, p3 and rawhead too) whenever that literal is dated. It then proves, with exit codes and exact lines:
#   1 SHAPE      the two seds of r1-ready.sh:128-129 (and the decision block that follows them, run verbatim against a throwaway repo
#                holding REV's R7/verify) read the regex from g0-core.sh and the wrapper; it accepts D and N and refuses D-1, N+1, 2026-11-24,
#                2026-11-29; the usage line keeps the prefix r1-next-morning.sh:114 matches; build-sums.sh --check passes on an export of REV's
#                R7/verify; its diff against b83a7130 touches only g0-core.sh:18, the wrapper's :84 :91 :378, README.md and the two SHA256SUMS;
#                bundle/a2-core.sh is the same blob.
#   2 REAL CORE  on DEV (streamanator, ssh to arm@10.0.40.100 only), in disposable --network none containers, the bundle from REV laid out as
#                install-verify.sh lays it out, the real g0-core.sh run as the dispatcher runs it: D and N get past line 18 (then STOP at the
#                host/user check; on hostname afldb-prod as afldb-verify, STOP "today (Melbourne) is <today>, not <D>"); D-1, N+1, 2026-11-24
#                and an empty argument STOP usage.
#   3 REAL WRAPPER  afldb-verify-call.sh from a REV export, run in Git Bash with a fixture known_hosts and a RECORDING FAKE ssh
#                (AFLDB_VERIFY_SSH, g0date-fake-ssh.sh) and PATH trap scripts for ssh, ssh-keygen, scp and sftp: g0 D and g0 N pass :378 and
#                reach the G0a call (the fake answers 255); D-1, N+1, 2026-11-24, 2026-11-29 print usage and exit 2 with no verifier call. Both
#                the rehearsal transport (no ssh before the G0a call) and the production-stub transport (one `ssh -G` answer first) are run.
# No production host, no D:/dev/afldb, no sudo, no lxc/wsl, no git write other than inside a mktemp repository. DEV is reached only as
# `ssh -i ~/.ssh/afldb_dev -o BatchMode=yes arm@10.0.40.100`, at least 9 s apart. Optional: G0DATE_LOG=<file> (append every line),
# G0DATE_IMAGE=<local image on DEV> (default: the first r7v-sysd-* image there; nothing is built or pulled).
# Exit: 0 every check PASS; 1 a check FAILED; 2 STOP before the proof could start (usage, wrong form of line 18, self mismatch, no DEV).
# Last line: "G0DATE RESULT PASS|FAIL rev=<sha> D=<D> N=<N> ...".
set -uo pipefail; export LC_ALL=C
[ $# = 2 ] && [ -n "$1" ] && [[ $2 =~ ^[a-z0-9]{2,16}$ ]] || { echo "usage: bash g0date-run.sh <REV> <RID: lowercase a-z0-9, 2-16 characters>"; exit 2; }
REV=$1; RID=$2
SELFD=$(cd "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P) || exit 2
SELF=$SELFD/$(basename -- "${BASH_SOURCE[0]}")
TOP=$(git -C "$SELFD" rev-parse --show-toplevel 2> /dev/null) || { echo "STOP this file is not inside a git worktree"; exit 2; }
REL=$(git -C "$SELFD" rev-parse --show-prefix)$(basename -- "$SELF")
COMMIT=$(git -C "$TOP" rev-parse --verify --quiet "$REV^{commit}") || { echo "STOP unknown revision $REV"; exit 2; }
PKT=docs/v2/evidence/release-18a018d6-successor-20261201
R7=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128
GD=$PKT/rehearsal/g0date
BASE=b83a71307e53f82ba92d1d113ea10cfb1c84df9d
LOGF=${G0DATE_LOG:-}
say() { printf '%s\n' "$*"; [ -z "$LOGF" ] || printf '%s\n' "$*" >> "$LOGF"; }
stop() { say "G0DATE STOP $*"; exit 2; }
gs() { git -C "$TOP" show "$COMMIT:$1"; }
NPASS=0; NF=0
chk() { # chk <label> <0 for pass> <evidence>
  if [ "$2" = 0 ]; then NPASS=$((NPASS + 1)); say "PASS $1: $3"; else NF=$((NF + 1)); say "FAIL $1: $3"; fi
}
say "== g0date-run $(date -u +%FT%TZ) rev=$COMMIT rid=$RID bash=${BASH_VERSION} git=$(git --version | cut -d' ' -f3) host=$(hostname) user=$(id -un)"
git -C "$TOP" cat-file -e "$COMMIT:$REL" 2> /dev/null || stop "this driver ($REL) is not in $COMMIT: run the copy that belongs to the revision under test"
cmp -s <(gs "$REL") "$SELF" || stop "the running driver differs from $COMMIT:$REL (run the revision's own copy; the working tree is not the test subject)"
say "self: the running driver equals $COMMIT:$REL (sha256 $(sha256sum < "$SELF" | cut -c1-16)...)"
for f in "$R7/verify/bundle/g0-core.sh" "$R7/verify/afldb-verify-call.sh" "$R7/verify/build-sums.sh" "$PKT/scripts/r1-ready.sh" \
  "$PKT/scripts/r1-next-morning.sh" "$PKT/scripts/r1-p1-precheck.sh" "$GD/g0date-container.sh" "$GD/g0date-fake-ssh.sh"; do
  git -C "$TOP" cat-file -e "$COMMIT:$f" 2> /dev/null || stop "$f is not in $COMMIT"
done
W=$(mktemp -d) || stop "mktemp"; trap 'rm -rf "$W"' EXIT

# ---- the dates: g0-core.sh line 18 at REV, N = D + 1 day
L18=$(gs "$R7/verify/bundle/g0-core.sh" | sed -n 18p)
re18='^DAY=\$\{1:-\}; \[\[ \$DAY =~ \^\(([0-9]{4}-[0-9]{2}-[0-9]{2})\|([0-9]{4}-[0-9]{2}-[0-9]{2})\)\$ \]\] \|\| \{ echo "STOP usage: <YYYY-MM-DD Melbourne date of the run, ([^"]*)"; exit 2; \}$'
[[ $L18 =~ $re18 ]] || stop "g0-core.sh:18 at $COMMIT is not the re-dated form ^(YYYY-MM-DD|YYYY-MM-DD)\$ (the form the verify packet takes once a sitting date is approved); it reads: $L18"
D=${BASH_REMATCH[1]}; N=${BASH_REMATCH[2]}; USAGE_TXT=${BASH_REMATCH[3]}
[ "$(date -u -d "$D" +%F 2> /dev/null)" = "$D" ] || stop "g0-core.sh:18 first date $D is not a calendar date"
[ "$(date -u -d "$D + 1 day" +%F)" = "$N" ] || stop "g0-core.sh:18 dates $D|$N: the second is not the first plus one day ($(date -u -d "$D + 1 day" +%F))"
DM=$(date -u -d "$D - 1 day" +%F); NP1=$(date -u -d "$N + 1 day" +%F)
say "dates: D=$D N=$N (D-1=$DM, N+1=$NP1); g0-core.sh:18 at REV:"; say "   $L18"
for s in r1-p1-precheck r1-p2-ff r1-p3-build r1-rawhead; do
  lit=$(gs "$PKT/scripts/$s.sh" | sed -n "s/^SITTING_DATE='\([^']*\)'.*\$/\1/p")
  if [ "$(grep -c . <<< "$lit")" != 1 ]; then stop "$s.sh has $(grep -c . <<< "$lit") SITTING_DATE literal lines (need exactly 1)"; fi
  if [[ $lit =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]]; then
    [ "$lit" = "$D" ] && chk "sitting-date $s.sh" 0 "SITTING_DATE='$lit' equals D" || chk "sitting-date $s.sh" 1 "SITTING_DATE='$lit' differs from D=$D"
  else say "info sitting-date $s.sh: SITTING_DATE='$lit' is not dated; not cross-checked"; fi
done

# ---- export of REV's R7/verify (git archive: bytes of the objects, never the working tree)
mkdir -p "$W/exp" && git -C "$TOP" archive "$COMMIT" -- "$R7/verify" | tar -x -C "$W/exp" || stop "git archive of $R7/verify"
V=$W/exp/$R7/verify
[ -f "$V/afldb-verify-call.sh" ] && [ -f "$V/bundle/g0-core.sh" ] || stop "the export of $R7/verify is incomplete"
say "export: $(find "$V" -type f | wc -l) files; carriage returns in bundle/* and the wrapper: $(cat "$V"/bundle/* "$V/afldb-verify-call.sh" | tr -cd '\r' | wc -c)"
BDIG=$(sha256sum < "$V/bundle/SHA256SUMS" | cut -c1-64)
say "bundle digest (sha256 of bundle/SHA256SUMS at REV): $BDIG"

say "== 1 SHAPE"
# 1a. the exact wrapper lines (g0-core.sh:18 is matched above in full)
W378=$(sed -n 378p "$V/afldb-verify-call.sh"); W91=$(sed -n 91p "$V/afldb-verify-call.sh"); W84=$(sed -n 84p "$V/afldb-verify-call.sh")
EXP378=$(printf '    [ $# = 1 ] && [[ $1 =~ ^(%s|%s)$ ]] || usage; D=$1' "$D" "$N")
[ "$W378" = "$EXP378" ] && chk "wrapper :378" 0 "$W378" || chk "wrapper :378" 1 "reads [$W378], expected [$EXP378]"
if [[ $W91 == AEDT=39600* && $W91 == *"$D"* && $W91 == *"$N"* && $W91 != *2026-11-24* ]]; then chk "wrapper :91" 0 "AEDT=39600 comment names $D and $N: $W91"
else chk "wrapper :91" 1 "reads [$W91]: must keep AEDT=39600 and name $D and $N, not the 24-29 Nov list"; fi
[[ $W84 =~ ^BUNDLE_SHA=([0-9a-f]{64})\  ]] && [ "${BASH_REMATCH[1]}" = "$BDIG" ] && chk "wrapper :84" 0 "BUNDLE_SHA=$BDIG equals the digest of bundle/SHA256SUMS" \
  || chk "wrapper :84" 1 "BUNDLE_SHA line does not pin $BDIG: [${W84:0:100}]"
# 1b. the consumers, copied from REV and run as they are: r1-ready.sh's g0re/wre seds and the decision block after them
RR=$(gs "$PKT/scripts/r1-ready.sh"); GLN=$(grep -n '^g0re=' <<< "$RR" | head -1 | cut -d: -f1); WLN=$(grep -n '^wre=' <<< "$RR" | head -1 | cut -d: -f1)
BLK=$(awk '/^g0re=/{f=1} f&&/^$/{exit} f' <<< "$RR")
[ -n "$GLN" ] && [ "$WLN" = $((GLN + 1)) ] && [ "$(grep -c . <<< "$BLK")" -ge 5 ] || stop "r1-ready.sh at REV has no g0re=/wre= block I can run (g0re line '$GLN', wre line '$WLN')"
say "r1-ready.sh at REV: g0re= on line $GLN, wre= on line $WLN (the brief names 128-129); decision block $(grep -c . <<< "$BLK") lines, run verbatim:"
say "   $(grep '^g0re=' <<< "$RR" | cut -c1-230)"; say "   $(grep '^wre=' <<< "$RR" | cut -c1-230)"
mkdir -p "$W/ck/$R7" && cp -r "$V" "$W/ck/$R7/verify" && git init -q "$W/ck" && git -C "$W/ck" -c core.autocrlf=false add -A > /dev/null 2>&1 \
  && git -C "$W/ck" -c user.name=g0date -c user.email=g0date@invalid -c commit.gpgsign=false -c core.hooksPath=/dev/null commit -q -m "g0date export of $COMMIT" > /dev/null \
  || stop "throwaway repository for r1-ready.sh"
CK=$W/ck; R1OUT=
ok() { R1OUT="ok $1: $2"; }; pend() { R1OUT="pend $1: $2"; }
r1ready() { local SD=$1 SD_OK=1 ND g0re wre; R1OUT=; eval "$BLK"; echo "$g0re" > "$W/g0re"; echo "$wre" > "$W/wre"; }
r1ready "$D"; G0RE=$(cat "$W/g0re"); WRE=$(cat "$W/wre")
[ -n "$G0RE" ] && [ -n "$WRE" ] && [[ $G0RE != *' '* && $WRE != *' '* ]] && chk "r1-ready seds" 0 "g0re=$G0RE (g0-core.sh) wre=$WRE (wrapper): both read, no space" || chk "r1-ready seds" 1 "g0re=[$G0RE] wre=[$WRE]"
[[ $R1OUT == "ok g0-date:"* ]] && chk "r1-ready block, SD=$D" 0 "${R1OUT:0:230}" || chk "r1-ready block, SD=$D" 1 "${R1OUT:0:230}"
r1ready "$DM"; [[ $R1OUT == "pend g0-date:"* ]] && chk "r1-ready block, SD=$DM (D-1)" 0 "refused: ${R1OUT:0:150}" || chk "r1-ready block, SD=$DM (D-1)" 1 "$R1OUT"
r1ready "$N"; [[ $R1OUT == "pend g0-date:"* ]] && chk "r1-ready block, SD=$N (N as sitting date: N+1 is not accepted)" 0 "refused, as designed: ${R1OUT:0:150}" || chk "r1-ready block, SD=$N" 1 "$R1OUT"
for pair in "core:$G0RE" "wrapper:$WRE"; do
  nm=${pair%%:*}; rx=${pair#*:}
  for x in "$D" "$N"; do [[ $x =~ $rx ]] && chk "regex $nm accepts $x" 0 "rc=0" || chk "regex $nm accepts $x" 1 "refused"; done
  for x in "$DM" "$NP1" 2026-11-24 2026-11-29 "${D}0" "x$N" ""; do [[ $x =~ $rx ]] && chk "regex $nm refuses [$x]" 1 "accepted" || chk "regex $nm refuses [$x]" 0 "rc=1"; done
done
# 1c. the usage prefixes r1-next-morning.sh matches (core usage text from line 18; the wrapper's from its real output in part 3)
NMLINE=$(gs "$PKT/scripts/r1-next-morning.sh" | grep -n "grep -qE '^(STOP usage: <YYYY-MM-DD Melbourne date" | head -1); NMN=${NMLINE%%:*}; t=${NMLINE#*grep -qE \'}; PAT=${t%%\'*}
[ -n "$NMLINE" ] && [ -n "$PAT" ] || stop "r1-next-morning.sh at REV has no usage-prefix grep"
say "r1-next-morning.sh:$NMN prefix pattern: $PAT"
printf '%s\n' "STOP usage: <YYYY-MM-DD Melbourne date of the run, $USAGE_TXT" | grep -qE "$PAT" && chk "usage prefix (core)" 0 "STOP usage: <YYYY-MM-DD Melbourne date of the run, $USAGE_TXT" || chk "usage prefix (core)" 1 "the core's usage line no longer matches r1-next-morning.sh:$NMN"
[[ $USAGE_TXT == *"$D"* && $USAGE_TXT == *"$N"* ]] && say "info usage text names D and N: yes" || say "info usage text names D and N: NO ([$USAGE_TXT]); the owner would be told a stale date list"
# 1d. build-sums --check on the export
BS=$(bash "$V/build-sums.sh" --check 2>&1); rc=$?
[ "$rc" = 0 ] && chk "build-sums.sh --check (export of REV)" 0 "exit 0: $BS" || chk "build-sums.sh --check (export of REV)" 1 "exit $rc: $BS"
# 1e. the diff against b83a7130 (the reviewed R7 bytes)
git -C "$TOP" cat-file -e "$BASE^{commit}" 2> /dev/null || stop "baseline $BASE is not in this repository"
git -C "$TOP" diff --no-color --no-renames -U0 "$BASE" "$COMMIT" -- "$R7/verify" > "$W/base.diff"
git -C "$TOP" diff --no-color --no-renames --name-only "$BASE" "$COMMIT" -- "$R7/verify" | sed "s#^$R7/verify/##" > "$W/changed.txt"
say "diff of $R7/verify, $BASE..${COMMIT:0:8}: changed files: $(tr '\n' ' ' < "$W/changed.txt")"
UNEXP=; declare -A SEEN=()
while IFS=$'\t' read -r f os oc ns nc; do
  case $f in README.md|SHA256SUMS|bundle/SHA256SUMS) continue;; esac
  ok1=0
  if [ "$oc" = 1 ] && [ "$nc" = 1 ]; then
    case "$f:$os" in bundle/g0-core.sh:18|afldb-verify-call.sh:84|afldb-verify-call.sh:91|afldb-verify-call.sh:378) ok1=1; SEEN[$f:$os]=1;; esac; fi
  [ "$ok1" = 1 ] || UNEXP="$UNEXP $f:-$os,$oc/+$ns,$nc"
done < <(awk -v R="$R7/verify/" '/^diff --git /{f=$3; sub(/^a\//,"",f); sub(R,"",f); next}
  /^@@ /{ split($2,a,","); split($3,b,","); s=substr(a[1],2); c=(a[2]==""?1:a[2]); ns=substr(b[1],2); nc=(b[2]==""?1:b[2]); printf "%s\t%s\t%s\t%s\t%s\n", f, s, c, ns, nc }' "$W/base.diff")
while read -r f; do case $f in README.md|SHA256SUMS|bundle/SHA256SUMS|bundle/g0-core.sh|afldb-verify-call.sh) ;; *) UNEXP="$UNEXP file:$f";; esac; done < "$W/changed.txt"
MISS=; for k in bundle/g0-core.sh:18 afldb-verify-call.sh:84 afldb-verify-call.sh:91 afldb-verify-call.sh:378; do [ -n "${SEEN[$k]:-}" ] || MISS="$MISS $k"; done
[ -z "$UNEXP" ] && chk "diff vs $BASE touches only the allowed lines" 0 "g0-core.sh:18, wrapper :84 :91 :378 (one line each, same line count), README.md, the two SHA256SUMS" \
  || chk "diff vs $BASE touches only the allowed lines" 1 "UNEXPECTED:$UNEXP"
[ -z "$MISS" ] && chk "diff covers the four code lines" 0 "g0-core.sh:18, wrapper :84 :91 :378 all changed" || chk "diff covers the four code lines" 1 "not changed:$MISS"
say "changed code lines (git diff -U0):"; grep -E '^[-+][^-+]' "$W/base.diff" | grep -vE '^[-+][0-9a-f]{64}  ' | cut -c1-210 | sed 's/^/   /'
A1=$(git -C "$TOP" rev-parse "$BASE:$R7/verify/bundle/a2-core.sh"); A2=$(git -C "$TOP" rev-parse "$COMMIT:$R7/verify/bundle/a2-core.sh")
[ "$A1" = "$A2" ] && chk "bundle/a2-core.sh blob unchanged" 0 "blob $A1" || chk "bundle/a2-core.sh blob unchanged" 1 "$A1 -> $A2"

say "== 3 REAL WRAPPER (workstation Git Bash; recording fake ssh; PATH traps for ssh, ssh-keygen, scp, sftp)"
mkdir -p "$W/home/.ssh" "$W/fake" "$W/trap"; printf 'g0date placeholder, not a key\n' > "$W/home/.ssh/afldb_verify"; : > "$W/known_hosts"
printf '# g0date rehearsal config placeholder: the fake ssh never reads it\n' > "$W/rcfg"
gs "$GD/g0date-fake-ssh.sh" > "$W/fake/ssh"; chmod +x "$W/fake/ssh"
for t in ssh ssh-keygen scp sftp; do printf '#!/bin/sh\necho "TRAP-REAL-%s $*" >> "$G0DATE_FAKE_LOG"\nexit 255\n' "$t" > "$W/trap/$t"; chmod +x "$W/trap/$t"; done
FL=$W/fake.log; ALL_TRAP=0
wcall() { # <transport: rehearsal|production-stub> <accept|refuse> <date>
  local tp=$1 want=$2 arg=$3 out rc topt=() lbl g c n t xg=0
  if [ "$tp" = rehearsal ]; then topt=(--rehearsal "$W/rcfg" --key "$W/home/.ssh/afldb_verify"); else xg=1; fi   # production-stub: one ssh -G answer comes before the mode runs
  : > "$FL"
  out=$(HOME=$W/home PATH="$W/trap:$PATH" AFLDB_VERIFY_SSH=$W/fake/ssh G0DATE_FAKE_LOG=$FL bash "$V/afldb-verify-call.sh" --known-hosts "$W/known_hosts" "${topt[@]}" g0 "$arg" 2>&1); rc=$?
  lbl="wrapper $tp g0 $arg"
  g=$(grep -c '^FAKE-G' "$FL"); c=$(grep -c '^FAKE-CALL' "$FL"); t=$(grep -c '^TRAP' "$FL"); ALL_TRAP=$((ALL_TRAP + t))
  say "   [$lbl] exit=$rc; fake ssh log: -G x$g, call x$c; real-ssh traps hit: $t"
  if [ "$want" = accept ]; then
    n=$(grep -c "^-- G0a: production, g0 $arg\$" <<< "$out")
    grep -E '^(== afldb-verify-call|-- qualification|-- G0a|OWNER VERDICT)' <<< "$out" | cut -c1-260 | sed 's/^/      | /'; grep '^FAKE-CALL' "$FL" | cut -c1-240 | sed 's/^/      | /'
    [ "$rc" = 1 ] && [ "$n" = 1 ] && ! grep -q '^usage:' <<< "$out" && grep -q "^OWNER VERDICT G0 STOP transport=$tp .* date=$arg step=G0a " <<< "$out" \
      && [ "$c" = 1 ] && grep '^FAKE-CALL' "$FL" | grep -qE "\[g0 $arg [0-9a-f]{32}\]\$" && [ "$t" = 0 ] && [ "$g" = "$xg" ] \
      && chk "$lbl" 0 "past :378 (the line '-- G0a: production, g0 $arg' is printed), the one verifier call reached the fake ssh (255) and the wrapper answered OWNER VERDICT G0 STOP step=G0a, exit 1" \
      || chk "$lbl" 1 "expected exit 1, the G0a line, one fake call and no usage; got exit=$rc g0a-lines=$n calls=$c traps=$t"
  else
    grep -E '^usage:' <<< "$out" | cut -c1-140 | sed 's/^/      | /'
    [ "$rc" = 2 ] && grep -q '^usage: afldb-verify-call.sh ' <<< "$out" && grep -qE "$PAT" <<< "$out" && ! grep -q '^-- G0a' <<< "$out" && ! grep -q '^OWNER VERDICT' <<< "$out" \
      && [ "$c" = 0 ] && [ "$t" = 0 ] && [ "$g" = "$xg" ] \
      && chk "$lbl" 0 "usage printed (matches r1-next-morning.sh:$NMN), exit 2, no verifier call, no G0a line, no verdict" \
      || chk "$lbl" 1 "expected usage and exit 2 with no verifier call; got exit=$rc calls=$c traps=$t"
  fi
}
for tp in rehearsal production-stub; do
  wcall $tp accept "$D"; wcall $tp accept "$N"
  for x in "$DM" "$NP1" 2026-11-24 2026-11-29; do wcall $tp refuse "$x"; done
done
[ "$ALL_TRAP" = 0 ] && chk "no real ssh" 0 "no ssh, ssh-keygen, scp or sftp was started through PATH; the fake ssh was the only ssh called (its own log lines above)" || chk "no real ssh" 1 "$ALL_TRAP trap hit(s)"

say "== 2 REAL CORE, shipped bytes (DEV container; --network none)"
ST=$W/ct; mkdir -p "$ST/bundle" && cp -a "$V/bundle/." "$ST/bundle/" && gs "$GD/g0date-container.sh" > "$ST/g0date-container.sh" || stop "staging"
sleep 9; LASTSSH=$(date +%s)   # DEV ssh calls are at least 9 s apart, and apart from any call made just before this driver
devssh() { local now; now=$(date +%s); [ $((now - LASTSSH)) -ge 9 ] || sleep $((9 - now + LASTSSH)); LASTSSH=$(date +%s)
  ssh -i "$HOME/.ssh/afldb_dev" -o BatchMode=yes -o ConnectTimeout=20 arm@10.0.40.100 "$@"; }
REMOTE='ws=$(mktemp -d -p /mnt/ssd g0date-'"$RID"'.XXXXXX) || exit 97; tar -C "$ws" -xf - || { rm -rf "$ws"; exit 96; }; echo "DEV workspace $ws";
  '"${G0DATE_IMAGE:+G0DATE_IMAGE=$G0DATE_IMAGE }"'bash "$ws/g0date-container.sh" host "$ws" '"$RID $D $N $DM $NP1"'; rc=$?; rm -rf "$ws";
  echo "DEV workspace removed: $([ -e "$ws" ] && echo NO || echo yes); host-exit=$rc"; exit $rc'
tar -C "$ST" -cf - . | devssh "$REMOTE" > "$W/dev.out" 2>&1; DRC=$?
sed 's/^/   dev| /' "$W/dev.out" | while IFS= read -r l; do say "$l"; done
[ "$DRC" = 0 ] && chk "DEV run" 0 "ssh to arm@10.0.40.100, host script exit 0" || chk "DEV run" 1 "exit $DRC"
co() { grep "^CASE-OUT $1 " "$W/dev.out" | head -1 | cut -d' ' -f3-; }
ce() { sed -n "s/^CASE $1 user=[^ ]* args=.* exit=\([0-9]*\)\$/\1/p" "$W/dev.out" | head -1; }
cdev() { # <label> <usage|nothost|today|skipped> [expected line]
  local e l; e=$(ce "$1"); l=$(co "$1")
  if grep -q "^CASE $1 SKIPPED" "$W/dev.out"; then say "SKIP $1: $(grep "^CASE $1 SKIPPED" "$W/dev.out")"; return; fi
  case $2 in
    nothost) [ "$e" = 2 ] && [ "$l" = "STOP not afldb-prod as afldb-verify" ] && chk "core $1" 0 "exit 2, '$l' (the date regex accepted the argument)" || chk "core $1" 1 "exit=[$e] line=[$l]";;
    usage) [ "$e" = 2 ] && [[ $l == "STOP usage: <YYYY-MM-DD Melbourne date"* ]] && printf '%s\n' "$l" | grep -qE "$PAT" && chk "core $1" 0 "exit 2, '${l:0:90}...'" || chk "core $1" 1 "exit=[$e] line=[$l]";;
    today) [ "$e" = 2 ] && [ "$l" = "$3" ] && chk "core $1" 0 "exit 2, '$l'" || chk "core $1" 1 "exit=[$e] line=[$l] expected [$3]";;
  esac
}
for m in notprod prod; do
  grep -q "^HOST container $m exit=0" "$W/dev.out" && chk "container $m" 0 "ran and exited 0" || chk "container $m" 1 "did not exit 0"
done
[ "$(grep -c '^CT installed files verify against the shipped SHA256SUMS' "$W/dev.out")" = 2 ] && chk "installed bundle verifies" 0 "both containers: the files laid out under /usr/local/lib/afldb-verify verify against the shipped SHA256SUMS" || chk "installed bundle verifies" 1 "see dev log"
[ "$(grep -c "bundle digest (sha256 of SHA256SUMS) $BDIG\$" "$W/dev.out")" = 2 ] && chk "bundle digest on DEV" 0 "both containers: $BDIG = REV's digest = the wrapper's BUNDLE_SHA" || chk "bundle digest on DEV" 1 "differs from $BDIG"
[ "$(grep -cxF "CT g0-core.sh line 18: $L18" "$W/dev.out")" = 2 ] && chk "line 18 on DEV" 0 "the installed g0-core.sh:18 is REV's line 18, byte for byte" || chk "line 18 on DEV" 1 "installed line 18 differs from REV's"
TODAYC=$(sed -n 's/^CT TZ=Australia\/Melbourne date: .* TODAY=\([0-9-]*\)$/\1/p' "$W/dev.out" | tail -1)
grep -qE '^CT TZ=Australia/Melbourne date: .* (AEDT|AEST) ' "$W/dev.out" && [ "$TODAYC" = "$(date -u -d '+11 hours' +%F)" ] \
  && chk "container Melbourne zone" 0 "TZ=Australia/Melbourne date prints AEDT and TODAY=$TODAYC (= UTC+11 h date)" || chk "container Melbourne zone" 1 "TODAY=[$TODAYC]; see the CT TZ lines"
cdev n-D nothost; cdev n-N nothost; cdev n-verify-D nothost
for l in n-DM n-NP n-1124 n-1129 n-empty n-noarg p-DM p-NP p-1124 p-empty; do cdev $l usage; done
cdev p-D today "STOP today (Melbourne) is $TODAYC, not $D"; cdev p-N today "STOP today (Melbourne) is $TODAYC, not $N"; cdev p-nobody-D nothost
# the DEV leftovers
sleep 9; LASTSSH=$(date +%s)
LEFT=$(ssh -i "$HOME/.ssh/afldb_dev" -o BatchMode=yes -o ConnectTimeout=20 arm@10.0.40.100 "ls -d /mnt/ssd/g0date-$RID.* 2>/dev/null | wc -l; docker ps -aq --filter label=g0date.run=$RID | wc -l" 2> /dev/null | tr '\n' ' ')
[ "$LEFT" = "0 0 " ] && chk "DEV cleanup" 0 "no /mnt/ssd/g0date-$RID.* workspace and no container labelled g0date.run=$RID remain" || chk "DEV cleanup" 1 "leftovers: [$LEFT] (workspaces, containers)"

say "G0DATE RESULT $([ "$NF" = 0 ] && echo PASS || echo FAIL) rev=$COMMIT D=$D N=$N checks-pass=$NPASS checks-fail=$NF"
[ "$NF" = 0 ]
