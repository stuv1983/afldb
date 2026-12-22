# afldb-reviewer return, stream 410, diff 57cbbc35..71ab5dca, received 2026-12-22

Condensed by the orchestrator: every finding, grade, location, plan step, the owner question and the verdict are kept;
the full prose is in the stream session transcript (agent a78777b59f6778ba0).

Verdict: PASS-WITH-FINDINGS — one MED, three LOW, two INFO, one owner question. No CRIT or HIGH.

F-001 MED src/db/queries/players.ts:656,664 and src/lib/player-career-status.ts:94-97 — membership joined only at
max(season_list_members.season); a single row for a later administrable season (2028, window FIRST_LIST_SEASON <= S <=
max(seasons.year)+1, src/db/queries/admin-season-lists.ts:168-172) turns every 2027-listed player to "2027 status not
recorded" and drops the listed debut notice; untested. Plan: return the player's memberships at or after the reference
season; the rule picks the lowest membership season >= open; unit case 2027+2028; integration fixture listed in seasonA
while seasonB rows exist; fix the query comment.

F-002 LOW src/app/admin/season-lists/actions.ts:22-23,85,131,171,212,262 — list mutations return revalidatePaths: [] and
the comment says no public consumer exists; profile stale up to 3600 s after add/remove/transfer. Plan: at minimum
correct the comment and accept the staleness; optionally return the player path.

F-003 LOW tests/integration/admin-season-lists.test.ts:901-902,930 — reference-season assertion conditional (vacuous
without an empty trailing season); truth mirrors the implementation; "app role" comment unproven (sql and admin share the
owner DSN). Privilege exists: 096_season_list_members.sql:249 grant_app_read. Plan: assert the precondition; drop the
app-role claim.

F-004 INFO src/app/players/[slug]/page.tsx:139,154-155,256,269,840,864 — lede/meta/JSON-LD keep the closed past-tense
span; playerSchema emits no span or status; 0-game lede neutral.

F-005 INFO src/lib/player-career-status.ts:25, src/db/queries/players.ts:639 — "matches holds completed matches only"
asserted not enforced (degrades neutrally); listedClub.clubSlug fetched but unused.

Owner question: a 2027-listed player retiring mid-2027 whose row the admin does not delete keeps "Listed with X for 2027".
Is that acceptable as a season-scoped statement, with removal the admin's job?

Checks passed: (1) policy vs decision table and code (clock-free; closed years separate from status in all four designs;
no retired/delisted wording; previous-season players "unknown" not "active"; incomplete-list absence neutral; 0-game
notices sourced). (2) SQL (single-row aggregates; COALESCE; casts; UNIQUE; empty 2027 row never an input; empty DB -> "—").
(3) edge cases except two list seasons. (4) tests strong (exact text and kind; byte-identical boundary renders through
the real page). (5) no stillPlaying left; three-arg formatSpan callers are club pages; both player-query mocks supply the
new function; AFLW untouched and asserted. (6) site-design branch invariants (tests/site-design.test.ts:2871-2924) intact.

Tracking: issues.md entry (line 57490) still "Open ... nothing implemented" — main session consolidates.

```json
{"role":"reviewer","summary":"ISSUE-410 career-status change is policy-conformant and clock-free; one MED (later list season shadows verified open-season memberships), three LOW/INFO items, one owner question. PASS-WITH-FINDINGS.","edits_made":[],"findings":[{"id":"F-001","grade":"MED","file":"src/db/queries/players.ts:656"},{"id":"F-002","grade":"LOW","file":"src/app/admin/season-lists/actions.ts:22"},{"id":"F-003","grade":"LOW","file":"tests/integration/admin-season-lists.test.ts:930"},{"id":"F-004","grade":"INFO","file":"src/app/players/[slug]/page.tsx:154"},{"id":"F-005","grade":"INFO","file":"src/lib/player-career-status.ts:25"}],"escalated_to":"none","self_check":"Re-read from disk; ran no commands and edited no files."}
```
