// tools-ops | One command that runs every integration suite on its correct database and proves that each executed
/**
 * `npm run test:integration:all` (docs/testing.md "The full integration result").
 *
 * Reads tests/integration/suites.json, checks that every integration file is assigned, and runs each profile through
 * tools/v2/isolated-pg.ts on a database this command copies or migrates, probes and drops again. The verdict comes from
 * vitest's JSON report AND its exit code (integration-suites-core.ts), never from printed output. Nothing is retried.
 *
 * Exit status: 0 only when ALL profiles are verified at one revision; 1 a test, floor, skip or process failed;
 * 2 refused (missing prerequisite, wrong database, unassigned file, bad argument); 3 the selected profiles are verified
 * but others did not run (PARTIAL), or the tree was modified (--allow-dirty); 4 the profiles ran and the summary could not be made:
 * their reports and result.json files are kept, and --resume judges them again.
 *
 * Only an isolated cluster is ever touched. No DSN is read, built or printed here: isolated-pg supplies them.
 */
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { pressure, processes, startTicks } from './host-pressure.mjs';
import { PROGRESS_ENV, type ProgressLine } from './integration-progress-reporter';
import { checkDedicatedTargets, DEDICATED_PROFILES, readVitestJsonReport, type VitestJsonReport } from './dedicated-suite-core';
import {
  budgetProblem, crossProfileProblems, deselectPattern, duplicateKeys, evaluateProfileReport, EXIT, judgeRunState, MANIFEST_PATH, manifestProblems, overallResult,
  PROBE_PREFIX, profileFiles, type DataClass, type Outcome, type ProfileSource, type ProfileVerdict, type RunState, type SuiteManifest, type SuiteProfile,
} from './integration-suites-core';

const me = 'integration-suites';
const ROOT = process.cwd();
const BROWNLOW_ROOT = 'AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT';
/** A change under any of these makes a prepared base stale (docs/testing.md section 4): the rebuild, then what the overlay runs. */
const BASE_INPUTS = ['src/db/migrations', 'tools/db', 'tools/migration', 'tools/rebuild', 'tools/records', 'data', 'tools/v2/rebuild-tier-p.ts',
  'tools/v2/apply-gap029-match-events.ts', 'tools/v2/gap029-common.ts', 'tools/v2/gap029-rookie-selections-production.ts', 'src/db/queries/admin-draft.ts',
  'tests/rookie-relisting-outcomes.ts', 'tests/height-adjudications.ts'];
/** The only AFLDB_* variables a child inherits; every switch that changes what a suite runs is set per profile, below. */
const PASS_ENV = new Set(['AFLDB_V2_PG_ROOT', 'AFLDB_V2_PG_PORT', 'AFLDB_V2_PG_BIN', 'AFLDB_PYTHON']);

class Refusal extends Error {}
const refuse = (message: string): never => { throw new Refusal(message); };
const now = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
const say = (line: string) => console.log(`${me}: ${line}`);
const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
const readJson = <T>(path: string, fallback: T): T => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) as T : fallback);
function writeJson(path: string, value: unknown): void {
  writeFileSync(`${path}.tmp`, `${JSON.stringify(value, null, 2)}\n`);
  renameSync(`${path}.tmp`, path);
}

const USAGE = `usage: npm run test:integration:all -- [options]
  --check               only validate ${MANIFEST_PATH} against the files on disk
  --list                print the profiles, their file counts and the optional suites
  --prepare             build the seeded base, the DraftGuru bridge and the tier P overlay first (about 20 minutes)
  --label <id>          names this command's databases (default itall; 1-10 of [a-z0-9])
  --base/--overlay <db> --bridge <file>   use databases built by hand (docs/testing.md section 4); needs --trust-base
  --trust-base          accept a base without a preparation record (its provenance is then reported as unrecorded)
  --only <id,id>        run only these profiles; the result is PARTIAL (exit 3), never the full pass
  --resume              keep profiles already verified in --out at this exact revision, manifest and base
  --out <dir>           reports and logs (default <AFLDB_V2_PG_ROOT>/integration/<label>)
  --phase-b-port <n>    free port for the ISSUE-265 Phase B private cluster
  --budget <minutes>    the time you give the whole command: refused when the profiles need more, and a profile is stopped when it is over
  --status              what the run in --out has done, from its records; exits with its real result (3 while it runs, 1 when it died)
  --allow-dirty         run on a modified working tree; never exit 0, and the result cannot be resumed
environment: AFLDB_V2_PG_ROOT, AFLDB_V2_PG_PORT, AFLDB_V2_PG_BIN (a started isolated cluster with roles), ${BROWNLOW_ROOT}`;

type Options = {
  check: boolean; list: boolean; prepare: boolean; trustBase: boolean; resume: boolean; allowDirty: boolean; status: boolean;
  label: string; base?: string; overlay?: string; bridge?: string; only?: string[]; out?: string; phaseBPort?: string; budget?: number;
};

function parse(argv: string[]): Options {
  const o: Options = { check: false, list: false, prepare: false, trustBase: false, resume: false, allowDirty: false, status: false, label: 'itall' };
  const flags: Record<string, () => void> = {
    '--check': () => { o.check = true; }, '--list': () => { o.list = true; }, '--prepare': () => { o.prepare = true; },
    '--trust-base': () => { o.trustBase = true; }, '--resume': () => { o.resume = true; }, '--allow-dirty': () => { o.allowDirty = true; }, '--status': () => { o.status = true; },
  };
  const values: Record<string, (v: string) => void> = {
    '--label': (v) => { o.label = v; }, '--base': (v) => { o.base = v; }, '--overlay': (v) => { o.overlay = v; },
    '--bridge': (v) => { o.bridge = resolve(v); }, '--only': (v) => { o.only = v.split(',').filter(Boolean); },
    '--out': (v) => { o.out = resolve(v); }, '--phase-b-port': (v) => { o.phaseBPort = v; }, '--budget': (v) => { o.budget = Number(v); },
  };
  for (let i = 0; i < argv.length; i++) {
    if (flags[argv[i]]) { flags[argv[i]](); continue; }
    const set = values[argv[i]];
    const value = argv[i + 1];
    if (!set || value === undefined || value.startsWith('--')) refuse(`bad argument '${argv[i]}'\n${USAGE}`);
    set(value);
    i++;
  }
  if (!/^[a-z0-9]{1,10}$/.test(o.label)) refuse('--label must be 1-10 of [a-z0-9]');
  if (o.budget !== undefined && !(o.budget > 0)) refuse('--budget must be a number of minutes');
  if (o.only?.length === 0) refuse('--only names no profile');
  if (o.prepare && (o.base || o.overlay || o.bridge || o.trustBase)) refuse('--prepare builds its own base; do not pass --base, --overlay, --bridge or --trust-base');
  if ([o.base, o.overlay, o.bridge].some(Boolean) && !(o.base && o.overlay && o.bridge && o.trustBase)) {
    refuse('--base, --overlay, --bridge and --trust-base go together');
  }
  return o;
}

function integrationFilesOnDisk(): string[] {
  return readdirSync(join(ROOT, 'tests', 'integration'), { recursive: true, encoding: 'utf8' })
    .map((f) => `tests/integration/${f.replace(/\\/g, '/')}`).filter((f) => f.endsWith('.test.ts')).sort();
}

function git(...args: string[]): string {
  const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) refuse(`git ${args[0]} failed: the result could not be tied to a revision`);
  return r.stdout.trim();
}

function childEnv(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const k of Object.keys(env)) {
    if ((/^AFLDB_/.test(k) && !PASS_ENV.has(k)) || /DATABASE_URL|^PG|^VITEST/.test(k) || k === 'NODE_OPTIONS' || k === 'NODE_PATH') delete env[k];
  }
  env.PATH = `${dirname(process.execPath)}:${env.PATH ?? ''}`;
  return { ...env, AFLDB_TEST_RUN: '1', ...extra }; // no real mail or alarm (tests/test-run.ts); the variables that name a channel went above
}

// ---- child processes -------------------------------------------------------------------------------------------------
const IR = [process.execPath, '--import', 'tsx', 'tools/v2/isolated-pg.ts'];
let current: number | undefined;
/** Set by the run: writes down which process group works now, so that the next run can stop it when this one is killed. */
let noteChild: (pid: number) => void = () => {};
let interrupted: NodeJS.Signals | undefined;
const killGroup = (pid: number, signal: NodeJS.Signals) => { try { process.kill(-pid, signal); } catch { /* already gone */ } };

/** Run a command in its own process group with all output in `log`, so a timeout or an interrupt also ends its children. */
async function run(argv: string[], log: string, env: NodeJS.ProcessEnv, timeoutMinutes: number): Promise<{ code: number | null; why?: string; left?: string[] }> {
  if (interrupted) return { code: null, why: `interrupted by ${interrupted}` };
  const fd = openSync(log, 'a');
  try {
    return await new Promise((done) => {
      const child = spawn(argv[0], argv.slice(1), { cwd: ROOT, env, detached: true, stdio: ['ignore', fd, fd] });
      const pid = child.pid;
      current = pid;
      if (pid) noteChild(pid);
      let why: string | undefined;
      const timer = setTimeout(() => {
        why = `stopped after ${Math.round(timeoutMinutes * 10) / 10} minutes`;
        if (pid) { killGroup(pid, 'SIGTERM'); setTimeout(() => killGroup(pid, 'SIGKILL'), 20_000).unref(); }
      }, timeoutMinutes * 60_000);
      const finish = (code: number | null, reason?: string) => {
        clearTimeout(timer);
        current = undefined;
        const end = { code: why || interrupted ? null : code, why: why ?? reason };
        if (!pid || code === null) { if (pid) killGroup(pid, 'SIGKILL'); done(end); return; } // the child died on a signal: do not leave its own children running
        // It ended by itself. Whatever still runs in its group a moment later would go on for hours and disturb the next measurement.
        setTimeout(() => {
          const left = processes(/./, { inGroup: pid }).map((p) => `pid ${p.pid}, ${p.cpuSeconds} s of processor time: ${p.command.replace(/(postgres(?:ql)?:\/\/)\S+/g, '$1<hidden>')}`);
          if (left.length) killGroup(pid, 'SIGKILL');
          done(left.length ? { ...end, left } : end);
        }, 500);
      };
      child.on('error', (e) => finish(null, `could not start: ${e.message}`));
      child.on('exit', (code, signal) => finish(code, signal ? `ended by ${signal}` : undefined));
    });
  } finally { closeSync(fd); }
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(signal, () => {
    interrupted ??= signal;
    const pid = current;
    if (pid) { killGroup(pid, 'SIGTERM'); setTimeout(() => killGroup(pid, 'SIGKILL'), 20_000).unref(); }
  });
}

// ---- databases -------------------------------------------------------------------------------------------------------
type Stamp = { base: string; overlay: string; bridge: string; bridgeSha256: string; baseOid: string; overlayOid: string; head: string; inputs: Record<string, string>; createdAt: string };

class Databases {
  /** Names this output directory created and has not dropped. Only these are ever dropped. */
  private ledger: string;
  constructor(private out: string, private log: string) { this.ledger = join(out, 'databases.json'); }
  list(): Map<string, string> {
    const r = spawnSync(IR[0], [...IR.slice(1), 'list'], { cwd: ROOT, env: childEnv(), encoding: 'utf8' });
    if (r.status !== 0) refuse(`the isolated cluster does not answer: ${r.stderr.trim().split('\n').at(-1)}`);
    return new Map(r.stdout.split('\n').filter(Boolean).map((l) => l.split('\t') as [string, string]));
  }
  private owned(): string[] { return readJson<string[]>(this.ledger, []); }
  private own(names: string[]): void { writeJson(this.ledger, names); }
  /** Claim a name: refuse a database that this output directory did not create; drop one an interrupted run left. */
  async claim(name: string): Promise<void> {
    if (this.list().has(name)) {
      if (!this.owned().includes(name)) refuse(`database '${name}' exists and was not created here; drop it by name with isolated-pg drop-db, or use another --label`);
      await this.drop(name);
    }
    this.own([...new Set([...this.owned(), name])]);
  }
  async create(name: string, template?: string): Promise<void> {
    await this.claim(name);
    const r = await run([...IR, 'create-db', name, ...(template ? ['--template', template] : [])], this.log, childEnv(), 30);
    if (r.code !== 0) throw new Error(`could not create ${name} (see ${this.log})`);
  }
  async drop(name: string): Promise<void> {
    if (!this.owned().includes(name)) return;
    if (this.list().has(name)) {
      const r = spawnSync(IR[0], [...IR.slice(1), 'drop-db', name, '--acknowledge-destroy', name], { cwd: ROOT, env: childEnv(), encoding: 'utf8' });
      if (r.status !== 0) throw new Error(`could not drop ${name}; remove it by name with isolated-pg drop-db`);
    }
    this.own(this.owned().filter((n) => n !== name));
  }
  /** A prepared base is kept: it leaves the drop ledger. */
  release(names: string[]): void { this.own(this.owned().filter((n) => !names.includes(n))); }
  /** What the database holds; refuses anything but the expected class. */
  probe(name: string, expected: DataClass): string {
    const r = spawnSync(IR[0], [...IR.slice(1), 'run', name, '--', process.execPath, '--import', 'tsx', 'tools/dev/integration-suites-probe.ts', '--expect', expected],
      { cwd: ROOT, env: childEnv(), encoding: 'utf8' });
    const line = r.stdout.split('\n').find((l) => l.startsWith(PROBE_PREFIX));
    const facts = line ? JSON.parse(line.slice(PROBE_PREFIX.length)) as { database: string; oid: string; data: string } : null;
    if (r.status !== 0 || !facts || facts.data !== expected || facts.database !== name) {
      refuse(`wrong database: '${name}' holds ${facts ? `'${facts.data}' data` : 'nothing readable'}, '${expected}' is required`);
    }
    return facts!.oid;
  }
}

const migrateSteps = [
  ['node', 'node_modules/tsx/dist/cli.mjs', 'tools/db/migrate.ts', '--target', 'test'],
  ['node', 'node_modules/tsx/dist/cli.mjs', 'tools/db/privileges.ts', '--target', 'test'],
];
const RECEIPTS = ['base', 'nonempty', 'live', 'cand', 'pre'].map((x) => `afldb_v2_i322_${x}_test`);

/** The database a profile's tests run on. Some suites accept only one literal name or only an rb name. */
function targetName(id: string, label: string): string {
  const fixed: Record<string, string> = {
    'tier-p': `afldb_v2_${label}tp_test`, seeded: `afldb_v2_${label}sd_test`, 'schema-only': `afldb_v2_${label}so_test`,
    od5: `afldb_v2_rb_${label}od5_test`, 'brownlow-pending-populated': `afldb_v2_${label}bpop_test`,
    'brownlow-policy': 'afldb_v2_brownlow_policy_final_test', 'brownlow-eligibility': 'afldb_v2_brownlow_tristate_twelve_test',
    'import-role-match-lock': `afldb_v2_${label}mlock_test`, 'promotion-receipts': RECEIPTS[0], 'populated-lifecycle': `afldb_v2_rb_${label}lc_test`,
  };
  return fixed[id] ?? refuse(`profile '${id}' has no database rule in ${me}.ts`);
}

/** The switches each profile sets. Everything not named here is absent from the child (childEnv). */
function profileEnv(id: string, attempt: string, bridge: string): Record<string, string> {
  const env: Record<string, string> = { AFLDB_REBUILD_CAPTURE_ROOT: join(attempt, 'capture-root'), AFLDB_DRAFTGURU_BRIDGE: bridge };
  if (id === 'brownlow-pending-populated') env.AFLDB_POPULATED_REHEARSAL_STATE = '1';
  if (id === 'populated-lifecycle') env.AFLDB_POPULATED_LIFECYCLE = '1';
  if (id === 'brownlow-policy' || id === 'brownlow-eligibility') env[BROWNLOW_ROOT] = process.env[BROWNLOW_ROOT] as string;
  return env;
}

type Context = { options: Options; manifest: SuiteManifest; manifestSha: string; head: string; dirty: boolean; out: string; dbs: Databases; base: string; overlay: string; bridge: string; baseIds: Partial<Record<ProfileSource, string>>; note: (at: Partial<RunState>) => void };
/** The database identity a stored result depends on; profiles on a freshly migrated database depend on none. */
const baseIdOf = (ctx: Context, profile: SuiteProfile) => ctx.baseIds[profile.source] ?? 'none';
type Record_ = { profile: string; outcome: Outcome; reason?: string; head: string; manifestSha: string; baseId: string; dirty: boolean; database: string; startedAt: string; endedAt: string; exit: number | null; report?: string; reportSha256?: string; verdict?: ProfileVerdict;
  /** One line per finished file (integration-progress-reporter.ts); it survives a run that was stopped. */
  progress?: string; leftProcesses?: string[] };
const readProgress = (path?: string): ProgressLine[] => (path && existsSync(path) ? readFileSync(path, 'utf8') : '').split('\n').flatMap((l) => { try { return l ? [JSON.parse(l) as ProgressLine] : []; } catch { return []; } }); // a cut last line is no record
/** What a stopped or failed profile leaves to say: counts, each message, and whether the disk was busy. */
function progressNotes(path?: string): string[] {
  const lines = readProgress(path);
  if (!lines.length) return [];
  const failed = lines.filter((l) => l.state === 'failed');
  const io = Math.max(...lines.map((l) => l.host.io ?? 0));
  return [`${lines.length} file(s) finished, ${failed.length} failed; last ${lines.at(-1)!.file}; highest disk pressure at a file's end ${io} %${io >= 40 ? ' (BUSY DISK: another program was using it)' : ''}`,
    ...failed.flatMap((l) => [`failed file ${l.file} (${l.passed} passed, ${l.failed} failed${l.failed === 0 ? '; its tests passed, the file failed around them' : ''})`,
      ...[...l.fileErrors, ...l.testErrors.map((t) => `${t.test}: ${t.message}`)].map((e) => `    ${e.split('\n').slice(0, 4).join(' | ')}`)])];
}

async function step(ctx: { attempt: string }, db: string, argv: string[], env: NodeJS.ProcessEnv): Promise<void> {
  const r = await run([...IR, 'run', db, '--', ...argv], join(ctx.attempt, 'prepare.log'), env, 90);
  if (r.code !== 0) throw new Error(`preparation failed on ${db} (exit ${r.code ?? r.why}): ${argv.slice(0, 5).join(' ')} (see ${join(ctx.attempt, 'prepare.log')})`);
}

async function runProfile(ctx: Context, profile: SuiteProfile): Promise<Record_> {
  const dir = join(ctx.out, profile.id);
  mkdirSync(dir, { recursive: true });
  const n = readdirSync(dir).filter((x) => /^attempt-\d+$/.test(x)).length + 1; // earlier attempts and their logs are kept
  const attempt = join(dir, `attempt-${n}`);
  mkdirSync(join(attempt, 'capture-root'), { recursive: true });
  const record: Record_ = {
    profile: profile.id, outcome: 'failed', head: ctx.head, manifestSha: ctx.manifestSha, baseId: baseIdOf(ctx, profile), dirty: ctx.dirty,
    database: '', startedAt: now(), endedAt: '', exit: null,
  };
  const log = join(attempt, 'run.log');
  const env = childEnv(profileEnv(profile.id, attempt, ctx.bridge));
  let created: string[] = [];
  let result: { code: number | null; why?: string; left?: string[] };
  ctx.note({ profile: profile.id, attempt: `attempt-${n}` });
  try {
    if (profile.source === 'phase-b-script') {
      const ws = join(attempt, `afldb-${ctx.options.label}-phaseb-${n}`);
      record.database = 'private cluster';
      record.report = join(ws, 'phase-b.json');
      result = await run(['bash', 'tools/dev/run-issue265-phase-b.sh', '--workspace', ws, '--port', ctx.options.phaseBPort as string, '--checkout', ROOT, '--remove'],
        log, childEnv(), profile.timeoutMinutes);
    } else {
      const db = targetName(profile.id, ctx.options.label);
      record.database = db;
      const template = profile.source === 'overlay' ? ctx.overlay : profile.source === 'base' ? ctx.base : undefined;
      if (profile.contract) checkDedicatedTargets(profile.contract, template as string, db, env);
      created = profile.id === 'promotion-receipts' ? [...RECEIPTS] : [db];
      for (const name of created.slice(1)) await ctx.dbs.claim(name);
      await ctx.dbs.create(db, template);
      if (!template) for (const argv of migrateSteps) await step({ attempt }, db, argv, env);
      if (profile.source === 'migrate-reference') {
        await step({ attempt }, db, [process.env.AFLDB_PYTHON ?? join(ROOT, '.venv', 'bin', 'python'), 'tools/migration/load_reference_data.py'], { ...env, AFLDB_SKIP_DOTENV: '1' });
      }
      ctx.dbs.probe(db, profile.data);
      if (profile.id === 'promotion-receipts') for (const name of RECEIPTS.slice(1, 4)) await ctx.dbs.create(name, db);
      for (const argv of (profile.contract && DEDICATED_PROFILES[profile.contract].prepare?.(env)) || []) await step({ attempt }, db, argv, env);

      record.report = join(attempt, 'vitest.json');
      record.progress = join(attempt, 'progress.jsonl');
      env[PROGRESS_ENV] = record.progress;
      const deselect = deselectPattern(ctx.manifest, profile.id);
      const vitest = ['node', 'node_modules/vitest/vitest.mjs', 'run', '--reporter=default', '--reporter=json', `--reporter=${fileURLToPath(new URL('./integration-progress-reporter.ts', import.meta.url))}`, `--outputFile.json=${record.report}`,
        ...(deselect ? ['-t', deselect] : []), ...profileFiles(ctx.manifest, profile.id)];
      if (profile.mode === 'per-file') {
        Object.assign(env, { AFLDB_TEST_PER_FILE_DB: 'all', AFLDB_TEST_PER_FILE_ADMIN_USER: 'afldb_v2_super',
          AFLDB_TEST_PER_FILE_ADMIN_PASSWORD_FILE: join(process.env.AFLDB_V2_PG_ROOT as string, 'secrets', 'superuser.pw') });
      }
      // The lock test needs the import DSN under its own variable. The shell copies it inside the child; it is in no argument.
      const command = profile.id === 'import-role-match-lock'
        ? ['sh', '-c', 'AFLDB_ISSUE274_IMPORT_LOCK=1 AFLDB_ISSUE274_IMPORT_LOCK_DSN="$AFLDB_TEST_IMPORT_DATABASE_URL" exec "$@"', 'sh', ...vitest] : vitest;
      result = await run([...IR, 'run', db, '--', ...command], log, env, profile.timeoutMinutes);
    }
    record.exit = result.code;
    if (result.why) record.reason = result.why;
    if (result.left) record.leftProcesses = result.left;
    const report = readVitestJsonReport(record.report);
    record.reportSha256 = sha256(readFileSync(record.report));
    record.verdict = evaluateProfileReport(ctx.manifest, profile.id, report, result.code, env);
    record.outcome = record.verdict.ok ? 'verified' : 'failed';
  } catch (error) {
    record.outcome = error instanceof Refusal ? 'refused' : 'failed';
    record.reason = [record.reason, (error as Error).message].filter(Boolean).join('; ');
  } finally {
    for (const name of created) {
      try { await ctx.dbs.drop(name); } catch (error) { record.outcome = 'failed'; record.reason = (error as Error).message; }
    }
    record.endedAt = now();
    writeJson(join(dir, 'result.json'), record);
  }
  return record;
}

/** A stored profile counts again only if its report still proves it at this revision, manifest and base. */
function resumable(ctx: Context, profile: SuiteProfile): Record_ | null {
  const record = readJson<Record_ | null>(join(ctx.out, profile.id, 'result.json'), null);
  if (!record || record.outcome !== 'verified' || ctx.dirty || record.dirty || record.head !== ctx.head || record.manifestSha !== ctx.manifestSha
    || record.baseId !== baseIdOf(ctx, profile) || !record.report || !existsSync(record.report) || sha256(readFileSync(record.report)) !== record.reportSha256) return null;
  const env = profileEnv(profile.id, '', ctx.bridge);
  const verdict = evaluateProfileReport(ctx.manifest, profile.id, readVitestJsonReport(record.report), record.exit, env);
  return verdict.ok ? { ...record, verdict } : null;
}

// ---- the seeded base and the overlay ---------------------------------------------------------------------------------
const stampsPath = () => join(process.env.AFLDB_V2_PG_ROOT as string, 'integration-bases.json');
const inputTrees = () => Object.fromEntries(BASE_INPUTS.map((p) => [p, git('rev-parse', `HEAD:${p}`)]));
const VACUUM = ['node', '-e', "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('VACUUM (ANALYZE)').then(()=>s.end())"];

/** docs/testing.md section 4, in order: rebuild, bridge child, bridged base, overlay; VACUUM (ANALYZE) before every copy. */
async function prepare(label: string, out: string, dbs: Databases): Promise<Stamp> {
  const rb = `afldb_v2_rb_${label}_test`; const base = `afldb_v2_${label}base_test`; const overlay = `afldb_v2_rb_${label}p_overlay_test`;
  const attempt = join(out, `prepare-${now().replace(/[:-]/g, '')}`);
  mkdirSync(join(attempt, 'capture-root'), { recursive: true });
  const env = childEnv({ AFLDB_REBUILD_CAPTURE_ROOT: join(attempt, 'capture-root') });
  const python = process.env.AFLDB_PYTHON ?? join(ROOT, '.venv', 'bin', 'python');
  const bridge = join(attempt, 'bridge-child.json');
  const c = { attempt };
  const rebuild = ['node', 'node_modules/tsx/dist/cli.mjs', 'tools/db/rebuild-test.ts', '--target', 'isolated', '--acknowledge-destroy', rb];
  const tierP = ['node', '--conditions=react-server', '--import', 'tsx', 'tools/v2/rebuild-tier-p.ts', '--template-name', base, '--out', join(attempt, 'tierp')];
  say(`preparing ${base} and ${overlay}; log ${join(attempt, 'prepare.log')}`);
  await dbs.create(rb);
  await step(c, rb, [...rebuild, '--plan'], env);
  await step(c, rb, rebuild, env);
  await step(c, rb, VACUUM, env);
  await step(c, rb, [python, 'tools/rebuild/draftguru/export_person_bridge.py', '--resolve-against', 'isolated', '--parent', 'data/reference/draftguru-person-bridge-20260918-v3.json', '--out', bridge], env);
  await dbs.create(base, rb);
  await step(c, base, [python, 'tools/rebuild/draftguru/import_draftguru.py', '--label', 'annual-html-20260826', '--bridge', bridge], env);
  await step(c, base, VACUUM, env);
  await dbs.create(overlay, base);
  await step(c, overlay, tierP, env);
  await step(c, overlay, [...tierP, '--apply'], env);
  await step(c, overlay, VACUUM, env);
  const stamp: Stamp = { base, overlay, bridge, bridgeSha256: sha256(readFileSync(bridge)), baseOid: dbs.probe(base, 'seeded'), overlayOid: dbs.probe(overlay, 'tier-p'),
    head: git('rev-parse', 'HEAD'), inputs: inputTrees(), createdAt: now() };
  writeJson(stampsPath(), { ...readJson<Record<string, Stamp>>(stampsPath(), {}), [label]: stamp });
  dbs.release([rb, base, overlay]);
  say(`prepared ${base} and ${overlay}`);
  return stamp;
}

/** Why a prepared base cannot be used at this revision, or null. */
function stampProblem(stamp: Stamp): string | null {
  const changed = Object.entries(inputTrees()).filter(([p, tree]) => stamp.inputs[p] !== tree).map(([p]) => p);
  if (changed.length) return `was built at ${stamp.head.slice(0, 12)} and its inputs changed since: ${changed.join(', ')}`;
  if (!existsSync(stamp.bridge) || sha256(readFileSync(stamp.bridge)) !== stamp.bridgeSha256) return `has lost its bridge file ${stamp.bridge}`;
  return null;
}

function preflight(db: string, expect: 'seeded' | 'tier-p', log: string, withSources: boolean): void {
  const root = process.env[BROWNLOW_ROOT];
  const r = spawnSync(IR[0], [...IR.slice(1), 'run', db, '--', process.execPath, '--import', 'tsx', 'tools/dev/preflight.ts', '--mode', 'test', '--expect-base', expect],
    { cwd: ROOT, env: childEnv(withSources && root ? { [BROWNLOW_ROOT]: root } : {}), encoding: 'utf8' });
  writeFileSync(log, `${r.stdout}\n${r.stderr}`);
  if (r.status !== 0) refuse(`test preflight blocked on ${db} (see ${log}): ${r.stdout.split('\n').filter((l) => /FAIL/.test(l)).join(' | ')}`);
}

function lock(out: string): () => void {
  const path = join(out, 'run.lock');
  if (existsSync(path)) {
    const pid = Number(readFileSync(path, 'utf8').split(' ')[0]);
    const ticks = readFileSync(path, 'utf8').split(' ')[1]; // a pid alone can belong to a later program
    const alive = startTicks(pid) !== null && (!ticks || startTicks(pid) === ticks);
    if (alive) refuse(`another run (pid ${pid}) is using ${out}`);
    unlinkSync(path);
  }
  writeFileSync(path, `${process.pid} ${startTicks(process.pid) ?? ''}`, { flag: 'wx' });
  return () => unlinkSync(path);
}

// ---- the command -----------------------------------------------------------------------------------------------------
async function main(argv: string[]): Promise<number> {
  const options = parse(argv);
  if (!existsSync(join(ROOT, MANIFEST_PATH)) || !existsSync(join(ROOT, 'tools/v2/isolated-pg.ts'))) refuse('run from the checkout root');
  const manifestText = readFileSync(join(ROOT, MANIFEST_PATH), 'utf8');
  const manifest = JSON.parse(manifestText) as SuiteManifest;
  const problems = [...duplicateKeys(manifestText).map((k) => `key '${k}' occurs twice in one object`), ...manifestProblems(manifest, integrationFilesOnDisk(), (p) => existsSync(join(ROOT, p)))];
  if (problems.length) refuse(`${MANIFEST_PATH} is not valid:\n  ${problems.join('\n  ')}`);
  if (options.list) {
    for (const p of manifest.profiles) console.log(`${p.id.padEnd(28)} ${String(profileFiles(manifest, p.id).length).padStart(3)} files  ${p.data.padEnd(16)} ${p.summary}`);
  }
  if (options.list || options.check) {
    printOptional(manifest);
    say(`${Object.keys(manifest.files).length} files assigned to ${manifest.profiles.length} profiles; nothing was run`);
    return 0;
  }

  if (options.status) return status(options);

  const unknown = (options.only ?? []).filter((id) => !manifest.profiles.some((p) => p.id === id));
  if (unknown.length) refuse(`unknown profile: ${unknown.join(', ')} (see --list)`);
  const selected = manifest.profiles.filter((p) => !options.only || options.only.includes(p.id));
  const needs = (source: string) => selected.some((p) => p.source === source);

  // Every prerequisite is checked (of the Phase B port only that one was given) before the first test, so a run that cannot complete is refused now and not hours later.
  if (process.platform !== 'linux') refuse('Linux is required (docs/testing.md)');
  for (const v of ['AFLDB_V2_PG_ROOT', 'AFLDB_V2_PG_PORT', 'AFLDB_V2_PG_BIN']) if (!process.env[v]) refuse(`${v} must be exported (docs/testing.md section 4)`);
  if (!isAbsolute(process.env.AFLDB_V2_PG_ROOT as string)) refuse('AFLDB_V2_PG_ROOT must be an absolute path');
  if (!existsSync(join(ROOT, 'node_modules/vitest/vitest.mjs'))) refuse('node_modules has no vitest; run npm ci');
  const needsSources = selected.some((p) => p.contract && DEDICATED_PROFILES[p.contract].requireSetEnv?.includes(BROWNLOW_ROOT));
  if (needsSources && !process.env[BROWNLOW_ROOT]) refuse(`${BROWNLOW_ROOT} is required by the Brownlow profiles (docs/testing.md section 3)`);
  if (needs('phase-b-script') && !/^\d{4,5}$/.test(options.phaseBPort ?? '')) refuse('--phase-b-port <free port> is required by settle-promotion-phase-b');
  const head = git('rev-parse', 'HEAD');
  const dirty = git('status', '--porcelain') !== '';
  if (dirty && !options.allowDirty) refuse('the working tree is modified, so the result would belong to no revision (--allow-dirty runs it anyway)');

  const out = options.out ?? join(process.env.AFLDB_V2_PG_ROOT as string, 'integration', options.label);
  const inside = relative(ROOT, out);
  if (!inside.startsWith('..') && !isAbsolute(inside)) refuse('--out must be outside the checkout');
  mkdirSync(out, { recursive: true });
  const unlock = lock(out);
  const began = Date.now();
  const before = readJson<RunState | null>(join(out, 'state.json'), null);
  if (before?.state === 'running') say(`the run before this one ${judgeRunState(before, startTicks).line}`);
  // A killed runner cannot end its test program, which goes on in its own process group. The start time proves that the pid is still that program.
  const orphan = before?.state === 'running' ? before.child : undefined;
  if (orphan?.startTicks && startTicks(orphan.pid) === orphan.startTicks) { killGroup(orphan.pid, 'SIGKILL'); say(`its test program (process group ${orphan.pid}) was still running and is stopped`); }
  if (existsSync(join(out, 'summary.json')) && !statSync(join(out, 'summary.json')).isDirectory()) renameSync(join(out, 'summary.json'), join(out, 'summary.previous.json')); // it must not be read as this run's result
  let state: RunState = { state: 'running', pid: process.pid, startTicks: startTicks(process.pid), startedAt: now(), updatedAt: now(), head, exit: null };
  const note = (at: Partial<RunState>) => { state = { ...state, ...at, updatedAt: now() }; writeJson(join(out, 'state.json'), state); };
  note({});
  noteChild = (pid) => note({ child: { pid, startTicks: startTicks(pid) } });
  let ended: Partial<RunState> = { exit: EXIT.failed, headline: 'the runner stopped on an error' };
  try {
    const dbs = new Databases(out, join(out, 'databases.log'));
    let base = options.base ?? ''; let overlay = options.overlay ?? ''; let bridge = options.bridge ?? ''; const baseIds: Context['baseIds'] = {}; let provenance = 'not used';
    if (needs('base') || needs('overlay') || options.prepare) {
      dbs.list();
      if (options.trustBase) {
        if (!existsSync(bridge)) refuse(`--bridge ${bridge} does not exist`);
        provenance = 'UNRECORDED (accepted with --trust-base)';
      } else {
        let stamp: Stamp | undefined = readJson<Record<string, Stamp>>(stampsPath(), {})[options.label];
        const problem = stamp && stampProblem(stamp);
        if (stamp && problem) refuse(`the prepared base '${stamp.base}' ${problem}. Run --prepare with another --label; the old databases can then be dropped by name with isolated-pg drop-db`);
        if (!stamp && !options.prepare) refuse(`no prepared base for label '${options.label}': run with --prepare, or name a hand-built one (--base, --overlay, --bridge, --trust-base)`);
        stamp ??= await prepare(options.label, out, dbs);
        ({ base, overlay, bridge } = stamp);
        provenance = `prepared ${stamp.createdAt} at ${stamp.head}`;
        if (dbs.probe(base, 'seeded') !== stamp.baseOid || dbs.probe(overlay, 'tier-p') !== stamp.overlayOid) refuse(`'${base}' or '${overlay}' is not the database that was prepared`);
      }
      const listed = dbs.list();
      for (const [name, data, source] of [[base, 'seeded', 'base'], [overlay, 'tier-p', 'overlay']] as const) {
        if (!needs(source)) continue;
        if (listed.get(name) !== 'marked') refuse(`'${name}' is not a marked isolated database in this cluster`);
        baseIds[source] = `${name}:${dbs.probe(name, data)}`;
        preflight(name, data, join(out, `preflight-${data}.log`), needsSources);
      }
    }

    const ctx: Context = { options, manifest, manifestSha: sha256(manifestText), head, dirty, out, dbs, base, overlay, bridge, baseIds, note };
    const io = pressure('io');
    if (io && io.avg60 >= 40) say(`the disks of this host are busy (${io.avg60} % of the last minute): dropping a database can then take minutes`);
    say(`revision ${head}${dirty ? ' (MODIFIED tree)' : ''}; ${selected.length} of ${manifest.profiles.length} profiles; base ${provenance}; reports in ${out}`);
    const left = () => (options.budget as number) - (Date.now() - began) / 60_000;
    const todo = selected.filter((p) => !(options.resume && resumable(ctx, p)));
    say(`about ${todo.reduce((n, p) => n + p.expectedMinutes, 0)} minutes on a quiet host; an outer limit must leave clearly more, or give it as --budget`);
    const short = options.budget === undefined ? null : budgetProblem(todo, left());
    if (short) refuse(`--budget is too small: ${short}`);
    const records: Record<string, Record_> = {};
    const resumed: string[] = [];
    for (const profile of selected) {
      const kept = options.resume ? resumable(ctx, profile) : null;
      if (kept) { records[profile.id] = kept; resumed.push(profile.id); say(`${profile.id}: kept, verified ${kept.endedAt}`); continue; }
      if (interrupted) break;
      const late = options.budget === undefined ? null : budgetProblem([profile], left());
      if (late) { say(`NOT STARTED ${profile.id}: ${late}. Use --resume to complete the run`); continue; }
      say(`${now()} ${profile.id}: ${profileFiles(manifest, profile.id).length} file(s) on ${profile.data} data`);
      const r = await runProfile(ctx, options.budget === undefined ? profile : { ...profile, timeoutMinutes: Math.min(profile.timeoutMinutes, left()) });
      records[profile.id] = r;
      say(`${now()} ${profile.id}: ${r.outcome.toUpperCase()}${r.verdict ? ` ${r.verdict.passed} passed, ${r.verdict.failed} failed, ${r.verdict.skipped} skipped` : ''}${r.reason ? ` (${r.reason})` : ''}`);
    }
    try { const exit = summarise(ctx, records, resumed, provenance); ended = { exit, headline: readJson<{ headline?: string }>(join(out, 'summary.json'), {}).headline }; return exit; } catch (error) {
      const failed = Object.values(records).filter((r) => r.outcome !== 'verified').map((r) => r.profile);
      console.error(`${me}: SUMMARY FAILED, not a test: ${(error as Error).message}. ${failed.length ? `Profiles not verified: ${failed.join(', ')}` : 'Every profile that ran was verified'}; reports in ${out}`);
      const exit = failed.length || interrupted ? EXIT.failed : EXIT.summary;
      ended = { exit, headline: 'the summary could not be made' };
      return exit;
    }
  } catch (error) {
    if (error instanceof Refusal) ended = { exit: EXIT.refused, headline: `REFUSED: ${error.message.split('\n')[0]}` };
    throw error;
  } finally { note({ state: 'ended', ...ended }); unlock(); }
}

/** `--status`: read-only, also while the run goes on. */
function status(options: Options): number {
  const out = options.out ?? (process.env.AFLDB_V2_PG_ROOT ? join(process.env.AFLDB_V2_PG_ROOT, 'integration', options.label) : refuse('--status needs --out, or AFLDB_V2_PG_ROOT and --label'));
  const run = readJson<RunState | null>(join(out, 'state.json'), null);
  const { exit: judged, line } = judgeRunState(run, startTicks);
  console.log(line);
  const other = run && run.head !== git('rev-parse', 'HEAD');
  if (run) console.log(`  revision ${run.head}${other ? ', NOT the revision checked out here' : ''}; started ${run.startedAt}. A later run that was refused before it began is not recorded`);
  const exit = judged === EXIT.full && other ? EXIT.partial : judged;
  if (run?.state === 'running' && run.profile && run.attempt) for (const n of progressNotes(join(out, run.profile, run.attempt, 'progress.jsonl'))) console.log(`  ${n}`);
  return exit;
}

function printOptional(manifest: SuiteManifest): void {
  for (const o of manifest.optional) console.log(`NOT RUN (optional) ${o.id}: ${o.reason}. Run it with: ${o.how}`);
}

function summarise(ctx: Context, records: Record<string, Record_>, resumed: string[], provenance: string): number {
  const { manifest } = ctx;
  const reports: Record<string, VitestJsonReport> = {};
  for (const r of Object.values(records)) if (r.outcome === 'verified') reports[r.profile] = readVitestJsonReport(r.report as string);
  const cross = crossProfileProblems(manifest, reports);
  if (git('rev-parse', 'HEAD') !== ctx.head || (git('status', '--porcelain') !== '') !== ctx.dirty) cross.push('the checkout changed while the suites ran');
  const outcomes = Object.fromEntries(Object.values(records).map((r) => [r.profile, r.outcome]));
  const overall = overallResult(manifest, outcomes, cross.length, ctx.dirty);
  const exit = interrupted ? (interrupted === 'SIGINT' ? 130 : 143) : overall.exit;
  const headline = interrupted ? `INTERRUPTED by ${interrupted}: no result` : overall.headline;

  console.log('');
  for (const p of manifest.profiles) {
    const r = records[p.id];
    if (!r) { console.log(`NOT RUN  ${p.id}: not selected${interrupted ? ', or interrupted' : ctx.options.budget ? ', or no time left in --budget' : ''}`); continue; }
    const v = r.verdict;
    console.log(`${r.outcome.toUpperCase().padEnd(8)} ${p.id}: ${v ? `${v.files.length} files, ${v.passed} passed, ${v.failed} failed, ${v.skipped} skipped` : 'no report'}; exit ${r.exit ?? 'none'}${resumed.includes(p.id) ? `; from ${r.endedAt}` : ''}${r.reason ? `; ${r.reason}` : ''}`);
    if (r.outcome !== 'verified') for (const x of progressNotes(r.progress)) console.log(`  SEEN ${x}`);
    for (const x of r.leftProcesses ?? []) console.log(`  LEFT ${x} (stopped)`);
    for (const x of v?.problems ?? []) console.log(`  FAIL ${x}`);
    for (const x of v?.skips ?? []) console.log(`  SKIP ${x.title} -- ${x.reason}`);
    for (const x of v?.notes ?? []) console.log(`  NOTE ${x}`);
  }
  for (const x of cross) console.log(`FAIL     ${x}`);
  printOptional(manifest);
  const verdicts = Object.values(records).flatMap((r) => (r.verdict ? [r.verdict] : []));
  const total = (k: 'passed' | 'failed' | 'skipped') => verdicts.reduce((n, v) => n + v[k], 0);
  let left: string[] = [];
  try { left = [...ctx.dbs.list().keys()].filter((n) => n.startsWith('afldb_v2_pf_')); } catch { /* no cluster (Phase B alone needs none) */ }
  if (left.length) console.log(`NOTE     per-file databases left in the cluster by a stopped run: ${left.join(', ')}`);
  writeJson(join(ctx.out, 'summary.json'), { headline, exit, head: ctx.head, dirty: ctx.dirty, manifestSha256: ctx.manifestSha, base: provenance, baseIds: ctx.baseIds,
    totals: { passed: total('passed'), failed: total('failed'), skipped: total('skipped') }, resumed, crossProfileProblems: cross, optionalNotRun: manifest.optional, profiles: records });
  console.log(`\nTotals over the profiles that ran: ${total('passed')} passed, ${total('failed')} failed, ${total('skipped')} skipped`);
  console.log(`Revision ${ctx.head}${ctx.dirty ? ' WITH LOCAL CHANGES' : ''}; base ${provenance}`);
  console.log(`${headline} (exit ${exit})`);
  return exit;
}

main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (error: unknown) => {
  const refused = error instanceof Refusal;
  console.error(`${me}: ${refused ? 'REFUSED' : 'FAILED'}: ${(error as Error).message}`);
  process.exitCode = refused ? EXIT.refused : EXIT.failed;
});
