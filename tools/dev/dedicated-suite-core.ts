// tools-ops | Dedicated-suite contracts: target-name checks and result verification for run-dedicated-suite.sh
/**
 * AFLDB-ISSUE-415. `tools/dev/run-dedicated-suite.sh` used to report vitest's exit code only. Vitest exits 0 when every
 * test is skipped, so a copy with the wrong NAME (for example a non-`rb` copy for OD-5, whose one case then skips) or a
 * missing environment switch (`AFLDB_POPULATED_REHEARSAL_STATE`) gave a green step with the target case never run.
 *
 * This module is pure (no database, no process, no file writes) apart from `readFileSync` of a vitest JSON report:
 *  - `DEDICATED_PROFILES`: one reviewed contract per dedicated step: the files, which base and copy names are admissible,
 *    the environment it needs or must not have, the titles that must have PASSED, a floor on passed tests and the only
 *    skips that are legitimate (a regex over the full test name, optionally with an exact count).
 *  - `checkDedicatedTargets()`: refuses, before anything is created, a target the profile's cases cannot run on.
 *  - `evaluateDedicatedReport()`: fails a report with zero executed tests, any failure, a file that failed to load or ran
 *    nothing, a file whose tests were ALL skipped, an undeclared skip, a required title that did not pass, or fewer passed
 *    tests than the floor. A declared optional skip stays visible as such (counted, listed) and never counts as a pass.
 *
 * The existing name safeguards of the shell script (afldb_v2_*_test only, no afldb_test/afldb_dev/afldb_prod, nothing
 * containing `prod`, copy != base, marked base, absent copy) are unchanged and run first; this module only narrows.
 */
import { readFileSync } from 'node:fs';

/** A process environment (a plain record, so tests need not satisfy NodeJS.ProcessEnv's required keys). */
export type Env = Readonly<Record<string, string | undefined>>;

export const RB_NAME = /^afldb_v2_rb_[a-z0-9]+(_[a-z0-9]+)*_test$/;

export type SkipAllowance = {
  /** Matched against the test's full name (describe titles and test title joined by spaces). */
  pattern: RegExp;
  /** Exact number of skips this allowance must account for; omitted means "any number, including none". */
  count?: number;
  why: string;
};

export type DedicatedExpectation = {
  /** Every one of these (substring of the full test name) must occur exactly once among PASSED tests. */
  requiredPassed: string[];
  /** Floor on passed tests (a removed or silently skipped case lowers it). */
  minPassed: number;
  allowedSkips: SkipAllowance[];
};

export type DedicatedProfile = {
  name: string;
  description: string;
  files: string[];
  /** Admissible base and copy names (in addition to the script's own afldb_v2_*_test rule). */
  base: { pattern: RegExp; why: string };
  copy: { pattern: RegExp; why: string };
  /** Variables that must be set to exactly this value / must be unset. */
  requireEnv?: Record<string, string>;
  /** Variables that must be set to a non-empty value (review L5: a strict closure run cannot silently skip). */
  requireSetEnv?: string[];
  forbidEnv?: string[];
  /** Commands run in order inside `isolated-pg run <copy>` after the copy is made and before vitest (argv, no shell). */
  prepare?: (env: Env) => string[][];
  /** The expectation, which may depend on the environment (an owner-authorised input present or not). */
  expect: (env: Env) => DedicatedExpectation;
};

const notRb = { pattern: /^(?!afldb_v2_rb_)afldb_v2_[a-z0-9]+(_[a-z0-9]+)*_test$/, why: 'the rebuilt template family (afldb_v2_rb_*) is never a test target here; use a non-rb copy' };
const seededBase = { pattern: /^(?!afldb_v2_rb_)afldb_v2_[a-z0-9]+(_[a-z0-9]+)*_test$/, why: 'the base is the bridged seeded base copy, never the rebuilt template (afldb_v2_rb_*)' };

/** ISSUE-413: the seven Brownlow cases need the re-pinned 2025 acquisition root; with it set, none may skip. */
const BROWNLOW_SOURCE_ENV = 'AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT';
const BLOCKED_413 = /\[blocked: [^\]]*AFLDB-ISSUE-413\]/;
/** With the re-pinned source root set, stage it on the fresh clone (tools/dev/prepare-brownlow-2025-rehearsal.ts). */
const stage2025 = (env: Env): string[][] => (env[BROWNLOW_SOURCE_ENV]
  ? [['node', '--conditions=react-server', '--import', 'tsx', 'tools/dev/prepare-brownlow-2025-rehearsal.ts', '--root', env[BROWNLOW_SOURCE_ENV] as string]]
  : []);

const BASE_PROFILES: Record<string, DedicatedProfile> = {
  od5: {
    name: 'od5',
    description: 'settle-afl-api OD-5 reinstate on an afldb_v2_rb_*_test COPY of the seeded base (whole file)',
    files: ['tests/integration/settle-afl-api.test.ts'],
    base: seededBase,
    copy: { pattern: RB_NAME, why: 'OD-5 reinstate calls assertRebuildTargetName(), which admits only afldb_v2_rb_*_test inside an isolated run; any other copy name skips the case' },
    expect: () => ({
      requiredPassed: ['OD-5 reinstate (rolled back, no rebuild)'],
      minPassed: 74,
      allowedSkips: [],
    }),
  },
  'gridley-tierp': {
    name: 'gridley-tierp',
    description: 'Gridley corpus G-a, G-b and N7 (accepted ISSUE-373 residual) on a non-rb copy of the tier P overlay',
    files: ['tests/integration/gridley-corpus.test.ts'],
    base: { pattern: /^afldb_v2_rb_[a-z0-9]+(_[a-z0-9]+)*_overlay_test$/, why: 'the base must be the tier P overlay (afldb_v2_rb_<x>_overlay_test, docs/testing.md "Tier P overlay")' },
    copy: notRb,
    forbidEnv: ['AFLDB_GRIDLEY_DIAGNOSTIC', 'AFLDB_GRIDLEY_SCORE_DRAFT'],
    expect: () => ({
      requiredPassed: [
        'has no probed dataset gap, unless run in diagnostic mode',
        'conforms to the bounded approved-deferral policy, independently of diagnostic mode',
        'writes the run report and has no failing cells beyond the accepted ISSUE-373 residual',
      ],
      minPassed: 1221,
      allowedSkips: [],
    }),
  },
  'brownlow-pending-populated': {
    name: 'brownlow-pending-populated',
    description: 'Brownlow pending-acceptance projections on a populated copy of the seeded base',
    files: ['tests/integration/brownlow-pending-populated.test.ts'],
    base: seededBase,
    copy: notRb,
    requireEnv: { AFLDB_POPULATED_REHEARSAL_STATE: '1' },
    expect: () => ({
      requiredPassed: ['withdrawing acceptance and removing the rows restores every whole-table fingerprint exactly'],
      minPassed: 4,
      allowedSkips: [],
    }),
  },
  'brownlow-policy': {
    name: 'brownlow-policy',
    description: 'v2 Brownlow production-correction rehearsal on its dedicated clone of the seeded base (prepared pre-correction state)',
    files: ['tests/integration/v2-brownlow-production-correction.test.ts'],
    base: seededBase,
    copy: { pattern: /^afldb_v2_brownlow_policy_final_test$/, why: 'the suite runs only on its dedicated clone afldb_v2_brownlow_policy_final_test; any other name skips the whole suite' },
    prepare: (env) => [['node', '--import', 'tsx', 'tools/dev/prepare-brownlow-clean-clone.ts'], ...stage2025(env)],
    expect: (env) => (env[BROWNLOW_SOURCE_ENV]
      ? { requiredPassed: ['adopts exactly 621 positives', 'records and replays an authentic observe-only snapshot', 'resolves only a genuinely healed ownership issue'], minPassed: 8, allowedSkips: [] }
      : { requiredPassed: ['plans read-only, refuses a wrong live target'], minPassed: 5,
        allowedSkips: [{ pattern: BLOCKED_413, count: 3, why: `S3, S5, S7 need ${BROWNLOW_SOURCE_ENV} (AFLDB-ISSUE-413)` }] }),
  },
  'brownlow-eligibility': {
    name: 'brownlow-eligibility',
    description: 'v2 Brownlow eligibility 2025 rehearsal on its dedicated clone of the seeded base',
    files: ['tests/integration/v2-brownlow-eligibility-2025-rehearsal.test.ts'],
    base: seededBase,
    copy: { pattern: /^afldb_v2_brownlow_tristate_twelve_test$/, why: 'the suite runs only on its dedicated clone afldb_v2_brownlow_tristate_twelve_test; any other name skips the whole suite' },
    prepare: (env) => stage2025(env),
    expect: (env) => (env[BROWNLOW_SOURCE_ENV]
      ? { requiredPassed: ['before any ruling: explicit provider flags are read with provenance', 'after the rulings: audited decisions take precedence'], minPassed: 3, allowedSkips: [] }
      : { requiredPassed: [], minPassed: 1,
        allowedSkips: [{ pattern: BLOCKED_413, count: 2, why: `T1, T3 need ${BROWNLOW_SOURCE_ENV} (AFLDB-ISSUE-413)` }] }),
  },
};

// Strict variants for the runs that close AFLDB-ISSUE-413 (review L5): the source root is required, so the blocked
// skips can never be accepted; otherwise identical to the base profiles.
const strict2025 = (name: 'brownlow-policy' | 'brownlow-eligibility'): DedicatedProfile => {
  const p = BASE_PROFILES[name];
  return { ...p, name: `${name}-2025`, description: `${p.description}; strict: requires ${BROWNLOW_SOURCE_ENV}`, requireSetEnv: [BROWNLOW_SOURCE_ENV] };
};
export const DEDICATED_PROFILES: Readonly<Record<string, DedicatedProfile>> = Object.freeze({
  ...BASE_PROFILES,
  'brownlow-policy-2025': strict2025('brownlow-policy'),
  'brownlow-eligibility-2025': strict2025('brownlow-eligibility'),
});

export class DedicatedRefusal extends Error {}

/** Refuse, before anything is created, a target this profile's cases cannot run on. Returns the profile's files. */
export function checkDedicatedTargets(profileName: string, base: string, copy: string, env: Env): string[] {
  const profile = DEDICATED_PROFILES[profileName];
  if (!profile) throw new DedicatedRefusal(`unknown profile '${profileName}' (known: ${Object.keys(DEDICATED_PROFILES).join(', ')})`);
  if (!profile.base.pattern.test(base)) throw new DedicatedRefusal(`profile ${profileName}: base '${base}' refused: ${profile.base.why}`);
  if (!profile.copy.pattern.test(copy)) throw new DedicatedRefusal(`profile ${profileName}: copy '${copy}' refused: ${profile.copy.why}`);
  for (const [k, v] of Object.entries(profile.requireEnv ?? {})) {
    if (env[k] !== v) throw new DedicatedRefusal(`profile ${profileName}: ${k}=${v} is required (the suite skips itself without it)`);
  }
  for (const k of profile.requireSetEnv ?? []) {
    if (!env[k]) throw new DedicatedRefusal(`profile ${profileName}: ${k} must be set (this strict profile never accepts the blocked skips)`);
  }
  for (const k of profile.forbidEnv ?? []) {
    if (env[k] !== undefined && env[k] !== '') throw new DedicatedRefusal(`profile ${profileName}: ${k} must be unset (it changes what the acceptance step asserts)`);
  }
  return [...profile.files];
}

export type JsonAssertion = { fullName: string; title: string; status: string; ancestorTitles?: string[] };
export type JsonFileResult = { name: string; status: string; message?: string; assertionResults: JsonAssertion[] };
export type VitestJsonReport = {
  numTotalTests: number; numPassedTests: number; numFailedTests: number; numPendingTests: number; numTodoTests: number;
  numFailedTestSuites?: number; success?: boolean; testResults: JsonFileResult[];
};

export type DedicatedVerdict = {
  ok: boolean;
  passed: number; failed: number; skipped: number; todo: number; executed: number;
  /** Skips accounted for by a declared allowance, by allowance `why`. */
  declaredSkips: Record<string, number>;
  problems: string[];
};

const norm = (p: string) => p.replace(/\\/g, '/');

/** Verify a vitest JSON report against an expectation. Every check is independent and every failure is listed. */
export function evaluateDedicatedReport(report: VitestJsonReport, files: string[], expectation: DedicatedExpectation): DedicatedVerdict {
  const problems: string[] = [];
  const all = report.testResults.flatMap((f) => f.assertionResults);
  const count = (s: string) => all.filter((a) => a.status === s).length;
  const passed = count('passed');
  const failed = count('failed');
  const todo = count('todo');
  const skipped = all.length - passed - failed - todo;
  const executed = passed + failed;

  if (report.testResults.length === 0) problems.push('no test file ran (vitest found nothing for the given paths)');
  for (const f of files) {
    // Anchored at a path segment (review L2): a file matches itself, a directory matches the files under it.
    const rel = norm(f).replace(/^\.\//, '').replace(/\/+$/, '');
    const hit = report.testResults.filter((r) => {
      const n = norm(r.name);
      return n === rel || n.endsWith(`/${rel}`) || n.startsWith(`${rel}/`) || n.includes(`/${rel}/`);
    });
    if (hit.length === 0) problems.push(`required file did not run: ${f}`);
  }
  for (const r of report.testResults) {
    if (r.status === 'failed' && r.assertionResults.every((a) => a.status !== 'failed')) {
      problems.push(`file failed outside any test (load error or hook failure): ${norm(r.name)}${r.message ? `: ${r.message.split('\n')[0]}` : ''}`);
    }
    if (r.assertionResults.length === 0) problems.push(`file collected zero tests: ${norm(r.name)}`);
    else if (r.assertionResults.every((a) => a.status !== 'passed' && a.status !== 'failed')) {
      problems.push(`every test in the file was skipped (wrong target or missing prerequisite?): ${norm(r.name)}`);
    }
  }
  if (executed === 0) problems.push('zero tests executed');
  if (failed > 0) problems.push(`${failed} test(s) failed`);
  if (report.numFailedTests !== failed) problems.push(`report counters disagree: numFailedTests ${report.numFailedTests} vs ${failed} failed results`);
  if (todo > 0) problems.push(`${todo} todo test(s): a dedicated step has no todo cases`);
  if (passed < expectation.minPassed) problems.push(`${passed} passed, fewer than the expected floor ${expectation.minPassed}`);

  const passedNames = all.filter((a) => a.status === 'passed').map((a) => a.fullName);
  for (const t of expectation.requiredPassed) {
    const n = passedNames.filter((name) => name.includes(t)).length;
    if (n !== 1) problems.push(`required case did not pass exactly once (${n}): ${t}`);
  }

  const declaredSkips: Record<string, number> = {};
  for (const a of all.filter((x) => x.status !== 'passed' && x.status !== 'failed' && x.status !== 'todo')) {
    const allowance = expectation.allowedSkips.find((s) => s.pattern.test(a.fullName));
    if (!allowance) problems.push(`undeclared skip: ${a.fullName}`);
    else declaredSkips[allowance.why] = (declaredSkips[allowance.why] ?? 0) + 1;
  }
  for (const s of expectation.allowedSkips) {
    if (s.count !== undefined && (declaredSkips[s.why] ?? 0) !== s.count) {
      problems.push(`expected exactly ${s.count} declared skip(s) for "${s.why}", saw ${declaredSkips[s.why] ?? 0}`);
    }
  }
  return { ok: problems.length === 0, passed, failed, skipped, todo, executed, declaredSkips, problems };
}

/** Free-form expectation for a run without a profile: an explicit floor, required titles and allowed-skip regexes. */
export function freeFormExpectation(minPassed: number, requiredPassed: string[], allowSkipPatterns: string[]): DedicatedExpectation {
  if (!Number.isInteger(minPassed) || minPassed < 1) throw new DedicatedRefusal('--min-passed must be a positive integer');
  return {
    requiredPassed, minPassed,
    allowedSkips: allowSkipPatterns.map((p) => ({ pattern: new RegExp(p), why: `--allow-skip ${p}` })),
  };
}

export function readVitestJsonReport(path: string): VitestJsonReport {
  let parsed: unknown;
  try { parsed = JSON.parse(readFileSync(path, 'utf8')); } catch (e) {
    throw new DedicatedRefusal(`vitest JSON report missing or unreadable (${path}): ${(e as Error).message}`);
  }
  const r = parsed as VitestJsonReport;
  if (!r || !Array.isArray(r.testResults) || typeof r.numTotalTests !== 'number') throw new DedicatedRefusal('vitest JSON report has an unexpected shape');
  return r;
}
