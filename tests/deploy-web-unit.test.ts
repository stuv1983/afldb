import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { mkdtemp, mkdir, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { ColemanContractError } from '@afldb/derived';

import { loadColemanContract } from '@/db/queries/coleman-inputs';
import { loadSeasonRegistry } from '@/lib/seasons/sealed-seasons';

import {
  findEnvFiles,
  findEnvFilesRecursive,
  removeEnvFiles,
} from '../tools/build/env-in-standalone.mjs';
import {
  STANDALONE_RUNTIME_FILES,
  checkRuntimeFiles,
  copyRuntimeFiles,
} from '../tools/build/standalone-runtime-files.mjs';

/**
 * AFLDB-ISSUE-220 — the web unit's credential boundary.
 *
 * `deploy/afldb.service` is the only thing standing between the
 * internet-facing process and every DSN `.env` carries: `EnvironmentFile=`
 * loads the whole file, and `UnsetEnvironment=` is a hand-typed deny list
 * that silently misses any `*_DATABASE_URL` added to `.env.example` after
 * it was last edited — AFLDB-ISSUE-146 did exactly this to the two
 * code-test DSNs, and they reached the running DEV process unnoticed
 * (AFLDB-ISSUE-220 E4/E5). This suite derives the full DSN name set from
 * `.env.example` — the tracked, complete template — on every run, rather
 * than hand-typing a second copy of the same list, so a future DSN addition
 * fails this test instead of shipping live.
 */
describe('AFLDB-ISSUE-220 — web unit credential boundary', () => {
  const unit = readFileSync('deploy/afldb.service', 'utf8');
  const envExample = readFileSync('.env.example', 'utf8');

  const KEPT = ['DATABASE_URL', 'AFLDB_AUTH_DATABASE_URL', 'AFLDB_IMPORT_DATABASE_URL'];

  const allDsnNames = Array.from(
    new Set(Array.from(envExample.matchAll(/^#?\s*([A-Z_]*DATABASE_URL)=/gm), (m) => m[1])),
  );

  it('.env.example defines DSNs beyond the three the web process keeps', () => {
    // Guards the derivation itself: if this ever shrank to 3, the
    // per-name loop below would pass vacuously and stop proving anything.
    expect(allDsnNames.length).toBeGreaterThan(KEPT.length);
    expect(allDsnNames).toEqual(expect.arrayContaining(KEPT));
  });

  it('loads .env, then keeps exactly app, auth and import', () => {
    expect(unit).toContain('EnvironmentFile=/home/arm/projects/afldb/.env');
    for (const name of KEPT) {
      expect(unit).not.toMatch(new RegExp(`^UnsetEnvironment=.*\\b${name}\\b`, 'm'));
    }
  });

  const denied = allDsnNames.filter((name) => !KEPT.includes(name));

  it('has at least one DSN left to deny', () => {
    expect(denied.length).toBeGreaterThan(0);
  });

  it.each(denied)('unsets %s', (name) => {
    expect(unit).toMatch(new RegExp(`^UnsetEnvironment=.*\\b${name}\\b`, 'm'));
  });
});

describe('AFLDB-ISSUE-220 — standalone build ships no credential file', () => {
  it('removes .env files copied into the standalone tree and leaves everything else', async () => {
    const scratch = await mkdtemp(join(tmpdir(), 'afldb-issue-220-standalone-'));
    try {
      await writeFile(join(scratch, '.env'), 'DATABASE_URL=postgresql://example\n');
      await writeFile(join(scratch, '.env.production'), 'DATABASE_URL=postgresql://example\n');
      await mkdir(join(scratch, 'static'));
      await writeFile(join(scratch, 'server.js'), '// not a credential file\n');

      const remaining = await removeEnvFiles(scratch);

      expect(remaining).toEqual([]);
      expect(await findEnvFiles(scratch)).toEqual([]);
      const untouched = await readdir(scratch);
      expect(untouched.sort()).toEqual(['server.js', 'static']);
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
  });

  it('prepare-standalone.mjs refuses to ship if a .env file survives removal', () => {
    const wrapper = readFileSync('tools/build/prepare-standalone.mjs', 'utf8');
    expect(wrapper).toContain('removeEnvFiles(standalone)');
    expect(wrapper).toMatch(/remainingEnvFiles\.length > 0[\s\S]*?process\.exit\(1\)/);
  });

  it('detects a nested credential file that top-level cleanup leaves, and deletes nothing nested', async () => {
    const scratch = await mkdtemp(join(tmpdir(), 'afldb-issue-220-nested-'));
    try {
      await writeFile(join(scratch, '.env'), 'DATABASE_URL=postgresql://example\n');
      await mkdir(join(scratch, 'nested', 'app'), { recursive: true });
      await writeFile(join(scratch, 'nested', 'app', '.env.production'), 'X=1\n');
      await writeFile(join(scratch, 'nested', 'app', 'server.js'), '// ordinary\n');
      await mkdir(join(scratch, 'node_modules', 'pkg'), { recursive: true });
      await writeFile(join(scratch, 'node_modules', 'pkg', 'index.js'), '// ordinary\n');
      await writeFile(join(scratch, 'node_modules', 'pkg', '.envrc-not-env'), 'ordinary\n');

      expect(await removeEnvFiles(scratch)).toEqual([]);
      expect(await findEnvFilesRecursive(scratch)).toEqual(['nested/app/.env.production']);

      // Reported, never removed; ordinary nested files are untouched.
      expect(await readFile(join(scratch, 'nested', 'app', '.env.production'), 'utf8')).toBe('X=1\n');
      expect(await readFile(join(scratch, 'nested', 'app', 'server.js'), 'utf8')).toBe('// ordinary\n');
      expect((await readdir(join(scratch, 'node_modules', 'pkg'))).sort()).toEqual([
        '.envrc-not-env',
        'index.js',
      ]);
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
  });

  it('reports sorted relative POSIX paths, deterministically', async () => {
    const scratch = await mkdtemp(join(tmpdir(), 'afldb-issue-220-sorted-'));
    try {
      await mkdir(join(scratch, 'z'), { recursive: true });
      await mkdir(join(scratch, 'a', 'b'), { recursive: true });
      await writeFile(join(scratch, 'z', '.env'), '');
      await writeFile(join(scratch, 'a', 'b', '.env.local'), '');
      await writeFile(join(scratch, '.env.production'), '');

      const expected = ['.env.production', 'a/b/.env.local', 'z/.env'];
      expect(await findEnvFilesRecursive(scratch)).toEqual(expected);
      expect(await findEnvFilesRecursive(scratch)).toEqual(expected);
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
  });

  it('never follows a symlinked directory', async () => {
    const scratch = await mkdtemp(join(tmpdir(), 'afldb-issue-220-link-'));
    const outside = await mkdtemp(join(tmpdir(), 'afldb-issue-220-outside-'));
    try {
      await writeFile(join(outside, '.env'), 'DATABASE_URL=postgresql://example\n');
      // 'junction' needs no elevation on Windows; elsewhere it is an ordinary directory symlink.
      await symlink(outside, join(scratch, 'linked'), 'junction');

      expect(await readdir(join(scratch, 'linked'))).toEqual(['.env']);
      expect(await findEnvFilesRecursive(scratch)).toEqual([]);
    } finally {
      await rm(scratch, { recursive: true, force: true });
      await rm(outside, { recursive: true, force: true });
    }
  });

  it('works from names only: the helper never opens a file', () => {
    const helper = readFileSync('tools/build/env-in-standalone.mjs', 'utf8');
    expect(helper).toMatch(/import \{ readdir, rm \} from 'node:fs\/promises';/);
    expect(helper).not.toMatch(/readFile|createReadStream|\bopen\(/);
  });

  it('prepare-standalone.mjs refuses to ship if a .env-named file survives anywhere in the tree', () => {
    const wrapper = readFileSync('tools/build/prepare-standalone.mjs', 'utf8');
    expect(wrapper).toMatch(
      /const nestedEnvFiles = await findEnvFilesRecursive\(standalone\);\s*if \(nestedEnvFiles\.length > 0\) \{[\s\S]*?process\.exit\(1\);/,
    );
    // The scan runs after every copy into the tree, so nothing copied later escapes it.
    const scanAt = wrapper.indexOf('findEnvFilesRecursive(standalone)');
    for (const lastCopy of ["join(standalone, 'public')", "join(standalone, 'deploy', 'coming-soon')"]) {
      expect(wrapper.indexOf(lastCopy)).toBeGreaterThan(-1);
      expect(scanAt).toBeGreaterThan(wrapper.indexOf(lastCopy));
    }
  });
});

/**
 * V2-GAP-036 — the standalone bundle must hold every repository file the server reads at runtime
 * through a `process.cwd()` path. The production build omitted the Coleman derivation contract, so
 * every Coleman compare and publish was refused there while the repository-root suites passed.
 */
describe('V2-GAP-036 — standalone bundle ships the runtime reference files', () => {
  /**
   * How src/ names a repository file: a `'data'|'tools', …, '<name>.json'` segment list (every server
   * loader today) or one `'data/…/<name>.json'` string, in either quote style.
   */
  const PATHS = /(['"])(?:data|tools)\1(?:\s*,\s*(['"])[^'"\n]+\2)*\s*,\s*(['"])[^'"\n]+\.json\3|(['"])(?:data|tools)\/[^'"\n]+\.json\4/g;
  /** CLI-only code the server never imports (asserted below), whose paths resolve at the repository root. */
  const CLI_ONLY = 'src/lib/rollover/';

  function sourceFiles(dir = 'src'): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = `${dir}/${entry.name}`;
      if (entry.isDirectory()) return sourceFiles(path);
      return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
    });
  }

  function runtimeReadsInSrc(): Map<string, string[]> {
    const reads = new Map<string, string[]>();
    for (const path of sourceFiles().filter((p) => !p.startsWith(CLI_ONLY))) {
      for (const match of readFileSync(path, 'utf8').matchAll(PATHS)) {
        const file = Array.from(match[0].matchAll(/['"]([^'"]+)['"]/g), (m) => m[1]).join('/');
        reads.set(file, [...(reads.get(file) ?? []), path]);
      }
    }
    return reads;
  }

  it(`${CLI_ONLY} is imported by no other src/ module, so its repository paths never run in the server`, () => {
    const importers = sourceFiles().filter((p) => !p.startsWith(CLI_ONLY) && /lib\/rollover/.test(readFileSync(p, 'utf8')));
    expect(importers).toEqual([]);
  });

  it('lists every data/ and tools/ JSON file a src/ loader reads, and the Coleman contract among them', () => {
    const reads = runtimeReadsInSrc();
    // Guards the scan itself: it must keep finding the loaders this gap was about.
    expect(reads.get('data/reference/coleman-derivation.json')).toEqual(['src/db/queries/coleman-inputs.ts']);
    expect(reads.get('data/reference/seasons.json')).toEqual(['src/lib/seasons/sealed-seasons.ts']);
    for (const [file, readers] of reads) {
      expect(STANDALONE_RUNTIME_FILES, `${file} is read by ${readers.join(', ')}`).toContain(file);
    }
  });

  it('every listed file exists in the repository', () => {
    for (const file of STANDALONE_RUNTIME_FILES) expect(existsSync(file), file).toBe(true);
  });

  it('copies the files into a standalone-shaped tree, where the Coleman and season loaders read them', async () => {
    const scratch = await mkdtemp(join(tmpdir(), 'afldb-gap-036-standalone-'));
    try {
      expect((await checkRuntimeFiles(process.cwd(), scratch)).map((p) => p.file))
        .toEqual(['server.js', ...STANDALONE_RUNTIME_FILES]);
      expect((await checkRuntimeFiles(process.cwd(), scratch)).slice(1).map((p) => p.problem))
        .toEqual(STANDALONE_RUNTIME_FILES.map(() => 'missing from the bundle'));
      expect(() => loadColemanContract(scratch)).toThrow(ColemanContractError);

      await writeFile(join(scratch, 'server.js'), '// standalone entry point\n');
      await copyRuntimeFiles(process.cwd(), scratch);

      expect(await checkRuntimeFiles(process.cwd(), scratch)).toEqual([]);
      expect(loadColemanContract(scratch)).toEqual(loadColemanContract(process.cwd()));
      expect(loadSeasonRegistry(scratch)).toEqual(loadSeasonRegistry(process.cwd()));
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
  });

  it('reports a bundle file that differs from the repository copy', async () => {
    const scratch = await mkdtemp(join(tmpdir(), 'afldb-gap-036-differs-'));
    try {
      await writeFile(join(scratch, 'server.js'), '// standalone entry point\n');
      await copyRuntimeFiles(process.cwd(), scratch);
      await writeFile(join(scratch, 'data', 'reference', 'coleman-derivation.json'), '{}\n');
      expect(await checkRuntimeFiles(process.cwd(), scratch)).toEqual([
        { file: 'data/reference/coleman-derivation.json', problem: 'differs from the repository file' },
      ]);
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
  });

  it('names a file missing from the repository instead of failing the copy', async () => {
    const scratch = await mkdtemp(join(tmpdir(), 'afldb-gap-036-absent-'));
    try {
      await writeFile(join(scratch, 'server.js'), '// standalone entry point\n');
      const files = ['data/reference/seasons.json', 'data/reference/no-such-runtime-file.json'];
      await copyRuntimeFiles(process.cwd(), scratch, files);
      expect(await checkRuntimeFiles(process.cwd(), scratch, files)).toEqual([
        { file: 'data/reference/no-such-runtime-file.json', problem: 'missing from the repository' },
      ]);
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
  });

  it('prepare-standalone.mjs copies, then refuses to ship unless every file checks out', () => {
    const wrapper = readFileSync('tools/build/prepare-standalone.mjs', 'utf8');
    expect(wrapper).toMatch(
      /await copyRuntimeFiles\(root, standalone\);\s*const runtimeFileProblems = await checkRuntimeFiles\(root, standalone\);\s*if \(runtimeFileProblems\.length > 0\) \{[\s\S]*?process\.exit\(1\);/,
    );
    // The credential scan runs after this copy too.
    expect(wrapper.indexOf('findEnvFilesRecursive(standalone)')).toBeGreaterThan(wrapper.indexOf('copyRuntimeFiles(root, standalone)'));
  });
});

describe('AFLDB-ISSUE-220 — docs/deployment.md agrees with the unit', () => {
  const doc = readFileSync('docs/deployment.md', 'utf8');

  it('documents the current three-DSN web process boundary, not the pre-066 one', () => {
    expect(doc).not.toMatch(/holds only `DATABASE_URL`, which cannot write/);
    expect(doc).toMatch(/DATABASE_URL.*AFLDB_AUTH_DATABASE_URL.*AFLDB_IMPORT_DATABASE_URL|AFLDB_IMPORT_DATABASE_URL.*afldb_import/s);
  });

  it('lists every DSN name .env.example defines', () => {
    const envExample = readFileSync('.env.example', 'utf8');
    const allDsnNames = Array.from(
      new Set(Array.from(envExample.matchAll(/^#?\s*([A-Z_]*DATABASE_URL)=/gm), (m) => m[1])),
    );
    for (const name of allDsnNames) {
      expect(doc).toContain(name);
    }
  });
});

/**
 * AFLDB-ISSUE-352 — a scheduled backup, a weekly restore verification, an off-host copy and a monitor probe.
 *
 * `tools/maintenance/scheduled-backup.sh` WRAPS backup.sh and restore-test.sh (whose text is pinned by
 * tests/restore-test.test.sh and tests/db-promotion-check.test.ts) and is exercised here against stub tools in a sandbox:
 * no database is touched and nothing is written outside the sandbox. The real wrapper over a real cluster was rehearsed
 * separately (docs/v2/evidence/remediation-20261114/hostops/README.md).
 */
describe.runIf(process.platform === 'linux')('AFLDB-ISSUE-352 — scheduled backup wrapper and units', () => {
  const WRAPPER = join(process.cwd(), 'tools', 'maintenance', 'scheduled-backup.sh');
  const root = mkdtempSync(join(tmpdir(), 'afldb-352-'));
  const tools = join(root, 'tools');
  const bin = join(root, 'bin');
  mkdirSync(tools);
  mkdirSync(bin);
  writeFileSync(join(tools, 'backup.sh'), [
    '#!/usr/bin/env bash',
    "dir=''; while [ $# -gt 0 ]; do case $1 in --dir) dir=$2; shift 2;; *) shift;; esac; done",
    '[ "${FAKE_BACKUP_RC:-0}" != 0 ] && { echo "pg_dump failed" >&2; exit "$FAKE_BACKUP_RC"; }',
    'stamp=$(date +%Y%m%d-%H%M%S)$RANDOM; target="$dir/afldb_prod-$stamp.dump"',
    'echo "==> Backing up afldb_prod to $target"; printf "dump %s" "$stamp" > "$target"; echo "==> Done."',
  ].join('\n'));
  // restore-test.sh stub: the Nth call exits with the Nth number of FAKE_RESTORE_SEQ (comma separated; the last repeats).
  writeFileSync(join(tools, 'restore-test.sh'), [
    '#!/usr/bin/env bash',
    'n=$(cat "$FAKE_RESTORE_COUNT" 2>/dev/null || echo 0); n=$((n + 1)); echo "$n" > "$FAKE_RESTORE_COUNT"',
    'echo "restore-test stub got $1" >> "$FAKE_RESTORE_COUNT.args"',
    'IFS=, read -r -a seq <<< "${FAKE_RESTORE_SEQ:-0}"; i=$((n - 1)); [ "$i" -ge "${#seq[@]}" ] && i=$((${#seq[@]} - 1))',
    'exit "${seq[$i]}"',
  ].join('\n'));
  writeFileSync(join(bin, 'pg_restore'), '#!/usr/bin/env bash\nexit 0\n');
  for (const f of [join(tools, 'backup.sh'), join(tools, 'restore-test.sh'), join(bin, 'pg_restore')]) chmodSync(f, 0o755);

  let n = 0;
  const baseEnv = (dir: string, extra: Record<string, string | undefined> = {}) => {
    const full: Record<string, string | undefined> = {
      PATH: `${bin}:${process.env.PATH}`, HOME: root, AFLDB_BACKUP_TOOLS_DIR: tools, AFLDB_BACKUP_DIR: dir,
      AFLDB_VERIFY_RETRY_SECONDS: '0', FAKE_RESTORE_COUNT: join(root, `count${n}`), ...extra,
    };
    for (const key of Object.keys(full)) if (full[key] === undefined) delete full[key];
    return full as NodeJS.ProcessEnv;
  };
  const run = (mode: string, env: Record<string, string | undefined> = {}) => {
    n += 1;
    const dir = join(root, `case${n}`);
    const r = spawnSync('bash', [WRAPPER, mode], { encoding: 'utf8', env: baseEnv(dir, env) });
    return {
      ...r, dir, out: `${r.stdout}${r.stderr}`,
      state: (f: string) => (existsSync(join(dir, '.state', f)) ? readFileSync(join(dir, '.state', f), 'utf8') : null),
    };
  };
  const status = (dir: string) => spawnSync('bash', [WRAPPER, 'status'], { encoding: 'utf8', env: baseEnv(dir) });

  it('refuses to guess its target: no AFLDB_BACKUP_DIR, or a relative one, is a configuration error and writes nothing', () => {
    const none = run('backup', { AFLDB_BACKUP_DIR: undefined });
    expect(none.status).toBe(2);
    expect(none.out).toMatch(/AFLDB_BACKUP_DIR must be set to an absolute path \(no default/);
    expect(run('backup', { AFLDB_BACKUP_DIR: 'backups' }).status).toBe(2);
    expect(run('nonsense').status).toBe(2);
    expect(existsSync(join(root, 'backups'))).toBe(false);
  });

  it('backup: writes a verifiable sha256 sidecar and state, logs the resolved target first, drops orphaned sidecars', () => {
    const dir = join(root, `case${n + 1}`);
    mkdirSync(join(dir, '.state'), { recursive: true });
    writeFileSync(join(dir, 'afldb_prod-gone.dump.sha256'), 'x  afldb_prod-gone.dump\n'); // its dump was pruned
    const ok = run('backup');
    expect(ok.status, ok.out).toBe(0);
    expect(ok.out.split('\n')[0]).toContain(`scheduled-backup: target: mode=backup dir=${dir} keep=14 offhost=none`);
    const dump = readdirSync(dir).find((f) => f.endsWith('.dump'))!;
    expect(readdirSync(dir)).not.toContain('afldb_prod-gone.dump.sha256');
    expect(spawnSync('sha256sum', ['-c', `${dump}.sha256`], { cwd: dir }).status).toBe(0);
    expect(JSON.parse(ok.state('last-backup.json')!)).toMatchObject({ file: dump, offhost: 'skipped' });
    expect(ok.state('FAILED-backup')).toBeNull();
  });

  it('a failing backup exits 1 and leaves a FAILED marker naming the step; the next success clears it', () => {
    const bad = run('backup', { FAKE_BACKUP_RC: '3' });
    expect(bad.status).toBe(1);
    expect(bad.out).toMatch(/AFLDB_BACKUP_FAILURE mode=backup step=backup exit=3/);
    expect(JSON.parse(bad.state('FAILED-backup')!)).toMatchObject({ mode: 'backup', step: 'backup', exit: 3 });
    expect(status(bad.dir).status).toBe(1);
    const again = spawnSync('bash', [WRAPPER, 'backup'], { encoding: 'utf8', env: baseEnv(bad.dir) });
    expect(again.status, again.stderr).toBe(0);
    expect(existsSync(join(bad.dir, '.state', 'FAILED-backup'))).toBe(false);
  });

  it('verify: restores the FRESH dump itself, retries a failed parity check once, and fails loudly after the second', () => {
    const pass = run('verify', { FAKE_RESTORE_SEQ: '1,0' });
    expect(pass.status, pass.out).toBe(0);
    expect(pass.out).toMatch(/restore verification failed; one retry/);
    const dump = readdirSync(pass.dir).find((f) => f.endsWith('.dump'))!;
    const arg = `restore-test stub got ${join(pass.dir, dump)}`;
    expect(readFileSync(`${join(root, `count${n}`)}.args`, 'utf8').trim().split('\n')).toEqual([arg, arg]);
    expect(JSON.parse(pass.state('last-verify.json')!)).toMatchObject({ file: dump, attempts: 2 });
    const fail = run('verify', { FAKE_RESTORE_SEQ: '1' });
    expect(fail.status).toBe(1);
    expect(JSON.parse(fail.state('FAILED-verify')!)).toMatchObject({ mode: 'verify', step: 'restore-test' });
    expect(existsSync(join(fail.dir, '.state', 'last-verify.json'))).toBe(false); // never "verified"
  });

  it('a backup success does not erase a failed verification; only a verify success does (review A-02)', () => {
    const ok = run('verify');
    expect(ok.status, ok.out).toBe(0);
    const env = (extra: Record<string, string> = {}) => baseEnv(ok.dir, extra);
    const failedVerify = spawnSync('bash', [WRAPPER, 'verify'], { encoding: 'utf8', env: env({ FAKE_RESTORE_SEQ: '1' }) });
    expect(failedVerify.status).toBe(1);
    // A failure unit firing is recorded too (it cannot name its mode).
    writeFileSync(join(ok.dir, '.state', 'FAILED-unit'), '2026-11-14T00:00:00Z\n');
    const backup = spawnSync('bash', [WRAPPER, 'backup'], { encoding: 'utf8', env: env() });
    expect(backup.status, backup.stderr).toBe(0);
    expect(existsSync(join(ok.dir, '.state', 'FAILED-verify'))).toBe(true);
    const probe = status(ok.dir);
    expect(probe.status).toBe(1);
    expect(probe.stdout).toMatch(/STATUS FAIL a run failed: .*"mode":"verify"/);
    // FAILED-unit survives a backup alone: the verify since its firing is older than it.
    expect(existsSync(join(ok.dir, '.state', 'FAILED-unit'))).toBe(true);
    const verified = spawnSync('bash', [WRAPPER, 'verify'], { encoding: 'utf8', env: env({ FAKE_RESTORE_SEQ: '0' }) });
    expect(verified.status, verified.stderr).toBe(0);
    expect(existsSync(join(ok.dir, '.state', 'FAILED-verify'))).toBe(false);
    expect(existsSync(join(ok.dir, '.state', 'FAILED-unit'))).toBe(false);
    expect(status(ok.dir).status).toBe(0);
  });

  // 22 Nov 2026 independent review: a successful dump with an unwritable state destination logged "backup ok", exited 0 and removed
  // FAILED-backup. Each state write and rename must succeed before success is claimed or a failure marker is cleared.
  it('an unwritable state record is a failure, never "backup ok": nonzero, prior record and marker kept, then a clean retry (review)', () => {
    const dir = join(root, `case${n + 1}`);
    const st = join(dir, '.state');
    mkdirSync(join(st, 'last-backup.json.tmp'), { recursive: true }); // the temporary path is occupied by a directory
    writeFileSync(join(st, 'last-backup.json'), '{"epoch":1,"file":"prior.dump"}\n');
    writeFileSync(join(st, 'FAILED-backup'), '{"mode":"backup","step":"backup","exit":3}\n');
    const bad = run('backup');
    expect(bad.status, bad.out).toBe(1);
    expect(bad.out).toMatch(/state write failed/);
    expect(bad.out).not.toMatch(/backup ok/);
    expect(bad.state('last-backup.json')).toBe('{"epoch":1,"file":"prior.dump"}\n'); // prior evidence untouched
    expect(JSON.parse(bad.state('FAILED-backup')!)).toMatchObject({ mode: 'backup', step: 'state-write' });
    expect(status(dir).status).toBe(1);
    rmSync(join(st, 'last-backup.json.tmp'), { recursive: true });
    const again = spawnSync('bash', [WRAPPER, 'backup'], { encoding: 'utf8', env: baseEnv(dir) });
    expect(again.status, `${again.stdout}${again.stderr}`).toBe(0);
    expect(existsSync(join(st, 'FAILED-backup'))).toBe(false);
    expect(JSON.parse(readFileSync(join(st, 'last-backup.json'), 'utf8')).file).not.toBe('prior.dump');
  });

  it('verify: an unwritable verification record (or backup record) fails, keeps the prior record and the FAILED marker, then a retry succeeds (review)', () => {
    const dir = join(root, `case${n + 1}`);
    const st = join(dir, '.state');
    mkdirSync(join(st, 'last-verify.json.tmp'), { recursive: true });
    writeFileSync(join(st, 'last-verify.json'), '{"epoch":1,"file":"prior.dump"}\n');
    writeFileSync(join(st, 'FAILED-verify'), '{"mode":"verify","step":"restore-test","exit":1}\n');
    const bad = run('verify');
    expect(bad.status, bad.out).toBe(1);
    expect(bad.out).not.toMatch(/verify ok/);
    expect(bad.state('last-verify.json')).toBe('{"epoch":1,"file":"prior.dump"}\n');
    expect(JSON.parse(bad.state('FAILED-verify')!)).toMatchObject({ mode: 'verify', step: 'verify-state-write' });
    rmSync(join(st, 'last-verify.json.tmp'), { recursive: true });
    mkdirSync(join(st, 'last-backup.json.tmp'), { recursive: true }); // now the BACKUP record inside verify is unwritable
    const bad2 = spawnSync('bash', [WRAPPER, 'verify'], { encoding: 'utf8', env: baseEnv(dir) });
    expect(bad2.status).toBe(1);
    expect(`${bad2.stdout}${bad2.stderr}`).not.toMatch(/verify ok/);
    expect(JSON.parse(readFileSync(join(st, 'FAILED-verify'), 'utf8'))).toMatchObject({ mode: 'verify', step: 'state-write' });
    rmSync(join(st, 'last-backup.json.tmp'), { recursive: true });
    const again = spawnSync('bash', [WRAPPER, 'verify'], { encoding: 'utf8', env: baseEnv(dir) });
    expect(again.status, `${again.stdout}${again.stderr}`).toBe(0);
    expect(existsSync(join(st, 'FAILED-verify'))).toBe(false);
    expect(JSON.parse(readFileSync(join(st, 'last-verify.json'), 'utf8')).file).not.toBe('prior.dump');
  });

  // R6 r7 (28 Nov 2026, DESIGN 3.3): the nightly dump is produced and sealed outside arm; its state record lives in
  // /var/lib/afldb-backup/state. status reads it only through the explicit absolute-path opt-in; unset keeps today's behaviour.
  it('status: AFLDB_BACKUP_SEALED_STATE_DIR (absolute, opt-in) is where the backup check reads last-backup.json (R6 r7)', () => {
    const ok = run('verify');
    expect(ok.status, ok.out).toBe(0);
    const sealed = join(root, `sealed${n}`);
    mkdirSync(sealed);
    const st = (extra: Record<string, string>) => spawnSync('bash', [WRAPPER, 'status'], { encoding: 'utf8', env: baseEnv(ok.dir, extra) });
    const absent = st({ AFLDB_BACKUP_SEALED_STATE_DIR: sealed });
    expect(absent.status).toBe(1);
    expect(absent.stdout).toContain(`STATUS FAIL backup: never recorded (${sealed}/last-backup.json absent)`);
    const now = Math.floor(Date.now() / 1000);
    writeFileSync(join(sealed, 'last-backup.json'),
      `{"epoch":${now},"ts":"x","file":"afldb_prod-20261128-022003.dump","sha256":"${'a'.repeat(64)}","bytes":9,"offhost":"skipped"}\n`);
    const fresh = st({ AFLDB_BACKUP_SEALED_STATE_DIR: sealed });
    expect(fresh.status, fresh.stdout).toBe(0);
    expect(fresh.stdout).toMatch(/STATUS ok {3}backup: afldb_prod-20261128-022003\.dump 0h ago/);
    writeFileSync(join(sealed, 'last-backup.json'), `{"epoch":${now - 40 * 3600},"file":"old.dump","offhost":"skipped"}\n`);
    expect(st({ AFLDB_BACKUP_SEALED_STATE_DIR: sealed }).status).toBe(1); // stale sealed record, although arm's own one is fresh
    expect(st({ AFLDB_BACKUP_SEALED_STATE_DIR: 'var/lib/afldb-backup/state' }).status).toBe(2);
    expect(status(ok.dir).status).toBe(0); // unset: unchanged
  });

  // The pull refuses a directory that is not the recorded volume's mount point (bounded-pull.md). A unit test cannot mount, so the two
  // tests of its other duties record the directory's own filesystem and answer for `mountpoint`; the refusal has its own test below.
  const asVolume = (dest: string) => {
    writeFileSync(`${dest}.lock`, '');
    writeFileSync(`${dest}.volume`, `fsid=${spawnSync('stat', ['-f', '-c', '%i', dest], { encoding: 'utf8' }).stdout}`);
    const mounted = `${dest}-bin`;
    mkdirSync(mounted);
    writeFileSync(join(mounted, 'mountpoint'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
    return mounted;
  };

  it('offhost-pull: binds each sidecar to its dump, refuses future stamps, and a flood cannot evict genuine copies (review A-03)', () => {
    const src = join(root, 'pull-src');
    const dest = join(root, 'pull-dest');
    mkdirSync(src); mkdirSync(dest);
    const env = { ...process.env, PATH: `${asVolume(dest)}:${bin}:${process.env.PATH}`, AFLDB_OFFHOST_FS_MIB: '99999999' }; // an ordinary directory here; the bound has its own tests
    const put = (name: string, sidecarName = name) => {
      writeFileSync(join(src, name), `dump ${name}`);
      const sha = spawnSync('sha256sum', [name], { cwd: src, encoding: 'utf8' }).stdout.split(' ')[0];
      writeFileSync(join(src, `${name}.sha256`), `${sha}  ${sidecarName}\n`);
    };
    const pull = (keep = 3) => spawnSync('bash', ['tools/maintenance/offhost-pull.sh', src, dest, '--keep', String(keep)], { encoding: 'utf8', env });
    const held = () => readdirSync(dest).filter((f) => f.endsWith('.dump') && !f.startsWith('.')).sort();

    const genuine = ['afldb_prod-20261101-022000.dump', 'afldb_prod-20261102-022000.dump', 'afldb_prod-20261103-022000.dump'];
    genuine.forEach((g) => put(g));
    const seed = pull();
    expect(seed.status, `${seed.stdout}${seed.stderr}`).toBe(0);
    expect(held()).toEqual(genuine);

    // A sidecar naming another (valid) file, and a dump stamped in the future, are quarantined, not kept.
    put('afldb_prod-20261104-022000.dump', genuine[0]);
    put('afldb_prod-29991231-000000.dump');
    const bad = pull();
    expect(bad.status).toBe(1);
    expect(bad.stdout).toMatch(/sidecar does not name this dump.*afldb_prod-20261104-022000\.dump/);
    expect(bad.stdout).toMatch(/stamped in the future.*afldb_prod-29991231-000000\.dump/);
    expect(held()).toEqual(genuine);
    for (const f of readdirSync(src)) if (f.startsWith('afldb_prod-20261104') || f.startsWith('afldb_prod-2999')) rmSync(join(src, f));
    for (const f of readdirSync(join(dest, 'quarantine'))) rmSync(join(dest, 'quarantine', f));

    // A flood of valid, later-named dumps in one pull prunes nothing and fails loudly.
    for (let d = 10; d < 41; d += 1) put(`afldb_prod-202610${String(d - 9).padStart(2, '0')}-0${String(d % 10)}0000.dump`);
    const flood = pull();
    expect(flood.status).toBe(1);
    expect(flood.stdout).toMatch(/ALERT: 31 new dumps verified in one run \(limit 3\); retention hold set, nothing deleted/);
    for (const g of genuine) expect(held()).toContain(g);
    const hold = join(dest, '.retention-hold');
    expect(readFileSync(hold, 'utf8')).toContain('afldb_prod-20261001-000000.dump');

    // AFLDB-ISSUE-352 closeout: the hold outlives the alerting run. Unchanged pulls verify nothing new, yet must still
    // delete nothing (before the fix the second pull pruned every genuine copy) and keep failing until an operator acts.
    const keptFiles = () => readdirSync(dest).filter((f) => !f.startsWith('.rsync')).sort();
    const afterFlood = keptFiles();
    for (const g of genuine) {
      expect(afterFlood).toEqual(expect.arrayContaining([g, `${g}.sha256`, `.verified-${g}`]));
    }
    for (let retry = 0; retry < 2; retry += 1) {
      const again = pull();
      expect(again.status, `${again.stdout}${again.stderr}`).toBe(1);
      expect(again.stdout).toMatch(/0 newly verified/);
      expect(again.stdout).toMatch(/retention hold in force/);
      expect(again.stdout).not.toMatch(/retention: removed/);
      expect(keptFiles()).toEqual(afterFlood);
    }

    // The operator's disposition: quarantine the batch they reject and lift the hold. Normal retention then applies
    // (KEEP newest by verification time), and a later healthy pull within the limit prunes as documented.
    for (const f of readdirSync(src)) if (f.startsWith('afldb_prod-202610')) rmSync(join(src, f));
    for (const f of readdirSync(dest)) if (f.includes('afldb_prod-202610')) rmSync(join(dest, f));
    rmSync(hold);
    const released = pull();
    expect(released.status, `${released.stdout}${released.stderr}`).toBe(0);
    expect(held()).toEqual(genuine);
    put('afldb_prod-20261104-022000.dump');
    const daily = pull();
    expect(daily.status, `${daily.stdout}${daily.stderr}`).toBe(0);
    expect(daily.stdout).toMatch(/retention: removed afldb_prod-20261101-022000\.dump/);
    expect(held()).toEqual([...genuine.slice(1), 'afldb_prod-20261104-022000.dump']);
    expect(existsSync(join(dest, `${genuine[0]}.sha256`))).toBe(false);
    expect(existsSync(join(dest, `.verified-${genuine[0]}`))).toBe(false);

    // R6 r10 (Astra case 1): a RECEIVED line only for a dump THIS run transferred in full and verified, never for possession.
    const rcv = (out: string) => [...out.matchAll(/offhost-pull: RECEIVED (afldb_prod-\d{8}-\d{6}\.dump) sha256=[0-9a-f]{64} bytes=\d+ size=\d+/g)].map((m) => m[1]);
    expect(rcv(seed.stdout)).toEqual(genuine);
    expect(rcv(daily.stdout)).toEqual(['afldb_prod-20261104-022000.dump']);
    expect(rcv(released.stdout)).toEqual([]); // nothing new crossed the wire
    // As in production, the source keeps fewer dumps than the off-host: drop from the fixture source each dump the destination's
    // retention pruned, so a later pull does not fetch it again (a genuine re-transfer that would be, and is, a receipt).
    const trimSrc = () => { const h = new Set(held()); for (const f of readdirSync(src)) if (f.endsWith('.dump') && !h.has(f)) { rmSync(join(src, f)); rmSync(join(src, `${f}.sha256`), { force: true }); } };
    // Pre-placed: the right dump and sidecar are already in the destination; --ignore-existing moves nothing; verified, not received.
    trimSrc(); put('afldb_prod-20261105-022000.dump');
    for (const f of ['afldb_prod-20261105-022000.dump', 'afldb_prod-20261105-022000.dump.sha256']) writeFileSync(join(dest, f), readFileSync(join(src, f)));
    const preplaced = pull();
    expect(preplaced.status, `${preplaced.stdout}${preplaced.stderr}`).toBe(0);
    expect(preplaced.stdout).toMatch(/verified afldb_prod-20261105-022000\.dump/);
    expect(rcv(preplaced.stdout)).toEqual([]);
    // Partial failure: a later source file is unreadable, rsync fails part-way: no receipt for any file of that run; the retry
    // receives the file it moves.
    trimSrc(); put('afldb_prod-20261106-022000.dump');
    chmodSync(join(src, 'afldb_prod-20261106-022000.dump'), 0o000);
    const partial = pull();
    expect(partial.status).toBe(1);
    expect(partial.stdout).toMatch(/rsync failed \(exit 23\); no receipt is issued for any file of this run/);
    expect(rcv(partial.stdout)).toEqual([]);
    chmodSync(join(src, 'afldb_prod-20261106-022000.dump'), 0o644);
    const retry = pull();
    expect(retry.status, `${retry.stdout}${retry.stderr}`).toBe(0);
    expect(rcv(retry.stdout)).toEqual(['afldb_prod-20261106-022000.dump']);
    // r10 round 2 (independent review F5): a partial left under .rsync-partial before the run is not a receipt, even when this run
    // completes the file and verifies it.
    trimSrc(); put('afldb_prod-20261107-022000.dump');
    mkdirSync(join(dest, '.rsync-partial'), { recursive: true });
    writeFileSync(join(dest, '.rsync-partial', 'afldb_prod-20261107-022000.dump'), 'dump');
    const resumed = pull();
    expect(resumed.status, `${resumed.stdout}${resumed.stderr}`).toBe(0);
    expect(resumed.stdout).toMatch(/not a receipt: afldb_prod-20261107-022000\.dump/);
    expect(rcv(resumed.stdout)).toEqual([]);
    // r10 round 2 (F6): the machine-readable receipt is written to fd 3, which rsync and ssh never get; callers parse fd 3 only.
    trimSrc(); put('afldb_prod-20261108-022000.dump');
    const fd3 = spawnSync('bash', ['-c', 'bash tools/maintenance/offhost-pull.sh "$1" "$2" --keep 3 3>&1 1>/dev/null 2>/dev/null', '_', src, dest], { encoding: 'utf8', env });
    expect(fd3.status).toBe(0);
    expect(fd3.stdout.trim().split('\n')).toEqual([expect.stringMatching(/^RECEIVED afldb_prod-20261108-022000\.dump sha256=[0-9a-f]{64} bytes=\d+ size=\d+$/)]);
  });

  it('offhost-pull: refuses a directory that is not on a bounded filesystem of its own, and touches nothing (AFLDB-ISSUE-352)', () => {
    const src = join(root, 'fs-src');
    const dest = join(root, 'fs-dest');
    mkdirSync(src); mkdirSync(dest);
    writeFileSync(join(src, 'afldb_prod-20261201-022000.dump'), 'dump');
    writeFileSync(join(dest, 'kept'), 'x');
    writeFileSync(`${dest}.lock`, '');
    const pull = (mib: string) => spawnSync('bash', ['tools/maintenance/offhost-pull.sh', src, dest], { encoding: 'utf8',
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, AFLDB_OFFHOST_FS_MIB: mib } });
    const small = pull('1');
    expect(small.status).toBe(1);
    expect(small.stdout).toContain('is it mounted?');
    expect(readdirSync(dest)).toEqual(['kept']);
    expect(pull('x').status).toBe(2);
  });

  it('offhost-pull: the copy directory stays 0700 after a pull from a 0750 source root, good run or failed (c23b F-B1)', () => {
    // QUALIFY-OFFHOST §3: the copy directory is 0700. Production's published directory is 0750 (install-backup.sh), and
    // rsync -a copies the transfer root's mode onto the destination, so without the post-rsync chmod it ends 0750.
    const src = join(root, 'fb1-src');
    const dest = join(root, 'fb1-dest');
    mkdirSync(src); mkdirSync(dest);
    const env = { ...process.env, PATH: `${asVolume(dest)}:${bin}:${process.env.PATH}`, AFLDB_OFFHOST_FS_MIB: '99999999' }; // an ordinary directory here; the bound has its own tests
    const put = (name: string) => {
      writeFileSync(join(src, name), `dump ${name}`);
      const sha = spawnSync('sha256sum', [name], { cwd: src, encoding: 'utf8' }).stdout.split(' ')[0];
      writeFileSync(join(src, `${name}.sha256`), `${sha}  ${name}\n`);
    };
    const pull = () => spawnSync('bash', ['tools/maintenance/offhost-pull.sh', src, dest, '--keep', '3'], { encoding: 'utf8', env });
    const mode = () => (statSync(dest).mode & 0o777).toString(8);
    put('afldb_prod-20261201-022000.dump');
    chmodSync(src, 0o750);
    const good = pull();
    expect(good.status, `${good.stdout}${good.stderr}`).toBe(0);
    expect(good.stdout).toMatch(/RECEIVED afldb_prod-20261201-022000\.dump/);
    expect(mode()).toBe('700');
    // A failed pull (one unreadable source file: rsync exits 23) also leaves the directory 0700.
    put('afldb_prod-20261202-022000.dump');
    chmodSync(join(src, 'afldb_prod-20261202-022000.dump'), 0o000);
    const failed = pull();
    expect(failed.status).toBe(1);
    expect(failed.stdout).toMatch(/rsync failed \(exit 23\)/);
    expect(mode()).toBe('700');
    chmodSync(join(src, 'afldb_prod-20261202-022000.dump'), 0o644);
  });

  it('off-host: copies, re-hashes and prunes at the destination; a missing destination keeps the local dump and fails the run', () => {
    const dest = join(root, 'offhost');
    mkdirSync(dest);
    for (const stamp of ['20250101-000000', '20250102-000000']) {
      writeFileSync(join(dest, `afldb_prod-${stamp}.dump`), 'old');
      writeFileSync(join(dest, `afldb_prod-${stamp}.dump.sha256`), 'x');
    }
    const ok = run('backup', { AFLDB_OFFHOST_DEST: dest, AFLDB_OFFHOST_KEEP: '2' });
    expect(ok.status, ok.out).toBe(0);
    const held = readdirSync(dest).filter((f) => f.endsWith('.dump'));
    expect(held).toHaveLength(2); // retention at the destination: the newest two by name
    const newest = readdirSync(ok.dir).find((f) => f.endsWith('.dump'))!;
    expect(held).toContain(newest);
    expect(spawnSync('sha256sum', ['-c', `${newest}.sha256`], { cwd: dest }).status).toBe(0);
    expect(readdirSync(dest).some((f) => f.endsWith('.partial'))).toBe(false);
    expect(JSON.parse(ok.state('last-backup.json')!).offhost).toBe('ok');

    const missing = run('backup', { AFLDB_OFFHOST_DEST: join(root, 'unmounted') });
    expect(missing.status).toBe(1);
    expect(missing.out).toMatch(/is not a directory \(a missing mount must fail, not be created\)/);
    expect(existsSync(join(root, 'unmounted'))).toBe(false);
    expect(readdirSync(missing.dir).filter((f) => f.endsWith('.dump'))).toHaveLength(1);
    expect(JSON.parse(missing.state('last-backup.json')!).offhost).toBe('failed');
    expect(JSON.parse(missing.state('FAILED-backup')!)).toMatchObject({ step: 'offhost' });
  });

  it('status is the monitor probe: ok after a recent backup and verification, failing on staleness or a never-verified restore', () => {
    const ver = run('verify');
    expect(ver.status, ver.out).toBe(0);
    const first = status(ver.dir);
    expect(first.status, first.stdout).toBe(0);
    // A backup older than the limit fails.
    const stale = readFileSync(join(ver.dir, '.state', 'last-backup.json'), 'utf8').replace(/"epoch":\d+/, '"epoch":1000');
    writeFileSync(join(ver.dir, '.state', 'last-backup.json'), stale);
    const old = status(ver.dir);
    expect(old.stdout).toMatch(/STATUS FAIL backup: last success \d+h ago \(limit 30h\)/);
    expect(old.status).toBe(1);
    // A directory that has only ever taken backups has never proven a restore.
    const only = run('backup');
    const onlyProbe = status(only.dir);
    expect(onlyProbe.status).toBe(1);
    expect(onlyProbe.stdout).toMatch(/STATUS FAIL restore verification: never recorded/);
  });

  it('the prepared units sit outside the settle and apt windows, carry no credentials, and use a dedicated directory', () => {
    const read = (f: string) => readFileSync(join('deploy', f), 'utf8');
    const calendar = (f: string) => /^OnCalendar=(.+)$/m.exec(read(f))![1];
    const hhmm = (text: string) => { const m = /(\d{2}):(\d{2})$/.exec(text)!; return Number(m[1]) * 60 + Number(m[2]); };
    for (const timer of ['afldb-backup.timer', 'afldb-backup-verify.timer']) {
      const start = hhmm(calendar(timer));
      const random = Number(/^RandomizedDelaySec=(\d+)min$/m.exec(read(timer))![1]);
      // The whole run (start + jitter + 30 min) ends before the 05:00 settle window, after the 00:00 housekeeping jobs.
      expect(start).toBeGreaterThan(60);
      expect(start + random + 30).toBeLessThan(5 * 60);
      expect(read(timer)).toMatch(/^Persistent=true$/m);
    }
    expect(calendar('afldb-backup-verify.timer')).toMatch(/^Wed /); // not Sunday: e2scrub_all.timer 03:10
    for (const unit of ['afldb-backup.service', 'afldb-backup-verify.service']) {
      const text = read(unit);
      expect(text).not.toMatch(/^EnvironmentFile=/m); // backup.sh and restore-test.sh read .env themselves; no DSN in the unit
      expect(text).toMatch(/^Environment=AFLDB_BACKUP_DIR=\/home\/arm\/backups\/afldb-scheduled$/m);
      expect(text).not.toMatch(/AFLDB_BACKUP_DIR=\/home\/arm\/backups\/afldb$/m); // never the per-operation dump directory
      expect(text).toMatch(/^OnFailure=afldb-backup-failed\.service$/m);
      expect(text).toMatch(/^ExecStart=\/bin\/bash \/home\/arm\/projects\/afldb\/tools\/maintenance\/scheduled-backup\.sh (backup|verify)$/m);
      expect(text).toMatch(/^ReadWritePaths=\/home\/arm\/backups\/afldb-scheduled$/m);
    }
    // The wrapper wraps; it does not edit what other suites pin.
    expect(readFileSync('tools/maintenance/scheduled-backup.sh', 'utf8')).toContain('never edits or reimplements them');
  });
});

/**
 * 22 Nov 2026 independent review (ISSUE-352): backup.sh copied the URI-encoded password into PGPASSWORD, which libpq does not
 * decode, so a valid credential containing a percent-encoded character failed authentication and every scheduled backup stopped.
 * The REAL backup.sh runs from a disposable checkout layout (so no real .env can be sourced) against stub pg_dump/pg_restore that
 * record what libpq would have received. Synthetic credentials only; no connection is made.
 */
describe.runIf(process.platform === 'linux')('AFLDB-ISSUE-352 review — backup.sh decodes the DSN password for PGPASSWORD', () => {
  const root = mkdtempSync(join(tmpdir(), 'afldb-352-pw-'));
  const bin = join(root, 'bin');
  const repoTools = join(root, 'repo', 'tools', 'maintenance');
  mkdirSync(bin);
  mkdirSync(repoTools, { recursive: true });
  writeFileSync(join(repoTools, 'backup.sh'), readFileSync(join(process.cwd(), 'tools', 'maintenance', 'backup.sh')));
  writeFileSync(join(bin, 'pg_dump'), [
    '#!/usr/bin/env bash',
    'printf "PGPASSWORD=%s\\n" "${PGPASSWORD-<unset>}" >> "$STUB_LOG"',
    'printf "ARGV %s\\n" "$*" >> "$STUB_LOG"',
    'for a in "$@"; do case $a in --file=*) printf "synthetic dump" > "${a#--file=}";; esac; done',
  ].join('\n'));
  writeFileSync(join(bin, 'pg_restore'), '#!/usr/bin/env bash\necho "1; 0 0 TABLE public t owner"\n');
  for (const f of [join(repoTools, 'backup.sh'), join(bin, 'pg_dump'), join(bin, 'pg_restore')]) chmodSync(f, 0o755);

  let n = 0;
  const backup = (dsn: string) => {
    n += 1;
    const log = join(root, `log${n}`);
    const dir = join(root, `out${n}`);
    const r = spawnSync('bash', [join(repoTools, 'backup.sh'), '--dir', dir], {
      encoding: 'utf8',
      env: { PATH: `${bin}:/usr/bin:/bin`, HOME: root, STUB_LOG: log, AFLDB_BACKUP_DATABASE_URL: dsn } as unknown as NodeJS.ProcessEnv,
    });
    return { ...r, out: `${r.stdout}${r.stderr}`, log: existsSync(log) ? readFileSync(log, 'utf8') : '' };
  };

  it('a percent-encoded password reaches pg_dump decoded in PGPASSWORD, and appears in no argv or output', () => {
    const r = backup('postgresql://afldb_backup:p%40ss%2Fw%25rd@localhost:5432/afldb_prod');
    expect(r.status, r.out).toBe(0);
    expect(r.log).toContain('PGPASSWORD=p@ss/w%rd\n');
    const argv = r.log.split('\n').filter((l) => l.startsWith('ARGV'))[0];
    for (const leak of ['p%40ss', 'p@ss', 'w%25rd', 'w%rd']) {
      expect(argv).not.toContain(leak);
      expect(r.out).not.toContain(leak);
    }
    expect(argv).toContain('postgresql://afldb_backup@localhost:5432/afldb_prod');
  });

  it('an ordinary password and an encoded backslash are passed through exactly; no password leaves PGPASSWORD unset', () => {
    const plain = backup('postgresql://afldb_backup:plainSecret1@localhost/afldb_prod');
    expect(plain.status, plain.out).toBe(0);
    expect(plain.log).toContain('PGPASSWORD=plainSecret1\n');
    const slash = backup('postgresql://afldb_backup:a%5Cb@localhost/afldb_prod');
    expect(slash.status, slash.out).toBe(0);
    expect(slash.log).toContain('PGPASSWORD=a\\b\n');
    const none = backup('postgresql://afldb_backup@localhost/afldb_prod');
    expect(none.status, none.out).toBe(0);
    expect(none.log).toContain('PGPASSWORD=<unset>\n');
  });

  it('a password that cannot be decoded exactly is refused before pg_dump runs, without printing it', () => {
    for (const bad of ['bad%zz', 'trail%4', 'nul%00x', 'back\\slash']) {
      const r = backup(`postgresql://afldb_backup:${bad}@localhost/afldb_prod`);
      expect(r.status, r.out).toBe(1);
      expect(r.out).toMatch(/not cleanly percent-encoded/);
      expect(r.out).not.toContain(bad);
      expect(r.log).toBe(''); // pg_dump was never invoked
    }
  });
});

/**
 * AFLDB-ISSUE-352 L-6 (c24): tools/maintenance/offhost-receipt-check.sh alarms when the newest RECEIPT in the daily wrapper's
 * log is older than the limit (a night that did not run, failed, or received nothing), refuses a log it cannot trust, and
 * never counts possession lines or text copied from the source side. Synthetic logs only; the clock is fixed.
 */
describe.runIf(process.platform === 'linux')('AFLDB-ISSUE-352 L-6 — offhost-receipt-check alarms on a missed night', () => {
  const SCRIPT = join(process.cwd(), 'tools', 'maintenance', 'offhost-receipt-check.sh');
  const root = mkdtempSync(join(tmpdir(), 'afldb-352-l6-'));
  const NOW = Date.UTC(2026, 11, 24, 20, 0, 0) / 1000; // 2026-12-24T20:00:00Z
  const H = 3600;
  const iso = (s: number) => new Date(s * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z');
  const hex = 'ab'.repeat(32);
  const receipt = (endS: number, dump = 'afldb_prod-20261224-022545.dump') =>
    `${iso(endS + 1)} RECEIPT run=${iso(endS - 9)}-4242 dump=${dump} sha256=${hex} bytes=30049122 end=${iso(endS)}\n`;
  const capture = join(root, 'alarm-capture.txt');
  writeFileSync(join(root, 'alarm.sh'), `#!/bin/sh\n{ echo "SUBJECT=$AFLDB_ALARM_SUBJECT"; cat; } >> ${capture}\n`);
  writeFileSync(join(root, 'alarm-broken.sh'), '#!/bin/sh\ncat > /dev/null; exit 1\n');
  chmodSync(join(root, 'alarm.sh'), 0o755);
  chmodSync(join(root, 'alarm-broken.sh'), 0o755);
  let n = 0;
  const logWith = (text: string) => { n += 1; const f = join(root, `pull${n}.log`); writeFileSync(f, text); return f; };
  const check = (log: string, opts: { alarm?: string | null; args?: string[]; now?: string; extra?: Record<string, string> } = {}) => {
    const env: Record<string, string> = { PATH: '/usr/bin:/bin', AFLDB_RECEIPT_CHECK_NOW: opts.now ?? String(NOW), ...opts.extra };
    const alarm = opts.alarm === undefined ? join(root, 'alarm.sh') : opts.alarm;
    if (alarm) env.AFLDB_ALARM_CMD = alarm;
    const r = spawnSync('bash', [SCRIPT, log, ...(opts.args ?? [])], { encoding: 'utf8', env: env as unknown as NodeJS.ProcessEnv });
    return { ...r, out: `${r.stdout}${r.stderr}` };
  };
  const captured = () => (existsSync(capture) ? readFileSync(capture, 'utf8') : '');

  it('a RECEIPT from last night is OK: exit 0, one OK line, no alarm', () => {
    const log = logWith(`${iso(NOW - 17 * H)} BEGIN run=x cron_pid=1 lineage=unknown\n${receipt(NOW - 17 * H)}`);
    const r = check(log);
    expect(r.status, r.out).toBe(0);
    expect(r.stdout).toBe(`${iso(NOW)} RECEIPT-CHECK OK newest RECEIPT end=${iso(NOW - 17 * H)} age_s=${17 * H} limit_s=93600 dump=afldb_prod-20261224-022545.dump\n`);
    expect(captured()).toBe('');
  });

  it('a missed night (newest RECEIPT 27 h old) is STALE: the alarm route gets the line and a distinct subject, exit 1', () => {
    const log = logWith(receipt(NOW - 51 * H, 'afldb_prod-20261223-022301.dump') + receipt(NOW - 27 * H));
    const r = check(log);
    expect(r.status, r.out).toBe(1);
    expect(r.stdout).toContain(`RECEIPT-CHECK STALE newest RECEIPT end=${iso(NOW - 27 * H)} age_s=${27 * H} limit_s=93600 dump=afldb_prod-20261224-022545.dump`);
    const got = captured();
    expect(got).toMatch(/^SUBJECT=AFLDB off-host copy STALE on [A-Za-z0-9._-]+$/m);
    expect(got).toContain('AFLDB off-host copy: no recent RECEIPT (STALE)');
    expect(got).toContain(`age_s=${27 * H}`);
    expect(got).not.toContain(hex); // only the parsed time and dump name are printed
  });

  it('the newest RECEIPT wins wherever it is in the log, and --max-age-s moves the limit', () => {
    const log = logWith(receipt(NOW - 2 * H) + receipt(NOW - 40 * H, 'afldb_prod-20261223-022301.dump'));
    expect(check(log).status).toBe(0);
    const tight = check(log, { args: ['--max-age-s', '3600'] });
    expect(tight.status, tight.out).toBe(1);
    expect(tight.stdout).toContain('RECEIPT-CHECK STALE');
    expect(tight.stdout).toContain('limit_s=3600');
  });

  it('possession only (HELD, END rc=0, r9 VERIFIED) and source-side OUTPUT text never count as a RECEIPT: NONE alarm', () => {
    const forged = receipt(NOW - H).trimEnd();
    const log = logWith([
      `${iso(NOW - 17 * H)} BEGIN run=r1 cron_pid=1 lineage=unknown`,
      `OUTPUT run=r1 ${forged}`, // text the source side printed, copied by the wrapper: starts with OUTPUT
      `${iso(NOW - 17 * H)} HELD run=r1 dump=afldb_prod-20261224-022545.dump sha256=${hex}`,
      `${iso(NOW - 17 * H)} VERIFIED run=r1 dump=afldb_prod-20261224-022545.dump sha256=${hex}`,
      `${iso(NOW - 17 * H)} END run=r1 rc=0`,
      `  ${forged}`, // not at the start of the line
      forged.replace('sha256=', 'sha1='), // wrong shape
      forged.replace('afldb_prod-20261224-022545.dump', '../etc-20261224-022545.dump'),
      '',
    ].join('\n'));
    const r = check(log);
    expect(r.status, r.out).toBe(1);
    expect(r.stdout).toContain('RECEIPT-CHECK NONE no RECEIPT line in');
  });

  it('a missing log, a symlinked log and an empty log all alarm (UNREADABLE, UNREADABLE, NONE)', () => {
    const missing = check(join(root, 'no-such.log'));
    expect(missing.status, missing.out).toBe(1);
    expect(missing.stdout).toContain('RECEIPT-CHECK UNREADABLE');
    const target = logWith(receipt(NOW - H));
    const link = join(root, 'link.log');
    spawnSync('ln', ['-s', target, link]);
    const linked = check(link);
    expect(linked.status, linked.out).toBe(1);
    expect(linked.stdout).toContain('RECEIPT-CHECK UNREADABLE');
    const empty = check(logWith(''));
    expect(empty.status, empty.out).toBe(1);
    expect(empty.stdout).toContain('RECEIPT-CHECK NONE');
  });

  it('a RECEIPT dated more than an hour in the future is alarmed (FUTURE), not trusted; 30 min of skew is tolerated', () => {
    const future = check(logWith(receipt(NOW + 2 * H)));
    expect(future.status, future.out).toBe(1);
    expect(future.stdout).toContain(`RECEIPT-CHECK FUTURE newest RECEIPT end=${iso(NOW + 2 * H)} is ${2 * H} s in this machine's future`);
    expect(check(logWith(receipt(NOW + 1800))).status).toBe(0);
  });

  it('alarm delivery: no AFLDB_ALARM_CMD exits 3 (not delivered), a failing command exits 4; the log file gets the line', () => {
    const log = logWith(receipt(NOW - 30 * H));
    const none = check(log, { alarm: null });
    expect(none.status, none.out).toBe(3);
    expect(none.stderr).toContain('alarm NOT delivered');
    const record = join(root, 'receipt-check.log');
    const broken = check(log, { alarm: join(root, 'alarm-broken.sh'), extra: { AFLDB_RECEIPT_CHECK_LOG: record } });
    expect(broken.status, broken.out).toBe(4);
    expect(readFileSync(record, 'utf8')).toMatch(/^\S+ RECEIPT-CHECK STALE /);
  });

  it('usage: a relative log path, an unknown option, a limit under one hour and a bad test clock exit 2', () => {
    const log = logWith(receipt(NOW - H));
    expect(check('relative.log').status).toBe(2);
    expect(check(log, { args: ['--keep', '3'] }).status).toBe(2);
    expect(check(log, { args: ['--max-age-s', '600'] }).status).toBe(2);
    expect(check(log, { args: ['--max-age-s', 'x'] }).status).toBe(2);
    expect(check(log, { now: 'yesterday' }).status).toBe(2);
    // review RK I-2: no octal-looking limit, no missing value, no trailing extra argument
    expect(check(log, { args: ['--max-age-s', '010000'] }).status).toBe(2);
    expect(check(log, { args: ['--max-age-s'] }).status).toBe(2);
    expect(check(log, { args: ['--max-age-s', '93600', 'extra'] }).status).toBe(2);
    expect(check(log, { args: ['--max-age-s', '93600'] }).status).toBe(0);
  });

  it('the 26 h limit is inclusive: exactly 93,600 s old is OK, one second more is STALE (review RK I-1 boundary)', () => {
    const at = check(logWith(receipt(NOW - 93600)));
    expect(at.status, at.out).toBe(0);
    expect(at.stdout).toContain('RECEIPT-CHECK OK newest RECEIPT');
    expect(at.stdout).toContain('age_s=93600 limit_s=93600');
    const over = check(logWith(receipt(NOW - 93601)));
    expect(over.status, over.out).toBe(1);
    expect(over.stdout).toContain('RECEIPT-CHECK STALE newest RECEIPT');
    expect(over.stdout).toContain('age_s=93601 limit_s=93600');
  });

  it('a log over the 4 MiB window: a cut first line can never become a RECEIPT (review RK L-1), a real one still counts', () => {
    const W = 4194304;
    const forged = receipt(NOW - H).trimEnd(); // fresh, but only the tail of a source-side OUTPUT line
    const build = (last: string) => {
      const fillerLen = W - (forged.length + 1) - last.length - 1;
      const tailText = `${forged}\n${'z'.repeat(fillerLen)}\n${last}`;
      expect(Buffer.byteLength(tailText)).toBe(W); // the window starts exactly after "OUTPUT run=r1 "
      return logWith(`${iso(NOW - 17 * H)} BEGIN run=r1 cron_pid=1 lineage=unknown\nOUTPUT run=r1 ${tailText}`);
    };
    const cut = check(build(receipt(NOW - 30 * H)));
    expect(cut.status, cut.out).toBe(1);
    expect(cut.stdout).toContain(`RECEIPT-CHECK STALE newest RECEIPT end=${iso(NOW - 30 * H)}`);
    const real = check(build(receipt(NOW - 2 * H)));
    expect(real.status, real.out).toBe(0);
    expect(real.stdout).toContain(`RECEIPT-CHECK OK newest RECEIPT end=${iso(NOW - 2 * H)}`);
  });

  it('a long log (the tail -n 200 path): the newest RECEIPT wins even when 99 older ones follow it', () => {
    let text = '';
    for (let i = 300; i >= 1; i -= 1) text += receipt(NOW - (130 + i) * H, 'afldb_prod-20261201-022301.dump');
    text += receipt(NOW - 3 * H);
    for (let i = 99; i >= 1; i -= 1) text += receipt(NOW - (30 + i) * H, 'afldb_prod-20261210-022301.dump');
    const r = check(logWith(text));
    expect(r.status, r.out).toBe(0);
    expect(r.stdout).toContain(`RECEIPT-CHECK OK newest RECEIPT end=${iso(NOW - 3 * H)} age_s=${3 * H}`);
  });
});
