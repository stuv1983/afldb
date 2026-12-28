import type { FullConfig, FullResult, Reporter, Suite } from '@playwright/test/reporter';

/**
 * AFLDB-ISSUE-445: Playwright exits 0 when tests are skipped, even when all of them are. With this reporter in a config, a run fails
 * when a test was skipped that `allowed` does not name (`project › file › title`; 'any' for a lane that skips by its settings), or when no test passed. `--reporter` on the command
 * line replaces it; tools/dev/run-e2e-designs.ts does that and judges the JSON report itself.
 */
export function skipProblems(tests: readonly { id: string; outcome: string }[], allowed: readonly string[] | 'any'): string[] {
  const problems = tests.filter((t) => t.outcome === 'skipped' && allowed !== 'any' && !allowed.includes(t.id)).map((t) => `skipped or did not run: ${t.id}`);
  if (!tests.some((t) => t.outcome === 'expected' || t.outcome === 'flaky')) problems.push('no test passed');
  return problems;
}

export default class NoSilentSkipReporter implements Reporter {
  private suite?: Suite;
  constructor(private options: { allowed?: readonly string[] | 'any' } = {}) {}
  onBegin(_config: FullConfig, suite: Suite): void { this.suite = suite; }
  printsToStdio(): boolean { return false; }
  async onEnd(result: FullResult): Promise<{ status: FullResult['status'] } | undefined> {
    if (result.status !== 'passed' || process.argv.includes('--list')) return undefined;
    const problems = skipProblems((this.suite?.allTests() ?? []).map((t) => ({ id: t.titlePath().slice(1).join(' › '), outcome: t.outcome() })),
      this.options.allowed ?? []);
    if (problems.length === 0) return undefined;
    console.error(`\nFAILED: ${problems.length} problem(s) that Playwright itself does not count\n${problems.map((p) => `  ${p}`).join('\n')}`);
    return { status: 'failed' };
  }
}
