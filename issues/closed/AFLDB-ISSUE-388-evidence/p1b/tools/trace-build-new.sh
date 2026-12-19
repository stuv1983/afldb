#!/usr/bin/env bash
# ISSUE-388 P1b (self-hosted design fonts): a COLD traced rebuild of an existing P1b workspace at the same commit.
# The warm webpack cache is moved aside (kept, not deleted) so every next/font loader runs and Classic's Google Fonts
# requests actually happen; the build runs under strace (every connect and DNS query of every process and thread)
# and with net-trace.cjs preloaded (host + path of every Node HTTP(S) request). Secrets are never in argv.
# Usage (new commit): bash trace-build-new.sh <kit> <workspace> <sha> <bundle>
set -euo pipefail
K="$1"; W="$2"; SHA="$3"; BUNDLE="$4"
case "$W" in /mnt/ssd/afldb-i388-p1b-*) ;; *) echo "REFUSE $W"; exit 4 ;; esac
: # new-commit variant: rebuild.sh checks out and verifies $SHA
STAMP="$(date -u +%H%M%SZ)"
if [ -d "$W/repo/.next/cache/webpack" ]; then mv "$W/repo/.next/cache/webpack" "$W/repo/.next/cache/webpack-warm-$SHA-$STAMP"; fi
T="$W/p1b/net-trace-cold-$SHA.jsonl"; ST="$W/p1b/strace-cold-$SHA.log"; rm -f "$T" "$ST"
echo "cold traced rebuild $W at $SHA ($STAMP); warm cache kept as .next/cache/webpack-warm-$SHA-$STAMP"
AFLDB_NET_TRACE="$T" NODE_OPTIONS="--require $K/net-trace.cjs" \
  strace -f --seccomp-bpf -e trace=connect,sendto,sendmmsg -s 256 -o "$ST" bash "$K/rebuild.sh" "$W" "$SHA" "$BUNDLE"
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
echo "--- net-trace (Node requests)"; node "$K/net-trace-sum.cjs" "$T"
echo "--- strace (all processes and threads)"; node "$K/strace-sum.cjs" "$ST"
