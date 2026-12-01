# D4 successor packet: rehearsal and type-check evidence (1 December 2026)

Status: **repository preparation and DEV rehearsal only.** Nothing was installed anywhere. Production (`afldb`, 209.38.87.252)
was not contacted. The tag `afldb-gate-reviewed` was not moved. Production release and the R6 reboot remain **NO-GO**. The
sitting date and window, the off-host endpoint, the verify-bundle re-dating, the type-check evidence (AFLDB-ISSUE-378) and the
owner approval are **PENDING** (RUNBOOK §5).

## Roles (kept distinct throughout)

| Role | Commit | Meaning |
|---|---|---|
| BASE | `dbbfc524f1c6436d58d902229042a0b72a977972` | `main` and the peeled `afldb-gate-reviewed` when this packet was prepared; records only on top of CAND |
| CAND | `18a018d6c0862f4bf4c24e3f352ece3607bfff65` | the D4-approved release candidate (release id prefix `18a018d6c086-`) |
| OLD | `17822b29e6de2b6248cd7ada4221800fd81e0003` | the superseded candidate; its `deploy/release.mjs` (blob `a0c82aa2`) has no `--access-hold` / `--not-after` |
| SERVE | `7d92042fd11010eaa20966e2f49ae7a93e286568` | what production serves (`7d92042fd110-XWruOm_9nLCSMY8nGPqYU`) |
| TESTED | `6953898083f184e9624996dc97b74884e5262250` | the reviewed application tree (ancestor of OLD) |

## Packet commits

| Id | Commit | Content |
|---|---|---|
| T | `f83c19ccd9bf44e68f019fd0bbf36c5299acf83e` | scripts (11 members) + `scripts/SHA256SUMS` (sha256 `fe9431c5c710e6bdeb1603d570aeb6114f1241456adaf816339cbb186ac1e501`), PINS.md, PREDECESSOR.diff, harnesses |
| P | `5fac7af4c431bda71f35154477d06a971e00fe07` | RUNBOOK.md, text only: §0 `SREV4` = T, manifest pin `fe9431c5…` |
| H1 | `5c42e53ee92cf657d92d7ec7efc4db9ab12ab221` | rehearsal driver only (path conversion fix after d4reh1) |
| H2 | `b5d73bcb4b7c9c88252535e237bb2362d4d966fe` | rehearsal host harness only (two evaluation fixes after d4reh2) |
| P′ | `8b42d0f7d282374389591e0c89dadf01abf4c73d` | RUNBOOK.md text answering the independent review; the §0 block is byte-identical (block sha256 `7d120039…` at P and P′) |

The successor scripts, their manifest and the RUNBOOK pins are byte-identical at T, P, H1, H2 and P′ (H1 and H2 touch only
`rehearsal/rehearse-d4-run.sh` and `rehearsal/rehearse-d4.sh`; P′ only RUNBOOK prose and tables). **Merge with a merge commit only:** a squash would orphan
`SREV4`.

## Runs

All DEV runs were on streamanator (10.0.40.100) as `arm`, in fresh disposable workspaces or containers, no sudo. "Caller exit"
is the exit of the command run on the workstation.

| # | Run (RID) | Commit | Where | Caller exit | Verdict | What it established |
|---|---|---|---|---|---|---|
| 1 | typecheck run 1 (`typecheck/d4tc-run1-full.txt`, script `tc-run1.sh`) | clean export of CAND (`git get-tar-commit-id` = 18a018d6; tar sha256 `3bf05a5e…`) | DEV workspace | ssh 1 | `D4 TC RESULT FAIL (typecheck 2, vitest 0)` | owner Q1 run: `npm ci` exit 0 (lock `984b4422…`); **`npm run typecheck` exit 2**: five TS2345 errors, all in `tests/deploy-release.test.ts` (:638, :1245, :1296, :1299, :1317); `vitest run tests/deploy-release.test.ts` 64/64, exit 0 |
| 2 | typecheck run 2 (`typecheck/d4tc-run2-scoped-wrong-exclude.txt`) | CAND export | DEV workspace | ssh 1 | scoped tsc exit 2 | **void diagnostic**: its override replaced the base exclude list and pulled in a `docs/v2/evidence` file; kept for completeness |
| 3 | typecheck run 3 (`typecheck/d4tc-run3-scoped.txt`, script `tc-run3.sh`) | CAND export | DEV workspace | ssh 0 | full typecheck 2; scoped 0 | the full typecheck fails again (exit 2); with the base exclude list plus **only** `tests/deploy-release.test.ts` excluded, `tsc --noEmit` exits 0: the five errors are the only type errors in CAND |
| 4 | `succ4/D4S1-run.txt` (`succ4-block-test.sh P D4S1`) | P `5fac7af4` | workstation (Git Bash) | 0 | `SUCC4 HARNESS RESULT PASS (13 of 13)` | the RUNBOOK §0 block as printed at P discovers SREV4 = T and the pin `fe9431c5…`, verifies eleven members and sets `SUCC4`; a missing revision, failed archive, wrong pin, shimmed digest/enumeration, extra or missing member, the old SREV `b83a7130`, the old pin `55944fa3…`, the old r12 path all STOP with `SUCC4` unset; the historical §0 block sets only `SUCC`, and a new §4 row selector then prints `ROW-STOP`; a foreign staging dir survives cleanup; residue 0 |
| 5 | `phase4/D4P4R1-*` (`d4p4-run.sh P D4P4R1`) | P | DEV docker | 0 | `D4 PHASE4 HARNESS RESULT FAIL (pass=0 fail=0 of 15)` | **void**: docker refused the upper-case image tag `d4p4-D4P4R1:1` before any scenario; residue 0. The driver exits 0 on a FAIL verdict, so the verdict line, not the caller exit, governs (LOW, recorded) |
| 6 | `phase4/d4p4r2-*` (`d4p4-run.sh P d4p4r2`) | P | DEV docker (CAND's real `deploy/release.mjs`, blob `7b192a9a`) | 0 | `D4 PHASE4 HARNESS RESULT PASS (15 of 15 scenarios)` | the candidate's release tool enforces the access hold: promote without/with another/malformed hold REFUSED, with the active hold PROMOTED; hold released on EOF/TERM/kill -9 refuses later promote/invalidate; leases, squatters, wrong boot, void epoch, bad args all refuse; `host-gate --access-hold` prints `ACCESS HOLD ENFORCED` and `PROMOTION DEADLINE ENFORCED` exactly once and REFUSES with no record, another id, a changed epoch, a releasing hold or a past deadline; **OLD's tool prints neither line**, so P4 STOPs on a stale candidate; P4's `p4_cutoff` refuses PENDING, empty, `tomorrow`, date-only, seconds and `2026-02-30`, and the whole P4 STOPs on PENDING (exit 1) before the lease and any link; residue 0 |
| 7 | `rehearsal/d4reh1-run.txt` (empty) | T | workstation only | 2 | `STOP git archive failed` | **void**: the driver exported `MSYS_NO_PATHCONV=1`, so `git.exe` got an unconverted `/tmp` path; it stopped before any ssh. Fixed in H1 |
| 8 | `rehearsal/d4reh2-run.txt` (`rehearse-d4-run.sh H1 d4reh2`) | H1 `5c42e53e` | DEV workspace + systemd user unit | 1 | `D4 REHEARSAL RESULT FAIL: 188 passed, 4 failed` | four **harness** defects, none in the scripts: (a) the function extractor treated the 3-line `afldb_root_file` as empty; (b–d) the P3 HEAD line (which relies on P3 main's `set -euo pipefail`) was evaluated in a subshell inside a condition context, where `set -e` is inert. Fixed in H2 |
| 9 | `rehearsal/d4reh3-run.txt` (`rehearse-d4-run.sh H2 d4reh3`) | H2 `b5d73bcb` | DEV workspace + systemd user unit | **0** | `D4 REHEARSAL RESULT PASS: 192 passed, 0 failed`; `D4 REHEARSAL DRIVER RESULT PASS (192 passed, 0 skipped; residue none; ssh exit 0)` | the printed successor commands from a clean `git archive` export: manifest verifies (12 entries; NM lock 984b4422); every script refuses off `afldb-prod`; the NEW_ID patterns accept only `18a018d6c086-…` and refuse OLD, BASE, SERVE ids; P1 accepts start HEAD SERVE, OLD or CAND and refuses BASE and TESTED; **P2 fast-forwards a checkout at OLD (and one at SERVE) to exactly CAND, never to PREP = BASE**, refuses BASE, TESTED, a dirty tree and a wrong PREP with HEAD unchanged; P3 STOPs on `TC_EVIDENCE='PENDING'` before the lease; the P3/P4 HEAD lines accept only a clean CAND; CAND's `release.mjs` refuses promote with a past `--not-after` or an absent hold (links unchanged); a real promote, restart to the CAND supervisor, rollback to SERVE; the stale 17822b29 tool prints no ENFORCED line; the `FIXTURE-NOT-APPROVED` P4 mutation fails `sha256sum -c --strict`; residue 0 |

| 10 | `succ4/D4S2-run.txt` (`succ4-block-test.sh P′ D4S2`) | P′ `8b42d0f7` | workstation (Git Bash) | 0 | `SUCC4 HARNESS RESULT PASS (13 of 13)` | the revised RUNBOOK's §0 block is the same block (sha256 `7d120039…`) and still discovers SREV4 = T and pin `fe9431c5…`; all 13 scenarios as run 4 |

Every run file carries its own secret scan; each "match" in the `phase4` and `rehearsal` files is the scan's own description line
("0 match(es) for private key blocks, … password= assignments"), not a credential.

## What was NOT rehearsed

- Production state (checkout HEAD, the unpromoted `17822b29e6de-dbJRijbyEKVd4WDNTmOju`, `/run/afldb-access`) is not observed.
- G0 / verify-bundle gates: they still accept only 24–29 Nov (`g0-core.sh:18`, `afldb-verify-call.sh:91,:378`); re-dating needs a
  new pin, review and owner reinstall (RUNBOOK §5).
- The off-host endpoint: `review-fixes-r9-20261128/offhost/QUALIFIED-ENDPOINT` is absent (fail-closed).
- R6 (section K of the 17822b29 rehearsal): NO-GO and not amended.

## Type-check finding (AFLDB-ISSUE-378)

CAND does not pass `npm run typecheck`. The errors are type-only (JSDoc-inferred literal types of `ACCESS_PATHS` and
`parseAccessHold` in `deploy/release.mjs`, used with widened fixtures in `tests/deploy-release.test.ts`); the tests themselves
pass 64/64 at runtime. `release.mjs build --typecheck off-host` requires evidence that this revision passed `npm run typecheck`
(`deploy/release.mjs:1017-1019`), and no truthful evidence exists, so P3 carries `TC_EVIDENCE='PENDING'` and STOPs. Owner
decision: (a) a new candidate with the typings fixed, or (b) an approved, scoped evidence statement.

### Owner chose (a), 2 December 2026: proposed candidate `a21eeb05` (draft PR #8), NOT adopted

Commit `a21eeb05c18f9885bb7fc7605e056a92201f23de` (parent BASE `dbbfc524`; branch `claude/issue-378-typings-20261202`;
[draft PR #8](https://github.com/stuv1983/afldb/pull/8)) changes only `tests/deploy-release.test.ts` (+4/−2; blob `082ef080`,
sha256 `4b9fc7b3…`). It types the `restartInstruction` hold-id call and the injected access-path fixture `P` at their definitions.
Correction to the cause above: :638 is `restartInstruction(holdId = null)` (inferred `null | undefined`), not `parseAccessHold`;
:1245, :1296, :1299 and :1317 are the `access = ACCESS_PATHS` parameter of `cmdPromote`/`cmdHostGate`. `deploy/release.mjs` is
unchanged (blob `7b192a9a`).

| # | File (script `typecheck/tc-i378.sh <ws> <expected commit>`) | Export | Where | Caller exit | Result | What it established |
|---|---|---|---|---|---|---|
| 11 | `typecheck/i378tc-fix-run.txt` | `a21eeb05` (tar sha256 `e3ce879f…`) | DEV workspace, removed | **0** | `I378 TC RESULT PASS` | fresh `npm ci` exit 0 (lock `984b4422…`); `npm run typecheck` exit 0, 0 TS errors; vitest 64/64; `release.mjs` sha256 `9b810a01…` = CAND's |
| 12 | `typecheck/i378tc-contrast-run.txt` | `18a018d6` | DEV workspace, removed | 1 | `I378 TC RESULT FAIL (typecheck 2, vitest 0)` | the same harness still finds exactly 5 TS errors in CAND, so it discriminates |

This packet still pins CAND `18a018d6`, and P3 still STOPs on `TC_EVIDENCE='PENDING'`. Adopting `a21eeb05` needs an owner
amendment of D4, a merge-commit merge of PR #8 (P2 requires CAND to be an ancestor of `origin/main`) and a re-pin. The re-pin
covers the CAND/PREP constants, `DELTA` `46e62d7b…` (2460 paths), `DELTA_EXEC` `d25f6b26…` (40 lines), `D4_DELTA` `37bfa08a…`
(6 lines), the PINS §2 test blob and P3's `TC_EVIDENCE`. `TREE_APP_D4` `70807dd4…` is unchanged. A new `SREV4` and manifest pin,
harness reruns and a review follow. Neither Astra nor an independent reviewer has reviewed `a21eeb05`.

## Independent review (1 December 2026)

**Reviewer:** a fresh Claude agent in the `afldb-reviewer` role (Fable model family; the same role as the plan review, but a new
instance that had not seen the authoring work or its conclusions). It was given the packet, the predecessors and `deploy/release.mjs`
and asked for findings only. **This is not Astra's review**; Astra has not reviewed this packet.

**Verdict: no CRIT, no HIGH.** No path promotes, accepts or rolls back from OLD, BASE or a wrong release; P2 fast-forwards to exactly
CAND; P3 and P4 fail closed; both ENFORCED strings match the tool. The reviewer had no shell; its five read-only Git checks were then
run by the orchestrator: scripts unchanged since T, RUNBOOK/PINS unchanged since P (before P′), `T:scripts/SHA256SUMS` sha256 =
`fe9431c5…`, and no change under `release-17822b29-20261124/` or `backlog-20261121/` since BASE (historical records and the D2
file byte-unchanged). That closes its F-013 (INFO).

| Id | Grade | Finding | Disposition |
|---|---|---|---|
| F-001 | MED | P2–P5 header run lines name `"$SUCC"` (the historical selector); other members print bare file names | RUNBOOK §0 (P′) states the headers are superseded and forbids a shell where the historical block ran; header bytes fixed at the window re-pin (§5 item 1) |
| F-002 | MED | inherited historical §4.2/§4.3/§6/§7 import OLD's journal revision, 24 Nov times and the historical sitting-record path | substitutions table in the RUNBOOK (P′), including a new `SITTING-<YYYYMMDD>.md` in this directory |
| F-003 | MED | P1, raw-head baseline and P2 have no PENDING guard; only P3 and P4 STOP | RUNBOOK §4 (P′): no row is runnable today, never run rows 3–5 as preparation; a sitting-date literal for P1/P2/baseline is a required item of the window re-pin (§5 item 1) |
| F-004 | MED | cited evidence README missing; failed runs unexplained; label "rehearsal N1" | this README (runs 5, 7, 8 explained and superseded); label corrected at P′ |
| F-005 | MED | no acceptance of the first scheduled backup after P2 | RUNBOOK row N (P′): next-morning owner-path G0 whenever P2 ran |
| F-006 | LOW | deferred sitting leaves the new baseline file; packet not reusable after rollback | recorded; window re-pin item |
| F-007 | LOW | stale 17822b29 / weekday labels in pinned bytes | recorded; window re-pin item; browser output dir noted in the substitutions table |
| F-008 | LOW | rollback `verify` accepts any BUILD_ID | RUNBOOK row R (P′) names the BUILD_ID to pass; byte fix is a window re-pin item |
| F-009 | LOW | owner journal row missing from §4 | added as row 15 (P′) |
| F-010 | LOW | no proximity bound on cutoff / restart-by | recorded; window re-pin item |
| F-011 | LOW | with `SUCC4` unset a row still opens ssh | recorded; window re-pin item |
| F-012 | LOW | P1 live pins missing from PINS.md | recorded; window re-pin item |

Full return: `.phaneslight/returns/d4succ-20261201/09-reviewer-final-commands-pins.md` (local working memory, not committed).
