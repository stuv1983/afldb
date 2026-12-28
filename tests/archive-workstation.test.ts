import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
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
    { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, timeout: 280_000 });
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
  }, 300_000);

  it('runs every listed case and agrees with the exit code of the harness', () => {
    expect(cases.length).toBeGreaterThanOrEqual(60);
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

  it('deletes single files only, and only at the four known places', () => {
    expect(program).not.toMatch(/Remove-Item|\brmdir\b|\bdel\b|Directory\]::Delete|\.Delete\(\$true|-Recurse/);
    expect([...program.matchAll(/\[IO\.File\]::Delete\((\$\w+)\)/g)].map((m) => m[1]).sort())
      .toEqual(['$file', '$file', '$path', '$path', '$path', '$sshConfig']);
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

  it('names no real address, account or folder in its templates', () => {
    const config = JSON.parse(readFileSync(`${DIR}/config.example.json`, 'utf8')) as Record<string, unknown>;
    for (const key of ['destination', 'host', 'identity_file', 'known_hosts_file']) expect(config[key]).toMatch(/^<.*>$/);
    expect([config.keep_daily, config.keep_weekly, config.keep_monthly, config.max_age_days, config.max_new_per_day]).toEqual([90, 52, 60, 3, 3]);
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
