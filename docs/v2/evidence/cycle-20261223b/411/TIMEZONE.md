# ISSUE-411 owner decision C: the provider's `venue.timezone` as a future authoritative zone source

Stream F, cycle c23b, 23 Dec 2026. Read-only investigation; nothing adopted.

## Where the field exists today

| Place | Holds `venue.timezone`? | Evidence |
|---|---|---|
| AFL API match payload (provider) | **Yes**: an IANA zone per match venue (`Australia/Melbourne`, `Australia/Perth`, …) | stored payload keys below |
| `staging.source_payloads.raw_payload` (family `match`, source `afl_api`) | **Yes, raw only** (the observation store keeps the whole payload) | `results/dev-venue-timezone-probe.txt` |
| Parser `src/lib/acquisition/afl-api-bundle.ts` | Parsed as `venueTimezone` (`strOrNull(venue.timezone, 'match.venue.timezone')`) | source |
| Fixture writer `src/lib/acquisition/afl-api-fixture-identity.ts` | Used transiently to derive the venue-local date and time from `utcStartTime` (`deriveFixtureVenueLocalMatchDate`, `convertUtcInstantToVenueLocal`); **not persisted** | source |
| `venues` table | **No zone column** (`id, slug, canonical_name, legacy_name, city, state, country, first_season, last_season, notes`); `state` NULL on 52/52 rows | probe |
| `fixtures` table | **No zone column**; `match_time` is already venue-local | `097_fixtures.sql` |

So the stored, venue-local `match_time` is already correct (the writer converts with the provider's zone at write
time); what is missing is only the **label** (AEST/AWST …), which the public page derives from `venues.state` and so
prints "local time" everywhere today. No zone is guessed.

## Coverage on stored data (DEV `afldb_dev`, read-only, 23 Dec 2026 07:13 UTC)

`scripts/tz-ro.cjs` (session `default_transaction_read_only = on`, `BEGIN READ ONLY`, role `afldb_app`, aggregates
only): 219 `match` payloads; on the 218 current heads, **218 carry `venue.timezone` (100%)**, 17 distinct provider
venues, **17 venue/zone pairs** (each venue always the same zone): MCG, Marvel Stadium and GMHBA Stadium
`Australia/Melbourne`; SCG and ENGIE Stadium `Australia/Sydney`; Gabba and People First Stadium `Australia/Brisbane`;
Adelaide Oval, Norwood Oval and Barossa Park `Australia/Adelaide`; Optus Stadium and Hands Oval `Australia/Perth`;
UTAS Stadium and Ninja Stadium `Australia/Hobart`; Corroboree Group Oval Manuka `Australia/Canberra`; TIO Stadium and
TIO Traeger Park `Australia/Darwin`. All 17 provider venues are mapped to AFLDB venues in
`data/reference/afl-api-identities.json` (ISSUE-244). DEV holds no 2027 provider fixture rows (3 admin rows only), so
2027 coverage is not measured; the 2026 feed is the evidence.

## Adoption path (not implemented: needs a migration and a writer change, so not "already stored and small")

1. Migration: `ALTER TABLE venues ADD COLUMN timezone text` (nullable; CHECK that it is a valid IANA name is done in
   the writer, not SQL), app-readable via the existing grant.
2. Writer: when an AFL API match maps to an AFLDB venue (`venues.legacy_name` via the identity map), record the
   provider zone on that venue if NULL; refuse (data issue, no overwrite) if a different non-NULL zone is already
   stored. Provenance in `data_edits`/import batch as for other enrichment.
3. Reader: `src/lib/fixtures/public.ts` prefers `venues.timezone` (abbreviation from IANA and the fixture date, DST
   aware, as `zoneAbbreviation` already does) and falls back to `venues.state`, then "local time".
4. Backfill once from the stored payloads above (17 venues), attended, with the usual DEV-first order.

This is the owner's open choice D-411-1 (a); (b) curating `venues.state` needs no migration but covers Australian
venues only; (c) keeps "local time".
