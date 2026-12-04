#!/usr/bin/env bash
# g0date-container.sh: the DEV half of the G0 date proof (g0date-run.sh part 2). REHEARSAL ONLY: runs on streamanator as arm (mode host) and
# in a disposable --network none container (modes notprod, prod); never on production (REFUSED when the host is named afldb-prod).
#   host <WS> <RID> <D> <N> <D-1> <N+1>   one container per mode from a local image (G0DATE_IMAGE, else the first r7v-sysd-* image;
#                                         nothing is built, pulled or installed): no --privileged, no extra capabilities, the bundle
#                                         mounted read-only at /in/bundle
#   notprod|prod <D> <N> <D-1> <N+1>      inside the container: lay the SHIPPED bundle out as install-verify.sh does (/usr/local/lib/
#                                         afldb-verify, root:root, 0755 for the entry/dispatch/cores/py/rootfacts/settle-failure scripts
#                                         and 0644 otherwise, SHA256SUMS included; the account afldb-verify as the installer creates
#                                         it), verify the installed files against the shipped SHA256SUMS, then run the REAL g0-core.sh
#                                         the way the dispatcher does (env -i PATH=/usr/sbin:/usr/bin LC_ALL=C bash --noprofile --norc)
# Output is machine-read by g0date-run.sh: lines "CT ...", "CASE <label> user=<u> args=[...] exit=<n>" and "CASE-OUT <label> <line>".
set -uo pipefail; export LC_ALL=C
MODE=${1:-}; shift || true
VB=/usr/local/lib/afldb-verify
case $MODE in
host)
  [ "$(hostname)" != afldb-prod ] || { echo "REFUSED: rehearsal never runs on production"; exit 2; }
  WS=${1:?workspace}; RID=${2:?rid}; D=${3:?D}; N=${4:?N}; DM=${5:?D-1}; NP=${6:?N+1}
  [[ $RID =~ ^[a-z0-9]{2,16}$ ]] || { echo "STOP bad RID"; exit 2; }
  IMG=${G0DATE_IMAGE:-$(docker images --format '{{.Repository}}:{{.Tag}}' | grep -m1 '^r7v-sysd-')}
  [ -n "$IMG" ] || { echo "STOP no local image to run (set G0DATE_IMAGE=<local image>); nothing is built or pulled"; exit 2; }
  echo "HOST $(hostname) user=$(id -un) docker=$(docker version -f '{{.Server.Version}}') image=$IMG id=$(docker image inspect -f '{{.Id}}' "$IMG")"
  for spec in notprod:g0date-notprod prod:afldb-prod; do
    m=${spec%%:*}; hn=${spec#*:}
    echo "HOST == container mode=$m hostname=$hn (--network none, no --privileged, no added capabilities; bundle read-only at /in)"
    docker run --rm --label "g0date.run=$RID" --network none --hostname "$hn" -v "$WS:/in:ro" --entrypoint bash "$IMG" \
      /in/g0date-container.sh "$m" "$D" "$N" "$DM" "$NP"; echo "HOST container $m exit=$?"
  done
  echo "HOST containers still present with label g0date.run=$RID: $(docker ps -aq --filter "label=g0date.run=$RID" | wc -l)";;
notprod|prod)
  D=${1:?D}; N=${2:?N}; DM=${3:?D-1}; NP=${4:?N+1}; SRC=/in/bundle
  echo "CT mode=$MODE hostname=$(cat /proc/sys/kernel/hostname) uid=$(id -un) os=$(. /etc/os-release && echo "$PRETTY_NAME") utc=$(date -u +%FT%TZ)"
  TODAY=$(TZ=Australia/Melbourne date +%F); echo "CT TZ=Australia/Melbourne date: $(TZ=Australia/Melbourne date '+%a %F %T %Z (%z)') TODAY=$TODAY"
  echo "CT zoneinfo: $(ls -l /usr/share/zoneinfo/Australia/Melbourne | tr -s ' ' | cut -d' ' -f5-)"
  # the account as install-verify.sh:106-108 creates it
  getent group afldb-verify > /dev/null || groupadd --system afldb-verify || exit 1
  getent passwd afldb-verify > /dev/null || useradd --system --gid afldb-verify --home-dir /var/lib/afldb-verify --no-create-home --shell /bin/sh afldb-verify || exit 1
  # the bundle as install-verify.sh:119-124 lays it out
  install -d -o root -g root -m 0755 "$VB" || exit 1
  n=0
  for f in $(ls -A "$SRC"); do
    case $f in afldb-verify-entry|afldb-verify-dispatch|*-core.sh|afldb-verify-py|afldb-verify-rootfacts|afldb-settle-failure-status.sh) m=0755;; *) m=0644;; esac
    install -o root -g root -m "$m" "$SRC/$f" "$VB/$f" || exit 1; n=$((n + 1))
  done
  echo "CT installed $n shipped bundle files in $VB; bundle digest (sha256 of SHA256SUMS) $(sha256sum < "$VB/SHA256SUMS" | cut -c1-64)"
  (cd "$VB" && sha256sum -c --strict --quiet SHA256SUMS) && echo "CT installed files verify against the shipped SHA256SUMS" || { echo "CT STOP installed files do not verify"; exit 1; }
  echo "CT g0-core.sh line 18: $(sed -n 18p "$VB/g0-core.sh")"
  runcase() { # label user [arg...]: one real core run as the dispatcher starts it; every output line is returned
    local label=$1 user=$2 out rc; shift 2
    out=$(runuser -u "$user" -- env -i PATH=/usr/sbin:/usr/bin LC_ALL=C bash --noprofile --norc "$VB/g0-core.sh" "$@" 2>&1); rc=$?
    echo "CASE $label user=$user args=[$*] exit=$rc"
    printf '%s\n' "$out" | sed "s/^/CASE-OUT $label /"
  }
  skipday() { echo "CASE $1 SKIPPED today ($TODAY) equals the argument: past line 21 the core would read production state; nothing to prove here"; }
  if [ "$MODE" = notprod ]; then
    # wrong hostname: a date the regex accepts gets past line 18 and stops at the host check (line 19); a refused date stops at line 18
    runcase n-D nobody "$D"; runcase n-N nobody "$N"
    runcase n-DM nobody "$DM"; runcase n-NP nobody "$NP"; runcase n-1124 nobody 2026-11-24; runcase n-1129 nobody 2026-11-29
    runcase n-empty nobody ''; runcase n-noarg nobody
    runcase n-verify-D afldb-verify "$D"
  else
    # right hostname, right user: the date check on line 21 (today in Australia/Melbourne must equal the argument)
    if [ "$TODAY" = "$D" ]; then skipday p-D; else runcase p-D afldb-verify "$D"; fi
    if [ "$TODAY" = "$N" ]; then skipday p-N; else runcase p-N afldb-verify "$N"; fi
    runcase p-DM afldb-verify "$DM"; runcase p-NP afldb-verify "$NP"; runcase p-1124 afldb-verify 2026-11-24; runcase p-empty afldb-verify ''
    runcase p-nobody-D nobody "$D"
  fi;;
*) echo "STOP unknown mode '$MODE'"; exit 2;;
esac
