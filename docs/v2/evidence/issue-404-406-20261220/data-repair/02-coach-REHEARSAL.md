# AFLDB-ISSUE-404: coach repair rehearsal (D, G, P)

Run 20-21 Dec 2026 by the coach worker on the DEV host in a workspace of its own, `/mnt/ssd/afldb-i404-coach-20261220T1650/`: a private disposable PostgreSQL 16.16 cluster
(own data directory, own socket, port 55433, loopback only, password-protected role), restored from a read-only `pg_dump` of `afldb_dev` (taken as `afldb_backup`,
51,002,933 bytes, restore with 0 errors). **`afldb_dev` was never written; production was never reached.** Verbatim output: `02-coach-REHEARSAL-transcript.txt`.

Restored counts: 386 coaches, 32,034 match_coaches, 17,056 matches, 13,365 players, 122 data_overrides, 8 data_edits, 5 auth_users (6 once W-HOF's actor is created).
Importer inputs: the repository's `data/sources/afltables/fitzroy_core` (`full-history-20260902`) and `coaches-20260905`, from a `--no-hardlinks` clone of the repository at 9393220a with no `.env`.

## 1. Order and results (rehearsal databases `afldb_i404_*_rehearsal`; packets run as `afldb_owner`)

| Step | Result |
|---|---|
| `00-actor-apply.sql` (W-HOF) | `ACTOR CREATED: auth_users.id 40 ... disabled, no password, no TOTP` |
| `02-coach-verify.sql` (before) | 11 sides: no coach; Adamson no games; Len Thomas 25 games / 7 North Melbourne 1940; "coaches without a match row" 3 (Carr 243, Fraser 293, Adamson 315); the four people at the source spellings |
| `02-coach-apply.sql` | `D APPLIED: 11 match_coaches + 11 data_overrides + 11 data_edits`; `G APPLIED: 4 coaches + 4 players ..., 8 data_overrides + 8 data_edits`; `COACH REPAIR VERIFIED IN TRANSACTION: match_coaches 32034 -> 32045, data_overrides 122 -> 141, data_edits 8 -> 27` |
| `02-coach-verify.sql` (after) | Adamson 11 games 1940-1940; Len Thomas still 25 / 7; "without a match row" 2 (Carr, Fraser); the four people corrected; **every "excluding the target rows" fingerprint identical to before** (table below) |
| `02-coach-apply.sql` again | `ALREADY APPLIED, 0 writes`; the verify output is byte-identical to the previous one |
| importer re-run (section 5) | survival proved |
| `02-coach-rollback.sql` | `D ROLLED BACK ...`, `G ROLLED BACK ...`, `COACH ROLLBACK VERIFIED IN TRANSACTION` |
| `02-coach-rollback.sql` again | `NOTHING TO ROLL BACK (already in the before-state), 0 writes` |
| `02-coach-verify.sql` (after rollback) | all ten fingerprints (every table except `auth_users`, which the packet never touches) **equal the original, untouched copy** (`FINGERPRINTS-EXACTLY-RESTORED`) |

## 2. Fingerprints (md5 of every row as `to_jsonb`, ordered by key), before and after the apply

| Table | rows before | rows after | "excluding the target rows" md5 (before = after) | "full" md5 before | "full" md5 after |
|---|---|---|---|---|---|
| match_coaches | 32034 | 32045 | `cf3758cf2ae0169f5a55cc784311a273` (32034) | `cf3758cf...` | `7b09f29c39e0823331258ca6335f72f4` |
| coaches | 386 | 386 | `03c799d4aa16c4361b852bfb0a7628ac` (382) | `4424fa04...` | `5856e737...` |
| players | 13365 | 13365 | `ac423d5d7700095085e938894d882df3` (13361) | `2a7b8ae2...` | `6cd57a2a...` |
| data_overrides | 122 | 141 | `f1764882b397b1fe8ac5b4e048833e77` (122) | `f1764882...` | differs (19 rows) |
| data_edits | 8 | 27 | `8cd360ce37c9eb9ab284bb6b6e165ae1` (8) | `8cd360ce...` | differs (19 rows) |
| auth_users | 6 | 6 | `30257170a7fd6a057af484f2c6ee69d2` (all rows) | same | same |

The same comparison runs **inside** the apply and rollback transactions (any difference raises and rolls back), so the proof does not rest on the verify file alone.

## 3. Negative tests (all STOP with nothing written; transcript section `negative-tests.txt`)

1. default `expected_db=afldb_dev` while connected to a rehearsal database: `STOP: connected to ... but expected_db is afldb_dev`
2. actor absent: `STOP: 0 auth_users rows match ...; run the actor step first`
3. `expected_db=afldb_prod` through the DEV file: `STOP: expected_db afldb_prod is not afldb_dev or a *_rehearsal database`
4. the PROD file on a rehearsal database: `STOP: ... this packet targets afldb_prod`
5. actor enabled (`disabled_at` NULL): `STOP: auth_users 40 is not the exact attribution-only actor`
6. a pre-existing (inactive) override on a target key: `STOP: the 4 name corrections are not uniformly before or after (before 3, after 0, other 1)`
7. mixed state (one of the 11 sides removed after an apply): apply and rollback both `STOP: the 11 Adamson sides are not uniformly before or after (before 0, after 10, other 1)`
8. a coach display name drifted to a third value: STOP (reported through the D family first in that test, because D is classified before G)

## 4. Search and URL checks on the repaired copy

* `searchPlayers` returns the person first for both spellings of all four names (new integration test, section 8); `players.search_name` is unchanged (`paddy obrien`, `peter odonohue`, `john oneill`, `gary odonnell`); `players.slug` is unchanged (`paddy-obrien`, ...); the coach rows keep `name_key`, `afltables_coach_path`, `given_name`, `surname`.
* `afldb_normalise_name("Paddy O'Brien") = afldb_normalise_name("Paddy OBrien")` for the three players whose letters did not change; for John the coach's normalised name changes from `john oneil` to `john oneill` (a spelling correction); the packet asserts both.
* An old coach slug: `tests/coach-slug.test.ts` pins that `paddy-obrien-350` parses to id 350, that the corrected slug is `paddy-o-brien`, that the two differ (the page's `permanentRedirect(coachPath(...))` branch), and the target path `/coaches/paddy-o-brien-350`.

## 5. Importer survival (D and G)

`import_match_coaches.py --label coaches-20260905 --fitzroy-label full-history-20260902` (baseline only; its dry run produced 32,034 assignments, equal to the restored database, so the baseline input reproduces DEV).
It was run twice: on the repaired copy and on a **control** copy that had the same data but no repair.

* Repaired copy, after the run: Adamson 11 `manual_admin_edit` rows on the same 11 matches (one override each, one audit row each), Len Thomas 25 / 7, the four corrected names still in place for coaches and players. The importer printed `match_coaches 32034 ... (stale removed 0)`: the stale-delete removes only `afltables` rows, never the manual ones.
* The importer itself rewrites `import_batch_id` and timestamps on rows it upserts, so the "full" md5s of `match_coaches` and `coaches` move on any importer run. The meaningful comparison is with the control: after the importer, the repaired copy's "excluding the target rows" fingerprints equal the control's for match_coaches (`9012371b1f88f9ad9e1cddad16b10190`) and coaches (`24f103fd0ad6d3729bffd2c56a963dd9`), and players, data_overrides, data_edits are equal as well. So the repair is the only difference, and it is stable (`EXCLUDING-FINGERPRINTS EQUAL THE CONTROL`).
* `02-coach-rollback.sql` runs cleanly after an importer run (the replayed rows classify as the exact repaired state).

## 6. Production stand-in

The two production files were run on a database named `afldb_prod` in the private cluster (a restored copy of DEV plus the actor, **not production**): no approval flag, a false flag, a database with another name, the DEV file refusing the production name, apply, apply again, verify, rollback, rollback again, then the fingerprints equal the source copy. See `02-coach-PROD-PACKET.md` and the transcript section `prod-stub-rehearsal.txt`. The stand-in lives only in the private cluster and was removed with the workspace.

## 7. Presentation (P) and visual evidence

Unit: `tests/coaches.test.ts` (new /coaches describe, 4 tests), `tests/coach-slug.test.ts` (4 new), `tests/site-design-parity/fixtures-coaches.ts` (the index fixture now holds a NULL-games row and a zero-games row, so the parity harness still sees both cells).
Browser evidence is under `02-coach-ui-evidence/`: `before-*` (the base code on the unrepaired copy: Adamson, Carr and Fraser all with 0 games) and `after-*` (the changed code on the repaired copy: Carr and Fraser not recorded; Adamson 11), for Classic, Footy Record, Stats Desk and Club Archive, 390 and 1440 px light, and 390 px dark as a spot check; per design a `*-facts.json` with the extracted summary sentence, page title, meta description and the text of the Carr, Fraser, Adamson and Len Thomas rows. Reference = the base code of this branch (origin/main e042beca for `src/`).
Method: `next dev --webpack` on loopback in the host workspace, the design chosen the supported way (`AFLDB_SITE_DESIGN` plus `AFLDB_SITE_DESIGN_ALLOW_UNREADY=1`, a live-path proof only, not a readiness claim), Chromium 1234 from the repository's Playwright, `afldb-theme` set in localStorage for the dark capture. The cookie banner and the Next dev indicator are in frame; they are not part of the page under test. The shots are of the top of the table and of the Josh Carr row.

## 8. Tests run (counts)

Windows worktree (`D:\dev\afldb-issue-404`): `npx vitest run tests/coaches.test.ts tests/coach-slug.test.ts tests/site-design-parity.test.ts tests/site-design.test.ts` = **4 files, 1811 tests passed**; `npx tsc --noEmit` exit 0, no output; eslint on the 9 touched source and test files clean.
DEV host, repaired and unrepaired disposable `_test` copies (`AFLDB_TEST_DATABASE_URL` on the loopback port of the private cluster):
* `tests/integration/player-family-and-coaching.test.ts` + `tests/integration/nl-answers-cross-domain.test.ts`: **57 tests passed on each of the two copies** (35 + 22).
* `tests/integration/coach-comparison-route.test.ts`, `nl-answers-coaching.test.ts`, `club-coach-records.test.ts`, `coach-head-to-head.test.ts` on the repaired copy: **4 files, 79 tests passed**.
The new integration tests are written to hold whether or not the repair is applied (the expected Adamson count follows the data, and the apostrophe tests accept either spelling while asserting the coach and player agree and the stored slug/search forms are stable).
