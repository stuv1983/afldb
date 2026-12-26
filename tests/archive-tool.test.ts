import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { resolveTestPython } from './python-interpreter';

/**
 * AFLDB-ISSUE-352 — the archive disk tool (tools/maintenance/archive/afldb_archive.py).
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
  const run = spawnSync(resolveTestPython(), [HARNESS, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 280_000 });
  if (run.error) throw run.error;
  return run;
};

const supported = process.platform === 'linux' && process.geteuid?.() !== 0;
const cases: Case[] = supported ? JSON.parse(harness('--list').stdout) : [];

describe.skipIf(!supported)('archive disk tool (AFLDB-ISSUE-352) [Linux, not root]', () => {
  let outcomes: Record<string, Outcome> = {};
  let status: number | null = null;

  beforeAll(() => {
    const run = harness('--json');
    status = run.status;
    outcomes = JSON.parse(run.stdout);
  }, 300_000);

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

describe.skipIf(process.platform !== 'linux')('confirm_disk in the runbook (AFLDB-ISSUE-352) [Linux]', () => {
  // The function that stands before every destructive command, taken from the document and run with a stub lsblk: no disk is read.
  const runbook = readFileSync('docs/runbooks/backup-archive-disk.md', 'utf8');
  const body = /<!-- confirm_disk[^\n]*-->\n```bash\n([\s\S]*?)```/.exec(runbook)?.[1] ?? '';
  const good = { DISK: '/dev/disk/by-id/usb-WD_X', TYPE: 'disk', TRAN: 'usb', MODEL: 'Elements 25A2', SERIAL: 'NEW1', SIZE: '1000', MOUNTPOINTS: '' };

  const confirm = (change: Partial<typeof good>, typed = 'Elements 25A2 NEW1 1000', before = 'OLD1\nOLD2\n') => {
    const script = `
      HOME=$(mktemp -d); trap 'rm -r "$HOME"' EXIT
      printf '%s' "$BEFORE" > ~/afldb-disks-before.txt
      lsblk() { case "$2" in TYPE|TRAN|MODEL|SERIAL|SIZE|MOUNTPOINTS) printf '%s\\n' "\${!2}" ;; *) exit 9 ;; esac; }
      ${body}
      confirm_disk && echo ERASED`;
    const env = { PATH: process.env.PATH, NODE_ENV: process.env.NODE_ENV, ...good, ...change, BEFORE: before };
    return spawnSync('bash', ['-c', script], { encoding: 'utf8', input: `${typed}\n`, env }).stdout;
  };

  it('accepts only the new disk, typed exactly', () => {
    expect(body).toContain('confirm_disk()');
    expect(confirm({})).toMatch(/ERASED\n$/);
    for (const typed of ['', 'yes', 'Elements 25A2 NEW1 1001', 'Elements 25A2 NEW2 1000', 'elements 25a2 new1 1000']) {
      expect(confirm({}, typed), typed).toMatch(/REFUSED: that is not this disk\n$/);
    }
  });

  it('refuses a known, mounted, internal, partial or unidentified disk even when typed correctly', () => {
    const refused = /REFUSED: [^\n]+\n$/;
    expect(confirm({}, undefined, 'OLD1\nNEW1\n')).toMatch(/was here before\n$/);
    expect(confirm({}, undefined, '')).toMatch(refused);
    expect(confirm({ MOUNTPOINTS: '/mnt/backup' })).toMatch(/is mounted\n$/);
    expect(confirm({ DISK: '/dev/sdg' })).toMatch(refused);
    expect(confirm({ DISK: '/dev/disk/by-id/ata-X' })).toMatch(refused);
    expect(confirm({ DISK: '/dev/disk/by-id/usb-WD_X-part1' })).toMatch(refused);
    expect(confirm({ TRAN: 'sata' })).toMatch(refused);
    expect(confirm({ TYPE: 'part' })).toMatch(refused);
    expect(confirm({ SERIAL: '' }, 'Elements 25A2  1000')).toMatch(refused);
  });

  it('stands before every destructive command', () => {
    const destructive = runbook.split('\n').filter((l) => /\b(wipefs --all|sgdisk --clear|mkfs|dd|parted|fdisk|shred|blkdiscard)\b.*\$DISK/.test(l));
    expect(destructive).toHaveLength(3);
    for (const line of destructive) expect(line).toMatch(/^confirm_disk && sudo /);
  });
});

describe('archive disk units (AFLDB-ISSUE-352)', () => {
  const operation = readFileSync('deploy/afldb-archive@.service', 'utf8');
  const status = readFileSync('deploy/afldb-archive-status.service', 'utf8');

  it('runs as its own account, alarms on every failure and excuses only a declared absence', () => {
    for (const unit of [operation, status]) {
      expect(unit).toMatch(/^User=afldb-archive$/m);
      expect(unit).toMatch(/^SuccessExitStatus=10$/m);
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
