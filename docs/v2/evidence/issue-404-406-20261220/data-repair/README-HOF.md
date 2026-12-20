# AFLDB-ISSUE-404: Hall of Fame data repair (A, B, C, E, F)

Owner decisions of 20-21 Dec 2026 (OWNER-BRIEF §4 A, B, C, E, F; actor: Option 1). **Nothing in this packet has been run on `afldb_dev` or
production.** Everything was rehearsed on disposable databases in a private cluster on the DEV host (`01-hof-REHEARSAL.md`).

## What changes

| Decision | Rows (DEV `hall_of_fame.id`, natural key) | Change | Route |
|---|---|---|---|
| A | 47 Haydn Bunton Jr 1996 | `player_id` 5744 -> NULL, `link_status_value` unique -> unmatched; plus one `player_link_resolutions` `confirmed_unlinked` decision (as the actor) so a reload or the suggestion queue cannot relink him to Sr | CSV (`hof:47`) **and** guarded SQL |
| B | 42 Farmer 1996, 48 Bunton Sr 1996, 64 Kennedy Sr 1996 | `is_legend` false -> true, `legend_year` NULL -> 1996 / 1996 / 2020 | `data_overrides` field_group `correction`; CSV unchanged |
| B | 313 "Graham Farmer", 317 "Haydn Bunton Sr.", 327 "John Kennedy Sr." (undated duplicates) | `status` active -> void with `status_reason` | `data_overrides` field_group `lifecycle`; CSV unchanged |
| C | 263 Debbie Lee 2021 | `club_name_raw` gets its separator: `East Brunswick Scorpions (VWFL) \| St Albans Spurs (VWFL)` | CSV (`hof:263`) and guarded SQL |
| C | 287 Erin Phillips 2025 | `club_name_raw` `Adelaide (AFLW) \| Port Adelaide (AFLW)`, `playing_career` `2017-2022 (S6), 2022 (S7)-2023`, `notes` `... \| 46 (50), 20 (3)` | CSV (`hof:287`) and guarded SQL |
| E | 87 Peter Hudson 1996 | `playing_career` gains the 1977 Hawthorn stint: `1967-1974, 1977, 1963-1966, 1975-1976, 1978-1979, 1981` | CSV (`hof:87`) and guarded SQL |
| F | S6 / S7 labels (Phillips 287, Pearce) | **No change.** Verified: Wikipedia Erin_Phillips "2017-2022 (S6)" and "2022 (S7)-2023"; Daisy_Pearce "2017-2022 (S7)". Both are real AFLW season labels | none |

Exact row/count effect on DEV (343 rows, all active before):

* 10 `hall_of_fame` rows updated, 0 inserted, 0 deleted, total stays 343.
* Status: active 343 -> **340**, void 0 -> **3** (313, 317, 327). Active legend-flagged rows stay **34** (3 gain the flag, 3 duplicates leave the active set).
* Active linked: 245 -> **241**; active unlinked 98 -> **99** (Jr unlinked; the 3 voided duplicates leave the active set). Linked incl. void 245 -> 244.
* No two active rows now share a `player_id` (before: 5335 x2, 5744 x3, 7600 x2).
* `data_overrides`: +6 (3 `correction`, 3 `lifecycle`), `data_edits`: +10 (all `hall_of_fame`), `player_link_resolutions`: +1 (target 47), `auth_users`: +1 (the actor).
* The CSV counts in `tests/hall-of-fame-source.test.ts` move 246/97 -> **245/98** (linked/unlinked) because `hof:47` is now unlinked. DEV shows 245 linked before the repair against the CSV's 246, so one CSV-linked bootstrap id does not resolve on DEV; this is pre-existing and unrelated.

### Reasoning kept with the evidence
* **A.** Jr (born 5 Apr 1937, SANFL/WAFL player, coach, HoF 1996 as a coach) has no VFL/AFL career and no canonical player record. DEV `players` holds exactly one Bunton: "Haydn Bunton" (dob 1911-07-05, 1931-1942), which is the father (HoF rows 48 and 317). The bootstrap id on the CSV row (1466) is the father's. The importer never matches by name (`import_awards.py:284-288`), so the link came only from that bootstrap id.
* **B.** The Wikipedia "Players" table lists Bunton Sr and Farmer as 1996 inductees; its "Legends" table lists Farmer 1996, Bunton Sr 1996 and Kennedy Sr 2020; the coaches table lists Kennedy Sr 1996 with Legend status. "The inaugural induction comprised 136 people, 12 of whom were named Legends." So 313/317/327 are duplicates of the dated inductee rows whose Legend spellings failed to join, and the Legend year belongs on 42/48/64. The official afl.com.au page was fetched but lists no per-person data for these four, so the official list is **not independently confirmed**.
* **E.** AFL Tables Peter_Hudson shows Hawthorn 1967-1974 plus 1977 (1 game; 129 games total). Recorded but **not** changed: the Wikipedia infobox gives Glenorchy 1978-82 whereas the stored string has "1978-1979, 1981".
* **C.** Debbie Lee: Wikipedia lists East Brunswick Scorpions 1991-1992 and "Sunshine YCW/St Albans Spurs" 1993-2014. Recorded, **not** changed: the single span "1991-2014" stored for two clubs, and the fuller source club name.

## Why a CSV change **and** guarded SQL (and not the importer) on DEV
The importer is not run on `afldb_dev`. The CSV makes the next scheduled/forced reload produce the corrected rows for A, C and E; B lives in
`data_overrides`, which the reload replays (`common.py` ~3339-3559). The SQL brings DEV to the same state **now**, with values byte-equal to the CSV.
Rehearsal proved the two routes agree: after applying the SQL, running `import_awards.py --groups hall_of_fame` changed only `import_batch_id`/`updated_at`;
every row, override, audit row and decision was otherwise identical (`01-hof-REHEARSAL.md` §4).

## Files in this folder

| File | Purpose |
|---|---|
| `00-actor-apply.sql` / `00-actor-rollback.sql` | DEV/rehearsal: create-or-verify the attribution-only actor; remove it only if exact and unreferenced |
| `00-actor-AUTH-PATHS.md` | every path that could enable/credential the actor, with the control for each; finding F-A1 |
| `00-actor-PROD-apply.sql` / `-rollback.sql` | production packet, **NOT EXECUTED** |
| `01-hof-apply.sql` | one transaction; before-state guards; idempotent; writes rows, overrides, audit rows, the decision |
| `01-hof-rollback.sql` | exact restore, removes what apply added; idempotent |
| `01-hof-verify.sql` | read-only (`BEGIN READ ONLY`); the ten rows, counts, md5 fingerprints outside the target keys |
| `01-hof-PROD-apply.sql` / `-rollback.sql`, `01-hof-PROD-PACKET.md` | production packet, **NOT EXECUTED** |
| `01-hof-REHEARSAL.md`, `01-hof-REHEARSAL-transcript.txt` | what was run, where, results |

The SQL files are generated from one specification so the DEV and production logic cannot drift (the generator is a scratch tool, not committed;
the committed artefacts are the SQL files themselves).

## DEV operator procedure (the owner or an authorised operator; workers may not write `afldb_dev`)

Preconditions: DEV deployed; a fresh DEV backup taken and restore-verified (the 19 Dec ledger-119 backup is stale for this purpose); F-A1 decided (or accept `.invalid` on DEV, where admin 21 already uses `example.invalid`).

1. `psql -f 01-hof-verify.sql` (read-only): confirm the before-state; record the five fingerprints.
2. `psql -f 00-actor-apply.sql`: record the actor id and the "CREATED" notice.
3. `psql -f 01-hof-apply.sql`: expect `APPLIED: 10 hall_of_fame rows updated ... 6 overrides, 10 audit rows, 1 link decision`. Any `STOP:` means nothing was written; report the line.
4. `psql -f 01-hof-verify.sql`: the five "outside the targets" fingerprints must be unchanged; counts as in the table above.
5. Re-run steps 2 and 3: expect `ACTOR VERIFIED, UNCHANGED` and `ALREADY APPLIED`.
6. Rollback if needed: `01-hof-rollback.sql` then `00-actor-rollback.sql` (the actor is removed only after every row that references it is gone).
7. Public check after apply: the Hall of Fame list shows 340 active inductees, no "Bunton Jr" link to player 5744, one Bunton Sr row, Farmer/Bunton Sr/Kennedy Sr flagged Legend.

Use `PG*` environment variables or a 0600 service file; never a DSN with a password on argv.

## What was not done / limits
* `tests/integration/awards-reload-links.test.ts` was **not run** (needs a migrated `*_test` database and a built workspace on the host; only a comment changed there). All pinned values it checks are computed from the CSV.
* Visual/UI: none (data only). The public Hall of Fame page was not captured; the verification step 7 is the operator's.
* Production: a packet only. Production ids may differ from DEV, so the production files key on the natural key (`name`, `inducted_year`, source `wikipedia`) and guard every before-value; any difference STOPs.


**F-A1 disposition (orchestrator, 21 Dec 2026).** Resolved without an owner round-trip (MED, orchestrator-owned): the actor email is `system-data-corrections@afldb.com` in every packet, the actor tool constant and its test (DEV and production alike, one reusable identity). Reason: `.invalid` is refused by the production promotion identity gate (`tools/db/promotion-check.ts:961-1006`), which would block every later production promotion; `afldb.com` is the project's own domain, no mailbox is intended for that local part (not verified against the domain's mail configuration), and per section 1 of `00-actor-AUTH-PATHS.md` mail delivery grants no access (the only enabling path is a deliberate super_admin invite, which the creation guard refuses while open). Rehearsal transcripts recorded before this change still show the earlier `.invalid` address; the SQL logic is unchanged apart from the address literal. Any precondition above asking for an F-A1 decision is satisfied by this note.
