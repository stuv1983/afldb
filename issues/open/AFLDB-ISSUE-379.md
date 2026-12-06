# AFLDB-ISSUE-379 — Runbook (S1, S2, C1, C3 implemented; S3 done under D-379-7; PR #23 deployed to DEV and verified in the Grid Solver UI except Brisbane; C2, D-379-1/S4, F-002 pending)

**Status:** proposed 6 December 2026. **6 December 2026:** the owner decided D-379-2 and directed
S1 and S2 (code and tests only; local commits; no push, no PR). S3, S4 and S5 are not approved.
**6 December 2026, later:** the owner decided C1 and C3 (§1a) and authorised local follow-up
commits, a push and a draft PR; C2 is reported back for a decision (§1a).
**6 December 2026, later still:** the owner approved D-379-6 and then D-379-7 (§1b); S3 ran on
`afldb_test` and `afldb_dev` only. Nothing else here authorises a data write, a deployment or a
production action. The evidence and
findings are in the `issues.md` entry; this file carries the stages and the implementation prompt.

**Review pin:** `origin/main` `f4e6c90905895ba15ff25a55536a180bef0b4680`.

## 1. Owner decisions (D-379-2 decided; the others pending)

| ID | Decision | Recommendation |
|---|---|---|
| D-379-1 | Resolve `Brisbane` draft rows by draft year. 146 rows are 1995 or earlier, 10 are 1996, 266 are 1997 or later. | Bears to 1995, Lions from 1997. The 10 rows of 1996 need an explicit ruling. |
| D-379-2 | Does "drafted" include `pre_draft`, `post_draft` and `training_squad_selection` rows? | No. Count national, rookie, preseason, midseason and mini_draft only. **DECIDED 6 Dec 2026 (owner), see §1a.** |
| D-379-3 | Do Mini-Draft picks count in "National top N"? | Leave excluded (AFLDB-ISSUE-222 D1 stands). |
| D-379-4 | Do the 1981 and 1982 drafts count as "National Draft"? | Leave included (matches Gridley's wording). |
| D-379-5 | Must two draft axes in one cell be satisfied by the same selection? | No. Keep axes independent. |
| D-379-6 | Re-apply the reviewed bridge to `afldb_test`, then `afldb_dev`, with the existing `--link-only` path. | Approve; it is a data write on both databases. **APPROVED 6 Dec 2026 (owner); S3 then blocked, see D-379-7.** |
| D-379-7 | S3 found both deployment children stale: the gate's check 4.2 refuses because people the children withheld as `target_not_registered` are registered now (92 of 92 on `afldb_test`, 92 of 94 on `afldb_dev`). Approve exporting fresh per-target children from the v3 parent (`export_person_bridge.py --resolve-against`, read-only) against each database, validating and reviewing them, and pinning the `afldb_test` child as a new gate lineage (code change), then re-running S3? | Approve; without it about 92 linkable people stay unlinked, and the gate has no override. **APPROVED 6 Dec 2026 (owner); executed, see §1b.** |

## 1a. D-379-2: the owner's decision and how S1 applies it

**Decision (owner, 6 December 2026, verbatim):** "“Drafted” means a verified selection in an
eligible draft. Pre-draft and post-draft signings qualify only for clues whose wording explicitly
includes signings."

**As implemented in S1.** "Verified" is the existing link rule (`link_status_value IN
('unique','resolved')`). "Eligible draft" is the five kinds of the §1 recommendation: national,
rookie, preseason, midseason and mini_draft, carried as a `drafted` flag on the one kind list,
`DRAFT_CATEGORIES` in `src/lib/draft-categories.ts` (exported as `DRAFTED_KINDS`). The existing
`numbered` flag could not be reused: it also marks `training_squad_selection`. The three
"drafted" builders (`drafted_by_club`, `draft_year_between`, `drafted_by_club_never_played`) now
use a positive test, `draft_kind = ANY(DRAFTED_KINDS)`, so a row with no kind no longer counts
(none exists: 0 NULL `draft_kind` on `afldb_dev` and `afldb_test`, read-only, 6 Dec; the column is
nullable in the schema and production was not queried). Each row is tested on its own, so a club,
year or pick number is never combined with a kind taken from another row.

**Clue wording checked against the rule.** No conflict for: "Drafted by club", "Drafted between
years", "Drafted by club, never played there" (restricted by S1); "Recruited from…" (a signing
clue by its wording; unchanged); "Traded X+ times" and the Gridley TRADED, FREE AGENT, ROOKIE,
PICK 1, TOP 5 and TOP 10 mappings (unchanged). "Draft pick between" is unaffected by the signing
rule (signings carry no pick number) and is relabelled "Draft pick between (any draft)".

**Conflicts shown to the owner** (S1 left each exactly as it was; C1 and C3 were then decided
and implemented in a follow-up commit, see below the table; C2 is pending):

| # | Clue | Wording | What it counts today | Conflict with D-379-2 |
|---|---|---|---|---|
| C1 | `draft_type_is` options `pre_draft` and `post_draft` | "Draft type: Pre-Draft selection" / "Post-Draft selection" (`src/search/grid-solver-spec.ts` `GRID_DRAFT_TYPES`) | Pre-Draft and Post-Draft rows, by naming the kind | The clue names the kind explicitly but calls it a draft type and a "selection", not a signing. Owner to say whether the wording is explicit enough or should read, for example, "Pre-Draft signing". |
| C2 | Gridley FATHER SON PICK (`fatherson` → `father_son_selection`, `src/search/gridley-compat.ts:494-504`) | "Selected under the Father-Son rule in the national draft (since 1986)" | Every row of the tracked father–son list: 96 national, 9 rookie and **22 pre-draft** (`data/players/father-son-selections.csv`, column `competition`) | The wording names the national draft; the 22 pre-draft selections (and arguably the 9 rookie) qualify under it. Already recorded in the mapping's comment as left to Gridley's answer keys. Out of S1 scope (the runbook leaves the father–son builders alone). |
| C3 | Training Squad Selection | Not named by the decision | Excluded by S1 from the three "drafted" builders (1 row on `afldb_dev`/`afldb_test`, numbered); still counted by "Draft pick between (any draft)", whose behaviour S1 keeps | The decision does not say whether it is an eligible draft. S1 follows the §1 recommendation (not eligible). Owner to confirm; if it is not a draft, "Draft pick between (any draft)" also counts it today. |

**C1, decided (owner, 6 December 2026, verbatim):** "Rename the explicit options to “Pre-draft
signing” and “Post-draft signing”, preserve their eligibility when explicitly selected, and keep
them excluded from generic drafted clues." Applied: the `GRID_DRAFT_TYPES` labels for `pre_draft`
and `post_draft` read "Pre-draft signing" and "Post-draft signing". The values, the legacy labels
`Pre-Draft` and `Post-Draft`, and the `draft_type_is` predicate are unchanged, so a saved board or
share link answers exactly as before. Only the Grid Solver option changes; the draft pages'
category labels (`DRAFT_CATEGORIES`, "Pre-Draft selection") are not a clue and are untouched.

**C3, decided (owner, 6 December 2026, verbatim):** "Exclude Training Squad Selection from “Draft
pick between (any draft)”." Applied: `draft_pick_between` now keeps only rows whose kind is in
`DRAFTED_KINDS`, the same row-level test as the three "drafted" builders, so "any draft" means any
eligible draft. **This supersedes** the S1 instruction to keep that clue's behaviour (§4 step 3,
"keep the behaviour (any numbered draft)", and the "whose behaviour S1 keeps" wording in the C3
row above) for the Training Squad Selection. `draft_type_is` with `training_squad_selection` still
answers it. Effect: 1 row on `afldb_dev`/`afldb_test` (emulated-link count in `issues.md`).

**C2, pending (owner to decide).** AFLDB's own clue does not say "national draft"; the wording
belongs to Gridley's criterion, so the owner's conditional instruction ("If AFLDB says 'national
draft', require … the National Draft category on the same qualifying selection") does not apply,
and the clue also sits under a recorded decision. Facts:
- AFLDB's own Grid Solver labels (`src/search/grid-solver-spec.ts`): "Father–son selection"
  (`father_son_selection`), "Father of a father–son selection" (`father_son_father`),
  "Father–son selection by club", "Father–son selection, draft years". None names a draft.
- Gridley's wording, stored in `tests/fixtures/gridley/corpus.json` and quoted at
  `src/search/gridley-compat.ts:494`: FATHER SON PICK, "Selected under the Father-Son rule in the
  national draft (since 1986)."; FATHER OF, "Player has had a son selected under the Father-Son
  rule in the national draft (since 1986)." These map to `father_son_selection` and
  `father_son_father`.
- Current behaviour: both builders read `father_son_selections` (not `draft_picks`) and count every
  linked row of the tracked list, `data/players/father-son-selections.csv`: 127 selections, 96
  `national`, 22 `pre-draft`, 9 `rookie` (column `competition`).
- Recorded decisions: AFLDB-ISSUE-221 fix 4 remapped FATHER SON PICK from
  `recruited_via('Father-Son')` to `father_son_selection`, and the mapping comments (ISSUE-118
  §23.29) leave "whether that is wider" to Gridley's answer keys.
- If the owner rules "national only" for the Gridley criterion, the change is a
  `competition = 'national'` test on the same `father_son_selections` row, for `fatherson` and
  presumably `fathersonfather`, and the owner should also say whether AFLDB's own
  "Father–son selection" clues stay as broad as the list.

D-379-3, D-379-4 and D-379-5 stay "no change" (§1); D-379-5 (two axes held to one selection) is
untouched.

## 1b. D-379-7: fresh per-target children and the gate pin (review packet)

**Decision (owner, 6 December 2026, verbatim):** "I approve D-379-7. Generate fresh target-specific
bridge files from the reviewed v3 parent using the read-only export_person_bridge.py
--resolve-against path. I authorise the narrow gate change needed to pin the new afldb_test
lineage and, once the exact artefacts and gate change pass review, the S3 re-link on afldb_test
first and afldb_dev second." D-379-1, S4, C2 and production stay outside it.

**Targets (read-only, 6 Dec 2026 05:1xZ, streamanator):** one cluster (system identifier
`7673872117032104869`, PostgreSQL 16.15, port 5432). `afldb_test` (oid 45428, migration ledger 110)
and `afldb_dev` (oid 202860, ledger 118) each hold 5,057 persons, 6,810 picks (0 manual), 5 linked
picks and 5 linked persons (all `resolved` by the explicit-decision ledger), 13,367 registered
AFL Tables identities, 13,365 players, and every `external_identities(draftguru)` note is
`stage_a_snapshot=annual-html-20260826`. DraftGuru batches: `afldb_test` 5 (latest 3059, the
6 Dec `DryRunComplete` row), `afldb_dev` 4 (latest 20). No running batch on either.

**Artefacts** (exported by `export_person_bridge.py --resolve-against afldb_test|dev --parent
…-v3.json`, exit 0 each, 05:15:17Z; read-only connection; no DSN in argv or output):

| File | SHA-256 | bridges | withheld |
|---|---|---|---|
| parent `data/reference/draftguru-person-bridge-20260918-v3.json` (unchanged) | `1f7413a2ad96e7d026cc521acfdeba3de9cab7066794de99002c9b5928e6e21b` | 3,562 | 1,495 |
| **new** `data/reference/draftguru-person-bridge-20260918-v3-r20261206.afldb_test.json` (`target: afldb_test`) | `94231b403ad2b9e539b361d6df0c16ee0aa6a8bfc99627e1679b022b00720b86` | 3,562 | 1,495 |
| **new** `data/reference/draftguru-person-bridge-20260918-v3-r20261206.afldb_dev.json` (`target: dev`) | `fda204ffac74628542717968d7e45146114472dd930b7ed8bab08d6116217e92` | 3,562 | 1,495 |
| stale `…-v3.afldb_test.json` (kept, still pinned as lineage `v3`) | `94aeac74422bea17dbb14913d480055991db4ac79546a2860383e669b5bbdac4` | 3,470 | 1,587 |
| stale `…-v2.afldb_dev.json` (kept; v2 parent) | `a9652e4a6ca96ced32d64d36cb0a3a1b6cdf1e2591927e628753b399c6647c95` | 3,468 | 1,589 |

- **Withheld in both new children:** 1,493 `U-no-href` and 2 `different_person_wrong_href` (Craig
  Somerville, David Sullivan: the Phase 3 rejections), exactly the parent's own 1,495. **0
  `target_not_registered`, 0 `target_ambiguous`.** Registration measured: 13,367 on each.
- **Against the stale `afldb_test` child:** +92 mappings, exactly its 92 `target_not_registered`
  persons (now registered: the first five are Aidan Schubert, Alex Van Wyk, Angus Anderson, Archie
  Ludowyke, Balyn O'Brien); 0 removed, 0 re-targeted.
- **Against the stale `afldb_dev` child:** +94 = the same 92 plus the two v3 parent-evidence
  corrections (`dean_laidley/1` → `players/D/Dani_Laidley.html`, `matthew_capuano/1` →
  `players/M/Mathew_Capuano.html`; the v2 parent named the unregistered `Dean_Laidley` /
  `Matthew_Capuano` paths); 0 removed, 0 re-targeted.
- The two new children carry byte-identical `bridges[]` and `withheld[]`; they differ only in
  `target`. No AFL Tables identity is claimed twice. Both are ASCII, LF, canonical, and carry no
  DSN, credential or absolute path.

**Validation (DB-free unless stated):**
- Child comparison (a throwaway script, not committed): every check passed: kind, target label,
  `parent_sha256` = v3 parent, provenance verbatim, counts, exact partition of 5,057, parent
  containment, withheld carried verbatim, sort order, diff vs stale as above, hygiene.
- `import_draftguru.py --link-only --validate-only --label annual-html-20260826 --no-seed`: exit 0
  for each child.
- `validate_person_bridge_child_v3.py --child <new test child> --expect-sha256 94231b40…`
  (informational): 41 checks pass. The 5 failures are the v3 validator's pinned ISSUE-224
  transition, which a fresh child must not match: 3.4 (pinned 3,470/1,587), 5.4, 5.9 and 5.12 (the
  92 deferred rollover persons it expects still unregistered) and 6.1 (pinned registration
  count 13,275 vs 13,367 now). That validator is not changed.
- **Read-only gate plans** (`plan --link-only --label annual-html-20260826 --lineage v3-r20261206`,
  before any dry run, nothing written), both **`PLAN: OK`**, check 4.2 passing: persons newly
  linked 3,559, picks link changes 5,208, identities link changes 3,559; 0 unexpected,
  dropped, relinked or non-link changes; after the import 3,564 linked persons and 5,213 linked
  picks. Identical on both: `after_state_sha256` `a186c592…`, `picks_after_sha256` `a56ca83d…`,
  `newly_linked_sha256` `d4a65f47…`, `changes_sha256` `35de2fb8…`. `baseline_sha256`:
  `afldb_test` `3bf3cfcd…`, `afldb_dev` `1a830cf9…`. (3,559 = 3,562 bridges minus 3 persons the
  explicit-decision ledger already decides; the 6 Dec v3 dry run modelled 3,467 = 3,470 − 3.)

**Gate change (`tools/rebuild/draftguru/bridge_import_gate.py`):** one new `LINEAGES` entry,
`v3-r20261206`: the unchanged v3 parent and its pin, with the new `afldb_test` child, its SHA-256
and its full count set (3,562 / 1,495 / 1,493 `U-no-href` / 0 `target_not_registered` / 0
`target_ambiguous` / 2 wrong-href). `v2` stays the default; `v2` and `v3` are unchanged; `TARGETS`
is unchanged; check 4.2 is unchanged. `refuse_test_child_under` enumerates `LINEAGES`, so the new
test child joins the DEV deny set. A DEV child stays unpinned and explicit (`--bridge` and
`--expect-child-sha256`).
**Contract** (`tests/python/draftguru_import_gate_contract.py`, new section 10c, checks
10.20–10.28, literals not read from the tool): the lineage set only grew; the new pair resolves
correctly and DEV keeps no pinned child; the committed child passes `load_child` with the pinned
counts and every mapping is the parent's; the stale v3 child cannot satisfy the new pin; the new
test child is denied under `--target dev` by bytes; the new DEV child is not denied, loads under
`dev` and matches the test child's mappings, and is refused as an `afldb_test` child; `main()`
resolves both targets and stops at the connection stub. **Result (streamanator, Python 3.12.3):
149/149 on the change; 140/140 on the unmodified head `7b7c95ae`** (with the Stage A snapshot
linked read-only into the disposable workspace; without it, the existing check 9.6 fails in both
trees on "snapshot directory not found", an environment gap). Also passing on the change:
`draftguru_link_only_contract` 123, `draftguru_reviewed_pin_contract` 41,
`draftguru_child_validation_v3_contract` and `draftguru_import_atomicity_contract` (exit 0).
Check 4.2's refusal on a stale child stays proven by the existing case 3.3.

**Execution plan (per target, `afldb_test` first, in this order; the `tools/rebuild/draftguru/README.md`
operator sequence):** (1) `import_draftguru.py --link-only --validate-only`; (2) `--dry-run`
(rolls back; leaves one `failed` `DryRunComplete` row); (3) the authoritative read-only `plan`
(after the dry run, so `import_batches_before` is the value verify uses); (4) the real
`--link-only` import, only on `PLAN: OK`; (5) two independent `verify` runs with the plan's own
printed hashes and identical `summary_sha256`; (6) read-only counts and the linked-data
regression test. **Stop** on any refusal, or if the applied counts differ from 3,559 persons /
5,208 picks / 3,559 identities (totals 3,564 / 5,213). `current_database()` is asserted before every
write step; DSNs are passed through the environment only.

**Review (independent `afldb-reviewer`, 6 Dec 2026, read-only): `REVIEW: PASS`, conditional on
F-001; no CRIT or HIGH.** It checked the gate change (purely additive; no guard weakened; the
`observed.get(key, 0)` count handling makes the pinned zeros effective), the artefacts against the
packet (headers, counts, samples: Schubert, Laidley, Capuano, Somerville, Sullivan), the transcripts
against the pinned literals, the driver and the arithmetic. It computed no hash itself; every hash
was cross-checked between documents. Findings and what was done:
- **F-001 (MED):** the commit accepted any `PLAN: OK`, and the stop condition above could only fire
  after the write. **Applied:** before the import, the driver now aborts unless the authoritative
  plan reproduces the reviewed `after_state` / `picks_after` / `newly_linked` / `changes` /
  `baseline` hashes, `import_batches_before` (test 6, DEV 5: planonly + the dry-run row) and
  3,559 / 5,208 / 3,559. The stop condition is therefore checked before the write.
- **F-002 (MED, disclosure):** `.env` on streamanator defines no `AFLDB_DEV_DATABASE_URL`, so the
  DEV **gate** reads `afldb_dev` through the owner DSN (`AFLDB_OWNER_DATABASE_URL`), against the
  README's "never the owner DSN" rule for that variable. The gate forces
  `default_transaction_read_only=on`, uses a SELECT-only cursor and always rolls back, so this
  carries no write risk. **Disclosed here for the owner to accept;** the driver now only defaults
  the variable when it is unset. The importer always used `afldb_import`.
- **F-003 (LOW):** run `draft-linkage.test.ts` with `AFLDB_DRAFTGURU_BRIDGE` set to the new child.
  **Applied.**
- **F-004 (LOW):** assert the reviewed gate (`c61eb5fb…`) and importer (`fa56694e…`) bytes.
  **Applied.**
- **F-005 (LOW):** check 10.23b, the count pin alone refuses the stale child; check 10.26 now
  asserts the label in the message. **Applied: contract 150/150.**
- **F-006 (LOW):** psycopg errors from the target assertion are suppressed (it still fails closed).
  **Applied.**
- **F-007/F-008 (INFO):** commit the children with the gate change (done); the README has no
  `--lineage` text (a gap that predates this change, not addressed); 4.2 is vacuous for a child
  with no `target_not_registered` row, and 4.1 covers the reverse drift.

**Execution (6 Dec 2026, 05:25–05:27Z, workspace `/mnt/ssd/afldb-i379-d3797-20261206`, code =
`7b7c95ae` plus this change; gate `c61eb5fb…`, importer `fa56694e…`):**

| Step | `afldb_test` | `afldb_dev` |
|---|---|---|
| validate-only | exit 0 | exit 0 |
| dry run | exit 0; would update 3,559 / 5,208 / 3,559; batch **3060** `failed` `DryRunComplete` | exit 0; same counts; batch **176** `DryRunComplete` |
| authoritative plan | `PLAN: OK`, **reproduces the reviewed plan** (batches before 6) | `PLAN: OK`, **reproduces the reviewed plan** (batches before 5) |
| `--link-only` import | exit 0; **batch 3061 `completed`**; updated 3,559 persons, 5,208 picks, 3,559 identities | exit 0; **batch 177 `completed`**; same counts |
| verify ×2 | `VERIFY: OK` ×2, `summary_sha256` `cffd9e73…` identical | `VERIFY: OK` ×2, `summary_sha256` `4de0633b…` identical |

**Before → after (each database):** linked persons 5 → **3,564** (3,559 bridge `unique` + 5
`resolved`); linked picks 5 → **5,213** (5,208 `unique` + 5 `resolved`; 1,597 `unmatched`);
draftguru identities `unique` 0 → 3,559, `unmatched` 5,052 → 1,493, `resolved` 5. Stage A label
unchanged (`annual-html-20260826` on all 5,057). No running batch. Pick capability 76.55%.

**Regression (`afldb_test`, read-only):** `tests/integration/draft-linkage.test.ts` with
`AFLDB_DRAFTGURU_BRIDGE` = the new child: **11/11 passed**. `tests/integration/grid-solver.test.ts`
(whose real-club case failed earlier only because links were missing) was **not** run against
`afldb_test`: it seeds and deletes fixtures, and `afldb_test` is at migration ledger 110 while that
suite was validated at 118.

**S5 on DEV's stored links** (read-only, `afldb_app`, production compiler `axisPlayerIds` /
`solveCellSummary` from PR #23; a throwaway script, not committed). DEV's web app still serves
`7d92042f`, which has the old predicates, so the site shows the "main" column until PR #23 is
deployed to DEV.

| Case | Expected | PR #23 compiler | `main` `f4e6c909` compiler (control) |
|---|---|---|---|
| Fraser: National pick 1 / Drafted by Collingwood | yes / yes | yes / yes | yes / yes |
| Fraser: Drafted by Gold Coast (2010 pre-draft) | no | **no** | yes |
| Fraser: National pick 1 × Played for Gold Coast | in cell | in cell (4 eligible) | in cell |
| Scully: National pick 1 / Drafted by Melbourne | yes / yes | yes / yes | yes / yes |
| Scully: Drafted by GWS (2011 pre-draft) / Hawthorn (2018 trade) | no / no | **no** / no | yes / no |
| McCartin: National pick 1 / Drafted by St Kilda | yes / yes | yes / yes | yes / yes |
| McCartin: Drafted by Sydney (2021 post-draft SSP) | no | **no** | yes |
| McCartin: Drafted by Sydney × National pick 1 | not in cell | not in cell (2 eligible) | in cell (3) |
| Brennan: National pick 1–3 / Drafted by Gold Coast (2010 pre-draft) | yes / no | yes / **no** | yes / yes |
| Brennan: Drafted by Brisbane Lions / Bears | Lions yes after S4 | **no / no** | no / no |
| Leslie: National pick 1 | yes | yes | yes |
| Leslie: Drafted by Brisbane Bears / Lions | Bears yes after S4 | **no / no** | no / no |

PR #23: every expected case matches (0 mismatches). `main`: 7 mismatches, all the finding-3
signings. Brennan's 2002 National pick 3 and Leslie's 1986 National pick 1 are linked but stored
with `club_name_raw = 'Brisbane'` and `club_id` NULL. All 422 `Brisbane` rows (323 now linked)
have no club, so "Drafted by Brisbane Lions" and "Drafted by Brisbane Bears" each match **0**
players until S4 (D-379-1). Other sizes: National pick 1 = 42, Drafted by Collingwood = 243 (253
under `main`). Before the import the same script found 0 for every positive case (5 linked picks).

**Evidence (not committed):** streamanator `/mnt/ssd/afldb-i379-d3797-20261206/` (`evidence/`,
`relink-test/`, `relink-dev/`, driver scripts), copied to `D:\tmp\afldb-i379-d3797-20261206\`.
No DSN or password appears in any argv, transcript or committed file (scan: only the contract's
synthetic `u:pw@h` DSNs).

## 1c. DEV deployment of PR #23 and Grid Solver UI verification (6 Dec 2026)

**Approval (owner, verbatim):** "I authorise deploying draft PR #23 head ff264649 to DEV only, using the
repository's documented DEV deployment process, and verifying it through the Grid Solver UI. This approval
covers the normal DEV build, activation and service steps in that process. It does not approve merging the
PR, production access, database migrations or further data writes." The gate deploys only a pin published
on the target branch's upstream and needs any new branch approved separately; the owner then approved the
ref-only DEV branch `dev-issue-379` (at the serving `7d92042f`, upstream `origin/claude/issue-379-grid-draft`)
and, for the UI check, an owner sign-in in a headed Playwright MCP window (a one-off exception to §15's
"no browser MCP" line).

**Before (read-only, 16:3x AEDT):** `git ls-remote`: `refs/pull/23/head` = `refs/heads/claude/issue-379-grid-draft`
= `ff2646497d0fc7b48380ee9427441dc73b2a5026`. Host `streamanator`, `~/projects/afldb` on `dev-v2-main`
(upstream `origin/main`) at `7d92042fd11010eaa20966e2f49ae7a93e286568`, BUILD_ID `QLj8i5VnhcmZ7ZGCbLHMx`,
MainPID 2072 (since 4 Dec 03:02 AEDT), `/api/health` ok. `7d92042f` is an ancestor of the pin; between them
0 migration files and 0 package files change (ledger 118 → 118, no database change). The pin also carries
`main`'s changes since `7d92042f` (to `f4e6c909`: 47 non-documentation files, including
`deploy/server-cluster.mjs`).

**Preparation** (workspace `/mnt/ssd/afldb/workspaces/i379-dev-deploy-20261206`, ISSUE-336 procedure):
- Verified backup `backup-20261206T054257Z`: one read-only `pg_dump` of `afldb_dev` as `afldb_backup`
  (live counts read 05:43:10Z; dump sha256 `6f3869cd…`), restored on a new isolated cluster (127.0.0.1:61579)
  into `afldb_v2_devbk20261206054257_test`: 19/19 table counts and the ledger (118) identical, migrate
  re-run "Nothing to apply", `BACKUP-VERIFIED`. The cluster is stopped. Two harness faults came first,
  neither touching DEV: a cross-device `git clone --local` (fixed with `--no-hardlinks`) and a fresh
  cluster without roles (fixed with `isolated-pg roles`).
- Rollback artifact of the serving build: `dev-app-QLj8i5VnhcmZ7ZGCbLHMx.tar`, sha256 `fc83bc6d…`, 21,133
  entries, 880 MB, 0 `.env` members, archived BUILD_ID `QLj8i5VnhcmZ7ZGCbLHMx`.
- Ref-only branch `dev-issue-379` created at `7d92042f` with its upstream; HEAD stayed on `dev-v2-main`.

**Deploy** (`deploy/sync-dev.ps1 -RemoteRef dev-issue-379 -ExpectedBranch dev-issue-379 -ExpectedUpstream
origin/claude/issue-379-grid-draft -ExpectedRevision ff264649… -ExpectedLedgerBefore 118 -ExpectedLedgerAfter 118
-BackupDir … -ArtifactArchive … -ApprovalWindowStart 2026-12-06T16:50+11:00 -ApprovalWindowEnd 2026-12-06T23:59+11:00`):
- `-Phase assess`: exit 0, **READY**, every check PASS (record
  `/mnt/ssd/afldb/records/deploy-preflight/20261206T055226Z-streamanator-7d92042fd110-assess-1674689.txt`).
- `-Phase execute`: exit 0 (record `…/20261206T055247Z-streamanator-7d92042fd110-execute-1678060.txt`).
  Fast-forward to the pin; `npm ci`; `db:migrate` "Nothing to apply", parity 118/118; build BUILD_ID
  **`V1cpEtZsF8z228qLDZLAg`**; respawn through `Restart=always` (no sudo), MainPID 2072 → 1690199; health ready
  after 3 s; preserved state PASS (local `main` `242fa276`, stashes, untracked files and `.env` digest unchanged).
- **After:** `dev-issue-379` at `ff2646497d0fc7b48380ee9427441dc73b2a5026`; `x-afldb-build: V1cpEtZsF8z228qLDZLAg`
  on workers 1–4; `/api/health` `{"status":"ok","database":"ok"}`. **No rollback was needed.**

**Rollback (not used):** the database is unchanged, so rollback is application-only. Documented route: re-run
`sync-dev.ps1 -Phase execute -RemoteRef dev-v2-main -ExpectedBranch dev-v2-main -ExpectedUpstream origin/main
-ExpectedRevision 7d92042fd11010eaa20966e2f49ae7a93e286568 -ExpectedLedgerBefore 118 -ExpectedLedgerAfter 118`
with a fresh verified backup, an artifact of the then-serving build and a new approval window (assess first). The
gate switches back to `dev-v2-main` (still at `7d92042f`), rebuilds and respawns. The archived `QLj8i5Vn…` build
above is the recovery copy of the replaced bundle. Delete `dev-issue-379` only with owner approval.

**Grid Solver UI** (`http://10.0.40.100:8090`, owner signed in as super admin in a headed Playwright window;
DEV's `grid_solver.audience` is `super_admin`, set 15 Sep, so a beta claim alone redirects to `/admin/login`).
Every board was built through the form (Category, Question, parameters, **Solve**). Every drill-down page was
read (25 rows a page) and the rows listed equalled the cell's eligible count in every cell. Each page carried
`x-afldb-build: V1cpEtZsF8z228qLDZLAg`. Browser console: 0 errors, 0 warnings. Screenshots:
`D:\tmp\afldb-i379-dev-deploy-20261206\ui\` (`B1-fraser.png` … `B4-brisbane.png`, `labels-draft-type.png`).
- **Labels:** the Question list includes "Draft pick between (any draft)" and "National Draft pick between";
  Draft type offers "Pre-draft signing" and "Post-draft signing". Axis headers read "Draft type (Pre-draft
  signing)", "Draft type (Post-draft signing)", "National Draft pick between (1, 1)" and "Draft pick between (any
  draft) (1, 3)".

| Board, cell (row × column) | Eligible | Target found | Expected | Result |
|---|---|---|---|---|
| B1: National Draft pick between (1, 1) × Drafted by club (Collingwood) | 1 | Josh Fraser (`/players/josh-fraser-7868`) | in | PASS |
| B1: National Draft pick between (1, 1) × Drafted by club (Gold Coast) | 2 | — | out | PASS |
| B1: Played for club (Gold Coast) × Drafted by club (Gold Coast) | 88 | — | out | PASS |
| B1: Played for club (Collingwood) × Drafted by club (Collingwood) | 215 | Josh Fraser | in | PASS |
| B1: Played for club (Gold Coast) × Draft type (Pre-draft signing) — **explicit signing clue** | 38 | Josh Fraser | in | PASS |
| B1: National Draft pick between (1, 1) × Draft type (Pre-draft signing) | 3 | Josh Fraser | in | PASS |
| B2: National Draft pick between (1, 1) × Drafted by club (Melbourne) | 4 | Tom Scully (`/players/tom-scully-12659`) | in | PASS |
| B2: National Draft pick between (1, 1) × Drafted by club (Greater Western Sydney) | 4 | — | out | PASS |
| B2: Played for club (GWS) × Drafted by club (GWS) | 87 | — | out | PASS |
| B2: Played for club (Melbourne) × Drafted by club (Melbourne) | 203 | Tom Scully | in | PASS |
| B2: Played for club (GWS) × Draft type (Pre-draft signing) — **explicit signing clue** | 27 | Tom Scully | in | PASS |
| B3: National Draft pick between (1, 1) × Drafted by club (St Kilda) | 3 | Paddy McCartin (`/players/paddy-mccartin-10175`) | in | PASS |
| B3: National Draft pick between (1, 1) × Drafted by club (Sydney) | 2 | — | out | PASS |
| B3: Played for club (Sydney) × Drafted by club (Sydney) | 188 | Paddy McCartin absent (Tom McCartin, 12604, present: a Sydney draftee) | Paddy out | PASS |
| B3: Played for club (St Kilda) × Drafted by club (St Kilda) | 216 | Paddy McCartin | in | PASS |
| B3: Played for club (Sydney) × Draft type (Post-draft signing) — **explicit signing clue** | 8 | Paddy McCartin | in | PASS |
| B4: National Draft pick between (1, 3) × Drafted by club (Brisbane Lions) | No data ("the column question matches any player here") | — | Brennan in after S4 | **known failure (S4)** |
| B4: National Draft pick between (1, 3) × Drafted by club (Brisbane Bears) | No data (same) | — | Leslie in after S4 | **known failure (S4)** |
| B4: Played for club (Brisbane Lions) × Drafted by club (Brisbane Lions) | No data | — | after S4 | known failure (S4) |
| B4: Played for club (Brisbane Bears) × Drafted by club (Brisbane Bears) | No data | — | after S4 | known failure (S4) |
| B4: National Draft pick between (1, 3) × Draft pick between (any draft) (1, 3) | 123 | Jared Brennan (`/players/jared-brennan-6784`), Martin Leslie (`/players/martin-leslie-9175`) | in | PASS |

The runner first scored the B3 Sydney cell a FAIL because its name pattern (`McCartin$`) also matched Tom
McCartin; by player id, Paddy McCartin is absent, as expected. All other expectations matched. The Brisbane
cases stay failing until S4 (D-379-1).

## 1d. F-002 (open for owner review)

During S3 (§1b) the read-only DEV **gate** steps (`bridge_import_gate.py plan` / `verify --target dev`) read
`afldb_dev` through the **owner login** (`AFLDB_OWNER_DATABASE_URL`), because DEV's `.env` defines no
`AFLDB_DEV_DATABASE_URL`. Each gate session ran `default_transaction_read_only=on` with a SELECT-only cursor and
an unconditional rollback. The **import** itself used the import role (`afldb_import`, `AFLDB_IMPORT_DATABASE_URL`).
- **Documented login for future DEV gate checks:** `AFLDB_DEV_DATABASE_URL`, logging in as **`afldb_app`**, path exactly
  `/afldb_dev`, never the owner or import DSN (`.env.example:80-85`; `tools/rebuild/draftguru/README.md:999-1007`;
  `tools/rebuild/draftguru/bridge_import_gate.py:150-161`; `docs/deployment.md:1675`). The operator adds it to DEV's
  `.env` before the next `--target dev` gate run.
- **Not verified:** whether `afldb_app` can SELECT every table the gate reads (app read is fail-closed). Prove that
  on the next gate run before relying on it. **Do not repeat the owner-login workaround.**
- Separate and by design: `sync-dev.ps1`'s own deploy gate checks database identity and the ledger through
  `AFLDB_OWNER_DATABASE_URL` (its `-DsnName` default, read-only session). That is the documented deploy route, not F-002.

## 1e. D-379-1: the 10 `Brisbane` rows of 1996 (read-only review for S4)

**Rows (`afldb_dev`, read-only, 6 Dec):** all `club_name_raw = 'Brisbane'`, `club_id` NULL, linked `unique`.

| `draft_picks.id` | Player | DraftGuru row | Kind / signing |
|---|---|---|---|
| 1978 | Rory Hilton | `years/1996#88` | national, pick 3 |
| 2001 | Tim Notting | `years/1996#111` | national, pick 26 |
| 1933–1940 | Scott Bamford, John Barker, Brad Boyd, Nick Carter, Shane Clayton, Simon Hawking, Chris Johnson, Jarrod Molloy | `years/1996#43`–`#50` | `pre_draft`, "Foundation (Brisbane)" |

**Sources** (opened 6 Dec 2026; Trove was unreachable, so no 1996 newspaper text was read):
- Lions club history, P. Blucher, "Moments of change: the merger" (https://www.lions.com.au/news/1085776/moments-of-change-the-merger),
  quotes checked verbatim: "A company named 'Brisbane Bears-Fitzroy Football Club' was to be formed, trading as the
  Brisbane Lions"; "The new club would take eight Fitzroy players from the 1996 list and would declare their playing list
  on 18 October - seven days prior to the 1996 AFL National Draft on 25 October"; "The new club would not participate in
  the 1996 National Draft or the 1997 Pre-Season Draft in February." No mention of Hilton, Notting or compensation picks.
- https://www.lions.com.au/news/14635/merge-day-20-years-on (merger 4 July 1996; launched 1 November 1996; first season 1997);
  https://www.afl.com.au/news/118403/the-brisbane-lions-an-overview (merger approved 4 July 1996).
- https://en.wikipedia.org/wiki/1996_AFL_draft: picks 3 (Rory Hilton) and 26 (Tim Notting) listed under "Brisbane Lions"
  (rows confirmed verbatim: "3 | Rory Hilton | Murray (U18) | Brisbane Lions", "26 | Tim Notting | Ballarat (U18) | Brisbane
  Lions"); a section "Brisbane Lions pre-draft selections". The first research pass read the picks as Fitzroy's compensation
  for Matthew Primus; the verbatim re-check did not reach that text. **Uncited.**
- AFL Tables: https://afltables.com/afl/stats/players/R/Rory_Hilton.html (Lions 1998, then Richmond),
  …/T/Tim_Notting.html (Lions 1998–2009), …/S/Scott_Bamford.html, …/J/John_Barker.html, …/B/Brad_Boyd.html,
  …/N/Nick_Carter.html, …/S/Shane_Clayton.html, …/S/Simon_Hawking.html (Fitzroy 1993–96, no senior game after),
  …/C/Chris_Johnson0.html, …/J/Jarrod_Molloy.html: all eight played for Fitzroy up to 1996 and **none for the Bears**.
- DraftGuru https://www.draftguru.com.au/years/1996 (rows above; no merger note).

**Recommendation (row by row; the owner decides):**

| Row | Recommendation | Confidence | Why |
|---|---|---|---|
| 1933–1940 (8 Foundation rows) | **Brisbane Lions** | settled | Fitzroy players taken by the merged club under the merger terms ("take eight Fitzroy players", list declared 18 Oct 1996). None played for the Bears; each played for the Lions from 1997 except Hawking, who played no senior game after 1996. They are `pre_draft` signings, so under D-379-2 they affect only clues that include signings, never "Drafted by club". |
| 1978 Hilton (pick 3) | **Brisbane Lions** | probable, **flagged** | Selected on 25 Oct 1996, after the merged company existed (4 July) and after its list was declared (18 Oct). No source has a Bears-only entity making the pick. But the club history says the new club "would not participate in the 1996 National Draft", and the explanation that reconciles the two (Fitzroy's Primus compensation) is uncited Wikipedia. |
| 2001 Notting (pick 26) | **Brisbane Lions** | probable, **flagged** | Same as Hilton. |

**What would settle rows 1978 and 2001:** a 26 October 1996 draft report (The Age, Herald Sun or Courier-Mail) naming the
selecting club and the Primus compensation, or the AFL's own 1996 draft register. On the evidence read, neither row
supports a Bears attribution. The open question is the mechanism, not the club. **Nothing was changed.** The S4 repair stays
read-only until D-379-1 is decided and S4 is separately approved.

## 2. Stages

| Stage | Work | Needs |
|---|---|---|
| S1 | Solver code: restrict the three "drafted" builders to draft kinds; make `draft_pick_between` honest about spanning kinds. Tests. **Done locally 6 Dec (see `issues.md`). Follow-up 6 Dec: C1 relabels the Pre-/Post-Draft options as signings; C3 limits `draft_pick_between` to eligible drafts. Not deployed.** | D-379-2, C1, C3 (decided); C2 pending |
| S2 | Rebuild gate: a rebuild without `--draftguru-bridge` must say so loudly and must not read as a linked database. **Done locally 6 Dec: a warning in the stage line, the header and after "Rebuild complete."; default and counts unchanged.** | none |
| S3 | Re-link `afldb_test`, then `afldb_dev` (`--link-only`, label `annual-html-20260826`, the snapshot both databases now hold). **6 Dec: attempted on `afldb_test`; plan REFUSED (4.2, stale child) before any linkage write; `afldb_dev` plan (read-only) refused the same way. Nothing linked. Re-run under D-379-7 with fresh children: both linked (3,564 persons, 5,213 picks each), verified; see §1b.** | D-379-6, D-379-7 (approved) |
| S4 | Brisbane club resolution: contract rule, importer, and a repair of stored rows. Operator-run data change. | D-379-1 |
| S5 | DEV verification of the named reproductions on really linked data, then closure. **6 Dec: Fraser, Scully, McCartin and every National-pick case pass on DEV's stored links (PR #23 compiler); Brennan and Leslie still match no Brisbane club (S4). Closure waits for S4, C2 and the deployment of PR #23 to DEV.** **6 Dec, later: PR #23 (`ff264649`) deployed to DEV (BUILD_ID `V1cpEtZsF8z228qLDZLAg`) and verified through the Grid Solver UI: every Fraser, Scully, McCartin, signing and pick-range case passes; the Brisbane cases still fail pending S4 (§1c).** | S1, S3, S4 |

S4 touches production data eventually and needs its own approval packet. AFLDB-ISSUE-348's sealed
load is separate; before it runs, confirm that it preserves the bridge links.

## 3. Reproductions to carry into tests

| Case | Expected after the fix |
|---|---|
| Josh Fraser: 1999 National pick 1 (Collingwood); 2010 `pre_draft` Uncontracted (Gold Coast) | National pick 1: yes. Drafted by Collingwood: yes. Drafted by Gold Coast: no. |
| Tom Scully: 2009 National pick 1 (Melbourne); 2011 `pre_draft` Uncontracted (GWS) | Drafted by Melbourne: yes. Drafted by GWS: no. |
| Paddy McCartin: 2014 National pick 1 (St Kilda); 2021 `post_draft` SSP (Sydney) | Drafted by St Kilda: yes. Drafted by Sydney: no. |
| Jared Brennan: 2002 National pick 3 (`Brisbane`) | Drafted by Brisbane Lions: yes (after S4). |
| Martin Leslie: 1986 National pick 1 (`Brisbane`) | Drafted by Brisbane Bears: yes (after S4). |
| A Rookie Draft pick 1 and a Pre-Season Draft pick 1 | National pick 1: no. |

## 4. Implementation prompt (Opus, fresh session)

```text
Implement AFLDB-ISSUE-379 stages S1 and S2 only. Model: Opus, high effort. Work in the worktree
D:\dev\afldb-i379 (branch claude/issue-379-grid-draft, based on origin/main f4e6c909). Do not
touch D:\dev\afldb, PR #22, production, or the release work.

Read first, and only these:
- CLAUDE.md.
- The AFLDB-ISSUE-379 entry in issues.md (search for the heading; do not read the ledger).
- issues/open/AFLDB-ISSUE-379.md (the runbook; section 1 decisions, section 3 cases).
- src/db/queries/grid-solver.ts lines 285-289 (notAListMove) and 1333-1400, 1525-1530.
- src/search/grid-solver-spec.ts lines 97-160 and 477-510.
- tests/grid-solver-spec.test.ts and the draft cases in tests/integration/grid-solver.test.ts.

Before any edit, check the runbook's decision table. If D-379-2 is not recorded as decided, stop
and ask the owner; do not assume the recommendation. Do not start S3, S4 or S5. They are data
writes that need separate owner approval. Treat D-379-3, D-379-4 and D-379-5 as "no change"
unless the runbook records otherwise.

S1, solver code (assuming D-379-2 = "drafted means a draft selection"):
1. In src/db/queries/grid-solver.ts replace the negative test notAListMove with a positive one:
   a row is a draft selection when draft_kind is one of national, rookie, preseason, midseason,
   mini_draft. Use it in drafted_by_club, draft_year_between and drafted_by_club_never_played.
   Check first whether any draft_picks row can have a NULL draft_kind (the old IS DISTINCT FROM
   kept such rows). If one can, report it and ask before dropping it.
2. Take the list of numbered draft kinds from one place. src/lib/draft-categories.ts already
   marks numbered, primary categories; reuse it or state why not. Do not add a second list.
3. [Superseded for the Training Squad Selection by C3, 6 Dec 2026: see §1a.]
   draft_pick_between: keep the behaviour (any numbered draft) but make the label say so, for
   example "Draft pick between (any draft)", and update its comment. Do not change
   national_draft_pick_between or the Gridley mappings in src/search/gridley-compat.ts.
4. Leave draft_type_is, recruited_via, traded_min_times and the father-son builders alone.
5. Update the comments above the draft builders so they describe the new rule.

S1, tests (extend existing suites; no new test file):
- tests/grid-solver-spec.test.ts: the label change, and any DB-free pin on the kind list.
- tests/integration/grid-solver.test.ts: seed fixture rows shaped like the runbook's section 3
  cases (a national pick 1 for club A plus a pre_draft Uncontracted row for club B; a national
  pick 1 plus a post_draft SSP row; a rookie pick 1; a preseason pick 1). Assert drafted_by_club
  includes club A and excludes club B, draft_year_between ignores the pre_draft and post_draft
  years, drafted_by_club_never_played follows the same rule, and national pick 1 excludes the
  rookie and preseason picks. Use the suite's own fixtures and cleanup; do not depend on real
  linked rows, because afldb_test has 5 of 6,810 picks linked. This suite writes to the test
  database: it runs only against a database whose name ends in _test.

S2, rebuild gate:
- In tools/db/rebuild-test.ts, when the draftguru stage runs without --draftguru-bridge, print a
  clear warning in the stage output and in the final summary that draft picks are unlinked and
  that Grid Solver draft builders will be near-empty. Do not change the default behaviour, the
  FINAL VALIDATION expectations or any count. Extend the existing rebuild test that covers
  draftguruImportArgv / finalValidationSql. If a refusal looks better than a warning, propose it
  and stop; that is an owner decision.

Rules:
- Shell, Git, SQL, SSH and test commands are user-executed unless the owner authorises you in
  this session (CLAUDE.md sections 9 and 12). Give the smallest exact command and wait.
- Verification order: npx vitest run tests/grid-solver-spec.test.ts; then on streamanator in a
  disposable workspace against a _test database, npx vitest run
  tests/integration/grid-solver.test.ts; then npm run typecheck. No full suite, no build.
- Check the Gridley corpus does not regress: npx vitest run tests/gridley-compat.test.ts.
- Smallest correct change. No refactors, no dependency changes, no unrelated fixes.
- PARSER_VERSION and NL search are out of scope. If an NL plan compiles to one of the changed
  builders, report it; do not change NL behaviour without asking.
- When done: update the AFLDB-ISSUE-379 entry in issues.md, its section and row in
  IssuesIndex.md, the runbook's stage table, and CHANGELOG.md under Unreleased (the builder
  behaviour changes). Keep the issue open: S3 to S5 remain. Report every file changed, the
  commands run and their results, and anything you could not verify.
```
