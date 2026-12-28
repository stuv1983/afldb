import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { sendEmail } from '@/lib/email/send';

import { markTestRun, REAL_CHANNEL_ENV, TEST_RUN_ENV } from './test-run';

/** AFLDB-ISSUE-445: a test run cannot reach a real notification channel, and production cannot be silenced by the test mark. */
const transport = vi.hoisted(() => ({ created: vi.fn(), sent: vi.fn(async () => ({})) }));
vi.mock('nodemailer', () => ({ default: { createTransport: (o: unknown) => { transport.created(o); return { sendMail: transport.sent }; } } }));

const repo = join(__dirname, '..');
const read = (path: string) => readFileSync(join(repo, path), 'utf8');
const tracked = (...paths: string[]) => {
  const r = spawnSync('git', ['ls-files', '-z', ...paths], { cwd: repo, encoding: 'utf8' });
  expect(r.status).toBe(0);
  return r.stdout.split('\0').filter(Boolean);
};

describe('test runs and real notification channels (AFLDB-ISSUE-445)', () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); transport.created.mockClear(); transport.sent.mockClear(); });

  it('this process is marked and names no real channel', () => {
    expect(process.env[TEST_RUN_ENV]).toBe('1');
    for (const name of REAL_CHANNEL_ENV) expect(process.env[name], name).toBeUndefined();
    expect(markTestRun({ AFLDB_ALARM_CMD: 'x', AFLDB_SMTP_PASSWORD: 'x', KEEP: 'x' })).toEqual({ KEEP: 'x', AFLDB_TEST_RUN: '1' });
  });

  it('every Playwright config, and a command on an isolated database, is marked', () => {
    const configs = tracked('playwright*.config.ts');
    expect(configs.length).toBeGreaterThanOrEqual(8);
    for (const file of configs) expect(read(file), file).toMatch(/^(markTestRun\(process\.env\);|export default e2eConfig\()/m);
    expect(read('tests/e2e/support/config.ts')).toContain('  markTestRun(process.env);');
    expect(read('tools/v2/isolated-pg.ts')).toContain("AFLDB_TEST_RUN: '1' };");
  });

  it('a mail relay is refused, loudly, unless it cannot exist; without the mark it is used', async () => {
    const said = vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const [name, value] of [['HOST', 'relay.example.net'], ['USER', 'u'], ['PASSWORD', 'p'], ['FROM', 'f@example.net']]) vi.stubEnv(`AFLDB_SMTP_${name}`, value);
    const message = { to: 'nobody@example.invalid', subject: 's', text: 't' };
    expect(await sendEmail(message)).toEqual({ ok: false, reason: 'failed', detail: expect.stringMatching(/^refused: AFLDB_TEST_RUN is set/) });
    expect(said).toHaveBeenCalledOnce();
    expect(transport.created).not.toHaveBeenCalled();
    vi.stubEnv('AFLDB_SMTP_HOST', 'smtp.invalid');
    expect(await sendEmail(message)).toEqual({ ok: true });
    // Without the mark nothing is refused. nodemailer is replaced in this file, so nothing leaves here either.
    vi.stubEnv('AFLDB_SMTP_HOST', 'relay.example.net');
    vi.stubEnv(TEST_RUN_ENV, undefined);
    expect(await sendEmail(message)).toEqual({ ok: true });
  });

  it('nothing that is installed sets the mark: units, wrappers, task templates, the example environment', () => {
    const files = tracked('deploy', '.env.example', 'tools/maintenance').filter((f) => !/\.(png|zip)$/.test(f));
    expect(files.length).toBeGreaterThan(40);
    const naming = files.filter((f) => read(f).includes(TEST_RUN_ENV));
    // These read it. A setter would be `AFLDB_TEST_RUN=` in a unit, a shell or an env file, or `$env:AFLDB_TEST_RUN =`.
    expect(naming.sort()).toEqual(['tools/maintenance/archive-workstation/afldb-archive-attended.ps1',
      'tools/maintenance/archive-workstation/afldb-archive-fetch.ps1', 'tools/maintenance/archive/afldb-archive-taker.sh',
      'tools/maintenance/archive/afldb-archive-watch.sh', 'tools/maintenance/archive/afldb_archive.py']);
    for (const f of naming) expect(read(f), f).not.toMatch(/AFLDB_TEST_RUN['"\]]*\s*=[^=]/);
  });

  // The shell checks have no channel of their own: they run what AFLDB_ALARM_CMD or AFLDB_FAILURE_TRANSPORT names, and the mark removes both.
  it('tests/setup.ts marks the run after it has read .env, which may name real channels', () => {
    const setup = read('tests/setup.ts');
    const at = ["readFileSync(join(root, '.env')", '\nmarkTestRun(process.env);\n', 'if (perFileAppliesTo('].map((s) => setup.indexOf(s));
    expect(at[0]).toBeGreaterThan(0);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });

  it('a new program that can notify a person must join this list and be put behind the mark', () => {
    const channel = /AFLDB_ALARM_CMD|AFLDB_ALARM_SUBJECT|AFLDB_FAILURE_TRANSPORT|WriteEntry\(|ToastNotif|Register-ScheduledTask|createTransport\(|smtplib|\bmailx?\s+-s|\bsendmail\b|\/usr\/bin\/logger|\bmsg\.exe|send_alarm/;
    const comment = /^\s*(#|\/\/|\*|<!--).*$/gm;
    expect(tracked('deploy', 'tools', 'src', 'legacy').filter((f) => /\.(ts|tsx|mjs|js|sh|py|ps1|service|xml|conf)$|\/[^./]+$/.test(f))
      .filter((f) => channel.test(read(f).replace(comment, ''))).sort()).toEqual([
        'deploy/afldb-backup-failed.service',
        'deploy/afldb-disk-check.sh',
        'deploy/afldb-settle-check.sh',
        'deploy/afldb-settle-failure-notify.sh',
        'deploy/afldb-settle-failure-transport.sh',
        'deploy/host-policy/dev-streamanator/streamanator-maintenance-check',
        'deploy/host-policy/dev-streamanator/streamanator-maintenance-check.service',
        'src/lib/email/send.ts',
        'tools/maintenance/archive-workstation/afldb-archive-attended.ps1',
        'tools/maintenance/archive-workstation/afldb-archive-fetch.ps1',
        'tools/maintenance/archive/afldb-archive-taker.sh',
        'tools/maintenance/archive/afldb-archive-watch.sh',
        'tools/maintenance/archive/afldb_archive.py',
        'tools/maintenance/offhost-receipt-check.sh',
      ]);
  });

  it.skipIf(process.platform === 'win32')('[requires Linux: sh] a shell check that is given no stand-in reports that nothing was delivered', () => {
    const dir = mkdtempSync(join(tmpdir(), 'afldb-mark-'));
    try {
      const real = join(dir, 'real');
      writeFileSync(real, `#!/bin/sh\ncat > ${dir}/reached\n`);
      chmodSync(real, 0o755);
      // What .env or a shell would have brought in, passed through the mark as tests/setup.ts does.
      const env = markTestRun({ ...process.env, AFLDB_ALARM_CMD: real, AFLDB_FAILURE_TRANSPORT: real }) as NodeJS.ProcessEnv;
      const r = spawnSync('bash', [join(repo, 'tools/maintenance/offhost-receipt-check.sh'), join(dir, 'absent.log')], { env, encoding: 'utf8' });
      expect([r.status, r.stderr]).toEqual([3, expect.stringContaining('alarm NOT delivered')]);
      expect(existsSync(join(dir, 'reached'))).toBe(false);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
