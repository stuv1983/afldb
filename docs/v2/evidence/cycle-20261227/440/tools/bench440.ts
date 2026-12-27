/**
 * AFLDB-ISSUE-440 driver. Isolated cluster only (every database goes through tools/v2/isolated-pg.ts).
 *   bench440.ts x1 <block> | x0 <base> | x2 <block> <base> | x3 <block> <base> | x4 <block> <base> | base <template>
 * Events go to $W/out/<exp>-<block>.jsonl. No DSN, password or row content is logged.
 */
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { loadavg } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';

import postgres from 'postgres';

const W = process.env.W!; const ROOT = process.env.AFLDB_V2_PG_ROOT!; const PORT = Number(process.env.AFLDB_V2_PG_PORT);
const PY = process.env.AFLDB_PYTHON!; const T = join(process.cwd(), 'docs/v2/evidence/cycle-20261227/440/tools');
const STUB = join(process.cwd(), 'docs/v2/evidence/cycle-20261226/436/tools/stub.cjs');
process.env.PGCTLTIMEOUT ??= '900';
const [exp, block, base] = process.argv.slice(2);
const LOG = join(W, 'out', `${exp}-${block}.jsonl`);
const emit = (e: Record<string, unknown>) => { appendFileSync(LOG, `${JSON.stringify({ at: new Date().toISOString(), load: Math.round(loadavg()[0] * 10) / 10, ...e })}\n`); console.log(JSON.stringify(e).slice(0, 400)); };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const roles = JSON.parse(readFileSync(join(ROOT, 'secrets/roles.json'), 'utf8')) as Record<string, string>;
const connect = (user: string, pw: string, db: string) => postgres(`postgresql://${user}:${encodeURIComponent(pw)}@127.0.0.1:${PORT}/${db}`, { max: 1, onnotice: () => {}, connect_timeout: 10 });
async function su<R>(db: string, fn: (s: postgres.Sql) => Promise<R>): Promise<R> {
  const s = connect('afldb_v2_super', readFileSync(join(ROOT, 'secrets/superuser.pw'), 'utf8').trim(), db);
  try { return await fn(s); } finally { await s.end({ timeout: 5 }); }
}
function sh(cmd: string, args: string[]): { code: number; ms: number; out: string } {
  const t = performance.now(); const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28 });
  return { code: r.status ?? 1, ms: Math.round(performance.now() - t), out: r.stdout + r.stderr };
}
const ir = (...a: string[]) => sh('node', ['--import', 'tsx', 'tools/v2/isolated-pg.ts', ...a]);
const must = (r: { code: number; ms: number; out: string }, what: string) => { if (r.code !== 0) throw new Error(`${what} failed rc=${r.code}: ${r.out.slice(-1500)}`); return r; };
const drop = (db: string) => must(ir('drop-db', db, '--acknowledge-destroy', db), `drop ${db}`);
const copy = (db: string, from: string) => must(ir('create-db', db, '--template', from), `copy ${db}`);
async function autovacuum(on: boolean): Promise<void> {
  await su('postgres', async (s) => {
    await s.unsafe(`ALTER SYSTEM SET autovacuum = ${on ? 'on' : 'off'}`); await s`SELECT pg_reload_conf()`;
    if (!on) for (;;) { const [r] = await s`SELECT count(*)::int AS n FROM pg_stat_activity WHERE backend_type LIKE 'autovacuum%'`; if (r.n === 0) break; await sleep(500); }
  });
}
/** Arm E: the import role inherits ownership, so its own ANALYZE is permitted. Disposable cluster only. */
const effective = (on: boolean) => su('postgres', (s) => s.unsafe(on ? 'GRANT afldb_owner TO afldb_import' : 'REVOKE afldb_owner FROM afldb_import'));
const logDir = join(ROOT, 'data/log');
const refusals = () => readdirSync(logDir).reduce((n, f) => n + (readFileSync(join(logDir, f), 'utf8').match(/permission denied to analyze/g) ?? []).length, 0);
async function state(db: string, tables?: string[]): Promise<Record<string, unknown>> {
  return su(db, async (s) => {
    const rows = await s`SELECT schemaname || '.' || relname AS t, last_analyze IS NOT NULL AS analyzed, last_autoanalyze IS NOT NULL AS auto, analyze_count::int AS n, n_mod_since_analyze::int AS mod,
        EXISTS (SELECT 1 FROM pg_statistic p WHERE p.starelid = relid) AS stats, n_live_tup > 0 AS live FROM pg_stat_user_tables ORDER BY 1`;
    if (tables) return { tables: rows.filter((r) => tables.includes(r.t.replace('public.', ''))) };
    return { live: rows.filter((r) => r.live).length, liveWithStats: rows.filter((r) => r.live && r.stats).length, manuallyAnalyzed: rows.filter((r) => r.analyzed).map((r) => r.t.replace('public.', '')), auto: rows.filter((r) => r.auto).length };
  });
}
async function ownerAnalyze(db: string, tables: string[] | null): Promise<number> {
  const o = connect('afldb_owner', roles.afldb_owner, db); const t = performance.now();
  if (tables) for (const x of tables) await o.unsafe(`ANALYZE ${x}`); else await o.unsafe('VACUUM (ANALYZE)');
  await o.end({ timeout: 5 }); return Math.round(performance.now() - t);
}
async function settle(db: string): Promise<Record<string, unknown>> {
  return su(db, async (s) => {
    const t0 = performance.now(); let calm = 0;
    for (;;) {
      const [r] = await s`SELECT count(*) FILTER (WHERE n_mod_since_analyze > 50 + 0.1 * greatest(c.reltuples, 0))::int AS analyze_due,
          (SELECT count(*)::int FROM pg_stat_activity WHERE backend_type = 'autovacuum worker' AND datname = current_database()) AS workers FROM pg_stat_user_tables t JOIN pg_class c ON c.oid = t.relid`;
      const sec = Math.round((performance.now() - t0) / 100) / 10;
      calm = r.analyze_due === 0 && r.workers === 0 ? calm + 1 : 0;
      if (calm >= 2 || sec > 1800) return { settled: calm >= 2, sec, ...r };
      await sleep(1000);
    }
  });
}
function pass(db: string, mode: string, seed: number): unknown {
  const file = join(W, 'out', `.pass-${process.pid}.json`);
  must(ir('run', db, '--', 'node', '--require', STUB, '--import', 'tsx', join(T, 'pass440.ts'), mode, String(seed), file), `pass on ${db}`);
  const v = JSON.parse(readFileSync(file, 'utf8')); rmSync(file); return v;
}
function workload(db: string, arm: string, warm: number): void {
  pass(db, 'time', 1); // fills the cache, not reported
  for (let i = 1; i <= warm; i++) emit({ ev: 'pass', arm, n: i, items: pass(db, 'time', Number(block) * 100 + i) });
  emit({ ev: 'explain', arm, items: pass(db, 'explain', 7) });
}
/** Runs the rebuild and stamps each `RUN`/stage line with the seconds since the start. */
function rebuild(db: string): Promise<{ code: number; ms: number; lines: [number, string][] }> {
  return new Promise((done) => {
    const t = performance.now(); const lines: [number, string][] = []; let rest = '';
    const p = spawn('node', ['--import', 'tsx', 'tools/v2/isolated-pg.ts', 'run', db, '--', 'node', 'node_modules/tsx/dist/cli.mjs', 'tools/db/rebuild-test.ts', '--target', 'isolated', '--acknowledge-destroy', db]);
    const on = (d: Buffer) => { rest += d.toString(); const parts = rest.split('\n'); rest = parts.pop()!; for (const l of parts) lines.push([Math.round((performance.now() - t) / 100) / 10, l]); };
    p.stdout.on('data', on); p.stderr.on('data', on);
    p.on('close', (code) => done({ code: code ?? 1, ms: Math.round(performance.now() - t), lines }));
  });
}
const IMPORT = {
  draftguru: [PY, 'tools/rebuild/draftguru/import_draftguru.py', '--label', 'annual-html-20260826'],
  awards: [PY, 'tools/migration/import_awards.py', '--groups', 'all_australian', 'under_22', 'rising_star', 'club_bf', 'named_medals', 'hall_of_fame', 'honour_teams', 'captaincies', '--hold-out-unloaded-seasons'],
  brownlow: [PY, 'tools/migration/import_brownlow_season.py'],
  derived: [PY, 'tools/migration/rebuild_derived.py'],
};
const TABLES: Record<string, string[]> = {
  draftguru: ['draft_persons', 'draft_picks', 'external_identities'],
  awards: ['awards', 'award_winners', 'award_nominations', 'hall_of_fame', 'honour_team_members', 'captaincies'],
  brownlow: ['brownlow_season_votes'],
  derived: ['player_career_stats', 'player_season_stats', 'player_club_season_stats', 'player_clubs', 'club_seasons', 'players', 'seasons'],
};
const BRIDGE = join(W, 'bridge/child.json');
const runImport = (db: string, argv: string[]) => must(ir('run', db, '--', ...argv), argv[1]);

async function x1(): Promise<void> {
  for (const arm of Number(block) % 2 ? ['N', 'E'] : ['E', 'N']) {
    const db = `afldb_v2_rb_440x${block}${arm.toLowerCase()}_test`;
    await autovacuum(false); await effective(arm === 'E');
    must(ir('create-db', db), 'create'); const r0 = refusals();
    const r = await rebuild(db);
    appendFileSync(join(W, 'out', `rebuild-${block}${arm}.log`), r.lines.map(([s, l]) => `${s}\t${l}`).join('\n'));
    await effective(false);
    emit({ ev: 'rebuild', arm, code: r.code, ms: r.ms, refusals: refusals() - r0, passed: r.lines.map(([, l]) => /AFLDB-FINAL-VALIDATION PASSED: \d+ checks/.exec(l)?.[0]).find(Boolean) ?? null });
    if (r.code !== 0) throw new Error(`rebuild ${arm} rc=${r.code}`);
    emit({ ev: 'state', arm, ...(await state(db)) });
    const c = `afldb_v2_440x${block}${arm.toLowerCase()}c_test`; copy(c, db); workload(c, arm, 3); drop(c);
    if (!(block === '1' && arm === 'N')) drop(db); // the first rebuilt template becomes the base of X0 and X2 to X4
  }
}
async function makeBase(): Promise<void> { // base <template>: the documented bridged base
  const db = 'afldb_v2_440base_test'; await autovacuum(false);
  if (!existsSync(BRIDGE)) must(ir('run', block, '--', PY, 'tools/rebuild/draftguru/export_person_bridge.py', '--resolve-against', 'isolated', '--parent', 'data/reference/draftguru-person-bridge-20260918-v3.json', '--out', BRIDGE), 'bridge');
  copy(db, block); runImport(db, [...IMPORT.draftguru, '--bridge', BRIDGE]); emit({ ev: 'base', ms: await ownerAnalyze(db, null) });
}
const argvOf = (k: string): string[] => k === 'draftguru' ? [...IMPORT.draftguru, '--bridge', BRIDGE] : IMPORT[k as keyof typeof IMPORT];
async function x0(): Promise<void> {
  await autovacuum(false);
  for (const arm of ['N', 'E']) {
    const db = `afldb_v2_440c${arm.toLowerCase()}_test`; copy(db, base); await effective(arm === 'E');
    for (const k of Object.keys(TABLES)) {
      const r0 = refusals(); const r = runImport(db, argvOf(k)); await sleep(1500);
      emit({ ev: 'caller', arm, caller: k, ms: r.ms, saysAnything: /analy[sz]e|statistic|permission/i.test(r.out), refusals: refusals() - r0, ...(await state(db, TABLES[k])) });
    }
    await effective(false); drop(db);
  }
}
async function x2(): Promise<void> {
  await autovacuum(false);
  const n = `afldb_v2_440r${block}n_test`; const o = `afldb_v2_440r${block}o_test`; copy(n, base);
  for (const k of Object.keys(TABLES)) emit({ ev: 'import', caller: k, ms: runImport(n, argvOf(k)).ms });
  copy(o, n); emit({ ev: 'step', arm: 'O', ms: await ownerAnalyze(o, Object.values(TABLES).flat()) });
  for (const arm of Number(block) % 2 ? ['N', 'O'] : ['O', 'N']) workload(arm === 'N' ? n : o, arm, 5);
  drop(o); await autovacuum(true); emit({ ev: 'settle', arm: 'N', ...(await settle(n)) }); await autovacuum(false); drop(n);
}
async function x3(): Promise<void> {
  await autovacuum(false);
  for (const arm of Number(block) % 2 ? ['N', 'E'] : ['E', 'N']) {
    const db = `afldb_v2_440d${block}${arm.toLowerCase()}_test`; copy(db, base); await effective(arm === 'E');
    for (const [i, bridged] of [false, true, false].entries()) emit({ ev: 'import', arm, n: i + 1, bridged, ms: runImport(db, bridged ? argvOf('draftguru') : IMPORT.draftguru).ms });
    await effective(false); drop(db);
  }
}
async function x4(): Promise<void> {
  await autovacuum(false);
  const src = `afldb_v2_440v${block}_test`; copy(src, base);
  await su(src, async (s) => { emit({ ev: 'before', ...(await s`SELECT count(*)::int AS rows, count(match_id)::int AS mapped FROM brownlow_round_votes`)[0] }); await s`UPDATE brownlow_round_votes SET match_id = NULL WHERE match_id IS NOT NULL`; });
  for (const seasons of ['2025', 'all']) for (const role of Number(block) % 2 ? ['import', 'owner'] : ['owner', 'import']) {
    const db = `afldb_v2_440v${block}${role[0]}_test`; copy(db, src);
    const r = must(ir('run', db, '--', 'node', '--require', STUB, '--import', 'tsx', join(T, 'backfill-plan.ts'), role, seasons), 'x4');
    emit({ ev: 'plan', ...JSON.parse(/X4RESULT (.*)/.exec(r.out)![1]) }); drop(db);
  }
  drop(src);
}
const main = { x0, x1, x2, x3, x4, base: makeBase }[exp as 'x0'];
main().then(() => process.exit(0), async (e) => { emit({ ev: 'error', error: String(e).slice(0, 2000) }); try { await effective(false); } catch { /* reported above */ } process.exit(1); });
