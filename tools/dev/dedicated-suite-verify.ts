// tools-ops | CLI for run-dedicated-suite.sh: resolve a profile's targets, then verify the vitest JSON report
/**
 * AFLDB-ISSUE-415. Two subcommands, both read-only (no database, no network, no writes):
 *
 *   targets --profile <name> --base <db> --copy <db>
 *       Exit 2 (refusal) if the profile cannot run on these names or the environment lacks what it needs.
 *       Otherwise prints `FILE\t<path>` per test file and one `PREP\t<arg>\t<arg>…` line per prepare command (in order).
 *   check-expect --min-passed <n> [--require <title>]... [--allow-skip <regex>]...   (exit 2 on an invalid value)
 *   verify --report <vitest json> (--profile <name> | --min-passed <n> [--require <title>]... [--allow-skip <regex>]...)
 *          [--file <path>]...
 *       Exit 0 only when the report proves the expected execution (tools/dev/dedicated-suite-core.ts); exit 1 otherwise,
 *       listing every problem. Prints the counts either way: passed, failed, skipped (declared skips by reason).
 */
import { existsSync } from 'node:fs';

import {
  checkDedicatedTargets, DEDICATED_PROFILES, DedicatedRefusal, evaluateDedicatedReport, freeFormExpectation,
  readVitestJsonReport,
} from './dedicated-suite-core';

const me = 'dedicated-suite-verify';

function take(argv: string[], flag: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === flag) {
      const v = argv[i + 1];
      if (v === undefined || v.startsWith('--')) throw new DedicatedRefusal(`${flag} needs a value`);
      out.push(v); i++;
    }
  }
  return out;
}
const one = (argv: string[], flag: string): string | undefined => {
  const v = take(argv, flag);
  if (v.length > 1) throw new DedicatedRefusal(`${flag} given more than once`);
  return v[0];
};

function main(argv: string[]): number {
  const [cmd, ...rest] = argv;
  const known = new Set(['--profile', '--base', '--copy', '--report', '--min-passed', '--require', '--allow-skip', '--file']);
  for (let i = 0; i < rest.length; i += 2) if (!known.has(rest[i])) throw new DedicatedRefusal(`unexpected argument '${rest[i]}'`);
  if (cmd === 'targets') {
    const profile = one(rest, '--profile'); const base = one(rest, '--base'); const copy = one(rest, '--copy');
    if (!profile || !base || !copy) throw new DedicatedRefusal('targets needs --profile, --base and --copy');
    const files = checkDedicatedTargets(profile, base, copy, process.env);
    for (const f of files) {
      if (!existsSync(f)) throw new DedicatedRefusal(`profile ${profile}: test file ${f} does not exist (run from the checkout root)`);
      console.log(`FILE\t${f}`);
    }
    for (const argv of DEDICATED_PROFILES[profile].prepare?.(process.env) ?? []) {
      if (argv.some((a) => a.includes('\t') || a.includes('\n'))) throw new DedicatedRefusal('a prepare argument contains a tab or newline');
      console.log(['PREP', ...argv].join('\t'));
    }
    return 0;
  }
  if (cmd === 'verify') {
    const reportPath = one(rest, '--report');
    if (!reportPath) throw new DedicatedRefusal('verify needs --report');
    const profileName = one(rest, '--profile');
    const minPassed = one(rest, '--min-passed');
    if (Boolean(profileName) === Boolean(minPassed)) throw new DedicatedRefusal('give exactly one of --profile or --min-passed');
    let files = take(rest, '--file');
    let expectation;
    if (profileName) {
      const profile = DEDICATED_PROFILES[profileName];
      if (!profile) throw new DedicatedRefusal(`unknown profile '${profileName}'`);
      if (take(rest, '--require').length || take(rest, '--allow-skip').length) throw new DedicatedRefusal('--require/--allow-skip apply only without --profile');
      files = files.length ? files : profile.files;
      expectation = profile.expect(process.env);
    } else {
      expectation = freeFormExpectation(Number(minPassed), take(rest, '--require'), take(rest, '--allow-skip'));
    }
    if (files.length === 0) throw new DedicatedRefusal('no expected test file (--file)');
    const verdict = evaluateDedicatedReport(readVitestJsonReport(reportPath), files, expectation);
    const declared = Object.entries(verdict.declaredSkips).map(([why, n]) => `${n} declared (${why})`).join('; ');
    console.log(`${me}: passed ${verdict.passed}, failed ${verdict.failed}, skipped ${verdict.skipped}${declared ? ` [${declared}]` : ''}, todo ${verdict.todo}`);
    for (const p of verdict.problems) console.error(`${me}: FAIL: ${p}`);
    console.log(`${me}: ${verdict.ok ? 'VERIFIED' : 'NOT VERIFIED'}`);
    return verdict.ok ? 0 : 1;
  }
  if (cmd === 'check-expect') {
    // Review L1: the free-form expectation is validated before any database is created (exit 2 on a bad value).
    const minPassed = one(rest, '--min-passed');
    if (!minPassed || !/^[0-9]+$/.test(minPassed)) throw new DedicatedRefusal('--min-passed must be a positive integer');
    for (const p of take(rest, '--allow-skip')) {
      try { new RegExp(p); } catch (e) { throw new DedicatedRefusal(`--allow-skip '${p}' is not a valid regular expression: ${(e as Error).message}`); }
    }
    freeFormExpectation(Number(minPassed), take(rest, '--require'), take(rest, '--allow-skip'));
    return 0;
  }
  throw new DedicatedRefusal('usage: dedicated-suite-verify.ts targets|check-expect|verify …');
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (e) {
  if (e instanceof DedicatedRefusal) { console.error(`${me}: refused: ${e.message}`); process.exitCode = 2; }
  else throw e;
}
