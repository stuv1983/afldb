#!/usr/bin/env bash
# deploy | ISSUE-388 P5 count-only check of the DEV run tag environment
# Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
# ISSUE-388 P5 (new, 12 Dec 2026; R11-388-07, launch review 3.6, amendment 15.1 A-3): does the DEV service accept the run tag? A server records a
# request's x-afldb-run-tag only when its OWN environment holds AFLDB_NL_RUN_TAG=accept (src/lib/nl-run-tag.ts reads it at request time). The binding
# reading is the environment of the running processes, so for the unit's MainPID and each of its direct children (the four workers) this prints the
# COUNT of lines equal to `AFLDB_NL_RUN_TAG=accept` in /proc/<pid>/environ (NUL separated). Corroborating: the same count over the unit's .env (what a
# restart would load), and the unit's EnvironmentFiles and DropInPaths properties (paths only). It prints counts and paths and NOTHING ELSE: no
# value of any variable, no command line, no `Environment` property. Process ids come from `systemctl show -p MainPID` and `pgrep -P`, never from a
# command-line listing. Read-only; changes nothing; DEV's configuration is never modified (plan 15.6).
# PASS for "accepted" means a count of 1 on EVERY worker (and the main process need not carry it); anything else means NOT accepted: the cluster then
# sees non-logging /search instances only (/search, /search?q=a, scope=aflw) and the NL instances are declared loopback-only.
# Run it TWICE: once for planning, and again after the sync-dev.ps1 restart immediately before the first /search request on the cluster. Only the
# second reading governs. If it ever reads accepted, the first logging request is a single canary that must raise the tagged count by exactly one.
# Usage: bash dev-run-tag-check.sh            (runs on the DEV host as the service user or any user able to read the unit's /proc entries)
set -euo pipefail
UNIT=afldb
ENVF=/home/arm/projects/afldb/.env
WANT='AFLDB_NL_RUN_TAG=accept'
count_proc() { # <pid> -> a number or "unreadable"
  local f="/proc/$1/environ"
  if [ -r "$f" ]; then tr '\0' '\n' < "$f" | grep -cxF "$WANT" || true; else echo unreadable; fi
}
echo "check $(date -u +%FT%TZ)"
MAIN="$(systemctl show -p MainPID --value "$UNIT" 2>/dev/null || echo 0)"
[ "${MAIN:-0}" -gt 0 ] 2>/dev/null || { echo "REFUSE: the $UNIT unit has no MainPID"; exit 4; }
echo "MainPID $MAIN run-tag count $(count_proc "$MAIN")"
WORKERS=0; ACCEPTING=0; UNREADABLE=0
for p in $( (pgrep -P "$MAIN" || true) | sort -n); do
  c="$(count_proc "$p")"
  echo "worker pid $p run-tag count $c"
  WORKERS=$((WORKERS + 1))
  case "$c" in 1) ACCEPTING=$((ACCEPTING + 1)) ;; unreadable) UNREADABLE=$((UNREADABLE + 1)) ;; esac
done
echo "workers $WORKERS, accepting $ACCEPTING, unreadable $UNREADABLE"
if [ -r "$ENVF" ]; then
  echo ".env run-tag line count $(grep -cE "^[[:space:]]*AFLDB_NL_RUN_TAG=([\"']?)accept([\"']?)[[:space:]]*$" "$ENVF" || true) ($ENVF)"
else
  echo ".env unreadable ($ENVF)"
fi
systemctl show "$UNIT" -p EnvironmentFiles -p DropInPaths 2>/dev/null | sed 's/^/unit: /'
if [ "$WORKERS" -gt 0 ] && [ "$ACCEPTING" -eq "$WORKERS" ]; then
  echo "VERDICT: ACCEPTED on every worker ($ACCEPTING of $WORKERS): the first logging request is a single canary (tagged count must rise by exactly one)"
else
  echo "VERDICT: NOT ACCEPTED (workers $WORKERS, accepting $ACCEPTING, unreadable $UNREADABLE): the cluster sees non-logging /search instances only; NL instances are loopback-only"
fi
