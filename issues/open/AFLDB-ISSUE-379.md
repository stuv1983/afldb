# AFLDB-ISSUE-379 — Runbook (S1, S2, C1, C3 implemented; S3 done under D-379-7; PR #23 deployed to DEV and verified in the Grid Solver UI except Brisbane; D-379-1 decided, S4 code committed in PR #23 (`076f63a1`) and EXECUTED on `afldb_test` (batch 3062) and `afldb_dev` (batch 178), verified in the solver path and the DEV UI (§1f–§1h); S5's functional checks pass; closure items in §1i)

**Current state (6 December 2026, draft PR #23 head `17c98e79`):** S1, S2, C1, C3 and the S4 code are in draft PR #23
(not merged); DEV serves it; S3 and S4 have been executed on `afldb_test` and `afldb_dev`; S5's functional checks pass.
Closure needs the items in §1i. The dated history below records each approval as it was given.

**Status:** proposed 6 December 2026. **6 December 2026:** the owner decided D-379-2 and directed
S1 and S2 (code and tests only; local commits; no push, no PR). S3, S4 and S5 were not approved at that point (S3 and
S4 were approved and executed later, §1b and §1h).
**6 December 2026, later:** the owner decided C1 and C3 (§1a) and authorised local follow-up
commits, a push and a draft PR; C2 is reported back for a decision (§1a).
**6 December 2026, later still:** the owner approved D-379-6 and then D-379-7 (§1b); S3 ran on
`afldb_test` and `afldb_dev` only. Nothing else here authorises a data write, a deployment or a
production action. The evidence and
findings are in the `issues.md` entry; this file carries the stages and the implementation prompt.

**Review pin:** `origin/main` `f4e6c90905895ba15ff25a55536a180bef0b4680`.

## 1. Owner decisions (D-379-1, D-379-2, D-379-6 and D-379-7 decided; D-379-3 to D-379-5 keep their defaults)

| ID | Decision | Recommendation |
|---|---|---|
| D-379-1 | Resolve `Brisbane` draft rows by draft year. 146 rows are 1995 or earlier, 10 are 1996, 266 are 1997 or later. | Bears to 1995, Lions from 1997. The 10 rows of 1996 need an explicit ruling. **DECIDED 6 Dec 2026 (owner): Bears to 1995, Lions from 1997, the 8 named 1996 Foundation rows Lions; Hilton (pick 3) and Notting (pick 26) stay unresolved. S4 packet prepared and rehearsed, see §1f; S4 execution not approved.** |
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

## 1f. D-379-1 decided; the S4 repair packet (prepared and rehearsed 6 Dec 2026; execution NOT approved)

**Decision (owner, 6 December 2026, verbatim):** "My D-379-1 decision is to map the Brisbane draft rows through 1995 to
Brisbane Bears, the rows from 1997 onward to Brisbane Lions, and the eight named 1996 Foundation rows to Brisbane Lions.
Leave the 1996 Hilton and Notting National Draft rows unresolved until we have stronger evidence. Record this as the mapping
decision for the repair plan. This is not approval to write to afldb_test or afldb_dev." The same message authorised the
scoped implementation and a rehearsal on a disposable DEV copy. It held persistent test/DEV writes, changes to the serving
DEV deployment, commits, pushes, merges, credential changes and cleanup, and kept C2 and F-002 open. D-379-3 to D-379-5 keep
their recorded defaults (§1 table: no change).

**Reconciliation against current data (read-only, 6 Dec, 17:19 AEDT).** `afldb_dev` was read as `afldb_app`. `afldb_test`
and `afldb_dev` were then read through the repair's own read-only `plan`. **No difference from the previous inventory.**

| Band | Rows | Draft years | Target | Kinds |
|---|---|---|---|---|
| A | 146 | 1986–1995 | Brisbane Bears (`clubs.id` 2) | national 53, preseason 32, pre_draft 23, trade 23, midseason 15 |
| B, by key | 8 | 1996 | Brisbane Lions (`clubs.id` 3) | pre_draft "Foundation (Brisbane)": ids 1933–1940 (Bamford, Barker, Boyd, Carter, Clayton, Hawking, Johnson, Molloy) |
| B, deferred | 2 | 1996 | stays NULL | national: 1978 Rory Hilton (pick 3), 2001 Tim Notting (pick 26) |
| C | 266 | 1997–2025 | Brisbane Lions (`clubs.id` 3) | national 128, rookie 68, trade 38, free_agency 10, post_draft 7, pre_draft 6, preseason 5, midseason 4 |

Totals: 422 rows (all DraftGuru-owned, all `club_name_raw = 'Brisbane'`, all `club_id` NULL), 420 to update (146 Bears,
274 Lions), 2 unresolved. Neither database has a manual or D-336-2 row; 0 `data_edits` rows touch the population; the one
active `draft_picks` override sets no club. The exact id lists are in each plan file (below), and the ids match on both
databases.

**One rule, two writers (code; committed 6 Dec as `076f63a1bfc59c5e8143a1031ae3fc4146904ce1` on PR #23, see §1g):**
- `tools/rebuild/draftguru/draftguru-contract.json`: the `brisbane` `deliberate_null` entry now carries `era_resolution`
  (policy `ERA_RESOLUTION_ELSE_NULL`). The rule is two draft-year bands (to 1995 → `brisbane-bears`, from 1997 →
  `brisbane-lions`) and ten exact reload keys for 1996 (8 → `brisbane-lions`, Hilton and Notting → `null`), with
  `otherwise: HALT`. The key stays in `deliberate_null`, so `tools/v2/issue336-predraft-insert-production.ts` is unchanged
  (that one-off tool predates D-379-1 and still writes NULL).
- `tools/rebuild/draftguru/import_draftguru.py`: `resolve_club_slug()` is the only implementation of the club rule.
  `build_picks()` calls it on every reload, which means the reload guard (`reload_guard.incoming_pick_values`) and the
  `bridge_import_gate.py` expectations follow it too. `load_club_rules()` validates the rule (bands inside clubs.json, no
  overlap, no duplicate key, no key inside a band). An uncovered 1996 row HALTs.
- `tools/rebuild/draftguru/repair_brisbane_clubs.py` (new): `plan` / `apply` / `verify` / `rollback`. It calls the same
  `load_club_rules` and `resolve_club_slug` and holds no mapping of its own. It writes only `draft_picks.club_id` on
  DraftGuru rows labelled 'Brisbane' whose `club_id` IS NULL and whose rule target is a club, plus one `import_batches`
  row (the plan digest goes in `notes`). It never overwrites a non-NULL club and never touches a row the rule leaves NULL.
  It refuses: on the wrong database, on a plan digest other than the reviewed one, when an active override sets a row's
  club, and when any of the ten keys does not match exactly one row. Run against a database that is already repaired,
  `apply` prints NOTHING TO APPLY and writes nothing.
- Tests (no new file): `tests/draftguru-import.test.ts` +1 (the resolver: the bands, the 1996 keys, the deferred rows,
  HALT on an uncovered 1996 row or a wrong kind, overlap refused; the repair calls the same functions);
  `tests/integration/draftguru-import.test.ts` (a full import now gives 146 Bears / 274 Lions / 2 NULL, the two NULL keys
  named, no Bears after 1995 and no Lions before 1996; run in §1g, 30/30); `tests/gap029-rookie-selections.test.ts`
  (a comment, and in §1g the gate pin); `tests/v2-season-seal.test.ts` (the same gate pin, §1g);
  `tests/draftguru-acquisition.test.ts` (B2-2b contract test: pins the decided rule instead of policy `NULL`, §1g).
- Bytes as rehearsed (LF): contract `1d3e38ffe45ee4c648d548f94d837710525843234348c51232a0dbd990269bca`, importer
  `261e75e89f3551e324b29a7b690568afba11e3b25ac45bb9d1ad6c5c02d5b764`, repair
  `b63571ddd2626ebe8e25dd439fb7bee226d11c0f1fe643c0208626333a852c74`. The digest of the D-379-1 rule entry is
  `b44d9fa04874ce0c5b330fb35a05358622a01003172b4e761b59840790f65446`.

**Rehearsal (disposable copy; streamanator workspace `/mnt/ssd/afldb-i379-s4-20261206`, new isolated cluster
127.0.0.1:55487, database `afldb_v2_i379s4_test`).** The copy is the verified `afldb_dev` backup of 05:42Z
(`6f3869cd…`, taken after S3), restored with exit 0 and no stderr, at ledger 118. Its `draft_picks` digest
`3f0bf6c3…` **equals live `afldb_dev`'s** (read as `afldb_app` at 17:19 AEDT). The code was the PR #23 tree `ff264649`
with the files above overlaid. No DSN or password went into any argv.

| Step | Result |
|---|---|
| Importer cross-check, before | the reload value (`incoming_pick_values`) differs from the stored value on exactly 420 rows (146 NULL→Bears, 274 NULL→Lions), and on 0 other keys of 6,810 |
| `plan` | 422 rows, 420 to update (146 / 274), 2 left NULL (1978, 2001), 0 problems, **plan sha256 `0ca0561addb01b7fc34deeff30729954c4983bbd3fdd52a4cadcf6e517c8b76c`** |
| `apply`, wrong digest | refused, exit 2, nothing written |
| `apply`, wrong database | refused, exit 1, nothing read or written |
| `apply --dry-run` | 420 would change, after-state consistent, rolled back; 0 rows changed |
| `apply` | COMMITTED 420 rows, `import_batches` 178 (`completed`, read 422, updated 420) |
| `verify` | RULE-CONSISTENT: 420 already correct, 2 NULL by rule |
| `apply` again | NOTHING TO APPLY, exit 0, no batch row |
| Diff against a full pre-repair copy | 0 rows added or removed; **0 rows changed outside `club_id`**; `club_id` changed on exactly 420 rows (NULL→Bears 146, draft years 1986–1995; NULL→Lions 274, draft years 1996–2025, 'Brisbane' only); the changed-id set's md5 equals the plan's; 1978 and 2001 are byte-identical to the baseline; of 83 tables only `import_batches` changed in count |
| Importer cross-check, after | stored = reload value on **all 6,810** keys (AGREE): a full reload would now write the same `club_id` |
| `rollback --dry-run`, `rollback` | 420 back to NULL (batch 179); afterwards 0 rows differ from the baseline in any column |
| `plan` again, `apply`, `verify` | same plan sha256 `0ca0561a…`; COMMITTED 420 (batch 180); RULE-CONSISTENT |

**Normal solver path on the repaired copy** (`axisPlayerIds` / `solveCellSummary`, PR #23 code, as `afldb_app`): **all
cases match.**
- Martin Leslie (row 55, 1986 National 1 → Bears): "Drafted by Brisbane Bears" yes, "Brisbane Lions" no. Cell National
  pick 1–3 × Drafted by Bears includes him (5 eligible). The × Lions cell excludes him.
- Jared Brennan (row 3007, 2002 National 3 → Lions): "Drafted by Brisbane Lions" yes, "Bears" no, Gold Coast (2010
  pre-draft) no. National pick 1–3 × Lions includes him (7 eligible), × Bears excludes him. He is also in Played for Lions
  × Drafted by Lions (152).
- Hilton and Notting: in neither Brisbane club. Hilton is still in National pick 1–3. Their rows are unchanged.
- Jarrod Molloy (Foundation row 1940, now Lions): not "Drafted by Brisbane Lions", because a `pre_draft` signing is not a
  draft selection under D-379-2.
- Fraser, Scully, McCartin: the earlier answers are unchanged (National pick 1 yes; Collingwood, Melbourne and St Kilda
  yes; Gold Coast, GWS and Sydney no; National pick 1 × Drafted by Sydney excludes McCartin).
- Axis sizes: Drafted by Lions 154, by Bears 64 (never played there: 2 and 13), Fitzroy 79, National pick 1 42,
  Collingwood 243.

**Live plans (read-only, `plan` as `afldb_import` with `default_transaction_read_only=on`, 6 Dec).** `afldb_dev` and
`afldb_test` each give population 422, 420 to update (146 / 274), 2 NULL (1978, 2001), 0 problems, and **the same plan
sha256 `0ca0561a…`** as the rehearsal. The id lists are identical (md5 `8ba81d2e…` on both). Plan files:
`evidence/40-plan-live-afldb_dev.json`, `…-afldb_test.json`.

**Source pass for picks 3 and 26 (6 Dec 2026; one targeted pass): inconclusive, so both rows stay deferred.**
- Neither of the two sources you prioritised was reached. The AFL's own 1996 draft register was not found online
  (AFL.com.au's draft history gives no per-pick rows), and no contemporary report of the 25 October 1996 draft was found or
  read (Trove was not reached).
- What each source credits, quoted verbatim:
  - DraftGuru `years/1996/national_draft`: pick 3 "Compensation (Matthew Primus)" | "Brisbane" | "Rory Hilton"; pick 26
    "Compensation (Matthew Primus)" | "Brisbane" | "Tim Notting".
  - Wikipedia `1996_AFL_draft`: both rows "Brisbane Lions" (uncited).
  - Footywire `ft_drafts?year=1996`: "Brisbane" on both, linked to the Brisbane Lions team page.
  - North Melbourne's "Drafted: 1996": "With the third pick, Brisbane took Rory Hilton"; "Tim Notting (pick 26 to
    Brisbane)".
  - Lions Hall of Fame (Notting, `lions.com.au/news/2008531`): "taken at pick #26 in November 1996", and "It was an
    in-between time – the Brisbane Bears had been confined to the history books, and the Brisbane Lions had not yet
    officially begun."
  - Wikipedia, Matthew Primus: "No. 2, 1995 National Draft, Fitzroy"; "signed with the Port Adelaide Football Club as an
    uncontracted zone player … in 1996".
- What this shows: the picks were compensation for Fitzroy losing Primus, exercised by the merged entity. No source credits
  the Bears. No primary source names the selecting club, and the club's own history says the new club "would not
  participate in the 1996 National Draft" (§1e).

**S4 execution packet (for the owner; nothing below has been run on `afldb_test` or `afldb_dev`).**

*Prerequisites:* the three files above are committed and pushed at reviewed bytes (done 6 Dec: `076f63a1`, §1g). Execution
runs from a disposable workspace checkout of that commit, as `afldb_import`, with `current_database()` asserted by the tool.

*Proposed approval wording (superseded by the filled-in text in §1g):*

> I approve S4 under D-379-1 on afldb_test first and then afldb_dev, using tools/rebuild/draftguru/repair_brisbane_clubs.py
> at commit 076f63a1bfc59c5e8143a1031ae3fc4146904ce1 (repair sha256 b63571dd…, import_draftguru.py 261e75e8…, contract 1d3e38ff…, rule sha256 b44d9fa0…),
> connected as afldb_import. On each database, run `plan` read-only first and proceed only if it reports population 422,
> 420 to update (146 brisbane-bears, 274 brisbane-lions), 0 already correct, 2 left NULL (draft_picks 1978 and 2001), no
> problems, and plan sha256 0ca0561addb01b7fc34deeff30729954c4983bbd3fdd52a4cadcf6e517c8b76c; then `apply --dry-run`, then
> `apply --expect-plan-sha256 0ca0561a…`, then `verify`. The approval covers only draft_picks.club_id on those 420 rows and
> one import_batches row per database. It does not cover production, the 1996 Hilton and Notting rows, any other data write,
> a deployment, a merge, or cleanup.

*Expected update counts, per database:* `UPDATE` 146 rows to `club_id` 2 (Brisbane Bears) and 274 rows to `club_id` 3
(Brisbane Lions), 420 in all. `import_batches` gains 1 row (`completed`, records_read 422, records_updated 420).
Unchanged: rows 1978 and 2001 and every other table and column.

*Rollback:* `repair_brisbane_clubs.py rollback --expect-database <db> --plan <that run's plan file> --expect-plan-sha256
0ca0561a…` (try `--dry-run` first). It sets exactly the plan's 420 rows back to NULL, and only if each still holds the club
the plan gave it; otherwise it refuses. One `import_batches` row records it. This was rehearsed: after a rollback, 0 rows
differ from the baseline in any column. Fallback for `afldb_dev`: the verified 05:42Z backup holds the pre-repair
`draft_picks`, byte-identical to live as of 17:19 AEDT.

*Checks after applying (each database):*
1. `verify` → `VERIFY: RULE-CONSISTENT` (420 already correct, 2 NULL by rule).
2. `apply --expect-plan-sha256 0ca0561a…` again → `NOTHING TO APPLY`, no new batch row.
3. Read-only SQL: 'Brisbane' rows by club = Bears 146, Lions 274, NULL 2. Rows 1978 and 2001 have `club_id` NULL. The
   newest `repair_brisbane_clubs.py` batch is `completed` with records_updated 420.
4. On `afldb_dev`, read-only as `afldb_app`: the solver-path script (`/mnt/ssd/afldb-i379-s4-20261206/s4-solver.mts`, `S5_EXPECT_DB=afldb_dev`)
   → "all expected cases match".
5. DEV Grid Solver UI (owner sign-in): rebuild board B4 (§1c). Expect National Draft pick 1–3 × Drafted by club (Brisbane
   Lions) to include Brennan and × (Brisbane Bears) to include Leslie. Also open Martin Leslie's player page: the 1986 draft
   row now shows Brisbane Bears (the repair also changes `src/db/queries/draft.ts` club names on player and draft pages;
   `VISUAL: UNVERIFIED` until captured).

*Production (not in this approval; a separate packet).* Production also holds the three audited D-336-2 'Brisbane' rows (2009
pre_draft: Donald Barry, Brendan Beno, Ezra Kautu). The rule maps them to Lions, so production should show 425 rows: 146 /
277 / 2. They are protected rows under the ISSUE-348 reload guard. With the new importer rule, a full reload would change
their `club_id`, so **the production S4 repair must run before the ISSUE-348 sealed load**. Otherwise that load's reviewed
reconciliation `effect_digest` will not match, and it must be re-reviewed. (§1g refines this: the 348 runner's tool pins
also predate S4.)

**Found during preparation (resolved in §1g):** `tests/gap029-rookie-selections.test.ts:117` pinned `bridge_import_gate.py`
at `fbce43f7…`, but the gate holds the reviewed D-379-7 bytes `c61eb5fb…` (`411fa2ae`), so that test failed on the PR #23 tree:
93/94 in the preparation run (`/mnt/ssd/afldb-i379-s4-20261206/evidence/`).

## 1g. S4 committed and verified for final review (6 December 2026; execution NOT approved)

The owner authorised scoped verification, commit and push to draft PR #23. Persistent database writes stay with a separate
approval. Nothing was written to `afldb_test`, `afldb_dev`, production or the serving DEV deployment. PR #22 and the two deferred
rows were not touched.

**Commits.** Code and tests: `076f63a1bfc59c5e8143a1031ae3fc4146904ce1`, on top of `76c97323`. Its eight files are byte-identical
to the tree that was tested (`0c25749e` plus the acquisition-test fix below; staged blobs compared to the workspace, 8/8 equal).
The bytes the approval names are unchanged from the rehearsal (LF sha256): contract `1d3e38ff…`, `import_draftguru.py`
`261e75e8…`, `repair_brisbane_clubs.py` `b63571dd…`. The records follow in a separate commit.

**The bridge-gate fingerprint (two pins).** `tests/gap029-rookie-selections.test.ts:117` and `tests/v2-season-seal.test.ts:823`
both pinned `bridge_import_gate.py` at `fbce43f7…558d` (blob `75ab7b9d`, = `main` and `411fa2ae^`). The only commit since then
to touch the gate is `411fa2ae` (D-379-7): +19 lines, 0 removed, one added lineage, giving `c61eb5fb…bd85` (blob `688444ed`,
= `76c97323` = the worktree). The owner authorised that change ("the narrow gate change needed to pin the new afldb_test
lineage"), and it passed independent review (§1b). What the pin protects: that the gate changes only by a deliberate, reviewed
act, and that it still refuses production. The production refusal is asserted separately and is unchanged (`TARGETS`
= test/dev, no `prod` key, the refusal text). Both pins now name `c61eb5fb…` with a comment that records the
history. Any further byte change still fails both tests. **No pending approval depends on `fbce43f7`.** It is bound in the
sealed plans of GAP-029 (`gap029-draft-link-production.py` compares the live gate to the plan's `gateSha256` before apply),
ISSUE-333 and O2 (`BOUND_FILES`). All three were applied and closed in November. A future production draft-link plan records
the gate it runs against, so it will record `c61eb5fb`.

**Also changed by S4 (found in this verification):** `tests/draftguru-acquisition.test.ts`, "declares exactly one deliberate
NULL, and it is brisbane", asserted `policy` `NULL`. It now pins the decided rule exactly: policy `ERA_RESOLUTION_ELSE_NULL`,
decision D-379-1, `otherwise: HALT`, the two bands, ten 1996 keys (8 Lions; Hilton and Notting `null`), the measured
146/274/2/422, and `year_conditional_mappings_after_d379_1` = 1. The rest of the B2-2b block is unchanged and passes (the
forbidden mechanisms, no `draft_year` on an exception, not resolvable through any clubs.json field).

**Verification (streamanator; new workspace `/mnt/ssd/afldb-i379-s4verify-20261206`, new isolated cluster 127.0.0.1:55489,
now stopped).** Evidence is in `…/evidence/` (not committed).

| Check | Result |
|---|---|
| Repair cycle on a copy of the rehearsal database (`pg_dump` of 55487, read-only; = `afldb_dev` 05:42Z, digest `3f0bf6c3…`) | Rollback to baseline: 420 → NULL, 0 differing rows. Cross-check before: reload ≠ stored on exactly 420 (146 NULL→Bears, 274 NULL→Lions). `plan` **`0ca0561a…`** (= rehearsal = live). A wrong digest was refused (exit 2) and so was a wrong database (exit 1). Dry run: 420, nothing written. Apply: 420 (batch 182). Verify: RULE-CONSISTENT. **Re-apply: NOTHING TO APPLY, `import_batches` max id 182 → 182.** Diff against baseline: 420 rows, **0 other columns changed**, 0 rows added or removed, NULL→Bears 146 (1986–1995), NULL→Lions 274 (1996–2025), all 'Brisbane'. **1978 Hilton and 2001 Notting identical to baseline (NULL).** Changed-id md5 `88b2bd57…` = the plan's ids. Only `import_batches` changed in count. Cross-check after: AGREE. Solver path: "all expected cases match". |
| Fail-closed (same copy) | Hilton's row made an unexpected 1996 row (kind changed): `plan` REFUSED, with 2 problems ("covered by neither a draft-year band nor an exact reload key"; "key … matched 0 rows, not exactly one"); `apply` REFUSED, nothing written; restored → RULE-CONSISTENT. Importer side: the unit test (an uncovered 1996 row and a wrong kind both HALT, overlapping bands refused). |
| Normal importer vs repair (28 Sep `afldb_test` dump, migrated) | Before: repair `plan` 420 to update (`0ca0561a…`). Then a real full `import_draftguru.py` (6,810 picks, exit 0). Then the repair's `verify`: **0 to update, 420 already correct, 2 NULL by rule (1978, 2001), RULE-CONSISTENT**; cross-check AGREE on 6,810. The two writers give the same Brisbane assignments. |
| `tests/integration/draftguru-import.test.ts` (disposable `afldb_v2_i379s4v_int_test`) | **30/30**, including the frozen-column test (146 Bears / 274 Lions / 2 NULL; Hilton and Notting the two NULL keys). |
| Focused DB-free suites (`draftguru-import`, `gap029-rookie-selections`, `v2-season-seal`, `grid-solver-spec`, `draftguru-acquisition`, `reference-data`) | 391 passed, 1 skipped, **2 failed: both "frozen Stage B1 sample (local snapshot)"**. They need the gitignored `data/sources/draftguru/person-html-20260826/sample.json`, which no streamanator checkout has. The same two fail identically on the pre-S4 tree (S3 workspace); they are environmental and unrelated. Gate-pin tests alone: 2/2. |
| DraftGuru Python contracts (14: atomicity, reviewed pin, link-only, import gate, child validation v1/v3, population scan, bridge v2, resolution, offline/operator/validation reviews, sample) | all pass |
| `npm run typecheck` | exit 0 (before and after the acquisition-test fix) |

**Live read-only plans (final bytes, `afldb_import`, `default_transaction_read_only=on`; the tool's `plan` only SELECTs).**

| Target | Population | To update | Already correct | Left NULL | Problems | Plan sha256 | Plan file sha256 |
|---|---|---|---|---|---|---|---|
| `afldb_test` | 422 | 420 (146 Bears `clubs.id` 2, 274 Lions `clubs.id` 3) | 0 | 1978 Hilton, 2001 Notting | 0 | `0ca0561addb01b7fc34deeff30729954c4983bbd3fdd52a4cadcf6e517c8b76c` | `35db3c92ed33a0ea341bb04e09ae04aa246bd11f6a568b07e8a0c061d96e4fe1` |
| `afldb_dev` | 422 | 420 (146 / 274) | 0 | 1978, 2001 | 0 | `0ca0561addb01b7fc34deeff30729954c4983bbd3fdd52a4cadcf6e517c8b76c` | `0ab1fadcdca3368f15682cb2fd1a87a89cba554db216d410a1e4a2b362176c84` |

Both have rule sha256 `b44d9fa0…` and update-id md5 `88b2bd57…`, the same as the rehearsal. The plan files
(`…/evidence/41-plan-live-afldb_{test,dev}.json`) differ only in their `target` block. The digest covers the plan core.

**Rollback evidence.** `rollback --plan <that run's plan file> --expect-plan-sha256 0ca0561a…` was exercised with the final
bytes on the `afldb_dev` copy: a dry run, a real run (420 → NULL, 0 rows differ from baseline), and a dry run on the repaired
state. It refuses unless every planned row still holds its planned club. Fallback for `afldb_dev`: the verified 05:42Z
backup `/mnt/ssd/afldb/workspaces/i379-dev-deploy-20261206/backup-20261206T054257Z/afldb_dev-20261206T054257Z.dump`
(sha256 `6f3869cd3a39dc5d98dcfb53f855fe71d8eeeefeca7f1ef74b6a0ba5ccd0c090`), whose `draft_picks` equals live. No
`afldb_test` backup was taken. Its rollback is the tool's rollback with that run's plan file. A fresh backup of either database
before apply is not in the approval wording below; add it if wanted.

**Rehearsal cluster 55487:** identity confirmed before the stop (PID 1722954, user `arm`, data
`/mnt/ssd/afldb-i379-s4-20261206-pg/data`, 127.0.0.1:55487, system identifier `7716073393562271091`, not the shared cluster
`7673872117032104869`), then stopped through `isolated-pg stop` (exit 0). The data dir and the workspace with its 37 evidence
files are preserved.

**ISSUE-348 sequencing dependency (for separate production planning; nothing decided here).**
1. *Tool pins.* The ISSUE-348 sealed runner `docs/v2/evidence/backlog-20261121/issue348-acquisition/sealed/i348-load.sh`
   (the RE-SEAL CANDIDATE of 5 Dec, not approved) checks file blobs. It pins `import_draftguru.py` `fa56694e…` and
   `draftguru-contract.json` `9cb11d67…`, which are the bytes at `76c97323`. S4 changes both (`261e75e8…`, `1d3e38ff…`). Run
   from any checkout that carries S4, the runner stops ("candidate tool files are not the reviewed blobs"). Loading from a
   checkout that does not carry S4 writes `club_id` NULL for 'Brisbane' rows.
2. *Data.* Production holds 425 'Brisbane' rows (the 422 plus three audited D-336-2 2009 pre_draft rows, which are protected
   under the ISSUE-348 reload guard; the rule maps them to Lions, so the expected result is 146/277/2). The S4 importer rule
   changes the reload value of those rows. Any ordering therefore needs re-derivation. (a) The production repair, then a 348
   load with the S4 importer: needs a 348 re-seal (point 1) and a re-reviewed `effect_digest`. This is the order §1f
   recommended. (b) A 348 load with the pre-S4 importer, then the production repair: needs the repair's production plan to be
   derived after the load. (c) The repair, then a pre-S4 load: not viable, because the load would compute NULL against the
   repaired rows.
   Production planning must choose one order and re-derive the 348 pins and digests for it.

**Approval text (filled in; execution only when the owner gives it):**

> I approve S4 under D-379-1 on afldb_test first and then afldb_dev, using tools/rebuild/draftguru/repair_brisbane_clubs.py at
> commit 076f63a1bfc59c5e8143a1031ae3fc4146904ce1 (repair sha256 b63571ddd2626ebe8e25dd439fb7bee226d11c0f1fe643c0208626333a852c74,
> import_draftguru.py 261e75e89f3551e324b29a7b690568afba11e3b25ac45bb9d1ad6c5c02d5b764, contract
> 1d3e38ffe45ee4c648d548f94d837710525843234348c51232a0dbd990269bca, rule sha256
> b44d9fa04874ce0c5b330fb35a05358622a01003172b4e761b59840790f65446), run from a disposable workspace checkout of that commit and
> connected as afldb_import. On each database in turn, afldb_test completing and verifying before afldb_dev starts: run `plan
> --out` read-only and proceed only if it reports population 422, 420 to update (146 brisbane-bears, 274 brisbane-lions), 0
> already correct, 2 left NULL (draft_picks 1978 and 2001), no problems, and plan sha256
> 0ca0561addb01b7fc34deeff30729954c4983bbd3fdd52a4cadcf6e517c8b76c; then `apply --dry-run`, then `apply --expect-plan-sha256
> 0ca0561addb01b7fc34deeff30729954c4983bbd3fdd52a4cadcf6e517c8b76c`, then `verify`, then `apply` once more, which must report
> NOTHING TO APPLY. The approval covers only draft_picks.club_id on those 420 rows (146 to clubs.id 2, 274 to clubs.id 3, each
> currently NULL) and one import_batches row per database. If a check fails, stop; rollback is `rollback --plan <that run's plan
> file> --expect-plan-sha256 0ca0561addb01b7fc34deeff30729954c4983bbd3fdd52a4cadcf6e517c8b76c` (dry run first), which returns
> exactly those rows to NULL. After both databases: the read-only solver-path check on afldb_dev as afldb_app, and the DEV Grid
> Solver UI check (National Draft pick 1–3 × Drafted by Brisbane Lions includes Brennan, × Brisbane Bears includes Leslie, Hilton
> and Notting in neither; Martin Leslie's player page shows Brisbane Bears for 1986). It does not cover production, the 1996
> Hilton and Notting rows, any other data write, a deployment, a merge, or cleanup.

Execution order and checks follow §1f ("Expected update counts", "Rollback", "Checks after applying" 1–5).

## 1h. S4 executed on `afldb_test` and `afldb_dev` (6 December 2026, 20:2x AEDT; both PASS, no rollback)

**Approval (owner, 6 December 2026, verbatim):** "I approve the exact S4 execution in AFLDB-ISSUE-379 runbook §1g under
D-379-1. Use repair commit 076f63a1bfc59c5e8143a1031ae3fc4146904ce1 from a disposable checkout, verify the file hashes pinned
in §1g, and connect as afldb_import. PR #23's last verified head is 25a310f0419d4254b4fbfcc6630d84cdeb33147c. Run afldb_test
first. Verify the target and save its fresh plan file before applying. Proceed only if the plan reports 422 rows, exactly 420
NULL club IDs to update (146 Bears and 274 Lions), zero already correct, zero problems, and rows 1978 and 2001 left NULL. The
plan digest must be: 0ca0561addb01b7fc34deeff30729954c4983bbd3fdd52a4cadcf6e517c8b76c Follow §1g for dry run, apply with the
pinned digest, verify and the no-op rerun. Start afldb_dev only after afldb_test passes every check. Save a separate fresh
plan for afldb_dev and repeat the same checks. The approved forward writes are those 420 club assignments and one
import_batches audit row per database. If a check fails, stop before proceeding and follow §1g's rollback procedure if
needed, starting with a rollback dry run using that target's saved plan. After both databases pass, verify on DEV that Martin
Leslie matches Brisbane Bears and Jared Brennan matches Brisbane Lions, with each excluded from the opposite club. Check that
Hilton and Notting remain unresolved and that the Fraser, Scully and McCartin checks still pass. In the DEV UI, check the
Brisbane grid cells and Leslie's 1986 draft club on his player page. If the browser needs my sign-in, pause at that step and
tell me which checks are pending. Record the final counts, audit IDs, verification results and any rollback in ISSUE-379.
Keep the issue open and PR #23 in draft. Leave commits and pushes, deployment, production, ISSUE-348, PR #22 and cleanup for
separate approval."

**Disposable checkout.** New streamanator workspace `/mnt/ssd/afldb-i379-s4exec-20261206`. The DEV checkout lacks the S4
commits, so a thin bundle (`ff264649..claude/issue-379-grid-draft`, head `25a310f0`) was copied over. The workspace repo was
cloned from the DEV checkout (`--no-hardlinks`, read only), fetched from the bundle and detached at
`076f63a1bfc59c5e8143a1031ae3fc4146904ce1` with a clean tree. Every stage re-checked the HEAD, the clean tree and the three
pinned LF sha256: repair `b63571dd…`, `import_draftguru.py` `261e75e8…`, contract `1d3e38ff…`. Every plan also confirmed
rule sha256 `b44d9fa0…`. The DSN came only from the host `.env` through the environment, with the database name swapped. It
was never placed in argv or printed. The drivers are `s4x.sh`, `s4x-state.py` and `s4x-solver.sh`, and the evidence is in
`…/evidence/` (not committed). The first setup run broke the helper scripts while copying them: a CR-strip `sed` lost its
backslash in PowerShell quoting and removed trailing `r` characters. The run failed on a syntax error before any database
connection. The scripts were re-copied and their sha256 checked against the local files.

**Per database: `prepare` (all read-only except the rolled-back dry run), then `apply`.**

| Check | `afldb_test` | `afldb_dev` |
|---|---|---|
| Fresh plan (`plan --out`, `afldb_import`, session read-only) | `evidence/afldb_test-10-plan.json`, file sha256 `35db3c92…` (= §1g) | `evidence/afldb_dev-10-plan.json`, file sha256 `0ab1fadc…` (= §1g) |
| Plan gate: target/user, plan `0ca0561a…`, rule `b44d9fa0…`, 422 rows, 420 to update (146 → `clubs.id` 2, 274 → `clubs.id` 3), 0 already correct, 1978 and 2001 left NULL, 0 problems, update list = the §1g read-only plan (id md5 `88b2bd57…`) | PASS | PASS |
| Before (read-only snapshot) | 6,810 picks; 'Brisbane' 422 NULL; `import_batches` max 3061 | 6,810; 422 NULL; max 177 |
| `apply --dry-run` | 420 would change, after-state 0 / 0, rolled back | same |
| `apply --expect-plan-sha256 0ca0561a…` | **COMMITTED 420; `import_batches.id` 3062** (20:27:35 AEDT) | **COMMITTED 420; `import_batches.id` 178** (20:27:49 AEDT) |
| `verify` | RULE-CONSISTENT: 420 already correct, 2 NULL by rule | same |
| `apply` again | NOTHING TO APPLY, exit 0 | same |
| 'Brisbane' rows by club | Bears 146, Lions 274, NULL 2 | same |
| Rows 1978 (Hilton) and 2001 (Notting) | `club_id` NULL, every column unchanged | same |
| Draft_picks columns other than `club_id` (md5 of all rows) | unchanged | unchanged |
| `club_id` on the 6,390 non-plan rows | unchanged | unchanged |
| `import_batches` | +1 exactly. The audit row is `completed`, read 422, updated 420, with the plan and rule sha256 in `notes` | same |
| State after the re-run | identical to the state after apply (nothing written) | identical |

**No check failed. No rollback was run or needed.** Rollback stays available: `rollback --plan <that database's
evidence/…-10-plan.json> --expect-plan-sha256 0ca0561a…`, with `--dry-run` first.

**Solver path on `afldb_dev`** (the rehearsal's `s4-solver.mts`, sha256 `eab96e94…`, unchanged; run from the 076f63a1 checkout
with `node_modules` borrowed by a temporary symlink; connected as `afldb_app` through the serving app's `DATABASE_URL`; SELECT
only): **"all expected cases match"**: 30/30 (22 axis and 8 cell cases).
- Leslie (row 55, 1986 National 1): `club_id` 2. Drafted by Bears **yes**, by Lions **no**. In National pick 1–3 × Bears
  (5 eligible), excluded from × Lions.
- Brennan (row 3007, 2002 National 3): `club_id` 3. Drafted by Lions **yes**, by Bears **no**, by Gold Coast no. In National
  pick 1–3 × Lions (7 eligible), excluded from × Bears. In Played for Lions × Drafted by Lions (152).
- Hilton (1978) and Notting (2001): `club_id` NULL, in neither Brisbane club. Hilton is still in National pick 1–3.
- Molloy (1940, Foundation pre_draft → Lions): not "Drafted by Brisbane Lions" (D-379-2).
- Fraser, Scully, McCartin: unchanged and passing (National pick 1; Collingwood, Melbourne, St Kilda yes; Gold Coast, GWS,
  Sydney no; National pick 1 × Sydney excludes McCartin).
- Axis sizes: Lions 154, Bears 64, never played there 2 and 13, Fitzroy 79, National pick 1 42, Collingwood 243. These equal
  the rehearsal.

**DEV Grid Solver UI** (`http://10.0.40.100:8090`, build `V1cpEtZsF8z228qLDZLAg` at `ff264649`, the PR #23 DEV deploy of
§1c, unchanged since and now reading the S4-repaired `afldb_dev` data; `076f63a1` changes only the importer, contract,
repair tool and tests, none of which the app serves; the headed Playwright window was still
signed in, so no sign-in pause was needed). The board was loaded from the solver's own URL state (`?g=`). The form showed the
six axes as set (screenshot). Console: 0 errors, 0 warnings. Screenshots are in `D:\tmp\afldb-i379-s4exec-20261206\ui\`.

| Board B4, cell (row × column) | Eligible | Result |
|---|---|---|
| National Draft pick between (1, 3) × Drafted by club (Brisbane Lions) | 7 (Schache, Ashcroft, Headland, Day, **Jared Brennan**, Rayner, McCluggage) | **PASS**: Brennan in; Leslie and Hilton absent (`s4-B4-cell-0-0-lions.png`) |
| National Draft pick between (1, 3) × Drafted by club (Brisbane Bears) | 5 (Hutton, Chapman, **Martin Leslie**, McDermott, Lappin) | **PASS**: Leslie in; Brennan and Hilton absent (`s4-B4-cell-0-1-bears.png`) |
| Played for club (Brisbane Lions) × Drafted by club (Brisbane Lions) | 152 | PASS (was "No data") |
| Played for club (Brisbane Lions) × Drafted by club (Brisbane Bears) | 16 | answers now |
| Played for club (Brisbane Bears) × Drafted by club (Brisbane Bears) | 51 | PASS (was "No data") |
| Played for club (Brisbane Bears) × Drafted by club (Brisbane Lions) | 0 | consistent: the Bears' last season was 1996 |
| National Draft pick between (1, 3) × Draft pick between (any draft) (1, 3) | 123 | unchanged from §1c |

Martin Leslie's player page (`/players/martin-leslie-9175`), Draft & recruitment: **1986 | 1986 National Draft — Pick 1 |
Drafted to Brisbane Bears** (linked to `/clubs/brisbane-bears`) (`s4-leslie-draft-1986.png`; the cookie banner was hidden in
the DOM only for the capture, and no consent was given). Before S4 the club was NULL. The page was not stale.

**Records:** committed and pushed to draft PR #23 under a separate owner approval (6 Dec). **Not done (separate
approval):** deployment, production (its S4 packet must be
sequenced with ISSUE-348, §1g), ISSUE-348, PR #22, and cleanup (workspaces, including the new `…-s4exec-20261206`, and the
DEV branch `dev-issue-379`). The issue stays open and PR #23 stays draft.

## 1i. Review of PR #23 head `17c98e79`, F10, and what closure needs (6 December 2026)

**Review (read-only Git; the PR head stayed `17c98e79` throughout).**
- *The S5 evidence covers the head.* From `ff264649`, the DEV build `V1cpEtZsF8z228qLDZLAg`, to `17c98e79`, no file under
  `src/`, `deploy/`, `package*.json` or the migrations changed. `076f63a1` changed only `tools/rebuild/draftguru/` and
  `tests/`; `76c97323`, `25a310f0` and `17c98e79` changed only records. The app reads `draftguru-contract.json` at run time
  (`src/db/queries/admin-draft.ts:147-155`), but only `events`, `absent_column` and `known_coverage_gaps`. S4 changed only
  the top-level `club_resolution` key. No browser check needs repeating unless C2 changes code.
- *Open (LOW):* `tests/integration/grid-solver.test.ts:903` ("drafted_by_club_never_played matches a hand-written
  equivalent for a real club") has run only on the 28 Sep dump (5 links) and has never passed. The DEV solver path covers
  the same behaviour. A run on a disposable restore of the current `afldb_test`, migrated to ledger 118, would close it.

**F10: the S4 importer against ISSUE-348's label (offline; no database, no DSN).** Workspace
`/mnt/ssd/afldb-i379-f10-20261206` (driver `f10.sh`, summary `f10-summary.py` sha256 `0dd3c44b…`; log `ev/f10.log`, not
committed). Two checkouts, each a `git archive`: the PR head `17c98e79` (tar `1fe8216c…`) and the pre-S4 control `f4e6c909`
(tar `ab780939…`). The pages came from the ISSUE-348 rehearsal's transfer tar `478d4f80…` (= the runner's `TAR_SHA`), and
every file matched the sealed `i348-transfer.SHA256SUMS` (`632aefe9…` = `SUMS_SHA`), in the stage and in each checkout.

| Check | Head `17c98e79` | Control `f4e6c909` |
|---|---|---|
| Runner TOOLS pins (`i348-load.sh:31-35`) | FAIL on `import_draftguru.py` (`261e75e8…`) and `draftguru-contract.json` (`1d3e38ff…`); the other three OK | all five OK |
| `import_draftguru.py --label annual-html-20261122 --validate-only` | **rc 0**: 42 year pages, 6,845 picks, 5,088 persons | rc 0, same counts |
| 'Brisbane' rows through the importer's Phase A | **425: 146 Brisbane Bears / 277 Brisbane Lions / 2 NULL** | 425 NULL |
| By band | ≤1995 → Bears 146; 1996 → Lions 8 (`1996#43`–`#50`), NULL 2 (`1996#88` Hilton, `1996#111` Notting); ≥1997 → Lions 269 | all NULL |
| The three 2009 D-336-2 `pre_draft` rows | Lions | NULL |

Every 1996 key matched exactly one row, and no row reached the HALT. The result equals the production expectation in §1f
and §1g (146/277/2). Interpretation: the S4 importer can load ISSUE-348's label. The runner as re-sealed on 5 Dec still runs
only from a checkout without S4.

**What ISSUE-379 needs before closure** (nothing below is decided here):
1. The owner's ruling on **C2** (§1a). If the ruling changes code, the change needs validation and a DEV check of the
   father–son clues before merge.
2. The owner's closure decisions:
   - **F-002** (§1d): not a defect in the issue's behaviour. Proposed: accept the disclosure, and track the
     `AFLDB_DEV_DATABASE_URL` setup as `afldb_app` (with proof of its read grants) as a separate operations item.
   - **The deferred 1996 rows 1978 (Hilton) and 2001 (Notting)**: decided as unresolved. Proposed: track as a known data
     limitation. A later ruling needs a contract change, a new repair plan digest and a new approval.
   - **Production S4**: keep this issue open until it runs (§5: a part-fix stays open), or split it into a new issue with
     the ISSUE-348 dependency.
3. A **production order decision** for S4 and the ISSUE-348 load (§1g). Merging PR #23 before the ISSUE-348 load changes
   which checkout that load can use.

## 2. Stages

| Stage | Work | Needs |
|---|---|---|
| S1 | Solver code: restrict the three "drafted" builders to draft kinds; make `draft_pick_between` honest about spanning kinds. Tests. **Done locally 6 Dec (see `issues.md`). Follow-up 6 Dec: C1 relabels the Pre-/Post-Draft options as signings; C3 limits `draft_pick_between` to eligible drafts. Not deployed.** | D-379-2, C1, C3 (decided); C2 pending |
| S2 | Rebuild gate: a rebuild without `--draftguru-bridge` must say so loudly and must not read as a linked database. **Done locally 6 Dec: a warning in the stage line, the header and after "Rebuild complete."; default and counts unchanged.** | none |
| S3 | Re-link `afldb_test`, then `afldb_dev` (`--link-only`, label `annual-html-20260826`, the snapshot both databases now hold). **6 Dec: attempted on `afldb_test`; plan REFUSED (4.2, stale child) before any linkage write; `afldb_dev` plan (read-only) refused the same way. Nothing linked. Re-run under D-379-7 with fresh children: both linked (3,564 persons, 5,213 picks each), verified; see §1b.** | D-379-6, D-379-7 (approved) |
| S4 | Brisbane club resolution: contract rule, importer, and a repair of stored rows. Operator-run data change. **6 Dec: D-379-1 decided; contract rule, importer and `repair_brisbane_clubs.py` implemented; rehearsed on a disposable DEV copy; live read-only plans match (§1f). Committed and pushed to PR #23 as `076f63a1`, re-verified with the final bytes (§1g). Executed 6 Dec on `afldb_test` (batch 3062) and `afldb_dev` (batch 178), verified, no rollback (§1h). Production is a later, separate packet sequenced with ISSUE-348 (§1g).** | D-379-1 (decided); S4 execution approved (§1h); production packet separate |
| S5 | DEV verification of the named reproductions on really linked data, then closure. **6 Dec: Fraser, Scully, McCartin and every National-pick case pass on DEV's stored links (PR #23 compiler); Brennan and Leslie still match no Brisbane club (S4). Closure waits for S4, C2 and the deployment of PR #23 to DEV.** **6 Dec, later: PR #23 (`ff264649`) deployed to DEV (BUILD_ID `V1cpEtZsF8z228qLDZLAg`) and verified through the Grid Solver UI: every Fraser, Scully, McCartin, signing and pick-range case passes; the Brisbane cases still fail pending S4 (§1c).** **6 Dec, after S4: the Brisbane cases pass in the solver path (30/30) and in the DEV UI on build `V1cpEtZs…` at `ff264649` with the repaired data (§1h). Of this row's closure conditions, C2 remains.** **6 Dec, review of head `17c98e79`: the UI evidence covers the head (no served file changed after `ff264649`); S5's functional checks pass. Closure also needs the owner's decisions on F-002, the deferred 1996 rows and production S4, and the production order decision (§1i).** | S1, S3, S4; C2 and the §1i decisions for closure |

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
