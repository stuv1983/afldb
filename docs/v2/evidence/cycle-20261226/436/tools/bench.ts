/**
 * AFLDB-ISSUE-436 driver. Isolated clusters only (tools/v2/isolated-pg.ts guards every database it creates).
 *   bench.ts p <block> <dump>      one block of the restored-copy experiment
 *   bench.ts t <block> <bridge>    one block of the test-base experiment (own rebuild)
 *   bench.ts check-p <dump>        workload validity on one restore; writes no times
 * Events go to $W/out/<exp>-<block>.jsonl. No DSN, password or row content is logged.
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { loadavg } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';

import postgres from 'postgres';

const W = process.env.W!; const ROOT = process.env.AFLDB_V2_PG_ROOT!; const PORT = Number(process.env.AFLDB_V2_PG_PORT);
const TOOLS = join(process.cwd(), 'docs/v2/evidence/cycle-20261226/436/tools');
process.env.PGCTLTIMEOUT ??= '900'; // a shutdown checkpoint can wait minutes for the shared SSD
const PIN = process.env.B436_PIN ?? '';
const [exp, blockRaw, input] = process.argv.slice(2);
const OUT = join(W, 'out'); mkdirSync(OUT, { recursive: true });
const logOf = (b: string) => join(OUT, `${exp}-${b}.jsonl`);
let log = logOf(exp === 'check-p' ? '0' : blockRaw);
const emit = (e: Record<string, unknown>) => { const line = JSON.stringify({ at: new Date().toISOString(), load: Math.round(loadavg()[0] * 10) / 10, ...e }); appendFileSync(log, `${line}\n`); console.log(line.slice(0, 300)); };
const heavy = () => { try { return readdirSync('/mnt/ssd/afldb-cycle-20261226/queue').length; } catch { return -1; } };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const superUrl = (db: string) => `postgresql://afldb_v2_super:${encodeURIComponent(readFileSync(join(ROOT, 'secrets/superuser.pw'), 'utf8').trim())}@127.0.0.1:${PORT}/${db}`;
async function su<T>(db: string, fn: (s: postgres.Sql) => Promise<T>): Promise<T> {
  const s = postgres(superUrl(db), { max: 1, onnotice: () => {}, connect_timeout: 10 });
  try { return await fn(s); } finally { await s.end({ timeout: 5 }); }
}
function sh(cmd: string, args: string[], env: NodeJS.ProcessEnv = process.env, quiet = true): { code: number; ms: number; out: string } {
  const t = performance.now();
  const r = spawnSync(cmd, args, { encoding: 'utf8', env, maxBuffer: 1 << 28 });
  if (r.status !== 0 && !quiet) console.error((r.stdout + r.stderr).slice(-4000));
  return { code: r.status ?? 1, ms: Math.round(performance.now() - t), out: r.stdout + r.stderr };
}
const ir = (...a: string[]) => sh('node', ['--import', 'tsx', 'tools/v2/isolated-pg.ts', ...a]);
const must = (r: { code: number; out: string }, what: string) => { if (r.code !== 0) throw new Error(`${what} failed rc=${r.code}: ${r.out.slice(-1500)}`); };
const drop = (db: string) => must(ir('drop-db', db, '--acknowledge-destroy', db), `drop ${db}`);
const copy = (db: string, from: string) => { const r = ir('create-db', db, '--template', from); must(r, `copy ${db}`); return r.ms; };

async function autovacuum(on: boolean): Promise<void> {
  await su('postgres', async (s) => {
    await s.unsafe(`ALTER SYSTEM SET autovacuum = ${on ? 'on' : 'off'}`); await s`SELECT pg_reload_conf()`;
    if (!on) for (;;) { const [r] = await s`SELECT count(*)::int AS n FROM pg_stat_activity WHERE backend_type IN ('autovacuum worker', 'autovacuum launcher')`; if (r.n === 0) break; await sleep(500); }
  });
}
/** A3: off only while queries and the validation files are timed, so that other jobs' disk queue does not decide a result. */
async function fsync(on: boolean): Promise<void> {
  await su('postgres', async (s) => { await s.unsafe(`ALTER SYSTEM SET fsync = ${on ? 'on' : 'off'}`); await s`SELECT pg_reload_conf()`; });
  await sleep(1000);
}
/** Poll until no user table is over an autovacuum/autoanalyze threshold and no worker is active, twice in a row. */
async function settle(db: string, capSec: number): Promise<Record<string, unknown>> {
  return su(db, async (s) => {
    const t0 = performance.now(); let first: number | null = null; let calm = 0;
    for (;;) {
      const [r] = await s`
        SELECT count(*) FILTER (WHERE n_mod_since_analyze > 50 + 0.1 * greatest(c.reltuples, 0))::int AS analyze_due,
               count(*) FILTER (WHERE n_ins_since_vacuum > 1000 + 0.2 * greatest(c.reltuples, 0)
                                   OR n_dead_tup > 50 + 0.2 * greatest(c.reltuples, 0))::int AS vacuum_due,
               count(*) FILTER (WHERE last_autoanalyze IS NOT NULL OR last_autovacuum IS NOT NULL)::int AS touched,
               (SELECT count(*)::int FROM pg_stat_activity WHERE backend_type = 'autovacuum worker' AND datname = current_database()) AS workers
          FROM pg_stat_user_tables t JOIN pg_class c ON c.oid = t.relid`;
      const sec = Math.round((performance.now() - t0) / 100) / 10;
      if (first === null && r.touched > 0) first = sec;
      calm = r.analyze_due === 0 && r.vacuum_due === 0 && r.workers === 0 ? calm + 1 : 0;
      if (calm >= 2) return { settled: true, sec, firstSec: first, ...r };
      if (sec > capSec) return { settled: false, sec, firstSec: first, ...r };
      await sleep(1000);
    }
  });
}
async function state(db: string): Promise<Record<string, unknown>> {
  return su(db, async (s) => {
    const [a] = await s`
      SELECT pg_database_size(current_database())::float8 AS bytes,
             count(*)::int AS tables, count(*) FILTER (WHERE c.reltuples < 0)::int AS reltuples_unknown,
             sum(c.relpages)::int AS relpages, sum(c.relallvisible)::int AS relallvisible,
             count(*) FILTER (WHERE last_analyze IS NOT NULL)::int AS last_analyze, count(*) FILTER (WHERE last_autoanalyze IS NOT NULL)::int AS last_autoanalyze,
             count(*) FILTER (WHERE last_vacuum IS NOT NULL)::int AS last_vacuum, count(*) FILTER (WHERE last_autovacuum IS NOT NULL)::int AS last_autovacuum
        FROM pg_stat_user_tables t JOIN pg_class c ON c.oid = t.relid`;
    const [b] = await s`
      SELECT count(*) FILTER (WHERE has_rows)::int AS nonempty, count(*) FILTER (WHERE has_rows AND has_stats)::int AS nonempty_with_stats FROM (
        SELECT c.relpages > 0 AS has_rows, EXISTS (SELECT 1 FROM pg_statistic p WHERE p.starelid = c.oid) AS has_stats
          FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind = 'r' AND n.nspname NOT IN ('pg_catalog', 'information_schema')) x`;
    const key = await s`SELECT relname, reltuples::float8 AS reltuples, relpages, relallvisible,
        (SELECT count(*)::int FROM pg_statistic p WHERE p.starelid = c.oid) AS stat_columns FROM pg_class c
       WHERE relkind = 'r' AND relnamespace = 'public'::regnamespace AND relname IN ('players', 'player_name_aliases', 'player_match_stats', 'matches', 'player_career_stats', 'player_clubs') ORDER BY 1`;
    await s`CREATE EXTENSION pgstattuple`;
    const gin = await s`SELECT c.relname, (pgstatginindex(c.oid)).pending_pages::int AS pending_pages, (pgstatginindex(c.oid)).pending_tuples::int AS pending_tuples
        FROM pg_class c JOIN pg_am am ON am.oid = c.relam WHERE am.amname = 'gin' AND c.relkind = 'i' ORDER BY 1`;
    await s`DROP EXTENSION pgstattuple`;
    return { ...a, ...b, key: [...key], ginPending: gin.filter((g) => g.pending_pages > 0) };
  });
}
/** Run the maintenance command as the owner role, as docs/testing.md does, and cost it. */
async function step(db: string, command: 'ANALYZE' | 'VACUUM (ANALYZE)'): Promise<Record<string, unknown>> {
  const pw = (JSON.parse(readFileSync(join(ROOT, 'secrets/roles.json'), 'utf8')) as Record<string, string>).afldb_owner;
  const io = (s: postgres.Sql) => s`SELECT coalesce(sum(reads), 0)::float8 AS reads, coalesce(sum(writes), 0)::float8 AS writes, coalesce(sum(extends), 0)::float8 AS extends FROM pg_stat_io`;
  return su(db, async (s) => {
    const o = postgres(`postgresql://afldb_owner:${encodeURIComponent(pw)}@127.0.0.1:${PORT}/${db}`, { max: 1, onnotice: () => {} });
    const [{ pid }] = await o`SELECT pg_backend_pid() AS pid`;
    const cpu = () => { const f = readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' '); return (Number(f[11]) + Number(f[12])) / 100; };
    const [a] = await s`SELECT pg_current_wal_lsn()::text AS lsn, pg_database_size(current_database())::float8 AS bytes`; const [i0] = await io(s); const c0 = cpu();
    const t = performance.now(); await o.unsafe(command); const ms = Math.round(performance.now() - t); const c1 = cpu();
    await o.end({ timeout: 5 }); await sleep(1500);
    const [b] = await s`SELECT pg_wal_lsn_diff(pg_current_wal_lsn(), ${a.lsn}::pg_lsn)::float8 AS wal, pg_database_size(current_database())::float8 AS bytes`; const [i1] = await io(s);
    return { command, ms, leaderCpuSec: Math.round((c1 - c0) * 100) / 100, walBytes: b.wal, bytesBefore: a.bytes, bytesAfter: b.bytes,
      readOps: i1.reads - i0.reads, writeOps: i1.writes - i0.writes, extendOps: i1.extends - i0.extends };
  });
}
function restartCold(): void {
  must(ir('stop'), 'stop'); must(sh('python3', [join(TOOLS, 'dropcache.py'), join(ROOT, 'data')]), 'dropcache'); startServer();
}
function startServer(): void {
  const args = ['--import', 'tsx', 'tools/v2/isolated-pg.ts', 'start'];
  const r = spawnSync(PIN ? 'taskset' : 'node', PIN ? ['-c', PIN, 'node', ...args] : args, { stdio: 'ignore' });
  if (r.status !== 0) throw new Error('start failed');
}
function runPass(db: string, mode: 'time' | 'explain' | 'check', seed: number): unknown {
  const file = join(OUT, `.pass-${exp}-${process.pid}.json`);
  const r = ir('run', db, '--', 'node', '--require', join(TOOLS, 'stub.cjs'), '--import', 'tsx', join(TOOLS, 'pass.ts'), mode, String(seed), file);
  must(r, `pass ${mode} on ${db}`);
  const v = JSON.parse(readFileSync(file, 'utf8')); rmSync(file); return v;
}
function suite(db: string, files: string[]): Record<string, unknown> {
  const file = join(OUT, `.vitest-${exp}-${process.pid}.json`);
  const r = ir('run', db, '--', 'node', 'node_modules/vitest/vitest.mjs', 'run', '--reporter=json', `--outputFile=${file}`, ...files);
  if (!existsSync(file)) return { rc: r.code, error: r.out.slice(-500) };
  const j = JSON.parse(readFileSync(file, 'utf8')) as { numPassedTests: number; numFailedTests: number; numPendingTests: number; testResults: { name: string; startTime: number; endTime: number; assertionResults: { status: string; title: string; duration?: number; failureMessages?: string[] }[] }[] };
  rmSync(file);
  return { rc: r.code, wallMs: r.ms, passed: j.numPassedTests, failed: j.numFailedTests, skipped: j.numPendingTests,
    files: j.testResults.map((f) => ({ file: f.name.split('/').pop(), ms: Math.round(f.endTime - f.startTime),
      failed: f.assertionResults.filter((x) => x.status === 'failed').map((x) => ({ title: x.title, ms: Math.round(x.duration ?? 0), timeout: /statement timeout|57014/.test((x.failureMessages ?? []).join(' ')) })) })) };
}
async function measure(block: number, arm: string, db: string, files: string[]): Promise<void> {
  const seed = block * 1000 + arm.charCodeAt(arm.length - 1);
  await fsync(false);
  restartCold();
  emit({ ev: 'pass', block, arm, pass: 'cold', heavy: heavy(), items: runPass(db, 'time', seed) });
  for (let i = 1; i <= 5; i++) emit({ ev: 'pass', block, arm, pass: `warm${i}`, heavy: heavy(), items: runPass(db, 'time', seed + i * 100) });
  emit({ ev: 'explain', block, arm, items: runPass(db, 'explain', seed) });
  emit({ ev: 'state', block, arm, ...(await state(db)) });
  emit({ ev: 'suite', block, arm, ...suite(db, files) });
  await fsync(true);
}
/** The runbook's restore command, credentials in the environment only. Two extension-owner messages are the tolerated errors. */
async function restore(db: string, dump: string): Promise<Record<string, unknown>> {
  must(ir('create-db', db), `create ${db}`);
  const pw = (JSON.parse(readFileSync(join(ROOT, 'secrets/roles.json'), 'utf8')) as Record<string, string>).afldb_owner;
  const args = ['--dbname', db, '--no-owner', '--no-privileges', '--jobs=4', dump];
  const env = { ...process.env, PGHOST: '127.0.0.1', PGPORT: String(PORT), PGUSER: 'afldb_owner', PGPASSWORD: pw };
  const bin = `${process.env.AFLDB_V2_PG_BIN}/pg_restore`;
  const r = PIN ? sh('taskset', ['-c', PIN, bin, ...args], env) : sh(bin, args, env);
  const errors = r.out.split('\n').filter((l) => /error:/i.test(l) && !/errors ignored/.test(l));
  if (errors.some((l) => !/must be owner of extension/.test(l))) throw new Error(`restore: ${errors.slice(0, 5).join(' | ')}`);
  const g = ir('run', db, '--', 'node', '--import', 'tsx', 'tools/db/privileges.ts', '--target', 'test'); must(g, 'privileges');
  return { restoreMs: r.ms, rc: r.code, toleratedErrors: errors.length, privilegesMs: g.ms };
}
const shuffled = <T>(a: T[], seed: number): T[] => a.map((v, i) => ({ v, k: Math.sin(seed * 9301 + i * 49297) * 1e4 % 1 })).sort((x, y) => x.k - y.k).map((x) => x.v);

const P_SUITE = ['tests/integration/player-matching.test.ts', 'tests/integration/club-comparison.test.ts'];
const T_SUITE = [...P_SUITE, 'tests/integration/release-gates.test.ts'];

async function blockP(block: number, dump: string): Promise<void> {
  const db = (x: string) => `afldb_v2_436p${block}${x}_test`;
  const doD = async () => {
    await autovacuum(true);
    const r = await restore(db('d'), dump); const s = await settle(db('d'), 1800); await autovacuum(false);
    emit({ ev: 'restore', block, arm: 'PD', autovacuum: true, ...r }); emit({ ev: 'settle', block, arm: 'PD', ...s });
    await measure(block, 'PD', db('d'), P_SUITE); drop(db('d'));
  };
  const abc = async () => {
    await autovacuum(false);
    emit({ ev: 'restore', block, arm: 'PX', autovacuum: false, ...(await restore(db('x'), dump)) });
    for (const arm of shuffled(['PA', 'PB', 'PC'], block)) {
      const name = db(arm[1].toLowerCase());
      copy(name, db('x'));
      if (arm !== 'PA') emit({ ev: 'step', block, arm, ...(await step(name, arm === 'PB' ? 'ANALYZE' : 'VACUUM (ANALYZE)')) });
      await measure(block, arm, name, P_SUITE); drop(name);
    }
    drop(db('x'));
  };
  const dFirst = shuffled([0, 1], block + 50)[0] === 1;
  emit({ ev: 'block', block, exp: 'p', order: [...(dFirst ? ['PD'] : []), ...shuffled(['PA', 'PB', 'PC'], block), ...(dFirst ? [] : ['PD'])], pin: PIN, heavy: heavy() });
  if (dFirst) { await doD(); await abc(); } else { await abc(); await doD(); }
  await autovacuum(true);
}

async function blockT(block: number, bridge: string): Promise<void> {
  const rb = `afldb_v2_rb_436b${block}_test`; const db = (x: string) => `afldb_v2_436t${block}${x}_test`;
  const PY = process.env.AFLDB_PYTHON!;
  const order = shuffled(['TA0', 'TA', 'TC', 'TD'], block);
  emit({ ev: 'block', block, exp: 't', order, heavy: heavy() });
  await autovacuum(true);
  must(ir('create-db', rb), 'create rb');
  const rebuild = ir('run', rb, '--', 'node', 'node_modules/tsx/dist/cli.mjs', 'tools/db/rebuild-test.ts', '--target', 'isolated', '--acknowledge-destroy', rb);
  await autovacuum(false);
  appendFileSync(join(OUT, `rebuild-${block}.log`), rebuild.out);
  must(rebuild, 'rebuild');
  emit({ ev: 'rebuild', block, ms: rebuild.ms, passed: /AFLDB-FINAL-VALIDATION PASSED: \d+ checks/.exec(rebuild.out)?.[0] ?? null });
  emit({ ev: 'state', block, arm: 'template-at-end', ...(await state(rb)) });
  emit({ ev: 'copy', block, ms: copy(db('raw'), rb) });
  copy(db('e'), db('raw'));
  emit({ ev: 'step', block, arm: 'TE', ...(await step(db('e'), 'ANALYZE')) });
  await autovacuum(true);
  const t0 = performance.now();
  emit({ ev: 'settle', block, arm: 'TD', ...(await settle(rb, 1800)) });
  while (performance.now() - t0 < 300_000) await sleep(2000);
  await autovacuum(false);
  emit({ ev: 'state', block, arm: 'TE', waitedSec: Math.round((performance.now() - t0) / 1000), ...(await state(db('e'))) });
  emit({ ev: 'state', block, arm: 'raw-after-wait', ...(await state(db('raw'))) });
  drop(db('e'));
  const importBridge = (name: string) => must(ir('run', name, '--', PY, 'tools/rebuild/draftguru/import_draftguru.py', '--label', 'annual-html-20260826', '--bridge', bridge), 'bridge import');
  if (!existsSync(bridge)) must(ir('run', rb, '--', PY, 'tools/rebuild/draftguru/export_person_bridge.py', '--resolve-against', 'isolated',
    '--parent', 'data/reference/draftguru-person-bridge-20260918-v3.json', '--out', bridge), 'bridge export');
  copy(db('settled'), rb); drop(rb);
  importBridge(db('settled')); importBridge(db('raw'));
  for (const arm of order) {
    const name = db(arm.toLowerCase());
    copy(name, arm === 'TD' ? db('settled') : db('raw'));
    if (arm !== 'TA0') emit({ ev: 'step', block, arm, ...(await step(name, arm === 'TC' ? 'VACUUM (ANALYZE)' : 'ANALYZE')) });
    await measure(block, arm, name, T_SUITE); drop(name);
  }
  drop(db('raw')); drop(db('settled'));
  await autovacuum(true);
}

/** After a failed block: start the cluster if it is down and drop that block's databases. This cluster holds nothing else. */
async function recover(): Promise<void> {
  while (ir('list').code !== 0) { if (ir('status').code !== 0) startServer(); else await sleep(5000); }
  await fsync(true);
  for (const line of ir('list').out.split('\n')) {
    const [name, mark] = line.split('\t');
    if (mark === 'marked' && /^afldb_v2_(rb_)?436/.test(name)) { emit({ ev: 'leftover', name }); drop(name); }
  }
}

/** Exploratory, outside the decision rule: a rebuild that autovacuum never touched, the worst case of the copy race. */
async function blockW(block: number, bridge: string): Promise<void> {
  const rb = `afldb_v2_rb_436w${block}_test`; const db = (x: string) => `afldb_v2_436w${block}${x}_test`;
  const PY = process.env.AFLDB_PYTHON!; const order = shuffled(['TA0', 'TA', 'TC'], block);
  emit({ ev: 'block', block, exp: 'w', order, heavy: heavy() });
  await autovacuum(false);
  must(ir('create-db', rb), 'create rb');
  const rebuild = ir('run', rb, '--', 'node', 'node_modules/tsx/dist/cli.mjs', 'tools/db/rebuild-test.ts', '--target', 'isolated', '--acknowledge-destroy', rb);
  must(rebuild, 'rebuild');
  emit({ ev: 'rebuild', block, ms: rebuild.ms, passed: /AFLDB-FINAL-VALIDATION PASSED: \d+ checks/.exec(rebuild.out)?.[0] ?? null });
  emit({ ev: 'state', block, arm: 'template-at-end', ...(await state(rb)) });
  copy(db('raw'), rb);
  if (!existsSync(bridge)) must(ir('run', rb, '--', PY, 'tools/rebuild/draftguru/export_person_bridge.py', '--resolve-against', 'isolated',
    '--parent', 'data/reference/draftguru-person-bridge-20260918-v3.json', '--out', bridge), 'bridge export');
  drop(rb);
  must(ir('run', db('raw'), '--', PY, 'tools/rebuild/draftguru/import_draftguru.py', '--label', 'annual-html-20260826', '--bridge', bridge), 'bridge import');
  for (const arm of order) {
    const name = db(arm.toLowerCase());
    copy(name, db('raw'));
    if (arm !== 'TA0') emit({ ev: 'step', block, arm, ...(await step(name, arm === 'TC' ? 'VACUUM (ANALYZE)' : 'ANALYZE')) });
    await measure(block, arm, name, T_SUITE); drop(name);
  }
  drop(db('raw'));
  await autovacuum(true);
}

/** A7: cold passes only, PB, PC and PD side by side, to test the one cold difference that decided the literal reading of the rule. */
async function blockR(rounds: number, dump: string): Promise<void> {
  const db = (x: string) => `afldb_v2_436r${x}_test`;
  const ioPressure = () => Number(/some avg10=([\d.]+)/.exec(readFileSync('/proc/pressure/io', 'utf8'))?.[1] ?? -1);
  await autovacuum(true);
  await restore(db('d'), dump); emit({ ev: 'settle', block: 0, arm: 'PD', ...(await settle(db('d'), 1800)) });
  await autovacuum(false);
  await restore(db('b'), dump); copy(db('c'), db('b'));
  emit({ ev: 'step', block: 0, arm: 'PB', ...(await step(db('b'), 'ANALYZE')) });
  emit({ ev: 'step', block: 0, arm: 'PC', ...(await step(db('c'), 'VACUUM (ANALYZE)')) });
  await fsync(false);
  for (let i = 1; i <= rounds; i++) {
    for (const arm of shuffled(['PB', 'PC', 'PD'], 100 + i)) {
      restartCold(); const before = ioPressure();
      const items = runPass(db(arm[1].toLowerCase()), 'time', 9000 + i); // same item order for the three arms of a round
      emit({ ev: 'pass', block: i, arm, pass: 'cold', ioBefore: before, ioAfter: ioPressure(), heavy: heavy(), items });
    }
  }
  await fsync(true);
  for (const x of ['b', 'c', 'd']) drop(db(x));
  await autovacuum(true);
}

async function main(): Promise<void> {
  if (exp === 'p' || exp === 't' || exp === 'w' || exp === 'r') {
    // $W/groups.json, e.g. {"p2": [2, 3, 4]}: consecutive blocks under one heavy slot
    const groups = existsSync(join(W, 'groups.json')) ? JSON.parse(readFileSync(join(W, 'groups.json'), 'utf8')) as Record<string, number[]> : {};
    let failed = false;
    for (const b of groups[`${exp}${blockRaw}`] ?? [Number(blockRaw)]) {
      log = logOf(String(b));
      try { await recover(); const bridge = input.replace(/child-\d+/, `child-${b}`); await (exp === 'p' ? blockP(b, input) : exp === 'r' ? blockR(b, input) : exp === 't' ? blockT(b, bridge) : blockW(b, bridge)); }
      catch (e) { failed = true; emit({ ev: 'error', error: String(e).slice(0, 2000) }); }
    }
    if (failed) process.exit(1);
  } else if (exp === 'check-p') {
    const db = 'afldb_v2_436check_test';
    const r = await restore(db, blockRaw); console.log('restore rc', r.rc, 'tolerated', r.toleratedErrors);
    console.log(JSON.stringify(runPass(db, 'check', 1)));
    const e = runPass(db, 'explain', 1) as { id: string; statements: { error?: string }[] }[];
    console.log(JSON.stringify(e.map((x) => [x.id, x.statements.length, x.statements.filter((y) => y.error).map((y) => y.error)])));
    drop(db);
  } else throw new Error('usage');
}
main().then(() => process.exit(0), (e) => { emit({ ev: 'error', error: String(e).slice(0, 2000) }); process.exit(1); });
