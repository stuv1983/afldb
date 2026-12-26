// AFLDB-ISSUE-433 L-14: the real settle CLI, its exit codes and the database, on an isolated copy. Run from the checkout with
// tools/v2/isolated-pg.ts run <db> -- node <this file>. Snapshots are SYNTHETIC edits of the committed 2027 feed.
const { createHash } = require('node:crypto');
const { mkdirSync, readFileSync, writeFileSync, rmSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const { join } = require('node:path');
const { createRequire } = require('node:module');
const postgres = createRequire(join(process.cwd(), 'package.json'))('postgres');
if (process.env.AFLDB_V2_ISOLATED_PG !== '1') throw new Error('isolated launcher required');
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL, { max: 1, onnotice: () => {} });
const base = JSON.parse(readFileSync('tests/fixtures/afl_api/seasons/01-season-matches-2027.raw.json', 'utf8'));
const root = join('data', 'sources', 'afl_api', 'fixtures');
const labels = [];
let minute = 60;
function snapshot(label, edit) {
  const feed = JSON.parse(JSON.stringify(base)); edit(feed.matches);
  const bytes = JSON.stringify(feed); const dir = join(root, label); labels.push(dir);
  mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, '00-season-matches.json'), bytes);
  minute -= 5;
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ source_key: 'afl_api', acquisition_kind: 'afl_api_fixture_snapshot', season: 2027,
    acquired_at: new Date(Date.now() - minute * 60000).toISOString(), files: [{ file: '00-season-matches.json', sha256: createHash('sha256').update(bytes).digest('hex') }] }));
}
let bad = 0;
const check = (name, ok, detail = '') => { if (!ok) bad += 1; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` [${detail}]` : ''}`); };
function cli(want, label, ...flags) {
  const r = spawnSync(process.execPath, ['--import', 'tsx', 'tools/current-season/settle-afl-api-fixture-schedule.ts', '--label', label, ...flags], { encoding: 'utf8' });
  const text = r.stdout + r.stderr;
  check(`${label} ${flags.join(' ')}: exit ${want}`, r.status === want, `exit ${r.status}`);
  for (const l of text.split('\n')) if (/^(Outcome|Actions|REVIEW|NEEDS|--validate|Fixture settle refused|\s+(REFUSED|UNKNOWN VALUE|RESCHEDULED|POSTPONED))/.test(l)) console.log(`    ${l.slice(0, 330)}`);
  return text;
}
const fixtures = async () => sql`SELECT source_record_id AS id, round_code, match_date::text AS d, match_time, venue_raw, home_club_id, away_club_id, status, status_reason FROM fixtures WHERE season = 2027 ORDER BY 1`;
async function others() {
  const out = {};
  for (const { n } of await sql`SELECT c.relname AS n FROM pg_class c JOIN pg_namespace s ON s.oid = c.relnamespace WHERE s.nspname = 'public' AND c.relkind = 'r' AND c.relname NOT IN ('fixtures', 'import_batches') ORDER BY 1`) {
    out[n] = (await sql`SELECT count(*) || ':' || coalesce(sum(hashtextextended(t::text, 0)), 0) AS d FROM ${sql(n)} t`)[0].d;
  }
  return out;
}
(async () => {
  try {
    await sql`INSERT INTO site_settings (key, value) VALUES ('acquisition.afl_api_current_season_enabled', 'true'::jsonb) ON CONFLICT (key) DO UPDATE SET value = excluded.value`;
    const tables = await others();
    const id = (i) => base.matches[i].providerId;
    const unmapped = (m) => { m.venue.providerId = 'CD_V99999'; m.venue.name = 'New Park'; };
    const later = (m) => { m.utcStartTime = m.utcStartTime.replace(/T\d{2}/, 'T02'); };
    snapshot('l14-1-clean', () => {});
    snapshot('l14-2-mixed', (m) => { unmapped(m[0]); m[1].status = 'POSTPONED'; m[2].status = 'TIME_TBC'; later(m[3]); });
    snapshot('l14-3-club', (m) => { unmapped(m[0]); m[1].home.team.providerId = 'CD_T99999'; later(m[4]); });
    snapshot('l14-4-mass', (m) => { m.slice(0, 55).forEach(unmapped); later(m[100]); });
    snapshot('l14-5-recovered', (m) => { m[1].status = 'POSTPONED'; later(m[3]); });
    cli(0, 'l14-1-clean', '--validate-only');
    cli(0, 'l14-1-clean', '--apply');
    const first = await fixtures();
    check('218 fixtures stored', first.length === 218);
    cli(3, 'l14-2-mixed', '--validate-only');
    cli(3, 'l14-2-mixed', '--dry-run');
    check('the dry run wrote nothing', JSON.stringify(await fixtures()) === JSON.stringify(first));
    cli(3, 'l14-2-mixed', '--apply');
    const second = await fixtures();
    const changed = second.filter((r, i) => JSON.stringify(r) !== JSON.stringify(first[i])).map((r) => r.id);
    check('only the independent game changed', JSON.stringify(changed) === JSON.stringify([id(3)]), changed.join());
    const [b] = await sql`SELECT status::text, records_read::int AS read, records_updated::int AS updated, records_rejected::int AS rejected, validation_result->'fixtureReview'->'held' AS held FROM import_batches WHERE target_table = 'fixtures' ORDER BY id DESC LIMIT 1`;
    check('the batch records 218 read, 1 updated, 3 rejected and the three games', b.read === 218 && b.updated === 1 && b.rejected === 3 && b.held.length === 3, JSON.stringify({ ...b, held: b.held.map((h) => [h.providerId, h.reasons[0].code]) }));
    cli(3, 'l14-2-mixed', '--apply');
    check('a repeat changes nothing', JSON.stringify(await fixtures()) === JSON.stringify(second));
    for (const label of ['l14-3-club', 'l14-4-mass']) { cli(1, label, '--validate-only'); cli(1, label, '--apply'); }
    check('a refused season changes nothing', JSON.stringify(await fixtures()) === JSON.stringify(second));
    cli(3, 'l14-5-recovered', '--apply');
    cli(0, 'l14-5-recovered', '--apply', '--acknowledge-unobserved-status', 'POSTPONED');
    const last = await fixtures();
    check('the postponed game lost its date only now', last.find((r) => r.id === id(1)).d === null && second.find((r) => r.id === id(1)).d !== null);
    const now = await others();
    const moved = Object.keys(now).filter((n) => now[n] !== tables[n]);
    check(`no other public table changed (${Object.keys(now).length} compared, matches ${now.matches.split(':')[0]} rows, player_match_stats ${now.player_match_stats.split(':')[0]} rows)`, moved.length === 0, moved.join());
  } finally {
    for (const d of labels) rmSync(d, { recursive: true, force: true });
    await sql.end({ timeout: 5 });
  }
  console.log(bad === 0 ? 'CLI-E2E PASS' : `CLI-E2E FAIL ${bad}`);
  process.exitCode = bad === 0 ? 0 : 1;
})();
