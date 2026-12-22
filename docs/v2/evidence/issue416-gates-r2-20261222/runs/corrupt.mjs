// ISSUE-416 r2: commits ONE named corruption to a disposable copy of the bridged base (never the base itself).
// usage (inside isolated-pg run <copy>): node corrupt.mjs <src> <scenario>
import { createRequire } from 'node:module';
import { join } from 'node:path';

const [src, scenario] = process.argv.slice(2);
const require = createRequire(join(src, 'package.json'));
const postgres = require('postgres');
const url = process.env.AFLDB_TEST_DATABASE_URL;
// Refuse anything but this workspace's negative-control copies (pathname is '/<db>').
if (!/^\/afldb_v2_i416neg_[a-z0-9]+_test$/.test(new URL(url).pathname)) throw new Error('refused: not a negative-control copy');
const sql = postgres(url, { max: 1, onnotice: () => {} });
const bridged = `(SELECT player_url FROM draft_persons WHERE player_id IS NOT NULL AND coalesce(reported_games,0) > 0 ORDER BY player_url LIMIT 1)`;
const hayes = `(SELECT player_id FROM external_identities WHERE external_id = 'players/J/Jack_Hayes1.html' AND match_method = 'afltables_profile_url')`;
const scenarios = {
  // draft identity: a reviewed (bridged) person loses his link
  unlink: [1, `UPDATE draft_persons SET player_id = NULL, link_status = 'unmatched' WHERE player_url = ${bridged}`],
  // OD-G1: the same person, correctly flagged as backlog, but no issue recorded for him
  backlog: [1, `UPDATE draft_persons SET player_id = NULL, link_status = 'unmatched', is_matching_backlog = true WHERE player_url = ${bridged}`],
  // OD-G1: an open keyed issue for a person who is not in the backlog
  backlogstray: [1, `INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, issue_key)
      SELECT 'draft_person', id, 'unlinked_player_with_games', 'warning', 'negative control', 'draftguru-person:' || player_url
        FROM draft_persons WHERE player_id IS NULL AND NOT is_matching_backlog ORDER BY player_url LIMIT 1`],
  // draft identity: a link nobody reviewed
  extralink: [1, `UPDATE draft_persons SET player_id = (SELECT id FROM players WHERE id NOT IN (SELECT player_id FROM draft_persons WHERE player_id IS NOT NULL) ORDER BY id LIMIT 1),
                     link_status = 'resolved'
               WHERE id = (SELECT id FROM draft_persons WHERE player_id IS NULL ORDER BY player_url LIMIT 1)`],
  // OD-G2 retention: the disagreeing club-list date replaced the existing date (Jack Hayes)
  dobreplace: [1, `UPDATE players SET dob = DATE '1996-03-06' WHERE id = ${hayes} AND dob = DATE '1997-03-06'`],
  // flag => issue: a player flagged with no open birth-date issue
  dobflag: [1, `UPDATE players SET dob_disputed = true WHERE id = (SELECT id FROM players WHERE dob IS NOT NULL AND NOT dob_disputed ORDER BY id LIMIT 1)`],
  // issue => flag: Jack Hayes' recorded dispute loses its flag
  dobunflag: [1, `UPDATE players SET dob_disputed = false WHERE id = ${hayes} AND dob_disputed`],
  // OD-G2: Jack Hayes' recorded dispute is deleted (the disagreement becomes unrecorded; the flag is left)
  dobissuedelete: [1, `DELETE FROM data_issues WHERE entity_type = 'player' AND entity_id = ${hayes} AND issue_type = 'dob_conflict' AND resolved_at IS NULL`],
  // OD-G3: a stale as-at date on the latest complete season / a completed season without its completion date
  seasonthrough: [1, `UPDATE seasons SET data_through_date = data_through_date - 7 WHERE year = 2026`],
  seasoncompleted: [1, `UPDATE seasons SET completed_at = NULL WHERE year = 2026`],
  // OD-G4: the 2026 wooden spoon moved to the top of the ladder (one row loses it, one gains it)
  spoonmove: [2, `UPDATE club_seasons SET wooden_spoon = NOT wooden_spoon
      WHERE season = 2026 AND (wooden_spoon OR ladder_rank = 1)`],
};
if (!scenarios[scenario]) throw new Error(`unknown scenario ${scenario}`);
const [expected, text] = scenarios[scenario];
try {
  const r = await sql.unsafe(text);
  console.log(JSON.stringify({ scenario, rows: r.count }));
  if (r.count !== expected) throw new Error(`expected exactly ${expected} row(s), got ${r.count}`);
} finally {
  await sql.end();
}
