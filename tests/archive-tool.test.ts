import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { resolveTestPython } from './python-interpreter';

/**
 * AFLDB-ISSUE-352 — the backup archive tool (tools/maintenance/archive/afldb_archive.py).
 *
 * The cases are Python (tests/archive/harness.py): they need file descriptors, mount information, signals and resource limits
 * of the process under test. Each is reported here as a test of its own; its title says whether the condition is real or
 * simulated. Linux only. Restores with a real PostgreSQL, dumps that exhaust resources, small filesystems and mutants have harnesses of their own in the same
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
    expect(cases.length).toBeGreaterThanOrEqual(110);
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

  it('lets the program confine what reads a dump, and gives every destination its time', () => {
    expect(operation).toMatch(/^SystemCallFilter=.*@sandbox/m); // systemd 255 does not count Landlock to @system-service
    const program = readFileSync('tools/maintenance/archive/afldb_archive.py', 'utf8');
    const [, hours, grace] = program.match(/^OPERATION_SECONDS, OPERATION_GRACE = (\d+) \* 3600, (\d+)/m)!.map(Number);
    const wait = Number(operation.match(/--wait (\d+)/)![1]);
    const limit = Number(operation.match(/^TimeoutStartSec=(\d+)h$/m)![1]) * 3600;
    expect(limit).toBeGreaterThan(wait + 2 * (hours * 3600 + grace));
  });

  it('gives a dump no more than the program accepts, on a filesystem in memory that never reaches a disk', () => {
    const template = readFileSync('tools/maintenance/archive/archive.conf.example', 'utf8');
    const setting = (key: string) => template.match(new RegExp(`^${key} = (.+)$`, 'm'))![1];
    const [, path, size, files] = operation.match(/^TemporaryFileSystem=([^:]+):size=(\d+)G,nr_inodes=(\d+)k,mode=1777$/m)!;
    const memory = Number(operation.match(/^MemoryMax=(\d+)G$/m)![1]);
    expect(path).toBe(setting('work_dir'));
    expect(Number(size) * 1024).toBeLessThanOrEqual(Number(setting('max_work_mib')));
    expect(memory * 1024).toBeLessThanOrEqual(Number(setting('max_memory_mib')));
    expect(Number(files) * 1024).toBeLessThanOrEqual(Number(setting('max_work_files')));
    expect(Number(operation.match(/^TasksMax=(\d+)$/m)![1])).toBeLessThanOrEqual(Number(setting('max_processes')));
    expect(memory).toBeGreaterThan(Number(size)); // a full workspace is reported as such, not as a lack of memory
    for (const line of [/^MemorySwapMax=0$/m, /^OOMPolicy=continue$/m, /^LimitFSIZE=1G$/m, /^CPUQuota=\d+%$/m, /^PrivateIPC=yes$/m]) {
      expect(operation).toMatch(line);
    }
    expect(operation).not.toMatch(/^(KillMode|SendSIGKILL)=/m); // systemd ends everything that is left in the unit
  });

  it('checks and restores every day, and looks for silence with a timer of its own', () => {
    for (const [timer, at] of [['run', '04:10'], ['verify', '07:10'], ['restore-check', '07:40'], ['watch', '12:00']]) {
      expect(readFileSync(`deploy/afldb-archive-${timer}.timer`, 'utf8')).toContain(`\nOnCalendar=*-*-* ${at}\n`);
    }
    const watch = readFileSync('deploy/afldb-archive-watch.service', 'utf8');
    expect(watch).toMatch(/^ExecStart=\S+afldb-archive-watch\.sh \/var\/lib\/afldb-archive\/status\.json 14 \S+alarm-email\.sh$/m);
    expect(watch).not.toContain('afldb_archive.py');
  });

  it.skipIf(process.platform !== 'linux')('the attended command has every restriction of the unit and its drop-in', () => {
    const dir = mkdtempSync(join(tmpdir(), 'afldb-archive-command-'));
    try {
      const unit = join(dir, 'afldb-archive@.service');
      mkdirSync(`${unit}.d`);
      writeFileSync(unit, operation);
      writeFileSync(join(dir, 'systemd-run'), '#!/bin/sh\nprintf "%s\\n" "$@"\n', { mode: 0o755 });
      const script = readFileSync('tools/maintenance/archive/afldb-archive', 'utf8').replaceAll('/etc/systemd/system/afldb-archive@.service', unit);
      const run = () => spawnSync('bash', ['-c', script, 'afldb-archive', 'status'], { encoding: 'utf8', env: { ...process.env, PATH: `${dir}:/usr/bin:/bin` } });
      expect(run().status).toBe(2); // no drop-in: refused
      writeFileSync(join(`${unit}.d`, 'destinations.conf'), '[Service]\nReadWritePaths=-/mnt/x\nInaccessiblePaths="-/mnt/a 5%% b"\n');
      const { status: code, stdout } = run();
      expect(code).toBe(0);
      const given = stdout.split('\n');
      const wanted = operation.split('[Service]')[1].split('\n').filter((l) => /^[A-Z]\w+=/.test(l) && !/^(Type|ExecStart|TimeoutStartSec)=/.test(l));
      expect(wanted.length).toBeGreaterThan(25);
      for (const line of [...wanted, 'ReadWritePaths=-/mnt/x', 'InaccessiblePaths="-/mnt/a 5% b"']) expect(given).toContain(line);
      expect(given.slice(-2)).toEqual(['status', '']);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  it('gives every operation a timer that catches up after a restart', () => {
    for (const [timer, unit] of [
      ['run', 'afldb-archive@run.service'],
      ['verify', 'afldb-archive@verify.service'],
      ['restore-check', 'afldb-archive@restore-check.service'],
      ['status', 'afldb-archive-status.service'],
      ['watch', 'afldb-archive-watch.service'],
    ]) {
      const text = readFileSync(`deploy/afldb-archive-${timer}.timer`, 'utf8');
      expect(text).toContain(`\nUnit=${unit}\n`);
      expect(text).toMatch(/^Persistent=true$/m);
    }
  });
});
