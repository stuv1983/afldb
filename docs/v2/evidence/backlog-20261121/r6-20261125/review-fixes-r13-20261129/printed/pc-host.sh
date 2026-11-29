#!/usr/bin/env bash
# pc-host.sh (R6 r11, 29 Nov 2026): the DEV side of the printed-command rehearsal (pc-run.sh). REHEARSAL ONLY: runs on streamanator
# (the DEV host) as arm, never on production. pc-run.sh starts it over ONE ssh connection and then drives it through that
# connection's stdin with framed requests; every reply goes to stdout between `@@R11 BEGIN <seq>@@` and `@@R11 END <seq> rc=<n>@@`.
# It builds one image from the pinned base of the r6-r10 harnesses (sha256:d71c0b28..., Ubuntu 24.04, never pulled) plus
# openssh-client (ssh-keygen for adm-verify-stage) and the account afldb-admin (home /home/afldb-admin, 0750); the build is the only
# step with network. Each case gets its OWN container: --network none, never --privileged, no bind mount, no added capability,
# labelled; it is removed at the end of the case. Streamanator's own accounts, groups, sudoers and keys are never touched.
# Requests (one line, then an optional payload of exactly <n> bytes):
#   CASE <seq> <case>            start the case container (and the [ADM-ROOT] session lazily on the first ROOT request)
#   ROOT <seq> <block> <n>       append the block's bytes to the case's ONE root session (/usr/bin/bash --noprofile --norc, reading
#                                its script incrementally from a pipe; stdin of the commands is /dev/null) and wait for it to finish
#   ADM <seq> <cmd-base64> <n>   the ADM stand-in: the payload is the stdin of `bash -c <cmd>` run as afldb-admin in the container
#   TAMPER <seq> <path>          flip one bit of the byte in the middle of <path> (as root), the stand-in for a tampered transfer
#   PROBE <seq> <what>           harness observation as root (separate process, not the owner's session): dirs | key
#   ENDCASE <seq> <case>         end the root session, remove the container
#   QUIT <seq>                   clean up and exit
# Usage: bash pc-host.sh <WS> <RID>
set -uo pipefail; export LC_ALL=C; trap "" PIPE   # a write to an ended root session must fail, not kill this script
[ "$(hostname)" != afldb-prod ] || { echo "REFUSED: rehearsal never runs on production"; exit 2; }
WS=${1:?workspace}; RID=${2:?rid}
[[ $RID =~ ^[A-Za-z0-9-]{1,24}$ ]] && [ -d "$WS" ] && [ -O "$WS" ] && [[ $WS == "$HOME"/r11pc-ws.* ]] || { echo "STOP not this run's private workspace: $WS ($RID)"; exit 2; }
PIN=sha256:d71c0b286c54a7cc48645aa8d4d9d0c57e4260128cb91a6fb18c29d7589205ba
IMG=r11pc-$RID:1; LBL=r11pc.run=$RID
CTR=; RPID=; ROFF=0
cache() { docker system df 2>/dev/null | awk '/^Build Cache/ {print $2 " entries, " $4}'; }
cleanup() {
  { exec 7>&-; } 2> /dev/null
  docker ps -aq --filter "label=$LBL" | xargs -r docker rm -f > /dev/null
  docker rmi "$IMG" > /dev/null 2>&1
  rm -rf "$WS"
  echo "R11PC RESIDUE containers=$(docker ps -aq --filter "label=$LBL" | wc -l) images=$(docker images -q --filter "label=$LBL" | wc -l) workspace=$([ -e "$WS" ] && echo present || echo removed) r11pc-workspaces=$(ls -d "$HOME"/r11pc-ws.* 2>/dev/null | wc -l) base-image=$(docker image inspect -f '{{.Id}}' "$PIN" 2>/dev/null | cut -c1-19) build-cache=[$(cache)]"
}
trap cleanup EXIT
reply() { printf '@@R11 BEGIN %s@@\n' "$1"; [ -s "$3" ] && sed '$a\' "$3"; printf '@@R11 END %s rc=%s@@\n' "$1" "$2"; }
echo "== pc-host $RID $(date -u +%FT%TZ) host=$(hostname) id=[$(id)] docker $(docker version -f '{{.Server.Version}}') build-cache-before=[$(cache)]"
docker image inspect "$PIN" > /dev/null 2>&1 || { echo "STOP the pinned base image $PIN is not present (it is never pulled by this harness)"; exit 1; }
# r13 (29 Nov 2026, environment): streamanator could not reach archive.ubuntu.com or security.ubuntu.com (08:17Z); if the first
# apt-get update reports Err:, the build rewrites the image's apt sources to the AARNet mirror (apt still verifies the signed
# Release files). With the archive reachable the build is unchanged. The bytes under test are not affected.
mkdir -p "$WS/build"
cat > "$WS/build/Dockerfile" <<EOF
FROM $PIN
LABEL $LBL
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update 2>&1 | grep -q "^Err:" && sed -i "s#http://archive.ubuntu.com/ubuntu#http://mirror.aarnet.edu.au/pub/ubuntu/archive#g; s#http://security.ubuntu.com/ubuntu#http://mirror.aarnet.edu.au/pub/ubuntu/archive#g" /etc/apt/sources.list.d/ubuntu.sources; true
RUN apt-get update && apt-get install -y --no-install-recommends openssh-client && rm -rf /var/lib/apt/lists/* \\
 && useradd -m -U -s /bin/bash afldb-admin && chmod 0750 /home/afldb-admin
EOF
docker build --label "$LBL" -t "$IMG" "$WS/build" > "$WS/build/build.out" 2>&1 || { tail -20 "$WS/build/build.out"; echo "STOP image build failed"; exit 1; }
echo "image $IMG id $(docker image inspect -f '{{.Id}}' "$IMG" | cut -c1-19) from $PIN (+ openssh-client, + user afldb-admin)"
echo "@@R11 READY@@"

endcase() {
  if [ -n "$RPID" ]; then exec 7>&-; wait "$RPID" 2>/dev/null; echo "root session ended (exit $?)"; RPID=; fi
  if [ -n "$CTR" ]; then docker rm -f "$CTR" > /dev/null 2>&1; echo "container $CTR removed; containers-left=$(docker ps -aq --filter "label=$LBL" | wc -l)"; CTR=; fi
}
startroot() {
  rm -f "$WS/root.fifo" "$WS/root.out"; mkfifo -m 600 "$WS/root.fifo"; : > "$WS/root.out"; ROFF=0
  docker exec -i -u root -e HOME=/root -w /root "$CTR" /usr/bin/bash --noprofile --norc -c 'exec 3<&0 < /dev/null; exec /usr/bin/bash --noprofile --norc /dev/fd/3' \
    < "$WS/root.fifo" > "$WS/root.out" 2>&1 &
  RPID=$!; exec 7> "$WS/root.fifo"
}
exec 9<&0 < /dev/null   # the request channel is fd 9 only: no command below can consume it
while IFS=" " read -r -u 9 kind seq a b; do
  out=$WS/reply.out; : > "$out"; rc=0
  case $kind in
    CASE)
      endcase > /dev/null
      [[ $a =~ ^[a-z0-9-]{1,24}$ ]] || { echo "bad case name" > "$out"; reply "$seq" 2 "$out"; continue; }
      CTR=r11pc-$RID-$a
      if docker run -d --pull never --name "$CTR" --label "$LBL" --network none --hostname afldb-prod --entrypoint /bin/sleep "$IMG" infinity < /dev/null > /dev/null 2> "$out"; then
        docker exec -u root "$CTR" /bin/bash -c 'echo "container $(hostname) $(. /etc/os-release; echo $PRETTY_NAME); $(id afldb-admin); home $(stat -c "%U:%G %a" /home/afldb-admin); ssh-keygen=$(command -v ssh-keygen); network: $(ls /sys/class/net | tr "\n" " ")"' >> "$out" 2>&1
        echo "container $CTR network=$(docker inspect -f '{{.HostConfig.NetworkMode}} privileged={{.HostConfig.Privileged}} capadd={{.HostConfig.CapAdd}} binds={{.HostConfig.Binds}}' "$CTR")" >> "$out"
      else rc=1; CTR=; fi
      reply "$seq" "$rc" "$out";;
    ROOT)
      head -c "$b" <&9 > "$WS/blk"
      [ -n "$CTR" ] || { echo "no case container" > "$out"; reply "$seq" 2 "$out"; continue; }
      [ -n "$RPID" ] || startroot
      { cat "$WS/blk"; printf '\necho "@@R11-RM %s rc=$?@@"\n' "$seq"; } >&7
      t=0; while ! grep -aq "^@@R11-RM $seq rc=" "$WS/root.out"; do
        if ! kill -0 "$RPID" 2>/dev/null; then sleep 1; grep -aq "^@@R11-RM $seq rc=" "$WS/root.out" && break; rc=DEAD; break; fi
        t=$((t + 1)); [ $t -lt 6000 ] || { rc=TIMEOUT; break; }; sleep 0.1; done
      total=$(wc -l < "$WS/root.out")
      if [ "$rc" = 0 ]; then
        ml=$(grep -an "^@@R11-RM $seq rc=" "$WS/root.out" | head -1 | cut -d: -f1)
        rc=$(sed -n "${ml}s/^@@R11-RM $seq rc=\([0-9]*\)@@.*/\1/p" "$WS/root.out")
        if [ $((ml - 1)) -ge $((ROFF + 1)) ]; then sed -n "$((ROFF + 1)),$((ml - 1))p" "$WS/root.out" > "$out"; fi; ROFF=$ml
      else sed -n "$((ROFF + 1)),${total}p" "$WS/root.out" > "$out"; ROFF=$total; [ "$rc" = DEAD ] && { wait "$RPID"; echo "[harness] the root session exited (status $?)" >> "$out"; RPID=; }; fi
      reply "$seq" "$rc" "$out";;
    ADM)
      head -c "$b" <&9 > "$WS/payload"
      [ -n "$CTR" ] || { echo "no case container" > "$out"; reply "$seq" 255 "$out"; continue; }
      c=$(printf '%s' "$a" | base64 -d)
      docker exec -i -u afldb-admin -e HOME=/home/afldb-admin -w /home/afldb-admin "$CTR" /bin/bash -c "$c" < "$WS/payload" > "$out" 2>&1; rc=$?
      reply "$seq" "$rc" "$out";;
    TAMPER)
      docker exec -u root "$CTR" /bin/bash -c 'f=$1; s=$(stat -c %s "$f"); o=$((s / 2)); h0=$(sha256sum < "$f" | cut -c1-64); v=$(od -An -tu1 -j "$o" -N1 "$f" | tr -d " "); n=$((v ^ 1))
        printf "$(printf "\\\\%03o" "$n")" | dd of="$f" bs=1 seek="$o" count=1 conv=notrunc status=none
        echo "TAMPER $f size $s: byte $o $v -> $n; sha256 $h0 -> $(sha256sum < "$f" | cut -c1-64); $(stat -c "%U %a %s" "$f")"' _ "$a" > "$out" 2>&1; rc=$?
      reply "$seq" "$rc" "$out";;
    PROBE)
      case $a in
        dirs) docker exec -u root "$CTR" /bin/bash -c 'for d in /root/afldb-r10-phase4 /root/afldb-r8-owner-checks /root/afldb-r8-extract /root/afldb-r8-backup /root/afldb-r8-verify; do
                if [ -e "$d" ]; then echo "PROBE present $d ($(find "$d" | wc -l) entries)"; else echo "PROBE absent $d"; fi; done; ls -la /home/afldb-admin | sed "s/^/PROBE home: /"' > "$out" 2>&1; rc=$?;;
        key) docker exec -u root "$CTR" /usr/bin/bash -c 'F=/root/afldb-r8-verify/afldb_verify.pub; echo "PROBE key bytes $(wc -c < $F) lines $(wc -l < $F) CR-bytes $(tr -cd "\r" < $F | wc -c)"
                mapfile -t K < "$F"   # the same test as install-verify.sh lines 99-101 (3.9), applied to the staged key
                if [ "${#K[@]}" = 1 ] && [[ ${K[0]} =~ ^(ssh-ed25519\ AAAAC3NzaC1lZDI1NTE5[A-Za-z0-9+/]{40,80}={0,2})(\ [A-Za-z0-9@._-]{1,64})?$ ]]; then echo "PROBE key install-verify-key-test ACCEPTED"; else echo "PROBE key install-verify-key-test REJECTED (install-verify.sh would die: the key file must hold exactly one ssh-ed25519 public key line)"; fi' > "$out" 2>&1; rc=$?;;
        *) echo "bad probe" > "$out"; rc=2;;
      esac
      reply "$seq" "$rc" "$out";;
    ENDCASE) endcase > "$out" 2>&1; reply "$seq" 0 "$out";;
    QUIT) endcase > "$out" 2>&1; reply "$seq" 0 "$out"; exit 0;;
    *) echo "unknown request $kind" > "$out"; reply "${seq:-0}" 2 "$out";;
  esac
done
echo "pc-host: input closed"
