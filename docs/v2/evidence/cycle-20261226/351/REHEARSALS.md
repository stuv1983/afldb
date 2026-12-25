# The three outstanding rehearsals, 26 December 2026

What each needs, what ran, and what stays unproved. All runs are rehearsals: disposable data, no contact with production. T is `40423c0158ff07724b4137e9dfc5c61bf131c45c`; the release scripts are those of
`SREV4` `f60ee471`, unchanged.

## 1. `rehearse-d4`: run in full, without privileges

**Needs:** a user-level systemd unit, port and workspace, about 300 MB of transfer and an existing `node_modules` tree. No root, no docker. The committed form writes unit files and uses a port and paths outside this cycle's
limits, so [rehearse-d4-transient.py](rehearsals/rehearse-d4-transient.py) runs the same bytes with seven replacements in the host script and eleven in its driver, each required to match exactly. **No test or expectation is touched;** the
full difference is in [the diff](rehearsals/c1226-d4-2-derived.diff). The units are transient and were gone at the end.

| Run | Revision | Result | Exit |
|---|---|---|---|
| c1226-d4-1 | `1c25fde404781447db4f9238a20201dbb4194625` | **478 passed, 60 failed**, 0 skipped ([extract](rehearsals/c1226-d4-1-failures.txt)) | 1 |
| c1226-d4-2 | T | **541 passed, 0 failed**, 0 skipped ([transcript](rehearsals/c1226-d4-2-run.txt)) | 0 |

**Cause of the 60 failures: the harness had not followed C8.** This was its first run since then.

* 59 cases use fixture repositories for row 0. C8 added an eighth input to row 0: the repository must descend from CAND-M and differ by exactly migration 120. The fixtures did not, so row 0 correctly
  reported `refs` as pending in every one. They now start from T and hold its real migrations. The expected result was **tightened**, not relaxed: `refs` must now be seen to pass.
* One case expected thirteen other members to verify; since C8 r3 there are fourteen.
* Added: row 0 must stop on a migration 121 on `main` and on a branch with other bytes for migration 120, and must pass again afterwards.

**Not proved:** the committed driver's own unit-file form (last passed 22 December, 536 of 536); the dated branch, which needs a date.

## 2. `d4p4`: cannot run without docker

**Needs:** an image build and root containers with `CAP_SYS_PTRACE`, because it creates accounts, edits sudo rules and reads other users' processes. Rootless containers are not possible either: DEV refuses unprivileged user
namespaces (`unshare -Ur`: refused). Docker access equals root on DEV, so it was not used.

Last pass: 22 of 22 on 22 December at `1f0d044f`. **Reduced checks** ([comparison](rehearsals/d4p4-input-comparison.txt)):

* Of everything it ships, only the manifest and `r1-m119-migrate.sh` have changed since. `r1-ready.sh` and `r1-reboot-check.sh` also changed, but it does not use them.
* The part of `r1-m119-migrate.sh` it exercises, the use-lease block, is byte-identical to the version that passed, and identical in all five scripts that hold it.

**Not proved:** those scenarios in containers on the current host packages; the access hold with a dated packet.

## 3. `g0date`: superseded, cannot run

It rewrites a date rule inside `g0-core.sh`. Since 4 December that file has no date, so the driver stops before any connection (exit 2), and its fixture builder also stops (exit 1). This is not an environment limit: it would do
the same at the dated revision. The 4 December [record](../../qualify-before-sitting-20261204/README.md) had already named the replacements:

| Replacement | Privilege | Result | Exit |
|---|---|---|---|
| `qbs-wrapper-test.sh` (stand-in for SSH), at `95ccc05f` with the RUNBOOK edits | none | passed, 89 tests ([output](rehearsals/qbs-wrapper-run.txt)) | 0 |
| `qbs-redate-export-test.sh` at `1c25fde4` | none | passed, 15 of 15 ([output](rehearsals/qbs-redate-run.txt)) | 0 |
| `zone-rule-check.sh` on DEV | none | passed, 1,826 days, 0 mismatches | 0 |
| `qbs-run.sh` | **docker** | **not run.** Last passed 4 December at `d2515d58`; the verify packet and this script are unchanged since | – |

**Not proved:** the G0 gate end to end on the current host packages, and with a real dated rule.

## 4. The other harnesses at T

| Check | Where | Result | Exit |
|---|---|---|---|
| [printed-check](../../release-18a018d6-successor-20261201/evidence/printed/c1226-t3-run.txt) | workstation | **82 passed, 0 failed** | 0 |
| [succ4-block-test](../../release-18a018d6-successor-20261201/evidence/succ4/c1226-t3-run.txt) | workstation | **13 of 13** | 0 |
| [reboot-check-test](../../release-18a018d6-successor-20261201/evidence/reboot-check/c1226-t2-run.txt) at `1c25fde4`; its inputs are identical at T | DEV host, simulated | **195 passed, 0 failed** | 0 |
| [r1-reboot-check.sh](rehearsals/reboot-check-dev.txt) read-only on DEV, host name stubbed | DEV host | DECISION, five items; token unchanged at `promote` | 3, 3 |
| `m119` | – | not repeated: `scripts/` and its harness are unchanged since 180 of 180 at `8a70d8b2` | – |

An earlier attempt at `f0bdbd5a` failed one `reboot-check-test` case (191 passed, 1 failed): the new RUNBOOK wording had dropped the sentence the test looks for. The RUNBOOK sentence was restored, not the test.

## 5. ISSUE-352 R7: the record query has now been executed

The query the owner will run before dropping the five old production databases had only been read, never run. [This script](issue352/r7-sql-rehearsal.sh) takes it from the document and runs it on a disposable PostgreSQL 16:
**10 of 10 passed** ([output](issue352/r7-sql-run.txt), exit 0). One thing to expect: **`stats_reset` is empty for a database whose statistics were never reset, and the procedure makes that a HOLD.** All five may therefore start as a
HOLD that the owner must resolve in writing. Nothing was run on production, and D-HO-7 is still undecided.
