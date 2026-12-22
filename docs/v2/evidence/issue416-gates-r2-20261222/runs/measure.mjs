// ISSUE-416 r2 read-only measurement. DSN from the environment inside `isolated-pg run`; SELECT only.
import { createRequire } from 'node:module';
import { join } from 'node:path';
const postgres = createRequire(join(process.cwd(), 'package.json'))('postgres');
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL, { max: 1, onnotice: () => {} });
const one = async (q) => (await sql.unsafe(q))[0];
try {
  await sql.unsafe('SET TRANSACTION READ ONLY').catch(() => {});
  const out = {
    db: (await one('SELECT current_database() AS d')).d,
    draft: await one(`SELECT count(*)::int AS persons, count(player_id)::int AS linked,
        count(*) FILTER (WHERE is_matching_backlog)::int AS backlog,
        count(*) FILTER (WHERE player_id IS NULL AND NOT is_matching_backlog)::int AS never_played FROM draft_persons`),
    backlog_issues: await one(`SELECT count(*) FILTER (WHERE resolved_at IS NULL)::int AS open,
        count(*) FILTER (WHERE resolved_at IS NOT NULL)::int AS resolved,
        count(*) FILTER (WHERE resolved_at IS NULL AND issue_key IS NULL)::int AS open_unkeyed,
        count(DISTINCT issue_key) FILTER (WHERE resolved_at IS NULL)::int AS open_keys
        FROM data_issues WHERE issue_type = 'unlinked_player_with_games'`),
    backlog_resolutions: await sql`SELECT left(resolution, 22) AS r, count(*)::int AS n FROM data_issues
        WHERE issue_type = 'unlinked_player_with_games' AND resolved_at IS NOT NULL GROUP BY 1 ORDER BY 1`,
    backlog_set_violations: await one(`WITH b AS (SELECT id, 'draftguru-person:' || player_url AS k FROM draft_persons WHERE is_matching_backlog),
        o AS (SELECT issue_key k, entity_id FROM data_issues WHERE issue_type='unlinked_player_with_games' AND resolved_at IS NULL)
        SELECT (SELECT count(*) FROM b WHERE NOT EXISTS (SELECT 1 FROM o WHERE o.k=b.k AND o.entity_id=b.id))::int AS unrecorded,
               (SELECT count(*) FROM o WHERE NOT EXISTS (SELECT 1 FROM b WHERE o.k=b.k AND o.entity_id=b.id))::int AS stray`),
    dob: await one(`SELECT count(*) FILTER (WHERE dob_disputed)::int AS disputed,
        (SELECT count(*)::int FROM data_issues WHERE issue_type='dob_conflict' AND resolved_at IS NULL) AS open_dob_conflict,
        (SELECT count(DISTINCT e.player_id)::int FROM player_birth_evidence e JOIN players p ON p.id=e.player_id
          WHERE p.dob IS NOT NULL AND e.dob <> p.dob) AS disagreeing FROM players`),
    dob_issues: await sql`SELECT d.entity_id::int AS player, p.dob::text AS dob, d.details, d.description
        FROM data_issues d JOIN players p ON p.id = d.entity_id
        WHERE d.issue_type = 'dob_conflict' AND d.resolved_at IS NULL ORDER BY 1`,
    spoons: await one(`SELECT count(*) FILTER (WHERE wooden_spoon)::int AS spoons,
        count(*) FILTER (WHERE wooden_spoon AND season = 2026)::int AS spoons_2026,
        count(DISTINCT season)::int AS seasons FROM club_seasons`),
    staging_team_seasons: await one('SELECT count(*)::int AS n FROM staging.team_seasons'),
  };
  console.log(JSON.stringify(out, null, 1));
} finally {
  await sql.end({ timeout: 5 });
}
