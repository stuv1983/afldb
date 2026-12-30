// tools-ops | Integration suite manifest: validation, vitest report verdicts and database tier classes (pure)
/**
 * The pure half of `npm run test:integration:all` (tools/dev/integration-suites.ts). No process and no database here, so
 * every refusal is unit-tested on plain values in tests/integration-suites.test.ts.
 *
 * tests/integration/suites.json assigns every integration file to one or more PROFILES. A profile is one vitest run on one
 * kind of database. All profiles are required: the full command succeeds only when each of them is verified.
 */
import {
  DEDICATED_PROFILES, evaluateDedicatedReport, type Env, type JsonAssertion, type VitestJsonReport,
} from './dedicated-suite-core';
import { classifySeedTier, classifyTierP, type SeedCounts, type TierPSignal } from './test-preflight-core';

export const MANIFEST_PATH = 'tests/integration/suites.json';
export const PROBE_PREFIX = 'integration-suites-probe: ';

/** What a profile's database must hold. `private-cluster` is built and proven by run-issue265-phase-b.sh itself. */
export const DATA_CLASSES = ['tier-p', 'seeded', 'schema-only', 'reference-only', 'private-cluster'] as const;
export type DataClass = (typeof DATA_CLASSES)[number];
export const SOURCES = ['overlay', 'base', 'migrate', 'migrate-reference', 'phase-b-script'] as const;
export type ProfileSource = (typeof SOURCES)[number];
/** The only data class each source can produce, so the manifest cannot pair a suite with the wrong database. */
const SOURCE_DATA: Record<ProfileSource, DataClass> = {
  overlay: 'tier-p', base: 'seeded', migrate: 'schema-only', 'migrate-reference': 'reference-only', 'phase-b-script': 'private-cluster',
};

export type SuiteProfile = {
  id: string; data: DataClass; source: ProfileSource; mode: 'per-file' | 'shared'; timeoutMinutes: number; summary: string;
  /** The measured time on a quiet host, for the estimate and for --budget. */
  expectedMinutes: number;
  /** A tools/dev/dedicated-suite-core.ts profile whose names, preparation and required cases also apply. */
  contract?: string;
};
export type ExpectedSkip = {
  /** The full test name (describe titles and test title joined by spaces), matched exactly. */
  title: string;
  profiles: string[];
  reason: string;
  /** The runner deselects the case (vitest -t) because it cannot be valid on this profile's data. */
  deselect?: boolean;
  /** Where the case does execute: a passed test of the same file in that profile whose name contains `title`. */
  passesIn?: { profile: string; title: string };
};
export type SuiteFile = { minPassed: Record<string, number>; expectedSkips?: ExpectedSkip[] };
export type SuiteManifest = {
  version: number;
  profiles: SuiteProfile[];
  optional: { id: string; reason: string; how: string }[];
  files: Record<string, SuiteFile>;
};

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;

/** Every structural problem in the manifest, and every integration file it does not assign. Empty means valid. */
/**
 * Object keys that occur twice in one object of a JSON text. JSON.parse silently keeps the last one, so a second entry for a
 * file (two branches adding the same line) could lower its floor unnoticed. The text must already have been parsed.
 */
export function duplicateKeys(json: string): string[] {
  const duplicates: string[] = [];
  const open: Set<string>[] = [];
  for (const m of json.matchAll(/("(?:[^"\\]|\\.)*")(\s*:)?|[{}]/g)) {
    if (m[0] === '{') open.push(new Set());
    else if (m[0] === '}') open.pop();
    else if (m[2] !== undefined) {
      const key = JSON.parse(m[1]) as string;
      const keys = open[open.length - 1];
      if (keys.has(key)) duplicates.push(key);
      keys.add(key);
    }
  }
  return duplicates;
}

export function manifestProblems(manifest: SuiteManifest, integrationFilesOnDisk: readonly string[], exists: (path: string) => boolean): string[] {
  const problems: string[] = [];
  if (manifest?.version !== 1 || !Array.isArray(manifest.profiles) || !Array.isArray(manifest.optional) || typeof manifest.files !== 'object') {
    return ['the manifest does not have the version 1 shape'];
  }
  const ids = new Set<string>();
  for (const p of manifest.profiles) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.id ?? '')) problems.push(`profile id '${p.id}' is not a lower-case slug`);
    if (ids.has(p.id)) problems.push(`profile '${p.id}' is declared twice`);
    ids.add(p.id);
    if (!SOURCES.includes(p.source) || SOURCE_DATA[p.source] !== p.data) problems.push(`profile '${p.id}': source '${p.source}' does not give data '${p.data}'`);
    if (p.mode !== 'per-file' && p.mode !== 'shared') problems.push(`profile '${p.id}': unknown mode '${p.mode}'`);
    if (!(p.timeoutMinutes > 0)) problems.push(`profile '${p.id}': timeoutMinutes must be positive`);
    if (!(p.expectedMinutes > 0) || p.expectedMinutes > p.timeoutMinutes) problems.push(`profile '${p.id}': expectedMinutes must be positive and at most timeoutMinutes`);
    if (p.contract !== undefined && !DEDICATED_PROFILES[p.contract]) problems.push(`profile '${p.id}': unknown contract '${p.contract}'`);
    if (!Object.values(manifest.files).some((f) => Object.hasOwn(f.minPassed ?? {}, p.id))) problems.push(`profile '${p.id}' has no files`);
  }
  for (const o of manifest.optional) {
    if (!isText(o.id) || !isText(o.reason) || !isText(o.how)) problems.push(`optional entry '${o.id}' needs an id, a reason and how to run it`);
  }
  for (const file of integrationFilesOnDisk) {
    if (!Object.hasOwn(manifest.files, file)) problems.push(`unassigned integration file: ${file} (add it to ${MANIFEST_PATH})`);
  }
  for (const [file, entry] of Object.entries(manifest.files)) {
    if (!exists(file)) problems.push(`assigned file does not exist: ${file}`);
    const assigned = Object.entries(entry.minPassed ?? {});
    if (assigned.length === 0) problems.push(`${file} is assigned to no profile`);
    for (const [id, min] of assigned) {
      if (!ids.has(id)) problems.push(`${file}: unknown profile '${id}'`);
      if (!Number.isInteger(min) || min < 1) problems.push(`${file}: minPassed for '${id}' must be a positive integer`);
    }
    const seen = new Set<string>();
    for (const s of entry.expectedSkips ?? []) {
      if (!isText(s.title) || !isText(s.reason)) problems.push(`${file}: an expected skip needs a title and a reason`);
      if (!Array.isArray(s.profiles) || s.profiles.length === 0) problems.push(`${file}: expected skip '${s.title}' names no profile`);
      for (const id of s.profiles ?? []) {
        if (!Object.hasOwn(entry.minPassed, id)) problems.push(`${file}: expected skip '${s.title}' names profile '${id}', which does not run the file`);
        if (seen.has(`${id}\0${s.title}`)) problems.push(`${file}: expected skip '${s.title}' is listed twice for '${id}'`);
        seen.add(`${id}\0${s.title}`);
      }
      if (s.passesIn) {
        if (!Object.hasOwn(entry.minPassed, s.passesIn.profile) || s.profiles.includes(s.passesIn.profile)) {
          problems.push(`${file}: '${s.title}' says it passes in '${s.passesIn.profile}', which does not run it`);
        }
      } else if (s.deselect) {
        problems.push(`${file}: '${s.title}' is deselected but passes nowhere (passesIn is required)`);
      }
    }
  }
  return problems;
}

export function profileFiles(manifest: SuiteManifest, profileId: string): string[] {
  return Object.keys(manifest.files).filter((f) => Object.hasOwn(manifest.files[f].minPassed, profileId)).sort();
}

export function skipsOf(manifest: SuiteManifest, file: string, profileId: string): ExpectedSkip[] {
  return (manifest.files[file]?.expectedSkips ?? []).filter((s) => s.profiles.includes(profileId));
}

/** The vitest -t pattern that leaves out exactly the profile's deselected cases, or null when there are none. */
export function deselectPattern(manifest: SuiteManifest, profileId: string): string | null {
  const titles = profileFiles(manifest, profileId)
    .flatMap((f) => skipsOf(manifest, f, profileId).filter((s) => s.deselect).map((s) => s.title));
  if (titles.length === 0) return null;
  return `^(?!\\s*(?:${titles.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\s*$)`;
}

export type FileRow = { file: string; passed: number; failed: number; skipped: number; minPassed: number };
export type ProfileVerdict = {
  ok: boolean; passed: number; failed: number; skipped: number; files: FileRow[]; problems: string[]; notes: string[];
  skips: { file: string; title: string; reason: string }[];
};

const norm = (p: string) => p.replace(/\\/g, '/');
const isFile = (reported: string, file: string) => norm(reported) === file || norm(reported).endsWith(`/${file}`);

/** The verdict on one profile's vitest JSON report and exit code. Every problem is listed; one is enough to fail. */
export function evaluateProfileReport(
  manifest: SuiteManifest, profileId: string, report: VitestJsonReport, vitestExit: number | null, env: Env = {},
): ProfileVerdict {
  const problems: string[] = [];
  const notes: string[] = [];
  const rows: FileRow[] = [];
  const skips: ProfileVerdict['skips'] = [];
  const profile = manifest.profiles.find((p) => p.id === profileId);
  const required = profileFiles(manifest, profileId);
  if (!profile || required.length === 0) problems.push(`profile '${profileId}' has no files`);
  if (vitestExit !== 0) problems.push(`the test process exited ${vitestExit === null ? 'on a signal' : vitestExit}, not 0`);
  if (report.success !== true) problems.push('vitest did not report success');

  for (const r of report.testResults) {
    if (!required.some((f) => isFile(r.name, f))) problems.push(`a file outside the profile ran: ${norm(r.name)}`);
  }
  for (const file of required) {
    const min = manifest.files[file].minPassed[profileId];
    const hits = report.testResults.filter((r) => isFile(r.name, file));
    if (hits.length !== 1) {
      problems.push(hits.length === 0 ? `required file did not run: ${file}` : `${file} is reported ${hits.length} times`);
      rows.push({ file, passed: 0, failed: 0, skipped: 0, minPassed: min });
      if (hits.length === 0) continue;
    }
    const tests: JsonAssertion[] = hits.flatMap((h) => h.assertionResults);
    const passed = tests.filter((t) => t.status === 'passed').length;
    const failed = tests.filter((t) => t.status === 'failed').length;
    const rest = tests.filter((t) => t.status !== 'passed' && t.status !== 'failed');
    if (hits.length === 1) rows.push({ file, passed, failed, skipped: rest.length, minPassed: min });
    if (tests.length === 0) problems.push(`${file}: collected zero tests`);
    else if (passed + failed === 0) problems.push(`${file}: every test was skipped`);
    for (const h of hits) {
      if (h.status !== 'passed' && failed === 0) problems.push(`${file}: failed outside any test${h.message ? `: ${h.message.split('\n')[0]}` : ''}`);
    }
    for (const t of tests.filter((x) => x.status === 'failed')) problems.push(`${file}: failed: ${t.fullName}`);
    if (passed < min) problems.push(`${file}: ${passed} passed, fewer than its floor ${min}`);

    const expected = skipsOf(manifest, file, profileId);
    const used = new Set<string>();
    for (const t of rest) {
      const skip = expected.find((s) => s.title === t.fullName);
      // A second skipped test with the same title is not the declared one.
      if (!skip || used.has(skip.title)) { problems.push(`${file}: unexpected ${t.status}: ${t.fullName}`); continue; }
      used.add(skip.title);
      skips.push({ file, title: skip.title, reason: skip.reason });
    }
    for (const s of expected.filter((x) => !used.has(x.title))) {
      const ran = tests.find((t) => t.fullName === s.title);
      if (!ran) problems.push(`${file}: the manifest expects a skip that no longer exists: ${s.title}`);
      else if (ran.status === 'passed') notes.push(`${file}: declared as a skip but passed (the manifest can drop it): ${s.title}`);
    }
  }
  const sum = (k: 'passed' | 'failed' | 'skipped') => rows.reduce((n, r) => n + r[k], 0);
  if (report.numPassedTests !== sum('passed') || report.numFailedTests !== sum('failed')) {
    problems.push(`report counters disagree: ${report.numPassedTests}/${report.numFailedTests} against ${sum('passed')}/${sum('failed')} counted`);
  }
  if (sum('passed') + sum('failed') === 0) problems.push('zero tests executed');
  if (profile?.contract) {
    const contract = DEDICATED_PROFILES[profile.contract];
    for (const p of evaluateDedicatedReport(report, contract.files, contract.expect(env)).problems) problems.push(`contract ${profile.contract}: ${p}`);
  }
  return { ok: problems.length === 0, passed: sum('passed'), failed: sum('failed'), skipped: sum('skipped'), files: rows, problems, notes, skips };
}

/**
 * Cross-profile proof: a case skipped in one profile because it runs in another must have PASSED there. Only profiles
 * present in `reports` are judged, so a partial run is not failed for what it did not select.
 */
export function crossProfileProblems(manifest: SuiteManifest, reports: Readonly<Record<string, VitestJsonReport>>): string[] {
  const problems: string[] = [];
  for (const [file, entry] of Object.entries(manifest.files)) {
    for (const s of entry.expectedSkips ?? []) {
      const where = s.passesIn;
      const report = where && reports[where.profile];
      if (!where || !report || !s.profiles.some((id) => reports[id])) continue;
      const n = report.testResults.filter((r) => isFile(r.name, file)).flatMap((r) => r.assertionResults)
        .filter((t) => t.status === 'passed' && t.fullName.includes(where.title)).length;
      if (n !== 1) problems.push(`${file}: '${s.title}' is skipped elsewhere but passed ${n} times in ${where.profile}, not once`);
    }
  }
  return problems;
}

/** The exact data class of a live database, or 'partial' when it is none of them. */
export function classifyDatabase(counts: SeedCounts, signal: TierPSignal | null): Exclude<DataClass, 'private-cluster'> | 'partial' {
  const tier = classifySeedTier(counts);
  if (tier === 'schema-only') return 'schema-only';
  if (tier === 'seeded') {
    const overlay = signal ? classifyTierP(signal) : 'partial';
    return overlay === 'present' ? 'tier-p' : overlay === 'absent' ? 'seeded' : 'partial';
  }
  const { clubs, organizations, afltables_source: source, players, matches, draft_picks: picks, award_winners: winners } = counts;
  return clubs > 0 && organizations > 0 && source > 0 && players + matches + picks + winners === 0 ? 'reference-only' : 'partial';
}

/**
 * What a run's state file proves. A runner that was killed cannot write its own end, so 'running' with its process gone is a failure, never a pass:
 * a wrapper that lost the exit code (30 December 2026) reads the truth here.
 */
export type RunState = { state: 'running' | 'ended'; pid: number; startTicks: string | null; child?: { pid: number; startTicks: string | null }; startedAt: string; updatedAt: string; head: string; exit: number | null; headline?: string; profile?: string; attempt?: string };
export function judgeRunState(run: RunState | null, ticksNow: (pid: number) => string | null): { exit: number; line: string } {
  if (!run) return { exit: EXIT.refused, line: 'no run was recorded here' };
  if (run.state === 'ended') return { exit: run.exit ?? EXIT.failed, line: `ENDED ${run.updatedAt}: ${run.headline ?? 'no headline'} (exit ${run.exit ?? 'missing'})` };
  const alive = run.startTicks !== null && ticksNow(run.pid) === run.startTicks;
  const where = run.profile ? ` in ${run.profile}, ${run.attempt}` : '';
  return alive ? { exit: EXIT.partial, line: `RUNNING since ${run.startedAt}${where} (pid ${run.pid}); no result yet` }
    : { exit: EXIT.failed, line: `DIED${where}: the runner (pid ${run.pid}, started ${run.startedAt}) is gone and recorded no end. No result; verified profiles are kept, use --resume` };
}

/** Refuses a budget that cannot hold the work: an outer limit that is too short ends a run after hours without a result. */
export function budgetProblem(profiles: readonly SuiteProfile[], budgetMinutes: number): string | null {
  const need = profiles.reduce((n, p) => n + p.expectedMinutes, 0);
  return budgetMinutes >= need ? null : `${budgetMinutes} minutes are left and ${profiles.map((p) => p.id).join(', ')} need about ${need} on a quiet host`;
}

export type Outcome = 'verified' | 'failed' | 'refused' | 'not-run';
export const EXIT = { full: 0, failed: 1, refused: 2, partial: 3, summary: 4 } as const;

/** The command's exit code and headline. Only every profile verified, in a complete selection, is a full pass. */
export function overallResult(manifest: SuiteManifest, outcomes: Readonly<Record<string, Outcome>>, crossProblems: number, dirty: boolean): { exit: number; headline: string } {
  const of = (o: Outcome) => manifest.profiles.filter((p) => (outcomes[p.id] ?? 'not-run') === o).map((p) => p.id);
  const total = manifest.profiles.length;
  if (of('failed').length || crossProblems) return { exit: EXIT.failed, headline: `FAILED: ${of('failed').join(', ') || 'cross-profile reconciliation'}` };
  if (of('refused').length) return { exit: EXIT.refused, headline: `REFUSED: ${of('refused').join(', ')} did not run` };
  const missing = of('not-run');
  if (of('verified').length === 0) return { exit: EXIT.refused, headline: 'REFUSED: no profile ran' };
  if (missing.length) return { exit: EXIT.partial, headline: `PARTIAL: ${total - missing.length} of ${total} profiles verified; NOT the full integration result. Not run: ${missing.join(', ')}` };
  if (dirty) return { exit: EXIT.partial, headline: `MODIFIED TREE: all ${total} profiles verified, but the result belongs to no revision; NOT the full integration result` };
  return { exit: EXIT.full, headline: `FULL PASS: all ${total} profiles verified` };
}
