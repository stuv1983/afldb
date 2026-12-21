# Windows 122 DB-free failures: categorised breakdown (ISSUE-412 r2 S3)

Source: `D:\tmp\test-infra-20261221\win-final2-nodb.json` (preserved 22 Dec 2026 as `windows-source/win-final2-nodb.json.gz`, with the classifier inputs `failures.json` and `rows.json`; `windows-source/SHA256SUMS` hashes the uncompressed files) (round 1, Windows Node 26, no psycopg, no snapshots, d1a4eb7a): 14,157 passed / 122 failed / 209 skipped, plus 1 file-level failure (`tests/coach-reconciliation.test.ts`, 0 tests collected: its ~39 tests are unexecuted and in no total). 123 failure records in all (122 test ids + 1 file-level). Every record classified once, from the failure message text.

## Totals by category

| Category | Records | Meaning |
|---|---:|---|
| 1 missing Python psycopg | 101 | |
| 2 missing git-ignored snapshot | 20 | |
| 3 deliberately Linux-only | 0 | |
| 4 Node 26 (db-test-rebuild) | 1 | |
| 5 genuine cross-platform defect | 0 | |
| 6 other (Python tzdata) | 1 | |
| **Total** | **123** | 122 test ids + 1 file-level |

## By file

| File | Cat 1 psycopg | Cat 2 snapshot | Cat 4 Node 26 | Cat 6 tzdata | Total |
|---|---:|---:|---:|---:|---:|
| tests/after-siren-normalisation.test.ts | 31 |  |  |  | 31 |
| tests/brownlow-season-artefact.test.ts | 16 |  |  |  | 16 |
| tests/club-list-sources.test.ts | 5 |  |  |  | 5 |
| tests/coach-reconciliation.test.ts | 1 |  |  |  | 1 |
| tests/current-season-import.test.ts | 3 |  |  |  | 3 |
| tests/db-test-rebuild.test.ts |  |  | 1 |  | 1 |
| tests/draftguru-acquisition.test.ts | 2 | 9 |  |  | 11 |
| tests/draftguru-import.test.ts | 3 | 5 |  |  | 8 |
| tests/father-son-reconciliation.test.ts | 12 |  |  |  | 12 |
| tests/fitzroy-core-import.test.ts |  | 4 |  |  | 4 |
| tests/height-reconciliation.test.ts | 11 |  |  |  | 11 |
| tests/reference-data.test.ts | 4 |  |  | 1 | 5 |
| tests/sibling-reconciliation.test.ts | 13 |  |  |  | 13 |
| tests/v2-brownlow-production-correction.test.ts |  | 2 |  |  | 2 |

## Category 3 (deliberately Linux-only): none appear as failures

The declared Linux-only blocks (`skipIf(process.platform !== 'linux')`, `[requires Linux: ...]`, round-1 ruling D1) are in the 209 skips, not the failures: afl-api-cutover 60, prune-not-found 35, gap029-ops 27, deploy-release 25, special-records-replay-parity 19, afl-api-ingestion-safety 17, deploy-web-unit 15, etc. No failing id carries a Linux-only declaration.

## Category 5 (genuine cross-platform defect): none

Proven by experiment, not by inference. On the current worktree (d:\dev\afldb-issue-412b, Windows, Node v26.13.1, no psycopg, no snapshots) a diagnostic psycopg import stub (`D:\tmp\test-infra-20261222\win\stub\psycopg`, on PYTHONPATH only, nothing installed, no database call possible) was put in front of the Python resolver. Then `npx vitest run` of the nine psycopg-blocked files (club-list-sources, brownlow-season-artefact, after-siren-normalisation, father-son-reconciliation, height-reconciliation, sibling-reconciliation, coach-reconciliation, current-season-import, reference-data) gave **596 passed, 2 failed (598)**. The two failures are one tzdata test (cat 6) and one missing coach raw tar (cat 2). The stub makes the psycopg-presence assertion pass falsely; it is a diagnostic only, not evidence for those 10 preflight ids. So every cat 1 DB-free assertion passes on Windows once the import resolves: CRLF, path separators, spawn and quoting are all fine in these suites. No test or helper edit was needed.

## Category 6 (other): 1 record

- `tests/reference-data.test.ts` > standalone Python contracts (ISSUE-363 TST-5) > issue333_o2_contract.py exits 0 and prints its closing line. Message: `zoneinfo._common.ZoneInfoNotFoundError: 'No time zone found with key Australia/Melbourne'` from `tools/v2/issue333_o2_common.py:18` (`HOST_ZONE = ZoneInfo("Australia/Melbourne")`). Windows has no system IANA database; Python needs the `tzdata` PyPI package. It is not in `tools/rebuild/python-runtime.requirements.txt` or docs/testing.md (Linux uses /usr/share/zoneinfo). Missing Python dependency, not a defect in test or helper. Remedy: `<python> -m pip install tzdata` into the same interpreter.

## Category 4 (Node 26, owned by another worker): 1 record

- `tests/db-test-rebuild.test.ts` > ISSUE-316 ladder-season-scope package-provenance real interpreter resolution boundary (DB-free, retained C: fixtures) > loads the runner-style CommonJS TypeScript path with real type transformation. Message: child `Error: Cannot find module 'bound'` (tsx CJS resolver, `entry.ts` in a temp case dir; MODULE_NOT_FOUND). Not analysed further here.

## Category 1 remedy (101 records: 100 test ids + the coach-reconciliation file-level)

All fail with `ModuleNotFoundError: No module named 'psycopg'` (or the preflight assertion "python cannot import psycopg"), because the tools import psycopg at module top level even for DB-free paths (e.g. `tools/migration/common.py:29`, `enrich_birth_dates_from_club_lists.py:69`, `load_reference_data.py:38`, `build_brownlow_season_artefact_from_afl_api.py:210`). Ten of the ids are the explicit per-file preflight assertions (after-siren, brownlow-season, club-list, current-season, draftguru-acquisition, draftguru-import, father-son, height, reference-data, sibling); the rest are real contract tests.

Windows remedy: a Windows Python with psycopg and tzdata, named by `AFLDB_PYTHON`. docs/testing.md section 2 pins Python 3.12 + psycopg 3.3.4 Linux wheels only. The only Python on this workstation is 3.15.2 (`py -0`), and `pip install --dry-run` (nothing installed) shows psycopg-binary 3.3.4 has no cp315 wheel (available: 3.3.6 to 3.3.10, e.g. `psycopg-binary-3.3.10-cp315-cp315-win_amd64`). So either install Python 3.12 and a venv, or use 3.15 with a newer psycopg:

```
python -m venv D:\\path\\to\\venv
D:\\path\\to\\venv\\Scripts\\python -m pip install --isolated psycopg==3.3.10 psycopg-binary==3.3.10 tzdata
$env:AFLDB_PYTHON = 'D:\\path\\to\\venv\\Scripts\\python.exe'
```

(Dry-run: `Would install psycopg-3.3.10 psycopg-binary-3.3.10 tzdata-2026.6`.) Only the preflight/pin tests in db-test-rebuild.test.ts name 3.3.4 (a Linux build-record contract, other worker's file); no failing id depends on the version. The seeded integration suite is out of scope on Windows.

Could cat 1 be eliminated without weakening Linux coverage? Only by making product tools import psycopg lazily (tools/migration/*.py, tools/rebuild), which is out of S3's scope (src/tools) and also contradicts round-1's rule that an absent psycopg must fail, never skip. Not recommended; installing psycopg is cheap. No change made.

## Category 2 remedy (20 records)

Snapshot-contract tests (docs/testing.md section 3) pin counts and bytes of real accepted snapshots; synthetic substitutes would not test the same thing, so they cannot be eliminated without weakening Linux coverage. Missing, by file:

- draftguru-acquisition (9): `data/sources/draftguru/full-history-20260826` (42 CSV), `person-html-20260826` (sample.json, raw/persons), `annual-html-20260826` (parsed/rows.jsonl).
- draftguru-import (5): `data/sources/draftguru/annual-html-20260826/raw/years`.
- fitzroy-core-import (4): `data/sources/afltables/fitzroy_core/full-history-20260902` (player_stats_1909.csv, player_stats_2025.csv).
- v2-brownlow-production-correction (2): `data/sources/afl_api/fixtures/afl-api-2025-2026-10-20-014218`. This is the owner-withheld snapshot (S0b opt-in B0): **cannot be copied to Windows**; only the declared B0 opt-in applies.
- coach-reconciliation (1, hidden behind the cat 1 file-level until psycopg exists): `data/sources/afltables/coaches/coaches-20260905/coaches-20260905-raw.tar` (the worktree has only `coaches/parsed`).

Windows remedy for every non-withheld group above (draftguru, fitzroy_core, coaches tar): copy the staged trees from streamanator read-only (`scp -r` of the paths above; Linux staging of record is docs/testing.md section 3) into `data/sources/`. Files are git-ignored. Note draftguru-import and draftguru-acquisition tests fail cat 2 first; with snapshots but no psycopg they would still fail cat 1 (the gate and CLI tests spawn Python).

## Expected result after remedies

With AFLDB_PYTHON (psycopg+tzdata) and the staged non-withheld snapshot groups, the Windows DB-free failures should fall to: 1 cat 4 (db-test-rebuild, Node 26, other worker) + 2 withheld-fixture ids (v2-brownlow-production-correction, owner-withheld). Predicted, not run: psycopg and the snapshots are not installed here.

## Unreproduced observation (LOW/INFO)

Under the stubbed run, `tests/draftguru-acquisition.test.ts` > "tolerates CRLF from the query output and nothing else" failed once (292 ms) while three test files ran in parallel, and then passed in 9 further runs (3 files together x3, whole file x2, six concurrent copies). Message was not captured. Treated as a load flake while other workers were running; no evidence of a defect.

## Appendix: failing ids by file and category

### tests/after-siren-normalisation.test.ts  [cat 1] (31)
- AFLDB-ISSUE-412: the resolved Python imports psycopg (absence fails, never skips)
- after_siren.py normalisation classifies each file by its name and derives scored / effect / result per table
- after_siren.py normalisation keeps other-competition rows with their competition, supergoal notation and no premiership flag
- after_siren.py normalisation refuses a score that does not add up, a separator that disagrees with the margin, and a category that disagrees with the scores
- after_siren.py normalisation Shuey 2017: the [a] footnote is refused without an adjudication and is a goal to win after the extra-time siren with one
- after_siren.py normalisation King 1994: a miss in a 23-point win is refused until the end_of_regulation adjudication types it as a miss with no effect
- after_siren.py normalisation an uncited row needs a citation adjudication, and a score that does not add up needs a score_arithmetic one; both are recorded, neither may be stale
- after_siren.py normalisation strips the repeat marker from the name, refuses the same event in two files, and orders deterministically
- after_siren.py match resolution keys on season, round and both club organisations, and takes the clubs from the match
- after_siren.py match resolution reads the kicker first whichever side of the fixture the club was on
- after_siren.py match resolution separates a drawn final from its replay on the source's own points
- after_siren.py match resolution retries one round higher only in a season shaped by an Opening Round
- after_siren.py match resolution leaves match_id NULL for a season this database does not carry, and says so
- after_siren.py match resolution leaves match_id NULL for another competition without ever looking for one
- after_siren.py match resolution refuses a season it carries whose fixture it cannot find
- after_siren.py match resolution refuses a fixture whose score disagrees with the source's
- after_siren.py match resolution refuses a club name that is not exactly one organisation
- after_siren.py player resolution links the one player of that name in the match for the kicker club
- after_siren.py player resolution never reaches across to the opponent, and leaves the source spelling when nobody matches
- after_siren.py player resolution leaves same-name team-mates ambiguous rather than picking one
- after_siren.py player resolution separates same-name candidates by a generational suffix, and records that it did
- after_siren.py score confirmation confirms a goal against the kicker's own scoring line
- after_siren.py score confirmation treats an unrecorded statistic as unknown, never as zero
- after_siren.py score confirmation refuses a recorded zero, which contradicts the source
- after_siren.py score confirmation checks nothing for a kick that scored nothing
- after_siren.py artefact contract for the loader refuses a header that is not the tracked shape
- after_siren.py artefact contract for the loader refuses a duplicated event key
- after_siren.py artefact contract for the loader refuses an unknown enum value
- after_siren.py artefact contract for the loader refuses a premiership row of another competition
- after_siren.py artefact contract for the loader accepts the tracked artefact through load --validate-only, and its provenance agrees
- after_siren.py artefact contract for the loader writes only columns migration 089 declares

### tests/brownlow-season-artefact.test.ts  [cat 1] (16)
- AFLDB-ISSUE-412: the resolved Python imports psycopg (absence fails, never skips)
- brownlow season artefact: manifest and loader validation passes the loader's own offline validation through its CLI
- brownlow season artefact: manifest and loader validation passes the AFL API Brownlow season artefact contract (builder + D-233-2 loader)
- brownlow season artefact: manifest and loader validation refuses a tampered artefact (hash mismatch) through the same CLI
- brownlow season builder: override rule (§8.14.5) applies all five adjudications when the row names the exact recovery path
- brownlow season builder: override rule (§8.14.5) carries an unadjudicated mismatched recovery path through unchanged (no correction)
- brownlow season builder: override rule (§8.14.5) fails hard when an override names a recovery path the export does not carry
- brownlow season builder: override rule (§8.14.5) fails hard when an override names a legacy player the export lacks
- brownlow season builder: override rule (§8.14.5) refuses a gap-fill row (no recovery path) for a player the export already bridges
- brownlow season loader: unadjudicated recovery paths are rejected rejects each original recovery path and resolves each adjudicated path
- AFL API Brownlow builder: stable identity parity with classifyAflApiForwardIdentity agrees on the real tracked contract, and folds Jack Ross to players/J/Jack_Ross.html
- AFL API Brownlow builder: stable identity parity with classifyAflApiForwardIdentity agrees on a synthetic contract where continuing_url sorts after renumbered_url
- AFL API Brownlow builder: stable identity parity with classifyAflApiForwardIdentity both sides refuse a contract with a duplicated renumbered_url
- AFL API Brownlow builder: stable identity parity with classifyAflApiForwardIdentity both sides refuse a contract with a chain
- AFL API Brownlow builder: stable identity parity with classifyAflApiForwardIdentity both sides refuse a contract with a broken career-game continuity
- AFL API Brownlow builder: stable identity parity with classifyAflApiForwardIdentity both sides refuse a contract with a non-normalised path

### tests/club-list-sources.test.ts  [cat 1] (5)
- club-list canonical source contract (AFLDB-ISSUE-093 Phase 3) AFLDB-ISSUE-412: the resolved Python imports psycopg (absence fails, never skips)
- club-list canonical source contract (AFLDB-ISSUE-093 Phase 3) fail-closed source validation (no database touched) a missing expected file fails closed under --require-complete
- club-list canonical source contract (AFLDB-ISSUE-093 Phase 3) fail-closed source validation (no database touched) a file missing a required header fails closed before any write
- club-list canonical source contract (AFLDB-ISSUE-093 Phase 3) fail-closed source validation (no database touched) a nonexistent source directory fails closed
- club-list canonical source contract (AFLDB-ISSUE-093 Phase 3) fail-closed source validation (no database touched) a directory with no recognised files fails closed

### tests/coach-reconciliation.test.ts  [cat 1] (1)
- <file-level>

### tests/current-season-import.test.ts  [cat 1] (3)
- ISSUE-257 Slice 5 — replay/settle parity corpus (TypeScript vs the real Python) AFLDB-ISSUE-412: the resolved Python imports psycopg (absence fails, never skips)
- ISSUE-257 Slice 5 — replay/settle parity corpus (TypeScript vs the real Python) the real Python replay decision agrees with the corpus, and with TypeScript
- ISSUE-257 Slice 5 — replay/settle parity corpus (TypeScript vs the real Python) Python names EVERY offending key in one pass

### tests/db-test-rebuild.test.ts  [cat 4] (1)
- ISSUE-316 ladder-season-scope package-provenance real interpreter resolution boundary (DB-free, retained C: fixtures) loads the runner-style CommonJS TypeScript path with real type transformation

### tests/draftguru-acquisition.test.ts  [cat 1] (2)
- AFLDB-ISSUE-412: the resolved Python imports psycopg (absence fails, never skips)
- DraftGuru bridge import gate (plan / verify, read-only) DSN guard, read-only discipline, hash pins, classification refusals, verify checks and the no-artefact guarantee all hold on the real tool

### tests/draftguru-acquisition.test.ts  [cat 2] (9)
- snapshot layout the frozen CSV corpus itself is intact (42 files, expected years)
- frozen Stage B1 sample (local snapshot) rebuilds byte-identically from the accepted Stage A snapshot
- frozen Stage B1 sample (local snapshot) is the frozen 120 / 8 / 68 / 30 / 14 contract over the accepted Stage A label
- Stage B1 real-source person fixtures are faithful excerpts of the acquired bytes (local snapshot only)
- Stage B2-2 event-kind mapping contract classifies every observed Stage A label, with nothing left over
- Stage B2-2 event-kind mapping contract treats the missing Draft column as null, never as a sentinel string
- Stage B2-2 event-kind mapping contract keeps the label byte-exact: no trimming, folding or case collapse
- Stage B2-2 event-kind mapping contract reproduces every derivable signing_kind from Stage A by the frozen head rule
- Stage B2-2b club resolution contract matches the real Stage A club population

### tests/draftguru-import.test.ts  [cat 1] (3)
- AFLDB-ISSUE-412: the resolved Python runs and imports psycopg (absence fails, never skips)
- DraftGuru importer — privileges and transaction rolls back on failure and commits data + status once (scripted connection)
- DraftGuru importer — --link-only write set, no-Stage-A, child partition, preconditions, authority, CLI, atomicity and the gate's link-only plan/verify all hold on the real tools

### tests/draftguru-import.test.ts  [cat 2] (5)
- DraftGuru importer — Phase A against the accepted snapshot validates the whole input set without a database
- DraftGuru importer — Phase A against the accepted snapshot accepts a well-formed synthetic bridge dataset
- DraftGuru importer — Phase A against the accepted snapshot refuses a bridge that binds one AFL Tables identity to two persons
- DraftGuru importer — Phase A against the accepted snapshot refuses a bridge whose identity is not the canonical profile form
- DraftGuru importer — Phase A against the accepted snapshot refuses a bridge keyed on a non-canonical player_url

### tests/father-son-reconciliation.test.ts  [cat 1] (12)
- AFLDB-ISSUE-412: the resolved Python imports psycopg (absence fails, never skips)
- father_son.py name normalisation strips the listed marker, punctuation, middle initials and the generational suffix
- father_son.py resolution rules resolves son and father by name, era window and club lineage, with the suffix rule deciding same-name pairs
- father_son.py resolution rules classifies pre-draft and rookie selections from the list's own pick column
- father_son.py resolution rules a son with 0 listed games and no candidate is a non-player; one with games needs an adjudication
- father_son.py resolution rules a father with a state-league or administrator annotation and no candidate is unlinked; a plain games figure needs an adjudication
- father_son.py resolution rules a father who matches by name and era but never played for the club's lineage refuses without an adjudication, and an explicit unlinked adjudication is honoured
- father_son.py resolution rules the Brisbane Lions lineage admits Fitzroy and Bears games; no other organisation borrows
- father_son.py resolution rules refuses an ambiguous son, a stale adjudication, an unused adjudication and a repeated pair
- father_son.py accepted artefact accepts a well-formed artefact and measures it
- father_son.py accepted artefact refuses a status that disagrees with its profile, a duplicate key, a repeated pair, a pre-draft pick and a bad competition
- father_son.py accepted artefact the tracked artefact validates offline through the loader, and its adjudications are exactly the seven recorded

### tests/fitzroy-core-import.test.ts  [cat 2] (4)
- fitzRoy source row corrections leaves exactly the two genuine Round 10 rows
- fitzRoy source row corrections leaves the younger player's other appearances untouched
- fitzRoy source row corrections corrects exactly two rows and nothing else in 1909
- blank Player fallback covers the four real 2025 players, retaining all 79 rows

### tests/height-reconciliation.test.ts  [cat 1] (11)
- AFLDB-ISSUE-412: the resolved Python imports psycopg (absence fails, never skips)
- enrich_heights reconciliation maps on club + games + goals + exact season set + the source name
- enrich_heights reconciliation folds the renamed clubs into the register club, and refuses an unknown one
- enrich_heights reconciliation fails closed when the facts fit but the name is spelled differently
- enrich_heights reconciliation separates two same-name players at one club by their facts, and refuses when it cannot
- enrich_heights reconciliation is unmatched when a game count differs (a current player without the in-season rows)
- enrich_heights reconciliation rejects differing goals with otherwise identical facts/name, including literal blank register Goals
- enrich_heights reconciliation keeps multiple named candidates ambiguous even if a jumper favors one
- enrich_heights reconciliation keeps disjoint nonempty jumpers informational for an otherwise mapped identity
- enrich_heights reconciliation never merges split raw URLs to satisfy a combined games/goals/season-set claim
- enrich_heights reconciliation keeps an unknown or implausible height as null without affecting identity

### tests/reference-data.test.ts  [cat 1] (4)
- load_reference_data.py AFLDB-ISSUE-412: the resolved Python imports psycopg (absence fails, never skips)
- load_reference_data.py --print-plan validates the datasets and is deterministic
- load_reference_data.py cascade guard behaves correctly (tests/python/reference_cascade_contract.py)
- standalone Python contracts (ISSUE-363 TST-5) brownlow_afl_api_season_rehearsal_contract.py exits 0 and prints its closing line

### tests/reference-data.test.ts  [cat 6] (1)
- standalone Python contracts (ISSUE-363 TST-5) issue333_o2_contract.py exits 0 and prints its closing line

### tests/sibling-reconciliation.test.ts  [cat 1] (13)
- AFLDB-ISSUE-412: the resolved Python imports psycopg (absence fails, never skips)
- family_siblings.py helpers splits listed clubs on the export's separators, maps organisation spellings, and reads the title birth year
- family_siblings.py helpers labels what the source evidences: brothers, twin brothers, sisters, else the export's label
- family_siblings.py resolution rules resolves by name, suffix and listed club; orders each pair deterministically with roles travelling
- family_siblings.py resolution rules a same-name pair narrows by the listed club, then by the title birth year only when every candidate is dated
- family_siblings.py resolution rules listed clubs all outside the VFL/AFL are unlinked whatever the name matches; no candidate is unmatched
- family_siblings.py resolution rules an adjudication decides an ambiguous member, must be needed, and an explicit unlinked one is honoured
- family_siblings.py resolution rules a supplement adds an explicitly evidenced pair the export lacks; a stale or non-identity supplement refuses
- family_siblings.py resolution rules two people who both resolve to canonical players are brothers whatever the export called them; the men's competition decides
- family_siblings.py resolution rules refuses a self-pair, merges a family listed twice into one pair, and refuses two unlinked namesake pairs
- family_siblings.py accepted artefact accepts a well-formed artefact and measures it
- family_siblings.py accepted artefact refuses a status that disagrees with its profile, a duplicate or unordered pair, a self-pair, a repeated key and an unevidenced brothers label
- family_siblings.py accepted artefact the tracked artefact validates offline, its adjudications are exactly the eight recorded, its supplements are the fourteen evidenced pairs, and its reconciliation counts hold

### tests/v2-brownlow-production-correction.test.ts  [cat 2] (2)
- Brownlow fixture-identity prerequisite (stage B0) loads the retained authentic snapshot: 212 records, four finals refusals, stable digest
- Brownlow fixture-identity prerequisite (stage B0) refuses a single changed byte in a retained fixture file


## Final Windows run at round 2 (22 Dec 2026, workstation, Node v26.13.1)

`npx vitest run --exclude "tests/integration/**"` in `D:\dev\afldb-issue-412b` at `1c7bc2c2`'s test tree (no `.env`,
`AFLDB_TEST_DATABASE_URL` unset, `AFLDB_PYTHON` = an isolated venv with Python 3.15.2 + psycopg 3.3.10 + tzdata, the
1,219 git-ignored snapshot files copied by name from the Linux workspace, nothing under `afl_api/fixtures`):
**220 files, 14,552 tests: 14,325 passed, 0 failed, 227 skipped** (`windows/win-final-nodb-summary.txt`).

An earlier pass of the same tree without the snapshots staged gave 21 failures, all one named prerequisite (20
"Required git-ignored source snapshot is missing", 1 DraftGuru gate check stopping at the missing snapshot directory)
plus **one genuine defect introduced in round 2 and fixed**: `tests/v2-season-seal.test.ts` writer inventory found the
new `tools/dev/prepare-brownlow-clean-clone.ts` (it UPDATEs `brownlow_round_votes`) unclassified; it is now `offline`.

Skips (227) = 23 of the 24 Linux skips (all but the `db-test-rebuild` non-22 inverse test, which RUNS on Node 26) +
`db-test-rebuild` 19 (16 guard cases `[requires Node 22]`, T3 included, and 3 symlink/POSIX-path cases) + 185
pre-existing platform-declared skips: `afl-api-cutover` 60, `prune-not-found` 35 (4 of them PR #90's
`[requires Linux]`), `gap029-ops` 27, `deploy-release` 25, `afl-api-ingestion-safety` 17, `deploy-web-unit` 15,
`b1a-successor-lib` 3, `afl-api-lineup` 2, `db-promotion-check` 1. Linux is authoritative; none of the 185 or the
16 Node-gated cases is skipped on Linux Node 22.
