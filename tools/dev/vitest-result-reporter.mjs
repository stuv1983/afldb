// tools-ops | vitest reporter that records what ran, for the verdict of tools/dev/run-vitest.mjs (AFLDB-ISSUE-445)
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export default class ResultReporter {
  onTestRunEnd(modules, unhandledErrors, reason) {
    const files = modules.map((m) => {
      const entry = { file: m.relativeModuleId.replaceAll('\\', '/'), state: m.state(), passed: 0, failed: [], skipped: [] };
      for (const test of m.children.allTests()) {
        const { state } = test.result();
        if (state === 'passed') entry.passed += 1;
        else if (state === 'failed') entry.failed.push(test.fullName);
        else entry.skipped.push(test.fullName);
      }
      return entry;
    });
    const path = process.env.AFLDB_VITEST_RESULT;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `${JSON.stringify({ reason, unhandledErrors: unhandledErrors.length, files }, null, 1)}\n`);
  }
}
