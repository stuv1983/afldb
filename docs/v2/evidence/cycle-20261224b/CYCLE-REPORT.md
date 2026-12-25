# AFLDB development cycle, 24 December 2026 (b) (c24b): report

Cycle under the owner's two instructions of 24 December 2026. **Production was not contacted.** CAND-M `3439bb3f` (the ISSUE-351 release
candidate) is unchanged, and nothing merged in this cycle is in it. Sources: the stream returns and reviews, checked against the merged repository.

**Status: final,** 25 December 2026. The records PR that carries this report is the last of the cycle.

## 1. Summary

- **Sixteen PRs** (#137 to #152), each independently reviewed and merged as a merge commit. Thirteen were merged at the reviewed head. #151 and #152 gained commits after the
  review that change no behaviour (tests, comments, documents and, for #151, a merge of `main`). #146 was reviewed at
  `111841e4`; its two wording-only fixes, in `d68c38a3`, were checked by the coordinator and merged there. No migration merged; `main` ends at 120.
- **ISSUE-351 is still NOT READY.** The reboot pre-check (B22) and the branch clean-up (B21) are done in preparation. The endpoint purchase, OD-12 and
  Astra's review are outstanding, so no sitting date exists.
- **ISSUE-362:** the approved evidence is redacted forward: 148 files, 477 lines. Published history is unchanged.
- **DEV runs `a654b383`** since 25 December 10:56Z, after two deployments (`0658beff` on 24 December). Every after-check that could run passed, and the keyboard walk found no covered focus in either deployment. **On DEV is not verified on DEV:**
  section 7 lists what was not checked there. **The check after the automatic reboot passed.** Nothing of this cycle is on production.
- **ISSUE-429 and ISSUE-430** are fixed, merged and on DEV. They stay open for what DEV could not show without a sign-in, a real beta code or suitable fixtures. ISSUE-429 has limits the owner should know, one of which touches the
  owner's "must not be hidden" rule (section 6).
- **ISSUE-406:** every reproduced defect is fixed. The Safari and NVDA checks are **not done**, so it stays open.
- **ISSUE-409, 419, 426, 428** are prepared and rehearsed. Each now waits for an owner decision or an attended owner run.
- **New:** 430, 431, 432, 436 (open); 433, 434, 435, 437, 438 (resolved). Open issues: 19 to 23.
- **ISSUE-433, 435, 437 and 438** were merged (#149 to #152) after the first deployment and reached DEV with the second.
- **Primary repository consolidation:** planned and rehearsed, **not performed** (section 12).
- **Consolidated validation: PASS for `0658beff` and for `a654b383`,** each before its deployment. No defect introduced by either release was found (section 4).

## 2. Revisions

| | Start | End |
|---|---|---|
| `origin/main` | `5ef8bff7` (PR #136) | `a654b383` (PR #152), before the records PR; validated and on DEV |
| DEV release | `035bc2ad104a-HgCxvmhDU-a2rWn8Ut3EA` (rollback `1dd263245056-vjr5_HaCN44E-TEZNYNLH`) | `a654b3836a3d-mDnU2GK8vzyCLKgdwG1p2` (rollback `0658beff91a1-Uqttz6oSkEoUN4z-w4g8-`); in between, `0658beff91a1-Uqttz6oSkEoUN4z-w4g8-` |
| DEV migration ledger | 120 | 120 (no migration merged) |
| CAND-M | `3439bb3f` | `3439bb3f` |

## 3. Pull requests

The merged head is the merge's second parent; it is the reviewed head except for #146, #151 and #152, which were merged with commits added after their review. "MWF" is MERGE-WITH-FIXES. Reviews are internal; none is Astra's.

| PR | Issue and scope | Merged head | Merge | Review |
|---|---|---|---|---|
| #137 | 428, DEV host maintenance policy (not installed) | `521ec86e` | `18ecc91b` | round 1 MWF (3 MED, 5 LOW); round 2 MERGE |
| #138 | 351 C8 r4, reboot pre-check, Astra packet part 1; 352 checklist, K-1 | `62aef6df` | `66efb1f6` | rounds 1 and 2 MWF (2 MED, 7 LOW; 1 MED, 4 LOW); round 3 MERGE |
| #139 | Worktree bootstrap for the cycle layout | `399bae75` | `20564bd0` | round 1 MWF (1 MED, 6 LOW); round 2 MERGE |
| #140 | 351, OD-16 option A in the RUNBOOK | `fee8ce11` | `6bd4f474` | round 4 MWF (1 MED, 4 LOW); round 5 MERGE (3 LOW owed before any sitting) |
| #141 | 430, beta return path | `e2045708` | `0c57b9b1` | round 1 MERGE (2 LOW, fixed); round 2 MERGE |
| #142 | 429, binding by provider match id | `91b14160` | `8724467f` | MERGE (4 LOW, addressed in #145) |
| #143 | 362, redaction of tiers B1 to B3; 408 verify packet r2 | `22c807d8` | `3a40d882` | round 1 MWF (1 HIGH, 1 MED, 5 LOW); round 2 MERGE (1 LOW, fixed in #146) |
| #144 | 409, 419, 426 | `5ade9046` | `89dc1ca0` | rounds 1 and 2 MWF; round 3 MERGE (3 LOW, record text, fixed in the records PR) |
| #145 | 429, data-integrity rule | `fb8a44e0` | `8f786b06` | round 2 MERGE as classification (1 MED, fixed); round 3 MERGE (4 LOW, recorded) |
| #146 | 362, two checksum reports and three DEV digest lines | `d68c38a3` (reviewed: `111841e4`) | `514c301d` | MWF at `111841e4`; the two wording-only fixes were checked by the coordinator, not re-reviewed |
| #147 | 434, test placeholder | `06646b62` | `75b49c0b` | MERGE |
| #148 | 406, accessibility; register updates 332, 357, 384 | `179045b9` | `0658beff` | round 1 MWF (2 MED, 5 LOW); round 2 MERGE |
| #149 | 433, one faulty fixture no longer stops the settle; merged after the first DEV deployment | `ae0692f7` | `e79a660d` | round 1 DO NOT MERGE (3 MED, fixed); round 2 MERGE (5 LOW: L-16 to L-19 recorded, L-20 fixed in the records PR) |
| #150 | 438, past-dated games stay in the club panel | `4e462a16` | `c2b07b70` | APPROVE (1 LOW, records wording) |
| #151 | 437, accept a home and away swap | `1f50e43e` (reviewed: `fd37d93e`) | `2b943150` | APPROVE (2 LOW, closed by a test and wording) |
| #152 | 435, Firefox freeze in the designs that are not live | `11d4459e` (reviewed: `7fff79be`) | `a654b383` | APPROVE (3 LOW, closed with tests, comments and documents) |

## 4. Validation totals and exit codes

Totals are passed / failed / skipped, from each suite's own log. DB-free means the full `npm run test:unit` on streamanator, Node 22.23.2.
Failed runs are included; smaller failed attempts during development are listed after the table.

| PR | Check | Revision | Result | Exit |
|---|---|---|---|---|
| #137 | DB-free | `51eec882` | 14,995 / 0 / 24 | 0 |
| | `deploy-release`; `qualify.sh` | `521ec86e` | 133 / 0 / 0; 51 / 0 | 0 |
| #138 | reboot-check simulation; printed-check; succ4 | `70bd202c` | 156 / 0; 82 / 0; 13 / 0 | 0 |
| | m119 | `8a70d8b2` | 180 / 0 | 0 |
| #139 | DB-free | `d83b9e5f` | 15,005 / **1** / 24: 30 s timeout in `db-test-rebuild` (host load likely, not proven) | **1** |
| | that file alone | `d83b9e5f` | 1,221 / 0 / 1 | 0 |
| #140 | reboot-check simulation; printed-check; succ4 | `cd297d1e` | 192 / 0; 82 / 0; 13 / 0 | 0 |
| #141 | DB-free | `fb6a4d68` | 15,038 / 0 / 24 | 0 |
| | gate-on build with browser and HTTP run | `fb6a4d68` | 60 / 0 | 0 |
| | DB-free | `932a95c7` | 15,067 / **1** / 24: 30 s timeout in `db-test-rebuild` (host load likely, not proven) | **1** |
| | that file alone, twice | `932a95c7` | 1,218 / **3** / 1 each time (timeouts) | **1** |
| | that file alone, again; and the reviewer's run on the merged tree | `932a95c7` | 1,221 / 0 / 1; 1,221 / 0 / 1 | 0 |
| #142 | DB-free; fixture integration | `aafbbe1a` | 14,981 / 0 / 24; 111 / 0 / 0 | 0 |
| #143 | DB-free | `f77fd2dd` | 14,806 / **120** / 25: no `psycopg` in the workspace, source snapshots not staged | **1** |
| | DB-free | `22c807d8` | 14,966 / 0 / 24 | 0 |
| | verify packet r2, synthetic rehearsal | `22c807d8` | 110 / 0 | 0 |
| #144 | DB-free, run 1 (void: workspace not prepared) | `61967f42` ([CHECKS.md](data/common/CHECKS.md)) | 20 failed tests, 106 failed files | **1** |
| | DB-free, run 2 | `af75c348` | 14,966 / **1** / 25: 30 s timeout (host load likely, not proven) | **1** |
| | DB-free, run 3 | `8af6c6c8` | 15,038 / 0 / 23 | 0 |
| #145 | DB-free; fixture integration | `fb8a44e0` | 15,137 / 0 / 25; 111 / 0 / 0 | 0 |
| #146 | redaction verify, residue, evidence check | `d68c38a3` | PASS. Full suite not run (documents and baseline only) | 0 |
| #147 | the eight OpenSSL-engine cases with "RC" forced into the path: old code; new code | `06646b62` | 2 / **6**; 8 / 0 | n/a; 0 |
| | whole file | `06646b62` | 1,221 / 0 / 1 | 0 |
| #148 | DB-free | `969175ea` | 14,965 / **2** / 24: a 30 s and a 60 s timeout (host load likely, not proven); the two files alone 1,275 / 0 / 1 | **1** |
| | DB-free | `80236b1c` | 15,111 / **15** / 25: `deploy-release` port already in use; that file alone 133 / 0 / 0 | **1** |
| | DB-free, first run | `3061f292` | 15,121 / **6** / 25: the ISSUE-434 fault | **1** |
| | DB-free, second run | `3061f292` | 15,127 / 0 / 25 | 0 |
| | axe, four designs | see [record](406/README.md) | 40 / 0 each; 0 WCAG A/AA violations | 0 |
| #149 | DB-free, first run | `57687410` | 15,143 / **1** / 25: 30 s timeout in `db-test-rebuild` (host load likely, not proven) | **1** |
| | DB-free, second run | `57687410` | 15,144 / 0 / 25 | 0 |
| | DB-free | `d86fd65b` | 15,152 / 0 / 25 | 0 |
| | four fixture integration files; repeated by the reviewer | `ae0692f7` | 154 / 0 / 0 | 0 |
| #150 | DB-free; two integration files | `4e462a16` | 15,164 / 0 / 25; 61 / 0 / 0 | 0 |
| | browser, four designs, 1440, 390 and 320 px | `4e462a16` | pass, after three failed runs on Footy Record's phone layout, then fixed | 0 |
| #151 | DB-free; four fixture integration files | `1f50e43e` | 15,166 / 0 / 25; 175 / 0 / 0 | 0 |
| #152 | DB-free; one integration file | `11d4459e` | 15,179 / 0 / 25; 17 / 0 / 0 | 0 |
| | axe with the new Firefox check, four designs | `8ee5db27` (same CSS as the head) | 41 / 0 each | 0 |
| | seeded browser suite, Classic only (reviewer) | `7fff79be` | 189 / 0 / 3 | 0 |

**Failed attempts during development, each followed by a pass:** #137, `deploy-release` 127 / 1 and `qualify.sh` 27 / 1 on uncommitted trees; #141, the first
gate-on build (exit 1, a statement timeout on a database that had not been analysed) and the first browser run (exit 1, a wait for network idle); #145,
`08b30832`, pushed with one failing unit test and replaced. #148: one unit run stopped as invalid, and one axe attempt that never started.

**The timeouts.** Several streams saw timeouts in tests that walk large file trees while other heavy jobs ran. Host disk load and a cold cache are
the best-supported cause, **not proven**. No timeout or assertion was changed.

### Consolidated validation of `0658beff` (stream V): PASS

Finished 25 December 2026, 05:14 AEDT. "By design" means documented in `docs/testing.md`.

| Lane | Check | Passed / failed / skipped | Exit |
|---|---|---|---|
| 1 | preflight, with and without the ISSUE-413 root; typecheck | pass | 0 each |
| 1 | lint gate | 338 in 43 files, equal to the baseline | 0 |
| 1 | `evidence:check --all` | 0 new, 2,298 baselined | 0 |
| 1 | ledger suites; ladder contract | 284 / 0 / 0; pass | 0; 0 |
| 2 | DB-free, with the ISSUE-413 root; without it | 15,146 / 0 / 23; 15,144 / 0 / 25 | 0; 0 |
| 3 | isolated rebuild, ledger 120 | 91 checks passed | 0 |
| 4 | tier P integration list, run 1 | 3,869 / **3** / 84, and 2 files stopped by hook timeouts | **1** |
| 4 | tier P integration list, run 2, complete | 3,872 / 0 / 84 | 1 by design |
| 4 | the three files of run 1, alone | 47 / 0 / 0 | 0 |
| 4 | seeded integration list | 3,869 / 3 / 84, the 3 by design | 1 by design |
| 4 | release-gates alone | 88 / 0 / 0 | 0 |
| 5 | od5; populated Brownlow; Gridley tier P | 74; 4; 1,223 passed, 0 failed | 0 each |
| 5 | Brownlow policy 2025, with the root; without | 8 / 0 / 0; 5 / 0 / 3 | 0; 0 |
| 5 | Brownlow eligibility 2025, with the root; without | 3 / 0 / 0; 1 / 0 / 2 | 0; 0 |
| 5 | Coleman on a schema-only base; on a populated base | 28 / 0 / 0; refuses by design | 0; 1 by design |
| 5 | match-lock; receipts; lifecycle; ISSUE-265 Phase B | 1; 7; 17; 11 passed, 0 failed | 0 each |
| 6 | survival E2E, with a second real rebuild | 12 of 12 checks | 0 |
| 7 | builds and route smoke, four designs | pass | 0 each |
| 8 | seeded browser E2E | 189 / 0 / 3 | 0 |
| 9 | axe, four designs | 40 / 0 each | 0 each |
| 10 | ISSUE-430 with the gate on, Classic: browser; probe | 60 / 0; 7 / 0 | 0; 0 |
| 10 | ISSUE-429, 406, 419 and the discrepancies page | pass | 0, after V corrected its own scripts |

- **Tier P run 2 exits 1 by design:** only because `v2-coleman-publication` refuses a populated base. The seeded list exits 1 for that refusal and 3 gridley-corpus tests.
- **Why run 1 failed.** (1) Three `player-matching` tests hit a 5 s limit because their base was copied before autovacuum had processed it. Reproduced; the state of the original
  copy is inferred (ISSUE-436). (2) `join-request-approval` and `afl-api-ownership-census` hit a 30 s hook limit during database checkpoints of 40.6 s and 67.0 s.
- **Different from last cycle:** a superuser `VACUUM (ANALYZE)` was run on the seeded and tier P bases, in V's isolated cluster only, before the seeded run and tier P run 2. Run 1 did not
  have it. Test by test, both lists differ from last cycle only by 11 new passing tests and one file, `public-fixtures`, that now passes.
- **Browser results:** no sideways page scroll on season pages at 320 and 390 px, in Chromium and Firefox. Lowest resting sort arrow 3.57:1. Lowest Footy Record navigation focus ring 5.93:1 (the
  menu button). Some runs were repeated: Classic missed 1 of 1,586 table scrolls (that page then passed 64 of 64 with a longer wait), Stats Desk missed 12 under load (none in the complete
  rerun), and three contrast runs hit a 60 s page limit (ISSUE-435) and passed with 240 s.

**Not covered by this run:** #149 to #152, merged later. The second run, below, covers them.

**Not run by V:** a DEV deployment or smoke; any contact with production or a shared database; Stats Desk timing at `035bc2ad`; sort arrows on `/records/games` and
`/awards/coleman-medal` (the probe's addresses return 404); ISSUE-430 with the gate on in the other three designs.

### Consolidated validation of `a654b383` (stream V, second run): PASS

25 December 2026, 08:22Z to 10:41Z, before the second deployment. Every lane passed on its first run.

| Check | Passed / failed / skipped | Exit |
|---|---|---|
| preflight, with and without the ISSUE-413 root; typecheck | pass | 0 each |
| lint gate | 338 in 43 files, equal to the baseline | 0 |
| `evidence:check --all` | 0 new, 2,298 baselined | 0 |
| ledger suites; ladder contract | 284 / 0 / 0; pass | 0; 0 |
| DB-free, with the ISSUE-413 root; without it | 15,181 / 0 / 23; 15,179 / 0 / 25 | 0; 0 |
| release-gates alone | 88 / 0 / 0 | 0 |
| tier P integration list | 3,936 / 0 / 84 | 1 by design |
| seeded browser E2E, Classic | 189 / 0 / 3 | 0 |
| builds and route smoke, four designs | pass | 0 each |
| axe, four designs | 40 / 0 each | 0 each |
| Firefox long-page test, four designs | pass, 3.0 to 5.4 s | 0 each |
| past-dated games in the club panel, four designs, disposable copies | 52 / 0 each | 0 each |

- **Tier P exits 1 by design:** only because `v2-coleman-publication` refuses a populated base. No test failed.
- **Against the first run, test by test:** DB-free has 35 new passing tests. Tier P has 71 new passing tests and 7 removed titles, all in `v2-fixture-writer.test.ts`; the removed ones covered the old
  behaviour that ISSUE-433 changes. Nothing else changed.
- **Long club pages:** Carlton and Richmond at four widths, Firefox and Chromium, 64 of 64 loads without sideways page scroll. Slowest Firefox load: Classic 1.4 s, Footy Record 5.0 s, Stats Desk 3.8 s,
  Club Archive 2.7 s.
- The seeded and tier P bases had a superuser `VACUUM (ANALYZE)` before they were copied (ISSUE-436).

**Not run in the second run:**

- the survival E2E and a second rebuild, Coleman on a schema-only base, ISSUE-265 Phase B and od5; the dedicated Brownlow suites, the Gridley profile, match-lock, receipts and lifecycle. By an import trace, the
  only changed file that the Coleman, Phase B, od5 and rebuild entry files load is `fixture-lifecycle.ts`, and none of them uses its changed function. The Gridley corpus did run inside tier P;
- the seeded integration list (tier P runs the same files on a fuller base);
- ISSUE-430 with the gate on, the search and tab-out probes, the season panels, the sort arrows, `/admin/content` and the discrepancies page;
- the seeded browser E2E in the other three designs;
- the new settle options against a live feed; any shared database or production.

## 5. Issues

The owner's numbered topics 7 to 14 are here and in sections 6 and 8.

| Issue | Result | Open because |
|---|---|---|
| 351 | **B21 done:** three branches archived and deleted. **B22 done in preparation:** reboot pre-check, C8 r4 (`SREV4` `f60ee471`), RUNBOOK rows 0r, 7r, 0p, Z, not run on production ([record](351/RELEASE-READINESS.md)) | see section 8 |
| 352 | endpoint checklist; K-1 corrected in the document | OD-1; D-HO-7 at R7 |
| 362 | 148 files, 477 lines redacted; baseline 2,546 to 2,298, removal only ([record](362/README.md)). One approved line also held the start of a DEV `auth_sessions` digest that the question to the owner had not named; it is redacted too. The values remain in published history | owner decisions in section 9 |
| 406 | staff fields, season panels, sort arrows, focus rings ([record](406/README.md)) | Safari and NVDA checks not done; staff pages not seen on DEV |
| 408 | verify packet r2 prints counts and EQUAL or DIFFER only | waits for the production release and its own approval |
| 409 | DEV has 0 of 436 coach sides for 2026: the AFL API settle writes no coaches, and the production correction of 4 November was never run on DEV. All 20 coaches exist. Read-only plan made (436 rows, 218 matches); correction and rollback rehearsed on private copies ([record](data/409/README.md)) | owner approval of the DEV write |
| 419 | both kinds proven on private copies, the backlog case with one synthetic figure ([record](data/419/README.md)) | owner decisions on the DEV first use |
| 426 | preservation procedure, rehearsed whole on Linux with synthetic rows on 25 December; pre-cutover warning ([procedure](data/426/PRESERVATION-PROCEDURE.md)) | not run on production; retirement not finalised |
| 428 | complete host change, qualified in isolation ([packet](428/INSTALL-PACKET.md)) | attended installation |
| 429 | provider match id first; uncertain fixtures stay on the season page with an admin warning ([rules and limits](429b/README.md)) | not seen on DEV: a played fixture linked by id, the postponed and rescheduled labels, the admin badge; limits in section 6 |
| 430 | filters survive the beta gate ([record](430/README.md)) | DEV probe passed; the landing after a real beta code is the owner's check; Caddy log filter on each host |
| 431 | not shipped, replaced by 432; branch `claude/c24b-431` must never be merged | closes with 432 |
| 432 | finished and reviewed on a local, unpushed branch only (`350b49ef`, provisional migration 121). DB-free 15,247 / 0 / 25 and integration 235 / 0 at `30912fd5`; `350b49ef` adds one test. The owner accepted the risk and the labels and approved the migration on 25 December. Not applied to any shared database | held until ISSUE-351 row N closes; then number check, a new trial merge with two code changes for ISSUE-437 (one without a git conflict), push, merge and DEV in a later release; production after a full promotion rehearsal, in its own release |
| 433 | **resolved, merge-scoped** (#149): one faulty fixture no longer stops the season. On DEV, not on production; no `--dry-run` or `--apply` on DEV. LOW follow-ups L-14 and L-16 to L-18 are recorded in the ledger entry; #151 closed L-19 | |
| 434 | **resolved** (#147) | |
| 435 | **resolved, merge-scoped** (#152): Footy Record, Stats Desk and Club Archive froze Firefox on long club pages; Carlton at 390 px took 65 to 89 s and now takes 2 to 6 s ([record](435/README.md)). Table headings without rows look slightly different in two designs; Footy Record's squad page still takes 3.6 s. On DEV, where only Classic is live, so not seen there. Safari not checked | |
| 436 | a test base copied before its first `VACUUM` made three tests time out (reproduced; the original copy's state is inferred). By reading only, not measured: the promotion runbook has no `VACUUM` or `ANALYZE` between restore and serving | document fixes and a decision |
| 437 | **resolved, merge-scoped** (#151): an operator can accept a home and away swap for one game. On DEV, not on production; the flag has never been run on either | |
| 438 | **resolved, merge-scoped** (#150): an unplayed game with a past date stays in the club's panel, marked "No result yet", then "Check date". On DEV, not on production; DEV has no such game, so the labels were not seen there | |
| 332, 357, 384, 425 | records brought up to date | unchanged |

## 6. Fixture limits the owner should know

**ISSUE-429, merged:**

1. **L-6: a genuine unplayed game can leave the club's upcoming panel** the day after its stored date, even when that date is out of date. **This touches the owner's rule** that such a
   fixture "must not be hidden ... because of stale scheduling information". The game stays on the season page. **The owner decided** (25 December) to keep such games in the panel. That is
   ISSUE-438 (#150), on DEV since 25 December. **Production still has the old behaviour.**
2. **L-7 and limit 2: a result can be linked to the wrong one of two games between the same clubs** when the result has no provider id, or when an administrator's
   fixture has none and the provider fixture that owns the result is not held. Nothing stored tells the two games apart. Results from the AFL API settle carry the id.
3. A postponed game reissued under a new id is listed twice in the club's upcoming panel until ISSUE-432.

**ISSUE-438, on DEV, not on production:** the club page is cached for up to 24 hours, so "No result yet" or "Check date" can still show **after the result is stored**. A late game in Perth can read
"No result yet" while it is still on. Until ISSUE-432, a withdrawn or replaced game can read "Check date" until the year ends.

**ISSUE-433, on DEV, not on production:**

4. When the provider reverses home and away on one id, that game's sides, date, time, venue and status stay as stored until an operator accepts the swap (ISSUE-437, #151). No scheduled job
   runs this settle, so a person must notice it. The import batch does not record who ran the tool. **A release must carry #149 and #151 before production first settles 2027 fixtures.**
5. **L-14, by design:** one record with an unmapped venue or an unacknowledged status still refuses the whole season. Recovery exists: map the venue and release, or use
   the acknowledge flag.
6. A run exactly at the 25 % limit that also cancels a game makes a repeat of the same snapshot refuse as `mass_disappearance`. It fails safe and names the flag.

## 7. DEV deployment and rollback

**DEV now serves `a654b3836a3d-mDnU2GK8vzyCLKgdwG1p2`.** The previous release, `0658beff91a1-Uqttz6oSkEoUN4z-w4g8-`, is the rollback. Migration ledger 120. Classic is the only live design.

### After the automatic reboot, 25 December: passed

The host rebooted itself; it was up again at 16:01:15Z. The read-only check ran from 16:12:27Z to 16:13:15Z.

| Check | Result |
|---|---|
| AFLDB service and PostgreSQL | active, 0 restarts since the boot |
| Release, four workers, health | `a654b3836a3d-mDnU2GK8vzyCLKgdwG1p2` on all four; status and database ok |
| Both releases, serving and rollback | VERIFY PASS |
| Migration ledger; database collation | 120; unchanged |
| Content fingerprints; staff accounts; sign-in and beta tables | identical; identical; row counts equal |
| Design | Classic |
| ISSUE-430 gate probe; ISSUE-438 panel of the 18 current clubs | 7 / 0; 18 of 18 |

- **The scheduled task did not do this check.** It failed on the workstation before it contacted DEV, because its local log folder did not exist. The coordinator then ran the same script by hand.
- **The script exited 1.** Its last step is the deployment-window gate, which refused because a package upgrade was due in 3 minutes. That is not a health result; every health check passed.
- **After that upgrade** (16:16Z, success) a second look at 16:20Z found the service not restarted, health ok, the same release and no reboot required.
- **No rollback was needed.** The owner had authorised one if the check failed (section 9).
- **Known warning, still open:** the host has no needrestart hold for AFLDB and PostgreSQL (OD-H1), so an unattended upgrade can restart them.
- The next scheduled settle (18:13Z) came after this check and is not covered by it.

### First deployment, 24 December: `0658beff`

| | |
|---|---|
| Release | `0658beff91a1-Uqttz6oSkEoUN4z-w4g8-`, from `0658beff91a139b378d8cebafe83e22566f203c6` (PRs #135 to #148) |
| Rollback | `035bc2ad104a-HgCxvmhDU-a2rWn8Ut3EA`, kept and verified |
| Execute | once, exit 0, 24 December 19:55 to 20:05Z |
| Migration ledger | 120 to 120, nothing to apply |
| Backup | taken 24 December 18:17Z, restored and verified before the execute |

**The first GO stopped before execute.** The host's own unattended upgrade had installed a new libc at 19:42Z and scheduled an automatic reboot for 25 December 16:00Z. The coordinator
had made "no reboot pending" a condition. The repository's own gate is less strict: it allows a pending reboot outside the deployment window, and it passed. The coordinator then accepted
that one automatic reboot, about 20 hours away, and the deployment ran once.

**Different libraries.** Validation (section 4) ran on libc 2.39-0ubuntu8.13. The build and the deployment ran on 2.39-0ubuntu8.14. The release that was already serving, the database and
the native modules were checked on 8.14 before the execute; the full validation was not repeated on it.

| After-check on DEV | Result |
|---|---|
| Release, four workers, health | pass; 16 of 16 requests, four on each worker |
| Design and settings | unchanged; Classic is live |
| Content fingerprints; staff and sign-in data | identical; EQUAL |
| Search and health log counts after the browser work | unchanged |
| ISSUE-410 career check | 19 / 0, and AFLW |
| Admin pages without a sign-in; revalidation route | sent to the sign-in page; refused (405, 401) |
| ISSUE-430 | gate probe 7 / 0 (0 / 7 before the deployment); return paths 17 of 17 |
| ISSUE-429 | club filter 10 of 10; pages 11 of 11 |
| ISSUE-406 season panels, 390 and 320 px, Chromium and Firefox | 36 loads, no sideways page scroll; 1,688 of 1,688 wide tables reached by keyboard |
| ISSUE-406 sort arrows | lowest resting 4.23:1 light, 4.01:1 dark |
| ISSUE-406 keyboard walk, 390 and 1440 px | Chromium 849 steps, Firefox 960, none covered |
| DEV smoke | 175 / 0 / 3, exit 0 |

The arrow figures differ from V's 3.57:1 because DEV stores the dense theme, which has another background.

### Second deployment, 25 December: `a654b383`

The owner approved it: "approve a second DEV deployment once ISSUE-435 merges". The owner added: "if it misses tonight's cut-off, deploy tomorrow morning instead". That did not come into
effect: the deployment ran the same evening. Running a second consolidated validation first was the coordinator's plan, not a condition of the owner.

| | |
|---|---|
| Release | `a654b3836a3d-mDnU2GK8vzyCLKgdwG1p2`, from `a654b3836a3dd1eb4d558370174cbe6e07f82e10`; adds PRs #149 to #152 |
| Rollback | `0658beff91a1-Uqttz6oSkEoUN4z-w4g8-`, kept and verified; no rollback was needed |
| Execute | once, exit 0, 25 December 10:46:18Z to 10:56:03Z |
| Migration ledger | 120 to 120 |
| Backup | taken 25 December, restored and verified; just before the execute all 106 live tables equalled the restored copy |

| After-check on DEV, 10:56Z to 11:10Z | Result |
|---|---|
| Release, four workers, health | pass; 16 of 16 requests, four on each worker |
| Design, settings, staff accounts | unchanged; Classic is live |
| Content fingerprints; staff and sign-in data | identical; EQUAL |
| Search and health log counts | unchanged |
| ISSUE-410 career check | 19 / 0, and AFLW |
| Admin pages without a sign-in; revalidation route | sent to the sign-in page; refused (405, 401) |
| ISSUE-430 | gate probe 7 / 0; return paths 17 of 17 |
| ISSUE-429 | club filter 10 of 10; pages 11 of 11 |
| ISSUE-438, panel of the 18 current clubs | 18 of 18 show what the stored fixtures call for; no past-dated game exists |
| ISSUE-433 and 437, settle tool | `--validate-only` on a retained snapshot, exit 0, no database connection |
| Club pages, all 18 clubs, 390 and 320 px, Firefox and Chromium | 76 of 76 loads, no sideways page scroll (Classic) |
| ISSUE-406 keyboard walk, 390 and 1440 px (Classic) | Chromium 151: 849 steps; Firefox 153: 960. None fully or partly covered, 0 errors. One Firefox note, below |
| DEV smoke | 175 / 0 / 3, exit 0 |

**The Firefox note:** on `/players` at 390 px the table region "Career totals. Brownlow votes" was partly past the screen edge when focused, not covered. It is by design; the first deployment had
the same note.

### Not checked on DEV

"On DEV" is not "verified on DEV". These were not checked on either release unless a line says otherwise:

- **ISSUE-438:** the labels "No result yet" and "Check date" cannot appear, because DEV holds no past-dated scheduled fixture;
- **ISSUE-435:** the fix only affects the three designs that are not live, so DEV cannot show it;
- **ISSUE-433 and 437:** the settle with `--dry-run` or `--apply`, and the new `--accept-reversed-sides` flag;
- signed-in admin pages: the "Unplayed — check" badge, the staff fields, the discrepancies page at 390 px (V saw the badge on a disposable copy);
- the landing after a real beta code: the owner's check;
- postponed and rescheduled labels, and a played fixture linked by provider id: DEV has three fixtures, all 2027 (one scheduled, one cancelled, one void);
- the ISSUE-406 season panels and sort arrows on `a654b383` (they passed on `0658beff`);
- a restart of the service on the rollback release: the rollback was rehearsed in a separate folder, without the service;
- Safari and NVDA;
- sort arrows on `/records/games` and `/awards/coleman-medal` (the probe's addresses return 404).

**Existing DEV data, not caused by these releases:** `/seasons/2027` returns 404 (no such season row), and the 2025 season page shows no match or club count.

DEV's live Caddy configuration is not
the repository file, so its log filter needs its own reviewed edit by the owner.

## 8. Production blockers (ISSUE-351)

The full, ordered list is [RELEASE-READINESS.md](351/RELEASE-READINESS.md) section 2; this is a summary.

1. OD-1, the off-host endpoint purchase, with the Q2 basis; then the account and the build. Nothing was bought.
2. Production Phases 0 to 3 (OD-4) and Phase 4 (OD-3). Phase 0's root console has never been shown to work.
3. The first genuine 03:10 night on that endpoint, then the qualification record, its second reader and the pin.
4. OD-12, migration 119's reads in CAND-M. **Pending.**
5. OD-7 and OD-7a, the application-tree pin and the DEV evidence for Classic.
6. An early read-only reboot check on production; the last record (24 November) showed a pending reboot.
7. The sitting date and window (OD-2), then the dated C8 revision and its harnesses. `rehearse-d4`, `d4p4` and `g0date` have not run for C8 r4 and need
   authorisation for docker and user units.
8. RUNBOOK wording R5-L1 to R5-L3, then a rebuilt Astra file list.
9. Astra's review. Part 1 is prepared and **not sent** (OD-6).
10. Approval, merge commit, tag move and the `main` freeze (OD-15); the disk and memory reading the day before (OD-14).

Until row N closes, no migration numbered 121 or above may be on any origin branch.

The ISSUE-410 display correction will not be on production by 11:00 AEDT on 1 January 2027; the owner has accepted that (OD-11).

## 9. Owner decisions

**Made in this cycle:**

| Decision | Owner's words | Limits |
|---|---|---|
| OD-11 (ISSUE-410) | "I accept a temporary deferral of the ISSUE-410 production display correction if the release cannot safely occur before 1 January 2027 at 11:00 AEDT." | "temporary acceptance of the known display limitation only"; no other requirement waived; still required in the next production release |
| OD-16 (351) | option A: "pause the droplet-agent-update timer for the release window" | one timer, in an approved window |
| 428 | "I approve Option A as the preferred maintenance policy." | "The actual host installation remains separately attended." |
| 429 | "I approve option 1 as the preferred implementation approach: authoritative provider match ID binding." | later: "A genuine unplayed fixture must not be hidden, cancelled, superseded or incorrectly associated with a completed match because of stale scheduling information." |
| 409 | "I approve option A beginning with the documented O1 read-only plan." | no DEV write without a later approval |
| 426 | retirement approved "as the preferred future direction, conditional on preserving existing legitimate decisions and historical evidence" | "Do not adopt migration 122."; not finalised |
| 384 | "For ISSUE-384, retain Option A: release the correction before Round 1 on 17 March 2027." | the release itself needs its own approval |
| 362 | redaction of tiers B1, B2, B3; then two checksum reports and three DEV digest lines | "No history rewrite, force push or GitHub Support purge."; no password testing |
| 406, J2 | "fix the Footy Record More button focus ring now" | |
| 406, other rows | "keep the other accessibility items as recommended" | J1 changed later, next row |
| 406, J1 | "Darken the sort arrows where improved contrast is required." | light and dark in all four designs; "Preserve the distinction between sortable, actively sorted, ascending, descending and disabled states."; verify contrast, hover, keyboard focus and mobile; "Avoid unrelated visual redesign." |
| 409, 419, 426 records | "Correct CHECKS.md, RETURN.md and LEDGER-PROPOSAL.md against the authoritative raw logs and independent review findings." | "Record corrections transparently without altering raw evidence." |
| 429, uncertain identity | "Where identity is uncertain, preserve the fixture and flag the ambiguity for review." | |
| Commit identity | "I approve using my verified GitHub-provided no-reply identity for future AFLDB commits." | repository setting only |
| `.codex/` | added to the shared local exclude file | every copy left in place |
| 431 | "allow admins to void replaced fixtures, as recommended" | later: "Do not ship an irreversible void action that cannot satisfy these requirements." |
| 432 | "I approve development of a permanent administrative mechanism for explicitly associating superseded or postponed fixtures with their replacement fixture." | "Do not apply additional migrations to shared DEV or production without separate approval." |
| 432, risk, labels and migration | "accept the ISSUE-432 risk and labels, and approve migration 121" (25 December) | Risk: a wrong decision takes a genuine game off the club's upcoming panel, also a dated one if the feed wrongly leaves it out. It stays on the season page. An administrator can reverse it at any time, but there is no time limit, no scheduled job restores the game, and a later settle may not restore it. If a later feed drops the game again, the decision applies again without asking. Labels: "Replaced", with a link, and "No longer scheduled". The branch stays unpushed until ISSUE-351 row N closes |
| 438 (429, L-6) | "keep past-dated games in the upcoming panel, as recommended" (25 December) | with a "check date" label; after this cycle's DEV deployment. The label "No result yet" for the first two days is the coordinator's wording; the owner has been told |
| 437 | "go ahead and build the ISSUE-437 fix" (25 December) | building only; running it against DEV or production data is separate |
| 435 | "fix the ISSUE-435 Firefox freeze next" (25 December) | |
| Second DEV deployment | "approve a second DEV deployment once ISSUE-435 merges" (25 December) | once ISSUE-435 merged; "if it misses tonight's cut-off, deploy tomorrow morning instead" (did not come into effect). Done |
| Rollback after the reboot | "if the restart check fails, roll DEV back to the previous version" (25 December) | not triggered: the check passed |
| Merge of the records | "merge the records once the 3 am restart check passes" (25 December) | condition met at 16:20Z, 25 December |

**Open:**

- **351** ([options and recommendations](351/RELEASE-READINESS.md), section 5): OD-1 and the Q2 basis; OD-6, sending Astra part 1; OD-12; OD-3 and OD-4, production
  Phases 0 to 4; the docker and user-unit authorisation for the owed harnesses; OD-2, the date; OD-7 and OD-7a; OD-14, the disk and memory floor; OD-15, the `main` freeze.
- 362: the rest of tiers B4 and B5; three lint reports; the history packet (recommended: nothing now); the DEV `postgres` password check and the published
  admin login; whether the commit-identity check should fail instead of warn.
- 409: the DEV write. 419: O-419-DEV-1, O-419-DEV-2, the DEV restore as rollback, the birth-date run.
- 426: the production count and export before the first promotion. 428: the attended installation.
- 430: the check with a real beta code on DEV; the Caddy log filter on each host.
- Primary repository consolidation: the go-ahead, once editor and agent sessions there are closed. Keeping both checkouts loses nothing.
- The `.codex/` files in `afldb-issue-388`, `afldb-i379` and `afldb-rem-20261114`; until decided, the three worktrees stay.
- 384, 367, 376, 408: their production release approvals. 357: the assessment packet can be run now.

## 10. Open issues by severity

- **High (1):** 367
- **Medium (10):** 332, 351, 352, 357, 376, 419, 428, 429, 430, 432
- **Low (12):** 362, 383, 384, 405, 406, 408, 409, 414, 425, 426, 431, 436

Total 23. Resolved in the cycle: 433, 435, 437 and 438 (merge-scoped; on DEV, not on production) and 434.

## 11. Privacy

Every branch was checked with `npm run evidence:check` before its merge; the baseline only shrank. Commits in this repository now use the owner's GitHub
no-reply address (repository setting only). Images are not scanned by the checker; they were looked at by eye.

## 12. Worktree bootstrap and the primary repository

**Bootstrap (#139).** `npm run worktree:bootstrap` creates `afldb-worktrees/<cycle>/<workstream>` and runs from a linked checkout on `main`. It refuses an existing target or branch
and any location outside the two allowed shapes. `--link-deps` links `node_modules` only when the installed tree matches `main`'s lockfile. A failed run undoes only its own steps;
a killed one undoes nothing. `--remove` works without force and refuses unsaved, ignored or hidden files, an unfinished Git operation, or a directory in use. Create, repeat (refused) and
remove were run on real disposable worktrees. Details: [workspace record](workspace/README.md) section 1.

**Primary repository (`D:\dev\afldb`): consolidation planned, not performed.** Its branch has 407 changed entries, 38 of them files that exist nowhere else. A clone restored from
the retained archive gave back every file outside `.codex/` (58 differ only in line endings). The switch to `main` and its reversal were rehearsed in that clone. It waits for three things: the end of this
cycle, which uses the `main` checkout; the owner's confirmation that editor and agent sessions there are closed; and a dependency reinstall while the four worktrees that link to it are
idle. Details: section 3 of the same record.

## 13. Workspace and cleanup

**Remote branches archived and deleted (B21):** `claude/c24-425`, `claude/c24-426-schema` and `claude/c24-426`, after each bundle was checked against the remote and restored to a fresh clone. The
local branches and bundles are kept.

**Worktrees now (24 December, before cleanup), 21:** the primary; `afldb-main` (coordinator); 14 of this cycle under `afldb-worktrees/20261224b`; and five older ones: `afldb-i379`,
`afldb-issue-388` and `afldb-rem-20261114` (kept for `.codex/`), `afldb-issue-350` (recovery material) and `execution-P` (read-only release evidence).

**Local branches kept from before the cycle:** 23, each with its reason in the [workspace record](workspace/README.md) section 5. Nine that were in no bundle are now bundled and restore-checked.


- Two merged local branches were deleted (`claude/release-17822b29-prep-20261123`, `claude/successor-packet-d4-20261201`).
- `.codex/` was added to the local `.git/info/exclude` with the owner's approval; every copy was left in place.
- **Final cleanup (25 December):**
  - **Worktrees:** all of this cycle are removed except `records`. It and the shared dependency folder are to be removed after this merge.
  - **Branches:** the cycle's merged branches were deleted locally and on `origin`, after a check that `main` contains them. Three remain: `claude/c24b-records`, which carries this report, and two kept on purpose:
    - `claude/c24b-431`, on `origin` (`47634bba`) and local (`17da2939`, which contains it). **Neither may ever be merged.**
    - `claude/c24b-432-schema`, local only, with a verified private bundle; not to be pushed before ISSUE-351 row N closes.
  - **DEV host:** the validation folder and both deployment workspaces were removed after their evidence was archived privately. The cycle's three DEV backups are kept. Two folders from the previous cycle were
    left alone. No process of this cycle remains.
