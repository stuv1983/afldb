# ISSUE-350 G0c: first scheduled nightly after the 2027 opening (22 Dec 2026)

**Verdict: G0c PASS.** Every expected line of the prepared procedure (`D:\tmp\i350-g0c-prompt-20261222.md`, workstation-only;
runbook `issues/closed/AFLDB-ISSUE-350.md` §12 and §14 H) holds. ISSUE-350 is resolved on this evidence.

- Opening: Mon 21 Dec 2026 05:42:31Z (16:42:31 AEDT), run `I350-20261221T052214Z`, COMMITTED_VERIFIED, ACCEPTED, G0 OPEN, audit
  batch 135 ([opening record](../issue350-opening-20261221/README.md)).
- First scheduled nightly after the opening: `afldb-settle-afl-api.service`, Tue 22 Dec 2026 05:06:39 AEDT (2026-12-21T18:06:39Z).
- Owner authorisation: the 22 Dec 2026 coordinated-cycle instruction ("Read-only production access exclusively for outstanding
  ISSUE-350 G0c verification"; "follow the existing read-only runbook and STOP conditions").

## Commands (exactly two, each run once, from the workstation with Windows OpenSSH)

| # | Command | Run (UTC / AEDT) | Exit |
|---|---|---|---|
| 1 | `ssh -o BatchMode=yes afldb "bash -s" < docs/v2/evidence/issue350-preparation-20261221/scripts/g0c-prod-readonly.sh` | 2026-12-22T01:18:57Z / 12:18:57 AEDT | 0 |
| 2 | `ssh -o BatchMode=yes dev "bash -s" < docs/v2/evidence/issue350-preparation-20261221/scripts/g0b-liveness.sh` | ~2026-12-22T01:19Z / ~12:19 AEDT (window to 01:17:00Z) | 0 |

Command 1 sets `default_transaction_read_only=on` and reads; it writes nothing on the host. Command 2 reads one log file. No retry,
no other production or streamanator command, no write anywhere. Raw output: [`logs/`](logs/) (force-added; the repository ignores
`*.log`, which is why 16 entries of the opening record's SHA256SUMS were never committed; ISSUE-414 record).

## Evidence classes

- **PRODUCTION READ-ONLY:** command 1 (systemd unit and timer state, the ISSUE-332 failure-status script, one read-only psql session).
- **STREAMANATOR READ-ONLY:** command 2 (the ISSUE-332 hourly settle-check log).
- **NOT VERIFIED:** signed-in public pages (`OWNER-BROWSER-350`, below); the application journal (`arm` cannot read it).

## Production (command 1)

| Check | Expected | Actual | |
|---|---|---|---|
| header | `host=afldb-prod user=arm` | `host=afldb-prod user=arm now=2026-12-22T01:18:57Z` | PASS |
| settle unit | `Result=success`, `ExecMainStatus=0`, start Tue 22 Dec ~05:06 AEDT, exit set | `Result=success`, `ExecMainStatus=0`, start `Tue 2026-12-22 05:06:39 AEDT`, exit `05:06:42 AEDT` | PASS |
| timer | next Wed 23 Dec ~05:06 AEDT | next `Wed 2026-12-23 05:06:13 AEDT`; last `Tue 2026-12-22 05:06:39 AEDT` | PASS |
| failure-status | `AFLDB_SETTLE_STATUS OK` | `AFLDB_SETTLE_STATUS OK` (settle and Brownlow units inactive/success/0; timer last fired 18:06:39Z, limit 36 h) | PASS |
| `transaction_read_only` | `on` | `on` | PASS |
| identity | `afldb_prod \| 66668 \| 7674454702926115004` | identical | PASS |
| ledger | `118 \| 118_fixtures_unconfirmed_participants.sql` | identical | PASS |
| `season2027` | one row, the opened contract row, measured columns NULL | one row: `year 2027, league AFL, competition VFL/AFL, status in_progress, is_complete false, notes "Season in progress at time of import."`, every measured/date column NULL | PASS (1) |
| `clubs_2027_ids` | `{1,3,4,5,6,9,10,11,12,13,15,16,17,18,20,21,23,24}` | identical | PASS |
| `orgs_2027_ids` | same 18 ids | identical | PASS |
| `matches_2027` | `0` | `0` | PASS |
| `last_batches` | newest id > 135, `settle-afl-api.ts`, `completed`, started after 05:42:31Z, notes `season=2027`, `mode=apply` | **136**, `settle-afl-api.ts`, `completed`, `2026-12-22 05:06:42.4319+11` (2026-12-21T18:06:42Z), notes `snapshot=afl-api-2027-2026-12-21-180640; season=2027; mode=apply; auto-apply`; 135 is the I350 audit batch | PASS |
| `psql exit` | `0` | `0` | PASS |

(1) The opening record holds the after-apply surface as a digest (`803bd836…`), not the row text. The row read here equals the contract
the tool inserts (`tools/v2/issue350-season-open-production.ts` header: year, league, status, notes; every measured column NULL; no
date) with the notes text from the contract register `data/reference/seasons.json` (`season_notes["2027"]`; file sha256 `1368e9b1…`,
the plan's `seasonsSha256`). The 18-id lists are the plan's `changes.clubIds`/`orgIds`. Nothing has written to the row since the
opening: every measured column is still NULL and no 2027 match exists.

**No `season_row_missing`:** the HALT throws before the batch INSERT and rolls back (`src/lib/acquisition/settle-afl-api.ts`), so a
HALT leaves no batch and a failed unit. Batch 136 exists, is `completed`, started after the opening and the unit succeeded. Batch 134
(21 Dec 05:05 AEDT, before the opening) is the earlier zero-unit 2027 nightly and does not count.

## streamanator hourly check (command 2)

| Check | Expected | Actual | |
|---|---|---|---|
| counts | `missing 4`, `present = present_ok = expected - 4` | `expected 718  present 714  present_ok 714  missing 4` (window 2026-11-22T04:17Z .. 2026-12-22T01:17Z) | PASS |
| `MISSING:` lines | only 2026-12-07T16:17Z .. 19:17Z | exactly those four | PASS |
| `NOT OK:` lines | none | none | PASS |
| last line | latest `:17Z`, `rc=0 AFLDB_SETTLE_STATUS OK` | `2026-12-22T01:17:01Z rc=0 AFLDB_SETTLE_STATUS OK` | PASS |

Monitoring remains operational: 20 more hourly runs since the G0 reading (694/698 at 21 Dec), all OK.

## OWNER-BROWSER-350

**VISUAL: UNVERIFIED.** The signed-in page check is the owner's (the beta gate blocks unauthenticated checks; no automated browser
session holds a beta login). Expected when signed in at `https://beta.afldb.com`: `/seasons/2027` the empty "Season in progress"
page; `/seasons/2026` shows a "2027 →" link; `/brownlow/2027` 404; `/clubs` 18 ranges ending 2027. It is a residual of the resolved
issue, not a G0c condition, and is never to be recorded as an automated pass.

## Retained (not removed by this record)

Cleanup of the opening's recovery material needs its own owner authorisation and stays out of this record: workstation
`D:\tmp\i350-20261223` (runner, tarball, `runs/I350-20261221T052214Z` with the capture dump and `post-apply/`); production
`/home/arm/ops/gap029-stages/7d92042f` (with `apply.lock`, `outcome.json`) and `/home/arm/backups/afldb/gap029-I350-20261221T052214Z`;
streamanator `/mnt/ssd/afldb-i350-20261223`; worktree `D:\dev\afldb-issue-350`. Reversal (`reverse-opening.sql`, owner-run) stays
available only while no 2027 match, club-season or staging match exists (until 17–18 Mar 2027 at the earliest).

## Files

`README.md`, `logs/g0c-prod-readonly-20261222.log`, `logs/g0b-liveness-20261222.log`, `SHA256SUMS` (over the other three).
