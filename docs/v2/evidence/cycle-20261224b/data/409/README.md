# AFLDB-ISSUE-409: 2026 coach assignments on DEV (cycle 24 Dec 2026 (b), stream data)

**Result.** The owner approved option A, starting with the read-only plan. The reviewed ISSUE-333 O1 ceremony runs against `afldb_dev` **unchanged**: no
DEV code variant is needed. The non-rehearsal plan was made on shared DEV (read-only), and the full correction with its rollback was rehearsed on a private
stand-in through the same script and the same non-rehearsal path. **Nothing was written to shared DEV.** The write waits for the owner:
[`APPROVAL-PACKET.md`](APPROVAL-PACKET.md).

## 1. What DEV holds and what is expected (read-only, 24 Dec 07:09Z to 07:13Z)

| | `afldb_dev` | Expected |
|---|---|---|
| 2026 matches / sides | 218 / 436 | 218 / 436 |
| 2026 sides with a coach | **0** | **436**, over 20 coaches |
| Sides with a coach, 2020 to 2025 | 100 % | 100 % |
| `coaches` / `match_coaches` | 386 / 32,045 | 386 / 32,481 |

- **Expected assignments:** the pinned `core.tar` (SHA-256 `9a989fdc…4db080`), the source of production's 4 Nov correction. The per-coach totals equal that
  production plan's exactly (Carr 23, Fraser 16; all 20 are in the packet).
- **Missing relationships:** only `match_coaches` rows. All 20 coaches exist; the ceremony matches them by stable source identity, never by name, and
  creates none. All 218 matches have scores.
- **Why DEV lacks them:** DEV's only coach import is batch 11 (`import_match_coaches.py`, 26 Sep 2026). The AFL API settle writes no coaches, and the
  production correction was a one-off for the reviewed production target. A canonical rebuild from today's pinned baseline would include 2026.

## 2. Ceremony on shared DEV (read-only)

`capture` → `verify` → `plan` → `state` all succeeded ([`results/dev-ceremony.txt`](results/dev-ceremony.txt)):
- fresh dump SHA-256 `56868899…20b6c9`; private restore exit 0, counts equal on 18 tables, ledger 120; sealed I333 evidence assembled;
- plan `de1d4f82…51bf7b1`: 436 new rows over 218 matches, new-rows digest `4e7ca699…2e808`, 0 batches since the backup, session read-only, SELECT-only;
- `state`: `BASELINE`.

This settles the question the c24 record left open ("whether DEV can meet that chain is untested").

**Finding.** DEV's backup DSN says `localhost` and its import DSN `127.0.0.1`. The ceremony requires one host for both, so an apply using `.env` as it
stands would refuse. `i409-dev.sh` rewrites `localhost` to `127.0.0.1` in the child process only; `.env` is not changed.

## 3. Rehearsal on the private stand-in

A restore of that dump, in a private cluster on `127.0.0.1:55931`, database renamed `afldb_dev`, run through `i409-dev.sh` with `I409_PROFILE=standin`
(refused on DEV's own system identifier). Two complete passes.

| Check | Result |
|---|---|
| Exact write set | 436 `match_coaches` rows and 1 `import_batches` row. Digests of non-2026 `match_coaches`, `coaches`, `matches`, `data_overrides`, `data_issues`, `data_edits` unchanged |
| Approval | apply without `approval.json` refused, exit 3 |
| Second apply | `REFUSED_BEFORE_MUTATION`, digests unchanged |
| Rollback, check only | exit 0, nothing written |
| Rollback, `--commit` | the 436 rows and the batch removed; every digest equal to the start; `state` `BASELINE`; re-apply then succeeds |
| Rollback refusals | before the apply; wrong digest; run twice; after one 2026 assignment was edited later (nothing deleted) |
| Old plan on a restored database (new OID) | `REFUSED_BEFORE_MUTATION` |
| Fault scenarios on the restored DEV dump | pre-existing row, drift, failing COMMIT, surplus trigger write, preserved-state change, killed session, long in-flight COMMIT: [`results/faults.txt`](results/faults.txt) |

Transcripts: [`results/standin-pass1.txt`](results/standin-pass1.txt), [`results/standin-pass2.txt`](results/standin-pass2.txt).

**After review (24 Dec, 09:44Z to 09:59Z).** The final scripts, at the commit the packet pins, were run through the packet's own command blocks, extracted from its text:
a new read-only dump of DEV (fingerprint equal before and after it), a stand-in from it, then every block to the end, the last-resort restore included
([`results/packet-rehearsal.txt`](results/packet-rehearsal.txt)). The plan reported the same new-rows digest; the restore undid the 436 rows and its 308-line fingerprint
equals the one `capture` took; the old plan was then refused. New refusals ([`results/negatives.txt`](results/negatives.txt)): `plan`, `approve` and `apply` with
another new-rows digest; an altered rollback or restore script; a fingerprint file overwritten; an owner DSN naming another database. **Simulated, not
observed:** a swap whose second rename fails, with and without a failing reversal. `psql` was wrapped so that the chosen `ALTER DATABASE` failed; only the script's
reaction is real. A connection lost during the rollback's COMMIT (simulated) is reported as unknown, exit 3. The two passes above and the
fault scenarios used the scripts before the review changes. Not rehearsed: the `sudo` and `systemctl` lines, the `curl` health check, and the
`sudo -u postgres psql` calls inside `candidate` and `swap`, which went to the stand-in's own superuser instead.

`packet-rehearsal.txt` is put together from the raw logs, not one raw log. Two headings were added, the workspace path is shown as `$W`, and these were left out:
the private clusters' start-up lines, and the first lines of making the stand-in, among them its own restore result (`pg_restore exit=0`, no stderr lines).

**Pages.** A copy of the build DEV serves (`035bc2ad104a-HgCxvmhDU-a2rWn8Ut3EA`, Classic) was served on loopback against the stand-in, at 1280 and 390:
every request 200, no horizontal overflow, 0 console errors, 0 off-host requests ([`results/pages.txt`](results/pages.txt), `screenshots/`).

| Page | Before | After |
|---|---|---|
| `/coaches/josh-carr-243` | "no coaching games recorded yet" | Port Adelaide 2026, 23 games, 7–16–0, 30.4 % |
| `/coaches/josh-fraser-293` | same | Carlton 2026, 16 games, 12–3–1, 78.1 %, 1 final |
| `/coaches` | Josh Carr "not recorded" | 2026, 23 |
| `/clubs/port-adelaide` | no 2026 coach row | Josh Carr 2026, 23, 7 0 16 |
| `/records/coaches` | Clarkson 449 games, 10th | 472 games, 8th |

**The last three are cached pages.** On the same running server they still showed the old figures straight after the apply; coach profiles changed at once.
They follow within 1 h (`/coaches`) and 24 h (`/clubs/…`, `/records/coaches`), or at the next deploy. Fraser's one final is right: he coached the
wildcard final (29 Aug), which is not counted as finals series, and the elimination final (4 Sep).
