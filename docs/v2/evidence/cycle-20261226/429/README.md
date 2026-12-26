# AFLDB-ISSUE-429: results with no provider id and two meetings of the same clubs (stream 429, c1226)

Continues `../../cycle-20261224b/429b/README.md` and replaces its first and last limits. No migration, grant or stored row
changed. Production was not contacted. Code: `src/lib/fixtures/played.ts`; one line in `src/db/queries/admin-fixtures.ts`
puts the new reason among the "uncertain" warnings.

## The failure

A provider match id decides first and was not affected. Without one, a fixture was linked to the only result in its season,
round and pair when the dates also agreed. The league can exchange the round and date of two meetings while the stored
fixtures are out of date. The result of game B then sits exactly where the stored row of game A says A is.

The link was wrong only when all of these held:

1. the result has no provider id, or the fixture is an administrator's and has none while the fixture that owns the
   result's id is not held;
2. the fixture's round is out of date, and the other meeting was played in it;
3. one of these is true:
   - the result has the fixture's date and home side;
   - the pair has no other fixture still without a result. Then a reversed home side did not stop the link (two exchanged games
     with opposite home sides both read "Played (home/away reversed)"), and for an administrator's fixture neither did another date.

## The rule now

Read top to bottom; the first row that applies decides. "Pair" means the same season and the same two clubs.

| # | Stored facts | Decision | Reason shown to administrators |
|---|---|---|---|
| 1 | The fixture is void | unplayed | none |
| 2 | One result has the fixture's provider id, between the same clubs | **linked** (marked when home and away differ) | none |
| 3 | Two results have its id, or the one that does is between other clubs | ambiguous, not linked | `duplicate_provider_id`, `provider_id_club_conflict` |
| 4 | No result in its round for the pair | unplayed | a hint when another meeting may be this game |
| 5 | Two or more results in its round for the pair | ambiguous, not linked | `several_candidates` |
| 6 | One result there, with another provider id | unplayed | `provider_id_contradicts` |
| 7 | One result there, owned by another fixture's provider id | unplayed | `claimed_by_provider_id` |
| 8 | Another fixture claims that result by round and pair (a cancelled fixture gives way to a scheduled one) | unplayed | `competing_fixtures` |
| 9 | The date differs and the fixture is a provider's; or the date or the home side differs and the pair has another fixture with no result | unplayed | `date_not_confirmed` |
| 10 | **New.** The result could be another stored meeting of the pair | unplayed | `meetings_not_distinguished` |
| 11 | None of these | **linked** by round and pair (marked when home and away differ) | none |

**Row 10.** Another meeting is another fixture or another result of the pair, of the same round type. The result could be it when:

- it has the result's home side; or
- the result's home side is not this fixture's, whatever the other meeting's is.

It does not count when:

- it is a void fixture, or a cancelled one (unless this fixture is cancelled too);
- ids prove it is a different game: this fixture has a provider id, and the other fixture's own id already has its result, or
  the other result has a different id. An administrator's fixture has no id, so nothing is proven for it.

Only provider ids and the home side tell meetings apart. Round, date and venue never do, because a reschedule changes them.
Nothing is ever chosen because it is nearer. An unlinked fixture stays on the season page with its own status and gets the
"Unplayed — check" warning naming the result.

**Cancelled fixtures (review L-9).** A cancelled fixture still reads "Cancelled". Administrators now see the reason when row 9 or 10
stopped the link.

## What this still cannot do

A result with no provider id, or an administrator's fixture with none, can still be linked to the wrong game in two cases:

1. **The result's own meeting has no scheduled fixture stored** (never stored, held back, void or cancelled), and no other stored row
   raises the doubt in row 10. Other rows of the pair can be stored: for example a third meeting that has its own result by id.
2. **The result's own meeting is stored with the other home side:** its home side changed and the stored row is out of date. One
   meeting changing sides is enough.

Two more points:

3. A provider id is trusted.
4. **Cost:** when a pair has two meetings with the same home side and the results have no ids, neither is linked, even after both are
   played. Results from the AFL API settle carry ids. All 866 results that shared DEV holds for 2023 to 2026 come from AFL Tables
   and have none (review rev-429). If 2027 were loaded or rebuilt from that source, a same-home pair would stay unlinked.

**Review L-8 is not changed.** An administrator's fixture that is not linked is not locked, and row 10 adds same-home pairs to
that. The operator needs the edit to correct or void the wrong entry. The match record is never touched.

## Effect on history

`scripts/history.mts` gives every one of the 17,056 stored matches (130 seasons, isolated rebuilt database) one fixture and runs the
matcher from `95ccc05f` and the new one. `results/history.json` has every figure. **These fixtures are generated.**
Shared DEV (read-only query, 26 December 2026) holds three fixtures, all for 2027, and no 2027 result, so no link that exists there changes.
Production was not read.

| Fixtures | Ids | Before: right / wrong / not linked | After: right / wrong / not linked |
|---|---|---|---|
| As the match was recorded | on both sides | 17,056 / 0 / 0 | 17,056 / 0 / 0 |
| As the match was recorded | missing on either side or both | 17,040 / 0 / 16 | 16,700 / 0 / 356 |
| Out of date: every pair that met exactly twice had its two rounds and dates exchanged | on both sides | 17,056 / 0 / 0 | 17,056 / 0 / 0 |
| The same | missing on either side or both | 5,220 / **11,820** / 16 | 4,926 / **0** / 12,130 |

- **Cost with correct fixtures and no ids:** 340 links (2.0%), all between clubs that met more than once with the same home side.
  Since 2000 it is 8 of 5,327: four in 2023, two in 2024 and two in 2026. The rest are 1898 to 1907, 1916, 1917, 1943 and 1987 to 1989.
- Every pair with one meeting stays linked, and so does every ordinary home-and-return pair.
- The 16 not linked before are rounds with two results for one pair, such as a replayed final.


## Tests

| Owner requirement | Test (`tests/public-fixtures.test.ts` unless named) |
|---|---|
| Exact failure conditions, reproduced | "every stored state of two meetings…" (3,840 states); "two meetings that exchanged round and date…" |
| Provider identities stay authoritative | same tests; "…settles a result without one by elimination"; `tests/integration/public-fixtures.test.ts` |
| Several meetings of the same clubs | "the other meeting may be stored only as a result…"; "real same-home pair…" (2023, 2024, 2026) |
| Exchanged dates, home and away changes | "opposite home sides tell the two meetings apart…"; generated "swapped dates", "home and away changes" (new) |
| Postponed and rescheduled | "real same-home pair…"; generated "postponed fixtures", "cross-round rescheduling" |
| Stale fixture data | generated "stale provider data", "delayed results and incomplete updates" |
| History and valid links kept | "Effect on history" above |
| Ambiguous matches refused, never by proximity | "every stored state…": no wrong link while another stored row has the result's home side |
| One unresolved fixture does not stop others | "an unresolved pair never stops the rest of the season…" |
| Deterministic and idempotent | "every stored state…": every order of fixtures and results gives the same answer |
| Known limit 5 | "an administrator's fixture and a result whose provider fixture is not held" |
| L-9; admin reader and warning | "a cancelled fixture says why…"; `tests/integration/admin-fixtures.test.ts` "two entries with one home side…" |

- **Two-meeting states:** ten kinds of change, each fixture held current, held stale or missing, with and without ids. Wrong links
  fell from 313 to 100. In 54 nothing else of the pair is stored; in 46 every other stored row has the other home side. The test
  has no third meeting and no cancelled or void fixture. The independent review generated those (80,000 seasons) and found no wrong link outside
  limits 1 and 2.
- **Generated seasons:** 300 for each of nine scenarios. One case is excluded: a result with no id on the fixture's own round and date,
  when no other scheduled fixture or result of the pair has that result's home side (part of limits 1 and 2). It covers no game in
  seven scenarios, 5 in "delayed results" and 51 in "home and away changes".
- **Changed expectation:** the four real same-home pairs used to expect both games linked when the results had no ids. They now expect
  neither, which is the owner's rule for ambiguous matches. With ids both are still linked.
- **On the previous code** 19 of the 147 tests in this file fail. Thirteen single changes to the new rules each make at least one fail.

## Runs

Code revision `5bcb7d919d05b60ca2b9d3f124cd89f2405b069c`; later commits change only `docs/v2/evidence/`. Host streamanator, Node 22.23.2,
isolated PostgreSQL 16 on 127.0.0.1:55900, seeded base.

| Check | Result |
|---|---|
| Fixture integration (public-fixtures, admin-fixtures, settle-afl-api-fixtures, v2-fixture-writer) | 176 passed, 0 failed, 0 skipped; exit 0 |
| `test:preflight`, `typecheck`, `lint:gate` | exit 0 each |
| Full DB-free suite | 15,186 passed, **2 failed**, 25 skipped; **exit 1** |
| `tests/db-test-rebuild.test.ts` alone, first time | 1,220 passed, **1 failed**, 1 skipped; **exit 1** |
| The same file alone, second time | 1,221 passed, 0 failed, 1 skipped; exit 0 |
| `scripts/history.mts` | exit 0 |

Both failures were 30-second timeouts in `tests/db-test-rebuild.test.ts`, in tests that do not use fixture code: "only the ISSUE-316
rehearsal launch installs the guard" and "the provider/match namespace is absent from every tracked AFL API data file". The first
passed on both later runs. The second reads every data file in the checkout (577 MB with the staged snapshots). It took 116 s on
the first run alone, and 5.3 s and 2.4 s once the files were cached. Slow disk reads while other jobs ran are the likely cause, not
proven. No timeout or assertion was changed. The full suite has not passed in one run at this revision.

