# Owner decisions: release-gate restoration (ISSUE-108 successor) and ISSUE-414, 22 Dec 2026

Branch `claude/release-gates-runtime-20261222`. Each decision below changes or retires an owner-approved release
criterion, so it is prepared here and NOT taken by the stream. The rest of the work does not depend on any of them:
every option leaves the suite green on the seeded base.

## OD-G1: `unlinked_player_with_games` has no writer (release gate #3)

**Question.** "Records the backlog as open data issues" required one open `unlinked_player_with_games` data issue per
matching-backlog person. No canonical stage writes that issue type (AFLDB-ISSUE-090 §27.5; the only writer was the
tombstoned `import_draft.py`). `import_draftguru.py` sets `draft_persons.is_matching_backlog` but files no issue. On the
seeded, bridged base the backlog is 0, so the pairing holds vacuously.

**Applied now (no decision needed):** an armed count equality (open issues = backlog people), which turns red at the
first backlog person, and a title-tagged `[tracked gap: …]` skip that keeps the original requirement whole.

**Options.**
- **A (recommended): keep the tracked gap and schedule the writer** (the DraftGuru importer files and resolves one
  `unlinked_player_with_games` issue per backlog person, in the same transaction that sets the flag). The gap test is
  then un-skipped unchanged.
- B: retire the requirement. The backlog stays visible through `draft_persons.is_matching_backlog` (admin draft surfaces);
  the gap test and the count equality are deleted, and §9 records the retirement.
- C: keep the gap with no scheduled writer (status quo with a visible marker).

## OD-G2: the birth-date stage files no issue for a disagreement (release gate #5)

**Question.** "Opens a data issue for every disputed date" required a `dob_conflict` issue wherever a source disagrees.
The canonical loader `enrich_birth_dates_afltables.py` fills only NULL dates and REPORTS a disagreement in its output,
but files no data issue. On the seeded base two players carry a club-list date that disagrees with their stored fitzRoy
date and have no issue: player 6356 `players/J/Jack_Hayes1.html` (stored 1997-03-06, club list 1996-03-06) and player
11113 `players/R/Roan_Steele.html` (stored 2002-09-19, club list 2001-10-22). The stored dates are retained (gate #4
holds), but the disagreement is not recorded for adjudication.

**Applied now:** `dob_disputed` ⇔ open birth-date issue is armed both ways (the issue ⇒ flag direction BASELINE-PINNED,
because the D5 recompute is scoped to the players a run touched), and the original requirement is a `[tracked gap: …]`
skip that names those two players when run.

**Options.**
- **A (recommended): keep the tracked gap and schedule the writer** (the canonical birth-date stage files the v2
  `dob_conflict` payload, as the legacy passes did, and the D5 recompute flags the player). Then un-skip the gap test.
- B: retire the requirement and accept "reported in the stage output" as the record of a disagreement.
- C: adjudicate the two players by hand now (a data decision, outside this stream) and keep the gap for future ones.

## OD-G3: ratify the season as-at gate (release gate #6; commit `af6c0c46`, droppable)

**Question.** "Marks the season in progress with an explicit as-at date" pinned the 2026 row of the ISSUE-099 import
(in progress through 2026-08-09). 2026 is complete on every accepted base, and owner decision 363-G already moved the
provisional contract to the rolled-back 2065 fixture. The commit restores the requirement over the real table for every
season with matches: `data_through_date` = its latest match date (read from `matches`, not from the derived columns),
`last_loaded_round` set, `completed_at` = the as-at date when complete and NULL while in progress (130 seasons on the
seeded base; both writers, `rebuild_derived.py` and `recomputeSeasonMetadata`, implement this).

**Options.**
- **A (recommended): ratify** the generalised invariant (it is stricter than the pin and needs no re-pinning).
- B: drop commit `af6c0c46`; the two former skips return as unconditional `it.skip` (the §9 counts in that commit's
  parent apply).

## OD-G4: the staging-ladder pin (release gate #7): retire or relocate

**Question.** "Preserves the raw ladder untouched in staging" asserted one 2026 wooden spoon in `staging.team_seasons`.
That table has no writer since the legacy importer retired, the ladder of record is derived from canonical matches
(AFLDB-ISSUE-095; `admin-match-mutations.test.ts` asserts statically that `staging.team_seasons` is not read), and the
raw ladder source is the hash-pinned ladder witness that the rebuild's `ladder-witness` stage compares against
(`validate_ladder_witness.py --compare`; bound and ordered by `tests/db-test-rebuild.test.ts` "ladder witness cross-check
(AFLDB-ISSUE-095 D7)"; the stage passed in this stream's rebuild, 91 checks). Kept as a `[declared gap: …]` skip.

**Options.**
- **A (recommended): retire** the test: its protection (an immutable raw ladder that can be reprocessed) is carried by
  the hash-pinned witness and the rebuild stage; §9 records the retirement and names that coverage.
- B: relocate: a release gate asserting `staging.team_seasons` is empty (no writer may reappear), alongside the witness.
- C: keep the declared gap.

## OD-G5: tracking (see `LEDGER-PROPOSAL.md`)

Record the restoration under a **new successor issue** rather than reopening ISSUE-108 (resolved; its record says
follow-up must not reopen it). Recommended; the ledger text is proposed, not written.

## ISSUE-414 (no decision required)

Node 22 stays the only supported major (`QUALIFIED_NODE_MAJORS = [22]` unchanged). Candidate B (requalifying the guard
for Node 24/26) was not attempted; what remains is listed in `LEDGER-PROPOSAL.md`. The conclusion that the guard did not
affect the ISSUE-350 opening is unchanged (no file this stream touched is on that path).
