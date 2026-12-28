// tools-ops | Whether a file is the program that was started, or was imported by another one (AFLDB-ISSUE-445)
/**
 * `if (startedDirectly(import.meta.url)) main();`
 *
 * Node gives `import.meta.url` with links resolved and `process.argv[1]` as typed. Comparing them as text is false when the checkout is
 * reached through a symlink or a Windows junction; the program then does nothing and exits 0. This compares the real files.
 */
import { realpathSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** @param {string} url `import.meta.url` of the caller @param {string | undefined} started */
export function startedDirectly(url, started = process.argv[1]) {
  if (!started) return false;
  const file = realpathSync.native(fileURLToPath(url));
  try { return realpathSync.native(started) === file; } catch { /* typed without its extension, or not a file at all (`node -e`) */ }
  try { return join(realpathSync.native(dirname(started)), basename(started)) === file.replace(/\.[cm]?[jt]s$/, ''); } catch { return false; }
}
