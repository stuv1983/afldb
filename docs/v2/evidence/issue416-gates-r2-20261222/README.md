# Evidence: ISSUE-416 round 2, the missing writers and the three restored release gates, 22 Dec 2026

Stream "416" of the 22 Dec 2026 cycle (second run). Branch `claude/issue-416-gates-r2` from origin/main `210ebdc6`.
**This is not part of CAND-M (`3439bb3f`).** There is no migration: the ledger stays at 119, so the CAND-M ledger contract
is unchanged. Owner decisions OD-G1 to OD-G5 (22 Dec 2026) are recorded in the ISSUE-416 entry of `issues.md`.

Environment:

- Host: streamanator.
- Runtime: Node v22.23.2 (nvm) and a Python 3.12 venv with psycopg 3.3.4 from the hash-pinned requirements.
- Workspace: fresh disposable workspace `/mnt/ssd/afldb-i416r2-20261222T0620Z`, with a private PostgreSQL 16 cluster on
  127.0.0.1:55741 (both deleted at the end).
- Inputs: copied read-only by named directory, as listed in docs/testing.md section 3.
- Credentials: every DSN was supplied by `isolated-pg run`; none appeared on a command line.
- Untouched: production, DEV (`afldb_dev`, `~/projects/afldb` and the service), `afldb_test`, ISSUE-331 material and
  the withheld 2025 AFL API inputs.

## Before / after

| Gate (`tests/integration/release-gates.test.ts`) | Round 1 (`210ebdc6`) | Round 2 |
|---|---|---|
| open `unlinked_player_with_games` for the backlog | count equality, plus a `[tracked gap]` skip (no writer) | SET gate: every backlog person has exactly one open issue keyed `draftguru-person:<player_url>`, and no other open issue exists. Writer `tools/rebuild/draftguru/backlog_issues.sql` (OD-G1) |
| an issue for every disputed birth date | `[tracked gap]` skip (the stage filed nothing) | gate: every disagreement has an open `dob_conflict` naming it. Writer `enrich_birth_dates_afltables.py` (OD-G2) |
| season as-at state | armed; ratification requested | armed and ratified (OD-G3), unchanged |
| one 2026 spoon in `staging.team_seasons` | `[declared gap]` skip | relocated to the hash-pinned ladder witness (OD-G4). `release-gates` checks the bytes and that the 2026 last place is the only spoon; the ladder-witness stage checks every season |
| release-gates, shared, fresh copy of the seeded and bridged base | 79 passed / 0 failed / 3 skipped | **86 / 0 / 0** at the final code head `57786dc8` (84 / 0 / 0 at `8a189e00`, before the two OD-G6 tests) |

## Writer evidence

**Tier S rebuild** (`afldb_v2_rb_i416a_test`, head `ae769c08`):

- `AFLDB-FINAL-VALIDATION PASSED: 91 checks`.
- Birth-date stage: `dob_conflict (afltables_club_list): filed 2` for players 6356 (Jack Hayes, 1997-03-06 kept against
  1996-03-06) and 11113 (2002-09-19 kept against 2001-10-22).
- DraftGuru stage, unbridged: `backlog issues: opened 3,516`.
- Ladder-witness stage: the spoon check passed with 130 spoons.

**Bridge import** (child exported against the template): `resolved 3,516`.

**Measurements** (`measure.mjs`, read only):

| Database | linked | backlog | open | resolved | unrecorded / stray | `dob_disputed` / open `dob_conflict` / disagreeing | 2026 spoons |
|---|---|---|---|---|---|---|---|
| unbridged rebuild (copy) | 5 | 3,516 | 3,516 | 0 | 0 / 0 | 2 / 2 / 2 | 1 |
| bridged base | 3,564 | 0 | 0 | 3,516 | 0 / 0 | 2 / 2 / 2 | 1 |
| bridged base after re-running importer, birth dates and ladder compare (head `c3a3efec`) | 3,564 | 0 | 0 | 3,516 | 0 / 0 | 2 / 2 / 2 | 1 |

On the re-run:

- the importer reported `opened 0, refreshed 0, resolved 0, superseded 0`;
- the birth-date stage reported `filed 0, updated 0, removed 0, unchanged 2`;
- the ladder compare passed, including the non-vacuity check;
- `staging.team_seasons` holds 0 rows throughout, and no gate asserts that.

## Controls

**Rolled back, inside the suites, running the real writers:**

- **Backlog writer:** unlink and flag a reviewed person, then file the issue (opened 1). A re-run changes nothing
  (all zero). Relinking resolves it as "linked to player N (method)".
- **Never played:** the ledger's confirmed never-played person gets nothing. An unkeyed legacy row is superseded.
- **Admin link:** `resolveLockedLink` resolves the person's issue in the same transaction
  (`draftguru-import.test.ts`).
- **Birth-date writer** (`dob-enrichment-issues`, "canonical club-list stage files its disagreements"):
  - files 3;
  - does not refile an adjudicated assertion;
  - files a null-baseline page conflict without writing a date;
  - an idempotent re-run reports 3 + base unchanged;
  - keeps another pass's assertions;
  - removes a vanished dispute and clears its flag.
- **Ladder:** the spoon moved, doubled or removed fails the gate. One byte added to a temporary copy of `ladder_2026.csv`
  fails its manifest hash.
- **Ladder contract** (`tests/python/ladder_identity_contract.py`): spoon moved, second spoon, no spoon, a spoon on an
  in-progress season, and a witness with no complete season each fail. An in-progress season with no spoon is accepted.

**Committed, on disposable copies of the bridged base** (`runs/neg-summary.txt`; `corrupt.mjs` refuses any database but
`afldb_v2_i416neg_*_test`; each copy was dropped). The clean copy passes 84/0/0. Every corruption fails its intended gate:

| Corruption | Intended gate that failed |
|---|---|
| `unlink`: a reviewed person loses his link | resolves identity once per person; separates non-players from the backlog |
| `backlog`: the same person flagged as backlog, but no issue | **records the matching backlog as open data issues** |
| `backlogstray`: an open keyed issue for a non-backlog person | **records the matching backlog as open data issues** |
| `extralink`: a link nobody reviewed | resolves identity once per person |
| `dobreplace`: Jack Hayes' date replaced by the disagreeing one | retains the existing date wherever a source disagrees |
| `dobflag`: a flag with no issue | flags every disputed date with an open data issue |
| `dobunflag`: Jack Hayes' issue loses its flag | marks every player with an open birth-date issue as disputed |
| `dobissuedelete`: Jack Hayes' issue deleted | **opens a data issue for every disputed date** |
| `seasonthrough`: stale 2026 as-at date | records the as-at date ... for every season with matches |
| `seasoncompleted`: 2026 without a completion date | the same |
| `spoonmove`: the 2026 spoon moved to the top club | **preserves the raw ladder untouched: ... the only 2026 wooden spoon** |

The rolled-back control cases fail as well on a corrupted copy. They compute exact expectations from the base, so this is
expected and is the same pattern as round 1.

**Pollution checks (plan review F-002 and F-007).** The open `dob_conflict` rows were identical (`details`, player, date)
after `dob-enrichment-issues` and then `release-gates` ran on one copy. The `unlinked_player_with_games` counts (open,
resolved, unkeyed, keys) were identical after `draftguru-import`, `admin-draft` and `draft-linkage` (101/0/0) and then
`release-gates` (84/0/0) ran on one copy.

## Consolidated validation

| Check | Head | Result |
|---|---|---|
| DB-free suite (`vitest run --exclude tests/integration/**`) | `3eee12c8` | 14,623 passed, **0 failed**, 24 skipped. At `8a189e00`: 14,622 / 1 / 24, where the failure was the replay-hook source contract; it now admits the writer between the replay and the report |
| Integration list per-file, on a copy of the seeded and bridged base | `8a189e00` | 104 files, 3,833 passed, 3 failed, 84 skipped. The 3 failures are `gridley-corpus` G-a, G-b and N7 (tier P absent, as expected). Within the run: release-gates 84/0/0, dob-enrichment-issues 30/0/0, draftguru-import 34/0/0, admin-draft 56/0/0, draft-linkage 11/0/0. The previous expectation was 3,818 / 3 / 87 |
| Typecheck | `8a189e00` | exit 0 |
| `npm run lint:gate` | `8a189e00` | PASSED (ratchet 338 in 43, unchanged) |
| Python contracts | `8a189e00` | link-only 125/0 and atomicity 69/0. ladder-identity 113/1: the one failure is pre-existing (below) |

## Review

**Launch plan review** (`afldb-reviewer`): PASS-WITH-MED, 7 MED.

- F-001 to F-005 were applied in code.
- F-006 was applied:
  - the code review ran before the final rebuild;
  - the three review-driven changes after it touch the birth-date reconcile, the ladder compare and the admin resolve;
  - their stages were re-run at the final code head on a copy (idempotence row above), and the suites were re-run.
- F-007 was applied (pollution checks above).

**Data-integrity code review** (`afldb-reviewer`, head `ae769c08`): **PASS, no CRIT, HIGH or MED**, with 6 LOW and 4 INFO.

| Finding | Grade | Disposition |
|---|---|---|
| R-01 | LOW | Read-committed race with an in-flight admin link. It can leave an open issue for a just-linked person until the next import, and the gate reports it. Accepted: operator-run import only. |
| R-02 | LOW | Applied: the admin resolve matches by key alone. |
| R-03 | LOW | An adjudicated assertion is refiled once after the stored date moves. Accepted (owner-visible). |
| R-04 | LOW | Legacy `club_list` adjudications are refiled under the new key. Pre-check before any DEV or production run, below. |
| R-05 | LOW | Applied (b): a row with no assertions from this pass is never removed. Accepted (a): first touch re-sorts other passes' assertion lists, which preserves their content. |
| R-06 | LOW | Applied: the spoon check asserts it is not vacuous. |
| R-07 to R-10 | INFO | No work. |

Out of scope and pre-existing: `ladder_identity_contract.py` "the tracked label contract matches the acquired witness
exactly" fails whenever the witness bytes are staged. The 1,622-pair label contract predates the 18 pairs for 2026. The
code and inputs are unchanged from origin/main, and the check SKIPs on a checkout without the bytes. Reported to the
coordinator, not fixed here.

## DEV and production

Neither writer has run there. Both loaders are operator-run with no scheduled caller, so DEV and production carry no
keyed backlog issues and no `afltables_club_list` disputes until a separately authorised run. Before that run, check:

```sql
SELECT count(*) FROM data_issues WHERE issue_type='unlinked_player_with_games' AND resolved_at IS NULL AND issue_key IS NULL; -- F-005: superseded by the first run
SELECT count(*) FROM data_issues WHERE issue_type='dob_conflict' AND resolved_at IS NOT NULL;                                -- R-04: refiled under the new key
```

## Owner decision OD-G6 (F-004, 22 Dec 2026)

Keep the behaviour. A confirmed-unlinked person whom the source reports with games keeps an open data-quality issue,
because identity linking and data-quality review are separate concerns.

Rule 4 was not met by the first writer. A documented acceptance was refiled on the next import, and the SET gate
forbade it. The smallest fix is commit `a8a8cf7e`, with no schema change:

- **When nothing is filed:** a backlog person with no open row, whose latest resolved row for the key carries a
  non-writer resolution recorded against the same `reported_games`, gets no new issue.
- **What counts as the writer's resolution:** anything beginning `linked to player ` (importer and administrator links),
  or one of three fixed strings: "no longer reported as having played a senior game", "no longer carried by the
  DraftGuru source", and "superseded by keyed tracking (AFLDB-ISSUE-416)".
- **Material evidence:** `reported_games`. A change opens a new issue.
- **Open rows:** an acceptance never closes an open row.
- **Gate:** it admits exactly this case.

| Rule | Covered by |
|---|---|
| 1. zero recorded games: no issue | the backlog CHECK (migration 019) and the importer rule. release-gates "separates genuine non-players from a real matching backlog" and "files nothing for a confirmed never-played person and supersedes an unkeyed legacy issue (the real writer)" |
| 2. one or more games: issue generated or maintained | release-gates "keeps linking and data-quality review apart for a confirmed_unlinked person (the real writer, OD-G6)" (opened 1) and "opens one issue per backlog person, refreshes nothing on a re-run, and resolves it when the person is linked (the real writer)" |
| 3. NULL games are unknown | OD-G6 test: NULL games, not backlog, no issue, and the NULL is kept |
| 4. accepted resolution respected | OD-G6 test: accepted, a re-run opens nothing, and the gate is clean. The negatives: "refuses an accepted resolution recorded against games the source no longer reports (OD-G6)". In the OD-G6 test, the writer's "no longer reported" resolution, an administrator link resolution and a blank resolution are each refused and refiled. In "opens one issue ...", an importer link resolution is followed by unlinking and a reopen |
| 5. changed evidence re-evaluated | OD-G6 test: games 3 to 4 opens a new issue (2 rows, 1 open). Linking resolves it: the "opens one issue ..." test |
| 6. idempotent | OD-G6 test re-run (all zero), the "opens one issue ..." re-run, and the bridged-base importer re-run (opened 0, refreshed 0, resolved 0, superseded 0) |
| 7. no override, link or player creation | OD-G6 test: the `draft_persons` row is byte-identical across each writer run. `draftguru_link_only_contract.py` 7.8b: the statement writes only `data_issues`. The link-only write set is unchanged (7.8) |

**OD-G6 delta validation** (head `57786dc8`, focused only, as main directed; `runs/odg6.out`):

- release-gates shared on a fresh copy: 86/0/0.
- DB-free `draftguru-import` + `data-overrides-source-contract`: 134/0/0.
- Python contracts: link-only 125/0, atomicity 69/0.
- Typecheck: exit 0.
- Corruptions `backlog` and `backlogstray`: each still fails "records the matching backlog as open data issues".

**Focused review of the delta** (`afldb-reviewer`, `a8a8cf7e`): PASS-WITH-MED.

- F-001 MED: no test proved that a writer or link resolution is refused as an acceptance. Applied in `57786dc8`:
  - an importer link resolution, then unlinked again, reopens;
  - "no longer reported" (games 0), then games back, reopens;
  - an administrator link resolution reopens;
  - a blank resolution reopens;
  - reverting to the accepted figure while a row is open refreshes the row and never closes it.
- F-002 LOW applied: a blank resolution is not an acceptance, in both the writer and the gate.
- F-003 and F-004 LOW applied: guards and wording.
- F-005 LOW not applied: the description wording "or record a reviewed decision" stays, because changing it would refresh every open row once.
- F-006 INFO: no in-repo surface writes an acceptance today. Under rule 4 ("where supported by the existing issue mechanism") an acceptance is an operator-written `data_issues` resolution.


## Files

`runs/` holds:

- the scripts: `setup.sh`, `env.sh`, `rebuild.sh`, `validate.sh`, `f7.sh`, `neg.sh`, `final.sh`, `odg6.sh`, `corrupt.mjs`,
  `measure.mjs`, `activity.mjs`;
- the summaries: `validate.out`, `neg-summary.txt`, `final.out`, `odg6.out`;
- the measurement JSON;
- the release-gates JSON reports: `release-gates.json` at `c3a3efec`, `release-gates-final.json` at `57786dc8`, and `release-gates-neg-spoonmove.json`.

`SHA256SUMS` covers every file in this folder.
