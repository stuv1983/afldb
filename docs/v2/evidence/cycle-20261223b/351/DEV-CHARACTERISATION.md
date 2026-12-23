# What `afldb_app` can read on DEV after migration 119: read-only characterisation (23 Dec 2026, evening)

Stream R, cycle c23b. Input to `OD-12-DECISION.md` §2.3-§2.4. **Aggregates only**: counts, categories, key names and masked
shapes. No note text, name, date of birth or payload value was printed or recorded. **DEV content only; production's content was
not read and may differ.**

## How it was read

- Host streamanator; database `afldb_dev` (DEV serves `a46d8917`, ledger 119 at the time; migration 120 not applied:
  `data_issue_adjudications` absent). Sessions between 2026-12-23T07:01Z and 07:15Z (18:01-18:15 AEDT; `session|` lines).
- Login: DEV's own application login (`DATABASE_URL` in `/home/arm/projects/afldb/.env`), i.e. exactly the role in question,
  `afldb_app`. The DSN was parsed into `PG*` variables inside a subshell and never entered argv or output (`dev-readonly/r-dev-run.sh`;
  it refuses unless the parsed database is `afldb_dev` and the user `afldb_app`).
- Read-only three ways: `PGOPTIONS=-c default_transaction_read_only=on`, `BEGIN … READ ONLY` (`session|…|ro=on`), and `ROLLBACK`.
  `afldb_app` holds no write privilege anyway (`priv|` lines).
- Queries: `dev-readonly/r-dev-characterise.sql` and `r-dev-characterise2.sql`; outputs `dev-characterise.out` (rc 0) and
  `dev-characterise2.out` (rc 0). Three earlier attempts stopped on query errors before reading any content (afldb_meta is not
  readable by `afldb_app`, by design; a NULL `match_method`; two GROUP BY mistakes); the files kept are the final runs.
- **One edit after capture:** in `dev-characterise.out` line 55 a lower-case `name_name` URL token that the shape mask did not cover
  was replaced by `w_w/9 [masked after capture]`. After review RR3 LOW-2, `dev-characterise2.out` lines 3-4 (the matched family
  term) and 8-10 (masked initials of the unexplained pairs) were replaced by placeholders, keeping counts and categories only.
  Nothing else was changed.

## Privileges, as the role sees them

`afldb_app` SELECT true, INSERT/UPDATE/DELETE false on `player_link_resolutions` and `data_overrides`; SELECT false on
`auth_users`. ACLs: `data_overrides` `afldb_owner=arwdDxt, afldb_import=r, afldb_app=r`; `player_link_resolutions`
`afldb_owner=arwdDxt, afldb_auth=ar, afldb_import=ar, afldb_app=r`. All 12 + 9 columns have column-level SELECT through the
table grant (`col|…|colselect=true`), types as in `OD-12-DECISION.md` §2.3.

## `player_link_resolutions` (54 rows)

| Measure | Value |
|---|---|
| By target / action / method | award_winners linked 39 bulk_suggested + 7 suggested; award_nominations 1; player_achievements 3 + 1; draft_picks 1; hall_of_fame linked 1, confirmed_unlinked 1 (method null) |
| Distinct admin ids | 2 (none null) |
| Notes | 53 non-blank, 1 blank; 9 distinct texts; all > 200 characters, max 313 |
| Leading phrase (masked) | 52 × `O~-a~ D~ r~` (an owner-decision provenance phrase); 1 × `A~-I~-404 (o~ d~` (an issue reference) |
| e-mail / URL / phone-like / contact-address / death-health terms | 0 / 0 / 0 / 0 / 0 |
| date-like / source terms / identity reasoning / workflow terms | 53 / 48 / 6 / 1 |
| family terms | 1 note (2 matches); not read further |
| Capitalised word pairs | 20: 7 player names, 2 club names, 6 football vocabulary, **5 unexplained in 5 notes**: possibly personal names of non-players; not read |

## `data_overrides` (147 rows; 4 retired)

| Measure | Value |
|---|---|
| Groups | 22 entity-type/field-group/active groups (`do_rows|`): players identity 92, players name 6, players notes 1; match_coaches 11; coaches identity 4 + 1 retired, linkage 1 retired; others 1-4 each |
| Distinct admin ids | 2 (none null) |
| Free-text keys | `notes` 97 (2 in retired rows), `reason` 11, `status_reason` 10, `note` 4, `pick_note` 1: no e-mail, URL, phone-like, family or death/health term |
| `source` | 11 values, all URLs (the 6 phone-like hits are digit runs inside them) |
| Names already published | 92/92 players identity and 4/4 players name overrides with a display name match a published `players.display_name`; 4/4 active coach identity overrides match a published `coaches.display_name` |
| Not published | **1 retired coach identity override** with display name, given name, surname, date of birth and notes non-null; its display name matches no published coach |
| Other retired payloads | coaches linkage (no non-null value), matches notes 1, player_match_stats match_sheet 1 (`marks`) |

## Reading

DEV's curator notes are provenance text written by the operator under owner decisions, with no contact details. The one clear
case of personal data readable by `afldb_app` that the site does not publish is a retired coach override with a date of birth,
whose display name matches no published coach name. Five unexplained name-like
pairs and one family-relationship mention are the residue that only a reading of the text could classify. Production's notes are
written on production and were not readable this cycle.
