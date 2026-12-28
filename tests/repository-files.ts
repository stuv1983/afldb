import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * AFLDB-ISSUE-445: the repository's own files for tests that read whole directories. Git names them (tracked, and new ones it does not
 * ignore), so staged source snapshots, build output and caches cost nothing: `data/` holds 75 tracked text files and, on a prepared
 * host, some 650 ignored ones. Lists and texts are kept for the test file, so several cases read the disk once.
 */
const root = join(__dirname, '..');
const lists = new Map<string, string[]>();
const texts = new Map<string, string>();

/** Repository-relative paths with forward slashes under `dirs`, sorted. */
export function repositoryFiles(...dirs: string[]): string[] {
  const key = dirs.join('\0');
  let files = lists.get(key);
  if (!files) {
    const r = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...dirs], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0) throw new Error(`git ls-files failed: ${r.stderr || r.error?.message}`);
    files = [...new Set(r.stdout.split('\0').filter(Boolean))].filter((f) => existsSync(join(root, f))).sort();
    if (files.length === 0) throw new Error(`git lists no file under ${dirs.join(', ')}`);
    lists.set(key, files);
  }
  return files;
}

export function repositoryText(path: string): string {
  let text = texts.get(path);
  if (text === undefined) texts.set(path, text = readFileSync(join(root, path), 'utf8'));
  return text;
}
