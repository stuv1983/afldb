import { join } from 'node:path';

import type { E2eLane } from './lane';

/**
 * Where a lane's browser state lives: `.playwright/` is git-ignored. Written 0600 by global-setup.ts; in the DEV
 * smoke lane it holds a short-lived beta claim. Relative to the working directory, which Playwright keeps as the
 * repository root for the runner and its workers.
 */
export function storageStatePath(lane: E2eLane): string {
  return join(process.cwd(), '.playwright', 'e2e-state', `${lane}.json`);
}
