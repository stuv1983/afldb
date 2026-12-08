// lib | Shared reader for the Next build id file
import { readFileSync } from 'node:fs';
import path from 'node:path';

let cachedBuildId: string | null | undefined;

/**
 * The running build's id, from the same BUILD_ID file server-cluster.mjs
 * already reads for its trace headers, read once per worker process and
 * cached. Moved here from src/app/api/health-event/route.ts (AFLDB-ISSUE-388,
 * R4-388-11) so the health route and /admin/settings share one reader.
 *
 * Falls back to null on any failure (a bare `next dev`, an unexpected
 * standalone layout) and NEVER throws: a missing build id must never be why a
 * report is dropped or a page fails.
 */
export function readBuildId(): string | null {
  if (cachedBuildId !== undefined) return cachedBuildId;
  for (const rel of ['.next/BUILD_ID', '../.next/BUILD_ID']) {
    try {
      cachedBuildId = readFileSync(path.join(process.cwd(), rel), 'utf8').trim();
      return cachedBuildId;
    } catch {
      // try the next candidate
    }
  }
  cachedBuildId = null;
  return cachedBuildId;
}
