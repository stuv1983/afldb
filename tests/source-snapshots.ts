// tests | Explicit failure helper for required gitignored source snapshots
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
/**
 * AFLDB-ISSUE-412: a test that reads a git-ignored source snapshot under `data/sources/` FAILS, naming
 * the snapshot and how to stage it, when the snapshot is absent. It never skips and never returns
 * early: a checkout without the data must not report a contract as verified.
 *
 * The inventory of those snapshots is `REQUIRED_SOURCE_SNAPSHOTS` in tools/dev/test-preflight-core.ts,
 * which `npm run test:preflight` checks before a long run. Staging and provenance: docs/testing.md,
 * section "Source snapshots".
 */
import { existsSync } from 'node:fs';

/** Throws (never skips) when a required git-ignored snapshot path is absent. */
export function requireSourceSnapshot(absolutePath: string, what: string): void {
  if (existsSync(absolutePath)) return;
  throw new Error(
    `Required git-ignored source snapshot is missing: ${absolutePath} (${what}). `
    + 'Stage it as docs/testing.md "Source snapshots" describes, then run npm run test:preflight. '
    + 'AFLDB-ISSUE-412: a missing snapshot fails the test; it is never skipped.',
  );
}
