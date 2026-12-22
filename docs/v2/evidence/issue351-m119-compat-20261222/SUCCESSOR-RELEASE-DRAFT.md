# Successor release candidate after the ISSUE-351 migration-119 correction: DRAFT

**Status: DRAFT, UNDATED, NOT REVIEWED, NOT APPROVED.** Prepared 22 Dec 2026 by the stream-351 orchestrator. It authorises
nothing. No production contact was made in preparing it. Every literal marked `<…>` is filled in later, never guessed.

**Candidate (CAND-M):** the merge revision of this work on `main`:
`3439bb3f3c5ebb369deb05b47315a0f8be7c8310`. This is the merge of PR #94, 22 Dec 2026, and its tree equals `f270a540`. Never a branch name. Recorded by the main session: at CAND-M `deploy/release.mjs` hashes to `06d79995…` (unchanged from the branch head), and `git diff --name-only 24a21815 3439bb3f -- src/db/migrations` is empty.

## 1. Why the candidate changes

CAND5 `24a21815` (and every `main` revision until this work) ships migration 119 (`119_draftguru_gate_app_read.sql`) but
pins the GAP-029 production profile at ledger 118. After the successor release applies 119, every GAP-029 stage from such a
revision refuses at preflight, and the restore check accepted any 3-digit ledger head. The record is
`docs/v2/evidence/issue350-early-opening-20261221/ISSUE-351-M119-LEDGER-MISMATCH.md`. This branch replaces the single
pin with a reviewed **ledger contract** in `tools/v2/gap029-ops/profile.production.env`. It also makes `release.mjs`
refuse to build a production revision whose profile and migrations disagree. Evidence: `README.md` in this folder.

CAND5 itself is now **refused by the current release tool**. On streamanator, `release.mjs build --revision 24a21815… --afldb-env
production` at the branch head exits 1 with "candidate/profile ledger incompatibility", before any lock or workspace (lifecycle
row `build-c5-refused`). This is an expected consequence, not a regression. CAND5 cannot be released as it stands.

Facts checked 22 Dec on the branch (base `main` `57cbbc35`):
- `git diff 24a21815 HEAD -- src/db/migrations` is empty: no migration was added since CAND5. 119 is unchanged:
  sha256 `506dc73e61362ec575c3deff3c77d8c23438295a89bdec8d52fa9cb5820c939a`, which is the packet's `M119_SHA`.
- The production ledger in the newest verified off-host dump, `afldb_prod-20261222-022645.dump` (sha256 `99270339…`), has
  118 rows, last `118_fixtures_unconfirmed_participants.sql`, names digest `e3ffb49e…`. That is exactly the profile's
  `RELEASE_BASE_*`.
- `deploy/release.mjs` changed. It was `9b810a01…` at CAND5, which is the packet's `R1_TOOLS_PINS` value, and it is
  `06d79995…` at this branch head. It changes again with anything else merged before CAND-M.

## 2. What is invalidated

| Item | Where | Why |
|---|---|---|
| CAND5 `24a21815706dbff29991bb2bdd32cab253f498db` (owner D-R1, 8 Dec; superseded for planning by D-R1b, 10 Dec) | every packet script's `CAND=` literal; `PINS.md` | profile 118 vs tree 119; refused by `release.mjs` at CAND-M |
| SREV4 `0da4fe661c6d6700753ddcb97b0d1dac35ec1589` (review fixes) and re-pin SREV4 `95cb6bb4` | `docs/v2/evidence/release-18a018d6-successor-20261201/PINS.md` | the scripts and runbook pinned there name CAND5 |
| Manifest `64592b33…` (14 members) and tested T `09e12366` | `PINS.md` §3, packet `scripts/SHA256SUMS` | re-derived over the changed members |
| `R1_TOOLS_PINS` (`deploy/release.mjs` `9b810a01…` and the other bound tools) | `scripts/r1-rollback.sh:128` and the bound-tools blocks | `release.mjs` changed (ledger contract, rollback name/behind refusals) |
| `docs/v2/evidence/successor-repin-20261208/` (CAND5 work list, `cand5-check.sh/.out`, prompts) | whole folder | it qualifies CAND5. It never ran `tests/gap029-ops.test.ts`, so it could not see the pin. Kept as history |
| Re-pin prompt `docs/v2/evidence/completion-20261210c/OWNER-DECISIONS.md` §1.2 | step 3 "no new migration" check | still true, but insufficient. It must also assert the ledger contract (§4 below) and run the GAP-029 suites |
| Packet scripts `r1-p1-precheck.sh`, `r1-p2-ff.sh`, `r1-p3-build.sh`, `r1-p3b-build-check.sh`, `r1-p4-gate-promote.sh`, `r1-p5-accept.sh`, `r1-p6-observe.sh`, `r1-m119-migrate.sh`, `r1-rollback.sh`, `r1-rawhead.sh`, `r1-ready.sh`, `r1-s9-public-smoke.sh`, `r1-browser.cjs`, `r1-next-morning.sh`, `SHA256SUMS` | `docs/v2/evidence/release-18a018d6-successor-20261201/scripts/` | CAND literal and header history in all. The m119 state block in `r1-p4-gate-promote.sh:148-207` / `r1-m119-migrate.sh` checks `ledger\|count\|max(name)` only. It needs the names digest (§5). `r1-rollback.sh` needs the printed-status assertion (§6) |
| Rehearsal scripts (`rehearse-d4.sh`, phase 4, release rehearsal, `printed-check.sh`) and their counts (succ4 13/13, printed 72/0, D4 473/0 or 474/0, phase4 22/22, m119 29/0 or 42/0) | packet `rehearsal/` | re-run at the new SREV |
| `RUNBOOK.md` header, §1, §4 rows 5a and P4, §5, §6 | packet | new rows (§5, §6 below) |
| GAP-029 production staging from any `main` revision after this lands | operational | the profile expects 119. Until production is migrated, no post-merge `main` revision can drive a production GAP-029 stage. `7d92042f`'s own wrapper still can, at 118 (finding F-014, INFO) |

Not invalidated: the migration-119 row's content (same file, same `M119_SHA`), the exact rollback invocation already in
`r1-rollback.sh:10,171`, owner decisions D-R2/D-R3 (still open), the off-host verification design.

## 3. Re-pin and re-derive (the CAND-M re-pin session)

1. Read CAND-M with `git rev-parse origin/main` after the merge. Assert `git diff --name-only 24a21815 <CAND-M> -- src/db/migrations`
   is empty. If it is not, stop: a new migration needs a moved profile (§4) and a new review.
2. Assert the ledger contract at CAND-M:
   `git show <CAND-M>:tools/v2/gap029-ops/profile.production.env` holds `EXPECT_LEDGER_ROWS="119"`,
   `EXPECT_LEDGER_LAST="119_draftguru_gate_app_read.sql"`, `EXPECT_LEDGER_NAMES_DIGEST="e8692e64e5224fef1d191fd6a4551b303f0387cbf05627f53fd1cd72816003cf"`,
   `RELEASE_BASE_LEDGER_ROWS="118"`, `RELEASE_BASE_LEDGER_LAST="118_fixtures_unconfirmed_participants.sql"`,
   `RELEASE_BASE_LEDGER_NAMES_DIGEST="e3ffb49ed6c57416d7d8773be318c0087edd4a0777a9efccf865e700363d8a0b"`,
   `RELEASE_PENDING_MIGRATIONS="119_draftguru_gate_app_read.sql"`. Production must still be at 118 on the sitting day,
   which packet row 0 checks with `prod-stage.sh ledger <CAND-M> base`, §5.
3. Replace the CAND literal and header history in the 15 packet scripts and the 3 rehearsal scripts
   (`successor-repin-20261208/README.md` §4 table lists the sites).
4. Re-derive `R1_TOOLS_PINS`, the manifest (`PINS.md` §3), `SHA256SUMS`, `TREE_APP`/`TREE_APP_DEV`, and the
   `release.json` assertions. Add `migrationLedger.status == "ok"` with `rows 119`, `last 119_…`, `pending
   ["119_draftguru_gate_app_read.sql"]` to the P3 build check, next to `siteDesign {design: classic}`.
5. Extend the m119 state block (`r1-p4-gate-promote.sh` and `r1-m119-migrate.sh`, kept byte-identical) with the names digest:
   118 state = names digest `e3ffb49e…`; 119 state = names digest `e8692e64…`. The registry and SELECT checks stay as they are.
6. Leave the packet UNDATED. Regenerate RUNBOOK header/§1/§5/§6 and write a re-pin README.

## 4. Harnesses to rerun at CAND-M (Linux, Node 22.23.2; fresh disposable workspace on streamanator)

| Harness | Why | This branch, 22 Dec (head `a073cdd9`) |
|---|---|---|
| `npx vitest run tests/gap029-ops.test.ts` | **not run by the 8 Dec re-pin.** This is the suite that pins the ledger | 104/0/0 |
| `npx vitest run tests/gap029-assembly.test.ts` | the restore and assembly path | 35/0/0 |
| `npx vitest run tests/deploy-release.test.ts` | build/adopt contract and rollback refusals | 84/0/0 |
| `npm run typecheck`, `npm run lint:gate` | gates | exit 0 / exit 0 (ratchet 338 in 43) |
| `docs/v2/evidence/issue351-m119-compat-20261222/scripts/m119-life.sh` (steps 1-10 plus 9b) at CAND-M | proves the lifecycle on the real production dump | see `README.md` |
| packet rehearsals: `rehearse-d4.sh`, phase 4, release rehearsal, `printed-check.sh`, m119 rehearsal | the packet itself | record counts against SREV4's |
| `release.mjs build --revision <CAND-M> --afldb-env production --site-design classic` | TC_EVIDENCE for P3, and the printed `migration ledger: 119 migrations … pending 119_draftguru_gate_app_read.sql` | lifecycle `build-n` |

## 5. New and changed packet rows (the wrapper ledger rows)

Each row runs from the CAND-M pinned GAP-029 checkout (`prod-stage.sh prep <CAND-M> <tar sha256>` first). The migration
(row 5a) runs from the same revision. Every row is read-only.

| Row | When | Command | Required output |
|---|---|---|---|
| 0 (new) | sitting day, before P2 | `prod-stage.sh ledger <CAND-M> base` | `LEDGER CHECK PASS want base: live 118/118_fixtures_unconfirmed_participants.sql digest e3ffb49ed6c57416 …` then `LEDGER_OK want=base`. Anything else: STOP, no release |
| 5a (changed) | after `migrate.ts --target prod` | `npx tsx tools/db/migrate.ts --target prod --status` (read-only) | `0 pending.` |
| 5b (new; the post-migration wrapper preflight row) | after 5a, before P4 promote | `prod-stage.sh ledger <CAND-M> candidate` | `LEDGER CHECK PASS want candidate: live 119/119_draftguru_gate_app_read.sql digest e8692e64e5224fef …` then `LEDGER_OK want=candidate` |
| 5c (optional, recommended) | after 5b | `prod-stage.sh preflight <CAND-M> <next stage>` | `PREFLIGHT_OK`. Proves a GAP-029 stage would now pass. It takes no backup |

What each check compares:
- **Before the migration (row 0):** live names, in `COLLATE "C"` order, must equal the tree's names minus exactly the pending
  set. Rows, last name and names digest are compared with the profile's `RELEASE_BASE_*`. A missing, extra or renamed
  migration is refused and listed.
- **After the migration (row 5b, and every GAP-029 preflight and capture):** live names must equal the tree's names. Rows,
  last name and names digest are compared with `EXPECT_LEDGER_*`. The capture also records name+checksum per row, and the
  restore host requires the restored ledger (names and checksums) to be byte-identical to the capture's `ledger-before.tsv`.

## 6. Rollback

- **Application rollback with 119 applied** (the only supported rollback; 119 has no down path):
  `node deploy/release.mjs rollback --to <the 7d92042f release id> --attended --ledger-head 119_draftguru_gate_app_read.sql --accept-schema-ahead 119_draftguru_gate_app_read.sql`.
  The row must assert the printed line `ledger: the database is 1 migration(s) ahead of the target … accepted`. A missing
  `--ledger-head` prints `ledger: not-checked` and must fail the row. A wrong or missing acknowledgement is refused
  (`mismatch`). A name that differs at the same number (`name-mismatch`), or a database behind the target (`schema-behind`),
  is refused with any acknowledgement. Rehearsed in lifecycle step 6, together with a 118-built application serving on the 119
  schema.
- **Procedural rule (proposed as D-R5):** no GAP-029 production stage runs while the serving release's migration head differs
  from the live ledger head. That lasts until a roll-forward (`rollback --to <CAND-M id> --ledger-head 119_…`, printed `match`),
  a new reviewed release, or an explicit owner decision. The wrapper at `7d92042f` refuses at preflight by design (exit 5,
  step 6). The wrapper at CAND-M would pass, which is the same state as the window between row 5a and P4 (finding F-013,
  INFO). The rule therefore has to be procedural.
- **Data rollback:** unchanged (restore from the verified backup taken by the release; `docs/backup-restore.md`).

## 7. After the release: the pin advance

Once production is at 119, a records commit on `main` moves the profile's release base:
`RELEASE_BASE_LEDGER_ROWS="119"`, `RELEASE_BASE_LEDGER_LAST="119_draftguru_gate_app_read.sql"`,
`RELEASE_BASE_LEDGER_NAMES_DIGEST="e8692e64…"`, `RELEASE_PENDING_MIGRATIONS=""`. `tests/gap029-ops.test.ts` accepts k=0.
Until that commit, `ledger <R> base` correctly refuses on production at 119, and a new migration must list both 119 and the
new one as pending. That is correct while production is at 118 and wrong after. Hence D-R4.

## 8. Owner decisions

| ID | Decision | Options | Recommendation |
|---|---|---|---|
| **D-R1b (execute)** | Re-pin the successor packet to CAND-M (this work's merge revision) instead of CAND5 | (a) CAND-M; (b) keep CAND5 (not releasable: refused by the release tool, §1); (c) a later `main` revision | **(a)**, after the merge and the §4 harnesses |
| **D-R2** | Off-host endpoint nomination (unchanged since 5 Dec) | nominate a host with Q1–Q5 attested; or keep deferring | Unchanged. Still the first blocker for any dated sitting |
| **D-R3** | Sitting date and window | a date after D-R2 qualification; must not collide with ISSUE-350 follow-ups | After D-R2. No date proposed here |
| **D-R4 (new)** | When the profile's release base advances to 119 | (a) records commit the day after the release, in its close-out; (b) with the next migration | **(a)**: keeps `ledger <R> base` meaningful and the next migration's pending set minimal |
| **D-R5 (new)** | Adopt the §6 procedural rule (no GAP-029 stage while the serving release's head differs from the live ledger head) | adopt; adopt with a named owner override; reject | **Adopt**. An override is an explicit, recorded owner decision per occurrence |
