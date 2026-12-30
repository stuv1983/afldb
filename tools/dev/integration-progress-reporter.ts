// tools-ops | vitest reporter that writes one line per finished test file, at once, so a stopped run keeps its results and messages
/**
 * vitest prints failure messages and writes its JSON report only when the whole run ends. A run that is stopped before that (30 December 2026, eight
 * files) loses the reason of every failure. This reporter appends one JSON line per file to AFLDB_TEST_PROGRESS_FILE as soon as the file ends:
 * counts, time, every message, and the pressure on the host's disks. It judges nothing: the verdict stays with the JSON report.
 */
import { appendFileSync } from 'node:fs';
import { relative } from 'node:path';

import type { Reporter, TestModule } from 'vitest/node';

import { hostSample } from './host-pressure.mjs';

export const PROGRESS_ENV = 'AFLDB_TEST_PROGRESS_FILE';
export type ProgressLine = {
  file: string; state: string; passed: number; failed: number; skipped: number; ms: number;
  /** Errors of the file itself: imports, beforeAll, afterAll. With `failed` 0 the tests passed and the file failed around them. */
  fileErrors: string[]; testErrors: { test: string; message: string }[]; host: ReturnType<typeof hostSample>;
};
/** Messages are cut: a line is a record, not a log. A connection string never belongs in one. */
const clean = (e: { message?: string; stack?: string }) => (e.message ?? String(e)).replace(/(postgres(?:ql)?:\/\/)[^@\s]*@/g, '$1<hidden>@').slice(0, 2000);

export default class IntegrationProgressReporter implements Reporter {
  private readonly path = process.env[PROGRESS_ENV];

  onTestModuleEnd(module: TestModule): void {
    if (!this.path) return;
    try {
      const count = { passed: 0, failed: 0, skipped: 0 };
      const testErrors: ProgressLine['testErrors'] = [];
      const suiteErrors: string[] = [];
      for (const test of module.children.allTests()) {
        const r = test.result();
        if (r.state === 'passed' || r.state === 'failed' || r.state === 'skipped') count[r.state] += 1;
        if (r.state === 'failed') for (const e of r.errors) testErrors.push({ test: test.fullName, message: clean(e) });
      }
      for (const suite of module.children.allSuites()) for (const e of suite.errors()) suiteErrors.push(`${suite.fullName}: ${clean(e)}`);
      const line: ProgressLine = { file: relative(process.cwd(), module.moduleId).replace(/\\/g, '/'), state: module.state(), ...count, ms: Math.round(module.diagnostic().duration),
        fileErrors: [...module.errors().map(clean), ...suiteErrors], testErrors: testErrors.slice(0, 20), host: hostSample() };
      appendFileSync(this.path, `${JSON.stringify(line)}\n`);
    } catch (error) {
      console.error(`integration-progress-reporter: ${(error as Error).message}`); // a lost record is not a failed test
    }
  }
}
