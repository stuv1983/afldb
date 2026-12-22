<!-- DOC | Independent review of the executed CAND-M re-pin for ISSUE-351 (run 2) -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# REVIEW 2: the executed CAND-M re-pin (stream 351 run 2, 22 Dec 2026)

**Verdict: PASS-WITH-MED.** No CRIT, no HIGH. Eleven MED, four LOW. No finding requires a change to the candidate tree.
No finding requires new script bytes now (`SREV4` `bb6bcb24…` can stand); G-002's optional printed line and G-012 can be
folded into the dated revision, which changes `SREV4` anyway. Every other fix is RUNBOOK, record or ledger text, so T moves
and `printed-check.sh` must be rerun at the new T.

Method: read-only (Read/Grep/Glob), no command run. Paths are relative to `D:\dev\afldb-issue-351r`.
`PKT` = `docs/v2/evidence/release-18a018d6-successor-20261201`; `REC` = `docs/v2/evidence/issue351-candm-repin-20261222`.

## 1. What was checked and holds

- **Pins agree across three places.** `REC/S1-identity.txt`, `PKT/PINS.md` §2c and the script bytes in `REPIN.diff` carry
  the same values for `DELTA`, `DELTA_EXEC`, `NEW_DELTA`, `TREE_APP_CAND`, the five class blobs, `SUP_NEW`, the two changed
  bound-tool pins and both names digests.
- **P2 class rule.** The expected five lines are in Git's byte order (`package-lock.json` before `package.json`), the pin
  loop splits hash and path correctly, and the drop-in comparison refuses an empty result. The whole rule is a second belt:
  `DELTA` already pins every blob.
- **P3b `release_contract`.** Every field it asserts exists with that name and value in the lifecycle's real `release.json`
  (`REC/lifecycle/logs/release-n.json:8-25`), including `problems: []` and `baseLast`.
- **Rollback `links`.** The expected ledger line is byte-equal to what the real `release.mjs` printed in the lifecycle
  (`REC/lifecycle/logs/results.tsv:54`). The restart instruction is printed before the verdict; exit 3 and the D-R5 line
  follow on both paths.
- **m119 names digest.** The SQL expression is the wrapper's (`tools/v2/gap029-ops/prod-stage.sh:133`), trailing newline
  included (launch F-009).
- **Harness negatives are not vacuous.**
  - E2 runs the shipped `p2_checks` through a copy whose diff is asserted to be confined to the pin literals, with a
    positive control (`PKT/rehearsal/rehearse-d4.sh:714-754`).
  - E3 asserts each extracted line was found exactly once (`:763-764`).
  - E4 sources the shipped function.
  - H2 runs the shipped block against the real `release.mjs` of CAND (`:934-995`).
  - Limits: E3's P3 case uses a PATH stub (G-004). The phase4 `rb_check` only records the new rollback lines, because the
    container's host gate refuses first; the harness header says so.
- **Stream README §3–§4 counts** match the logs: 49 rows with 48 as wanted, ledger suites 223/0, unit 14,464/119/24, rerun
  919/20/1.
- **Harness totals** match their run files: d4 536/0 at T `5ed511ae`, printed 74/0, succ4 13/13, m119 57/0 at T `1f0d044f`,
  phase4 22 of 22.
- **§7 and §8 source facts spot-checked:** the five timer lines, `KEEP=30`, the 14/30 retention defaults, `DENY_RE` at
  `afldb-verify-call.sh:94`, and the rollover arithmetic (2027-01-01T00:00Z = 11:00 AEDT Fri 1 Jan; 22 Dec is a Tuesday).

Not verifiable without a shell: any sha256 (the manifest `f8a32c8b…` included), that `scripts/` is unchanged since
`bb6bcb24`, and the Git-derived values in S1.

## 2. Findings

### G-001 MED: row 5w stops a re-sit that the packet otherwise supports
- `PKT/RUNBOOK.md:263` requires `ledger … base` and says "Anything else: STOP, the release does not continue to 5a".
- The packet supports a re-sit after an earlier sitting applied 119: P1 accepts ledger 119 (`:260`), and row 5a prints
  `ALREADY APPLIED … go to row 6` (`:264`).
- At 119, `ledger … base` exits 5 (`REC/lifecycle/logs/results.tsv:35`).
- Failure: sitting 1 applies 119 and is refused at rows 6–8. In sitting 2, P1 and P2 pass, row 5w prints
  `STOP: the live migration ledger is not the profile's base ledger`, and the RUNBOOK says the release does not continue.
- Row 5b is also skipped on that path, because row 5a sends the operator to row 6.
- Fix (RUNBOOK only): row 5w branches on P1's ledger line. At 118 it runs `prep` then `ledger … base`. At 119 (re-sit) it
  runs `prep` then `ledger … candidate`, and row 5a's `ALREADY APPLIED` follows. Row 5a's "go to row 6" becomes "go to row
  5b (already satisfied on a re-sit by 5w), then row 6".
- Acceptance: `printed-check.sh` asserts both branches are printed; lifecycle rows `s2-ledger-n-base-at-118` and
  `s4-ledger-n-candidate-at-119` are the evidence.

### G-002 MED: D-R5 is stated only for the rollback, but the same state exists after 5a without a promotion
- `PKT/RUNBOOK.md:295` (§4a, "5a apply"): a refusal of rows 6–8 "leaves the database at 119 serving 7d92042f".
- That is the D-R5 state: serving head 118, live head 119. Nothing prints or records the rule there. The D-R5 line exists
  only in `r1-rollback.sh links`, and `REC/README.md:106-111` names only "after an application rollback" as procedural.
- Row 5b's PASS text (`RUNBOOK.md:265`) states the exposure: "every later GAP-029 preflight from CAND passes its ledger
  check", and at that point the production checkout is CAND-M, so `prep` passes too.
- Failure: a sitting is refused after 5a; days later a GAP-029 stage is prepped from `main` (which contains CAND-M),
  `preflight` prints `PREFLIGHT_OK`, and the stage runs while `7d92042f` serves. D-R5 is breached with no line anywhere
  saying so.
- Fix (text):
  - §4a "5a apply" row and §5 item 11 state the rule for this state, lasting until the promotion and restart are accepted,
    or the owner records a decision.
  - `REC/README.md` §6 "Procedural only" names both states.
  - `issues.md:55215` is aligned.
  - Optional, at the dated revision (new `SREV4`): `r1-m119-migrate.sh` prints the D-R5 line after `M119 RESULT PASS` and
    after `ALREADY APPLIED`.
- Risk of the fix: none to behaviour. It widens what the owner sees as procedural, which is the point.

### G-003 MED: row 6 names a PASS line that P3 never prints
- `PKT/RUNBOOK.md:266` lists `PASS site design input … {"design":"classic","source":"db"}`.
- The script prints `PASS the build's site design resolves to classic (source db): the Classic bundle will be baked`
  (`REPIN.diff:417`). No script contains "site design input".
- `printed-check.sh` passed 74/0, so it does not compare PASS-line text with script bytes.
- Failure: an operator matching the PASS column finds no such line, mid-sitting, after 119 is applied.
- Fix: correct the row's PASS line to the script's text. Acceptance: one printed-check assertion that the row 6 PASS text
  occurs in the staged `r1-p3-build.sh`.

### G-004 MED: P3's design-input check has never run in its shipped form
- P3 runs the resolver bare in the checkout, so `DATABASE_URL` comes from `.env` through `@next/env`
  `loadEnvConfig(cwd, false)` (`tools/build/resolve-site-design.ts:233-243`), and P3 compares stdout exactly.
- The lifecycle exported the variables from `app.env` instead (`REC/scripts/candm-life.sh:181-182`), and its comment
  "exactly as P3 will check it" overstates that. E3 uses a PATH stub. The build's own resolution was exercised, but with a
  different caller and environment.
- Failure if the `.env` load path writes anything to stdout, or reads another env file: P3 STOPs after row 5a has applied
  119, and the sitting is lost.
- **External-library question for the orchestrator (not guessed):** does `@next/env` at CAND-M's lock print to stdout when
  it loads `.env`? The copy under `D:\dev\afldb\node_modules` shows no such message, but that is not CAND-M's install.
- Fix: one added lifecycle or m119 case. In a clone of CAND-M with a mode-600 `.env` holding only `DATABASE_URL` (the
  isolated `afldb_app`) and no exported DSN, run the exact P3 line and require stdout to be byte-equal to
  `{"design":"classic","source":"db"}`. Correct the driver comment.

### G-005 MED: rows 5w and 5b are not runnable as printed
- `PKT/RUNBOOK.md:263,265` print a bare `prod-stage.sh …` with no path or revision for the wrapper, a placeholder
  `<cand.tar.gz sha256>` with no derivation, and nothing about the upload.
- `prep` requires `$OPS/in/cand.tar.gz` to be on the host already and relies on the runner's "three inline commands"
  (`tools/v2/gap029-ops/prod-stage.sh:163-167`).
- Every other row forbids a bare filename (`RUNBOOK.md:104-106`). `printed-check.sh:116-118` only checks that the strings
  are present.
- Failure: on the night, between P2 and 5a inside the hold, the operator has to reconstruct the tarball build, upload and
  hash from the ISSUE-350 record.
- Fix:
  - Either print the exact runner commands (tarball from `git` at CAND-M, sha256 computed and echoed, upload path
    `OPS_ROOT/3439bb3f/in/`, the three inline commands, the invocation from the pinned checkout);
  - or cite the ISSUE-350 runner procedure by file and line, with its revision pin.
  - Either way, state the expected `prep` lines and add the minutes to §2's budget.
- Acceptance: the lifecycle's `s2-prep-n` command line (`commands.log`) is the model; printed-check asserts the row carries
  no bare `prod-stage.sh`.

### G-006 MED: the records claim runs they do not record
- `PKT/evidence/repin-candm-20261222/README.md:3` says "PREPARED AND REHEARSED", and `:39-41` promises a "Runs at T" table
  that is not there. `RUNBOOK.md:58-59` points to it for "T and the runs".
- T is not one commit: d4 ran at `5ed511ae` (`evidence/rehearsal/candm-d4-1-run.txt:8`), m119 run 2 at `1f0d044f`
  (`evidence/m119/candm-m119-2-run.txt:3`). The record does not state phase4's, printed's or succ4's T.
- `PKT/evidence/README.md` has no CAND-M run row.
- `REC/README.md:10` lists a `SHA256SUMS` that is not in the folder; `:158` cites "§9", which does not exist; `:91` cites
  `lifecycle/results.tsv` (the file is `lifecycle/logs/results.tsv`).
- `RUNBOOK.md:253` still gives the CAND5 README as the rehearsal evidence.
- Fix: fill the table (run file, T, result line, what changed between `5ed511ae` and `1f0d044f` and why the earlier runs
  still stand); add the packet evidence README rows; create or remove the `SHA256SUMS` claim; fix the three references.
  After the RUNBOOK edits from this review, rerun printed-check at the final T and record it.

### G-007 MED: production-dump copies left on streamanator, and one disposal claim without a log
- `evidence/m119/candm-m119-2-run.txt:508`: workspace left in place, `/mnt/ssd/afldb/workspaces/repin-candm-m119-20261222T070250Z`
  (it holds the dump copy and a restored cluster). Run 1 created `…T070120Z` (`candm-m119-1-run.txt:5`). Neither is recorded
  as deleted. Launch amendment 7 required deletion at close.
- `REC/README.md:54-55` says the lifecycle workspace was deleted at 17:46 AEDT with three checks; no file under
  `lifecycle/logs/` shows it.
- Fix: the orchestrator deletes both m119 workspaces under its existing streamanator authority and records the transcript.
  It adds the lifecycle deletion transcript, or rewords the sentence as an unlogged session record. The return to the owner
  names the docker and systemd user-unit use (launch F-007).

### G-008 MED: the §6 gate text is stale and omits the DEV-evidence precondition
- `PKT/RUNBOOK.md:378` names the review of `a21eeb05..24a21815` (CAND5), and lists "§5 items 1–5, 8 and 9" as the NO-GO
  set.
- Item 10 is called "an open owner precondition" at `:162` and in P2's PASS line (`REPIN.diff:344`), and "no row checks
  it" (`:357`). As written, nothing makes its absence a NO-GO.
- Fix: `a21eeb05..3439bb3f`; add item 10 to the list, satisfied by the owner's recorded decision either way.

### G-009 MED: §7 advances an endpoint while saying none is nominated, and its labels collide with §8
- `REC/README.md:113` is headed "a recommendation". `:128-135` says "nothing is nominated" and then singles out A as "the
  only candidate". §8's whole schedule is "option A".
- The ledger "Next" cells repeat it: `issues.md:113` "D-R2 (streamanator pull store with written risk acceptance, or …)"
  and "D-R3 (earliest Tue 29 / Wed 30 Dec …)".
- Label collision: in §7 item **B** is the USB drive (`:123`); in §8 "Option **B**" is a new independent host (`:160`,
  `:174`). An owner reply "B" is ambiguous.
- Two facts the owner needs are missing:
  - Accepting streamanator reverses Astra's r9 merge blocker 1 (the wrapper enforces an owner-qualified endpoint and refuses
    streamanator; `issues.md:113`, r9 text), so it needs Astra's review of that change.
  - The release operator's own sessions hold `arm` on streamanator, so the receipt G0 trusts would not be independent of
    the party running the release.
- Fix: retitle §7 "options and assessment" and drop "Recommendation". Give the choices distinct names used in both
  sections, for example E-existing (streamanator store, criteria waived in writing) and E-new (a Q1–Q5 host). Add the two
  facts. Rewrite the ledger "Next" cells as "owner D-R2 (record §7)" and "owner D-R3 (record §8)".

### G-010 MED: §8's blocker list is incomplete and one step is ordered twice
- Missing from the table (`REC/README.md:156-165`) and the blockers paragraph (`:177-181`):
  - Astra's review of the `DENY_RE` / `QUALIFIED-ENDPOINT` change. Row 3 says "reviewed" without naming a reviewer, and the
    paragraph lists only the re-pin and dated-revision reviews.
  - G-011's read of production.
  - §5 item 10: it is in the paragraph but not in the ordered table.
  - Committing the stream record: P3's `TC_EVIDENCE` names `REC/lifecycle/`, which is uncommitted today. Also merging this
    branch and moving the tag before row 5's "pin commit, merge".
- Ordering: the workstation wrapper is changed at row 3 (`DENY_RE`) and again at row 7 (the release rule). That is two
  `P_VERIFY` values and two reviews. If the owner gives the date with D-R2, it is one change and one review.
- "Realistic: Tue 29 or Wed 30 Dec" (`:170`, repeated at `issues.md:55219` and `:113`) is not supported. It needs all of
  the following between 23 and 28 Dec, which includes Christmas Day, the weekend and the Mon 28 Dec public holiday, with
  third parties whose availability no record states:
  - an independent release review of 692 paths;
  - two or three Astra reviews;
  - an attended production root session;
  - a counted 03:10 receipt.
- The arithmetic is right; the adjective is not. Thu 31 Dec as last day and the Sun 27 Dec caveat are fairly stated.
- Fix: add the rows; merge rows 3 and 7's wrapper change when the date is known; replace "realistic" with "earliest
  possible if every external step lands on its first day" in the README and both ledger places.

### G-011 MED: P1's new `migrationHead` STOP rests on a production fact nobody has read
- `r1-p1-precheck.sh` (`REPIN.diff:178-180`) STOPs unless the serving `release.json` has `migrationHead` = 118. The launch
  review (F-004) could not confirm the field exists on production's `7d92042f` release.
- If it is absent, the sitting ends at row 3, after G0 and the hold, with no change. The rollback design (`target-unknown`)
  then needs an owner decision that should not be made on the night.
- Fix: a new RUNBOOK §5 item and §8 row, namely an owner-authorised read-only check before dating, and the decision path if
  the field is absent. Proposed command for the owner to run or authorise:
  `ssh afldb 'node -e "const j=require(\"/home/arm/afldb-releases/releases/7d92042fd110-XWruOm_9nLCSMY8nGPqYU/release.json\");console.log(typeof j.migrationHead===\"string\"?j.migrationHead:\"absent\")"'`.
  Expected output: `118_fixtures_unconfirmed_participants.sql`.

### LOW (no work required; fold in where convenient)
- **G-012 LOW.** `PKT/scripts/r1-m119-migrate.sh:6-7` still says P2 checks that 119 "is the only migration, dependency,
  Next config, unit or drop-in change" (`REPIN.diff:59-60`, unchanged context). False at CAND-M; the last F-003 residue.
  Comment only; correct at the dated revision.
- **G-013 LOW.** Launch amendment 6, second half: no harness shows `release.mjs check-node-modules` on the `984b4422` tree
  against the `b00efd0c` lock. From `deploy/release.mjs:2423-2427` it compares npm's hidden lockfile, which has no root
  entry, so `ok` is expected. Record a run or this reasoning.
- **G-014 LOW.** P2's ancestry chain dropped DEV5 `0fed73d1`; amendment 5 said keep it. The fact is immutable and the d4
  run shows it (`candm-d4-1-run.txt:112`).
- **G-015 LOW.** "CAND-M qualified" (`issues.md:113`, `:55214`; CHANGELOG bullet) stands beside 20 unit tests whose
  assertions did not run (snapshots absent), ten of them DraftGuru. This is disclosed, not waived. A green run of those
  suites on tree `2a75e8b5` (`f270a540`, the same tree as CAND-M) would close it by citation, if the 22 Dec cycle
  validation has one.

### INFO
- The CHANGELOG bullet is accurate and does not overstate.
- A Tuesday sitting is followed within hours by the Wednesday 03:30 weekly restore verification, the first under CAND-M's
  backup scripts. Worth naming in §8 as early evidence, and as a possible alarm.
- A stored non-Classic design would be found at P3, after P2 and 5a. At SERVE no admin UI can set it, so this is accepted;
  a read of `site_settings` in P1's existing read-only transaction would move it earlier at the dated revision.
- `documentation/plans/_index.md` needs `doc-index` after this file (never by hand).

## 3. Launch review closure (F-001 … F-007)

| Launch MED | Closed by the bytes? |
|---|---|
| F-001 wrapper rows | Yes for placement (5w after P2, 5b after 5a, writes table, lifecycle `s2x`). Open: G-001, G-005 |
| F-002 site design | Yes (P1, P3, P3b; E3/E4). Open: G-003, G-004 |
| F-003 class rule | Yes (five lines, blob pins, drop-in equality, E2 negatives, statements corrected). Residue: G-012 |
| F-004 rollback | Yes (P1 `migrationHead`, restart instruction first, exit 3, H2). Open: G-011 |
| F-005 DEV identity | Yes (`TREE_APP_CAND`, honest PASS text, §5 item 10). Open: G-008 |
| F-006 harness literals | Yes (T as BASE, bundle, 22 Dec dump, old dependency tree kept in m119). Residue: G-013 |
| F-007 isolation | Bundle replaces the DEV-checkout read: yes. Workspace deletion and disclosure: G-007 |

## 4. Commands proposed (user-executed, CLAUDE.md §9)

- After the text fixes: `bash PKT/rehearsal/printed-check.sh` in the form the re-pin used, at the new T.
- `node .phaneslight/scripts/cli.js doc-index`.
- G-011's read-only production check: the owner only.
