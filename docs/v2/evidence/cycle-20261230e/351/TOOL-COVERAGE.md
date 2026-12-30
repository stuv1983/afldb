# Who writes: the label tool's identity, and the nine GAP-029 tools under the guard

ISSUE-351, finding A11, 30 December 2026. Disposable PostgreSQL 16 on the DEV host, synthetic data, the code of `3439bb3f` unless said otherwise. No production credential, no owner approval was made up.

## 1. The label tool does not check who writes

`tools/v2/apply-gap029-match-events-production.ts` proves its **reading** connection (`AFLDB_GAP029_DSN`). It then writes through `saveEdit` of the admin application, which opens a connection of
its own from `AFLDB_IMPORT_DATABASE_URL`. The tool compares that address by host, port and database only. The other eight write on a connection they opened themselves, and ask it for `current_user` first.
The difference comes from reusing the application's edit path, so that a label is recorded like any other edit.

| Question | Answer |
|---|---|
| Which role does each tool expect? | `afldb_import`, all nine |
| Do the permissions enforce it? | In part. `afldb_app` and `afldb_backup` cannot write `matches`. **`afldb_owner` can**, and so can a superuser. Shown: `3439bb3f`'s write path saved a label as `afldb_owner` |
| Other supported writers with the same gap | `saveEdit` and the other admin edits, the importers and the settle take the connection from the environment and do not ask who they are. They are not GAP-029 tools and are not started by hand under D-R5. `brownlow-production-correction.ts`, the tool of GAP-008, is bound to the user in its reviewed target |
| A limit of the eight | They compare `current_user`, not `session_user`. A superuser's connection that is told to act as `afldb_import` might pass. Not tried. A superuser is outside the guard in any case |
| Can `3439bb3f` be protected? | **No.** The check belongs into the tool, and the candidate is frozen |

**The correction** (local branch `claude/gap029-writer-identity`, one commit `932e5c6dc`; 43 unit tests, one database test and the runs below): `saveEdit` takes an optional proof that it runs on its own connection, before the first write of its transaction; the tool passes a proof that accepts only
`afldb_import` as both session and current user, with no elevated attribute and no membership in the owner. The tool also checks at `plan` and before the first label. The admin application passes no proof and behaves as before.
**Until a release contains it:** the [control for this release](../../release-18a018d6-successor-20261201/RECOVERY-DR5.md#the-label-tool). It is a rule for people, not a barrier.

## 2. The nine tools

Harness: [nt-tools.sh](../../release-18a018d6-successor-20261201/rehearsal/nine-tools/nt-tools.sh); [result lines](results-nine-tools.txt). **181 of 181 checks passed at the final scripts.** Eight tools have a rehearsal mode of their own, which accepts only databases named `afldb_v2_*_test` and needs no approval.
"Refused" for tools 2 to 9 means: exit 1, the tool says `REFUSED_BEFORE_MUTATION`, and a digest over every row of every table and every sequence is unchanged. In the guard column also: no result file was left, and the guard is still set.

| # | Tool | Plan | Wrong writer: `afldb_owner`, `afldb_app`, superuser | Apply while the guard is set | Apply after the clear | Grade |
|---|---|---|---|---|---|---|
| 1 | event labels, `apply-gap029-match-events-production.ts` | run | **not refused by `3439bb3f`**; refused by the correction | **apply not run.** Its write function: refused by PostgreSQL | **apply not run.** Its write function: saved, one audit row | baseline and plan **directly executed**; write path **integration tested**; identity rule **unit tested**; the apply mode, from approval to result, **still unverified** |
| 2 | captaincies, `gap029-captaincy-additions-production.ts` | run | refused | refused | `COMMITTED_VERIFIED` | **directly executed** |
| 3 | rookie selections, `gap029-rookie-selections-production.ts` | run | refused | refused | logs in, passes the writer check, then **stops at the actor check**. Its write function alone: saved | up to the actor check **directly executed**; write function **integration tested**; the commit through the tool **still unverified** |
| 4 | pre-draft selections, `issue336-predraft-insert-production.ts` | run | refused | refused | as 3; its writes are inside the tool and cannot be run alone | up to the actor check **directly executed**; its writes **source inspected only** |
| 5 | season opening, `issue350-season-open-production.ts` | run | refused | refused | `COMMITTED_VERIFIED` | **directly executed** |
| 6 | draft links, `gap029-draft-link-production.py` | run | refused | refused | `COMMITTED_VERIFIED` | **directly executed** |
| 7 | siblings, `gap029-sibling-pair-production.py` | run | refused | refused | `COMMITTED_VERIFIED` | **directly executed** |
| 8 | coaches, `issue333-coach-assignments-production.py` | run | refused | refused | `COMMITTED_VERIFIED` | **directly executed** |
| 9 | converged findings, `o2-converged-findings-production.py` | run | refused | refused | `COMMITTED_VERIFIED` | **directly executed** |

**So: six of nine complete, three in part.** What the guard has to do, refuse the login of `afldb_import`, was shown by running eight tools and, for the ninth, its write function.

**Why three stop early, and why that was left alone:**
- **Tool 1** has no rehearsal mode. Its apply needs an owner approval file even on a test database. None was made up.
- **Tools 3 and 4** ask migration 105 whether the acting Super Admin is real. It refuses test accounts by their address, in the rehearsal mode as well. An account that looks real would have passed; that would defeat the rule, so it was not done.

**A remark on the reports:** under the guard tools 2 to 5 name the refused login. Tools 6 to 9 say only "connection failed": the class and the exit code are right, the reason has to be read from `G state`.

**What this does not show.** Synthetic rows, one small case for each tool; not the wrapper `prod-stage.sh`, not the real plans of November, not the production cluster. The administrator, `afldb_owner` through the label tool and sessions
that were open before the guard are not stopped by it; the guard refuses to be set while a session of the role is open.
