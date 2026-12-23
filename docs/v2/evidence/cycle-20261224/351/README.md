# ISSUE-351, cycle c24 stream R: fix A-prime for RUNBOOK row 5a (C8 logic revision), qualified on isolated copies

24 Dec 2026. Branch `claude/c24-351` from `main` `4930000b`. **Owner decision OD-R1: implementation and isolated qualification only;
not production release approval** (verbatim in [C8-CHANGE-RECORD.md](C8-CHANGE-RECORD.md) §1). Production was not contacted; CAND-M
`3439bb3f` is unchanged; no shared DEV database, service or host configuration was written.

| File | Content |
|---|---|
| [C8-CHANGE-RECORD.md](C8-CHANGE-RECORD.md) | what changed, RR3's conditions and where each is met, the re-dating procedure, residual risks |
| [INTERACTION.md](INTERACTION.md) | the four migration sets (serving, candidate, excluded on `main`, the live ledger) with `file:line`; the runner's inventory; release staging and the wrapper; identity pins; rollback with a schema-ahead database; release-base pins |
| [RELEASE-READINESS.md](RELEASE-READINESS.md) | every remaining blocker with owner, dependency, earliest realistic date and critical path; Astra's C10 scope; the ISSUE-410 deadline |
| [C8.diff](C8.diff) | `git diff bb6bcb24 b924365b -- docs/v2/evidence/release-18a018d6-successor-20261201/scripts/` (the whole C8 logic at r2) |
| [C8-r2.diff](C8-r2.diff) | `git diff 659f92e3 b924365b -- …/scripts/` (review RR's fixes only) |
| [SHA256SUMS](SHA256SUMS) | this directory's files and the run transcripts below |

## 0. C8 r2 (24 Dec, after the internal review RR): the current revision

The independent internal review RR (not Astra) returned MERGE-WITH-FIXES: 0 CRIT/HIGH, 2 MED, 3 LOW. All applied in C8 r2
([C8-CHANGE-RECORD.md](C8-CHANGE-RECORD.md) §4a). **Current pins: `SREV4` `b924365b74e92c3d3907be04c87581b750e22299`, manifest
`004d081482deb3029f070f9294a934dec598cee0547c64feb3021a9520753adb`, `r1-m119-migrate.sh` `febcfd0e…`; tested commit `T2`
`e44e50a2828b268b14fa825cd3fb6ac200240976`.** Sitting preconditions added: B21 (review RR I-4, migration collisions on origin; the
c24 schema branches for ISSUE-425 and ISSUE-426) and B22 (stream H, the owner's read-only production reboot pre-check) in
[RELEASE-READINESS.md](RELEASE-READINESS.md).

| Role | Commit | Notes |
|---|---|---|
| SREV4 C8 r2 | `b924365b74e92c3d3907be04c87581b750e22299` | scripts only: the trap survives a dead session (M-1), `M_BRK=open` before the transaction (L-1), one row 5a at a time (L-3) |
| r2 candidate | `cfa0219a8802523df1b95c93cba6a712ae037e0b` | RUNBOOK/PINS r2 pins, harness M-2 cases, records; **its §0 block still checked the r1 manifest literal** (found by succ4 and printed-check, below) |
| **T2 (tested commit)** | **`e44e50a2828b268b14fa825cd3fb6ac200240976`** | cfa0219a plus that one RUNBOOK literal (`git diff cfa0219a e44e50a2` = one line of `RUNBOOK.md`) |

| Harness | Host | Revision | Result | Exit | Transcript |
|---|---|---|---|---|---|
| m119 (run `c8r2-t1`, semaphore `R:m119`, 22:39Z) | streamanator, Node v22.23.2, psql 16.16; isolated PG 16 on :55900, a copy of the 22 Dec dump | `cfa0219a` (scripts, harness and driver byte-identical to T2; the m119 harness reads no RUNBOOK text) | **180 passed, 0 failed** | 0 (ssh 0, secret scan 0) | `PKT/evidence/m119/c8r2-t1-run.txt` |
| printed-check `c8r2-pc-2` | workstation | T2 | **78 passed, 0 failed** | 0 | `PKT/evidence/printed/c8r2-pc-2-run.txt` |
| succ4-block-test `c8r2-s4-2` | workstation | T2 | **13 of 13** | 0 | `PKT/evidence/succ4/c8r2-s4-2-run.txt` |
| printed-check `c8r2-pc-1`, succ4 `c8r2-s4-1` | workstation | `cfa0219a` | 21/53 and 12 of 13: the §0 block's stale manifest literal (`SUCC4 STOP`), fixed in T2 | 1, 1 | `PKT/evidence/printed/c8r2-pc-1-run.txt`, `PKT/evidence/succ4/c8r2-s4-1-run.txt` |
| row 0's ref check (`r1_excluded`, `r1_refscan`) against GitHub, read-only scratch repository | workstation | the shipped functions; `origin/main` `1c9dc445` | **PASS**: delta exactly 120; 17 refs (CAND, PREP, 15 unmerged branches, including `claude/c24-425` with 121 and `claude/c24-426-schema` with 122) | 0 | this README (counts only) |

**m119 c8r2-t1 by section** (passed/failed): before §1 3/0, §1 17/0, §2 9/0, §3 6/0, §3a 18/0, §4 7/0, §5 9/0, §6 1/0, §6a 26/0, §6b 8/0,
§6c 10/0, **§6d 35/0** (22 before; 13 new for M-2), §6e 9/0, §7 22/0. The new §6d cases, in the child run as main runs (`set -euo
pipefail`, main's trap line): the control file is the r1 member (`407a7bf9…`, from `659f92e3`); then for each of "stdout dead, stderr
alive, the row writes", "stdout and stderr dead, the row writes" and "both dead, then SIGHUP": **the r1 bytes leave the refs OPEN** (exit
141, 141, 1: the trap dies on its first write; the case discriminates) and the harness puts them back, then **the r2 bytes restore them**
(exit 141, 141, 129). The existing SIGTERM and SIGHUP cases (live output) now also run under errexit: both still close (143, 129). A
scratch pre-check on streamanator before the run gave the same six outcomes.

**C8 r1 (below) is kept as history.** Its results stand for its bytes; r2 supersedes its pins.

## 1. Revisions (C8 r1)

| Role | Commit | Notes |
|---|---|---|
| CAND (release target, unchanged) | `3439bb3f3c5ebb369deb05b47315a0f8be7c8310` | CAND-M |
| PREP today | `4930000bc3fbefa08e5b764f98a61568e9d6b64b` | `main`; carries 120 |
| SREV4 (C8 logic, undated) | `659f92e3371eae2316517a09753122a08d0ca65e` | manifest `5fac15907c886d2dbfd47b0ed374b7e5d82e3e32dc0ad3b36f98971c266b267e` |
| T1 | `a17e29489efe1d0030d1b71febacc9ce475004b9` | RUNBOOK §0 pins `659f92e3` / `5fac1590…`; harness C8 revision (first m119 run failed on harness defects, below) |
| **T (tested commit)** | **`0f1e78d4d2f33b9f1cba31d96f1c5acbef73c13e`** | T1 plus two m119 harness fixes; no script or RUNBOOK byte differs from T1 |

## 2. Rehearsals

All on 24 Dec 2026 (AEDT), at T unless stated. "Workstation" is Git Bash on the owner's Windows workstation; "streamanator" is the
DEV host (Linux, git 2.43.0, Node v22.23.2, psql 16.16), inside stream R's directory `/mnt/ssd/afldb-cycle-20261224/R/`, isolated
PostgreSQL 16 on port 55900 restored from a **copy** of the verified 22 Dec off-host production dump (`afldb_prod-20261222-022645.dump`,
sha256 `99270339…`; the original only read), the heavy job under the cycle's semaphore. No shared database, service, unit or host
setting was touched. A skip is never counted as a pass; none of these harnesses skips.

| Harness | Host | Revision | Result | Exit | Transcript |
|---|---|---|---|---|---|
| `rehearsal/m119/m119-run.sh` (run `c8-t2`) | streamanator | T | **167 passed, 0 failed** | 0 | `PKT/evidence/m119/c8-t2-run.txt` |
| `rehearsal/printed-check.sh` (run `c8-pc-2`) | workstation | T | **78 passed, 0 failed** (76 before C8 + 2 new: row 5a A1/A2 refused without §0a) | 0 | `PKT/evidence/printed/c8-pc-2-run.txt` |
| `rehearsal/succ4-block-test.sh` (run `c8-s4-2`) | workstation | T | **13 of 13** | 0 | `PKT/evidence/succ4/c8-s4-2-run.txt` |
| m119 (run `c8-t1`) | streamanator | T1 | 141 passed, **26 failed**: harness defects only (below) | 1 | `PKT/evidence/m119/c8-t1-run.txt` |
| printed-check `c8-pc-1`, succ4 `c8-s4-1` | workstation | T1 | 78/0; 13 of 13 | 0, 0 | `PKT/evidence/printed/c8-pc-1-run.txt`, `PKT/evidence/succ4/c8-s4-1-run.txt` |
| pre-freeze ref check (`r1_excluded` + `r1_refscan`, the shipped functions) against GitHub's branches, read-only, in a scratch repository | workstation | `659f92e3` functions; `main` `4930000b` | **PASS**: 21 branches, 13 refs scanned (CAND, PREP and 11 not merged into CAND) | 0 | this README (counts only) |

`PKT` = `docs/v2/evidence/release-18a018d6-successor-20261201`.

**m119 c8-t2 by section** (passed/failed): before §1, 3/0 (lock and package checks); §1 the sitting shape after P2, the 118 state,
**without the bracket the runner's own inventory and the runner refuse (`missing-base-migration … 120 … from ref:refs/remotes/origin/main`;
`ERROR: migration set is not safe to apply`), inside the bracket PASS with base = CAND-M**, 17/0; §2 a colliding 119 on an unmerged
branch (inventory and runner refuse inside the bracket), a 121 on PREP (row 5a backup STOPs at the delta pin before any read or ref
change), 9/0; §3 and §3a row 5a backup, B-02 backup rules, apply, the 119 state, F-009 names digest, each row followed by "the bracket
closed, the refs restored, RESULT after the final `PASS refs:`", 6/0 and 18/0; §4 P4 at 119, a re-sit's ALREADY APPLIED, a repeated apply
refused, 7/0; §5 verify mode's sitting-date gate (shipped `PENDING`: 0 psql calls), 9/0; §6 the pins, 1/0; **§6a the delta pin**: a 121 on
PREP, 120 missing, 120 with other bytes, the b2677109 bytes, CRLF line ends, 120 renamed, 119 changed, 118 deleted (each: `r1_excluded`
STOPs and the bracket refuses to open, no ref changed), a REF not descending from CAND-M, candidate selection (CAND = PREP and CAND =
7d92042f STOP; CAND5, which carries 119 too, passes the pin, so the candidate is fixed by the CAND literal and `r1_at_cand`, which
STOPs), 26/0; **§6b the widened collision set**: branches at `b2677109` and `15435116` (historic 120) make the inventory and the runner
refuse inside the bracket (`duplicate-name`) and add no finding without it; branches at `<T>~1` (pinned 120) and CAND5 pass, 8/0;
**§6c attempts to include 120**: the checkout at PREP (`r1_at_cand` STOPs; inside the bracket the inventory and the runner refuse
`branch-local-migration`), an untracked 120 in the checkout (the same refusals), ledger still 119, 10/0; **§6d interrupted brackets**:
SIGTERM and SIGHUP through main's own trap line close the bracket (exit 143, 129), SIGKILL leaves it open and the next row 5a repairs
it (`REPAIR an interrupted bracket`, then ALREADY APPLIED), SIGKILL then a fetch (stale hold repaired), a stale hold, an unexpected
hold ref (STOP), a fetch during the row (accepted), `origin/main` moved elsewhere during the row (close STOPs; the next open STOPs),
22/0; **§6e row 0 input 8** on fixture refs, each verdict equal to the runner's in-bracket inventory (historic 120 x2: both
`duplicate-name`; CAND5, `<T>~1`: both PASS; a second 120: both `duplicate-number`; a non-migration file: both `invalid-name`), the
shared block byte-identical in both members, 9/0; **§7 application rollback with ledger 119 retained** (CAND-M's own `release.mjs`,
sandbox root, ledger head read from the real database = `r1-rollback.sh`'s literal): `checkRollbackLedger` 118 with the existing
release = match; refusals without the acceptance, accepting 118, ledger 120 with the 119 acceptance (2 ahead), a diverged 118 name;
the positive rollback prints exactly `r1-rollback.sh`'s LEDGER_OK line, links switched, **the database still exactly the 119 state**,
the runner `0 pending`; a repeated rollback refused; row 5a afterwards ALREADY APPLIED and a second apply refused, refs restored, 22/0.

**The failed first run (c8-t1, at T1), kept as evidence.** 26 failures, all harness defects, none in the shipped scripts: (1) the CAND5
case expected the delta pin to STOP, but CAND5 `24a21815` already contains 119, so CAND5..PREP is exactly 120; the case opened the
bracket without closing it, so the next 23 cases ran with `origin/main` at CAND5 (every one of them STOPped safely: "origin/main is
24a21815…, not PREP"); (2) the `checkRollbackLedger` matrix passed `release.mjs`'s path in `argv`, which started its CLI (`usage:`).
Both fixed in T (`0f1e78d4`); the expectation was corrected to the true behaviour, never relaxed to match output.

**Not run in this cycle (owed at the dated C8 revision; C8-CHANGE-RECORD §5 step 6):** `rehearse-d4.sh` / `rehearse-d4-run.sh` (536
cases at 22 Dec; installs systemd **user** units and uses port 3272 and workspaces outside stream R's directory, which the c24 rules
prohibit), `phase4/d4p4-run.sh` (docker, prohibited), `g0date` (covers the verify packet, unchanged). The members those harnesses
exercise besides the two changed ones are byte-identical to `bb6bcb24` (`git diff --stat bb6bcb24 659f92e3 -- PKT/scripts` lists only
`r1-m119-migrate.sh`, `r1-ready.sh` and `SHA256SUMS`); rehearse-d4's ordering assertions on this member (`rehearse-d4.sh`:405-412) still match
C8's text, but its two row 5a guard cases (`rehearse-d4.sh`:221-222) pass the pre-C8 arguments (`backup <HOLD>`, `apply <HOLD> <DIR>`) and must
be brought to the PREP form at that rerun. **The full DB-free vitest suite was not run:** no
application, library or test file changed, and no test reads the packet or these records (searched `tests/` for the packet path,
`r1-m119-migrate`, `r1-ready`); this is recorded as not run, not as passed.

## 3. Resources

Created and **deleted** by this stream on streamanator: the three harness workspaces
`/mnt/ssd/afldb-cycle-20261224/R/repin-c8-m119-20261223T203317Z`, `…-20261223T205448Z` and (r2) `…-20261223T221423Z`, and the r2 scratch
trap pre-check directory `…/R/scratch-trapt` (no cluster) (each with a dump copy and a stopped
cluster; deleted after the transcripts were copied, clusters confirmed stopped, port 55900 free). Workstation scratch clones were made
and removed in the session's private scratch directory. Nothing else was created outside the worktree.
