// Commits ONE named corruption to a disposable copy of the seeded base (never the base itself).
// usage (inside isolated-pg run <copy>): node corrupt.mjs <src> <scenario>
import { createRequire } from 'node:module';
import { join } from 'node:path';

const [src, scenario] = process.argv.slice(2);
const require = createRequire(join(src, 'package.json'));
const postgres = require('postgres');
const url = process.env.AFLDB_TEST_DATABASE_URL;
// Refuse anything but this workspace's negative-control copies (pathname is '/<db>').
if (!/^\/afldb_v2_c1222g_neg_[a-z0-9]+_test$/.test(new URL(url).pathname)) throw new Error('refused: not a negative-control copy');
const sql = postgres(url, { max: 1, onnotice: () => {} });
const bridged = `(SELECT player_url FROM draft_persons WHERE player_id IS NOT NULL AND coalesce(reported_games,0) > 0 ORDER BY player_url LIMIT 1)`;
const scenarios = {
  // #1 + #2: a reviewed (bridged) person loses his link
  unlink: `UPDATE draft_persons SET player_id = NULL, link_status = 'unmatched' WHERE player_url = ${bridged}`,
  // #2 + #3: the same person, correctly flagged as backlog, but no issue filed and the reviewed partition broken
  backlog: `WITH u AS (SELECT player_url FROM draft_persons WHERE player_id IS NOT NULL AND coalesce(reported_games,0) > 0 ORDER BY player_url LIMIT 1)
            UPDATE draft_persons SET player_id = NULL, link_status = 'unmatched', is_matching_backlog = true WHERE player_url IN (SELECT player_url FROM u)`,
  // #1: a link nobody reviewed
  extralink: `UPDATE draft_persons SET player_id = (SELECT id FROM players WHERE id NOT IN (SELECT player_id FROM draft_persons WHERE player_id IS NOT NULL) ORDER BY id LIMIT 1),
                     link_status = 'resolved'
               WHERE id = (SELECT id FROM draft_persons WHERE player_id IS NULL ORDER BY player_url LIMIT 1)`,
  // #4: the disagreeing club-list date replaced the existing date (Jack Hayes, players/J/Jack_Hayes1.html)
  dobreplace: `UPDATE players SET dob = DATE '1996-03-06' WHERE id = 6356 AND dob = DATE '1997-03-06'`,
  // #5 flag => issue
  dobflag: `UPDATE players SET dob_disputed = true WHERE id = 6356`,
  // #5 issue => flag (a correctly shaped v2 open issue, flag not set)
  dobissue: `INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
             VALUES ('player', 6356, 'dob_conflict', 'warning', 'negative control',
               '{"version":2,"resolution":"manual review required","disputed_by":{"club_list":[{"source":"afltables","club":"x","external_id":"players/J/Jack_Hayes1.html","asserted":"1996-03-06","existing_at_detection":"1997-03-06"}]}}'::jsonb)`,
  // #6: a stale as-at date on the latest complete season
  seasonthrough: `UPDATE seasons SET data_through_date = data_through_date - 7 WHERE year = 2026`,
  // #6: a completed season without its completion date
  seasoncompleted: `UPDATE seasons SET completed_at = NULL WHERE year = 2026`,
};
if (!scenarios[scenario]) throw new Error(`unknown scenario ${scenario}`);
try {
  const r = await sql.unsafe(scenarios[scenario]);
  console.log(JSON.stringify({ scenario, rows: r.count }));
  if (r.count !== 1) throw new Error(`expected exactly 1 row, got ${r.count}`);
} finally {
  await sql.end();
}
