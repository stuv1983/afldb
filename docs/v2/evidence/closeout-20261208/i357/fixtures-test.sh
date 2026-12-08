#!/bin/bash
# synthetic fixtures for assess-phase-a.sh (no production access)
A=/tmp/assess-phase-a.sh
T=/home/arm/afldb-releases/releases/7d92042fd110-XWruOm_9nLCSMY8nGPqYU/.next/standalone/.next/server/app
awk -W version 2>&1 | head -1
gen() { # start epoch, count, step
  s=$1; for i in $(seq 0 $(($2-1))); do t=$((s+i*$3)); printf '%s afldb-prod afldb-isr-prune[1]: afldb-isr-prune: mode=dry-run rc=0 elapsed_s=%d target=%s | would delete (dry run): entries=%d disk_KiB=%d\n' "$(TZ=Australia/Melbourne date -d @$t +%Y-%m-%dT%H:%M:%S%z)" $((i%3)) "$T" $((3+i/100)) $((160+i)); done; }
s=$(date -d 2026-12-06T02:37:00Z +%s)
echo "### F1 clean 14 days (1345 runs)"; gen $s 1345 900 | EXPECT_TARGET=$T sh $A; echo "exit=$?"
echo "### F2 a 4 h outage, one rc=1, one delete-mode run, one slow run, a second target"
{ gen $s 100 900; gen $((s+100*900+14400)) 20 900; echo "$(TZ=Australia/Melbourne date -d @$((s+200000)) +%Y-%m-%dT%H:%M:%S%z) h x[1]: afldb-isr-prune: mode=delete rc=1 elapsed_s=301 target=/other | deleted: entries=0 disk_KiB=0"; } | sh $A; echo "exit=$?"
echo "### F3 the real first-run line, -o cat form (no timestamp)"
echo "afldb-isr-prune: mode=dry-run rc=0 elapsed_s=1 target=$T | would delete (dry run): entries=3 disk_KiB=160" | sh $A
echo "### F4 empty"; : | sh $A; echo "exit=$?"
