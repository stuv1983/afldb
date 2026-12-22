// AFLDB-ISSUE-411 Stream D: SYNTHETIC 2027 fixture seed for screenshots, applied ONLY to a private isolated-pg copy.
// Every row is marked: source_record_id 'issue411-synthetic-*'. Run as: IR run <db> -- node seed.mjs
// Real clubs and venues are referenced (read); the fixtures themselves are synthetic test data, not a schedule.
import { createRequire } from 'node:module';

// Resolved from the checkout (run with cwd = the checkout), so this script can live outside it.
const postgres = createRequire(`${process.cwd()}/package.json`)('postgres');

const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL, { max: 1, onnotice: () => {} });
const SEASON = 2027;

const [{ db }] = await sql`SELECT current_database() AS db`;
if (!/^afldb_v2_d411\w*_test$/.test(db)) throw new Error(`refusing to seed ${db}`);

await sql.begin(async (tx) => {
  await tx`INSERT INTO seasons (year, league, status) VALUES (${SEASON}::smallint, 'AFL', 'in_progress'::season_status)
           ON CONFLICT (year) DO NOTHING`;
  const [{ id: sourceId }] = await tx`SELECT id::int AS id FROM sources WHERE key = 'manual_admin_edit'`;
  const clubs = await tx`
    SELECT c.id, c.slug, (
      SELECT m.venue_id FROM matches m WHERE m.home_club_id = c.id AND m.season = 2026 AND m.venue_id IS NOT NULL
       GROUP BY m.venue_id ORDER BY count(*) DESC, m.venue_id LIMIT 1) AS venue
      FROM clubs c WHERE c.is_current_afl_club ORDER BY c.name`;
  if (clubs.length !== 18) throw new Error(`expected 18 current clubs, got ${clubs.length}`);
  const venues = new Map((await tx`SELECT id, canonical_name AS name FROM venues`).map((v) => [v.id, v.name]));

  const rows = [];
  const add = (r) => rows.push({
    date: null, time: null, venue: null, raw: null, home: null, away: null, hl: null, al: null,
    status: 'scheduled', reason: null, confirmation: 'confirmed', number: null, type: 'home_and_away', ...r,
  });
  // Circle-method round robin over the 18 clubs, rounds 1-5.
  const ids = clubs.map((c) => c.id);
  const venueOf = new Map(clubs.map((c) => [c.id, c.venue]));
  const times = ['19:40', '19:50', '13:45', '16:35', '19:25', '15:20', '16:15', '19:35', '12:35'];
  const base = Date.UTC(2027, 2, 11); // Thu 11 Mar 2027
  for (let round = 1; round <= 5; round += 1) {
    const order = [ids[0], ...ids.slice(1).map((_, i, rest) => rest[(i + round - 1) % rest.length])];
    for (let g = 0; g < 9; g += 1) {
      const home = round % 2 ? order[g] : order[17 - g];
      const away = round % 2 ? order[17 - g] : order[g];
      const day = new Date(base + ((round - 1) * 7 + Math.min(g, 4) - (g === 0 ? 0 : 0)) * 86400000);
      const date = day.toISOString().slice(0, 10);
      const v = venueOf.get(home);
      const r = { code: String(round), number: round, date, time: times[g], venue: v, raw: v ? venues.get(v) : null, home, away };
      if (round === 4 && g === 1) Object.assign(r, { time: null });
      if (round === 4 && g === 2) Object.assign(r, { venue: null, raw: null });
      if (round === 4 && g === 3) Object.assign(r, { status: 'cancelled', reason: 'Venue unavailable (synthetic test row)' });
      if (round === 4 && g === 4) Object.assign(r, { confirmation: 'unconfirmed', date: null, time: null });
      if (round === 4 && g === 5) Object.assign(r, { venue: null, raw: 'Unmapped Oval (synthetic)' });
      if (round === 5) Object.assign(r, { date: null, time: null, confirmation: g < 3 ? 'confirmed' : 'unconfirmed' });
      add(r);
    }
  }
  // A void row (must never render), in round 2.
  add({ code: '2', number: 2, date: '2027-03-20', time: '13:10', home: ids[0], away: ids[1], status: 'void',
    reason: 'Entered in error (synthetic test row)', venue: venueOf.get(ids[0]), raw: venues.get(venueOf.get(ids[0])) });
  // Finals: labels only, unconfirmed.
  const finals = [
    ['QF', 'qualifying_final', '1st', '4th', '2027-09-02'], ['QF', 'qualifying_final', '2nd', '3rd', '2027-09-04'],
    ['EF', 'elimination_final', '5th', '8th', '2027-09-03'], ['EF', 'elimination_final', '6th', '7th', '2027-09-05'],
    ['SF', 'semi_final', 'Loser of QF1', 'Winner of EF1', null], ['SF', 'semi_final', 'Loser of QF2', 'Winner of EF2', null],
    ['PF', 'preliminary_final', 'Winner of QF1', 'Winner of SF2', null], ['PF', 'preliminary_final', 'Winner of QF2', 'Winner of SF1', null],
    ['GF', 'grand_final', 'Winner of PF1', 'Winner of PF2', '2027-09-25'],
  ];
  for (const [code, type, hl, al, date] of finals) add({ code, type, hl, al, date, confirmation: 'unconfirmed' });

  let n = 0;
  for (const r of rows) {
    n += 1;
    await tx`
      INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, match_time, venue_id,
                            venue_raw, home_club_id, away_club_id, home_placeholder, away_placeholder, status,
                            status_reason, confirmation, source_id, source_record_id, updated_at)
      VALUES (gen_random_uuid()::text, ${SEASON}::smallint, ${r.code}, ${r.number}::smallint, ${r.type}::round_type,
              ${r.date}::date, ${r.time}, ${r.venue}, ${r.raw}, ${r.home}, ${r.away}, ${r.hl}, ${r.al}, ${r.status},
              ${r.reason}, ${r.confirmation}, ${sourceId}, ${`issue411-synthetic-${n}`}, '2026-12-01 02:00:00+00')`;
  }
  // One played result for the first round-1 fixture (so "Played: Match result" links a real /matches/[id]).
  const [first] = await tx`SELECT home_club_id AS h, away_club_id AS a, match_date::text AS d FROM fixtures
                            WHERE season = ${SEASON} AND round_code = '1' ORDER BY match_date, match_time, id LIMIT 1`;
  await tx`
    INSERT INTO matches (match_key, season, round_code, round_number, round_type, is_final, match_date, venue_raw,
                         home_club_id, away_club_id, home_score, away_score, result, winner_club_id, margin,
                         attendance, attendance_status)
    VALUES ('issue411-synthetic-played', ${SEASON}::smallint, '1', 1, 'home_and_away'::round_type, false, ${first.d}::date,
            'Synthetic', ${first.h}, ${first.a}, 92, 71, 'home_win'::match_result, ${first.h}, 21, NULL,
            'not_collected'::coverage_status)`;
  console.log(`seeded ${rows.length} fixtures (1 void) and 1 played match into ${db}`);
});
await sql.end();
