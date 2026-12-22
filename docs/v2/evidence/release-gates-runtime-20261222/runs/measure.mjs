// Read-only measurement for stream gates (run via isolated-pg run <db> -- node measure.mjs <src>)
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const src = process.argv[2];
const require = createRequire(join(src, 'package.json'));
const postgres = require('postgres');
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL, { max: 1, onnotice: () => {} });
const bridge = JSON.parse(readFileSync(join(src, 'data/reference/draftguru-person-bridge-20260918-v3.json'), 'utf8'));
const ledger = JSON.parse(readFileSync(join(src, 'data/reference/draftguru-link-decisions.json'), 'utf8'));
const out = {};
try {
  await sql.begin('read only', async (tx) => {
    out.db = (await tx`SELECT current_database() AS d`)[0].d;
    out.draft = (await tx`
      SELECT count(*)::int AS persons, count(player_id)::int AS linked,
             count(*) FILTER (WHERE is_matching_backlog)::int AS backlog,
             count(*) FILTER (WHERE player_id IS NULL AND NOT is_matching_backlog)::int AS never_played,
             count(*) FILTER (WHERE player_id IS NULL AND coalesce(reported_games,0) > 0 AND NOT is_matching_backlog)::int AS unflagged_played,
             count(*) FILTER (WHERE player_id IS NULL AND coalesce(reported_games,0) > 0)::int AS unlinked_played
        FROM draft_persons`)[0];
    out.open_unlinked_issues = (await tx`SELECT count(*)::int AS n FROM data_issues WHERE issue_type = 'unlinked_player_with_games' AND resolved_at IS NULL`)[0].n;
    const linkedUrls = (await tx`SELECT dp.player_url FROM draft_persons dp JOIN sources s ON s.id = dp.source_id WHERE s.key = 'draftguru' AND dp.player_id IS NOT NULL`).map((r) => r.player_url);
    const expected = new Set(bridge.bridges.map((b) => b.player_url));
    for (const d of ledger.decisions) { if (d.decision === 'linked') expected.add(d.player_url); else expected.delete(d.player_url); }
    const got = new Set(linkedUrls);
    out.linked_set = { expected: expected.size, got: got.size,
      missing: [...expected].filter((u) => !got.has(u)).length, unexpected: [...got].filter((u) => !expected.has(u)).length };
    out.dob = (await tx`
      SELECT (SELECT count(*)::int FROM players WHERE dob_disputed) AS disputed,
             (SELECT count(*)::int FROM data_issues WHERE issue_type IN ('dob_conflict','dob_internal_conflict') AND resolved_at IS NULL) AS open_dob_issues,
             (SELECT count(*)::int FROM data_issues WHERE issue_type IN ('dob_conflict','dob_internal_conflict')) AS all_dob_issues,
             (SELECT count(DISTINCT p.id)::int FROM players p JOIN player_birth_evidence e ON e.player_id = p.id
               WHERE p.dob IS NOT NULL AND e.dob IS NOT NULL AND e.dob <> p.dob) AS players_evidence_disagrees,
             (SELECT count(DISTINCT e.player_id)::int FROM player_birth_evidence e
               WHERE e.dob IS NOT NULL) AS players_with_evidence_dates,
             (SELECT count(*)::int FROM (SELECT e.player_id FROM player_birth_evidence e WHERE e.dob IS NOT NULL
               GROUP BY e.player_id HAVING count(DISTINCT e.dob) > 1) x) AS players_internal_disagree,
             (SELECT count(*)::int FROM players p JOIN player_birth_evidence e ON e.id = p.dob_evidence_id WHERE e.dob IS DISTINCT FROM p.dob) AS stored_ne_own_evidence`)[0];
    out.dob_disagree_sample = await tx`
      SELECT p.id, p.dob::text AS dob, array_agg(DISTINCT e.dob::text) AS evidence, array_agg(DISTINCT e.evidence_type) AS types
        FROM players p JOIN player_birth_evidence e ON e.player_id = p.id
       WHERE p.dob IS NOT NULL AND e.dob IS NOT NULL AND e.dob <> p.dob GROUP BY p.id ORDER BY p.id LIMIT 5`;
    out.seasons = (await tx`
      WITH loaded AS (SELECT season, max(match_date) AS through FROM matches GROUP BY season)
      SELECT count(*)::int AS with_matches,
             count(*) FILTER (WHERE s.data_through_date IS DISTINCT FROM l.through)::int AS bad_through,
             count(*) FILTER (WHERE s.last_loaded_round IS NULL)::int AS null_round,
             count(*) FILTER (WHERE s.status = 'complete' AND s.completed_at IS DISTINCT FROM s.data_through_date)::int AS bad_completed,
             count(*) FILTER (WHERE s.status = 'in_progress' AND s.completed_at IS NOT NULL)::int AS open_completed,
             (SELECT count(*)::int FROM seasons WHERE status = 'in_progress') AS in_progress,
             (SELECT array_agg(year ORDER BY year) FROM seasons WHERE year NOT IN (SELECT season FROM matches)) AS matchless,
             (SELECT max(season)::int FROM matches) AS latest
        FROM seasons s JOIN loaded l ON l.season = s.year`)[0];
    out.s2026 = (await tx`SELECT status::text, data_through_date::text AS through, completed_at::text AS completed, last_loaded_round AS round FROM seasons WHERE year = 2026`)[0];
    out.staging_team_seasons = (await tx`SELECT count(*)::int AS n FROM staging.team_seasons`)[0].n;
  });
} finally { await sql.end(); }
console.log(JSON.stringify(out));
