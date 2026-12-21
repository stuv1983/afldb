# ISSUE-351: migration 119 versus the shared production wrapper profile (ledger 118)

**Recorded 21 Dec 2026.** Source inspection at `origin/main` `004192e3`, CAND5 `24a21815` and the serving revision `7d92042f` (per
the records). One read-only check on streamanator. Production was not contacted. Nothing is implemented, deployed or changed.
Severity in the release context: **release-readiness defect (blocking for the successor release)**. A migrated production
database would put every operation that uses the GAP-029 production wrapper into a refusal.

## 1. Facts

| # | Fact | Evidence |
|---|---|---|
| F1 | Migration 119 makes two calls, `afldb_meta.grant_app_read('player_link_resolutions')` and `('data_overrides')`. Effect: `afldb_app` gets SELECT on both tables, and both are registered in `afldb_meta.app_readable_tables` (55 → 57, rehearsed). It writes no data, changes no other privilege, adds no column and touches no I350 surface table | `src/db/migrations/119_draftguru_gate_app_read.sql`; closeout-20261208 §3.1 |
| F2 | 119 is in CAND5 `24a21815` and on `main`, but not at `7d92042f`. Migration files: 118 at `7d92042f`; 119 at CAND5 and `main`. File count equals ledger rows, and no numeric prefix repeats | `git ls-tree` at the three revisions |
| F3 | `tools/v2/gap029-ops/profile.production.env:20-21` pins `EXPECT_LEDGER_ROWS="118"` and `EXPECT_LEDGER_LAST="118_fixtures_unconfirmed_participants.sql"`. The bytes are identical at `7d92042f`, CAND5 and `main`. The file was last changed in `ec667f76` (3 Nov) and was not touched by the 119 commit `5a6ab855` (8 Dec) | `git show <rev>:…`; `git log` |
| F4 | Exact equality checks against that pin: `prod-stage.sh preflight` (`:127-128`, live ledger rows and last name), `capture-prod-stage.sh` (`:119-120`, before the dump), the capture check `captureProblems` (`gap029-ops-lib.ts:245-246`, rows and last name from `ledger-before.tsv`), and restore assembly (`restore-assemble-host.sh:71-72`, a restored ledger that must start `118_`, a prefix check derived from the pin) | source |
| F5 | `tests/gap029-ops.test.ts:47` asserts the literal `'118'` and `'118_fixtures_unconfirmed_participants.sql'`, and `:89` expects "expected 118". The test pins the value. It never checks the value against the revision's own migrations, so it passes at CAND5 although CAND5 ships 119 | source |
| F6 | The successor release packet plans 118 → 119 on production: P1 asserts 118 (`r1-p1-precheck.sh:230`), then a migration row, then P2–P5 at 119. No packet file names `profile.production.env` | successor-repin-20261208 README:100-106; `git grep` |
| F7 | The wrapper is packed from the execution revision R (`gap029-stage.ts pack --rev R`, `prod-stage.sh prep` pins the checkout to R), so the profile in force is R's own | `prod-stage.sh` header; ISSUE-350 packet §5 |
| F8 | Application rollback: `deploy/release.mjs` `checkRollbackLedger` (`:343-356`) refuses a target built at 118 against a 119 ledger unless the operator passes `--accept-schema-ahead 119_draftguru_gate_app_read.sql` (planned in the successor packet). Migrations are forward-only (`:1683`) | source; `docs/deployment.md` §3a, §11 |
| F9 | Every GAP-029 stage uses the profile: S1–S4, I336 and I350 (`gap029-ops-lib.ts:28`). The sealed ISSUE-348 load script also sourced it (historical) | source |

## 2. Consequences

1. **After the successor release migrates production to 119, every GAP-029 stage at CAND5 refuses** at preflight ("live identity,
   ledger or extensions differ", exit 5). The same happens at capture, at the capture check and at restore assembly. The refusal is
   fail-closed and correct: the expectation is stale. No safeguard is wrong.
2. **Opening 2027 does not fix it.** I350 on 23 Dec runs at R = `7d92042f` against ledger 118, so the opening is unaffected,
   provided no release is promoted first (ISSUE-350 packet §4 row 2). The defect stays for every later stage and every candidate
   built from `main`.
3. **Application rollback with the database at 119** works for the application (119 is additive grants; F1, F8). The wrapper at the
   rolled-back revision expects 118 and refuses every stage. That state needs a roll-forward, or a reviewed revision whose profile
   expects 119. It needs no override.
4. **Future migrations repeat the defect** unless the profile moves with the migrations directory in the same commit and a test
   enforces it.
5. **Candidate compatibility:** CAND5 (`24a21815`, D-R1) cannot be promoted where a GAP-029 stage must follow. Any candidate that
   fixes this has a new hash, so D-R1 (or the open D-R1b, "keep CAND5 or re-pin to `main`") needs a new owner decision.

## 3. Remediation plan (scoped; not implemented; exact validation preserved)

Recommended: **R1, the profile moves with the migrations, and a test enforces it.** Rejected: deriving the expectation at run time
from the checkout. The live ledger would then be checked against the very tree under test, and the separately reviewed pin would be
lost. Also rejected: any tolerance, any `>=` comparison, any environment override, and any alternate production profile.

| Step | Change | Where | Validation |
|---|---|---|---|
| R1.1 | Set `EXPECT_LEDGER_ROWS="119"` and `EXPECT_LEDGER_LAST="119_draftguru_gate_app_read.sql"`, and update the header's facts line | `profile.production.env` on `main` (a new commit; never edit CAND5) | test R1.3 |
| R1.2 | Change the literal pins in the test to 119 (`:47`, `:89`) | `tests/gap029-ops.test.ts` | focused vitest |
| R1.3 | **New regression test** (below): the profile expects exactly the ledger this revision ships | `tests/gap029-ops.test.ts`, describe "production profile" | red at CAND5/`main` today, green after R1.1 |
| R1.4 | Strengthen restore assembly. Compare the restored ledger's last name with `EXPECT_LEDGER_LAST` exactly, instead of the 3-digit prefix, after checking the shape of `restore-probe.txt`. Keep the reviewed-diff file in step (`restore-assemble-vs-reviewed.diff`) | `restore-assemble-host.sh:71-72` | existing harness + one negative case |
| R1.5 | Add a runtime belt to `prod-stage.sh prep`. STOP if the pinned checkout's highest `src/db/migrations/*.sql` or its file count differs from the profile. This catches an untested tree on the day | `prod-stage.sh` prep | wrapper test (extends the "every wrapper script validates the profile" case) |
| R1.6 | Successor packet: a row after the 118 → 119 migration that runs the read-only wrapper `preflight` (or an equivalent ledger read) and must show the live ledger equal to the candidate's profile. The rollback section must say that, after a rollback with `--accept-schema-ahead 119…`, no GAP-029 stage may run until a roll-forward | successor packet / re-pin session | packet review |
| R1.7 | Re-pin the successor candidate to a `main` revision containing R1.1–R1.5. D-R1/D-R1b is an owner decision | release records | candidate harnesses + the new test at the candidate |

**Proposed regression test (R1.3):**

```ts
it('expects exactly the migration ledger this revision ships (ISSUE-351, migration 119)', () => {
  const files = readdirSync('src/db/migrations').filter((f) => /^\d{3}_[a-z0-9_]+\.sql$/.test(f)).sort(); // code-unit order = COLLATE "C"
  const prefixes = files.map((f) => Number(f.slice(0, 3)));
  expect(new Set(prefixes).size).toBe(files.length);                       // no repeated number
  expect(prefixes).toEqual(files.map((_f, i) => i + 1));                    // 001..N contiguous, so rows = N
  expect(Number(PROFILE.EXPECT_LEDGER_ROWS)).toBe(files.length);
  expect(PROFILE.EXPECT_LEDGER_LAST).toBe(files.at(-1));
});
```

The test does not loosen the live check. It makes a candidate whose tracked expectation disagrees with its own migrations fail
before it can be pinned. The re-pin procedure must run `tests/gap029-ops.test.ts` at the candidate revision. On 8 Dec only the
typecheck and `deploy-release` ran (successor-repin-20261208), which is why this went unseen.

**Sequencing:** land R1 on `main` after the 23 Dec opening. The opening packs `7d92042f`, so R1 cannot affect it either way, and
landing afterwards keeps the packet's "`main` holds the same I350 bytes" comparison true for the sitting. R1 is a tooling and test
change outside this preparation task's authority. It needs an implementation session and the usual review.

## 4. Not checked

- Production's live ledger was not read (no production access). 118 is the value the records last show: the 7 Dec dump, and the
  21 Dec off-host dump used in the readiness rehearsals.
- R1 has not been implemented or run anywhere. The test above is a proposal.
