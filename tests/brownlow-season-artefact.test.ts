/**
 * The tracked season-grain Brownlow artefact (AFLDB-ISSUE-113 §8.6 / §8.12).
 *
 * DB-free. Proves, from the tracked bytes alone, the facts the loader relies on:
 * the artefact, its manifest and the identity adjudication file agree; no row has
 * an empty profile path; every adjudicated bootstrap id carries exactly its
 * adjudicated path (Peter Brown 1978 → Peter_Brown3.html, the operator decision of
 * 2026-09-04); the five explicit recovery-path overrides of §8.14.5 are applied to
 * exactly the named legacy players and nowhere else; NULL is preserved as empty,
 * never coerced to 0; and the measured contract (16,120 / 79,113 / 112 / 98) plus the
 * career witnesses reproduce from the artefact itself. The loader's own validator is
 * exercised through its CLI, exactly as the rebuild preflight runs it, and the
 * builder's override rule is exercised through its CLI on a synthetic export so
 * that an unadjudicated mismatched recovery path is proven to pass through
 * unchanged and be rejected by the resolver.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';
import { resolveTestPython } from './python-interpreter';
import { acceptedBrownlowRowsSql, brownlowAcceptedSql, brownlowStatusSql } from '@/db/queries/brownlow-readiness';

const root = process.cwd();
const loader = resolve(root, 'tools/migration/import_brownlow_season.py');
const builder = resolve(root, 'tools/migration/build_brownlow_season_artefact.py');
const artefactCsv = resolve(root, 'data/brownlow/season-votes.csv');
const manifestJson = resolve(root, 'data/brownlow/season-votes.manifest.json');
const identityCsv = resolve(root, 'data/brownlow/player-identity.csv');
const python = resolveTestPython(root); // ISSUE-363 TST-6: AFLDB_PYTHON, then PYTHON, .venv, system

// AFLDB-ISSUE-412: name the prerequisite once, so a missing psycopg reads as environment and not as a regression
// (the tests below then fail with the child's traceback).
it('AFLDB-ISSUE-412: the resolved Python imports psycopg (absence fails, never skips)', () => {
  const probe = spawnSync(python, ['-c', 'import psycopg'], { encoding: 'utf8' });
  expect(probe.status, `${python} cannot import psycopg; see docs/testing.md section 2. ${probe.stderr ?? probe.error ?? ''}`).toBe(0);
});

describe('Brownlow readiness is an explicit decision, independent of football completion', () => {
  const cases = [
    { name: 'completed, pending, absent votes', football: 'complete', coverage: 'pending', votes: false, published: false, status: 'pending', rows: 0 },
    { name: 'completed, pending, unapproved winner/rank rows', football: 'complete', coverage: 'pending', votes: true, published: false, status: 'pending', rows: 0 },
    { name: 'in progress, pending, source rows', football: 'in_progress', coverage: 'pending', votes: true, published: false, status: 'pending', rows: 0 },
    { name: 'explicit complete source acceptance (historical/2025)', football: 'complete', coverage: 'complete', votes: true, published: false, status: 'complete', rows: 1 },
    { name: 'explicit admin publication', football: 'complete', coverage: 'pending', votes: true, published: true, status: 'complete', rows: 1 },
    { name: 'explicit not applicable', football: 'complete', coverage: 'not_applicable', votes: false, published: false, status: 'not_applicable', rows: 0 },
    { name: 'not applicable cannot expose stray winner rows', football: 'complete', coverage: 'not_applicable', votes: true, published: false, status: 'not_applicable', rows: 0 },
    { name: 'missing decision is pending', football: 'complete', coverage: null, votes: true, published: false, status: 'pending', rows: 0 },
  ];
  it.each(cases)('$name', (fixture) => {
    const script = `
import json,sqlite3,sys
sys.path.insert(0,'tools/migration')
from brownlow_readiness import accepted_sql,status_sql
v=json.load(sys.stdin)
db=sqlite3.connect(':memory:')
db.executescript('CREATE TABLE seasons(year int,status text); CREATE TABLE stat_availability(stat_key text,season int,coverage text); CREATE TABLE brownlow_season_authority(season int,published_revision int); CREATE TABLE brownlow_season_votes(season int,votes int,is_winner int,eligible_rank int);')
db.execute('INSERT INTO seasons VALUES(2090,?)',(v['football'],))
if v['coverage'] is not None: db.execute("INSERT INTO stat_availability VALUES('brownlow_season_total',2090,?)",(v['coverage'],))
if v['published']: db.execute('INSERT INTO brownlow_season_authority VALUES(2090,1)')
if v['votes']: db.execute('INSERT INTO brownlow_season_votes VALUES(2090,30,1,1)')
ts=db.execute('SELECT '+v['statusSql']+' FROM seasons s').fetchone()[0]
py=db.execute('SELECT '+status_sql('s.year')+' FROM seasons s').fetchone()[0]
assert ts==py==v['status'],(ts,py,v['status'])
assert db.execute('SELECT '+v['acceptedSql']+' FROM seasons s').fetchone()==db.execute('SELECT '+accepted_sql('s.year')+' FROM seasons s').fetchone()
rows=db.execute('SELECT votes,is_winner,eligible_rank FROM '+v['rowsSql']+' b').fetchall()
assert len(rows)==v['rows'],rows
assert db.execute('SELECT count(*) FROM brownlow_season_votes').fetchone()[0]==int(v['votes'])
print(json.dumps(dict(status=ts,authoritativeRows=len(rows),rawPreserved=True)))
`;
    const run = spawnSync(python, ['-I', '-B', '-c', script], {
      cwd: root, encoding: 'utf8', input: JSON.stringify({ ...fixture,
        statusSql: brownlowStatusSql('s.year'), acceptedSql: brownlowAcceptedSql('s.year'), rowsSql: acceptedBrownlowRowsSql() }),
    });
    expect(run.status, run.stderr || run.stdout).toBe(0);
    expect(JSON.parse(run.stdout)).toEqual({ status: fixture.status, authoritativeRows: fixture.rows, rawPreserved: true });
  });

  it('pending source match votes cannot become canonical round votes in the importer', () => {
    const run = spawnSync(python, ['-I', '-B', '-c',
      "import sys; sys.path.insert(0,'tools/migration'); import import_fitzroy_core as f; s=f.load_round_vote_seasons(); assert 2025 in s and 2026 not in s; m=f.load_vote_seasons('brownlow_match_votes'); r={'Brownlow.Votes':'3'}; assert f.canonical_stat_value(r,'Brownlow.Votes',2026,m) is None; assert f.canonical_stat_value(r,'Brownlow.Votes',2025,m)==3; assert r['Brownlow.Votes']=='3'"],
    { cwd: root, encoding: 'utf8' });
    expect(run.status, run.stderr).toBe(0);
  });
});

type Row = Record<string, string>;

/** Minimal RFC-4180 reader: the artefact quotes only names carrying a comma or quote. */
function parseCsv(text: string): Row[] {
  const lines = text.split('\n').filter((line) => line.length > 0);
  const split = (line: string): string[] => {
    const cells: string[] = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') { cell += '"'; i += 1; }
        else if (ch === '"') quoted = false;
        else cell += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') { cells.push(cell); cell = ''; }
      else cell += ch;
    }
    cells.push(cell);
    return cells;
  };
  const header = split(lines[0]);
  return lines.slice(1).map((line) => {
    const cells = split(line);
    expect(cells).toHaveLength(header.length);
    return Object.fromEntries(header.map((key, i) => [key, cells[i]]));
  });
}

const artefactText = readFileSync(artefactCsv, 'utf8');
const rows = parseCsv(artefactText);
const identities = parseCsv(readFileSync(identityCsv, 'utf8'));
const manifest = JSON.parse(readFileSync(manifestJson, 'utf8')) as {
  provenance_source_key: string;
  source: { database: string; read_only: boolean; dump_sha256: string };
  export_sql: string;
  artefact: Record<string, unknown> & { null_counts: Record<string, number> };
  export: { rows_without_profile_path: number; rows_with_overridden_profile_path: number };
  identity: {
    players: number; rows: number;
    gap_players: number; gap_rows: number; override_players: number; override_rows: number;
    overrides: Array<{
      bootstrap_player_id: number; display_name: string; recovery_profile_url: string;
      afltables_profile_url: string; evidence: string; rows: number; seasons: number[];
      votes: number;
    }>;
  };
};

/**
 * The five §8.14.5 adjudications, exactly as the operator stated them on 2026-09-04:
 * legacy player → the recovery-bridge path AFL Tables does not use → the canonical
 * profile path → the canonical player it resolves to (from the prod bridge witness).
 */
type Override = {
  id: string; name: string; from: string; to: string; canonical: number;
  seasons: readonly string[]; votes: number;
};
const OVERRIDES: readonly Override[] = [
  { id: '3597', name: 'Archie Roberts', from: 'players/A/Archie_Roberts0.html',
    to: 'players/A/Archie_Roberts.html', canonical: 733, seasons: ['1934'], votes: 2 },
  { id: '2425', name: 'Glen Scanlon', from: 'players/G/Glenn_Scanlon.html',
    to: 'players/G/Glen_Scanlon.html', canonical: 5164, seasons: ['1977'], votes: 1 },
  { id: '2060', name: 'Jack Patterson', from: 'players/J/Jack_Patterson.html',
    to: 'players/J/Jack_Paterson.html', canonical: 6489,
    seasons: ['1931', '1932', '1935'], votes: 12 },
  { id: '2459', name: 'Lyall Anderson', from: 'players/L/Lyle_Anderson.html',
    to: 'players/L/Lyall_Anderson.html', canonical: 8970, seasons: ['1958'], votes: 2 },
  { id: '1830', name: 'Stephen Icke', from: 'players/S/Steven_Icke.html',
    to: 'players/S/Stephen_Icke.html', canonical: 12010,
    seasons: ['1976', '1977', '1979', '1980', '1981', '1982', '1983', '1984'], votes: 60 },
];

const votesByPath = new Map<string, number>();
for (const row of rows) {
  votesByPath.set(row.afltables_profile_url,
                  (votesByPath.get(row.afltables_profile_url) ?? 0) + Number(row.votes));
}

describe('brownlow season artefact: bytes and shape', () => {
  it('is LF-terminated with the §8.6 header', () => {
    expect(artefactText.includes('\r')).toBe(false);
    expect(artefactText.split('\n')[0]).toBe(
      'season,afltables_profile_url,votes,vote_rank,eligible_rank,is_ineligible,is_winner,'
      + 'games,three_vote_games,two_vote_games,one_vote_games,polling_games,'
      + 'link_status_value,bootstrap_player_id,display_name,legacy_source_record_id');
  });

  it('reproduces the measured recovery-source contract', () => {
    expect(rows).toHaveLength(16_120);
    expect(rows.reduce((sum, r) => sum + Number(r.votes), 0)).toBe(79_113);
    expect(rows.filter((r) => r.is_winner === 't')).toHaveLength(112);
    const seasons = [...new Set(rows.map((r) => Number(r.season)))].sort((a, b) => a - b);
    expect(seasons).toHaveLength(98);
    expect(seasons[0]).toBe(1924);
    expect(seasons[seasons.length - 1]).toBe(2025);
    // 1942-1945 were not decided; 2026 is pending and must never carry a row.
    for (const war of [1942, 1943, 1944, 1945]) expect(seasons).not.toContain(war);
    expect(seasons).not.toContain(2026);
    expect(new Set(rows.map((r) => r.afltables_profile_url)).size).toBe(4_275);
  });

  it('has no empty profile path and no target player id', () => {
    expect(rows.filter((r) => r.afltables_profile_url === '')).toHaveLength(0);
    expect(rows.every((r) => /^players\/[A-Z]\/[^/]+\.html$/.test(r.afltables_profile_url)))
      .toBe(true);
    expect(Object.keys(rows[0])).not.toContain('player_id');
  });

  it('preserves NULL as empty, never as zero', () => {
    // The 3 NULL eligible_rank rows are exactly the 3 ineligible rows (§8.11).
    const nullEligible = rows.filter((r) => r.eligible_rank === '');
    expect(nullEligible).toHaveLength(3);
    expect(nullEligible.every((r) => r.is_ineligible === 't')).toBe(true);
    expect(rows.filter((r) => r.polling_games === '')).toHaveLength(4_928);
    expect(manifest.artefact.null_counts).toEqual({
      vote_rank: 0, eligible_rank: 3, games: 0,
      three_vote_games: 10_589, two_vote_games: 10_568, one_vote_games: 9_003,
      polling_games: 4_928,
    });
  });

  it('is unique and deterministically ordered on (season, profile path)', () => {
    let previous = '';
    for (const row of rows) {
      const key = `${row.season.padStart(4, '0')} ${row.afltables_profile_url}`;
      expect(key > previous, `${key} after ${previous}`).toBe(true);
      previous = key;
    }
  });

  it('carries every season with at least one winner', () => {
    const winners = new Set(rows.filter((r) => r.is_winner === 't').map((r) => r.season));
    expect(winners.size).toBe(98);
  });
});

describe('brownlow season artefact: identity adjudication (§8.12)', () => {
  it('adjudicates the 174 path-less legacy players plus the 5 explicit overrides, by evidence', () => {
    expect(identities).toHaveLength(179);
    expect(identities.filter((i) => i.recovery_profile_url === '')).toHaveLength(174);
    expect(identities.filter((i) => i.recovery_profile_url !== '')).toHaveLength(5);
    expect(manifest.identity.players).toBe(179);
    expect(manifest.identity.rows).toBe(539);
    expect(manifest.identity.gap_players).toBe(174);
    expect(manifest.identity.gap_rows).toBe(525);
    expect(manifest.identity.override_players).toBe(5);
    expect(manifest.identity.override_rows).toBe(14);
    expect(manifest.export.rows_without_profile_path).toBe(525);
    expect(manifest.export.rows_with_overridden_profile_path).toBe(14);
    const evidence = new Map<string, number>();
    for (const i of identities) evidence.set(i.evidence, (evidence.get(i.evidence) ?? 0) + 1);
    expect(Object.fromEntries(evidence)).toEqual({
      round_vote_witness: 20, unique_name_span: 153, operator: 6,
    });
  });

  it('maps Peter Brown 1978 to Peter_Brown3.html by operator decision', () => {
    const brown = identities.find((i) => i.bootstrap_player_id === '10924');
    expect(brown).toEqual({
      bootstrap_player_id: '10924', display_name: 'Peter Brown',
      afltables_profile_url: 'players/P/Peter_Brown3.html', evidence: 'operator',
      recovery_profile_url: '',
    });
    const row = rows.find((r) => r.bootstrap_player_id === '10924');
    expect(row?.season).toBe('1978');
    expect(row?.afltables_profile_url).toBe('players/P/Peter_Brown3.html');
  });

  it('settles Michael Kennedy 1989 by the round-vote witness, not by name', () => {
    expect(identities.find((i) => i.bootstrap_player_id === '1367')).toEqual({
      bootstrap_player_id: '1367', display_name: 'Michael Kennedy',
      afltables_profile_url: 'players/M/Michael_Kennedy0.html',
      evidence: 'round_vote_witness', recovery_profile_url: '',
    });
  });

  it('writes exactly the adjudicated path into every adjudicated row', () => {
    const byId = new Map(identities.map((i) => [i.bootstrap_player_id, i.afltables_profile_url]));
    let adjudicatedRows = 0;
    for (const row of rows) {
      const expected = byId.get(row.bootstrap_player_id);
      if (expected === undefined) continue;
      adjudicatedRows += 1;
      expect(row.afltables_profile_url).toBe(expected);
    }
    expect(adjudicatedRows).toBe(539);
    // No adjudicated path collides with a bridged one.
    const bridged = new Set(rows
      .filter((r) => !byId.has(r.bootstrap_player_id))
      .map((r) => r.afltables_profile_url));
    for (const url of byId.values()) expect(bridged.has(url)).toBe(false);
  });

  it('gives each bootstrap player exactly one profile path', () => {
    const paths = new Map<string, string>();
    for (const row of rows) {
      const seen = paths.get(row.bootstrap_player_id);
      if (seen !== undefined) expect(row.afltables_profile_url).toBe(seen);
      paths.set(row.bootstrap_player_id, row.afltables_profile_url);
    }
  });
});

describe('brownlow season artefact: witnesses (§8.7 V7)', () => {
  it('reproduces the operator witnesses by profile path', () => {
    // Harley Reid / Matt Rowell / Tom Green (1984+, round sums are exact) and the two
    // pre-1984 representatives the release gates resolve from data.
    expect(votesByPath.get('players/H/Harley_Reid.html')).toBe(10);
    expect(votesByPath.get('players/M/Matt_Rowell.html')).toBe(89);
    expect(votesByPath.get('players/T/Tom_Green1.html')).toBe(73);
    expect(votesByPath.get('players/D/Dick_Reynolds.html')).toBe(154);
    expect(votesByPath.get('players/B/Bob_Skilton.html')).toBe(180);
    expect(rows.filter((r) => r.afltables_profile_url === 'players/B/Bob_Skilton.html'
                              && r.is_winner === 't')).toHaveLength(3);
  });
});

describe('brownlow season artefact: manifest and loader validation', () => {
  it('records the provenance the design requires', () => {
    expect(manifest.provenance_source_key).toBe('afltables');
    expect(manifest.source.database).toBe('afldb_prod_auth_recovery');
    expect(manifest.source.read_only).toBe(true);
    expect(manifest.source.dump_sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(manifest.export_sql).toContain('FROM brownlow_season_votes b');
    expect(manifest.export_sql).not.toMatch(/insert|update|delete|truncate/i);
    expect(manifest.artefact.csv_sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('passes the loader\'s own offline validation through its CLI', () => {
    const result = spawnSync(python, [loader, '--validate-only'],
                             { cwd: root, encoding: 'utf8' });
    if (result.error) throw result.error;
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    const payload = JSON.parse(result.stdout.trim()) as Record<string, unknown>;
    expect(payload.ok).toBe(true);
    expect(payload.rows).toBe(16_120);
    expect(payload.votes_total).toBe(79_113);
    expect(payload.winners).toBe(112);
    expect(payload.seasons).toBe(98);
    expect(payload.csv_sha256).toBe(manifest.artefact.csv_sha256);
    expect(payload.identity_players).toBe(179);
    expect(payload.identity_gap_players).toBe(174);
    expect(payload.identity_override_players).toBe(5);
    expect(payload.identity_override_rows).toBe(14);
    expect(payload.source_key).toBe('afltables');
    // AFLDB-ISSUE-233 D-233-2: no season-scoped AFL API artefact is tracked today, so the
    // load is the master-only load it always was.
    expect(payload.afl_api_artefacts).toEqual([]);
  });

  // AFLDB-ISSUE-233 D-233-2. The season-scoped AFL API artefacts loaded beside the master:
  // discovery, per-artefact manifest/hash verification, the reviewed stat-availability gate,
  // the master/AFL API overlap refusal and deterministic ordering, all against genuine
  // builder output in a temporary directory. The contract script is the existing Python
  // Brownlow artefact contract, run here so the normal suite carries it.
  it('passes the AFL API Brownlow season artefact contract (builder + D-233-2 loader)', () => {
    const result = spawnSync(python, ['tests/python/afl_api_brownlow_season_artefact_contract.py'],
                             { cwd: root, encoding: 'utf8' });
    if (result.error) throw result.error;
    expect(result.stdout).toContain('D-233-2: season-scoped AFL API artefacts beside the master');
    expect(result.stdout).not.toMatch(/^\s*FAIL\s/m);
    expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
  });

  // AFLDB-ISSUE-155 §27.11: this loader replaces the whole table, so an
  // admin-published season row would be destroyed by a reload. The refusal has
  // to sit in check_database_coverage — the last gate before the first write —
  // and be scoped to the whole table, not the declared seasons, because the
  // TRUNCATE is not season-scoped either. There is no database here, so this is
  // a source contract; the executed behaviour is covered by
  // tests/integration/admin-brownlow.test.ts.
  it('refuses a reload over admin-published seasons (§27.11)', () => {
    const loaderSource = readFileSync(loader, 'utf8').replace(/\r\n/g, '\n');
    expect(loaderSource).toContain('MANUAL_SOURCE_KEY = "manual_admin_edit"');

    const guard = loaderSource.slice(
      loaderSource.indexOf('def check_database_coverage'),
      loaderSource.indexOf('class ProfileResolver'),
    );
    expect(guard).not.toBe('');
    expect(guard).toContain('MANUAL_SOURCE_KEY');
    expect(guard).toMatch(/JOIN sources s ON s\.id = b\.source_id/);
    expect(guard).toContain('BrownlowSeasonLoadRefused');
    expect(guard).toContain('are admin-published; reload refused');
    expect(guard).toContain('Correct them through Brownlow administration');
    // No season filter: the load truncates the table, so any manual row anywhere refuses.
    expect(guard).not.toMatch(/b\.season = ANY/);
  });

  it('refuses a tampered artefact (hash mismatch) through the same CLI', () => {
    const tmp = resolve(root, 'data', 'brownlow', 'season-votes.tampered.tmp.csv');
    writeFileSync(tmp, artefactText.replace(/,f,t,/, ',f,f,'), 'utf8');
    try {
      const result = spawnSync(python, [loader, '--validate-only', '--artefact', tmp],
                               { cwd: root, encoding: 'utf8' });
      expect(result.status).toBe(1);
      const payload = JSON.parse(result.stdout.trim()) as Record<string, unknown>;
      expect(payload.ok).toBe(false);
      expect(String(payload.error)).toMatch(/csv_sha256|winner|does not match/);
    } finally {
      rmSync(tmp, { force: true });
    }
  });
});

describe('brownlow season artefact: explicit recovery-path overrides (§8.14.5)', () => {
  const byId = new Map(identities.map((i) => [i.bootstrap_player_id, i]));

  it.each(OVERRIDES)('adjudicates $name ($id): $from → $to', (o) => {
    // The adjudication row: explicit, operator evidence, naming the exact path it replaces.
    expect(byId.get(o.id)).toEqual({
      bootstrap_player_id: o.id, display_name: o.name, afltables_profile_url: o.to,
      evidence: 'operator', recovery_profile_url: o.from,
    });
    // The artefact: exactly that legacy player's rows carry the canonical path, and
    // the recovery-bridge spelling survives nowhere.
    const mine = rows.filter((r) => r.bootstrap_player_id === o.id);
    expect(mine.map((r) => r.season)).toEqual([...o.seasons]);
    expect(mine.every((r) => r.afltables_profile_url === o.to)).toBe(true);
    expect(mine.reduce((sum, r) => sum + Number(r.votes), 0)).toBe(o.votes);
    expect(rows.filter((r) => r.afltables_profile_url === o.to)).toHaveLength(mine.length);
    expect(rows.filter((r) => r.afltables_profile_url === o.from)).toHaveLength(0);
    // The manifest preserves the original recovery path as provenance.
    expect(manifest.identity.overrides.find((e) => e.bootstrap_player_id === Number(o.id)))
      .toEqual({
        bootstrap_player_id: Number(o.id), display_name: o.name,
        recovery_profile_url: o.from, afltables_profile_url: o.to, evidence: 'operator',
        rows: o.seasons.length, seasons: o.seasons.map(Number), votes: o.votes,
      });
  });

  it('lists exactly the five overrides, 14 rows, 77 votes, and no winner rows', () => {
    expect(manifest.identity.overrides.map((e) => e.bootstrap_player_id))
      .toEqual([1830, 2060, 2425, 2459, 3597]);
    expect(manifest.identity.overrides.reduce((sum, e) => sum + e.rows, 0)).toBe(14);
    expect(manifest.identity.overrides.reduce((sum, e) => sum + e.votes, 0)).toBe(77);
    const ids = new Set(OVERRIDES.map((o) => o.id));
    expect(rows.filter((r) => ids.has(r.bootstrap_player_id) && r.is_winner === 't'))
      .toHaveLength(0);
  });
});

/**
 * Builder-level regression: drive tools/migration/build_brownlow_season_artefact.py on
 * a synthetic export reconstructed from the tracked artefact (the affected rows with
 * their recovery-bridge paths restored, plus each season's winner so the built
 * artefact passes its own validation). No database, no name matching.
 */
describe('brownlow season builder: override rule (§8.14.5)', () => {
  const overrideIds = new Set<string>(OVERRIDES.map((o) => o.id));
  const seasons = new Set<string>(OVERRIDES.flatMap((o) => [...o.seasons]));
  const header = artefactText.split('\n')[0];

  const csvLine = (r: Row): string => header.split(',').map((key) => {
    const v = r[key];
    return /[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  }).join(',');

  /** The synthetic export: winners of the affected seasons plus the five players' rows. */
  function syntheticExport(recoveryPathFor: (id: string, canonical: string) => string): string {
    const picked = rows
      .filter((r) => seasons.has(r.season) && (r.is_winner === 't' || overrideIds.has(r.bootstrap_player_id)))
      .map((r) => ({ ...r, afltables_profile_url: overrideIds.has(r.bootstrap_player_id)
        ? recoveryPathFor(r.bootstrap_player_id, r.afltables_profile_url)
        : r.afltables_profile_url }));
    return `${header}\n${picked.map(csvLine).join('\n')}\n`;
  }

  const identityHeader = 'bootstrap_player_id,display_name,afltables_profile_url,evidence,recovery_profile_url';
  const identityLine = (o: typeof OVERRIDES[number], from = o.from): string =>
    `${o.id},${o.name},${o.to},operator,${from}`;
  // The adjudication file is strictly ascending on bootstrap id (the parser enforces it).
  const identityFile = (lines: string[]): string => `${identityHeader}\n${[...lines]
    .sort((a, b) => Number(a.split(',')[0]) - Number(b.split(',')[0])).join('\n')}\n`;

  function runBuilder(exportText: string, identityText: string) {
    const dir = mkdtempSync(join(tmpdir(), 'afldb-brownlow-builder-'));
    const exportPath = join(dir, 'export.csv');
    const identityPath = join(dir, 'identity.csv');
    const artefactPath = join(dir, 'season-votes.csv');
    const manifestPath = join(dir, 'season-votes.manifest.json');
    writeFileSync(exportPath, exportText, 'utf8');
    writeFileSync(identityPath, identityText, 'utf8');
    const sha = createHash('sha256').update(exportText, 'utf8').digest('hex');
    const result = spawnSync(python, [
      builder, '--export', exportPath, '--export-sha256', sha,
      '--identity', identityPath, '--artefact', artefactPath, '--manifest', manifestPath,
      '--source-host', 'test', '--source-database', 'synthetic', '--source-role', 'test',
      '--postgres-version', 'n/a', '--extracted-at-utc', '2026-09-04T00:00:00Z',
      '--dump-file', 'n/a', '--dump-sha256', 'n/a',
    ], { cwd: root, encoding: 'utf8' });
    if (result.error) throw result.error;
    const built = result.status === 0 ? parseCsv(readFileSync(artefactPath, 'utf8')) : [];
    const builtManifest = result.status === 0
      ? JSON.parse(readFileSync(manifestPath, 'utf8')) as typeof manifest
      : null;
    rmSync(dir, { recursive: true, force: true });
    return { status: result.status, stderr: result.stderr, built, manifest: builtManifest };
  }

  it('applies all five adjudications when the row names the exact recovery path', () => {
    const run = runBuilder(syntheticExport((id) => OVERRIDES.find((o) => o.id === id)!.from),
                           identityFile(OVERRIDES.map((o) => identityLine(o))));
    expect(run.stderr).toBe('');
    expect(run.status).toBe(0);
    for (const o of OVERRIDES) {
      const mine = run.built.filter((r) => r.bootstrap_player_id === o.id);
      expect(mine.map((r) => r.season)).toEqual([...o.seasons]);
      expect(mine.every((r) => r.afltables_profile_url === o.to)).toBe(true);
      expect(run.built.some((r) => r.afltables_profile_url === o.from)).toBe(false);
    }
    expect(run.manifest?.export.rows_with_overridden_profile_path).toBe(14);
    expect(run.manifest?.identity.overrides.map((e) => e.recovery_profile_url).sort())
      .toEqual(OVERRIDES.map((o) => o.from).sort());
    // Everything not overridden is carried byte-for-byte.
    const winners = run.built.filter((r) => r.is_winner === 't');
    expect(winners).toEqual(rows.filter((r) => seasons.has(r.season) && r.is_winner === 't'));
  });

  it('carries an unadjudicated mismatched recovery path through unchanged (no correction)', () => {
    // Drop the Archie Roberts row: with no adjudication the recovery bridge stays
    // authoritative, so Archie_Roberts0.html reaches the loader verbatim.
    const without = OVERRIDES.filter((o) => o.id !== '3597');
    const run = runBuilder(syntheticExport((id) => OVERRIDES.find((o) => o.id === id)!.from),
                           identityFile(without.map((o) => identityLine(o))));
    expect(run.stderr).toBe('');
    expect(run.status).toBe(0);
    const roberts = run.built.filter((r) => r.bootstrap_player_id === '3597');
    expect(roberts.map((r) => r.afltables_profile_url)).toEqual(['players/A/Archie_Roberts0.html']);
    expect(run.built.some((r) => r.afltables_profile_url === 'players/A/Archie_Roberts.html'))
      .toBe(false);
    expect(run.manifest?.export.rows_with_overridden_profile_path).toBe(13);
  });

  it('fails hard when an override names a recovery path the export does not carry', () => {
    // The adjudication is for bootstrap 3597 but claims a different original path:
    // it does not describe this export, so nothing is overridden and the build stops.
    const roberts = OVERRIDES.find((o) => o.id === '3597')!;
    const lines = OVERRIDES.map((o) => o.id === '3597'
      ? identityLine(o, 'players/A/Archie_Roberts9.html')
      : identityLine(o));
    const run = runBuilder(syntheticExport((id) => OVERRIDES.find((o) => o.id === id)!.from),
                           identityFile(lines));
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('override for bootstrap_player_id 3597');
    expect(run.stderr).toContain(roberts.from);
    expect(run.stderr).toContain('refusing to override');
  });

  it('fails hard when an override names a legacy player the export lacks', () => {
    const lines = [...OVERRIDES.map((o) => identityLine(o)),
                   '999999,Nobody,players/N/Nobody.html,operator,players/N/Nobody0.html'];
    const run = runBuilder(syntheticExport((id) => OVERRIDES.find((o) => o.id === id)!.from),
                           identityFile(lines));
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('override for bootstrap_player_id 999999');
    expect(run.stderr).toContain('no rows for this legacy player');
  });

  it('refuses a gap-fill row (no recovery path) for a player the export already bridges', () => {
    // An adjudication without an explicit recovery path never overrides a bridged path.
    const lines = OVERRIDES.map((o) => o.id === '3597' ? identityLine(o, '') : identityLine(o));
    const run = runBuilder(syntheticExport((id) => OVERRIDES.find((o) => o.id === id)!.from),
                           identityFile(lines));
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('does not cover exactly the export');
    expect(run.stderr).toContain('surplus [3597]');
  });
});

/**
 * Loader-level negative: the resolver the load phase uses is fail-closed on a
 * profile path no canonical player carries. Built here from an in-memory bridge
 * (the five canonical players of §8.14.5) so the rule is proven without a database:
 * every original recovery path is rejected, every adjudicated path resolves to
 * exactly the intended canonical player.
 */
describe('brownlow season loader: unadjudicated recovery paths are rejected', () => {
  it('rejects each original recovery path and resolves each adjudicated path', () => {
    const script = [
      'import json, sys',
      `sys.path.insert(0, ${JSON.stringify(resolve(root, 'tools/migration'))})`,
      'from import_brownlow_season import ProfileResolver',
      'bridge = json.loads(sys.argv[1]); probes = json.loads(sys.argv[2])',
      'r = ProfileResolver.from_pairs([(u, i) for u, i in bridge])',
      'print(json.dumps({u: list(r.resolve(u)) for u in probes}))',
    ].join('\n');
    const bridge = OVERRIDES.map((o) => [o.to, o.canonical]);
    const probes = OVERRIDES.flatMap((o) => [o.from, o.to]);
    const result = spawnSync(python, ['-c', script, JSON.stringify(bridge), JSON.stringify(probes)],
                             { cwd: root, encoding: 'utf8' });
    if (result.error) throw result.error;
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    const resolved = JSON.parse(result.stdout.trim()) as Record<string, [number | null, string | null]>;
    for (const o of OVERRIDES) {
      expect(resolved[o.from]).toEqual([null, 'no canonical player carries this AFL Tables profile path']);
      expect(resolved[o.to]).toEqual([o.canonical, null]);
    }
  });
});

/**
 * AFLDB-ISSUE-233: the AFL API Brownlow season builder reduces a player's accepted AFL Tables
 * paths with `stable_afltables_identity()` (Python). It must agree, case for case, with the
 * AFL Tables branch of `classifyAflApiForwardIdentity()` — the rule the bridge emitter used to
 * bind `candidate_player_identity` — over both the REAL tracked continuity contract and a
 * synthetic one whose continuing path sorts after its renumbered path. Both sides load the
 * same contract file through their own validator; malformed contracts must refuse on both.
 */
describe('AFL API Brownlow builder: stable identity parity with classifyAflApiForwardIdentity', () => {
  const pythonClassify = (contract: string, cases: string[][]): (string | null)[] | 'REFUSED' => {
    const script = [
      'import json, sys',
      'from pathlib import Path',
      "sys.path.insert(0, 'tools/migration')",
      'import build_brownlow_season_artefact_from_afl_api as m',
      'doc = json.load(sys.stdin)',
      'try:',
      "    rules = m.load_continuity_rules(Path(doc['contract']))",
      'except m.BrownlowArtefactSourceError:',
      "    print(json.dumps('REFUSED')); raise SystemExit(0)",
      "out = [m.stable_afltables_identity(paths, rules) for paths in doc['cases']]",
      'print(json.dumps([None if r is None else r[0] for r in out]))',
    ].join('\n');
    const result = spawnSync(python, ['-c', script], {
      cwd: root, encoding: 'utf8', input: JSON.stringify({ contract, cases }),
    });
    if (result.error) throw result.error;
    expect(result.status, result.stderr).toBe(0);
    return JSON.parse(result.stdout);
  };

  const tsClassify = async (contract: string, cases: string[][]): Promise<(string | null)[] | 'REFUSED'> => {
    const { classifyAflApiForwardIdentity } = await import('@/lib/acquisition/afl-api-adjudication');
    const { loadFitzroyProfileContinuityRules, FitzroyProfileContinuityContractError } =
      await import('@/lib/acquisition/fitzroy-profile-continuity');
    let continuityRules;
    try {
      continuityRules = loadFitzroyProfileContinuityRules(contract);
    } catch (error) {
      if (error instanceof FitzroyProfileContinuityContractError) return 'REFUSED';
      throw error;
    }
    return cases.map((afltablesPaths) => {
      const r = classifyAflApiForwardIdentity({ afltablesPaths, manualIdentities: [], continuityRules });
      return r.ok ? r.identity : null;
    });
  };

  const realContract = resolve(root, 'tools/rebuild/fitzroy/fitzroy-contract.json');
  const REAL_CASES: string[][] = [
    ['players/J/Jack_Ross.html'],
    ['players/J/Jack_Ross3.html'],
    ['players/J/Jack_Ross.html', 'players/J/Jack_Ross3.html'],
    ['players/J/Jack_Ross3.html', 'players/J/Jack_Ross.html'],
    ['players/C/Charlie_Cameron3.html', 'players/C/Charlie_Cameron.html'],
    ['players/J/Jack_Graham.html', 'players/J/Jack_Graham2.html'],
    ['players/J/Jack_Williams3.html', 'players/J/Jack_Williams.html'],
    ['players/J/Jack_Ross.html', 'players/J/Jack_Ross2.html'],
    ['players/J/Jack_Ross.html', 'players/J/Jack_Williams3.html'],
    ['players/J/Jack_Ross.html', 'players/J/Jack_Ross3.html', 'players/J/Jack_Ross2.html'],
    [],
  ];

  it('agrees on the real tracked contract, and folds Jack Ross to players/J/Jack_Ross.html', async () => {
    const ts = await tsClassify(realContract, REAL_CASES);
    expect(pythonClassify(realContract, REAL_CASES)).toEqual(ts);
    expect(ts).toEqual([
      'players/J/Jack_Ross.html', 'players/J/Jack_Ross3.html',
      'players/J/Jack_Ross.html', 'players/J/Jack_Ross.html',
      'players/C/Charlie_Cameron.html', 'players/J/Jack_Graham.html', 'players/J/Jack_Williams.html',
      null, null, null, null,
    ]);
  });

  const rule = (over: Record<string, unknown> = {}) => ({
    id: 'parity-rule', dataset: 'player_stats', file: 'player_stats_2025.csv',
    continuing_url: 'players/Z/Zed_Zulu9.html', renumbered_url: 'players/A/Zed_Zulu.html',
    expect: {
      continuing_id: '99002', continuing_last_season: 2024, continuing_last_career_game: 10,
      renumbered_first_season: 2025, renumbered_last_season: 2025, renumbered_first_career_game: 11,
      renumbered_rows: 3,
    },
    authority: 'parity authority', reason: 'parity reason', ...over,
  });

  it('agrees on a synthetic contract where continuing_url sorts after renumbered_url', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'afldb-continuity-parity-'));
    try {
      const contract = join(dir, 'contract.json');
      writeFileSync(contract, JSON.stringify({ profile_url_continuity: { rules: [rule()] } }));
      const cases = [
        ['players/A/Zed_Zulu.html', 'players/Z/Zed_Zulu9.html'],
        ['players/Z/Zed_Zulu9.html', 'players/A/Zed_Zulu.html'],
        ['players/A/Zed_Zulu.html'],
        ['players/A/Zed_Zulu.html', 'players/Z/Zed_Zulu8.html'],
      ];
      const ts = await tsClassify(contract, cases);
      expect(ts).toEqual(['players/Z/Zed_Zulu9.html', 'players/Z/Zed_Zulu9.html', 'players/A/Zed_Zulu.html', null]);
      expect(pythonClassify(contract, cases)).toEqual(ts);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it.each([
    ['a duplicated renumbered_url', [rule(), rule({ id: 'second', continuing_url: 'players/S/Sam_Test.html' })]],
    ['a chain', [rule(), rule({ id: 'chain', continuing_url: 'players/A/Zed_Zulu.html', renumbered_url: 'players/A/Zed_Zulu4.html' })]],
    ['a broken career-game continuity', [rule({ expect: { ...rule().expect, renumbered_first_career_game: 12 } })]],
    ['a non-normalised path', [rule({ renumbered_url: 'Zed_Zulu.html' })]],
  ])('both sides refuse a contract with %s', async (_label, rules) => {
    const dir = mkdtempSync(join(tmpdir(), 'afldb-continuity-parity-'));
    try {
      const contract = join(dir, 'contract.json');
      writeFileSync(contract, JSON.stringify({ profile_url_continuity: { rules } }));
      expect(await tsClassify(contract, [])).toBe('REFUSED');
      expect(pythonClassify(contract, [])).toBe('REFUSED');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
