#!/usr/bin/env bash
# d4p4-host.sh (D4 successor rehearsal, 1 Dec 2026). REHEARSAL ONLY: runs on streamanator (the DEV host) as arm, never on production.
# Driven by d4p4-run.sh on the workstation over ONE ssh connection. It builds one image from the pinned base of the r6/r7/r8 harnesses
# (sha256:d71c0b28..., Ubuntu 24.04) plus the sudo package (the build is the only step with network), then runs every scenario in its OWN
# disposable container: --network none, never --privileged, no bind mount, one added capability (CAP_SYS_PTRACE, which production root has
# and Docker's default set lacks, so root can read /proc/<pid>/fd of arm's processes and name them as use-lease holders exactly as on
# production); the scenario files reach it as a tar on stdin and are owned by root. This host's Node 22 binary is copied into the image
# for the real release.mjs. Every account, group and sudoers change happens inside those containers; streamanator's own accounts,
# groups, sudoers and keys are never touched. On exit it removes the containers, the image and the workspace, and prints the residue.
# SOURCE: docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r10-20261128/phase4/p4-host.sh (r10, extended r11 to r13), git blob
# 2d6c74806fc3da1e5e5a15b187113868e93f87d0 (`git rev-parse 18a018d6:<that path>`). The body below is that file's lines 11-45 with ONLY
# these changes: labels, image, container names, workspace pattern and the residue line renamed r12p4 -> d4p4 (R12P4 -> D4P4); the
# scenario file run in each container is d4p4-scen.sh (was p4-scen.sh); the first echo says d4p4-host. Kept: the pinned base image check
# (the base is never pulled), the AARNet mirror fallback, the Node 22 copy, --network none, --cap-add SYS_PTRACE only, the cleanup trap.
# D4 AMENDED (2 Dec 2026), the only changes to the body above: (1) the image's one apt-get install line gains the packages `git tzdata`
# (it read `sudo`; the same single network step): the op-* scenarios clone a git bundle as arm and need real Australia/Melbourne zone
# data (AEDT/AEST) for the shipped scripts' sitting-date check; (2) the file set tarred into each scenario's container excludes
# ./rehearse.bundle unless the scenario name starts with `op-` (d4p4-run.sh adds the bundle to the sent files; the other scenarios never
# see it). Header text above is kept as history. Everything else, including --network none and the single added capability, is unchanged.
# CAND-M RE-PIN (22 Dec 2026; owner decision D-R1b): NO executable change. This file carries no CAND literal (the candidate, its blobs and the bundle's main are in
# d4p4-run.sh and d4p4-scen.sh; the review F-006 checklist named it only because it ships the bundle to the op-* scenarios, which it still does). The image, the
# --network none rule and the single added capability are unchanged; the Node 22 binary copied in is the DEV host's v22.23.2, the version CAND-M's tools run on.
# Usage: bash d4p4-host.sh <WS> <RID> <scenario>...
# Usage: bash p4-host.sh <WS> <RID> <scenario>...
set -uo pipefail; export LC_ALL=C
[ "$(hostname)" != afldb-prod ] || { echo "REFUSED: rehearsal never runs on production"; exit 2; }
WS=${1:?workspace}; RID=${2:?rid}; shift 2
[[ $RID =~ ^[A-Za-z0-9-]{1,24}$ ]] && [ -d "$WS/fix" ] && [ -O "$WS" ] && [[ $WS == "$HOME"/d4p4-ws.* ]] || { echo "STOP not this run's private workspace: $WS ($RID)"; exit 2; }
PIN=sha256:d71c0b286c54a7cc48645aa8d4d9d0c57e4260128cb91a6fb18c29d7589205ba
IMG=d4p4-$RID:1; LBL=d4p4.run=$RID
cache() { docker system df 2>/dev/null | awk '/^Build Cache/ {print $2 " entries, " $4}'; }
cleanup() {
  docker ps -aq --filter "label=$LBL" | xargs -r docker rm -f > /dev/null
  docker rmi "$IMG" > /dev/null 2>&1
  rm -rf "$WS"
  echo "D4P4 RESIDUE containers=$(docker ps -aq --filter "label=$LBL" | wc -l) images=$(docker images -q --filter "label=$LBL" | wc -l) workspace=$([ -e "$WS" ] && echo present || echo removed) d4p4-workspaces=$(ls -d "$HOME"/d4p4-ws.* 2>/dev/null | wc -l) base-image=$(docker image inspect -f '{{.Id}}' "$PIN" 2>/dev/null | cut -c1-19) build-cache=[$(cache)]"
}
trap cleanup EXIT
echo "== d4p4-host $RID $(date -u +%FT%TZ) host=$(hostname) id=[$(id)] docker $(docker version -f '{{.Server.Version}}') build-cache-before=[$(cache)]"
docker image inspect "$PIN" > /dev/null 2>&1 || { echo "STOP the pinned base image $PIN is not present (it is never pulled by this harness)"; exit 1; }
mkdir -p "$WS/build"
NODEBIN=/home/arm/.nvm/versions/node/v22.23.2/bin/node   # r12: the DEV host's Node 22 (the version production runs)
cp "$NODEBIN" "$WS/build/node" || { echo "STOP cannot copy $NODEBIN"; exit 1; }
# r13 (29 Nov 2026, environment): streamanator could not reach archive.ubuntu.com or security.ubuntu.com (08:17Z); if the first
# apt-get update reports Err:, the build rewrites the image's apt sources to the AARNet mirror (apt still verifies the signed
# Release files). With the archive reachable the build is unchanged. The bytes under test are not affected.
printf 'FROM %s\nLABEL %s\nENV DEBIAN_FRONTEND=noninteractive\nRUN apt-get update 2>&1 | grep -q "^Err:" && sed -i "s#http://archive.ubuntu.com/ubuntu#http://mirror.aarnet.edu.au/pub/ubuntu/archive#g; s#http://security.ubuntu.com/ubuntu#http://mirror.aarnet.edu.au/pub/ubuntu/archive#g" /etc/apt/sources.list.d/ubuntu.sources; true\nRUN apt-get update && apt-get install -y --no-install-recommends sudo git tzdata && rm -rf /var/lib/apt/lists/*\nCOPY node /usr/local/bin/node\nRUN chmod 0755 /usr/local/bin/node && /usr/local/bin/node -v\n' "$PIN" "$LBL" > "$WS/build/Dockerfile"
docker build --label "$LBL" -t "$IMG" "$WS/build" > "$WS/build/build.out" 2>&1 || { tail -20 "$WS/build/build.out"; echo "STOP image build failed"; exit 1; }
echo "node in the image: $(sha256sum < "$WS/build/node" | cut -c1-16) $("$NODEBIN" -v) (from $NODEBIN)"
echo "image $IMG id $(docker image inspect -f '{{.Id}}' "$IMG" | cut -c1-19) from $PIN (tags $(docker image inspect -f '{{.RepoTags}} entrypoint {{.Config.Entrypoint}}' "$PIN"): an Ubuntu 24.04 userland; the entrypoint is replaced by /bin/bash)"
echo "files sent: $(cd "$WS/fix" && sha256sum -- * | awk '{printf "%s %s; ", substr($1, 1, 16), $2}')"
for n in "$@"; do
  [[ $n =~ ^[a-z0-9-]{1,32}$ ]] || { echo "STOP bad scenario name $n"; exit 2; }
  echo "== scenario $n $(date -u +%T)"
  ex=(--exclude=./rehearse.bundle); [[ $n == op-* ]] && ex=()   # D4 amended (2 Dec): the git bundle reaches the op-* scenarios only
  tar -C "$WS/fix" ${ex[@]+"${ex[@]}"} -cf - . | docker run -i --rm --pull never --name "d4p4-$RID-$n" --label "$LBL" --network none --cap-add SYS_PTRACE --hostname afldb-prod --entrypoint /bin/bash "$IMG" \
    -c 'mkdir -m 700 /root/p4 && tar -C /root/p4 -xf - && chown -R root:root /root/p4 && exec /bin/bash /root/p4/d4p4-scen.sh "$0"' "$n" 2>&1
  echo "== scenario $n exit $? containers-left=$(docker ps -aq --filter "label=$LBL" | wc -l)"
done
