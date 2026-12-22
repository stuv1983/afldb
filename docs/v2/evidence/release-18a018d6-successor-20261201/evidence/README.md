# D4 successor packet: rehearsal and type-check evidence (1 December 2026; D4 amended 2 December 2026; dated 2 December 2026)

**Dated packet, 2 December 2026 (evening).** The owner supplied the sitting date 2026-12-02, window 21:00–23:00, cutoff 22:00 and restart
deadline 22:05. The six literals and the G0 verify packet were re-dated in one commit (SREV4 and REV `3ba4f3ea`, manifest `3549d933…`,
`P_VERIFY` `1064e016…`, `P_BUNDLE` `4f80528e…`); the 2 Dec sitting is **NO-GO** (no qualified off-host endpoint, among other unmet inputs;
RUNBOOK §2, [SITTING-20261202.md](../SITTING-20261202.md)). The F-005 acceptance checks and the final DEV rehearsals are recorded in
[Dated packet](#dated-packet-2-december-2026-sitting-date-2026-12-02-window-2100-to-2300) at the end. The dated bytes are NOT reviewed by Astra, NOT
approved and NOT installed, and are usable for no sitting.

**Astra r1, 2 December 2026 (later).** Astra reviewed head `afe99c12` and raised three MED findings (P2 fetch failure, row N date
binding, row 0 approval validation). They and LOW R2-008 and R2-012 are fixed in the scripts (first SREV4 `5a52f7cd`, runs 24–27; after
an independent review of that head, SREV4 `b95e0940`, manifest `88a0eace…`, runs 28–31): see
[Astra r1](#astra-r1-2-december-2026-astras-review-of-afe99c12) at the end. The one MED left after the review of `576b0ba2` (row 0's
approval check) is closed in the [row 0 parser round](#astra-r1-parser-round-2-december-2026-row-0-validates-the-whole-approval-file):
final SREV4 `1ccc333f`, manifest `834afaa9…`, tested `15d8c410`, runs 36–39. Release and R6 stay **NO-GO**.

**D4 amended, 2 December 2026.** The owner amended D4: CAND is now `a21eeb05c18f9885bb7fc7605e056a92201f23de` (PR #8, merged by
merge commit; PREP = `main` = `1175f212491f92d5bf81b080a00a683646839cbd`; `afldb-gate-reviewed` moved under a lease from object
`bab01eb0…` to `a9cbdb93ab90478ad4e919e80026863ecddbe228`, which peels to PREP). The six PR #7 review findings (a)–(f) are fixed
in the scripts and the packet was re-pinned (SREV4 `13c176a0`, manifest `076612e5…`; runs 13–19, where the full rehearsal ended
306/2). An independent review of that delivered packet found no CRIT or HIGH; its findings are answered in **re-pin r2** (SREV4
`59a39c20`, manifest `9613bd23…`; runs 20–23): see [D4 amended](#d4-amended-2-december-2026-the-six-pr-7-findings) and
[Re-pin r2](#re-pin-r2-2-december-2026-the-independent-review-of-the-delivered-packet) below. AFLDB-ISSUE-378 is resolved. Production
release and R6 remain **NO-GO**; the sitting date and window, the off-host endpoint, the verify-bundle re-dating, the owner
approval and Astra's review remain **PENDING**. Everything below this paragraph down to "D4 amended" is the 1 December record,
unchanged except where marked.

Status (1 Dec): **repository preparation and DEV rehearsal only.** Nothing was installed anywhere. Production (`afldb`, 209.38.87.252)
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
  new pin, review and owner reinstall (RUNBOOK §5). *(2 Dec, dated packet: re-dated in place to accept 2026-12-02 and 2026-12-03
  only; not reviewed, not reinstalled; RUNBOOK §5 item 2.)*
- The off-host endpoint: `review-fixes-r9-20261128/offhost/QUALIFIED-ENDPOINT` is absent (fail-closed).
- R6 (section K of the 17822b29 rehearsal): NO-GO and not amended.

## Type-check finding (AFLDB-ISSUE-378)

CAND does not pass `npm run typecheck`. The errors are type-only (JSDoc-inferred literal types of `ACCESS_PATHS` and
`parseAccessHold` in `deploy/release.mjs`, used with widened fixtures in `tests/deploy-release.test.ts`); the tests themselves
pass 64/64 at runtime. `release.mjs build --typecheck off-host` requires evidence that this revision passed `npm run typecheck`
(`deploy/release.mjs:1017-1019`), and no truthful evidence exists, so P3 carries `TC_EVIDENCE='PENDING'` and STOPs. Owner
decision: (a) a new candidate with the typings fixed, or (b) an approved, scoped evidence statement.

### Owner chose (a), 2 December 2026: proposed candidate `a21eeb05` (draft PR #8), NOT adopted (superseded the same day: adopted by D4 amended, below)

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

*(Superseded the same day by D4 amended, below; kept as written.)* This packet still pins CAND `18a018d6`, and P3 still STOPs on `TC_EVIDENCE='PENDING'`. Adopting `a21eeb05` needs an owner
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

**2 Dec status of these items:** F-001, F-003, F-006, F-007, F-008, F-010 and F-011 are now in the bytes (RUNBOOK §5 item 1);
F-012 stays open (the live values are only readable on the day, PINS.md §4).

## D4 amended (2 December 2026): the six PR #7 findings

Owner decision (2 Dec): adopt the exact commit `a21eeb05c18f9885bb7fc7605e056a92201f23de` (PR #8) as CAND, replacing `18a018d6`;
approves packet preparation and review only. PR #8 was merged by merge commit with its head pinned (PREP `1175f212`, parents
`dbbfc524` and `a21eeb05`, tree = `a21eeb05`'s tree `fe67e5d1`), and `afldb-gate-reviewed` moved with
`--force-with-lease=refs/tags/afldb-gate-reviewed:bab01eb041917bf70c43b7fb7c1726b69a251e52` to the new annotated object
`a9cbdb93ab90478ad4e919e80026863ecddbe228`; the remote peeled tag = remote `main` = PREP. Astra's review scope for `a21eeb05` is
the single commit `a21eeb05` on `dbbfc524`, changing only `tests/deploy-release.test.ts` (+4/−2), per the owner's statement.

### Roles (2 Dec)

| Role | Commit |
|---|---|
| PREP = BASE (`main`, peeled tag) | `1175f212491f92d5bf81b080a00a683646839cbd` |
| CAND | `a21eeb05c18f9885bb7fc7605e056a92201f23de` (release ids `a21eeb05c18f-…`) |
| superseded CAND (not a start state) | `18a018d6c0862f4bf4c24e3f352ece3607bfff65` |
| OLD, SERVE, TESTED | unchanged (table above) |

### Packet commits (2 Dec)

| Id | Commit | Content |
|---|---|---|
| S2 | `10c3956e710434d48f06b4ce6ad9ee34bd7d69a1` | scripts: the six findings fixed (two new members, `r1-ready.sh` and `r1-next-morning.sh`; 13 members); `evidence/typecheck/tc-d4.sh`. Superseded as SREV4 by the next commit (header lines only) |
| SREV4 | `13c176a0f10d72a01141096980d61a48ae610de6` | scripts: F-001 header run lines (comments only); `scripts/SHA256SUMS` sha256 `076612e541360009cc99e691621728d648c408eb22677351f47013f833a2cc97`; rehearsal and Phase 4 harnesses for CAND `a21eeb05` |
| R | `5643f0552f46162a44192d0b96a91915c6a23b0a` | RUNBOOK and PINS re-pinned (§0 = SREV4 and the pin above); `AMENDED.diff`; `tc-d4-run.sh`, `tc-d4-host.sh` |
| C | `25c413b45e3072a2d2cd06a46d26b8979e49aedd` | `rehearsal/printed-check.sh` |
| H3 | `2756f9b1046ff5dd844098ca583ba9a93a5c8678` | harness fixes only (after runs 15 and 16) |

The scripts and their manifest are byte-identical from SREV4 to the head of this branch (`git diff --stat 13c176a0 HEAD -- scripts`
is empty); nothing under `release-17822b29-20261124/` or `backlog-20261121/` changed since `dbbfc524`.

### Runs (2 Dec)

| # | Run (RID) | Commit | Where | Caller exit | Verdict | What it established |
|---|---|---|---|---|---|---|
| 13 | `succ4/D4S3-run.txt` (`succ4-block-test.sh R D4S3`) | R | workstation (Git Bash) | 0 | `SUCC4 HARNESS RESULT PASS (13 of 13)` | the §0 block as printed at R discovers SREV4 `13c176a0` and pin `076612e5…`; thirteen `OK` lines and fourteen entries; every textual mutation and shim refuses; d1 foreign staging survives |
| 14 | `phase4/d4p4r3-run.txt` (`d4p4-run.sh R d4p4r3`) | R | DEV docker, CAND's real `release.mjs` | 0 | `D4 PHASE4 HARNESS RESULT PASS (18 of 18 scenarios)` | the 15 earlier scenarios at CAND `a21eeb05`, plus operator-form runs of the shipped scripts as arm (`bash -s` from a bundle clone): `op-pending` (P1, P2, P3, raw-head baseline and check STOP on `SITTING_DATE='PENDING'`, exit 1, no lease, zero node calls, nothing written under /home/arm); `op-p1-gate` (P1 at 18a018d6, at PREP, detached, untracked file, and a corrupt index whose `git status` exits non-zero with empty stdout (the old test passed it) all STOP with zero node calls; a clean OLD passes the gate, then reaches its first node call); `op-rollback-drift` (the working-tree `release.mjs` replaced by a stub and HEAD moved: `links` ran only `/tmp/r1-tools.*/deploy/release.mjs`, never the stub, removed its directory, and rolled back to the retained `7d92042fd110-…`; a missing target and wrong `verify` arguments STOP) |
| 15 | `rehearsal/d4reh4-run.txt` (`rehearse-d4-run.sh R d4reh4`) | R | DEV workspace + systemd user units | 1 | `D4 REHEARSAL RESULT FAIL: 283 passed, 25 failed` | **void for its verdict (harness defect):** the first S9 refusal test did not set `S9_BASE`, so S9 ran its live path against the curl shim (the shim answered exit 7; nothing left the host) and the shim's log then failed every later "no network" check (24 failures). The 25th, "drift removed", got a diagnostic line in H3 (run 19). Every script behaviour it reached was as expected |
| 16 | `printed/pc1-run.txt` (`printed-check.sh C pc1`) | C | workstation | 1 | `PRINTED CHECK RESULT FAIL: 24 passed, 2 failed` | **void (harness defect):** the row 14 shells' PATH lacked git, so the §0 block could not stage |
| 17 | `printed/pc2-run.txt` (`printed-check.sh H3 pc2`) | H3 | workstation | 0 | `PRINTED CHECK RESULT PASS: 26 passed, 0 failed` | every §4 arm row, as printed, sends exactly its script's SREV4 bytes (CRs removed) with the row's arguments to a recording fake ssh; in a shell without `SUCC4` each row's `: "${SUCC4:?}"` prefix fails before ssh is called; row 0 STOPs with the five pending inputs; rows 13 and 14 with `--print-config` print the live origin and their new directories and create and contact nothing; an inherited `S9_BASE` or `R1_HEADLESS` is refused |
| 18 | `typecheck/tcd4r1-run.txt` (`tc-d4-run.sh R tcd4r1`) | R | DEV, fresh `mktemp` workspaces | 0 | `TC-D4 DRIVER RESULT PASS`; host 30/30 | a sentinel directory made with `tc-d4.sh`'s own template survives a usage refusal, a symlinked tar, a traversal-shaped tar path through the sentinel with the wrong expected commit, a retry, and the positive run (same inode, same bytes, nothing added); each invocation's own workspace is removed; the positive run of the CAND export (tar sha256 `e3ce879f…` = run 11's, tar commit id = CAND): `npm ci` 0, `npm run typecheck` 0 with 0 TS errors, vitest 64/64 |
| 19 | `rehearsal/d4reh5-run.txt` (`rehearse-d4-run.sh H3 d4reh5`) | H3 | DEV workspace + systemd user units | 1 | `D4 REHEARSAL RESULT FAIL: 306 passed, 2 failed`; cleanup and residue clean | every check of findings (a)–(f) passes: the `r1_service_state` units, P2 refusing the superseded CAND and a corrupt index, S9 and the browser into new directories with reuse refused, rollback and the season refresh through the bound tools on a drifted checkout, every `r1-next-morning.sh` and `r1-ready.sh` fixture. The two failures: (1) **a script finding, LOW (D4A-01):** the S9 smoke given the withdrawn two-argument form exits 1 with bash's `${3:?}` message instead of `STOP usage` (exit 2); it still refuses before creating or contacting anything; (2) **a fixture artifact:** the rehearsal links `node_modules` as a symlink, which `.gitignore`'s `node_modules/` (directories only) does not ignore, so the post-drift clean check saw `?? node_modules`; on production it is a real, ignored directory. The harness now excludes the link (after this run) |

### Disposition of the six findings

| Finding | Fix (in the SREV4 bytes) | Proof |
|---|---|---|
| (a) git status and service state | P1–P4 check `git status --porcelain` through a function that STOPs when git fails (`STOP git status failed`) and otherwise requires empty output, HEAD on `main` and in the allowed set; P1 does this before its first checkout tool; `r1_service_state` prints PASS only for `ActiveState=active` and `NRestarts=0` and STOPs otherwise; P5 check 5 is a rollback trigger | runs 14 (`op-p1-gate`, `op-pending`), 19 (function tests, corrupt-index P2, real user units: active PASS, restarted, stopped and absent units STOP) |
| (b) bound tools | P5 and rollback run `release.mjs`, `post-install-check.sh` and `revalidate-season.ts` only from `r1_bind_tools`: a `git archive` of CAND from the checkout's object database into a fresh directory, checked against seven sha256 pins (PINS.md §2a); never from the working tree | runs 14 (`op-rollback-drift`, operator form) and 19 (section H: rollback to the retained `7d92042fd110-…` and the season refresh through the bound copy with the checkout drifted; bind refusals for a missing CAND and an altered pin) |
| (c) S9 and browser origin and evidence | the origin and a new evidence directory are arguments; `S9_BASE`, `R1_BROWSER_BASE` and `R1_BROWSER_OUT` are refused if set; the live origin refuses the cookie, headless and Playwright overrides; an existing directory is refused before anything is written or a browser starts; `--print-config` prints the live configuration and contacts nothing | runs 17 (printed rows 13 and 14) and 19 (section A refusals with a curl shim and a fake Playwright; sections G and H: S9 and the browser against the loopback stub into new directories, reuse refused with the earlier files byte-identical) |
| (d) next-morning sequence | new `r1-next-morning.sh` (`preserve`, `check`, `classify`) and RUNBOOK row N in order | run 19 (section N fixtures: preserve refusals and byte-identical move; stale, byte-equal, malformed and fresh 4.4–4.6; PASS, BACKUP FAILURE (real-shaped G0 FAIL lines with the wrapper's STOP), BLOCKED, EVIDENCE and UNCLASSIFIED) |
| (e) typecheck workspace | new harness of record `tc-d4.sh`: its own `mktemp -d` workspace, read-only variable, trap removes only that | run 18 |
| (f) stop boundaries | new `r1-ready.sh` (row 0) checks every mandatory input read-only before row 1; four `SITTING_DATE` literals; P4's restart deadline at most 30 min after the cutoff; RUNBOOK §4a lists the writes that can precede a later refusal | runs 14 (`op-pending`, `p4-script-negatives`), 17 (row 0) and 19 (section R: shipped bytes STOP with five pending; a FIXTURE-NOT-APPROVED copy with every input filled PASSes; each single missing or wrong input STOPs) |

### Fresh results and byte identity

- **Fresh at the final script bytes (SREV4 `13c176a0`):** runs 13, 14, 17, 18 and 19 each exported the scripts from their own
  commit (R or H3), where the scripts are byte-identical to SREV4. Nothing in the scripts changed after these runs.
- **By byte identity:** CAND's `deploy/release.mjs` (blob `7b192a9a`) is the same at `18a018d6` and `a21eeb05`, so the 1 Dec Phase 4
  and rehearsal results about the tool carry over; they were nevertheless re-run fresh at CAND `a21eeb05` (runs 14 and 19). The
  typecheck PASS of run 18 is of the same export bytes as run 11 (tar sha256 `e3ce879f…`). Any later commit on this branch that
  touches only records keeps these results valid by byte identity of `scripts/` (checked with `git diff --stat 13c176a0 <head> --
  scripts`) and of the RUNBOOK §0 block and §4 rows (re-run `printed-check.sh` if the RUNBOOK rows change).

### Still not rehearsed (2 Dec)

Unchanged from the 1 Dec list: production state, the G0 / verify-bundle gates (24–29 Nov only; 2 Dec, dated packet: 2026-12-02 and 2026-12-03 only, not reinstalled), the off-host endpoint, R6. The
owner's G0 path in row N is not run (its classification is proved on fixtures); real production P1–P6 never ran.

## Re-pin r2 (2 December 2026): the independent review of the delivered packet

A fresh afldb-reviewer (Claude, not the author; **not Astra**) reviewed the pushed head `ce03ddd1` (SREV4 `13c176a0`): delivered
script bytes, pins, printed commands and retained outputs. Verdict: **no CRIT, no HIGH**; five MED, eight LOW, one INFO. Its
read-only settle commands (R2-014) were run before the re-pin and all matched: nothing under `release-17822b29-20261124/` or
`backlog-20261121/` changed since `dbbfc524`; `scripts/` at `ce03ddd1` = SREV4 `13c176a0`; the manifest at `ce03ddd1` hashes to
`076612e5…`; the seven `R1_TOOLS_PINS` equal the sha256 of the seven files at CAND, in order; `dbbfc524` is an ancestor of `a21eeb05`.
Full return: `.phaneslight/returns/succd4-20261202/06-reviewer-independent-ce03ddd1.md` (local working memory, not committed).

### Packet commits (re-pin r2)

| Id | Commit | Content |
|---|---|---|
| SREV4 (r2) | `59a39c200f6e2f0909dc23ac2a845af12eecf8e9` | scripts (nine members changed, 13 members); `scripts/SHA256SUMS` sha256 `9613bd23025c74ae2d9af8def21531472399c50421041c31854b717dccce725c`; rehearsal sections R, N and ordering tests |
| R2 | `56376501bab80073d0a542968037a3f4624167d4` | RUNBOOK (§0 = SREV4 r2 and the pin above; rows 0, 13, 14, N, R; §4a), PINS §5, `AMENDED.diff` regenerated, `printed-check.sh` extended |

Superseded: SREV4 `13c176a0` / `076612e5…`.

### Disposition of the review findings

| Id | Grade | Finding (short) | Disposition |
|---|---|---|---|
| R2-001 | MED | READY did not bind its SREV4 and digest arguments to the staged bytes | **Fixed.** `r1-ready.sh` input 0 `packet`: the staged scripts verify, their manifest's sha256 is the digest argument, and it equals `SHA256SUMS` at SREV4 in the clone; row 0 passes the §0 block's own `"$SREV4" "${SM4:0:64}"`. Proof: runs 20 (stale approval digest, older SREV4, absent SREV4, tampered member: each `PENDING packet`) and 23 (row 0 as printed: `READY packet PASS`) |
| R2-002 | MED | the next-morning marker was never retired | **Fixed.** `r1-next-morning.sh close <NEXT_DATE>` (row N step 6) moves the morning's directory, marker included, to `~/afldb-r9-accept-morning-<NEXT_DATE>` and leaves none; `preserve` names an unclosed earlier cycle; `r1-ready.sh` input 7 STOPs while a marker exists. Proof: run 20 (close refusals, byte-identical close, a second cycle whose check sees only its own files; READY `PENDING next-morning`) |
| R2-003 | MED | P1's service check came after its first checkout tool | **Fixed.** `r1_service_state afldb || exit 1` now directly precedes `deploy/release.mjs verify`. Proof: run 20 ordering test; run 21 `op-p1-gate` |
| R2-004 | MED | `$SIT` unset on an early rollback | **Fixed (RUNBOOK).** `$SIT` is made directly after row 0; rows 13, 14 and R's S9 start with `: "${SIT:?}" &&`. Proof: run 23 (rows 13 and 14 refused in a shell without `SIT`; row R guarded) |
| R2-005 | MED | no full rehearsal PASS at the final bytes | **Fixed.** Run 20 is the full rehearsal at SREV4 r2: `D4 REHEARSAL DRIVER RESULT PASS (323 passed, 0 skipped; residue none; ssh exit 0)` |
| R2-006 | LOW | P3b and P6 ran the working-tree tool without a prior checkout check | **P3b fixed** (`r1_at_cand` before its first `verify`, kept at the end; run 20 ordering test). **P6 not changed** (LOW: `status` is read-only; recorded in PINS.md) |
| R2-007 | LOW | residual errexit patterns in P2, P3, P1 | **Not changed** (LOW; each is fail-closed or covered by a pin, as the review says) |
| R2-008 | LOW | P4 has no sitting-date check | **Not changed** (LOW; P4 also needs the owner's G0 GO and access hold); listed for the owner |
| R2-009 | LOW | `classify` wording and remedies | **Not changed** (LOW; the PASS path is sound, as the review says) |
| R2-010 | LOW | §4a incomplete; three commands without the SUCC4 prefix | **Fixed (RUNBOOK)**; run 23 checks the prefixes |
| R2-011 | LOW | stale BASE/Wednesday wording; two README statements | **Fixed** (script comments and one raw-head output line; README marked superseded, "and rollback" removed) |
| R2-012 | LOW | QUALIFIED-ENDPOINT accepted on existence; raw-head baseline written on a FAIL | **Not changed** (LOW; the wrapper refuses a malformed endpoint at row 1); listed for the owner |
| R2-013 | LOW | no rollback fallback when tools cannot be bound | **Fixed (RUNBOOK row R)** |
| R2-014 | INFO | settle commands | **Run; all matched** (above) |
| D4A-01 | LOW | S9 two-argument form exited 1 with a bash message | **Fixed.** The argument count is checked first: `STOP usage`, exit 2. Proof: run 20 |

### Runs (re-pin r2)

| # | Run (RID) | Commit | Where | Caller exit | Verdict | What it established |
|---|---|---|---|---|---|---|
| 20 | `rehearsal/d4reh6-run.txt` (`rehearse-d4-run.sh SREV4r2 d4reh6`) | SREV4 r2 | DEV workspace + systemd user units | 0 | `D4 REHEARSAL DRIVER RESULT PASS (323 passed, 0 skipped; residue none; ssh exit 0)` | every check of run 19, now with no failure (D4A-01 fixed; the fixture node_modules link excluded), plus re-pin r2: P1 service check and P3b `r1_at_cand` precede their first checkout tool; `r1-ready.sh` on fixture clones holding the staged bytes PASSes `packet` and STOPs `PENDING packet` for a stale approval digest, an older SREV4, an absent SREV4 and a tampered member, and `PENDING next-morning` for an unclosed marker; a filled FIXTURE-NOT-APPROVED copy with its own manifest and SREV4 gives `READY RESULT PASS` with eight PASS lines; `close` refusals (bad date, not after the sitting, existing destination), a byte-identical close leaving no directory, and a second cycle whose `check` sees only its own files |
| 21 | `phase4/d4p4r4-run.txt` (`d4p4-run.sh SREV4r2 d4p4r4`) | SREV4 r2 | DEV docker, CAND's real `release.mjs` | 0 | `D4 PHASE4 HARNESS RESULT PASS (18 of 18 scenarios; residue 0 containers, 0 images, 0 workspaces)` | the 18 scenarios of run 14 against the r2 bytes, including `op-pending`, `op-p1-gate` (P1 with the moved service check) and `op-rollback-drift` |
| 22 | `succ4/D4S4-run.txt` (`succ4-block-test.sh R2 D4S4`) | R2 | workstation | 0 | `SUCC4 HARNESS RESULT PASS (13 of 13)` | the §0 block as printed at R2 discovers SREV4 `59a39c20` and pin `9613bd23…` |
| 23 | `printed/pc3-run.txt` (`printed-check.sh R2 pc3`) | R2 | workstation | 0 | `PRINTED CHECK RESULT PASS: 30 passed, 0 failed` | run 17's checks against the r2 RUNBOOK, plus: row 0 prints `READY packet PASS` for the §0 block's own SREV4 and manifest and `READY next-morning PASS`; rows 13 and 14 are refused in a shell without `SIT`; row N's four commands and row R's S9 carry their prefixes |

### Fresh results and byte identity (re-pin r2)

- **Fresh at SREV4 r2:** runs 20 and 21 (scripts exported from `59a39c20`), 22 and 23 (RUNBOOK at R2, whose §0 block stages
  `59a39c20`). The scripts are byte-identical from `59a39c20` to the head of this branch.
- **By byte identity:** the type-check result (runs 11 and 18) is about CAND's export (tar sha256 `e3ce879f…`), which the re-pin does
  not touch, and `tc-d4.sh` is unchanged; it was not re-run. Runs 13–19 are superseded by runs 20–23 for the script bytes.

## Astra r1 (2 December 2026): Astra's review of `afe99c12`

Astra reviewed the pushed head `afe99c12` (SREV4 `59a39c20`, manifest `9613bd23…`) and raised three MED findings. The owner asked
for these and the related LOW items R2-008 and R2-012 to be fixed together; re-pin r2 above had recorded the LOWs but not changed them.
Nothing was installed, production was not contacted and the tag was not moved. Release and R6 stay **NO-GO**. The following stay
**PENDING**: the sitting date and window, the off-host endpoint, the verify-bundle re-dating, the owner approval and Astra's re-review.
The run records are in `.phaneslight/returns/succd4-astra1-20261202/` (local working memory, not committed).

### Packet commits (Astra r1)

| Name | Commit | Contents |
|---|---|---|
| SREV4 (Astra r1) | `5a52f7cdd0d8b18311db84c683b59199fdf25a27` | Scripts: five members changed (`r1-p2-ff.sh`, `r1-next-morning.sh`, `r1-ready.sh`, `r1-p4-gate-promote.sh`, `r1-rawhead.sh`), 13 members in all. `scripts/SHA256SUMS` sha256 `02654dfd2130616bdc696c6068a5759be5e1c0947f83b23183e2fa7162b5e8cc`. Rehearsal sections N, R and RH and the P4 ordering tests. Phase 4 scenarios `op-p2-fetch` and `p4-sitting-date`. `printed-check.sh` section N-ws |
| R3 (tested) | `695835867f68058b6349527ecba737d6abe0d453` | RUNBOOK: §0 is SREV4 Astra r1 with the pin above; rows 0, 4, 5, 8 and N; §4a rows 4 and 5; §6 reading rules. PINS §5. `AMENDED.diff` regenerated against the 1 Dec SREV4 `f83c19cc` |

Superseded: SREV4 `59a39c20` / `9613bd23…` (re-pin r2) and `13c176a0` / `076612e5…`.

### Disposition (Astra r1)

| Id | Grade | Finding (short) | Disposition |
|---|---|---|---|
| Astra MED 1 | MED | P2 ignored a failed `git fetch origin` inside `p2_checks` (called as `p2_checks \|\| exit 1`, so errexit is off), so a cached `origin/main` = PREP could pass | **Fixed.** `git fetch origin \|\| { local rc=$?; echo "STOP git fetch origin failed (exit $rc): …"; return 1; }`.<br>**Proof, run 25 `op-p2-fetch`:** the real caller runs with a cached `origin/main` = PREP and an unavailable remote. Result: exit 1 and `STOP git fetch origin failed`. There is no `origin/main = ` line and no `P2 RESULT PASS`. HEAD, `origin/main` and status are unchanged, and node is never called.<br>**Teeth:** the previous bytes print `origin/main = PREP` and move HEAD.<br>**Successful-fetch control:** with a reachable remote, the same caller reaches `origin/main = PREP`, `PASS CAND is an ancestor` and `PASS checkout HEAD = CAND`. The container has no systemd, so `release.mjs status` cannot run there and `P2 RESULT PASS` is never printed. Run 24's `P2 checks, every pin and --ff-only from OLD` is the `p2_checks` success path at library level; the caller's tail (`release.mjs status`, `P2 RESULT PASS`) is not exercised anywhere (review A1-004) |
| Astra MED 2 | MED | Row N: `classify` and `close` took any date after the sitting, so a GO for a different morning could PASS | **Fixed.**<br>- The next date is derived from the marker's sitting date (`date -u -d "<sitting> + 1 day"`).<br>- `classify` and `close` STOP unless the requested date equals the derived date. They exit 2 and nothing is classified or moved.<br>- `classify` PASS requires the checker's GO line and exit 0, plus all of the following in `g0.txt`: exactly one `OWNER VERDICT ` line; that line is a `G0 PASS transport=production` verdict with exactly one `date=`; its `g0a-at=` equals the GO's `verdict-at=`; its `date=` equals the derived date. Otherwise the result is `RESULT EVIDENCE` or `RESULT WRONG-DATE`.<br>- `close` archives only to `~/afldb-r9-accept-morning-<derived date>`.<br>- `preserve` accepts only the staged P2's `SITTING_DATE` literal.<br>**Proof, run 24 section N:** a GO for the wrong day; a missing date and two dates; two verdicts; a `g0a-at` mismatch; wrong close dates, with the evidence checksum unchanged; the 2026-12-31 → 2027-01-01 rollover, with the exact archive path.<br>**Proof, run 27 N-ws:** the staged bytes in Git Bash, the same rollover, and three more literal next-day checks |
| Astra MED 3 | MED | Row 0: six independent substring checks accepted a partially filled or scattered approval | **Fixed.** Row 0 input 4 accepts only one complete §6 statement, after normalising whitespace and backticks. Its fields must equal their packet inputs:<br>- date = the staged `SITTING_DATE`;<br>- cutoff and restart = P4's literals;<br>- start < cutoff, and restart ≤ end;<br>- CAND as pinned;<br>- SREV4 and manifest = the §0 values;<br>- verify pin = sha256 of `review-fixes-r7-20261128/verify/SHA256SUMS` at the clone's HEAD.<br>The statement must also include "Production release only" and the reboot exclusion. The file may contain no placeholder or `PENDING`, and no second statement or stray field anywhere else.<br>**Proof, run 24 section R:**<br>- Positive control: a fixture labelled `FIXTURE-NOT-APPROVED`.<br>- Negative control: the inline OLD six-substring test passes a partially filled template, and `r1-ready.sh` STOPs on the same template before row 1 (`READY RESULT STOP: 1 input(s) pending (approval)`).<br>- Further negatives: one per field; two statements; scattered fields; conflicting text before and after; a reworded sentence; no verify packet; no APPROVAL.<br>The shipped packet still STOPs with five pending inputs (runs 24 and 27) |
| R2-008 | LOW | P4 had no sitting-date check | **Fixed.** `r1_sitting_date "${CUTOFF_LOCAL%% *}"` runs after the 30-minute check and before the checkout check and the lease.<br>**Proof:** run 24 ordering tests. Run 25 `p4-sitting-date`: with the cutoff tomorrow or yesterday, P4 exits 1 before the checkout check, the lease, the links or node; with the cutoff today, it passes the date check |
| R2-012a | LOW | Row 0's endpoint input read as a qualification | **Fixed (wording).** Input 5 reports `pin present: … (whether it is qualified is judged by G0 at row 1, not here)`, and RUNBOOK row 0 says so |
| R2-012b | LOW | Raw-head wrote its baseline even on a FAIL | **Fixed.**<br>- Only a passing sample is written to the baseline path. The write is create-exclusive, so an existing file is never replaced.<br>- A failing sample goes to `<baseline>.FAILED-<UTC>.json`, and the existing baseline is reported unchanged.<br>- `check` refuses a baseline whose `pass` is not true.<br>**Proof:** run 24 section RH (a)–(e), against a stub serving a wrong title; the existing baseline's sha256 is unchanged |

### Runs (Astra r1)

| # | Run (RID) | Commit | Where | Caller exit | Verdict | What it established |
|---|---|---|---|---|---|---|
| 24 | `rehearsal/d4reh7-run.txt` (`rehearse-d4-run.sh R3 d4reh7`) | R3 | DEV workspace + systemd user units | 0 | `D4 REHEARSAL DRIVER RESULT PASS (405 passed, 0 skipped; residue none; ssh exit 0)` | Every check of run 20, plus: section N (rewritten); section R (statement form, negative control and battery); section RH (raw-head baseline and diagnostic); the P4 sitting-date ordering tests |
| 25 | `phase4/d4p4r5-run.txt` (`d4p4-run.sh R3 d4p4r5`) | R3 | DEV docker, CAND's real `release.mjs` | 0 | `D4 PHASE4 HARNESS RESULT PASS (20 of 20 scenarios; residue 0 containers, 0 images, 0 workspaces)` | Run 21's 18 scenarios, plus `p4-sitting-date` and `op-p2-fetch`. `op-p2-fetch` covers an unavailable remote, teeth from the previous bytes (the SREV4 r2 blob) and a successful-fetch control |
| 26 | `succ4/D4S5-run.txt` (`succ4-block-test.sh R3 D4S5`) | R3 | workstation | 0 | `SUCC4 HARNESS RESULT PASS (13 of 13)` | The §0 block as printed at R3 discovers SREV4 `5a52f7cd` and pin `02654dfd…` |
| 27 | `printed/pc4-run.txt` (`printed-check.sh R3 pc4`) | R3 | workstation | 0 | `PRINTED CHECK RESULT PASS: 50 passed, 0 failed` | Run 23's checks against the R3 RUNBOOK, plus section N-ws: the staged `r1-next-morning.sh` beside the staged P2 in Git Bash. N-ws covers the shipped `PENDING` refusal, a wrong literal, and month-end and leap-year next days with exact archive paths. Row 0 as printed still STOPs with five pending inputs |

### Fresh results and byte identity (Astra r1)

- **Fresh at SREV4 Astra r1:**
  - runs 24 and 25: scripts exported from R3, whose `scripts/` equals `5a52f7cd`'s;
  - runs 26 and 27: the RUNBOOK at R3, whose §0 block stages `5a52f7cd`.

  Runs 20–23 are superseded for the script bytes.
- **By byte identity:** the type-check result (runs 11 and 18) was not re-run. It is about the export of CAND `a21eeb05` (tar sha256
  `e3ce879f…`), which this round does not touch, and `tc-d4.sh` is unchanged since run 18.

### Independent review of `ad281598` and the final pin (Astra r1)

A fresh afldb-reviewer (Claude, not the author; **not Astra**) reviewed head `ad281598`: the five changed scripts, the printed commands,
the harnesses and the retained runs 24–27, against the owner's requirements rather than the author's account. Verdict: **no CRIT, no HIGH**.
Requirements 1, 2, 4, 5 and 6 were MET, 3 was PARTLY MET (two MED), and 7 was MET. Its read-only settle commands were run and all matched:
- `scripts/` is unchanged from `5a52f7cd` to `ad281598`;
- the manifest hashes to `02654dfd…`;
- the evidence changes since `afe99c12` are one modified file (this README, nothing removed) plus new run files;
- `AMENDED.diff` equals the `git diff` it names.

Full return: `.phaneslight/returns/succd4-astra1-20261202/05-reviewer-independent-ad281598.md` (local working memory).

| Id | Grade | Finding (short) | Disposition |
|---|---|---|---|
| A1-001 | MED | Row 0 passed an approval file whose own text said it was not an approval (the run-24 positive control's `FIXTURE-NOT-APPROVED` banner) | **Fixed.** Text outside the one sentence may not negate, qualify or widen it. Refused words: not, no, never, n't, draft, fixture, template, example, sample, unsigned, unapproved, withheld, proposed, superseded, withdrawn, revoked, cancelled, if, unless, subject, conditional, provided, r6, reboot. The fixture label moved out of the file body into the fixture commit messages, the clone path and the fixture scripts' literals.<br>**Proof:** run 28. The `DRAFT - NOT APPROVED` banner, the run-24 banner, `R6 and the reboot may follow.`, `Only if Astra passes the packet.` and a `don't` heading are each refused, and the positive control under `# Owner statement` passes |
| A1-002 | MED | The approval's verify packet was compared with whatever was at HEAD, not with a reviewed pin | **Fixed.** The verify packet must also be the one `P_VERIFY=` value in `review-fixes-r8-20261128/OWNER-PROCEDURE.md` at the clone's HEAD, which is what `ws-gate-g0` and `ws-accept` pass.<br>**Proof:** run 28. Two different values, a value not equal to the packet's sha256, and a missing file each give `PENDING approval`. The real clone holds `60650b37…` twice, equal to the sha256 of `verify/SHA256SUMS` |
| A1-003 | LOW | Rehearsal section E ran `p2_checks` under errexit, unlike the real caller | **Fixed (harness).** `p2_checks … \|\| exit 1`. Proof: run 28 section E passes unchanged |
| A1-004 | LOW | The README overstated run 24 as P2's full successful path | **Fixed (wording, MED 1 row above).** No retained run shows the real P2 caller printing `P2 RESULT PASS`. That tail needs systemd in Phase 4 and is not exercised |
| A1-005 | LOW | §4a row 8 omitted the sitting-date and checkout refusals | **Fixed (RUNBOOK)** |
| A1-006 | LOW | Raw-head check mode with no baseline file died on a stack trace | **Fixed.** It prints one `STOP baseline file … cannot be read as JSON (ENOENT)` line and exits 1.<br>**Proof:** run 28 RH (c4) |
| A1-007 | LOW | A scope-widening sentence after the statement was not refused | **Fixed** with A1-001 |
| A1-008 | INFO | A successful fetch does not prove `origin/main` was refreshed | **Not changed.** P2 then requires `origin/main` = PREP, and HEAD = CAND after `--ff-only` |
| A1-009 | INFO | The create-exclusive baseline write is not atomic | **Not changed.** A truncated file is refused by both modes; the owner removes it |
| A1-010 | INFO | `classify` relies on the checker for "verdict line last" | **Not changed.** The checker's GO and the `g0a-at`/`verdict-at` binding cover it |

Packet commits (final):
- SREV4 `b95e09405675816e1e3699cb0b92d88ebd08307e`. It changes `r1-ready.sh` and `r1-rawhead.sh` and adds rehearsal sections R, RH and E. `scripts/SHA256SUMS` sha256 is `88a0eace19af216baa031ca887913c8633b9fa7fe5471f856c2c49b9a4382f9b` (13 members).
- R5 (tested) `0d845a5b544e3b1ca724063b17e9f39a59656b44`. It holds the RUNBOOK (§0 at this SREV4 and pin; row 0; §4a; §6), PINS §5 and `AMENDED.diff`.

Superseded: `5a52f7cd` / `02654dfd…` (runs 24–27 are superseded for the script bytes).

| # | Run (RID) | Commit | Where | Caller exit | Verdict | What it established |
|---|---|---|---|---|---|---|
| 28 | `rehearsal/d4reh8-run.txt` (`rehearse-d4-run.sh R5 d4reh8`) | R5 | DEV workspace + systemd user units | 0 | `D4 REHEARSAL DRIVER RESULT PASS (415 passed, 0 skipped; residue none; ssh exit 0)` | Every check of run 24, plus the A1-001/A1-002/A1-006 tests above, with section E under the caller's errexit regime |
| 29 | `phase4/d4p4r6-run.txt` (`d4p4-run.sh R5 d4p4r6`) | R5 | DEV docker, CAND's real `release.mjs` | 0 | `D4 PHASE4 HARNESS RESULT PASS (20 of 20 scenarios; residue 0 containers, 0 images, 0 workspaces)` | Run 25's 20 scenarios against the final bytes, including `op-p2-fetch` and `p4-sitting-date` |
| 30 | `succ4/D4S6-run.txt` (`succ4-block-test.sh R5 D4S6`) | R5 | workstation | 0 | `SUCC4 HARNESS RESULT PASS (13 of 13)` | The §0 block as printed at R5 discovers SREV4 `b95e0940` and pin `88a0eace…` |
| 31 | `printed/pc5-run.txt` (`printed-check.sh R5 pc5`) | R5 | workstation | 0 | `PRINTED CHECK RESULT PASS: 50 passed, 0 failed` | Run 27's checks against the R5 RUNBOOK. Row 0 as printed still STOPs with five pending inputs |

**Fresh results and byte identity (final):**
- Fresh at SREV4 `b95e0940`:
  - runs 28 and 29: scripts exported from R5, whose `scripts/` equals `b95e0940`'s;
  - runs 30 and 31: the RUNBOOK at R5.
- By byte identity: the type-check result (runs 11 and 18, CAND export tar sha256 `e3ce879f…`, `tc-d4.sh` unchanged) was not re-run.

## Astra r1 parser round, 2 December 2026: row 0 validates the whole approval file

After the review of head `576b0ba2`, one MED remained: row 0's approval check (input 4 of `r1-ready.sh`) matched one sentence
inside the file and then screened the surrounding prose against a word list. Text the list did not name passed. Previous bytes
(`b95e0940`), statement followed by `Decision: declined.`: `READY RESULT PASS` (run W, below). The P2 fetch and the row N date
binding were already closed, and D4 is settled. Only `r1-ready.sh` changed in the scripts.

**The fix (SREV4 `1ccc333fb156f4081b0a24d5129a9bde5a96ec9e`, manifest `834afaa91eb6c0fb2f85326065a09d73433fb3347537f80d75f8b54c3e859644`, 13 members):**
- The approval must be a regular file (mode `100644`; not a symlink, submodule or directory), read with `git cat-file`, in plain
  ASCII: printable characters, tab, CR and LF only. A byte-order mark, UTF-16, NUL or a non-breaking space gets its own message.
- The **whole** file is normalised for whitespace only: CR removed, tabs and line breaks made spaces, runs collapsed, the ends
  trimmed. Nothing else is removed (backticks no longer are).
- The result must match the existing complete §6 statement, anchored at both ends and case-sensitive (`shopt -u nocasematch`,
  whatever `BASHOPTS` says).
- The surrounding-prose word list is removed: any heading, note, decision or other text before, after or inside the statement STOPs.
- RUNBOOK §6 prints no heading, so none is permitted. Every field is still bound to its packet input, as before.
- **RUNBOOK §6** now prints the statement as an exact four-line `text` block (the wording is unchanged; the backticks and quotation
  marks are gone). The file is that block, filled, and nothing else; only wrapping and surrounding whitespace may differ.
  Explanatory notes, context, conditions and instructions go in the sitting record `SITTING-<YYYYMMDD>.md`, never in the approval.
  Row 0 and the history line are aligned.

**Tests through the real row 0 caller** (`bash r1-ready.sh <CK> <SREV4> <manifest>`, as RUNBOOK row 0 runs it, on the
`FIXTURE-NOT-APPROVED` fixture clone with every other input passing; rehearsal section R):
- **The canonical completed DEV statement passes.** The approval file is the staged RUNBOOK's own §6 block with its eight
  placeholders filled and nothing else; this is asserted byte for byte. Result: `READY RESULT PASS`, exit 0.
- **The same statement followed by `Decision: declined.` STOPs**: `PENDING approval … is not exactly one RUNBOOK section 6 statement
  and nothing else`, `READY RESULT STOP: 1 input(s) pending (approval)`.
- **Unrelated prose before it** (`Prepared at home after reading the packet.`) **STOPs** the same way. Neither text holds a word of
  the old list.
- **Kept:**
  - the partial-template NEGATIVE CONTROL: the old six-substring specimen passes it, and `r1-ready.sh` STOPs;
  - the wrong-pin controls: verify packet ≠ the clone's; two `P_VERIFY` values; `P_VERIFY` ≠ the packet's sha256; no
    `OWNER-PROCEDURE.md`; plus the SREV4, manifest and every field negative.
- **The shipped undated packet still STOPs before row 1:** `READY RESULT STOP: 5 input(s) pending (sitting-date window approval
  endpoint g0-date)`. This holds in the rehearsal and as printed (pc7).
- **Also:**
  - the surrounding-whitespace, one-line and CRLF forms pass;
  - a heading, quotation marks, a missing last line, two statements, scattered or reworded text, and the old banners STOP;
  - so do a backtick fence, backticks round a field, NUL, a UTF-8 byte-order mark, a non-breaking space, a symlink blob and an
    inherited `BASHOPTS=nocasematch`. Each has a self-check that the fixture really holds those bytes or that mode.

**Independent review** (a fresh Claude reviewer agent, not the author; **not Astra**), given the code and the owner's requirements,
not the author's conclusions:
- **First pass, on `e284bb78`** (the first form, SREV4 `52ebcced`):
  - No CRIT, HIGH or MED.
  - **LOW-1:** backticks anywhere were deleted.
  - **LOW-2:** NUL bytes were dropped by command substitution, and UTF-16LE without a byte-order mark passed.
  - **LOW-3:** a byte-order-mark file was refused with an unhelpful message.
  - **LOW-4:** `nocasematch` could be inherited from `BASHOPTS`.
  - **INFO-5:** a symlink blob passed.
  - **INFO-6, INFO-8:** test gaps and wording.
  - All were fixed in `1ccc333f`.
- **Re-review of the final parser at `15d8c410`:**
  - No CRIT, HIGH, MED or LOW; requirements 1–4 met.
  - 26 probes, all as expected. Among them: a canonical PASS; CRLF and tabs PASS; decline, prose, a fence, NUL, a byte-order mark,
    `\f`, `\v`, NBSP, UTF-16, case changes, a textconv driver, a symlink, `100755`, a directory and a gitlink each STOP.
  - **INFO-A (not changed):** a CR inside a word is deleted rather than spaced. Every other byte must still be the statement, so the
    meaning cannot change.
  - **INFO-B (not changed):** the byte check relies on the next step to refuse an unreadable blob, and it does.
- Returns: `.phaneslight/returns/succd4-parser-20261202/01-reviewer-e284bb78.md`, `02-reviewer-15d8c410.md` (local working memory).

Packet commits:
- `52ebcced` (first form) and `e284bb78` (its tested RUNBOOK/PINS) are superseded by:
- SREV4 `1ccc333fb156f4081b0a24d5129a9bde5a96ec9e` (scripts and rehearsal), and
- tested `15d8c41043d7530e1f73b8cf1f235630f0bb49e5` (RUNBOOK §0/§6/row 0/history, PINS §5, `AMENDED.diff` against `f83c19cc`).

| # | Run (RID) | Commit | Where | Caller exit | Verdict | What it established |
|---|---|---|---|---|---|---|
| 32 | `rehearsal/d4reh9-run.txt` (`rehearse-d4-run.sh e284bb78 d4reh9`) | `e284bb78` | DEV workspace + systemd user units | 0 | `D4 REHEARSAL DRIVER RESULT PASS (424 passed, 0 skipped; residue none; ssh exit 0)` | First form: canonical PASS, decline and prose STOP. **Superseded** for the script bytes |
| 33 | `phase4/d4p4r7-run.txt` (`d4p4-run.sh e284bb78 d4p4r7`) | `e284bb78` | DEV docker, CAND's real `release.mjs` | 0 | `D4 PHASE4 HARNESS RESULT PASS (20 of 20 scenarios; …)` | **Superseded** |
| 34 | `succ4/D4S7-run.txt` (`succ4-block-test.sh e284bb78 D4S7`) | `e284bb78` | workstation | 0 | `SUCC4 HARNESS RESULT PASS (13 of 13)` | **Superseded** |
| 35 | `printed/pc6-run.txt` (`printed-check.sh e284bb78 pc6`) | `e284bb78` | workstation | 0 | `PRINTED CHECK RESULT PASS: 50 passed, 0 failed` | **Superseded** |
| 36 | `rehearsal/d4reh10-run.txt` (`rehearse-d4-run.sh 15d8c410 d4reh10`) | `15d8c410` | DEV workspace + systemd user units | 0 | `D4 REHEARSAL DRIVER RESULT PASS (437 passed, 0 skipped; residue none; ssh exit 0)` | Every check of run 28, with section R rewritten for the whole-file form and the review's cases |
| 37 | `phase4/d4p4r8-run.txt` (`d4p4-run.sh 15d8c410 d4p4r8`) | `15d8c410` | DEV docker, CAND's real `release.mjs` | 0 | `D4 PHASE4 HARNESS RESULT PASS (20 of 20 scenarios; residue 0 containers, 0 images, 0 workspaces)` | Run 29's 20 scenarios against the final bytes |
| 38 | `succ4/D4S8-run.txt` (`succ4-block-test.sh 15d8c410 D4S8`) | `15d8c410` | workstation | 0 | `SUCC4 HARNESS RESULT PASS (13 of 13)` | The §0 block as printed discovers SREV4 `1ccc333f` and pin `834afaa9…` |
| 39 | `printed/pc7-run.txt` (`printed-check.sh 15d8c410 pc7`) | `15d8c410` | workstation | 0 | `PRINTED CHECK RESULT PASS: 50 passed, 0 failed` | Row 0 as printed STOPs with the five pending inputs (the shipped undated packet, before row 1) |
| W | `ready/ws-teeth-run.txt` (`ready/ws-teeth-smoke.sh`) | `15d8c410` | workstation smoke (not a DEV run) | 0 | the table in the file | The same cases through the real caller for the **new** parser and the **previous** one (`b95e0940`). The previous one PASSes the decline, prose-before, heading, backtick-fence, NUL and byte-order-mark files, so the new STOPs have teeth; the canonical, whitespace, one-line and CRLF forms pass on both; the partial-template and wrong-pin controls STOP on both |

**Fresh results and byte identity (final):**
- Fresh at SREV4 `1ccc333f`: runs 36–39 and W.
- By byte identity: the type-check result (runs 11 and 18) was not re-run. CAND's export and `tc-d4.sh` are unchanged.
- Release and R6 stay **NO-GO**. Nothing was installed and production was not contacted.

## Dated packet (2 December 2026): sitting date 2026-12-02, window 21:00 to 23:00

The owner supplied a sitting date of 2026-12-02, a window of 21:00–23:00 Australia/Melbourne, a cutoff of 22:00 and a restart deadline of 22:05. **The 2 Dec sitting is NO-GO** (RUNBOOK §2, [SITTING-20261202.md](../SITTING-20261202.md)). The bytes below are committed and rehearsed on DEV. They are **NOT reviewed by Astra, NOT approved and NOT installed, and are usable for no sitting.**

### Commits (branch `claude/successor-packet-dated-20261202`, from `main` `d28d7160`)

| Commit | Content |
|---|---|
| `945e9fbf`, `fb3250f7`, `c02d3181` | RUNBOOK §0a (PREP is read and verified on the day), the printed-check fixture fix, the literal-agnostic harnesses and the `rehearsal/g0date/` driver. No script byte changed (SREV4 stayed `1ccc333f`). |
| **B** `3ba4f3eac1373cfbc518ba3af644bb8da317d19f` | Every script byte edit, in one commit (F-007). It holds the six literals, the role comments, the dated header lines and the in-place re-dated G0 verify packet. **SREV4 = REV = B.** |
| **C** `f9a386c9aa7129331a0d92cb68ed760ecd729f8f` | RUNBOOK, PINS, OWNER-PROCEDURE, DATED.diff, SITTING-20261202.md, the trackers and the two harness fixes (D-001). **The tested revision of every run below.** |
| `c82739162af8500f42a5cafe93a14d62dba59d62` | Closure's two LOW record fixes: the IssuesIndex 351 row and the PINS roles. Records only. |
| D (this evidence commit) | This section and the run files. Records only. |

**Pins at B:**
- scripts manifest `3549d9331ee3b88c3e51cc3d7acbff0af0bbc8f8bada455c89f1f564cad43b6c` (13 members, 14 entries);
- `P_VERIFY` `1064e0166e3abc38f952ee37449b8ba04c47665984d789a93f0b68fa3b0d5be7`;
- `P_BUNDLE` `4f80528ebd6087b18ab4f29f47a40b8d8c6776a4b27f82015ea09f35b9b5c820` (equal to the wrapper's `BUNDLE_SHA`).

`P_BACKUP`, `P_OWNERCHECKS`, `P_PHASE4` and `P_ACCEPT` are unchanged.

**Byte relation.** From C to the pushed head, nothing changes under `scripts/` or `review-fixes-r7-20261128/verify/`, and nothing changes in the rehearsal harnesses. Only records and evidence files differ. What the runs tested at C are therefore the bytes under review.

**How the bytes were made.**
- The recipe `dated/redate-evening.js` made exact-count replacements and checked the budget shape before writing.
- `verify/build-sums.sh` was run, then `--check`.
- The scripts manifest was regenerated.
- The log is `dated/redate-apply.txt`. Its first manifest attempt listed a temporary `SHA256SUMS.new` and was redone before commit B. Check (e) below verifies the committed manifest.
- The DEV zone check (`dated/zone-check-dev.txt`) ran before the bytes were written (D-008): +11:00 AEDT on 2026-12-02 and 2026-12-03.

### F-005 acceptance checks (reviewer MED F-005: CLOSED)

`dated/f005-check.sh <worktree> <rev> <B|C>` reads only git objects. It checks:
- (a) the verify diff against `b83a7130` is exactly `g0-core.sh`:18, the wrapper's :84/:91/:378 and the two `SHA256SUMS`;
- (b) the `a2-core.sh` blob is unchanged (`97fcef5d`);
- (c) every `ws-stage` and `ws-v7` pin at `REV`, with `backup.sh` hashing to `df609046…`; at C, also the single distinct `P_VERIFY=` value and no superseded value in an `=` form;
- (d) row 0's two seds (`r1-ready.sh`:128-129) read `^(2026-12-02|2026-12-03)$`, the rule accepts D and N and refuses D−1, N+1 and 2026-11-25, and the core usage text keeps the classifier prefix (`r1-next-morning.sh`:114);
- (e) the script non-comment diff against `1ccc333f` is exactly the six literals, `scripts/SHA256SUMS` verifies, and `build-sums.sh --check` passes on an export.

Results:

| Run | Revision | Result | Exit |
|---|---|---|---|
| `dated/f005-negative-control-c02d3181.txt` | `c02d3181` (undated) | `F005 RESULT FAIL (9)`, as expected: the checks have teeth | 1 |
| `dated/f005-at-B-3ba4f3ea.txt` | B | `F005 RESULT PASS mode=B` | 0 |
| `dated/f005-at-C-f9a386c9.txt` | C | `F005 RESULT PASS mode=C` | 0 |

Closure independently re-derived the same facts from git objects at B and C. All seven checks PASS, with two LOW record items, both fixed in `c8273916`.

### Runs at C (final; every byte from git objects of C)

| # | Run (file) | Real time (Melbourne) | Where | Result | Caller exit |
|---|---|---|---|---|---|
| 40 | `printed/pc8-run.txt` (`printed-check.sh C pc8`) | 2 Dec 21:06 | workstation | `PRINTED CHECK RESULT PASS: 68 passed, 0 failed` | 0 |
| 41 | `succ4/D4S9-run.txt` (`succ4-block-test.sh C D4S9`) | 2 Dec 21:06 | workstation | `SUCC4 HARNESS RESULT PASS (13 of 13)` | 0 |
| 42 | `dated/g0d4-console.txt`, `g0d4-run.log` (`g0date-run.sh C g0d4`) | 2 Dec 21:07 | workstation, DEV containers, fake ssh | `G0DATE RESULT PASS … D=2026-12-02 N=2026-12-03 checks-pass=70 checks-fail=0` | 0 |
| 43 | `dated/g0d5-console.txt`, `g0d5-logs/` (`r7v-run-g0date.sh C g0d5`, `R7V_IMAGE=r7v-sysd-t67c80882:1`) | 2 Dec 21:07 | DEV containers | `R7V G0DATE RESULT PASS`: scenario a PASS, `G0 PROD RESULT PASS`, `OWNER VERDICT G0 PASS transport=rehearsal … date=2026-12-02` | 0 |
| 44 | `rehearsal/d4reh11-run.txt` (`rehearse-d4-run.sh C d4reh11`) | 3 Dec 00:05 | DEV workspace and systemd user units | `D4 REHEARSAL DRIVER RESULT PASS (472 passed, 0 skipped; residue none; ssh exit 0)` | 0 |
| 45 | `phase4/d4p4r9-run.txt`, `-summary.txt` (`d4p4-run.sh C d4p4r9`; lowercase RID) | 3 Dec 00:08 | DEV docker, CAND's real `release.mjs` | `D4 PHASE4 HARNESS RESULT PASS (22 of 22 scenarios; residue 0 containers, 0 images, 0 workspaces)` | 0 |

**What the runs cover:**
- **Sitting and next-morning dates.**
  - Runs 42 and 43 cover the G0 core and wrapper accepting 2026-12-02 and 2026-12-03 and refusing D−1, N+1, 2026-11-24, 2026-11-29 and an empty argument.
  - Runs 44 and 45 (`op-clock`, `op-date-gate`) cover the shipped P1, P2, P3, raw-head baseline and P4 date gates. Under the fake clock they pass at 2026-12-02 00:00:00.000, 10:45 and 23:59:59.999 and STOP at D−1 and D+1, including both midnight edges. On the real clock (3 Dec) they STOP with `STOP today is 2026-12-03 (Australia/Melbourne), not the approved sitting date 2026-12-02`.
  - In run 44, the shipped `r1-next-morning.sh` beside the shipped dated P2 refuses `preserve` of any other date.
- **The 22:00 cutoff boundary** (runs 44 and 45 `op-p4-clock`, at library level and on the whole P4 script).
  - Permitted: 21:59:59.999 and 22:00:00.000. These reach `== R1 P4 host-gate` with the links unchanged.
  - Refused: 22:00:00.001 and 22:01:00.000, with `STOP past the promotion cutoff (2026-12-02 22:00 Australia/Melbourne)` before the host gate.
- **The 22:05 restart deadline.** It is printed, not clock-enforced, so no boundary pass is claimed (D-002, D-005). What is tested:
  - restart − cutoff = 300 s (runs 44 and 45);
  - row 0's window check (runs 40 and 44);
  - P4's printed result line naming `RESTART_BY_LOCAL` (run 45).
- **Stale PREP.** Run 44's P2 with the previous `main` `1175f212` against `origin/main` `d28d7160` gives `STOP unexpected remote drift`. Run 45 (`op-clock`) gives a stale PREP STOP and a matching-PREP fast-forward to exactly CAND. Run 40 covers the §0a refusals (stale tag, unfetched clone, HEAD off main, lightweight tag and others).
- **Missing endpoint and missing approval.** Run 40 shows row 0 as printed, at C, against a fixture clone of C: `READY RESULT STOP: 2 input(s) pending (approval endpoint)`, exit 1, no curl call. Run 44's next-morning classifier gives `RESULT BLOCKED` with no qualified endpoint.
- **Mismatched approval.** In run 44, section R covers wrong date, start, end, cutoff and restart; a placeholder; a second statement; non-ASCII; and others.
- **A valid fixture path.**
  - Run 44, section R: a FIXTURE-NOT-APPROVED copy with every input filled gives `READY RESULT PASS`.
  - Run 43: the full G0 PASS path on the shipped dated bytes in DEV containers with **FIXTURE** qualification. This is a rehearsal transport, not a production verdict.

**Run caveats:**
- **Run 42, `p-D`.** This case was SKIPPED and is **not** claimed as covered: `CASE p-D SKIPPED today (2026-12-02) equals the argument`. Past line 21 the core would read production state. Its `p-N` case did run: `STOP today (Melbourne) is 2026-12-02, not 2026-12-03`.
- **Run 44, row 0 on the shipped bytes.** The fixture clone holds the scripts but not the verify packet, so that one case expects three pending inputs (`approval endpoint g0-date`). Row 0 against the real tree at C (run 40) gives the two expected inputs.
- **D-002 sitting-day guards.** The guards in runs 44 and 45 were kept: both started after 00:05 AEDT on 3 Dec, so today was not the sitting date. Run 44's fixture-dated sections used their own fixture dates (`2026-12-09`/`-10`, `2026-12-03` in section R), each labelled FIXTURE.

**Reuse.** No earlier result is reused as final evidence. The interim and fixture shakeouts (pcA2, dA1, dpa2, w1p1/w1q1, w1p2/w1q2, g0d2, g0d3) ran on other bytes: no dated literals, a fixture date of 2026-12-16, or the morning times in the harness. They remain run-folder records only.

### Findings (this round)

| ID | Grade | State |
|---|---|---|
| F-004 | MED | **CLOSED.** OWNER-PROCEDURE carries `REV`, `P_VERIFY` and `P_BUNDLE` at every pin site (`ws-vars`, `adm-vars`, the §0 table) and has a dated history note. It has one distinct `P_VERIFY=` value, and no superseded value in an `=` form (F-005 (c) at C; closure check 3). |
| F-005 | MED | **CLOSED** (above) |
| F-008 | LOW | **CLOSED.** DATED.diff, this section, the CHANGELOG entry and the IssuesIndex row. |
| F-009 | LOW | **CLOSED** by RUNBOOK §2, which prints the :16–:18 exclusions (21:16–21:18, 22:16–22:18, and 23:16–23:18 past the window) and the rollback wait. |
| W2-002 | LOW | **CLOSED.** The "24–29 Nov" prose is updated or annotated in RUNBOOK §5 item 2, PINS and this README. |
| D-001 | MED | **CLOSED.** The harness DATED branches read the times from the literals; runs 44 and 45 show the 22:00 boundary. |
| D-002 | MED | **CLOSED.** The guards were kept and runs 44 and 45 started after midnight. The run 42 SKIP is recorded. |
| D-003 | MED | **CLOSED.** The stale PENDING statements in RUNBOOK and PINS are updated. |
| D-004 | MED | **CLOSED.** The NO-GO wording says "NOT reviewed, NOT approved, NOT installed; usable for no sitting". |
| D-005, D-006, D-008 | LOW | **CLOSED** (RUNBOOK §2; SITTING-20261202.md; the zone check before B) |
| D-007, D-009 | INFO | noted |
| closure F-001, F-002 | LOW | **CLOSED** in `c8273916` |
| W1-001 | LOW | open, no work: raw-head check mode has no real-date gate (stated in RUNBOOK §2) |
| F-012 (1 Dec review) | — | open: the P1 live pins can be read only on the day |

### Still not rehearsed

- Production state.
- The owner's G0 against a real qualified endpoint: none exists.
- The owner's reinstall of the re-dated bundle.
- A real scheduled 03:10 transfer.
- The real production P1–P6.
- R6.

Release and R6 stay **NO-GO**. Nothing was installed, and neither production nor any off-host machine was contacted.

## CAND5 re-pin (8 December 2026): CAND 24a21815, UNDATED

Owner decision D-R1. `SREV4` `95cb6bb4980220eac8acb96ddd3c1df6d6e04a6e`, manifest `71bac8c48c6d13ae8cef99ac7f67800e01e1f35cac3644d057f5b5ccb6d74392`
(14 members). Design decisions, the plan review, the m119 real-database rehearsal and the harness runs at the re-pinned revision:
[repin-cand5-20261208/README.md](repin-cand5-20261208/README.md). The dated revision above is superseded for every future use.

## CAND-M re-pin (22 December 2026): CAND 3439bb3f, UNDATED

Owner decision D-R1b. `SREV4` `bb6bcb24807651aef1110429f5283f6c87b593a4`, manifest `f8a32c8b741904637df9d97d6716adeecc571c3ab0ccbc4b6709360f87bd2f36`
(14 members). Runs: `rehearsal/candm-d4-1-run.txt` (536/0), `printed/candm-pc-1-run.txt` and `candm-pc-2-run.txt`, `succ4/candm-s4-1-run.txt`
(13/13), `m119/candm-m119-1-run.txt` (stopped at the bundle check, harness fixed) and `candm-m119-2-run.txt` (57/0),
`phase4/candm-p4-1-run.txt` and `-summary.txt` (22/22). Design decisions and the run table:
[repin-candm-20261222/README.md](repin-candm-20261222/README.md). The CAND5 re-pin above is superseded for every future use.
