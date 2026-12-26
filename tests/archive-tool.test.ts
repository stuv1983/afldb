import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { resolveTestPython } from './python-interpreter';

/**
 * AFLDB-ISSUE-352 — the backup archive tool (tools/maintenance/archive/afldb_archive.py).
 *
 * The cases are Python (tests/archive/harness.py): they need file descriptors, mount information, signals and resource limits
 * of the process under test. Each is reported here as a test of its own; its title says whether the condition is real or
 * simulated. Linux only. Restores with a real PostgreSQL, small filesystems and mutants have harnesses of their own in the same
 * directory (docs/testing.md section 12); they are not part of this suite.
 */
const HARNESS = 'tests/archive/harness.py';
type Case = { name: string; title: string };
type Outcome = [state: 'passed' | 'failed' | 'skipped', detail: string];

const harness = (...args: string[]) => {
  const run = spawnSync(resolveTestPython(), [HARNESS, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 880_000 });
  if (run.error) throw run.error;
  return run;
};

const supported = process.platform === 'linux' && process.geteuid?.() !== 0;
const cases: Case[] = supported ? JSON.parse(harness('--list').stdout) : [];

describe.skipIf(!supported)('backup archive tool (AFLDB-ISSUE-352) [Linux, not root]', () => {
  let outcomes: Record<string, Outcome> = {};
  let status: number | null = null;

  beforeAll(() => {
    const run = harness('--json');
    status = run.status;
    outcomes = JSON.parse(run.stdout);
  }, 900_000); // about 25 s; the many fsyncs take minutes on a busy disk

  it('runs every listed case and agrees with the exit code of the harness', () => {
    expect(cases.length).toBeGreaterThanOrEqual(70);
    expect(Object.keys(outcomes).sort()).toEqual(cases.map((c) => c.name).sort());
    expect(status).toBe(Object.values(outcomes).some(([state]) => state === 'failed') ? 1 : 0);
  });

  for (const { name, title } of cases) {
    it(`${name}: ${title}`, (context) => {
      const [state, detail] = outcomes[name];
      context.skip(state === 'skipped', detail);
      expect(state, detail).toBe('passed');
    });
  }
});

describe('runbook and template (AFLDB-ISSUE-352)', () => {
  const runbook = readFileSync('docs/runbooks/backup-archive.md', 'utf8');
  const template = readFileSync('tools/maintenance/archive/archive.conf.example', 'utf8');

  it('never formats, partitions, mounts or unmounts anything: the disks hold other data', () => {
    const commands = [...runbook.matchAll(/```bash\n([\s\S]*?)```/g)].map((m) => m[1]).join('\n');
    expect(commands).toContain('afldb_archive.py');
    expect(commands).not.toMatch(/\b(mkfs|wipefs|sgdisk|fdisk|parted|cryptsetup|shred|blkdiscard|dd|mount|umount|resize2fs|xfs_growfs)\b/);
  });

  it('holds no real UUID or fingerprint', () => {
    for (const text of [runbook, template]) expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-|[0-9A-F]{40}/);
  });
});

describe('backup archive units (AFLDB-ISSUE-352)', () => {
  const operation = readFileSync('deploy/afldb-archive@.service', 'utf8');
  const status = readFileSync('deploy/afldb-archive-status.service', 'utf8');

  it('runs as its own account, alarms on every failure and can write to no destination by default', () => {
    for (const unit of [operation, status]) {
      expect(unit).toMatch(/^User=afldb-archive$/m);
      expect(unit).not.toMatch(/^(SuccessExitStatus|ReadWritePaths)=/m);
      expect(unit).toMatch(/^ProtectSystem=strict$/m);
      expect(unit).toMatch(/^CapabilityBoundingSet=CAP_DAC_READ_SEARCH$/m);
      expect(unit).not.toMatch(/^PrivateDevices=/m); // it hides /dev/disk/by-uuid
      expect(unit).not.toMatch(/^(Requires|RequiresMountsFor|BindsTo)=/m); // a failed dependency would not alarm
    }
    expect(operation).toMatch(/^OnFailure=afldb-archive-status\.service$/m);
    expect(status).toMatch(/ status --alarm \/\S+$/m);
  });

  it('gives every operation a timer that catches up after a restart', () => {
    for (const [timer, unit] of [
      ['run', 'afldb-archive@run.service'],
      ['verify', 'afldb-archive@verify.service'],
      ['restore-check', 'afldb-archive@restore-check.service'],
      ['status', 'afldb-archive-status.service'],
    ]) {
      const text = readFileSync(`deploy/afldb-archive-${timer}.timer`, 'utf8');
      expect(text).toContain(`\nUnit=${unit}\n`);
      expect(text).toMatch(/^Persistent=true$/m);
    }
  });
});
