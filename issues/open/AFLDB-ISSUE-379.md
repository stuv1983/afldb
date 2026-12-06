# AFLDB-ISSUE-379 — Runbook (S1, S2, C1, C3 implemented; S3 blocked on stale children, D-379-7; C2, S4, S5 pending)

**Status:** proposed 6 December 2026. **6 December 2026:** the owner decided D-379-2 and directed
S1 and S2 (code and tests only; local commits; no push, no PR). S3, S4 and S5 are not approved.
**6 December 2026, later:** the owner decided C1 and C3 (§1a) and authorised local follow-up
commits, a push and a draft PR; C2 is reported back for a decision (§1a).
Nothing here authorises a data write, a deployment or a production action. The evidence and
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
| D-379-7 | S3 found both deployment children stale: the gate's check 4.2 refuses because people the children withheld as `target_not_registered` are registered now (92 of 92 on `afldb_test`, 92 of 94 on `afldb_dev`). Approve exporting fresh per-target children from the v3 parent (`export_person_bridge.py --resolve-against`, read-only) against each database, validating and reviewing them, and pinning the `afldb_test` child as a new gate lineage (code change), then re-running S3? | Approve; without it about 92 linkable people stay unlinked, and the gate has no override. |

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

## 2. Stages

| Stage | Work | Needs |
|---|---|---|
| S1 | Solver code: restrict the three "drafted" builders to draft kinds; make `draft_pick_between` honest about spanning kinds. Tests. **Done locally 6 Dec (see `issues.md`). Follow-up 6 Dec: C1 relabels the Pre-/Post-Draft options as signings; C3 limits `draft_pick_between` to eligible drafts. Not deployed.** | D-379-2, C1, C3 (decided); C2 pending |
| S2 | Rebuild gate: a rebuild without `--draftguru-bridge` must say so loudly and must not read as a linked database. **Done locally 6 Dec: a warning in the stage line, the header and after "Rebuild complete."; default and counts unchanged.** | none |
| S3 | Re-link `afldb_test`, then `afldb_dev` (`--link-only`, label `annual-html-20260826`, the snapshot both databases now hold). **6 Dec: attempted on `afldb_test`; plan REFUSED (4.2, stale child) before any linkage write; `afldb_dev` plan (read-only) refused the same way. Nothing linked.** | D-379-6 (approved), D-379-7 |
| S4 | Brisbane club resolution: contract rule, importer, and a repair of stored rows. Operator-run data change. | D-379-1 |
| S5 | DEV verification of the named reproductions on really linked data, then closure. | S1, S3 |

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
