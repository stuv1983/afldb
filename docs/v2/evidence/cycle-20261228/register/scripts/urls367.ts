/** The public URLs of the ISSUE-367 look, made from the BASELINE database so every state is asked the same questions. argv[2]: output file. */
import { writeFileSync } from 'node:fs';
import postgres from 'postgres';
import { serializeBoardState } from '../src/search/grid-solver-spec';
import { matchPath, playerPath } from '../src/lib/format';
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL as string, { max: 2 });
const S = 2026;
const U = new Set<string>(); const add = (...u: string[]) => u.forEach((x) => U.add(x));
const q = (p: string, o: Record<string, string>) => `${p}?${new URLSearchParams(o)}`;
async function main() {
  add('/', '/about', '/privacy', '/players', '/clubs', '/coaches', '/venues', '/seasons', '/awards', '/brownlow', `/brownlow/${S}`, '/brownlow/2025', '/brownlow/1990',
    '/records', '/hall-of-fame', '/draft', `/draft/${S}`, '/grid-solver', '/search', '/match-search', q('/match-search', { season_min: String(S), season_max: String(S) }), '/advanced-search', '/coaches/compare',
    '/players/compare', '/clubs/compare', '/search/qualifying-matches', '/robots.txt', '/sitemap-index.xml', '/opengraph-image',
    '/awards/brownlow-medal', `/awards/brownlow-medal/${S}`, `/seasons/${S}/fixtures`, `/seasons/${S}/fixtures/by-club`,
    '/records/after-the-siren', '/records/coaches', '/records/family', '/records/father-son', '/records/first-kick-goal',
    '/aflw', '/aflw/clubs', '/aflw/players', '/aflw/seasons', '/aflw/venues', '/aflw/match-search');
  for (let i = 0; i < 12; i++) add(`/sitemap/${i}.xml`);
  add('/sitemap.xml');
  for (let y = S - 6; y <= S; y++) add(`/seasons/${y}`);
  for (const c of ['most-games', 'most-goals', 'most-finals', 'most-premierships', 'most-brownlow-votes']) add(`/records/${c}`, `/records/${c}?page=2`);
  const awards = await sql`SELECT a.slug FROM awards a ORDER BY 1`; for (const a of awards) add(`/awards/${a.slug}`, `/awards/${a.slug}/${S}`);
  for (const h of await sql`SELECT slug FROM honour_teams`.catch(() => [])) add(`/honour-teams/${h.slug}`);
  const clubs = await sql`SELECT DISTINCT c.slug, c.id::int AS id FROM clubs c JOIN matches m ON c.id IN (m.home_club_id, m.away_club_id) WHERE m.season = ${S} ORDER BY 1`;
  for (const c of clubs) add(`/clubs/${c.slug}`, q('/brownlow', { club: c.slug }), q('/players', { club: c.slug, season: String(S), sort: 'brownlow_votes' }));
  clubs.forEach((c, i) => clubs.slice(i + 1).forEach((d, j) => {
    if (j % 4 === 0 || i === 0) add(q('/clubs/compare', { club1: c.slug, club2: d.slug }));
    if (j === 0) add(q('/clubs/compare', { club1: d.slug, club2: c.slug, era: '2020' }), q('/clubs/compare', { club1: c.slug, club2: d.slug, matchType: 'finals' }), q('/clubs/compare', { club1: c.slug, club2: d.slug, matchType: 'home-and-away' }), q('/clubs/compare', { club1: c.slug, club2: d.slug, page: '2' }));
  }));
  // Every 2026 match; players: the most-used 2026 players plus every 9th one.
  for (const m of await sql`SELECT id FROM matches WHERE season = ${S} ORDER BY id`) add(matchPath(Number(m.id)));
  const ps = await sql`SELECT p.id::int AS id, p.slug, p.display_name AS name FROM players p JOIN player_season_stats s ON s.player_id = p.id AND s.season = ${S} ORDER BY s.games DESC, p.id`;
  const some = ps.filter((_, i) => i < 40 || i % 9 === 0);
  for (const p of some) {
    const path = playerPath(p.slug, p.id);
    add(path, `${path}/matches`, q(`${path}/matches`, { sort: 'bv', dir: 'desc' }), q(`${path}/matches`, { sort: 'bv', dir: 'asc' }), q(`${path}/matches`, { season: String(S) }));
  }
  some.slice(0, 24).forEach((p, i, a) => { const o = a[(i + 1) % a.length]; add(q('/players/compare', { a: String(p.id), b: String(o.id) }), q('/players/compare', { a: String(p.id), b: String(o.id), basis: 'per_game' })); });
  const v = await sql`SELECT DISTINCT v.slug FROM venues v JOIN matches m ON m.venue_id = v.id WHERE m.season = ${S}`; for (const x of v) add(`/venues/${x.slug}`, `/venues/${x.slug}/matches`);
  for (const n of [1, 5, 10, 20, 50, 100]) add(q('/players', { brownlow_votes_min: String(n), season: String(S) }), q('/players', { brownlow_votes_max: String(n), season: String(S), sort: 'brownlow_votes' }));
  add(q('/players', { sort: 'brownlow_votes' }), q('/players', { brownlow_medals_min: '1', season: String(S) }), q('/players', { brownlow_medals_min: '1' }));
  add(q('/brownlow', { season_min: String(S), season_max: String(S) }), q('/brownlow', { season_min: '2020' }), q('/brownlow', { page: '2' }), q('/brownlow', { lvotes_min: '1', lgames_max: '40' }), q('/brownlow', { lvotes_min: '1', lgames_max: '40', page: '2' }), q('/brownlow', { votes_min: '1', season_min: String(S) }));
  // Grid solver: each vote criterion against 2026-heavy columns
  const def = { builder: 'career_games_min', params: { games: '1' } };
  const B: [string, Record<string, string>][] = [['club_season_brownlow_leader', {}], ['brownlow_medallist', {}], ['brownlow_votes_career_min', { votes: '1' }], ['brownlow_votes_career_min', { votes: '5' }], ['brownlow_votes_career_min', { votes: '30' }], ['brownlow_finish_exact', { place: '1' }], ['brownlow_top_finish', { place: '3' }], ['brownlow_top_finish', { place: '10' }], ['brownlow_top_finish_min_times', { place: '10', times: '1' }], ['brownlow_winner_votes_min', { votes: '1' }], ['brownlow_season_votes_min', { votes: '1' }], ['brownlow_season_votes_min', { votes: '10' }]];
  const { GRID_BUILDERS } = await import('../src/search/grid-solver-spec');
  const keys = Object.keys(GRID_BUILDERS); console.log('grid builders', keys.length, keys.filter((k) => /debut|games.*min|award/.test(k)).slice(0, 30).join(' '));
  const debut = keys.find((k) => /debut.*(min|after|from|range|between)/.test(k));
  const gm = keys.find((k) => k === 'career_games_min') ?? keys.find((k) => /games/.test(k) && GRID_BUILDERS[k as never].params.length === 1)!;
  const ax = (k: string, val: Record<string, string>) => ({ builder: k, params: val });
  const g1 = (n: string) => ax(gm, { [(GRID_BUILDERS as never as Record<string, { params: { key: string }[] }>)[gm].params[0].key]: n }); void def; console.log('grid axis', gm, debut);
  for (let i = 0; i < B.length; i += 3) { const r = [0, 1, 2].map((k) => ax(...B[(i + k) % B.length])); for (const order of ['games_asc', 'debut_desc'] as const) add(q('/grid-solver', { g: serializeBoardState({ rows: r, cols: [g1('1'), g1('20'), g1('50')], order } as never) })); }
  // Natural language and quick search: votes by game, round, season, career, club, ranking, position in time
  const [p0, p1] = some; const c0 = clubs[0].slug.replace(/-/g, ' ');
  const Q = ['brownlow', 'brownlow 2026', 'brownlow winner 2026', 'who won the brownlow in 2026', `brownlow winner ${c0}`, 'most brownlow votes in 2026', 'most brownlow votes in a season', 'most brownlow votes in a season since 2020', 'most brownlow votes in a game in 2026', 'players with 3 brownlow votes in a game in 2026',
    'most brownlow votes since 2024', 'most brownlow votes in 2026 for collingwood', `most brownlow votes for ${c0} in 2026`, 'most career brownlow votes', 'most career brownlow votes active players', 'players with 10+ brownlow votes in 2026', 'players with 3 brownlow votes and 30 disposals in a game in 2026', 'most games with 3 brownlow votes since 2025', 'most games with 3 brownlow votes in 2026',
    `${p0.name} brownlow votes`, `${p0.name} brownlow votes 2026`, `how many brownlow votes did ${p0.name} get in 2026`, `how many brownlow votes does ${p0.name} have`, `${p1.name} vs ${p0.name} brownlow votes`, `${p1.name} brownlow votes in round 5 2026`, 'brownlow votes round 1 2026', 'most brownlow votes at the mcg in 2026', 'most brownlow votes against carlton in 2026', 'most disposals in a game without a brownlow vote in 2026', 'fewest brownlow votes in 2026', 'average brownlow votes per game 2026', 'most brownlow votes by a rookie 2026', 'most brownlow medals', 'coleman medal 2026', 'most goals in 2026', 'best on ground 2026'];
  for (const s of Q) add(q('/search', { q: s }), q('/search/qualifying-matches', { q: s }));
  for (const s of ['brownlow', 'brownlow 2026', p0.name, p1.name, 'medal', '2026']) add(q('/api/search/autocomplete', { q: s }));
  add('/api/health');
  // Second run: pages that read the career and season tables. Every 2026 player's profile; lists, records, advanced search and questions on totals.
  if (process.argv[3] === 'derived') {
    for (const p of ps) add(playerPath(p.slug, p.id));
    const f: Record<string, string>[] = [{ brownlow_votes_min: '1' }, { brownlow_votes_min: '10' }, { brownlow_votes_min: '100' }, { brownlow_votes_max: '5' }, { brownlow_votes_min: '1', debut_min: '2020' }, { brownlow_votes_min: '1', debut_min: String(S) }, { brownlow_medals_min: '1', final_min: String(S) },
      { sort: 'brownlow_votes', debut_min: '2015' }, { sort: 'brownlow_votes', final_min: String(S) }, { sort: 'brownlow_votes', final_min: String(S), page: '2' }, { sort: 'brownlow_votes', final_min: String(S), page: '5' }, { sort: 'brownlow_votes', page: '2' }];
    for (const x of f) add(q('/players', x), q('/advanced-search', x));
    for (const c of clubs) add(q('/players', { club: c.slug, sort: 'brownlow_votes', final_min: String(S) }));
    for (let n = 3; n <= 8; n++) add(`/records/most-brownlow-votes?page=${n}`);
    for (const x of ['most brownlow votes in a career', 'fewest brownlow votes in a career', 'least brownlow votes in a career', 'most brownlow votes without winning a brownlow', 'top 10 players by brownlow votes with no medal', 'players who won 1 brownlow medal', 'players who won 2 brownlow medals', 'most brownlow votes after 2025', 'most brownlow votes after 2010',
      'players with over 50 brownlow votes', 'players with 100+ brownlow votes', 'players with 5+ brownlow votes in 2026', 'players with 20+ brownlow votes in a season since 2025', 'top 10 brownlow votes in 2026', 'top 20 players by brownlow votes in 2026', 'most brownlow votes and most goals in 2026', `most career brownlow votes for ${c0}`, ...ps.slice(0, 20).map((p) => `${p.name} career brownlow votes`), ...ps.slice(20, 40).map((p) => `${p.name} brownlow votes in 2026`)]) add(q('/search', { q: x }));
    for (const p of ps.slice(0, 30)) add(q('/api/search/autocomplete', { q: p.name }));
    for (const c of await sql`SELECT id FROM coaches ORDER BY id DESC LIMIT 5`) add(`/api/coaches/${c.id}/opponent-record`);
  }
  writeFileSync(process.argv[2], JSON.stringify([...U])); console.log('urls', U.size, 'players 2026', ps.length, 'taken', some.length, 'clubs', clubs.length);
  await sql.end();
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
