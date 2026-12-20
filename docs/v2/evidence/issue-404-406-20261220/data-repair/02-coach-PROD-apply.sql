-- ============================================================================
-- PRODUCTION coach repair: APPLY (D Adamson + G apostrophes), single transaction, idempotent. NOT EXECUTED.
-- AFLDB-ISSUE-404, owner decisions 20-21 Dec 2026 (4D, 4G, actor Option 1). Generated from one specification (DEV and production logic identical).
-- Writes: 11 match_coaches, 19 data_overrides, 19 data_edits, 4 coaches.display_name, 4 players.display_name. Nothing else.
-- ============================================================================
\set ON_ERROR_STOP on
\pset pager off
\encoding UTF8
-- PRODUCTION PACKET, NOT EXECUTED BY THE RUN THAT WROTE IT. It targets afldb_prod only (checked here and again inside the
-- transaction). Run as afldb_owner, with -v production_packet_approved=yes, only after 00-actor-PROD-apply.sql, a restore-verified backup and an owner go-ahead
-- (02-coach-PROD-PACKET.md). Production state was not readable when this was written, so every id is resolved by natural key
-- and every before-state is asserted, not assumed.
\if :{?production_packet_approved}
\else
  \echo 'STOP: production_packet_approved is not set. This packet is not executed without the owner''s approval.'
  \quit
\endif
\if :production_packet_approved
\else
  \echo 'STOP: production_packet_approved is not true.'
  \quit
\endif
\set expected_db afldb_prod
\if :{?actor_email}
\else
  \set actor_email system-data-corrections@afldb.com
\endif

BEGIN;
SELECT set_config('afldb.expected_db', :'expected_db', true) AS ex, set_config('afldb.actor_email', lower(:'actor_email'), true) AS ac \gset g_
CREATE TEMP TABLE _asg (
  ord int PRIMARY KEY, match_id int NOT NULL, match_key text NOT NULL, ov_key text NOT NULL, round_code text NOT NULL,
  match_date date NOT NULL, nm_score int NOT NULL, opp_score int NOT NULL, ov_values jsonb NOT NULL, old_values jsonb NOT NULL,
  new_values jsonb NOT NULL, note text NOT NULL, res_match_id int, state text
) ON COMMIT DROP;
INSERT INTO _asg (ord, match_id, match_key, ov_key, round_code, match_date, nm_score, opp_score, ov_values, old_values, new_values, note) VALUES
  (1, 3815, '1940|8|1940-06-15|North Melbourne|Geelong', '1940|8|1940-06-15|North Melbourne|Geelong|north-melbourne', '8', DATE '1940-06-15', 63, 98, '{"coach_identity": "coaches/Jim_Adamson.html", "issue_id": "AFLDB-ISSUE-404", "reason": "fitzRoy Coach column blank for this North Melbourne 1940 side; AFL Tables coach page lists the game for Jim Adamson", "source": "https://afltables.com/afl/stats/games/1940/091219400615.html"}'::jsonb, '{"club": "north-melbourne", "coach": null, "source": null}'::jsonb, '{"club": "north-melbourne", "coach": "coaches/Jim_Adamson.html", "source": "manual_admin_edit"}'::jsonb, 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4D): Jim Adamson (coaches/Jim_Adamson.html) was North Melbourne''s senior coach in VFL 1940 round 8 v Geelong at Arden St on 1940-06-15 (North Melbourne 63-98, lost). The fitzRoy per-match Coach column is blank for this side, so the importer derives no row; this manual_admin_edit assignment replays from data_overrides (match_coaches) after every import. Sources: AFL Tables coach page https://afltables.com/afl/stats/coaches/Jim_Adamson.html (Games Coached, game 1 of 11, R8,1940), match page https://afltables.com/afl/stats/games/1940/091219400615.html, season page https://afltables.com/afl/seas/1940.html.'),
  (2, 3818, '1940|9|1940-06-22|Carlton|North Melbourne', '1940|9|1940-06-22|Carlton|North Melbourne|north-melbourne', '9', DATE '1940-06-22', 120, 116, '{"coach_identity": "coaches/Jim_Adamson.html", "issue_id": "AFLDB-ISSUE-404", "reason": "fitzRoy Coach column blank for this North Melbourne 1940 side; AFL Tables coach page lists the game for Jim Adamson", "source": "https://afltables.com/afl/stats/games/1940/031219400622.html"}'::jsonb, '{"club": "north-melbourne", "coach": null, "source": null}'::jsonb, '{"club": "north-melbourne", "coach": "coaches/Jim_Adamson.html", "source": "manual_admin_edit"}'::jsonb, 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4D): Jim Adamson (coaches/Jim_Adamson.html) was North Melbourne''s senior coach in VFL 1940 round 9 v Carlton at Princes Park on 1940-06-22 (North Melbourne 120-116, won). The fitzRoy per-match Coach column is blank for this side, so the importer derives no row; this manual_admin_edit assignment replays from data_overrides (match_coaches) after every import. Sources: AFL Tables coach page https://afltables.com/afl/stats/coaches/Jim_Adamson.html (Games Coached, game 2 of 11, R9,1940), match page https://afltables.com/afl/stats/games/1940/031219400622.html, season page https://afltables.com/afl/seas/1940.html.'),
  (3, 3828, '1940|10|1940-06-29|North Melbourne|Richmond', '1940|10|1940-06-29|North Melbourne|Richmond|north-melbourne', '10', DATE '1940-06-29', 89, 118, '{"coach_identity": "coaches/Jim_Adamson.html", "issue_id": "AFLDB-ISSUE-404", "reason": "fitzRoy Coach column blank for this North Melbourne 1940 side; AFL Tables coach page lists the game for Jim Adamson", "source": "https://afltables.com/afl/stats/games/1940/121419400629.html"}'::jsonb, '{"club": "north-melbourne", "coach": null, "source": null}'::jsonb, '{"club": "north-melbourne", "coach": "coaches/Jim_Adamson.html", "source": "manual_admin_edit"}'::jsonb, 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4D): Jim Adamson (coaches/Jim_Adamson.html) was North Melbourne''s senior coach in VFL 1940 round 10 v Richmond at Arden St on 1940-06-29 (North Melbourne 89-118, lost). The fitzRoy per-match Coach column is blank for this side, so the importer derives no row; this manual_admin_edit assignment replays from data_overrides (match_coaches) after every import. Sources: AFL Tables coach page https://afltables.com/afl/stats/coaches/Jim_Adamson.html (Games Coached, game 3 of 11, R10,1940), match page https://afltables.com/afl/stats/games/1940/121419400629.html, season page https://afltables.com/afl/seas/1940.html.'),
  (4, 3830, '1940|11|1940-07-06|Essendon|North Melbourne', '1940|11|1940-07-06|Essendon|North Melbourne|north-melbourne', '11', DATE '1940-07-06', 105, 128, '{"coach_identity": "coaches/Jim_Adamson.html", "issue_id": "AFLDB-ISSUE-404", "reason": "fitzRoy Coach column blank for this North Melbourne 1940 side; AFL Tables coach page lists the game for Jim Adamson", "source": "https://afltables.com/afl/stats/games/1940/051219400706.html"}'::jsonb, '{"club": "north-melbourne", "coach": null, "source": null}'::jsonb, '{"club": "north-melbourne", "coach": "coaches/Jim_Adamson.html", "source": "manual_admin_edit"}'::jsonb, 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4D): Jim Adamson (coaches/Jim_Adamson.html) was North Melbourne''s senior coach in VFL 1940 round 11 v Essendon at Windy Hill on 1940-07-06 (North Melbourne 105-128, lost). The fitzRoy per-match Coach column is blank for this side, so the importer derives no row; this manual_admin_edit assignment replays from data_overrides (match_coaches) after every import. Sources: AFL Tables coach page https://afltables.com/afl/stats/coaches/Jim_Adamson.html (Games Coached, game 4 of 11, R11,1940), match page https://afltables.com/afl/stats/games/1940/051219400706.html, season page https://afltables.com/afl/seas/1940.html.'),
  (5, 3840, '1940|12|1940-07-13|North Melbourne|Hawthorn', '1940|12|1940-07-13|North Melbourne|Hawthorn|north-melbourne', '12', DATE '1940-07-13', 77, 70, '{"coach_identity": "coaches/Jim_Adamson.html", "issue_id": "AFLDB-ISSUE-404", "reason": "fitzRoy Coach column blank for this North Melbourne 1940 side; AFL Tables coach page lists the game for Jim Adamson", "source": "https://afltables.com/afl/stats/games/1940/101219400713.html"}'::jsonb, '{"club": "north-melbourne", "coach": null, "source": null}'::jsonb, '{"club": "north-melbourne", "coach": "coaches/Jim_Adamson.html", "source": "manual_admin_edit"}'::jsonb, 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4D): Jim Adamson (coaches/Jim_Adamson.html) was North Melbourne''s senior coach in VFL 1940 round 12 v Hawthorn at Arden St on 1940-07-13 (North Melbourne 77-70, won). The fitzRoy per-match Coach column is blank for this side, so the importer derives no row; this manual_admin_edit assignment replays from data_overrides (match_coaches) after every import. Sources: AFL Tables coach page https://afltables.com/afl/stats/coaches/Jim_Adamson.html (Games Coached, game 5 of 11, R12,1940), match page https://afltables.com/afl/stats/games/1940/101219400713.html, season page https://afltables.com/afl/seas/1940.html.'),
  (6, 3843, '1940|13|1940-07-20|Fitzroy|North Melbourne', '1940|13|1940-07-20|Fitzroy|North Melbourne|north-melbourne', '13', DATE '1940-07-20', 67, 113, '{"coach_identity": "coaches/Jim_Adamson.html", "issue_id": "AFLDB-ISSUE-404", "reason": "fitzRoy Coach column blank for this North Melbourne 1940 side; AFL Tables coach page lists the game for Jim Adamson", "source": "https://afltables.com/afl/stats/games/1940/061219400720.html"}'::jsonb, '{"club": "north-melbourne", "coach": null, "source": null}'::jsonb, '{"club": "north-melbourne", "coach": "coaches/Jim_Adamson.html", "source": "manual_admin_edit"}'::jsonb, 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4D): Jim Adamson (coaches/Jim_Adamson.html) was North Melbourne''s senior coach in VFL 1940 round 13 v Fitzroy at Brunswick St on 1940-07-20 (North Melbourne 67-113, lost). The fitzRoy per-match Coach column is blank for this side, so the importer derives no row; this manual_admin_edit assignment replays from data_overrides (match_coaches) after every import. Sources: AFL Tables coach page https://afltables.com/afl/stats/coaches/Jim_Adamson.html (Games Coached, game 6 of 11, R13,1940), match page https://afltables.com/afl/stats/games/1940/061219400720.html, season page https://afltables.com/afl/seas/1940.html.'),
  (7, 3851, '1940|14|1940-07-27|North Melbourne|St Kilda', '1940|14|1940-07-27|North Melbourne|St Kilda|north-melbourne', '14', DATE '1940-07-27', 47, 84, '{"coach_identity": "coaches/Jim_Adamson.html", "issue_id": "AFLDB-ISSUE-404", "reason": "fitzRoy Coach column blank for this North Melbourne 1940 side; AFL Tables coach page lists the game for Jim Adamson", "source": "https://afltables.com/afl/stats/games/1940/121519400727.html"}'::jsonb, '{"club": "north-melbourne", "coach": null, "source": null}'::jsonb, '{"club": "north-melbourne", "coach": "coaches/Jim_Adamson.html", "source": "manual_admin_edit"}'::jsonb, 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4D): Jim Adamson (coaches/Jim_Adamson.html) was North Melbourne''s senior coach in VFL 1940 round 14 v St Kilda at Arden St on 1940-07-27 (North Melbourne 47-84, lost). The fitzRoy per-match Coach column is blank for this side, so the importer derives no row; this manual_admin_edit assignment replays from data_overrides (match_coaches) after every import. Sources: AFL Tables coach page https://afltables.com/afl/stats/coaches/Jim_Adamson.html (Games Coached, game 7 of 11, R14,1940), match page https://afltables.com/afl/stats/games/1940/121519400727.html, season page https://afltables.com/afl/seas/1940.html.'),
  (8, 3854, '1940|15|1940-08-10|Collingwood|North Melbourne', '1940|15|1940-08-10|Collingwood|North Melbourne|north-melbourne', '15', DATE '1940-08-10', 53, 93, '{"coach_identity": "coaches/Jim_Adamson.html", "issue_id": "AFLDB-ISSUE-404", "reason": "fitzRoy Coach column blank for this North Melbourne 1940 side; AFL Tables coach page lists the game for Jim Adamson", "source": "https://afltables.com/afl/stats/games/1940/041219400810.html"}'::jsonb, '{"club": "north-melbourne", "coach": null, "source": null}'::jsonb, '{"club": "north-melbourne", "coach": "coaches/Jim_Adamson.html", "source": "manual_admin_edit"}'::jsonb, 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4D): Jim Adamson (coaches/Jim_Adamson.html) was North Melbourne''s senior coach in VFL 1940 round 15 v Collingwood at Victoria Park on 1940-08-10 (North Melbourne 53-93, lost). The fitzRoy per-match Coach column is blank for this side, so the importer derives no row; this manual_admin_edit assignment replays from data_overrides (match_coaches) after every import. Sources: AFL Tables coach page https://afltables.com/afl/stats/coaches/Jim_Adamson.html (Games Coached, game 8 of 11, R15,1940), match page https://afltables.com/afl/stats/games/1940/041219400810.html, season page https://afltables.com/afl/seas/1940.html.'),
  (9, 3862, '1940|16|1940-08-17|Footscray|North Melbourne', '1940|16|1940-08-17|Footscray|North Melbourne|north-melbourne', '16', DATE '1940-08-17', 61, 124, '{"coach_identity": "coaches/Jim_Adamson.html", "issue_id": "AFLDB-ISSUE-404", "reason": "fitzRoy Coach column blank for this North Melbourne 1940 side; AFL Tables coach page lists the game for Jim Adamson", "source": "https://afltables.com/afl/stats/games/1940/071219400817.html"}'::jsonb, '{"club": "north-melbourne", "coach": null, "source": null}'::jsonb, '{"club": "north-melbourne", "coach": "coaches/Jim_Adamson.html", "source": "manual_admin_edit"}'::jsonb, 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4D): Jim Adamson (coaches/Jim_Adamson.html) was North Melbourne''s senior coach in VFL 1940 round 16 v Footscray at Western Oval on 1940-08-17 (North Melbourne 61-124, lost). The fitzRoy per-match Coach column is blank for this side, so the importer derives no row; this manual_admin_edit assignment replays from data_overrides (match_coaches) after every import. Sources: AFL Tables coach page https://afltables.com/afl/stats/coaches/Jim_Adamson.html (Games Coached, game 9 of 11, R16,1940), match page https://afltables.com/afl/stats/games/1940/071219400817.html, season page https://afltables.com/afl/seas/1940.html.'),
  (10, 3870, '1940|17|1940-08-24|North Melbourne|South Melbourne', '1940|17|1940-08-24|North Melbourne|South Melbourne|north-melbourne', '17', DATE '1940-08-24', 53, 119, '{"coach_identity": "coaches/Jim_Adamson.html", "issue_id": "AFLDB-ISSUE-404", "reason": "fitzRoy Coach column blank for this North Melbourne 1940 side; AFL Tables coach page lists the game for Jim Adamson", "source": "https://afltables.com/afl/stats/games/1940/121619400824.html"}'::jsonb, '{"club": "north-melbourne", "coach": null, "source": null}'::jsonb, '{"club": "north-melbourne", "coach": "coaches/Jim_Adamson.html", "source": "manual_admin_edit"}'::jsonb, 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4D): Jim Adamson (coaches/Jim_Adamson.html) was North Melbourne''s senior coach in VFL 1940 round 17 v South Melbourne at Arden St on 1940-08-24 (North Melbourne 53-119, lost). The fitzRoy per-match Coach column is blank for this side, so the importer derives no row; this manual_admin_edit assignment replays from data_overrides (match_coaches) after every import. Sources: AFL Tables coach page https://afltables.com/afl/stats/coaches/Jim_Adamson.html (Games Coached, game 10 of 11, R17,1940), match page https://afltables.com/afl/stats/games/1940/121619400824.html, season page https://afltables.com/afl/seas/1940.html.'),
  (11, 3876, '1940|18|1940-08-31|Melbourne|North Melbourne', '1940|18|1940-08-31|Melbourne|North Melbourne|north-melbourne', '18', DATE '1940-08-31', 81, 129, '{"coach_identity": "coaches/Jim_Adamson.html", "issue_id": "AFLDB-ISSUE-404", "reason": "fitzRoy Coach column blank for this North Melbourne 1940 side; AFL Tables coach page lists the game for Jim Adamson", "source": "https://afltables.com/afl/stats/games/1940/111219400831.html"}'::jsonb, '{"club": "north-melbourne", "coach": null, "source": null}'::jsonb, '{"club": "north-melbourne", "coach": "coaches/Jim_Adamson.html", "source": "manual_admin_edit"}'::jsonb, 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4D): Jim Adamson (coaches/Jim_Adamson.html) was North Melbourne''s senior coach in VFL 1940 round 18 v Melbourne at M.C.G. on 1940-08-31 (North Melbourne 81-129, lost). The fitzRoy per-match Coach column is blank for this side, so the importer derives no row; this manual_admin_edit assignment replays from data_overrides (match_coaches) after every import. Sources: AFL Tables coach page https://afltables.com/afl/stats/coaches/Jim_Adamson.html (Games Coached, game 11 of 11, R18,1940), match page https://afltables.com/afl/stats/games/1940/111219400831.html, season page https://afltables.com/afl/seas/1940.html.');
CREATE TEMP TABLE _nm (
  ord int PRIMARY KEY, coach_id int NOT NULL, coach_path text NOT NULL, name_key text NOT NULL, given text NOT NULL, surname text NOT NULL,
  old_name text NOT NULL, new_name text NOT NULL, player_id int NOT NULL, player_path text NOT NULL, p_given text NOT NULL, p_surname text NOT NULL,
  p_old text NOT NULL, p_new text NOT NULL, coach_norm_same boolean NOT NULL, c_note text NOT NULL, p_note text NOT NULL,
  res_coach_id int, res_player_id int, c_old jsonb, c_new jsonb, p_old_v jsonb, p_new_v jsonb, state text
) ON COMMIT DROP;
INSERT INTO _nm (ord, coach_id, coach_path, name_key, given, surname, old_name, new_name, player_id, player_path, p_given, p_surname, p_old, p_new, coach_norm_same, c_note, p_note) VALUES
  (1, 270, 'coaches/Peter_ODonohue.html', 'ODonohue, Peter', 'Peter', 'ODonohue', 'Peter ODonohue', 'Peter O''Donohue', 10597, 'players/P/Peter_ODonohue.html', 'Peter', 'ODonohue', 'Peter ODonohue', 'Peter O''Donohue', true, 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4G): public display name of coach 270 set from "Peter ODonohue" to "Peter O''Donohue" (verified conventional spelling). The imported source values are preserved: name_key "ODonohue, Peter", afltables_coach_path coaches/Peter_ODonohue.html, given_name and surname are unchanged; the coach slug follows the display name and the old URL redirects by id. Evidence: Hawthorn Football Club, ''Vale Peter O''Donohue'' (hawthornfc.com.au/news/762575/vale-peter-odonohue: Life Member, player and coach); Wikipedia ''Peter O''Donohue'' (born 14 June 1923, Hawthorn 109 games); AFL Tables spells it ODonohue (source convention: apostrophes are not carried).', 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4G, S0-08): display name of player 10597 (the linked player of coach 270) set from "Peter ODonohue" to "Peter O''Donohue" so the coach and the player page agree. Stored slug, given_name, surname and the source alias are unchanged; search_name and sort_name are recomputed to the identical values, so a search with or without the apostrophe still matches. Evidence: Hawthorn Football Club, ''Vale Peter O''Donohue'' (hawthornfc.com.au/news/762575/vale-peter-odonohue: Life Member, player and coach); Wikipedia ''Peter O''Donohue'' (born 14 June 1923, Hawthorn 109 games); AFL Tables spells it ODonohue (source convention: apostrophes are not carried).'),
  (2, 350, 'coaches/Paddy_OBrien.html', 'OBrien, Paddy', 'Paddy', 'OBrien', 'Paddy OBrien', 'Paddy O''Brien', 10180, 'players/P/Paddy_OBrien.html', 'Paddy', 'OBrien', 'Paddy OBrien', 'Paddy O''Brien', true, 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4G): public display name of coach 350 set from "Paddy OBrien" to "Paddy O''Brien" (verified conventional spelling). The imported source values are preserved: name_key "OBrien, Paddy", afltables_coach_path coaches/Paddy_OBrien.html, given_name and surname are unchanged; the coach slug follows the display name and the old URL redirects by id. Evidence: Wikipedia ''Paddy O''Brien (Australian rules footballer)'' (Patrick Joseph O''Brien, born 16 April 1893, Carlton playing coach 1925 for two games); Trove 20 Mar 1920 ''Footballers'' Pastime'' prints ''Paddy O''Brien (Carlton)'' (trove.nla.gov.au/newspaper/article/242164372); AFL Tables spells it OBrien (source convention).', 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4G, S0-08): display name of player 10180 (the linked player of coach 350) set from "Paddy OBrien" to "Paddy O''Brien" so the coach and the player page agree. Stored slug, given_name, surname and the source alias are unchanged; search_name and sort_name are recomputed to the identical values, so a search with or without the apostrophe still matches. Evidence: Wikipedia ''Paddy O''Brien (Australian rules footballer)'' (Patrick Joseph O''Brien, born 16 April 1893, Carlton playing coach 1925 for two games); Trove 20 Mar 1920 ''Footballers'' Pastime'' prints ''Paddy O''Brien (Carlton)'' (trove.nla.gov.au/newspaper/article/242164372); AFL Tables spells it OBrien (source convention).'),
  (3, 363, 'coaches/John_ONeil.html', 'ONeil, John', 'John', 'ONeil', 'John ONeil', 'John O''Neill', 7673, 'players/J/John_ONeill.html', 'John', 'ONeill', 'John ONeill', 'John O''Neill', false, 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4G): public display name of coach 363 set from "John ONeil" to "John O''Neill" (verified conventional spelling). The imported source values are preserved: name_key "ONeil, John", afltables_coach_path coaches/John_ONeil.html, given_name and surname are unchanged; the coach slug follows the display name and the old URL redirects by id. Evidence: Geelong Football Club, ''Vale John O''Neill'' (geelongcats.com.au/news/1499905/vale-john-oneill: 1958 Carji Greeves Medal); Wikipedia ''John O''Neill (Australian rules footballer)'' (born 30 August 1935, Geelong); AFL Tables player page players/J/John_ONeill.html spells it ONeill with the same birth date 30-Aug-1935, and its coach page John_ONeil.html (Geelong 1968 R4, one game) carries a Player Stats link to John_ONeil.html that AFL Tables does not serve (HTTP 404): ''ONeil'' is the AFL Tables coach-page spelling only.', 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4G, S0-08): display name of player 7673 (the linked player of coach 363) set from "John ONeill" to "John O''Neill" so the coach and the player page agree. Stored slug, given_name, surname and the source alias are unchanged; search_name and sort_name are recomputed to the identical values, so a search with or without the apostrophe still matches. Evidence: Geelong Football Club, ''Vale John O''Neill'' (geelongcats.com.au/news/1499905/vale-john-oneill: 1958 Carji Greeves Medal); Wikipedia ''John O''Neill (Australian rules footballer)'' (born 30 August 1935, Geelong); AFL Tables player page players/J/John_ONeill.html spells it ONeill with the same birth date 30-Aug-1935, and its coach page John_ONeil.html (Geelong 1968 R4, one game) carries a Player Stats link to John_ONeil.html that AFL Tables does not serve (HTTP 404): ''ONeil'' is the AFL Tables coach-page spelling only.'),
  (4, 368, 'coaches/Gary_ODonnell.html', 'ODonnell, Gary', 'Gary', 'ODonnell', 'Gary ODonnell', 'Gary O''Donnell', 4738, 'players/G/Gary_ODonnell.html', 'Gary', 'ODonnell', 'Gary ODonnell', 'Gary O''Donnell', true, 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4G): public display name of coach 368 set from "Gary ODonnell" to "Gary O''Donnell" (verified conventional spelling). The imported source values are preserved: name_key "ODonnell, Gary", afltables_coach_path coaches/Gary_ODonnell.html, given_name and surname are unchanged; the coach slug follows the display name and the old URL redirects by id. Evidence: Essendon Football Club, ''2014 Hall of Fame - Gary O''Donnell'' (essendonfc.com.au/news/708195/2014-hall-of-fame-gary-odonnell); AFL.com.au ''In a HOT seat for a day: Gary O''Donnell''s rare insight as Sheeds'' stand-in'' (afl.com.au/featured/725170, the 2006 round 16 game he coached); Wikipedia ''Gary O''Donnell (Australian footballer)'' (born 12 May 1965, Essendon 243 games); AFL Tables spells it ODonnell (source convention).', 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4G, S0-08): display name of player 4738 (the linked player of coach 368) set from "Gary ODonnell" to "Gary O''Donnell" so the coach and the player page agree. Stored slug, given_name, surname and the source alias are unchanged; search_name and sort_name are recomputed to the identical values, so a search with or without the apostrophe still matches. Evidence: Essendon Football Club, ''2014 Hall of Fame - Gary O''Donnell'' (essendonfc.com.au/news/708195/2014-hall-of-fame-gary-odonnell); AFL.com.au ''In a HOT seat for a day: Gary O''Donnell''s rare insight as Sheeds'' stand-in'' (afl.com.au/featured/725170, the 2006 round 16 game he coached); Wikipedia ''Gary O''Donnell (Australian footballer)'' (born 12 May 1965, Essendon 243 games); AFL Tables spells it ODonnell (source convention).');

DO $coach$
DECLARE
  v_expected text := current_setting('afldb.expected_db');
  v_email text := current_setting('afldb.actor_email');
  v_assert_ids boolean := false;
  a auth_users%ROWTYPE; v_actor int; v_n int; v_mae smallint; v_club int;
  v_adamson int; v_thomas int; v_pid int;
  s record; m matches%ROWTYPE; c coaches%ROWTYPE; pl players%ROWTYPE; mc match_coaches%ROWTYPE;
  v_key text; v_has_mc boolean; v_ov int; v_ov_exact int; v_ed int; v_ed_exact int; v_cstate text; v_pstate text;
  d_before int := 0; d_after int := 0; d_other int := 0; g_before int := 0; g_after int := 0; g_other int := 0;
  v_sum text := ''; v_rows int; v_diag text;
  v_fp_mc text; v_fp_co text; v_fp_pl text; v_fp_do text; v_fp_de text; v_fp_au text; v_max_de bigint;
  v_max_do bigint; v_cnt_do_before int; v_cnt_de_before int; v_cnt_mc_before int; v_cnt_do_after int; v_cnt_de_after int; v_cnt_mc_after int;
  v_thomas_1940 int; v_thomas_total int; v_adamson_rows int;
BEGIN
  IF v_expected <> 'afldb_prod' THEN
    RAISE EXCEPTION 'STOP: this packet targets afldb_prod only, expected_db is %', v_expected;
  END IF;
  IF current_database() <> 'afldb_prod' THEN
    RAISE EXCEPTION 'STOP: connected to % but this packet targets afldb_prod', current_database();
  END IF;
  -- The attribution-only actor must already exist and be exactly that (00-actor-apply.sql): disabled, no password, no TOTP,
  -- no counter, no temporary-password flag, no delegated admin power, no sessions, no open invite. STOP if absent.
  SELECT count(*) INTO v_n FROM auth_users WHERE lower(email) = v_email;
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'STOP: % auth_users rows match %; run the actor step first (00-actor-apply.sql). Nothing written.', v_n, v_email;
  END IF;
  SELECT * INTO a FROM auth_users WHERE lower(email) = v_email;
  IF a.email <> v_email OR a.role <> 'super_admin' OR a.disabled_at IS NULL OR a.password_hash IS NOT NULL
     OR a.totp_secret IS NOT NULL OR a.totp_last_step IS NOT NULL OR a.must_change_password
     OR a.password_changed_at IS NOT NULL OR a.can_manage_admins
     OR EXISTS (SELECT 1 FROM auth_sessions xs WHERE xs.user_id = a.id)
     OR EXISTS (SELECT 1 FROM admin_invites i WHERE lower(i.email) = v_email AND i.used_at IS NULL
                AND i.revoked_at IS NULL AND i.expires_at > now()) THEN
    RAISE EXCEPTION 'STOP: auth_users % is not the exact attribution-only actor (it must be disabled with no credentials, sessions or open invite); nothing written', a.id;
  END IF;
  v_actor := a.id;

  SELECT id INTO v_mae FROM sources WHERE key = 'manual_admin_edit';
  IF v_mae IS NULL THEN RAISE EXCEPTION 'STOP: source manual_admin_edit not found'; END IF;
  SELECT count(*) INTO v_n FROM clubs WHERE slug = 'north-melbourne' AND name = 'North Melbourne' AND legacy_club_hist = 'North Melbourne';
  IF v_n <> 1 THEN RAISE EXCEPTION 'STOP: % clubs match North Melbourne (slug north-melbourne)', v_n; END IF;
  SELECT id INTO v_club FROM clubs WHERE slug = 'north-melbourne';

  -- Stable identity, never a name alone: Adamson and Thomas are resolved by their AFL Tables coach path.
  SELECT count(*) INTO v_n FROM coaches WHERE afltables_coach_path = 'coaches/Jim_Adamson.html';
  IF v_n <> 1 THEN RAISE EXCEPTION 'STOP: % coaches carry afltables_coach_path coaches/Jim_Adamson.html', v_n; END IF;
  SELECT * INTO c FROM coaches WHERE afltables_coach_path = 'coaches/Jim_Adamson.html';
  v_adamson := c.id;
  IF v_assert_ids AND v_adamson <> 315 THEN RAISE EXCEPTION 'STOP: Jim Adamson is coaches.id %, expected 315', v_adamson; END IF;
  IF c.name_key <> 'Adamson, Jim' OR c.display_name <> 'Jim Adamson' OR c.dob IS DISTINCT FROM DATE '1905-08-01' OR c.player_id IS NULL
     OR c.link_status_value <> 'unique' OR c.source_games_coached IS DISTINCT FROM 11 THEN
    RAISE EXCEPTION 'STOP: coach % is not the AFL Tables Jim Adamson (name_key Adamson, Jim; born 1905-08-01; 11 source games; linked player)', c.id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM players p WHERE p.id = c.player_id AND p.display_name = 'Jim Adamson' AND p.dob = DATE '1905-08-01') THEN
    RAISE EXCEPTION 'STOP: the player linked to coach Jim Adamson is not Jim Adamson born 1905-08-01';
  END IF;
  SELECT count(*) INTO v_n FROM coaches WHERE afltables_coach_path = 'coaches/Len_Thomas.html';
  IF v_n <> 1 THEN RAISE EXCEPTION 'STOP: % coaches carry afltables_coach_path coaches/Len_Thomas.html', v_n; END IF;
  SELECT id INTO v_thomas FROM coaches WHERE afltables_coach_path = 'coaches/Len_Thomas.html';
  IF v_assert_ids AND v_thomas <> 236 THEN RAISE EXCEPTION 'STOP: Len Thomas is coaches.id %, expected 236', v_thomas; END IF;
  SELECT count(*) INTO v_thomas_1940 FROM match_coaches x JOIN matches xm ON xm.id = x.match_id
   WHERE x.coach_id = v_thomas AND x.club_id = v_club AND xm.season = 1940;
  IF v_thomas_1940 <> 7 THEN RAISE EXCEPTION 'STOP: Len Thomas has % North Melbourne 1940 assignments, expected exactly 7 (rounds 1-7)', v_thomas_1940; END IF;
  SELECT count(*) INTO v_thomas_total FROM match_coaches WHERE coach_id = v_thomas;

  -- ---------------------------------------------------------------- D: classify each of the 11 sides
  FOR s IN SELECT * FROM _asg ORDER BY ord LOOP
    SELECT count(*) INTO v_n FROM matches WHERE match_key = s.match_key;
    IF v_n <> 1 THEN RAISE EXCEPTION 'STOP: % matches carry match_key %', v_n, s.match_key; END IF;
    SELECT * INTO m FROM matches WHERE match_key = s.match_key;
    IF v_assert_ids AND m.id <> s.match_id THEN RAISE EXCEPTION 'STOP: match_key % is matches.id %, expected %', s.match_key, m.id, s.match_id; END IF;
    IF m.season <> 1940 OR m.round_type <> 'home_and_away' OR m.is_final OR m.round_code <> s.round_code OR m.match_date <> s.match_date
       OR (m.home_club_id <> v_club AND m.away_club_id <> v_club)
       OR (CASE WHEN m.home_club_id = v_club THEN m.home_score ELSE m.away_score END) <> s.nm_score
       OR (CASE WHEN m.home_club_id = v_club THEN m.away_score ELSE m.home_score END) <> s.opp_score THEN
      RAISE EXCEPTION 'STOP: match % is not the North Melbourne 1940 home-and-away round % game of % with North Melbourne %-% (AFL Tables)', m.id, s.round_code, s.match_date, s.nm_score, s.opp_score;
    END IF;
    UPDATE _asg SET res_match_id = m.id WHERE ord = s.ord;
    v_key := s.ov_key;
    SELECT * INTO mc FROM match_coaches WHERE match_id = m.id AND club_id = v_club;
    v_has_mc := FOUND;
    SELECT count(*) INTO v_ov FROM data_overrides WHERE entity_type = 'match_coaches' AND entity_key = v_key;
    SELECT count(*) INTO v_ov_exact FROM data_overrides WHERE entity_type = 'match_coaches' AND entity_key = v_key AND field_group = 'assignment'
       AND is_active AND admin_user_id = v_actor AND override_values = s.ov_values;
    SELECT count(*) INTO v_ed FROM data_edits WHERE table_name = 'matches' AND row_id = m.id AND field_group = 'coach_assignment';
    SELECT count(*) INTO v_ed_exact FROM data_edits WHERE table_name = 'matches' AND row_id = m.id AND field_group = 'coach_assignment'
       AND admin_user_id = v_actor AND note = s.note AND old_values = s.old_values AND new_values = s.new_values;
    v_diag := format('match_coaches row %s%s; overrides %s (exact %s); data_edits %s (exact %s)', v_has_mc,
                     CASE WHEN v_has_mc THEN format(' coach %s source %s record %s batch %s', mc.coach_id, mc.source_id, mc.source_record_id, mc.import_batch_id) ELSE '' END,
                     v_ov, v_ov_exact, v_ed, v_ed_exact);
    IF NOT v_has_mc AND v_ov = 0 AND v_ed = 0 THEN
      v_cstate := 'before'; d_before := d_before + 1;
    ELSIF v_has_mc AND mc.coach_id = v_adamson AND mc.source_id = v_mae AND mc.source_record_id = v_key AND mc.import_batch_id IS NULL
          AND v_ov = 1 AND v_ov_exact = 1 AND v_ed = 1 AND v_ed_exact = 1 THEN
      v_cstate := 'after'; d_after := d_after + 1;
    ELSE
      v_cstate := 'other'; d_other := d_other + 1;
      RAISE NOTICE 'D side % (match %): unexpected state: %', s.ord, m.id, v_diag;
    END IF;
    UPDATE _asg SET state = v_cstate WHERE ord = s.ord;
    v_sum := v_sum || format('D%s:%s:%s ', s.ord, m.id, v_cstate);
  END LOOP;
  IF d_other > 0 OR (d_before > 0 AND d_after > 0) THEN
    RAISE EXCEPTION 'STOP: the 11 Adamson sides are not uniformly before or after (before %, after %, other %): %. Nothing written.', d_before, d_after, d_other, v_sum;
  END IF;
  SELECT count(*) INTO v_adamson_rows FROM match_coaches WHERE coach_id = v_adamson;
  IF d_before = 11 AND v_adamson_rows <> 0 THEN RAISE EXCEPTION 'STOP: Adamson holds % match_coaches rows before the repair, expected 0', v_adamson_rows; END IF;
  IF d_after = 11 AND v_adamson_rows <> 11 THEN RAISE EXCEPTION 'STOP: Adamson holds % match_coaches rows after the repair, expected 11', v_adamson_rows; END IF;

  -- ---------------------------------------------------------------- G: classify each of the 4 people (coach row and linked player row)
  FOR s IN SELECT * FROM _nm ORDER BY ord LOOP
    SELECT count(*) INTO v_n FROM coaches WHERE afltables_coach_path = s.coach_path;
    IF v_n <> 1 THEN RAISE EXCEPTION 'STOP: % coaches carry afltables_coach_path %', v_n, s.coach_path; END IF;
    SELECT * INTO c FROM coaches WHERE afltables_coach_path = s.coach_path;
    IF v_assert_ids AND c.id <> s.coach_id THEN RAISE EXCEPTION 'STOP: % is coaches.id %, expected %', s.coach_path, c.id, s.coach_id; END IF;
    SELECT count(DISTINCT e.player_id) INTO v_n FROM external_identities e JOIN sources so ON so.id = e.source_id
     WHERE so.key = 'afltables' AND e.external_id = s.player_path AND e.status IN ('unique', 'resolved') AND e.player_id IS NOT NULL;
    IF v_n <> 1 THEN RAISE EXCEPTION 'STOP: % players carry the afltables identity %', v_n, s.player_path; END IF;
    SELECT DISTINCT e.player_id INTO v_pid FROM external_identities e JOIN sources so ON so.id = e.source_id
     WHERE so.key = 'afltables' AND e.external_id = s.player_path AND e.status IN ('unique', 'resolved') AND e.player_id IS NOT NULL;
    IF v_assert_ids AND v_pid <> s.player_id THEN RAISE EXCEPTION 'STOP: identity % is players.id %, expected %', s.player_path, v_pid, s.player_id; END IF;
    SELECT * INTO pl FROM players WHERE id = v_pid;
    IF c.name_key <> s.name_key OR c.given_name IS DISTINCT FROM s.given OR c.surname IS DISTINCT FROM s.surname
       OR c.player_id IS DISTINCT FROM v_pid OR c.link_status_value <> 'unique' OR c.dob IS NULL OR c.dob IS DISTINCT FROM pl.dob
       OR pl.given_name IS DISTINCT FROM s.p_given OR pl.surname IS DISTINCT FROM s.p_surname THEN
      RAISE EXCEPTION 'STOP: coach % / player % do not match the verified identity (name_key %, linked player %, equal birth dates)', c.id, pl.id, s.name_key, s.player_path;
    END IF;
    -- Search must keep matching both spellings: the normalised forms of the old and new player names are identical, and the stored
    -- search_name already equals that form (so the recomputation in the writes below changes nothing).
    IF afldb_normalise_name(s.p_new) <> afldb_normalise_name(s.p_old) OR pl.search_name <> afldb_normalise_name(s.p_old) THEN
      RAISE EXCEPTION 'STOP: player % search form would change (% vs %)', pl.id, pl.search_name, afldb_normalise_name(s.p_new);
    END IF;
    IF s.coach_norm_same AND afldb_normalise_name(s.new_name) <> afldb_normalise_name(s.old_name) THEN
      RAISE EXCEPTION 'STOP: coach % search form would change', c.id;
    END IF;
    UPDATE _nm SET res_coach_id = c.id, res_player_id = pl.id WHERE ord = s.ord;
    v_cstate := CASE WHEN c.display_name = s.old_name THEN 'before' WHEN c.display_name = s.new_name THEN 'after' ELSE 'other' END;
    v_pstate := CASE WHEN pl.display_name = s.p_old THEN 'before' WHEN pl.display_name = s.p_new THEN 'after' ELSE 'other' END;
    -- coach audit values, from the row itself with only display_name swapped (exactly saveCoachMetadata's five fields)
    UPDATE _nm SET
      c_old = jsonb_build_object('display_name', s.old_name, 'given_name', c.given_name, 'surname', c.surname, 'dob', to_char(c.dob, 'YYYY-MM-DD'), 'notes', c.notes),
      c_new = jsonb_build_object('display_name', s.new_name, 'given_name', c.given_name, 'surname', c.surname, 'dob', to_char(c.dob, 'YYYY-MM-DD'), 'notes', c.notes),
      p_old_v = jsonb_build_object('display_name', s.p_old, 'given_name', pl.given_name, 'surname', pl.surname),
      p_new_v = jsonb_build_object('display_name', s.p_new, 'given_name', pl.given_name, 'surname', pl.surname)
     WHERE ord = s.ord;
    SELECT * INTO s FROM _nm WHERE ord = s.ord;
    -- coach side extras
    SELECT count(*) INTO v_ov FROM data_overrides WHERE entity_type = 'coaches' AND entity_key = 'afltables:' || s.coach_path;
    SELECT count(*) INTO v_ov_exact FROM data_overrides WHERE entity_type = 'coaches' AND entity_key = 'afltables:' || s.coach_path AND field_group = 'identity'
       AND is_active AND admin_user_id = v_actor AND override_values = jsonb_build_object('display_name', s.new_name);
    SELECT count(*) INTO v_ed FROM data_edits WHERE table_name = 'coaches' AND row_id = c.id AND field_group = 'identity' AND note LIKE 'AFLDB-ISSUE-404%';
    SELECT count(*) INTO v_ed_exact FROM data_edits WHERE table_name = 'coaches' AND row_id = c.id AND field_group = 'identity'
       AND admin_user_id = v_actor AND note = s.c_note AND old_values = s.c_old AND new_values = s.c_new;
    IF v_cstate = 'before' AND v_ov = 0 AND v_ed = 0 THEN v_cstate := 'before';
    ELSIF v_cstate = 'after' AND v_ov = 1 AND v_ov_exact = 1 AND v_ed = 1 AND v_ed_exact = 1 THEN v_cstate := 'after';
    ELSE
      RAISE NOTICE 'G coach % (%): unexpected state %: overrides %, exact %, edits %, exact %', s.ord, c.id, v_cstate, v_ov, v_ov_exact, v_ed, v_ed_exact;
      v_cstate := 'other';
    END IF;
    -- player side extras
    SELECT count(*) INTO v_ov FROM data_overrides WHERE entity_type = 'players' AND entity_key = 'afltables:' || s.player_path;
    SELECT count(*) INTO v_ov_exact FROM data_overrides WHERE entity_type = 'players' AND entity_key = 'afltables:' || s.player_path AND field_group = 'name'
       AND is_active AND admin_user_id = v_actor AND override_values = jsonb_build_object('display_name', s.p_new);
    SELECT count(*) INTO v_ed FROM data_edits WHERE table_name = 'players' AND row_id = pl.id AND field_group = 'name' AND note LIKE 'AFLDB-ISSUE-404%';
    SELECT count(*) INTO v_ed_exact FROM data_edits WHERE table_name = 'players' AND row_id = pl.id AND field_group = 'name'
       AND admin_user_id = v_actor AND note = s.p_note AND old_values = s.p_old_v AND new_values = s.p_new_v;
    IF v_pstate = 'before' AND v_ov = 0 AND v_ed = 0 THEN v_pstate := 'before';
    ELSIF v_pstate = 'after' AND v_ov = 1 AND v_ov_exact = 1 AND v_ed = 1 AND v_ed_exact = 1 THEN v_pstate := 'after';
    ELSE
      RAISE NOTICE 'G player % (%): unexpected state %: overrides %, exact %, edits %, exact %', s.ord, pl.id, v_pstate, v_ov, v_ov_exact, v_ed, v_ed_exact;
      v_pstate := 'other';
    END IF;
    IF v_cstate = 'before' AND v_pstate = 'before' THEN g_before := g_before + 1; UPDATE _nm SET state = 'before' WHERE ord = s.ord;
    ELSIF v_cstate = 'after' AND v_pstate = 'after' THEN g_after := g_after + 1; UPDATE _nm SET state = 'after' WHERE ord = s.ord;
    ELSE g_other := g_other + 1; UPDATE _nm SET state = 'other' WHERE ord = s.ord; END IF;
    v_sum := v_sum || format('G%s:coach%s/%s:player%s/%s ', s.ord, c.id, v_cstate, pl.id, v_pstate);
  END LOOP;
  IF g_other > 0 OR (g_before > 0 AND g_after > 0) THEN
    RAISE EXCEPTION 'STOP: the 4 name corrections are not uniformly before or after (before %, after %, other %): %. Nothing written.', g_before, g_after, g_other, v_sum;
  END IF;

  IF d_after = 11 AND g_after = 4 THEN
    RAISE NOTICE 'ALREADY APPLIED, 0 writes: %', v_sum;
    RETURN;
  END IF;

  SELECT count(*) INTO v_cnt_mc_before FROM match_coaches;
  SELECT md5(coalesce(string_agg(to_jsonb(x)::text, '|' ORDER BY x.match_id, x.club_id), '')) INTO v_fp_mc FROM match_coaches x
   WHERE NOT EXISTS (SELECT 1 FROM _asg t WHERE t.res_match_id = x.match_id AND x.club_id = v_club);
  SELECT md5(coalesce(string_agg(to_jsonb(x)::text, '|' ORDER BY x.id), '')) INTO v_fp_co FROM coaches x WHERE NOT EXISTS (SELECT 1 FROM _nm t WHERE t.res_coach_id = x.id);
  SELECT md5(coalesce(string_agg(to_jsonb(x)::text, '|' ORDER BY x.id), '')) INTO v_fp_pl FROM players x WHERE NOT EXISTS (SELECT 1 FROM _nm t WHERE t.res_player_id = x.id);
  SELECT count(*), coalesce(max(id), 0), md5(coalesce(string_agg(to_jsonb(x)::text, '|' ORDER BY x.id), '')) INTO v_cnt_do_before, v_max_do, v_fp_do FROM data_overrides x;
  SELECT count(*), coalesce(max(id), 0), md5(coalesce(string_agg(to_jsonb(x)::text, '|' ORDER BY x.id), '')) INTO v_cnt_de_before, v_max_de, v_fp_de FROM data_edits x;
  SELECT md5(coalesce(string_agg(to_jsonb(x)::text, '|' ORDER BY x.id), '')) INTO v_fp_au FROM auth_users x;

  IF d_before = 11 THEN
    INSERT INTO match_coaches (match_id, club_id, coach_id, source_id, source_record_id, import_batch_id)
    SELECT res_match_id, v_club, v_adamson, v_mae, ov_key, NULL FROM _asg ORDER BY ord;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 11 THEN RAISE EXCEPTION 'STOP: inserted % match_coaches rows, expected 11. Rolled back.', v_rows; END IF;
    INSERT INTO data_overrides (entity_type, entity_key, field_group, override_values, admin_user_id, is_active, updated_at)
    SELECT 'match_coaches', ov_key, 'assignment', ov_values, v_actor, true, now() FROM _asg ORDER BY ord;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 11 THEN RAISE EXCEPTION 'STOP: inserted % match_coaches overrides, expected 11. Rolled back.', v_rows; END IF;
    INSERT INTO data_edits (table_name, row_id, field_group, old_values, new_values, admin_user_id, note)
    SELECT 'matches', res_match_id, 'coach_assignment', old_values, new_values, v_actor, note FROM _asg ORDER BY ord;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 11 THEN RAISE EXCEPTION 'STOP: inserted % data_edits rows for the assignments, expected 11. Rolled back.', v_rows; END IF;
    RAISE NOTICE 'D APPLIED: 11 match_coaches + 11 data_overrides + 11 data_edits rows (actor auth_users.id %, coach %, club %)', v_actor, v_adamson, v_club;
  END IF;

  IF g_before = 4 THEN
    -- coaches: display_name only (name_key, afltables_coach_path, given_name, surname untouched)
    UPDATE coaches x SET display_name = n.new_name FROM _nm n WHERE x.id = n.res_coach_id AND x.display_name = n.old_name;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 4 THEN RAISE EXCEPTION 'STOP: updated % coaches, expected 4. Rolled back.', v_rows; END IF;
    INSERT INTO data_overrides (entity_type, entity_key, field_group, override_values, admin_user_id, is_active, updated_at)
    SELECT 'coaches', 'afltables:' || coach_path, 'identity', jsonb_build_object('display_name', new_name), v_actor, true, now() FROM _nm ORDER BY ord;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 4 THEN RAISE EXCEPTION 'STOP: inserted % coach overrides, expected 4. Rolled back.', v_rows; END IF;
    INSERT INTO data_edits (table_name, row_id, field_group, old_values, new_values, admin_user_id, note)
    SELECT 'coaches', res_coach_id, 'identity', c_old, c_new, v_actor, c_note FROM _nm ORDER BY ord;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 4 THEN RAISE EXCEPTION 'STOP: inserted % coach audit rows, expected 4. Rolled back.', v_rows; END IF;
    -- players: display_name only; search_name and sort_name are recomputed with applyPlayerEdit's own expressions (identical values here); the slug is never touched
    UPDATE players x SET display_name = n.p_new, search_name = afldb_normalise_name(n.p_new),
           sort_name = CASE WHEN x.surname IS NULL THEN n.p_new WHEN x.given_name IS NULL THEN x.surname ELSE x.surname || ', ' || x.given_name END
      FROM _nm n WHERE x.id = n.res_player_id AND x.display_name = n.p_old;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 4 THEN RAISE EXCEPTION 'STOP: updated % players, expected 4. Rolled back.', v_rows; END IF;
    INSERT INTO data_overrides (entity_type, entity_key, field_group, override_values, admin_user_id, is_active, updated_at)
    SELECT 'players', 'afltables:' || player_path, 'name', jsonb_build_object('display_name', p_new), v_actor, true, now() FROM _nm ORDER BY ord;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 4 THEN RAISE EXCEPTION 'STOP: inserted % player overrides, expected 4. Rolled back.', v_rows; END IF;
    INSERT INTO data_edits (table_name, row_id, field_group, old_values, new_values, admin_user_id, note)
    SELECT 'players', res_player_id, 'name', p_old_v, p_new_v, v_actor, p_note FROM _nm ORDER BY ord;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 4 THEN RAISE EXCEPTION 'STOP: inserted % player audit rows, expected 4. Rolled back.', v_rows; END IF;
    RAISE NOTICE 'G APPLIED: 4 coaches + 4 players display_name updates, 8 data_overrides + 8 data_edits rows';
  END IF;

  -- ---------------------------------------------------------------- independent re-read and "nothing else changed" proof, same transaction
  IF d_before = 11 THEN
    SELECT count(*) INTO v_n FROM _asg t JOIN match_coaches x ON x.match_id = t.res_match_id AND x.club_id = v_club AND x.coach_id = v_adamson
       AND x.source_id = v_mae AND x.source_record_id = t.ov_key AND x.import_batch_id IS NULL;
    IF v_n <> 11 THEN RAISE EXCEPTION 'STOP: read-back found % of 11 Adamson rows. Rolled back.', v_n; END IF;
    SELECT count(*) INTO v_n FROM match_coaches WHERE coach_id = v_adamson;
    IF v_n <> 11 THEN RAISE EXCEPTION 'STOP: Adamson holds % rows after the repair, expected 11. Rolled back.', v_n; END IF;
    SELECT count(*) INTO v_n FROM match_coaches x JOIN matches xm ON xm.id = x.match_id WHERE x.coach_id = v_thomas AND x.club_id = v_club AND xm.season = 1940;
    IF v_n <> 7 THEN RAISE EXCEPTION 'STOP: Len Thomas has % North Melbourne 1940 rows after the repair, expected 7. Rolled back.', v_n; END IF;
    SELECT count(*) INTO v_n FROM match_coaches WHERE coach_id = v_thomas;
    IF v_n <> v_thomas_total THEN RAISE EXCEPTION 'STOP: Len Thomas total changed from % to %. Rolled back.', v_thomas_total, v_n; END IF;
  END IF;
  IF g_before = 4 THEN
    SELECT count(*) INTO v_n FROM _nm t JOIN coaches x ON x.id = t.res_coach_id AND x.display_name = t.new_name AND x.name_key = t.name_key
       AND x.afltables_coach_path = t.coach_path AND x.given_name = t.given AND x.surname = t.surname
      JOIN players p ON p.id = t.res_player_id AND p.display_name = t.p_new AND p.search_name = afldb_normalise_name(t.p_old)
       AND p.sort_name = t.p_surname || ', ' || t.p_given AND p.given_name = t.p_given AND p.surname = t.p_surname;
    IF v_n <> 4 THEN RAISE EXCEPTION 'STOP: read-back found % of 4 corrected people. Rolled back.', v_n; END IF;
  END IF;
  SELECT count(*) INTO v_cnt_mc_after FROM match_coaches;
  SELECT count(*) INTO v_cnt_do_after FROM data_overrides;
  SELECT count(*) INTO v_cnt_de_after FROM data_edits;
  IF md5(coalesce((SELECT string_agg(to_jsonb(x)::text, '|' ORDER BY x.match_id, x.club_id) FROM match_coaches x
        WHERE NOT EXISTS (SELECT 1 FROM _asg t WHERE t.res_match_id = x.match_id AND x.club_id = v_club)), '')) <> v_fp_mc THEN
    RAISE EXCEPTION 'STOP: a match_coaches row outside the 11 target sides changed. Rolled back.';
  END IF;
  IF md5(coalesce((SELECT string_agg(to_jsonb(x)::text, '|' ORDER BY x.id) FROM coaches x WHERE NOT EXISTS (SELECT 1 FROM _nm t WHERE t.res_coach_id = x.id)), '')) <> v_fp_co THEN
    RAISE EXCEPTION 'STOP: a coaches row outside the 4 target coaches changed. Rolled back.';
  END IF;
  IF md5(coalesce((SELECT string_agg(to_jsonb(x)::text, '|' ORDER BY x.id) FROM players x WHERE NOT EXISTS (SELECT 1 FROM _nm t WHERE t.res_player_id = x.id)), '')) <> v_fp_pl THEN
    RAISE EXCEPTION 'STOP: a players row outside the 4 linked players changed. Rolled back.';
  END IF;
  IF md5(coalesce((SELECT string_agg(to_jsonb(x)::text, '|' ORDER BY x.id) FROM data_overrides x WHERE x.id <= v_max_do), '')) <> v_fp_do THEN
    RAISE EXCEPTION 'STOP: a pre-existing data_overrides row changed. Rolled back.';
  END IF;
  IF md5(coalesce((SELECT string_agg(to_jsonb(x)::text, '|' ORDER BY x.id) FROM data_edits x WHERE x.id <= v_max_de), '')) <> v_fp_de THEN
    RAISE EXCEPTION 'STOP: a pre-existing data_edits row changed. Rolled back.';
  END IF;
  IF md5(coalesce((SELECT string_agg(to_jsonb(x)::text, '|' ORDER BY x.id) FROM auth_users x), '')) <> v_fp_au THEN
    RAISE EXCEPTION 'STOP: auth_users changed (the actor and every administrator must be untouched). Rolled back.';
  END IF;
  IF v_cnt_mc_after <> v_cnt_mc_before + (CASE WHEN d_before = 11 THEN 11 ELSE 0 END)
     OR v_cnt_do_after <> v_cnt_do_before + (CASE WHEN d_before = 11 THEN 11 ELSE 0 END) + (CASE WHEN g_before = 4 THEN 8 ELSE 0 END)
     OR v_cnt_de_after <> v_cnt_de_before + (CASE WHEN d_before = 11 THEN 11 ELSE 0 END) + (CASE WHEN g_before = 4 THEN 8 ELSE 0 END) THEN
    RAISE EXCEPTION 'STOP: match_coaches % -> %, data_overrides % -> %, data_edits % -> % do not match the expected deltas. Rolled back.',
      v_cnt_mc_before, v_cnt_mc_after, v_cnt_do_before, v_cnt_do_after, v_cnt_de_before, v_cnt_de_after;
  END IF;
  RAISE NOTICE 'COACH REPAIR VERIFIED IN TRANSACTION: match_coaches % -> %, data_overrides % -> %, data_edits % -> %; every untouched row of match_coaches, coaches, players, data_overrides, data_edits and auth_users is byte-identical',
    v_cnt_mc_before, v_cnt_mc_after, v_cnt_do_before, v_cnt_do_after, v_cnt_de_before, v_cnt_de_after;
END
$coach$;

COMMIT;
