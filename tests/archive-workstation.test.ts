import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

/**
 * AFLDB-ISSUE-352 — the workstation copy of the backup archive (tools/maintenance/archive-workstation).
 *
 * The program is Windows PowerShell 5.1. Its cases (tests/archive-workstation/harness.ps1) run here on Windows only and are skipped
 * on Linux; the text contracts below run everywhere. A real sftp run and the mutants are run by hand (docs/testing.md section 13).
 */
const DIR = 'tools/maintenance/archive-workstation';
const program = readFileSync(`${DIR}/afldb-archive-fetch.ps1`, 'utf8');
const fetchTask = readFileSync(`${DIR}/afldb-archive-fetch.task.xml`, 'utf8');
const watchTask = readFileSync(`${DIR}/afldb-archive-watch.task.xml`, 'utf8');

type Outcome = [state: 'passed' | 'failed', detail: string];
const windows = process.platform === 'win32';
const harness = (...args: string[]) => {
  const shell = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const run = spawnSync(shell, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'tests/archive-workstation/harness.ps1', ...args],
    { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, timeout: 580_000 });
  if (run.error) throw run.error;
  return { status: run.status, value: JSON.parse(run.stdout.trim().split(/\r?\n/).at(-1) ?? '') };
};
const cases: { name: string; title: string }[] = windows ? harness('-List').value : [];

describe.skipIf(!windows)('workstation copy of the archive (AFLDB-ISSUE-352) [requires Windows: PowerShell 5.1]', () => {
  let outcomes: Record<string, Outcome> = {};
  let status: number | null = null;

  beforeAll(() => {
    const run = harness('-Json');
    status = run.status;
    outcomes = run.value;
  }, 600_000); // about a minute

  it('runs every listed case and agrees with the exit code of the harness', () => {
    expect(cases.length).toBeGreaterThanOrEqual(100);
    expect(Object.keys(outcomes).sort()).toEqual(cases.map((c) => c.name).sort());
    expect(status).toBe(Object.values(outcomes).some(([state]) => state === 'failed') ? 1 : 0);
  });

  for (const { name, title } of cases) {
    it(`${name}: ${title}`, () => expect(outcomes[name][0], outcomes[name][1]).toBe('passed'));
  }
});

describe('workstation copy: text contracts (AFLDB-ISSUE-352)', () => {
  it('is plain ASCII: Windows PowerShell 5.1 reads a file without a byte order mark in the local code page', () => {
    expect(program).not.toMatch(/[^\t\n\x20-\x7e]/);
  });

  it('deletes single files only, and only at the known places; a folder only when it is empty', () => {
    expect(program).not.toMatch(/Remove-Item|\brmdir\b|\bdel\b|\.Delete\(\$true|\$true\)\s*$|-Recurse/);
    expect(program.match(/Directory\]::Delete\([^)]*\)/g)).toEqual(['Directory]::Delete($folder)']);
    expect([...program.matchAll(/\[IO\.File\]::Delete\((\$\w+)\)/g)].map((m) => m[1]).sort())
      .toEqual(['$file', '$file', '$path', '$path', '$path', '$path', '$sshConfig']);
  });

  it('never asks the server to change anything', () => {
    const commands = [...program.matchAll(/Invoke-Sftp \$Config @\((.*?)\) \$path/g)].map((m) => m[1]);
    expect(commands).toHaveLength(2);
    for (const c of commands) expect(c).not.toMatch(/\b(put|reput|rm|rmdir|rename|mkdir|chmod|chown|ln|symlink)\b|!/);
  });

  it('pins the server and allows only the key', () => {
    for (const line of ['StrictHostKeyChecking yes', 'UpdateHostKeys no', 'BatchMode yes', 'PasswordAuthentication no', 'IdentitiesOnly yes', 'IdentityAgent none']) {
      expect(program).toContain(`'${line}'`);
    }
    expect(program).not.toMatch(/accept-new|StrictHostKeyChecking (no|ask|off)/);
  });

  it('has two tasks without a password or higher rights: the fetch in its own account, the watch in the session of the owner', () => {
    for (const task of [fetchTask, watchTask]) {
      expect(task).toContain('<RunLevel>LeastPrivilege</RunLevel>');
      expect(task).not.toMatch(/<LogonType>(Password|InteractiveTokenOrPassword)</);
      expect(task).toContain('<StartWhenAvailable>true</StartWhenAvailable>');
      expect(task).toContain('<RunOnlyIfNetworkAvailable>false</RunOnlyIfNetworkAvailable>');
      expect(task).toMatch(/<MultipleInstancesPolicy>IgnoreNew</);
      expect(task).not.toContain('WakeToRun');
    }
    expect(fetchTask).toMatch(/__FETCH_ACCOUNT__[\s\S]*<LogonType>S4U<[\s\S]*-Mode Fetch /);
    expect(watchTask).toMatch(/__OWNER__[\s\S]*<LogonType>InteractiveToken<[\s\S]*-Mode Watch /);
  });

  it('sends a real alarm only for the installed tasks and the runbook commands, and checks that first in both routes (AFLDB-ISSUE-445)', () => {
    for (const task of [fetchTask, watchTask]) expect(task).toMatch(/<Arguments>[^<]* -Operational\b/);
    const attended = readFileSync(`${DIR}/afldb-archive-attended.ps1`, 'utf8');
    expect(attended.match(/ -Operational /g)?.length).toBeGreaterThanOrEqual(2); // Archive and ArchiveFetch
    const [log, toast] = ['EventLog]::WriteEntry', '::CreateToastNotifier('].map((route) => program.indexOf(route));
    for (const at of [log, toast]) expect(program.slice(program.lastIndexOf('\nfunction ', at), at)).toMatch(/^\nfunction [^\n]*\n(?:  param[^\n]*\n)?  Assert-RealChannel\n/);
    expect(program.match(/WriteEntry\(|CreateToastNotifier\(/g)).toHaveLength(2);
  });

  it('gives the same server account in the example configuration and in the runbook, and runs every fetch as the fetch account', () => {
    const runbook = readFileSync('docs/runbooks/backup-archive-workstation.md', 'utf8');
    const { user } = JSON.parse(readFileSync(`${DIR}/config.example.json`, 'utf8')) as { user: string };
    expect(runbook.match(/^sudo useradd .* (\S+)$/m)?.[1]).toBe(user);
    expect(runbook).not.toMatch(/Archive -Mode Fetch|-File .*-Mode Fetch/);
  });

  it('checks with a copy of the recovery key that never becomes a setting, an argument or a line of the log', () => {
    const settings = Object.keys(JSON.parse(readFileSync(`${DIR}/config.example.json`, 'utf8')) as object);
    expect(settings.filter((k) => /pass|secret|private|recovery|key_file/i.test(k))).toEqual([]);
    expect(program.slice(program.indexOf('param('), program.indexOf('$ErrorActionPreference'))).not.toMatch(/\$(KeyFile|Key|Passphrase)\b/);
    expect(program.match(/Write-Log[^\n]*\$(keyFile|secret|sums|keyHome)\b/g)).toBeNull();
    expect(program).toContain("function Get-KeyHomeAccounts { 'S-1-5-18', 'S-1-5-32-544' }");
    expect(program).toContain('--passphrase-fd 0');
  });

  it('names no real address, account or folder in its templates', () => {
    const config = JSON.parse(readFileSync(`${DIR}/config.example.json`, 'utf8')) as Record<string, unknown>;
    for (const key of ['destination', 'host', 'identity_file', 'known_hosts_file']) expect(config[key]).toMatch(/^<.*>$/);
    expect([config.keep_daily, config.keep_weekly, config.keep_monthly, config.max_age_days, config.max_new_per_day]).toEqual([90, 52, 60, 3, 3]);
    expect([config.check_every_days, config.max_test_age_days, config.max_key_copy_age_days, config.verify_every_days]).toEqual([3, 7, 100, 1]);
  });

  // The archive tool is a separate change (docs/runbooks/backup-archive.md).
  const archive = 'tools/maintenance/archive/afldb_archive.py';
  it('agrees with the export directory of the archive tool on names, checksums and manifest', () => {
    const tool = readFileSync(archive, 'utf8');
    expect(tool).toContain(String.raw`DUMP_RE = re.compile(r'([a-z][a-z0-9_]*)-(\d{8})-(\d{6})\.dump')`);
    expect(tool).toMatch(/f'\{[^}]*sha[^}]*\}  \{stored\}\\n'\.encode\(\)/); // "<sha256>  <name>\\n"
    expect(tool).toContain("write_atomic(out, 'MANIFEST.sha256'");
    expect(program).toContain(String.raw`-(\d{8}-\d{6})\.dump\.gpg`);
    expect(program).toContain("'^([0-9a-f]{64})  (\\S+)$'");
  });
});

/** The other direction: the server notices, from its own journal, that the workstation takes nothing any more. */
describe('the watch over the workstation on the server (AFLDB-ISSUE-352)', () => {
  const script = 'tools/maintenance/archive/afldb-archive-taker.sh';
  const unit = readFileSync('deploy/afldb-archive-taker.service', 'utf8');

  it('is a unit that reads the journal, for the account of the runbook, and has no way to the workstation', () => {
    const { user } = JSON.parse(readFileSync(`${DIR}/config.example.json`, 'utf8')) as { user: string };
    expect(unit).toMatch(new RegExp(`^ExecStart=\\S+afldb-archive-taker\\.sh /mnt/ssd/afldb-archive/export ${user} 4 \\S+alarm-email\\.sh$`, 'm'));
    expect(unit).toMatch(/^SupplementaryGroups=systemd-journal$/m);
    for (const line of [/^User=afldb-archive$/m, /^ProtectSystem=strict$/m, /^NoNewPrivileges=yes$/m, /^CapabilityBoundingSet=$/m]) expect(unit).toMatch(line);
    expect(readFileSync('deploy/afldb-archive-taker.timer', 'utf8')).toMatch(/^OnCalendar=\*-\*-\* 18:30\n[\s\S]*^Persistent=true\nUnit=afldb-archive-taker\.service$/m);
    expect(readFileSync(script, 'utf8').replace(/^\s*#.*$/gm, '')).not.toMatch(/(^|[;|&(])\s*(ssh|scp|sftp|curl|nc)\s/m);
    expect(readFileSync('docs/runbooks/backup-archive-workstation.md', 'utf8')).toContain('internal-sftp -R -l INFO -d ');
  });

  it.skipIf(process.platform !== 'linux')('counts only a recent dump that was read to its full size; everything else alarms [requires Linux: sh, date; simulated journal]', () => {
    const dir = mkdtempSync(join(tmpdir(), 'afldb-taker-'));
    try {
      const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10).replaceAll('-', '');
      const name = (ago: number) => `afldb_prod-${day(ago)}-031000.dump.gpg`;
      for (const ago of [1, 9]) writeFileSync(join(dir, name(ago)), 'x'.repeat(1000));
      writeFileSync(join(dir, 'journalctl'), `#!/bin/sh\necho "$@" > ${dir}/asked\ncat ${dir}/journal\n`);
      writeFileSync(join(dir, 'alarm'), `#!/bin/sh\necho "$AFLDB_ALARM_SUBJECT" > ${dir}/sent\ncat >> ${dir}/sent\n`);
      for (const f of ['journalctl', 'alarm']) chmodSync(join(dir, f), 0o755);
      const run = (journal: string, alarm = join(dir, 'alarm')) => {
        writeFileSync(join(dir, 'journal'), journal);
        rmSync(join(dir, 'sent'), { force: true });
        const r = spawnSync('sh', [script, dir, userInfo().username, '4', alarm], { encoding: 'utf8', env: { ...process.env, PATH: `${dir}:/usr/bin:/bin` } });
        return { status: r.status, sent: existsSync(join(dir, 'sent')) ? readFileSync(join(dir, 'sent'), 'utf8') : '' };
      };
      const close = (file: string, bytes: number, written = 0) => `close "${dir}/${file}" bytes read ${bytes} written ${written}\n`;
      expect(run(close(name(9), 1000) + close(name(1), 1000))).toEqual({ status: 0, sent: '' });
      expect(readFileSync(join(dir, 'asked'), 'utf8')).toContain(`_UID=${userInfo().uid} SYSLOG_IDENTIFIER=internal-sftp`);
      for (const journal of ['', close(name(9), 1000), close(name(1), 999), close(name(2), 1000), close('MANIFEST.sha256', 1000), close(name(1), 1000, 5),
        `session opened for local user x from [192.0.2.1]\nopendir "${dir}"\n`]) {
        const { status, sent } = run(journal);
        expect([status, sent.split('\n')[0]], journal).toEqual([61, 'AFLDB backup archive: the workstation has no recent copy']);
      }
      expect(run('', '/bin/false').status).toBe(4);
      // AFLDB-ISSUE-445: in a test run both scripts of the server reach only a stand-in in the temporary folder, never a real alarm program.
      const inner = join(dir, 'inner');
      mkdirSync(inner);
      const watch = 'tools/maintenance/archive/afldb-archive-watch.sh';
      for (const [file, args] of [[script, [dir, userInfo().username, '4']], [watch, [join(dir, 'absent.json'), '28']]] as const) {
        for (const [temp, status, sent] of [[inner, 4, false], [dir, 61, true]] as const) {
          rmSync(join(dir, 'sent'), { force: true });
          const r = spawnSync('sh', [file, ...args, join(dir, 'alarm')],
            { encoding: 'utf8', env: { ...process.env, PATH: `${dir}:/usr/bin:/bin`, TMPDIR: temp, AFLDB_TEST_RUN: 'guard' } });
          expect([r.status, existsSync(join(dir, 'sent'))], `${file} with TMPDIR=${temp}`).toEqual([status, sent]);
        }
      }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

describe('the installation runbook over both computers (AFLDB-ISSUE-352)', () => {
  const read = (name: string) => readFileSync(`docs/runbooks/${name}.md`, 'utf8');
  const install = read('backup-installation');
  const sections = (text: string) => new Set([...text.matchAll(/^## (\d+)\. /gm)].map((m) => m[1]));

  it('names only sections that exist, steps in order, and a way back for each', () => {
    for (const [mark, name] of [['S', 'backup-archive'], ['W', 'backup-archive-workstation']]) {
      const named = [...install.matchAll(new RegExp(`\\[${mark} (\\d+)\\]`, 'g'))].map((m) => m[1]);
      expect(named.length).toBeGreaterThan(5);
      for (const n of named) expect([...sections(read(name))], `[${mark} ${n}]`).toContain(n);
    }
    // The pull runs from a copy outside the checkout: step 0 must compare that file, not only look for the commit.
    const before = install.slice(install.indexOf('**The open items of step 0.**'), install.indexOf('**The key test of step 3.**'));
    for (const text of ['installed on streamanator on', 'git merge-base --is-ancestor', 'the reviewed file is running']) expect(before).toContain(text);
    const steps = [...install.matchAll(/^\| (\d+) \|(.*)\|$/gm)];
    expect(steps.map((m) => Number(m[1]))).toEqual(Array.from({ length: 15 }, (_, i) => i));
    for (const [, n, rest] of steps) {
      const cells = rest.split(/(?<!\\)\|/).map((c) => c.trim());
      expect(cells, `step ${n}`).toHaveLength(4);
      expect(cells[1], `step ${n}`).toMatch(/OWNER/);
      if (n !== '0') expect(cells[3], `step ${n}: way back`).not.toBe('-');
    }
  });

  it('removes in the rollback what it installs, and is not marked as accepted', () => {
    const rollback = install.slice(install.indexOf('# ROLLBACK'));
    for (const file of ['afldb-archive-taker.service', 'afldb-archive-taker.timer', 'afldb-archive-taker.sh']) expect(rollback).toContain(file);
    expect(install).toMatch(/NOT installed, NOT accepted/);
    expect(readFileSync('docs/v2/evidence/cycle-20261228/backup/OWNER-DECISION.md', 'utf8').match(/NOT ACCEPTED/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it('makes the replaced administration key a condition of the times of loss, in both wordings and before the first comparison', () => {
    const decision = readFileSync('docs/v2/evidence/cycle-20261228/backup/OWNER-DECISION.md', 'utf8');
    const [a, b] = decision.slice(decision.indexOf('**A. Installation only**'), decision.indexOf('## 10.')).split('**B. Policy');
    for (const wording of [a, b]) {
      expect(wording).toMatch(/production's administration key[\s\S]*streamanator/);
      expect(wording.replaceAll(/\n> /g, ' ')).toContain('I aim to check when asked; each day of delay adds a day of possible loss.');
    }
    for (const text of [a, b]) expect(text).toContain('production was not already changed before the replacement');
    const block = install.slice(install.indexOf('**Before step 7: production'), install.indexOf('**The restore of step 7,**'));
    expect(block).toMatch(/Two keys of streamanator stay[\s\S]*nightly pull[\s\S]*hourly settle check/);
    expect(install.match(/^\| 7 \|.*$/m)?.[0]).toMatch(/administration key is replaced.*open one whole dump.*fingerprint is absent from production's list/);
    expect(install.match(/^\| 13 \|.*$/m)?.[0]).toContain('old fingerprint is still absent');
    expect(block).toMatch(/The proof: compare fingerprints[\s\S]*Only now\*\* remove the file of the old key/);
    for (const name of ['backup-installation', 'backup-archive-workstation']) expect(read(name)).not.toContain('Before step 13');
    expect(decision).not.toContain('Before step 13');
    expect(install).toMatch(/--delete-secret-keys[\s\S]*--list-secret-keys/);
  });

  it.skipIf(process.platform !== 'linux')('has only shell commands that parse, in all three runbooks [requires Linux: bash]', () => {
    for (const name of ['backup-installation', 'backup-archive', 'backup-archive-workstation']) {
      const blocks = [...read(name).matchAll(/^ *```bash\n([\s\S]*?)^ *```/gm)].map((m) => m[1].replaceAll(/<[a-z][^>\n]*>/g, 'PLACEHOLDER'));
      expect(blocks.length).toBeGreaterThan(1);
      for (const block of blocks) {
        const r = spawnSync('bash', ['-n'], { input: block, encoding: 'utf8' });
        expect([r.status, r.stderr], `${name}: ${block.slice(0, 80)}`).toEqual([0, '']);
      }
    }
  });
});
