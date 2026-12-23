# AFLDB-ISSUE-357 Phase A assessment: owner packet and the owner-host part (cycle 23 Dec 2026 b, stream O)

**Status: the overdue 14-day assessment still needs one production read (the prune journal). Nothing here contacted
production.** The part that is visible from the owner host (streamanator) was read there, read-only, and is in §1.
Phase B (deletion) and any beta-gate change stay separate owner decisions (owner decision of 5 Dec 2026; kit §5).

## 1. What the owner host already shows (read-only, 23 Dec 2026 18:31 AEDT)

Source: `/home/arm/afldb-ops/state/disk-check.log` on streamanator, written by the installed hourly `:47` cron of
`afldb-disk-check.sh` (the pulled disk alarm, kit §4; sha256 of the file when read `39e9a64b…d7e9d8`). Summariser:
[`scripts/disk-status-summary.sh`](scripts/disk-status-summary.sh) (reads that one file, writes stdout only; GNU Awk).
Output: [`results/357-disk-status-summary.txt`](results/357-disk-status-summary.txt).

| Measure (6 Dec 02:23Z .. 23 Dec 06:47Z, 17.2 days) | Value |
|---|---|
| Hourly status samples | 410, all `rc=0 AFLDB_DISK_STATUS OK` |
| Prune unit's last result at each sample (`prune_result`) | `success/0` in all 410 |
| Minutes since the last prune run at each sample (`prune_age_min`) | max 10; 0 samples over 20 (the 15-min timer was alive at every sample) |
| Sample gaps over 90 min | 1: 6.0 h before 7 Dec 20:47Z, the 8 Dec streamanator outage (ISSUE-387), an owner-host gap, not a production one |
| Free disk on production | 39.1 GiB → 37.8 GiB (min 37.8) |
| Serving ISR tree | 13,406 → 14,428 files; 875 → 915 MiB |
| Other lines | 2, the deliberate alarm tests of 6 Dec (`afldb-disk-test.invalid`) |

**Reading.** In the 17 days the timer ran and every run the status reported ended `success` with exit 0, and the ISR
tree grew by 1,022 files and 40 MiB with the beta gate ON. This does **not** answer the questions the assessment is for:
how many entries each dry run would delete, how long each run took (`elapsed_s`, bound 300 s), whether any run ran on a
target other than the serving release, and every individual tick (the status shows only the last run before each
hourly sample). Those are only in the production journal.

## 2. The owner's remaining action (one read of the production journal; nothing is copied to or written on production)

Preconditions:
- The CAND-M release has **not** happened yet. A release moves the prune target to the new release directory. The
  assessment then reports two targets and flags it, which is expected and not a failure, but the window must be read in
  two parts.
- The kit files are unchanged. In the repository at `main`, `sha256sum -c SHA256SUMS` in
  `docs/v2/evidence/closeout-20261208/i357/` is OK for `assess-phase-a.sh`, `fixtures-test.sh` and `fixtures-test.out`
  (re-checked 23 Dec 2026 b).
- streamanator's GNU Awk 5.2.1 has `mktime`. Re-checked 23 Dec 2026 b: `fixtures-test.sh` run there against
  `assess-phase-a.sh` (`7e295e10…`) reproduced `fixtures-test.out` exactly, apart from the `.out` file's leading sha256
  line (`../../../cycle-20261223b/open-issues/results/357-fixtures-rerun.txt`).

**Primary form (run on streamanator as `arm`; production only runs `journalctl`, which reads the journal):**
```
cd <a checkout of main>/docs/v2/evidence/closeout-20261208/i357 && sha256sum -c SHA256SUMS
ssh <production shell login> "journalctl -u afldb-isr-prune --since '2026-12-06 13:22:12' -o short-iso" \
  | grep 'afldb-isr-prune: ' > /mnt/ssd/<owner dir>/i357-phase-a-journal.txt
wc -l /mnt/ssd/<owner dir>/i357-phase-a-journal.txt
sh assess-phase-a.sh < /mnt/ssd/<owner dir>/i357-phase-a-journal.txt
```
`<production shell login>` is the owner's ordinary login (`arm`), not the off-host pull's key if that key is restricted.
The journal copy stays on streamanator; remove it when the assessment is recorded.

Optional target check: a second read-only command prints the serving release's prune target:
`ssh -t <production shell login> 'sudo readlink /proc/$(systemctl show afldb -p MainPID --value)/cwd'`. Append
`/.next/standalone/.next/server/app` to its output, then run the last command with
`EXPECT_TARGET=<that path> sh assess-phase-a.sh < …`. That flags every run that was not on the serving release.

**Alternative (only if streamanator cannot reach production):** run the same `journalctl … | grep …` pipe on production
and pipe it straight into `sh assess-phase-a.sh` from a copy of the script. This writes the script file in `arm`'s home on
production; remove it afterwards. Production's `awk` must have `mktime` (`awk --version | head -1`).

**Expected output (shape).** `runs N`; `window … expected at 15 min M; missed ticks (gap > 20 min) G`; `rc=0 N`;
`mode=dry-run N`; one `target …` line; `elapsed_s max S; over 300 s: 0`; `would delete entries first … last … max …`.
From §1: N should be about 1,650 (17.2 days × 96), with no FLAG for rc, mode or elapsed. A first-run `elapsed_s` near
the 136 s DEV trial is not expected: the tree is ~14k files, not 1 M.

**Stop / escalate.** Any `FLAG` line is a finding for the owner, not a failure of the step: `rc≠0`, a `mode` other than
`dry-run`, more than one target (unless a release happened), a run over 300 s, missed ticks other than a host reboot.
The script decides nothing.

**Then (owner decisions, unchanged):** Phase B per kit §5 (the drop-in, then at least 7 consecutive days of `rc=0`
`mode=delete`), and the beta gate (stays ON until the pre-launch requirements of 22 Nov Q6 are met). Rollback: kit §6.
