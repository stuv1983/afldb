# ISSUE-357: operating proposal for the ISR prune job and a disk alert (PROPOSED, 5 Dec 2026; not approved, nothing installed)

Purpose: give the owner one decision that, once implemented and observed, meets the recorded condition for turning off the beta
gate. Nothing here has run on production. The beta gate stays on until §5 is met and the owner records acceptance.

## 1. The criterion this answers

Owner Q6 (22 Nov): the gate stays on; the residual (about 76 KiB per unknown well-formed slug) is accepted only while it does.
Before the gate is turned off there must be **a bound on persisted 404/redirect entries (the prune job or allow-lists) and a disk
alert** (`issues.md`, ISSUE-357 entry; `docs/v2/evidence/backlog-20261121/kits/KITS-20261122.md:171-174`; closeout
`docs/v2/evidence/closeout-20261204/README.md` §6 row 357). Measured worst case without a bound: 13.3 GiB/h at 51 paths/s, so the
45 GB headroom lasts about 3.4 h (`docs/v2/evidence/remediation-20261114/run2/caddy357/README.md:159-160`). The R4 deny bounds
seasons, Brownlow, matches and the sitemap, but not players, clubs, venues or honour teams.

## 2. What is already tested

- `tools/maintenance/prune-not-found.sh`, sha256 `15a97b6a5fdf4413c434169dfecd0de74abc31beea1023976658153b7aa10ce6` (on `main`
  since PR #11, `02f9b85d`). Default is a dry run; `--delete` lists first, then deletes; `--min-age-minutes` defaults to 30. It
  only touches regular `*.meta` entries with status 404/307/308 directly under the eight ISR prefixes, with their siblings, and
  refuses (exit 2/3/4) on a bad target, a path escape or a listing error.
- `tests/prune-not-found.test.ts`, 6/6 on DEV Linux at `b0019349`. A dry run on DEV's real serving tree found 3 entries,
  including the pretty-printed `sitemap/1.xml`; the file count stayed 12,720 (closeout §7).
- On a disposable `.next` (14 Nov, evidence copy): dry run 41 entries / 2,952 KiB, delete removed the same, re-run 0; bulk run
  9,835 entries / 746,748 KiB (`caddy357/raw/prunetest.txt:3-5`, `raw/step3-persist-fresh-and-prune.txt:57-61`). The bulk run
  used the **earlier** script, which deleted while `find` was still walking and raced with it (`caddy357/README.md:192-195`); it
  is not evidence for the current list-then-delete script's throughput, and no run time was recorded for it.
- Deleting while the app runs is safe: entries re-render with the same answer (script header), and `release.mjs` treats
  changes to `.html/.rsc/.meta/.body/.segments` under `server/app` as allowed server output (`deploy/release.mjs:157-166,190-201`).
- **Not yet measured:** run time on production's tree, and the current script's cleanup throughput on any large backlog; the
  script is not on production (absent at the production checkout's `17822b29`).

## 3. Proposal (each value is a recommendation unless a source is cited)

| # | Item | Proposed value | Why |
|---|---|---|---|
| P1 | Account | `arm`, the account every AFLDB unit runs as (`deploy/afldb.service:20-21`) | It owns the release tree; no new privilege |
| P2 | Target | The tree the **running** service writes to: `<release dir of the running MainPID>/.next/standalone/.next/server/app`, normally `/home/arm/afldb-releases/current/...` | systemd resolves `current` once at start (`deploy/afldb.service.d/release-route.conf`), so after a promote-before-restart `current` can name a release the server is not writing to. The wrapper (P4) resolves the running release and refuses if the service is not active |
| P3 | Script delivery | A pinned copy at `/home/arm/afldb-ops-prod/prune-not-found.sh`, installed by the owner and checked against the sha256 in §2 at every run (the wrapper refuses a mismatch) | Independent of which checkout production holds |
| P4 | Mechanism | New `deploy/afldb-isr-prune.service` (oneshot, `User=arm`, `Nice=10`, `IOSchedulingClass=idle`, `SyslogIdentifier=afldb-isr-prune`) running a small wrapper under `flock -n` (the script has no lock), plus `deploy/afldb-isr-prune.timer` | Same pattern as every other production job |
| P5 | Cadence | `OnCalendar=*:07/15` (every 15 min, at :07, :22, :37, :52), `Persistent=false`, age gate 30 min | **Conditional bound.** The cited 51 paths/s and 13.3 GiB/h are measured *growth* rates. Two different periods apply: **45 min is the workload accumulation period** (30-min age gate plus one 15-min interval: how much growth can sit un-pruned), and **15 min is the cleanup interval** (the time each run has to finish before the next tick). 15-min runs plus the 30-min age gate cap the un-pruned backlog at about 45 min of that rate (about 10 GiB, inside 45 GB) **only if each run clears its eligible entries before the next tick**. If a run is still going at a tick, systemd leaves it running and does not start another, so a slow prune lets the backlog grow past the bound. This bound is not demonstrated until §5 item 2 (timed cleanup on a representative backlog) passes. It avoids :00, :17, :20 and the 02:20, 03:30 and 05:00 jobs only by phase. It is file-only and idle-I/O, so a collision is harmless. A nightly run would not bound an attack |
| P6 | Phase A, observe | Dry run only (no `--delete`), 14 days, gate on. Record entries, KiB and run time per run from the journal | Proves timing and the target on production with zero risk. Near-zero entries are expected with the gate on |
| P7 | Phase B, apply | Add `--delete`, at least 7 days, gate still on | Proves exit 0 under the real service |
| P8 | Logging | journald; the script's final summary line (`deleted: entries=N disk_KiB=K` / `would delete (dry run): …`) is the metric. The wrapper keeps only that last line (as with `tail -n 1`) in normal operation, and **must exit with the prune script's status, not the filter's**: a plain `script \| tail -n 1` returns `tail`'s status and would turn a prune exit 2/3/4 into success. Use `set -o pipefail` and check `PIPESTATUS[0]`, or capture the output and the status separately, then filter | Avoids flooding the journal under attack without changing the tested script, and keeps P10's failed-prune alarm and §5's exit-0 record truthful. §4 item 1's test covers a prune that exits non-zero |
| P9 | Disk alert | A new read-only forced-command status script on production printing one line, `AFLDB_DISK_STATUS OK\|LOW free_gib=… app_files=… app_mib=… prune_result=… prune_age_min=…`. It is pulled hourly at :47 from streamanator with its own forced-command key, and alarms through the existing `AFLDB_ALARM_CMD=/home/arm/afldb-ops/alarm-email.sh` (Brevo) | Production has no mail transport (`deploy/afldb-settle-failure-status.sh:4-8`). The R2 pull-plus-alarm route is the only one with proven delivery (22 Nov). One SSH connection per run, because the production firewall trips on rapid SSH. Kept separate from the pinned settle-failure script so its hash does not change |
| P10 | Alert thresholds | LOW when free space on the release filesystem < 20 GiB, or `server/app` > 30,000 files or > 2 GiB, or the last prune run failed, or it last ran > 2 h ago | 20 GiB is about 1.5 h at the worst measured rate. Baselines are from two hosts and are not one measurement: **DEV** serving tree 12,720 files (closeout §7); **production** serving tree 767 MB (`caddy357/README.md:180`, from the issue). Production's file count is not recorded; the install kit measures both figures on production before the thresholds are set |
| P11 | Rollback | `systemctl disable --now afldb-isr-prune.timer`; remove the streamanator cron line and the forced-command key; keep or restore the beta gate | Deleted entries regenerate, so there is nothing to restore |

## 4. Repository work this needs after approval (reviewed PR; not started)

1. `deploy/afldb-isr-prune.service`, `deploy/afldb-isr-prune.timer` and the wrapper (running-release resolution, sha256 check,
   `flock`, summary-only output that still exits with the prune script's status), with a test in the closest existing suite
   (`tests/prune-not-found.test.ts`), including a case where the prune exits non-zero (for example exit 4) and the wrapper must
   too.
2. The disk-status script, its test, the forced-command `authorized_keys` line and the streamanator cron line (R2 kit pattern:
   `docs/v2/evidence/backlog-20261121/kits/afldb-settle-check.sh`).
3. An install kit for the owner, with acceptance commands.

The tested prune script itself is unchanged.

## 5. Acceptance to retire the beta gate (proposed)

1. Phase B: the prune timer enabled with `--delete`, at least 7 consecutive days of exit-0 runs in the journal. With the gate on
   these runs see near-zero entries, so they prove the service works, not that cleanup keeps pace.
2. **Timed cleanup on a representative backlog**, with the current script and the installed wrapper: on a disposable copy of
   production's serving tree (or DEV's, with the host stated), seed at least the backlog P5 assumes (about 45 min at 51 paths/s,
   roughly 138,000 persisted 404/redirect entries, all aged past the 30-min gate), run one `--delete` pass and record its
   wall-clock time and totals. **Proposed pass threshold (for the owner to confirm or amend):** the pass completes with exit 0 in
   **at most 300 s (5 min), one third of the 15-min cleanup interval**, and an immediate re-run finds 0 eligible entries.
   **This trial has not been run;** no timing exists for the current script. Without a pass, P5's bound is unproven and the gate
   stays on.
3. Seeded check with a beta cookie: N unknown player slugs persist 404 entries, the next run past the age gate removes them,
   and each still answers 404.
4. `release.mjs` VERIFY PASS after a prune.
5. One deliberate test disk alarm **arrives** by email: a log line is not delivery (R2 rule).
6. The owner records acceptance; then the gate may be turned off and ISSUE-357 resolves.

## 6. Decision requested

Approve or amend P1–P11. Approval authorises only the repository work in §4 and its review. Installation on production, the
Phase A/B switch and turning off the gate each remain separate owner steps.

Suggested approval text: "I approve the ISSUE-357 operating proposal P1–P11 [with amendments: ____] for implementation and review;
installation is a separate approval."

**Decided 5 Dec 2026 (owner):** P1–P11 approved for implementation and review only. (An earlier version of this line added "unamended"; the owner's recorded row does not say that, and the word is withdrawn. In particular it is not an approval of any change to the P3 pin: the implementation PR replaces the pinned script's bytes, and installing them needs the owner's own acceptance of the new hash.) The §5 item 2 threshold is
adopted as written (exit 0 within 300 s on about 138,000 aged entries, then an immediate re-run finding zero eligible
entries); the trial has not been run. Installation, the Phase A/B switch and retiring the beta gate remain separate owner
decisions. Record: `README.md`, "Owner decisions, 5 Dec 2026".
