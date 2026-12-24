# AFLDB-ISSUE-431: voiding a provider fixture that the provider has replaced

Owner decision, 24 December 2026: "allow admins to void replaced fixtures, as recommended". The recommendation was: only for
fixtures AFLDB reports as replaced, with a reason and an audit record. Built on ISSUE-429 including `claude/c24b-429b`.

## What an operator can do

On `/admin/fixtures/<season>/<fixture>`, a Super Admin sees "Void this replaced fixture" only when AFLDB reads the fixture as
replaced. They open it, read a confirmation that names the fixture and its provider match id, give a reason, and confirm.
Every other edit of a provider-owned fixture is still refused (D-229-6).

## What the server checks

`voidReplacedFixture()` ignores what the page showed. In one transaction it takes the season's fixture lock, then the fixture
row, then the two clubs' results that season, and reads the fixture's state again. It voids only when all of these hold:

- the row is owned by `afl_api` and has status `scheduled`;
- it has no linked result and no conflicting id evidence;
- AFLDB still finds it replaced (`superseded_identity`): the same two clubs have a result on this fixture's own date under
  another provider match id;
- the row has not changed since the page was loaded.

A postponed fixture has no date, so it can never meet that test and is always refused; so is one marked "uncertain". The same
clubs can meet twice with the same home side, and nothing stored tells such a game from a replaced one.

The season lock comes first because the fixture settle takes it first. The opposite order could deadlock.

It writes `status`, `status_reason` and `updated_at`, plus one `data_edits` row holding the old and new values, both provider
match ids and the reason. If the audit row cannot be written, the void is rolled back. It writes no `data_overrides` row,
because the replay would turn the fixture into a manual one (D-229-7). It needs no migration and no new grant: the writer
suite runs it as the restricted import role.

## What the settle does afterwards

| The feed says about the old id | Result |
|---|---|
| nothing | untouched |
| postponed, cancelled or abandoned | kept void, reported as `void_retained` |
| scheduled, exactly as it was held | kept void, reported as `void_retained` |
| a result (`CONCLUDED`) | kept void, reported; the played match is listed as having no fixture |
| scheduled with any changed detail, such as a new date | the whole season settle refuses with `void_row_reobserved`, and nothing is written |

It never un-voids the row and never creates a second one. The last case is deliberate, and it stops that season's fixture
updates until someone reviews it. Before this change, any mention of a void row refused the settle, so a
replaced fixture that the provider still listed would have blocked the season every night.

## Limits

- **The common case is not covered.** A game postponed and then reissued on a new date under a new id is "uncertain", so its old
  row cannot be voided and stays "Postponed" on public pages.
- **A mistaken void cannot be undone in AFLDB.** The approval covers voiding only. The remedy is a reviewed operator SQL
  change, using the old values in the audit row.
- **A rebuild or promotion does not carry the void.** Provider fixtures are re-ingested with a new `fixture_key`. If the
  provider still lists the old id, it returns as a live fixture and must be voided again. The audit row
  follows the provider match id to the new row (`promotion-inventory.ts`; before this change it could not, and one void would
  have stopped the next promotion that renumbers ids). If the provider no longer lists the old id, the promotion check still
  stops and asks for a decision on that audit row, as it does for every audit row it cannot match.
- A result under the old id that is committed just after the void is not linked to it. It appears in the season diagnostics as
  a played match without a fixture.

## Evidence

`results/` holds the test and browser output; `scripts/` holds the browser proof. The host, revision and exit codes are in
each file.
