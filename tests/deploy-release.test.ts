import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  appendFileSync, chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, rmSync, statSync,
  symlinkSync, utimesSync, writeFileSync,
} from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { verifyClaim } from '../src/lib/auth/tokens';
import { SITE_DESIGNS } from '../src/lib/site-settings';
import {
  ACCESS_PATHS,
  DEFAULTS,
  Refusal,
  adoptSiteDesign,
  SITE_DESIGN_CHECK,
  SITE_DESIGN_NAMES,
  cachingVerdict,
  designWitness,
  evaluatePromoteDesign,
  evaluateSiteDesignGate,
  fetchFresh,
  isSiteDesign,
  parseSiteDesignCheckArgs,
  parseSiteDesignJson,
  readBuildSiteDesign,
  releaseSiteDesign,
  runSiteDesignCheck,
  servingDesignOf,
  siteDesignCheckPaths,
  accessHoldEnforcedLine,
  checkAccessHold,
  cmdHostGate,
  parseAccessHold,
  restartInstruction,
  auditActivation,
  checkRollbackLedger,
  ledgerNamesDigest,
  classifyDrift,
  cmdPromote,
  compareNodeModulesToLock,
  deadlineEnforcedLine,
  deadlinePassed,
  evaluateHostGate,
  formatManifest,
  hashTree,
  isReleaseId,
  isServerOutput,
  migrationHeadOf,
  needrestartHold,
  compareKernelReleases,
  kernelState,
  parseAutoReboot,
  parseScheduledShutdown,
  predictAutoRebootMs,
  APT_RUN_COMMAND_PATTERN,
  parseAptHistory,
  parseArgs,
  parseExecStartNode,
  parseManifest,
  parseMeminfo,
  parseNotAfter,
  parseShowProps,
  parseSystemdTimestampUtc,
  parseUnsetEnvironment,
  linksOutside,
  readReleaseLink,
  releaseId,
  restartCoincidesWithApt,
  serviceEnvironment,
  smokeClaimCookie,
  smokeLogErrors,
  switchLink,
  unitSnapshot,
} from '../deploy/release.mjs';

/**
 * AFLDB-ISSUE-329 — the non-destructive release route (deploy/release.mjs).
 *
 * On 2026-10-31 an in-place `npm run build` deleted the live
 * `.next/standalone` before it failed, and production served 500s for every
 * asset. The route builds in a workspace outside the serving checkout and
 * switches only a validated release into service. The first block is pure
 * and runs anywhere; the second drives the real tool on Linux, against a
 * fixture repository, through every way a build can end, while a server keeps
 * serving from `current`. Design: issues/closed/AFLDB-ISSUE-329.md.
 */

const REPO = join(__dirname, '..');
const UNIT = readFileSync(join(REPO, 'deploy', 'afldb.service'), 'utf8');
const DROP_IN = readFileSync(join(REPO, 'deploy', 'afldb.service.d', 'release-route.conf'), 'utf8');
const TOOL = readFileSync(join(REPO, 'deploy', 'release.mjs'), 'utf8');

const REV = 'a'.repeat(40);

describe('AFLDB-ISSUE-329 — release identity and manifest rules', () => {
  it('names a release by revision prefix and BUILD_ID, and refuses anything else', () => {
    expect(releaseId(REV, 'QNEHXAtU53TzUjj0Mb7mv')).toBe('aaaaaaaaaaaa-QNEHXAtU53TzUjj0Mb7mv');
    expect(isReleaseId('9ed9c9dd3e84-QNEHXAtU53TzUjj0Mb7mv')).toBe(true);
    expect(() => releaseId('9ed9c9dd', 'QNEHXAtU53TzUjj0Mb7mv')).toThrow(/40-hex/);
    expect(() => releaseId(REV, '../x')).toThrow(/BUILD_ID/);
    expect(isReleaseId('../releases')).toBe(false);
  });

  it('classifies only the server\'s own ISR output as allowed drift', () => {
    expect(isServerOutput('.next/standalone/.next/cache/fetch-cache/x')).toBe(true);
    expect(isServerOutput('.next/standalone/.next/server/app/matches/123.html')).toBe(true);
    expect(isServerOutput('.next/standalone/.next/server/app/matches/123.rsc')).toBe(true);
    expect(isServerOutput('.next/standalone/.next/server/app/matches/123.meta')).toBe(true);
    expect(isServerOutput('.next/standalone/.next/server/app/matches/123.segments/_tree.segment.rsc')).toBe(true);
    expect(isServerOutput('.next/standalone/.next/server/app/matches/[id]/page.js')).toBe(false);
    expect(isServerOutput('.next/standalone/.next/static/chunks/main.js')).toBe(false);
    expect(isServerOutput('.next/standalone/server.js')).toBe(false);
    expect(isServerOutput('deploy/server-cluster.mjs')).toBe(false);
  });

  it('fails a missing, changed or added code file and reports ISR drift without failing', () => {
    const sha = (c: string) => c.repeat(64);
    const built = [
      { path: '.next/standalone/server.js', sha256: sha('1') },
      { path: '.next/standalone/.next/static/css/a.css', sha256: sha('2') },
      { path: '.next/standalone/.next/server/app/index.html', sha256: sha('3') },
    ];
    const isrOnly = classifyDrift(built, [
      built[0], built[1],
      { path: '.next/standalone/.next/server/app/index.html', sha256: sha('9') },
      { path: '.next/standalone/.next/server/app/matches/1.html', sha256: sha('8') },
    ]);
    expect(isrOnly.ok).toBe(true);
    expect(isrOnly.serverOutput).toHaveLength(2);

    const broken = classifyDrift(built, [
      { path: '.next/standalone/server.js', sha256: sha('7') },
      { path: '.next/standalone/.next/server/app/page.js', sha256: sha('6') },
    ]);
    expect(broken.ok).toBe(false);
    expect(broken.changed).toEqual(['.next/standalone/server.js']);
    expect(broken.missing).toEqual(['.next/standalone/.next/static/css/a.css']);
    expect(broken.added).toEqual(['.next/standalone/.next/server/app/page.js']);
  });

  it('round-trips a sha256sum-format manifest in path order', () => {
    const text = formatManifest([
      { path: 'b', sha256: 'b'.repeat(64) },
      { path: 'a b', sha256: 'a'.repeat(64) },
    ]);
    expect(text).toBe(`${'a'.repeat(64)}  a b\n${'b'.repeat(64)}  b\n`);
    expect(parseManifest(text).map((e: { path: string }) => e.path)).toEqual(['a b', 'b']);
    expect(() => parseManifest('nonsense\n')).toThrow(/malformed/);
  });

  it('treats Next render failures and health errors in the smoke log as failures', () => {
    expect(smokeLogErrors('▲ Next.js 16.3.1\n✓ Ready in 412ms\n')).toEqual([]);
    expect(smokeLogErrors(' ⨯ Error: relation "x" does not exist\n')).toHaveLength(1);
    expect(smokeLogErrors('[health] database unreachable\n')).toHaveLength(1);
  });

  it('reads MemAvailable and swap from /proc/meminfo', () => {
    const mem = parseMeminfo('MemTotal:        4014400 kB\nMemFree: 1 kB\nMemAvailable:     453632 kB\nSwapTotal:             0 kB\nSwapFree: 0 kB\n');
    expect(mem).toEqual({ memTotalMb: 3920, memAvailableMb: 443, swapTotalMb: 0, swapFreeMb: 0 });
  });

  it('parses its CLI options with the documented defaults', () => {
    const { command, args, opts } = parseArgs(['promote', 'x', '--root', '/r', '--no-live']);
    expect(command).toBe('promote');
    expect(args).toEqual(['x']);
    expect(opts.root).toBe('/r');
    expect(opts['no-live']).toBe(true);
    expect(opts['heap-mb']).toBe(3072);
    expect(opts['min-available-mb']).toBe(384);
    expect(opts.typecheck).toBe('in-build');
    expect(opts['require-available-mb']).toBeUndefined();
    // Admission defaults are the measured build need plus the guard floor, per type-check mode.
    expect(DEFAULTS.requireAvailableMb).toEqual({ 'in-build': 3200, 'off-host': 2100 });
  });

  it('signs a smoke beta claim the application middleware accepts, and none without a secret', async () => {
    const env = { AFLDB_SESSION_SECRET: 'test-secret-not-real', AFLDB_BETA_EPOCH: '3' };
    const cookie = smokeClaimCookie(env);
    expect(cookie).toMatch(/^afldb_beta=[\w-]+\.[\w-]+$/);
    const token = cookie!.slice('afldb_beta='.length);
    const claim = await verifyClaim(token, env.AFLDB_SESSION_SECRET, { kind: 'beta', minEpoch: 3 });
    expect(claim).toMatchObject({ v: 1, kind: 'beta', sub: 'release-smoke', epoch: 3 });
    expect(await verifyClaim(token, 'another-secret', { kind: 'beta', minEpoch: 3 })).toBeNull();
    expect(await verifyClaim(token, env.AFLDB_SESSION_SECRET, { kind: 'beta', minEpoch: 4 })).toBeNull();
    expect(smokeClaimCookie({})).toBeNull();
  });
});

describe('AFLDB-ISSUE-388 P1b-F6 — every release build gets its own preview key', () => {
  // Next reuses previewModeId from <distDir>/cache/.previewinfo when that file exists
  // (next/dist/build/preview-key-utils.js). A release build must therefore start from a
  // workspace that holds no .next at all: a new directory, filled by git archive only.
  const fn = (name: string) => {
    const start = TOOL.indexOf(`function ${name}(`);
    expect(start, `function ${name}`).toBeGreaterThanOrEqual(0);
    return TOOL.slice(start, TOOL.indexOf('\n}\n', start));
  };

  it('makes a new, uniquely named workspace and never reuses one', () => {
    const body = fn('newWorkspace');
    expect(body).toMatch(/randomBytes\(\d+\)/);
    expect(body).toContain('mkdirSync(workspace);'); // not recursive: an existing directory throws
  });

  it('fills the build source by git archive only', () => {
    expect(fn('extract')).toContain("'archive', '--format=tar', revision");
    expect(readFileSync(join(REPO, '.gitignore'), 'utf8')).toMatch(/^\/?\.next\/?$/m);
  });

  it('puts nothing but the archive and the .env link into the workspace before the build', () => {
    const start = TOOL.indexOf('const workspace = newWorkspace(root');
    const end = TOOL.indexOf("await step('build'", start);
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
    const before = TOOL.slice(start, end);
    expect(before).toContain('await extract(checkout, revision, src,');
    expect(before).not.toMatch(/\.next|previewinfo|cpSync|copyFileSync|renameSync|\bcp\b|rsync/);
    expect(before.match(/symlinkSync\(/g)).toEqual(['symlinkSync(']);
    expect(before).toContain("symlinkSync(envFile, join(src, '.env'))");
  });
});

describe('AFLDB-ISSUE-329 — the boot smoke starts the candidate with the service\'s environment', () => {
  it('derives the deny list from the unit, so every DSN the unit drops is dropped', () => {
    const names = parseUnsetEnvironment(UNIT);
    expect(names).toContain('AFLDB_OWNER_DATABASE_URL');
    expect(names).toContain('AFLDB_PROD_DATABASE_URL');
    expect(names).not.toContain('DATABASE_URL');
    expect(names).not.toContain('AFLDB_IMPORT_DATABASE_URL');
  });

  it('applies EnvironmentFile, then UnsetEnvironment, then Environment=, as systemd does', () => {
    const env = serviceEnvironment(
      'DATABASE_URL=postgres://app\nAFLDB_OWNER_DATABASE_URL="postgres://owner"\nNODE_ENV=development\nPORT=3100\n',
      UNIT,
    );
    expect(env.DATABASE_URL).toBe('postgres://app');
    expect(env.AFLDB_OWNER_DATABASE_URL).toBeUndefined();
    expect(env.NODE_ENV).toBe('production');
    expect(env.HOSTNAME).toBe('127.0.0.1');
    expect(parseExecStartNode(UNIT)).toMatch(/\/bin\/node$/);
  });
});

describe('AFLDB-ISSUE-329 — the systemd drop-in and the supervisor', () => {
  it('moves only the working directory and the writable path to the release root', () => {
    expect(DROP_IN).toMatch(/^\[Service\]$/m);
    expect(DROP_IN).toMatch(/^WorkingDirectory=\/home\/arm\/afldb-releases\/current$/m);
    const writable = DROP_IN.split('\n').filter((l) => l.startsWith('ReadWritePaths='));
    expect(writable).toEqual([
      'ReadWritePaths=',
      'ReadWritePaths=/home/arm/afldb-releases/releases',
      'ReadWritePaths=-/var/www/afldb-soon',
    ]);
    // The apex path is re-added exactly as the unit grants it.
    expect(UNIT).toMatch(/^ReadWritePaths=-\/var\/www\/afldb-soon$/m);
    for (const key of ['ExecStart', 'EnvironmentFile', 'UnsetEnvironment', 'Environment', 'User', 'Protect']) {
      expect(DROP_IN).not.toMatch(new RegExp(`^${key}`, 'm'));
    }
    // ExecStart stays relative, so it resolves inside the release.
    expect(UNIT).toMatch(/^ExecStart=\S+ deploy\/server-cluster\.mjs$/m);
  });

  it('logs the build identity at every start, outside the opt-in tracing branch', () => {
    const source = readFileSync(join(REPO, 'deploy', 'server-cluster.mjs'), 'utf8');
    const identity = source.indexOf('[afldb] serving build');
    expect(identity).toBeGreaterThan(-1);
    expect(identity).toBeLessThan(source.indexOf("AFLDB_TRACE_REQUESTS === 'on'"));
  });

  // 22 Nov 2026 independent review (ISSUE-362): with AFLDB_TRACE_REQUESTS=on the supervisor logged req.url (path and query) to the
  // service journal. The REAL server-cluster.mjs runs here against a stub standalone server on a loopback port; a synthetic
  // sentinel in the path and the query must never reach the captured trace, which carries only a route class.
  it('request tracing logs a route class, never the raw URL: a synthetic path/query sentinel is absent from the trace', async () => {
    const { createServer } = await import('node:net');
    const port = await new Promise<number>((resolve) => {
      const s = createServer();
      s.listen(0, '127.0.0.1', () => { const p = (s.address() as { port: number }).port; s.close(() => resolve(p)); });
    });
    const dir = mkdtempSync(join(tmpdir(), 'afldb-362-'));
    mkdirSync(join(dir, 'deploy'));
    mkdirSync(join(dir, '.next', 'standalone'), { recursive: true });
    copyFileSync(join(REPO, 'deploy', 'server-cluster.mjs'), join(dir, 'deploy', 'server-cluster.mjs'));
    writeFileSync(join(dir, '.next', 'standalone', 'server.js'), [
      "import http from 'node:http';",
      "http.createServer((req, res) => { res.end('ok'); }).listen(Number(process.env.PORT), '127.0.0.1');",
    ].join('\n'));
    let out = '';
    const server = spawn(process.execPath, ['deploy/server-cluster.mjs'], {
      cwd: dir, stdio: ['ignore', 'pipe', 'pipe'],
      env: { PATH: process.env.PATH, PORT: String(port), AFLDB_WORKERS: '1', AFLDB_TRACE_REQUESTS: 'on' } as unknown as NodeJS.ProcessEnv,
    });
    server.stdout!.on('data', (d) => { out += d; });
    server.stderr!.on('data', (d) => { out += d; });
    try {
      const until = Date.now() + 15_000;
      for (;;) {
        try { if ((await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(1000) })).ok) break; } catch { /* not up yet */ }
        if (Date.now() > until) throw new Error(`stub server did not start: ${out}`);
        await new Promise((r) => setTimeout(r, 100));
      }
      const SENTINEL = 'SENTINEL-TOKEN-8f3a91';
      await fetch(`http://127.0.0.1:${port}/players/${SENTINEL}?token=${SENTINEL}&email=${SENTINEL}%40example.test#frag-${SENTINEL}`);
      await fetch(`http://127.0.0.1:${port}/seasons/2026/rounds/3?x=1`);
      await fetch(`http://127.0.0.1:${port}/admin/584193`);
      await fetch(`http://127.0.0.1:${port}/${SENTINEL}/a/b/c/d/e`);
      const lines = () => out.split('\n').filter((l) => l.includes('[trace]'));
      const until2 = Date.now() + 5000;
      while (lines().length < 5 && Date.now() < until2) await new Promise((r) => setTimeout(r, 50));
      const trace = lines().join('\n');
      expect(trace).toMatch(/method=GET route=\/players\/:x\b/);
      expect(trace).toMatch(/route=\/seasons\/:x\/:x\/:x\b/);
      expect(trace).toMatch(/route=\/admin\/:x\b/);
      expect(out).not.toContain('584193');
      expect(trace).toMatch(/route=\/:x\/:x\/:x\/:x\/\*/);
      expect(trace).toMatch(/worker=1 pid=\d+ rid=[0-9a-f-]{36} build=\S+ status=200/); // the identity fields are retained
      expect(trace).not.toContain('url=');
      expect(trace).not.toContain('SENTINEL');
      expect(trace).not.toContain('token=');
      expect(trace).not.toContain('example.test');
      expect(trace).not.toContain('frag-');
      expect(out).not.toContain('SENTINEL'); // nothing else in the supervisor/worker output echoes it either
    } finally {
      server.kill('SIGTERM');
      await new Promise((r) => server.once('exit', r));
      rmSync(dir, { recursive: true, force: true });
    }
  }, 40_000);

  it('needs nothing but Node built-ins and the env-file guard, so it runs before npm ci', () => {
    const imports = [...TOOL.matchAll(/^import .* from '([^']+)';$/gm)].map((m) => m[1]);
    expect(imports.filter((s) => !s.startsWith('node:'))).toEqual(['../tools/build/env-in-standalone.mjs']);
  });
});

// ---------------------------------------------------------------------------- AFLDB-ISSUE-351

/**
 * AFLDB-ISSUE-351 — unattended upgrades restarted the production app and PostgreSQL (2026-11-14 06:35 AEDT), and
 * promote/rollback leave a window in which any restart activates the switched release without the status gate.
 * Pure rules; the CLI wiring is exercised in the Linux block below.
 */
describe('AFLDB-ISSUE-351 — the attended gate and the activation audit (pure)', () => {
  const NOW = Date.UTC(2026, 10, 14, 0, 0, 0);

  it('recognises a RUNNING upgrade by command line, and never the always-on shutdown handler', () => {
    // pgrep -f uses an ERE; the pattern is plain enough that a JS RegExp is the same language here.
    const re = new RegExp(APT_RUN_COMMAND_PATTERN);
    // real command lines of a running upgrade
    expect(re.test('/usr/bin/python3 /usr/bin/unattended-upgrade')).toBe(true);
    expect(re.test('/usr/bin/unattended-upgrade --download-only')).toBe(true);
    expect(re.test('/usr/lib/apt/apt.systemd.daily install')).toBe(true);
    // the handler that is always running on production (and on the DEV host): found by the real-systemd smoke
    expect(re.test('/usr/bin/python3 /usr/share/unattended-upgrades/unattended-upgrade-shutdown --wait-for-signal')).toBe(false);
    expect(re.test('unattended-upgrade-shutdown')).toBe(false);
    expect(re.test('/usr/share/unattended-upgrades/other')).toBe(false);
    expect(re.test('node deploy/release.mjs host-gate')).toBe(false);
  });

  const clear = () => ({
    nowMs: NOW,
    aptActive: [] as string[],
    aptProcesses: [] as string[],
    nextAptUpgradeMs: NOW + 20 * 3_600_000 as number | null,
    rebootRequired: { present: false, pkgs: [] as string[] },
    needrestartHold: { afldb: true, postgresql: true } as { afldb: boolean; postgresql: boolean } | null,
    units: {},
  });

  it('reads systemctl show properties and UTC timestamps, and nothing it cannot be sure of', () => {
    const props = parseShowProps('ActiveState=active\nMainPID=3774230\nInvocationID=a2584da119f84c5bb47e2c5a58f85755\nNRestarts=0\nActiveEnterTimestamp=Fri 2026-11-13 19:35:21 UTC\n');
    expect(unitSnapshot(props)).toEqual({ activeState: 'active', mainPid: 3774230, invocationId: 'a2584da119f84c5bb47e2c5a58f85755', nRestarts: 0, activeEnterMs: Date.UTC(2026, 10, 13, 19, 35, 21) });
    // A local-zone abbreviation (what systemctl prints for timer properties) is not guessed at.
    expect(parseSystemdTimestampUtc('Sat 2026-11-14 06:35:21 AEDT')).toBeNull();
    expect(unitSnapshot({ MainPID: '0' }).mainPid).toBeNull();
  });

  it('refuses promote while apt runs or is due inside the window, and lets a clear host through', () => {
    expect(evaluateHostGate(clear()).ok).toBe(true);
    expect(evaluateHostGate({ ...clear(), aptActive: ['apt-daily-upgrade.service'] }).refusals[0]).toMatch(/apt is running now/);
    expect(evaluateHostGate({ ...clear(), aptProcesses: ['unattended-upgr'] }).refusals[0]).toMatch(/package-manager process/);
    const due = evaluateHostGate({ ...clear(), nextAptUpgradeMs: NOW + 45 * 60_000 });
    expect(due.ok).toBe(false);
    expect(due.refusals[0]).toMatch(/apt-daily-upgrade is due in 45 min \(gate window 90 min\)/);
    expect(evaluateHostGate({ ...clear(), nextAptUpgradeMs: NOW + 45 * 60_000 }, { windowMin: 30 }).ok).toBe(true);
    // An unreadable timer is reported, never read as "nothing due".
    expect(evaluateHostGate({ ...clear(), nextAptUpgradeMs: null }).warnings.join()).toMatch(/could not be read/);
  });

  it('never refuses a rollback on host state: the emergency path stays open, with a warning', () => {
    const verdict = evaluateHostGate({ ...clear(), aptActive: ['apt-daily-upgrade.service'], nextAptUpgradeMs: NOW + 60_000 }, { mode: 'rollback' });
    expect(verdict.ok).toBe(true);
    expect(verdict.warnings.join(' | ')).toMatch(/apt is running now.*apt-daily-upgrade is due in 1 min/);
  });

  it('reports a pending reboot, and treats a missing needrestart hold as a warning unless strict', () => {
    const reboot = evaluateHostGate({ ...clear(), rebootRequired: { present: true, pkgs: ['linux-image-6.8.0-138-generic', 'libc6'] } });
    expect(reboot.ok).toBe(true);
    expect(reboot.warnings.join()).toMatch(/reboot pending \(1 kernel package/);
    const none = { ...clear(), needrestartHold: { afldb: false, postgresql: true } };
    expect(evaluateHostGate(none).warnings.join()).toMatch(/hold missing for afldb:/);
    expect(evaluateHostGate(none).ok).toBe(true);
    expect(evaluateHostGate(none, { strict: true }).refusals.join()).toMatch(/hold missing for afldb:/);
    expect(evaluateHostGate({ ...clear(), needrestartHold: null }).warnings.join()).toMatch(/needrestart configuration unreadable/);
  });

  it('recognises the owner needrestart hold, and not the stock configuration production runs today', () => {
    const policy = [
      '# afldb and PostgreSQL restarts are owner-scheduled (ISSUE-351)',
      '$nrconf{override_rc}->{qr(^afldb\\.service$)} = 0;',
      '$nrconf{override_rc}->{qr(^postgresql(@.+)?\\.service$)} = 0;',
    ].join('\n');
    expect(needrestartHold(policy)).toEqual({ afldb: true, postgresql: true });
    expect(needrestartHold('# $nrconf{override_rc}->{qr(^afldb)} = 0;')).toEqual({ afldb: false, postgresql: false });
    // Production's stock needrestart.conf (probed read-only 2026-11-14): its override_rc list names neither unit.
    const stock = '$nrconf{override_rc} = {\n    qr(^dbus) => 0,\n    qr(^docker) => 0,\n    qr(^systemd-logind) => 0,\n};\n';
    expect(needrestartHold(stock)).toEqual({ afldb: false, postgresql: false });
    expect(needrestartHold('$nrconf{override_rc} = {\n    qr(^afldb) => 0,\n    qr(^postgresql) => 0,\n};')).toEqual({ afldb: true, postgresql: true });
  });

  it('the shipped needrestart policy is the one the gate recognises, and the apt policy keeps security updates', () => {
    const conf = readFileSync(join(REPO, 'deploy', 'host-policy', 'needrestart-afldb-hold.conf'), 'utf8');
    expect(needrestartHold(conf)).toEqual({ afldb: true, postgresql: true });
    const apt = readFileSync(join(REPO, 'deploy', 'host-policy', 'apt-52-afldb-unattended.conf'), 'utf8');
    // It only blacklists PostgreSQL packages: no Allowed-Origins or Automatic-Reboot change.
    expect(apt).toMatch(/Unattended-Upgrade::Package-Blacklist \{[^}]*"postgresql-16";/);
    expect(apt.split('\n').filter((l) => !l.startsWith('//')).join('\n')).not.toMatch(/Allowed-Origins|Automatic-Reboot/);
  });

  const local = (y: number, mo: number, d: number, h: number, mi: number, s: number) => new Date(y, mo - 1, d, h, mi, s).getTime();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stampOf = (ms: number) => {
    const d = new Date(ms);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}  ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  };
  // The 2026-11-14 06:35 libc6 upgrade as /var/log/apt/history.log recorded it (production, read-only).
  const HISTORY = [
    `Start-Date: ${stampOf(local(2026, 11, 14, 6, 35, 1))}`, 'Commandline: /usr/bin/unattended-upgrade', 'Upgrade: libc6:amd64 (2.39-0ubuntu8.9, 2.39-0ubuntu8.12)',
    `End-Date: ${stampOf(local(2026, 11, 14, 6, 35, 14))}`, '',
  ].join('\n');

  it('flags a restart that coincides with an unattended-upgrade run as not the owner\'s, and accepts a confirmed one', () => {
    const entries = parseAptHistory(HISTORY);
    expect(entries).toHaveLength(1);
    expect(entries[0].command).toBe('/usr/bin/unattended-upgrade');
    const restartedAt = local(2026, 11, 14, 6, 35, 21); // afldb ActiveEnterTimestamp that morning
    expect(restartCoincidesWithApt(entries, restartedAt)?.command).toMatch(/unattended-upgrade/);
    expect(restartCoincidesWithApt(entries, local(2026, 11, 14, 9, 12, 0))).toBeNull();
    expect(restartCoincidesWithApt(entries, null)).toBeNull();

    const opened = { op: 'promote', id: 'X', window: { at: new Date(local(2026, 11, 14, 6, 30, 0)).toISOString(), afldb: { invocationId: 'OLD' } } };
    const now = { invocationId: 'NEW', nRestarts: 0, activeEnterMs: restartedAt };
    const base = { events: [opened], id: 'X', now, aptEntries: entries, nowMs: local(2026, 11, 14, 7, 0, 0) };
    const hit = auditActivation({ ...base, confirmed: false });
    expect(hit.problems[0]).toMatch(/unattended-upgrade signature, so this may not be your attended restart/);
    expect(auditActivation({ ...base, confirmed: true }).problems).toEqual([]);
    // A restart nowhere near an apt run is not flagged; the same identity change is only noted.
    const calm = auditActivation({ ...base, now: { ...now, activeEnterMs: local(2026, 11, 14, 6, 50, 0) }, confirmed: false });
    expect(calm.problems).toEqual([]);
    expect(calm.notes.join(' | ')).toMatch(/restarted since promote \(InvocationID OLD -> NEW\)/);
    // No recorded window (promoted before ISSUE-351, or the gate skipped): said so, never failed.
    expect(auditActivation({ ...base, events: [], confirmed: false }).notes.join()).toMatch(/no recorded activation window/);
  });

  it('ISSUE-366 §5: a restart confirmation is bound to one InvocationID and covers that invocation only', () => {
    const entries = parseAptHistory(HISTORY);
    const restartedAt = local(2026, 11, 14, 6, 35, 21);
    const opened = { op: 'promote', id: 'X', window: { at: new Date(local(2026, 11, 14, 6, 30, 0)).toISOString(), afldb: { invocationId: 'OLD' } } };
    const now = { invocationId: 'NEW', nRestarts: 0, activeEnterMs: restartedAt };
    const base = { events: [opened], id: 'X', now, aptEntries: entries, nowMs: local(2026, 11, 14, 7, 0, 0), confirmed: false };
    // The apt-coincidence hit names the exact option to rerun with.
    expect(auditActivation(base).problems[0]).toMatch(/rerun with --confirm-restart-invocation NEW/);
    // The owner attests THIS invocation: the apt hit is accepted and the attestation is noted.
    const bound = auditActivation({ ...base, confirmInvocation: 'NEW' });
    expect(bound.problems).toEqual([]);
    expect(bound.notes.join(' | ')).toMatch(/owner-attested restart: InvocationID NEW \(this invocation only\)/);
    // A confirmation naming another invocation (an earlier restart) does not carry over, and fails outright even where
    // there is no apt signature to excuse.
    const stale = auditActivation({ ...base, confirmInvocation: 'OLD' });
    expect(stale.problems.join()).toMatch(/names InvocationID OLD, but the service is now InvocationID NEW: .*needs its own attestation/);
    const staleCalm = auditActivation({ ...base, now: { ...now, activeEnterMs: local(2026, 11, 14, 6, 50, 0) }, confirmInvocation: 'OLD' });
    expect(staleCalm.problems).toHaveLength(1);
    // The unbound flag does not rescue a mismatched binding: the mismatch AND the unexcused apt hit both fail.
    const both = auditActivation({ ...base, confirmed: true, confirmInvocation: 'OLD' }).problems.join(' | ');
    expect(both).toMatch(/needs its own attestation/);
    expect(both).toMatch(/unattended-upgrade signature/);
    // The service identity cannot be read: nothing can be matched, so the confirmation fails rather than passes.
    for (const unread of [null, { ...now, invocationId: null }]) {
      expect(auditActivation({ ...base, now: unread, confirmInvocation: 'NEW' }).problems.join()).toMatch(/InvocationID cannot be read/);
    }
    // An earlier status-pass recorded with a confirmation is never read as one.
    const passed = { op: 'status-pass', id: 'X', invocationId: 'NEW', restartConfirmation: { invocationId: 'NEW' } };
    expect(auditActivation({ ...base, events: [opened, passed] }).problems[0]).toMatch(/unattended-upgrade signature/);
  });

  it('refuses rollback only on a PROVEN schema mismatch, and never because the database is unreachable', () => {
    expect(migrationHeadOf(['src/db/migrations/009_a.sql', 'src/db/migrations/118_b.sql', 'src/db/migrations/README.md'])).toBe('118_b.sql');
    expect(migrationHeadOf([])).toBeNull();
    // Database down: no ledger head supplied -> proceeds, says nothing was checked.
    const down = checkRollbackLedger({ targetHead: '117_x.sql', ledgerHead: undefined, accept: undefined });
    expect(down).toMatchObject({ ok: true, status: 'not-checked' });
    expect(down.message).toMatch(/NOT checked/);
    expect(checkRollbackLedger({ targetHead: undefined, ledgerHead: '118_y.sql', accept: undefined })).toMatchObject({ ok: true, status: 'target-unknown' });
    expect(checkRollbackLedger({ targetHead: '118_y.sql', ledgerHead: '118_y.sql', accept: undefined })).toMatchObject({ ok: true, status: 'match' });
    const ahead = checkRollbackLedger({ targetHead: '117_x.sql', ledgerHead: '118_y.sql', accept: undefined });
    expect(ahead.ok).toBe(false);
    expect(ahead.message).toMatch(/the database is 1 migration\(s\) ahead of the target \(118_y\.sql applied, target built at 117_x\.sql\).*--accept-schema-ahead 118_y\.sql/);
    expect(checkRollbackLedger({ targetHead: '117_x.sql', ledgerHead: '118_y.sql', accept: '118_y.sql' })).toMatchObject({ ok: true, status: 'accepted' });
    // The acknowledgement must name THIS ledger head; another value does not pass.
    expect(checkRollbackLedger({ targetHead: '117_x.sql', ledgerHead: '118_y.sql', accept: '117_x.sql' }).ok).toBe(false);
    // AFLDB-ISSUE-351 (migration 119): a database BEHIND the target is refused, and no acknowledgement passes it.
    const behind = checkRollbackLedger({ targetHead: '119_z.sql', ledgerHead: '118_y.sql', accept: undefined });
    expect(behind).toMatchObject({ ok: false, status: 'schema-behind' });
    expect(behind.message).toMatch(/expects 1 migration\(s\) the database has not applied.*--accept-schema-ahead does not apply/);
    expect(checkRollbackLedger({ targetHead: '119_z.sql', ledgerHead: '118_y.sql', accept: '118_y.sql' })).toMatchObject({ ok: false, status: 'schema-behind' });
    // Names, not numbers alone: the same number under another name is a diverged schema; no acknowledgement passes it.
    for (const accept of [undefined, '119_other.sql', '119_draftguru_gate_app_read.sql']) {
      expect(checkRollbackLedger({ targetHead: '119_draftguru_gate_app_read.sql', ledgerHead: '119_other.sql', accept })).toMatchObject({ ok: false, status: 'name-mismatch' });
    }
    // The successor release's rollback (target built at 118, ledger 119): refused without, accepted only with, the exact ledger head.
    const r119 = { targetHead: '118_fixtures_unconfirmed_participants.sql', ledgerHead: '119_draftguru_gate_app_read.sql' };
    expect(checkRollbackLedger({ ...r119, accept: undefined })).toMatchObject({ ok: false, status: 'mismatch' });
    expect(checkRollbackLedger({ ...r119, accept: '119_other.sql' })).toMatchObject({ ok: false, status: 'mismatch' });
    expect(checkRollbackLedger({ ...r119, accept: '119_draftguru_gate_app_read.sql' })).toMatchObject({ ok: true, status: 'accepted' });
    for (const head of ['garbage', '119_X.sql', '119-x.sql', '19_x.sql']) expect(checkRollbackLedger({ targetHead: '117_x.sql', ledgerHead: head, accept: undefined })).toMatchObject({ ok: false, status: 'bad-input' });
  });

  it('compares the installed tree with the lock: version, integrity, extraneous and missing, but not optional or omitted dev packages', () => {
    const lock = { packages: {
      '': {},
      'node_modules/a': { version: '1.0.0', integrity: 'sha512-A' },
      'node_modules/b': { version: '2.0.0', integrity: 'sha512-B', dev: true },
      'node_modules/c': { version: '3.0.0', optional: true },
    } };
    const installedOk = { packages: { 'node_modules/a': { version: '1.0.0', integrity: 'sha512-A' }, 'node_modules/b': { version: '2.0.0', integrity: 'sha512-B' } } };
    expect(compareNodeModulesToLock(lock, installedOk)).toMatchObject({ status: 'ok', checked: 2 });
    expect(compareNodeModulesToLock(lock, { packages: { 'node_modules/a': { version: '1.0.1', integrity: 'sha512-A' }, 'node_modules/b': installedOk.packages['node_modules/b'] } }).changed)
      .toEqual(['node_modules/a installed 1.0.1 locked 1.0.0']);
    expect(compareNodeModulesToLock(lock, { packages: { ...installedOk.packages, 'node_modules/z': { version: '9.9.9' } } }).extraneous).toEqual(['node_modules/z']);
    expect(compareNodeModulesToLock(lock, { packages: { 'node_modules/b': installedOk.packages['node_modules/b'] } }).missing).toEqual(['node_modules/a']);
    expect(compareNodeModulesToLock(lock, { packages: { 'node_modules/a': installedOk.packages['node_modules/a'] } }).status).toBe('ok'); // dev omitted: a choice
    expect(compareNodeModulesToLock(lock, null).status).toBe('unknown');
  });

  it.runIf(process.platform === 'linux')('check-node-modules exits 1 on drift, 0 on a matching or unrecorded tree; the settle wrapper only warns', () => {
    const dir = mkdtempSync(join(tmpdir(), 'afldb-364-nm-'));
    try {
      const run = () => spawnSync(process.execPath, [join(REPO, 'deploy', 'release.mjs'), 'check-node-modules', '--checkout', dir], { encoding: 'utf8' });
      writeFileSync(join(dir, 'package-lock.json'), JSON.stringify({ packages: { '': {}, 'node_modules/a': { version: '1.0.0', integrity: 'sha512-A' } } }));
      expect(run().stdout).toMatch(/NODE_MODULES UNKNOWN/); // no installed record: not verified, not failed
      expect(run().status).toBe(0);
      mkdirSync(join(dir, 'node_modules'));
      writeFileSync(join(dir, 'node_modules', '.package-lock.json'), JSON.stringify({ packages: { 'node_modules/a': { version: '1.0.0', integrity: 'sha512-A' } } }));
      expect(run().stdout).toMatch(/NODE_MODULES OK \(1 installed packages match the lock\)/);
      writeFileSync(join(dir, 'node_modules', '.package-lock.json'), JSON.stringify({ packages: { 'node_modules/a': { version: '1.0.1', integrity: 'sha512-A' } } }));
      const drift = run();
      expect(drift.status).toBe(1);
      expect(drift.stderr).toMatch(/node_modules differ from package-lock\.json: changed 1 \[node_modules\/a installed 1\.0\.1 locked 1\.0\.0\]/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
    // The nightly wrapper records the drift marker and carries on: no new silent missed night (ISSUE-332 has no alerting yet).
    const wrapper = readFileSync(join(REPO, 'deploy', 'afldb-settle-afl-api.sh'), 'utf8').replace(/\r\n/g, '\n');
    const check = wrapper.indexOf('deploy/release.mjs check-node-modules --checkout "$PROJECT_ROOT"');
    expect(check).toBeGreaterThan(wrapper.indexOf('export AFLDB_SKIP_DOTENV=1'));
    expect(check).toBeLessThan(wrapper.indexOf('"$NODE" "$TSX"'));
    expect(wrapper.slice(check, check + 220)).toMatch(/\|\| nm_status=\$\?/);
    expect(wrapper).toContain('AFLDB_NODE_MODULES_DRIFT');
    expect(wrapper).toContain('AFLDB_NODE_MODULES_CHECK_FAILED');
  });

  // Review A-09: drift and "the check never reached a verdict" must not share a journal marker, and
  // neither may ever stop the settle. The real wrapper block runs under `set -eu` with a fake NODE.
  describe.runIf(process.platform === 'linux')('the settle wrapper tells drift from a check that failed to run (ISSUE-364 A-09)', () => {
    const wrapperText = () => readFileSync(join(REPO, 'deploy', 'afldb-settle-afl-api.sh'), 'utf8').replace(/\r\n/g, '\n');
    const block = () => {
      const text = wrapperText();
      const start = text.indexOf('if [ -f deploy/release.mjs ]; then');
      const end = text.indexOf('\nfi\n', start);
      expect(start).toBeGreaterThan(0);
      expect(end).toBeGreaterThan(start);
      return text.slice(start, end + 4);
    };
    const runBlock = (node: string, checkout: string) => spawnSync('sh', ['-c',
      `set -eu\nNODE=${JSON.stringify(node)}\nPROJECT_ROOT=${JSON.stringify(checkout)}\ncd "$PROJECT_ROOT"\n${block()}\necho REACHED_THE_SEASON_STEP`,
    ], { encoding: 'utf8' });
    const checkoutWith = (release: 'real' | string, installedVersion?: string) => {
      const dir = mkdtempSync(join(tmpdir(), 'afldb-364-wrap-'));
      mkdirSync(join(dir, 'deploy'));
      if (release === 'real') {
        // A copy, not a symlink: release.mjs only runs main() when argv[1] equals its own real path.
        copyFileSync(join(REPO, 'deploy', 'release.mjs'), join(dir, 'deploy', 'release.mjs'));
        mkdirSync(join(dir, 'tools', 'build'), { recursive: true });
        copyFileSync(join(REPO, 'tools', 'build', 'env-in-standalone.mjs'), join(dir, 'tools', 'build', 'env-in-standalone.mjs'));
      } else writeFileSync(join(dir, 'deploy', 'release.mjs'), release);
      writeFileSync(join(dir, 'package-lock.json'), JSON.stringify({ packages: { '': {}, 'node_modules/a': { version: '1.0.0', integrity: 'sha512-A' } } }));
      if (installedVersion) {
        mkdirSync(join(dir, 'node_modules'));
        writeFileSync(join(dir, 'node_modules', '.package-lock.json'), JSON.stringify({ packages: { 'node_modules/a': { version: installedVersion, integrity: 'sha512-A' } } }));
      }
      return dir;
    };
    const cleanup: string[] = [];
    afterAll(() => { for (const dir of cleanup) rmSync(dir, { recursive: true, force: true }); });

    it('real drift: the DRIFT marker, not the CHECK_FAILED one, and the run continues', () => {
      const dir = checkoutWith('real', '1.0.1'); cleanup.push(dir);
      const run = runBlock(process.execPath, dir);
      expect(run.status).toBe(0);
      expect(run.stdout).toContain('NODE_MODULES MISMATCH');
      expect(run.stderr).toContain('AFLDB_NODE_MODULES_DRIFT: node_modules differ from package-lock.json');
      expect(run.stderr).not.toContain('AFLDB_NODE_MODULES_CHECK_FAILED');
      expect(run.stdout).toContain('REACHED_THE_SEASON_STEP');
    });

    it('a matching or unrecorded tree prints neither marker', () => {
      for (const installed of ['1.0.0', undefined]) {
        const dir = checkoutWith('real', installed); cleanup.push(dir);
        const run = runBlock(process.execPath, dir);
        expect(run.status).toBe(0);
        expect(run.stderr).not.toMatch(/AFLDB_NODE_MODULES_(DRIFT|CHECK_FAILED)/);
        expect(run.stdout).toContain('REACHED_THE_SEASON_STEP');
      }
    });

    it.each([
      ['a refusal or crash that exits 1 (the same code as drift)', `console.error('release: ERROR: boom'); process.exitCode = 1;`, 1],
      ['a usage refusal that exits 2', `console.error('usage: node deploy/release.mjs ...'); process.exitCode = 2;`, 2],
      ['an interrupt that exits 130', `process.exitCode = 130;`, 130],
    ])('%s: the CHECK_FAILED marker with the exit code, never the DRIFT marker, and the run continues', (_label, body, code) => {
      const dir = checkoutWith(body); cleanup.push(dir);
      const run = runBlock(process.execPath, dir);
      expect(run.status).toBe(0);
      expect(run.stderr).toContain(`AFLDB_NODE_MODULES_CHECK_FAILED: the node_modules check did not reach a verdict (exit ${code}); node_modules is NOT verified`);
      expect(run.stderr).not.toContain('AFLDB_NODE_MODULES_DRIFT');
      expect(run.stdout).toContain('REACHED_THE_SEASON_STEP');
    });

    it('a Node that cannot be executed is a failed check, not drift', () => {
      const dir = checkoutWith('real', '1.0.1'); cleanup.push(dir);
      const run = runBlock('/nonexistent/node', dir);
      expect(run.status).toBe(0);
      expect(run.stderr).toMatch(/AFLDB_NODE_MODULES_CHECK_FAILED: .*\(exit 127\)/);
      expect(run.stderr).not.toContain('AFLDB_NODE_MODULES_DRIFT');
    });

    it('a check that merely mentions the drift text in a failure is still a failed check', () => {
      const dir = checkoutWith(`console.error('release: node_modules differ from package-lock.json: pretend'); process.exitCode = 1;`); cleanup.push(dir);
      const run = runBlock(process.execPath, dir);
      expect(run.stderr).toContain('AFLDB_NODE_MODULES_CHECK_FAILED');
      expect(run.stderr).not.toContain('AFLDB_NODE_MODULES_DRIFT');
    });
  });

  it('adds the attended and host-state options to the CLI without changing its defaults', () => {
    const { opts } = parseArgs(['promote', 'x', '--attended', '--confirm-attended-restart', '--host-state', '/f.json']);
    expect(opts.attended).toBe(true);
    expect(opts['confirm-attended-restart']).toBe(true);
    expect(opts['host-state']).toBe('/f.json');
    expect(parseArgs(['status']).opts.attended).toBeUndefined();
    expect(parseArgs(['status']).opts['pg-unit']).toBe('postgresql@16-main.service');
    // ISSUE-366 §5: the bound confirmation is a value option, not a flag.
    expect(parseArgs(['status', '--expect', 'x', '--confirm-restart-invocation', 'abc123']).opts['confirm-restart-invocation']).toBe('abc123');
    expect(() => parseArgs(['status', '--confirm-restart-invocation'])).toThrow(/needs a value/);
    expect(parseArgs(['status']).opts['confirm-restart-invocation']).toBeUndefined();
  });

  it('review finding 6: --not-after is strict, and promotion is permitted at the deadline instant and refused from 1 ms after it', () => {
    const cutoff = Date.UTC(2026, 10, 24, 0, 30, 0) / 1000; // Tue 24 Nov 2026 11:30 Australia/Melbourne
    expect(cutoff).toBe(1795480200);
    // Optional: absent means no deadline (every caller that predates the option).
    expect(parseArgs(['promote', 'x', '--attended']).opts['not-after']).toBeUndefined();
    expect(parseNotAfter(undefined)).toBeNull();
    expect(parseArgs(['promote', 'x', '--not-after', '1795480200']).opts['not-after']).toBe('1795480200');
    expect(parseNotAfter('1795480200')).toBe(1795480200);
    expect(parseNotAfter('1600000000')).toBe(1600000000);
    expect(parseNotAfter('4102444800')).toBe(4102444800);
    for (const bad of ['', '0', '179548020', '17954802000', '1795480200.5', ' 1795480200', '1795480200 ', '1795480200\n', '+795480200', '-795480200',
      '1.79548e9', '0x6b04a548', 'tomorrow', '--attended', '1599999999', '4102444801', '9999999999', '\uff11795480200', 1795480200, true]) {
      expect(() => parseNotAfter(bad), JSON.stringify(bad)).toThrow(Refusal);
      expect(() => parseNotAfter(bad), JSON.stringify(bad)).toThrow(/^--not-after must be an epoch time in whole seconds .* Nothing was changed\.$/s);
    }
    expect(() => parseArgs(['promote', 'x', '--not-after'])).toThrow(/--not-after needs a value/);
    // The boundary, in milliseconds: the deadline instant itself is still permitted.
    expect(deadlinePassed(cutoff * 1000 - 1, cutoff)).toBe(false);
    expect(deadlinePassed(cutoff * 1000, cutoff)).toBe(false);
    expect(deadlinePassed(cutoff * 1000 + 1, cutoff)).toBe(true);
    expect(deadlinePassed(cutoff * 1000 + 999, cutoff)).toBe(true);
    expect(deadlinePassed((cutoff + 1) * 1000, cutoff)).toBe(true);
    // The line a packet script requires from host-gate before it calls promote.
    expect(deadlineEnforcedLine(cutoff)).toBe('PROMOTION DEADLINE ENFORCED not-after=1795480200 not-reached');
  });

  it('R6 r12: --access-hold is optional and strict, and host-gate names the hold it enforces in one exact line', () => {
    expect(parseArgs(['promote', 'x', '--attended']).opts['access-hold']).toBeUndefined();
    expect(parseAccessHold(undefined)).toBeNull();
    expect(parseArgs(['promote', 'x', '--access-hold', '0123456789abcdef']).opts['access-hold']).toBe('0123456789abcdef');
    expect(parseAccessHold('0123456789abcdef')).toBe('0123456789abcdef');
    for (const bad of ['', '0123456789ABCDEF', '0123456789abcde', '0123456789abcdef0', ' 0123456789abcdef', 'release', 123, true]) {
      expect(() => parseAccessHold(bad), JSON.stringify(bad)).toThrow(/^--access-hold must be the 16-hex hold-id .* Nothing was changed\.$/s);
    }
    expect(() => parseArgs(['promote', 'x', '--access-hold'])).toThrow(/--access-hold needs a value/);
    expect(accessHoldEnforcedLine('0123456789abcdef')).toBe('ACCESS HOLD ENFORCED hold-id=0123456789abcdef active');
    // production paths are constants; the CLI has no option that redirects them
    // R6 r13 (Astra MED 1): a held promotion's next step is the leased restart only; rollback and unheld promotion keep the bare one
    // ISSUE-378: tsc infers `holdId = null` in the .mjs as `null | undefined`; the runtime contract is a hold-id string or null
    const held = (restartInstruction as (holdId?: string | null) => string)('0123456789abcdef');
    expect(held).toContain('afldb-phase4.sh use --hold-id 0123456789abcdef -- systemctl restart afldb');
    expect(held.match(/systemctl restart afldb/g)).toHaveLength(1);
    expect(held).not.toContain('never sudo in this arm session: systemctl restart afldb');
    expect(restartInstruction()).toMatch(/never sudo in this arm session: systemctl restart afldb$/);
    expect(restartInstruction(null)).not.toContain('use --hold-id');
    expect(ACCESS_PATHS).toEqual({ lease: '/run/afldb-access/use.lock', record: '/run/afldb-access/hold', epoch: '/var/lib/afldb-access/epoch',
      bootId: '/proc/sys/kernel/random/boot_id', proc: '/proc', owner: 0, flock: '/usr/bin/flock' });
    expect(Object.isFrozen(ACCESS_PATHS)).toBe(true);
  });
});

// ---------------------------------------------------------------------------- c24 stream H

describe('c24 stream H — the host gate sees what can reboot the host (pure, synthetic fixtures)', () => {
  // Local-time construction keeps these independent of the zone the suite runs in.
  const NOW = new Date(2026, 11, 24, 1, 30, 0).getTime(); // 01:30 local
  const H = 3_600_000;
  const clear = () => ({
    nowMs: NOW,
    aptActive: [] as string[],
    aptProcesses: [] as string[],
    nextAptUpgradeMs: NOW + 5 * H as number | null,
    rebootRequired: { present: false, pkgs: [] as string[] } as { present: boolean; pkgs: string[]; sinceMs?: number | null },
    needrestartHold: { afldb: true, postgresql: true },
    units: {},
    kernel: { running: '6.8.0-163-generic', newest: '6.8.0-163-generic', overdue: false } as { running: string | null; newest: string | null; overdue: boolean | null } | null,
    scheduledShutdown: { present: false } as { present: boolean; mode?: string; atMs?: number } | null,
    autoReboot: { enabled: false, time: 'now', withUsers: true } as { enabled: boolean; time: string; withUsers: boolean } | null,
    timers: [] as { unit: string; activates: string | null; nextMs: number | null }[] | null,
  });
  const pending = { present: true, pkgs: ['linux-image-6.8.0-163-generic', 'linux-base'], sinceMs: NOW - 20 * H };

  it('reads logind\'s scheduled shutdown from busctl or its file, and never reads garbage as "none"', () => {
    expect(parseScheduledShutdown('(st) "reboot" 1766505600000000\n')).toEqual({ present: true, mode: 'reboot', atMs: 1766505600000 });
    expect(parseScheduledShutdown('(st) "" 0\n')).toEqual({ present: false });
    // systemd 255 (the DEV host, 24 Dec 2026, read-only) reports "nothing scheduled" as an empty mode at USEC_INFINITY.
    expect(parseScheduledShutdown('(st) "" 18446744073709551615\n')).toEqual({ present: false });
    expect(parseScheduledShutdown('USEC=1766505600000000\nWARN_WALL=1\nMODE=reboot\nUID=0\n')).toEqual({ present: true, mode: 'reboot', atMs: 1766505600000 });
    expect(parseScheduledShutdown('')).toBeNull();
    expect(parseScheduledShutdown('Failed to get property ScheduledShutdown')).toBeNull();
  });

  it('a schedule whose time is not a real date is unknown, and never throws inside the gate (rollback included)', () => {
    expect(parseScheduledShutdown('(st) "reboot" 18446744073709551615\n')).toBeNull();
    expect(parseScheduledShutdown('(st) "reboot" 9999999999999999999\n')).toBeNull(); // below 2^64, beyond any Date
    expect(parseScheduledShutdown('USEC=18446744073709551615\nMODE=reboot\n')).toBeNull();
    // A snapshot (--host-state) can still carry one: reported as unreadable, in either mode, without a RangeError.
    const odd = { ...clear(), rebootRequired: { ...pending, sinceMs: 1.8e16 }, scheduledShutdown: { present: true, mode: 'reboot', atMs: 1.8e16 } };
    for (const mode of ['promote', 'rollback'] as const) {
      const verdict = evaluateHostGate(odd, { windowMin: 120, mode });
      expect(verdict.ok).toBe(true);
      expect(verdict.warnings.join()).toMatch(/a reboot is scheduled at a time that could not be read/);
      expect(verdict.warnings.join()).toMatch(/since an unreadable time/);
    }
  });

  it('reads the unattended-upgrades reboot settings with the defaults unattended-upgrade itself applies', () => {
    // The DEV host's apt-config dump (24 Dec 2026, read-only): Automatic-Reboot "true", Automatic-Reboot-Time "03:00".
    const dev = ['APT::Periodic::Unattended-Upgrade "1";', 'Unattended-Upgrade::DevRelease "auto";',
      'Unattended-Upgrade::Automatic-Reboot "true";', 'Unattended-Upgrade::Automatic-Reboot-Time "03:00";'].join('\n');
    expect(parseAutoReboot(dev)).toEqual({ enabled: true, time: '03:00', withUsers: true });
    expect(parseAutoReboot('APT::Periodic::Unattended-Upgrade "1";\n')).toEqual({ enabled: false, time: 'now', withUsers: true });
    expect(parseAutoReboot('Unattended-Upgrade::Automatic-Reboot "false";\nUnattended-Upgrade::Automatic-Reboot-WithUsers "false";\n'))
      .toEqual({ enabled: false, time: 'now', withUsers: false });
    // A longer key that merely starts the same way is not the setting.
    expect(parseAutoReboot('Unattended-Upgrade::Automatic-Reboot-Time "04:00";\n').enabled).toBe(false);
  });

  it('predicts the reboot unattended-upgrades schedules: now, +N, or the next HH:MM after its run', () => {
    const run = new Date(2026, 11, 23, 6, 53, 20).getTime(); // the DEV host's 23 Dec 06:53 run
    expect(predictAutoRebootMs('03:00', run)).toBe(new Date(2026, 11, 24, 3, 0, 0).getTime()); // what it scheduled
    expect(predictAutoRebootMs('07:00', run)).toBe(new Date(2026, 11, 23, 7, 0, 0).getTime());
    expect(predictAutoRebootMs('now', run)).toBe(run);
    expect(predictAutoRebootMs('+15', run)).toBe(run + 15 * 60_000);
    expect(predictAutoRebootMs('25:00', run)).toBeNull();
    expect(predictAutoRebootMs('tomorrow', run)).toBeNull();
    expect(predictAutoRebootMs('03:00', null)).toBeNull();
  });

  it('compares kernels numerically within one flavour, and calls an older running kernel an overdue restart', () => {
    expect(compareKernelReleases('6.8.0-155-generic', '6.8.0-163-generic')).toBeLessThan(0);
    expect(compareKernelReleases('6.8.0-99-generic', '6.8.0-100-generic')).toBeLessThan(0);
    expect(compareKernelReleases('6.8.0-163-generic', '6.8.0-163-generic')).toBe(0);
    const boot = ['config-6.8.0-155-generic', 'vmlinuz', 'vmlinuz.old', 'vmlinuz-6.8.0-155-generic', 'vmlinuz-6.8.0-163-generic', 'initrd.img-6.8.0-163-generic'];
    expect(kernelState('6.8.0-155-generic', boot)).toEqual({ running: '6.8.0-155-generic', newest: '6.8.0-163-generic', overdue: true });
    expect(kernelState('6.8.0-163-generic', boot)).toEqual({ running: '6.8.0-163-generic', newest: '6.8.0-163-generic', overdue: false });
    // Another flavour's newer kernel is not the one this boot would load.
    expect(kernelState('6.8.0-155-generic', ['vmlinuz-6.8.0-155-generic', 'vmlinuz-6.8.0-170-lowlatency']).overdue).toBe(false);
    expect(kernelState('6.8.0-155-generic', ['config-6.8.0-155-generic']).overdue).toBeNull();
  });

  it('keeps older fixtures (no reboot facts) exactly as they were: nothing new is judged', () => {
    const old: Record<string, unknown> = clear();
    for (const key of ['kernel', 'scheduledShutdown', 'autoReboot', 'timers']) delete old[key];
    const verdict = evaluateHostGate(old);
    expect(verdict.ok).toBe(true);
    expect(verdict.warnings).toEqual([]);
  });

  it('(a)+(b) refuses when a reboot is pending and the DEV host\'s reboot timer is due inside the window', () => {
    const timers = [
      { unit: 'apt-auto-reboot-if-required.timer', activates: 'apt-auto-reboot-if-required.service', nextMs: NOW + 90 * 60_000 },
      { unit: 'apt-auto-upgrade.timer', activates: 'apt-auto-upgrade.service', nextMs: NOW + 49 * H },
    ];
    const due = evaluateHostGate({ ...clear(), rebootRequired: pending, timers }, { windowMin: 120 });
    expect(due.ok).toBe(false);
    expect(due.refusals.join()).toMatch(/apt-auto-reboot-if-required\.timer is due \(.*in 90 min\) and a reboot is pending: it would reboot the host inside the gate window \(120 min\)/);
    expect(due.warnings.join()).toMatch(/reboot pending \(1 kernel package\(s\)\) since /);
    // Outside the window it is advance notice, not a refusal.
    const later = evaluateHostGate({ ...clear(), rebootRequired: pending, timers }, { windowMin: 60 });
    expect(later.ok).toBe(true);
    expect(later.warnings.join()).toMatch(/advance notice: apt-auto-reboot-if-required\.timer is due .* it will reboot the host then/);
    // No reboot pending: the timer inside the window is only a warning (it reboots only if an upgrade leaves one pending).
    const quiet = evaluateHostGate({ ...clear(), timers }, { windowMin: 120 });
    expect(quiet.ok).toBe(true);
    expect(quiet.warnings.join()).toMatch(/apt-auto-reboot-if-required\.timer is due in 90 min: it reboots the host if an upgrade/);
    // The emergency path stays open.
    expect(evaluateHostGate({ ...clear(), rebootRequired: pending, timers }, { windowMin: 120, mode: 'rollback' }).ok).toBe(true);
    // The window includes its last minute.
    expect(evaluateHostGate({ ...clear(), rebootRequired: pending, timers }, { windowMin: 90 }).ok).toBe(false);
    expect(evaluateHostGate({ ...clear(), rebootRequired: pending, timers }, { windowMin: 89 }).ok).toBe(true);
  });

  it('says so when the reboot/upgrade timers could not be read', () => {
    expect(evaluateHostGate({ ...clear(), timers: null }).warnings).toContain('the reboot/upgrade timers could not be read (systemctl list-timers)');
    expect(evaluateHostGate(clear()).warnings.join()).not.toMatch(/timers could not be read/);
  });

  it('(b) refuses an upgrade timer other than apt-daily-upgrade inside the window (the DEV dist-upgrade restarts services)', () => {
    const timers = [{ unit: 'apt-auto-upgrade.timer', activates: 'apt-auto-upgrade.service', nextMs: NOW + 30 * 60_000 }];
    const verdict = evaluateHostGate({ ...clear(), timers }, { windowMin: 120 });
    expect(verdict.refusals).toEqual(['apt-auto-upgrade.timer is due in 30 min (gate window 120 min); it may upgrade packages and restart the service']);
    expect(evaluateHostGate({ ...clear(), timers }, { windowMin: 20 }).ok).toBe(true);
    expect(evaluateHostGate({ ...clear(), timers }, { windowMin: 30 }).ok).toBe(false); // boundary: the last minute counts
    expect(evaluateHostGate({ ...clear(), timers }, { windowMin: 29 }).ok).toBe(true);
    // Rollback never refuses: the same message, as a warning.
    const rollback = evaluateHostGate({ ...clear(), timers }, { windowMin: 120, mode: 'rollback' });
    expect(rollback.ok).toBe(true);
    expect(rollback.refusals).toEqual([]);
    expect(rollback.warnings).toContain(verdict.refusals[0]);
    // A timer with no next activation is not a guess.
    expect(evaluateHostGate({ ...clear(), timers: [{ ...timers[0], nextMs: null }] }).ok).toBe(true);
  });

  it('(b) refuses a reboot logind already has scheduled inside the window, and gives advance notice of a later one', () => {
    const soon = evaluateHostGate({ ...clear(), scheduledShutdown: { present: true, mode: 'reboot', atMs: NOW + 90 * 60_000 } }, { windowMin: 120 });
    expect(soon.ok).toBe(false);
    expect(soon.refusals.join()).toMatch(/a reboot is scheduled \(.*in 90 min\), inside the gate window \(120 min\); `shutdown -c` cancels it \(owner\)/);
    const sched = { ...clear(), scheduledShutdown: { present: true, mode: 'reboot', atMs: NOW + 90 * 60_000 } };
    expect(evaluateHostGate(sched, { windowMin: 90 }).ok).toBe(false); // boundary: the last minute counts
    expect(evaluateHostGate(sched, { windowMin: 89 }).ok).toBe(true);
    // Rollback never refuses: the same message, as a warning.
    const rollback = evaluateHostGate(sched, { windowMin: 120, mode: 'rollback' });
    expect(rollback.ok).toBe(true);
    expect(rollback.refusals).toEqual([]);
    expect(rollback.warnings).toContain(soon.refusals.find((r) => r.startsWith('a reboot is scheduled')));
    const late = evaluateHostGate({ ...clear(), scheduledShutdown: { present: true, mode: 'reboot', atMs: NOW + 20 * H } });
    expect(late.ok).toBe(true);
    expect(late.warnings.join()).toMatch(/advance notice: a reboot is scheduled \(.*in 1200 min\)/);
    expect(evaluateHostGate({ ...clear(), scheduledShutdown: null }).warnings.join()).toMatch(/ScheduledShutdown\) could not be read/);
    expect(evaluateHostGate(clear()).facts).toContain('no shutdown or reboot is scheduled');
  });

  it('(b) predicts unattended-upgrades\' Automatic-Reboot from its next run when a reboot is pending and none is scheduled yet', () => {
    const auto = { enabled: true, time: '03:00', withUsers: true };
    // The next apt-daily-upgrade at 06:41 schedules the 03:00 reboot of the NEXT day: advance notice only.
    const notice = evaluateHostGate({ ...clear(), rebootRequired: pending, autoReboot: auto, nextAptUpgradeMs: new Date(2026, 11, 24, 6, 41, 0).getTime() });
    expect(notice.ok).toBe(true);
    expect(notice.warnings.join()).toMatch(/advance notice: unattended-upgrades is expected to reboot the host \(.*in 1530 min\)/);
    expect(notice.facts).toContain('unattended-upgrades Automatic-Reboot is on (Automatic-Reboot-Time 03:00)');
    // Automatic-Reboot-Time "now" right after a run due inside the window: refused (the apt run itself is refused too).
    const now = evaluateHostGate({ ...clear(), rebootRequired: pending, autoReboot: { ...auto, time: 'now' }, nextAptUpgradeMs: NOW + 60 * 60_000 });
    expect(now.refusals.join(' | ')).toMatch(/apt-daily-upgrade is due in 60 min.*\| unattended-upgrades is expected to reboot the host \(.*in 60 min\)/);
    // Rollback never refuses: the prediction is a warning.
    const rollback = evaluateHostGate({ ...clear(), rebootRequired: pending, autoReboot: { ...auto, time: 'now' }, nextAptUpgradeMs: NOW + 60 * 60_000 }, { mode: 'rollback' });
    expect(rollback.ok).toBe(true);
    expect(rollback.refusals).toEqual([]);
    expect(rollback.warnings).toContain(now.refusals.find((r) => r.startsWith('unattended-upgrades is expected')));
    // Once logind has it scheduled, the schedule is the evidence: no second prediction.
    const scheduled = evaluateHostGate({ ...clear(), rebootRequired: pending, autoReboot: auto, scheduledShutdown: { present: true, mode: 'reboot', atMs: NOW + 90 * 60_000 } });
    expect(scheduled.refusals.join()).not.toMatch(/expected to reboot/);
    // Off, unreadable, unpredictable.
    expect(evaluateHostGate(clear()).facts).toContain('unattended-upgrades Automatic-Reboot is off');
    expect(evaluateHostGate({ ...clear(), autoReboot: null }).warnings.join()).toMatch(/reboot settings could not be read/);
    expect(evaluateHostGate({ ...clear(), rebootRequired: pending, autoReboot: { ...auto, time: 'whenever' } }).warnings.join()).toMatch(/cannot be predicted/);
  });

  it('(c) warns of an overdue kernel restart, and of kernels it cannot compare', () => {
    const overdue = evaluateHostGate({ ...clear(), kernel: { running: '6.8.0-155-generic', newest: '6.8.0-163-generic', overdue: true } });
    expect(overdue.ok).toBe(true);
    expect(overdue.warnings).toContain('overdue kernel restart: running 6.8.0-155-generic, newest installed 6.8.0-163-generic; the next reboot loads it');
    expect(evaluateHostGate(clear()).facts).toContain('running kernel 6.8.0-163-generic is the newest installed');
    expect(evaluateHostGate({ ...clear(), kernel: null }).warnings.join()).toMatch(/overdue kernel restart cannot be ruled out/);
    expect(evaluateHostGate({ ...clear(), kernel: { running: 'x', newest: null, overdue: null } }).warnings.join()).toMatch(/cannot be ruled out/);
  });
});

describe('c24 stream H — the prepared DEV-host maintenance policy (not installed)', () => {
  const DIR = join(REPO, 'deploy', 'host-policy', 'dev-streamanator');

  it('turns off only unattended-upgrades\' own reboot: security updates and their schedule are untouched', () => {
    const apt = readFileSync(join(DIR, 'apt-52-streamanator-no-auto-reboot.conf'), 'utf8');
    const live = apt.split('\n').filter((l) => l.trim() && !l.trim().startsWith('//'));
    expect(live).toEqual(['Unattended-Upgrade::Automatic-Reboot "false";']);
    expect(parseAutoReboot(live.join('\n')).enabled).toBe(false);
  });

  it('gates the three units with ExecCondition only, keeping their own commands', () => {
    // A gate that cannot run (127, 126, 2, 254) must fail the owner-made units visibly (255), and must never stop security updates.
    const gate = 'timeout 60 /usr/local/sbin/streamanator-maintenance-gate';
    for (const [unit, condition] of [
      ['apt-auto-reboot-if-required', `${gate} reboot; rc=$$?; [ $$rc -le 1 ] || rc=255; exit $$rc`],
      ['apt-auto-upgrade', `${gate} upgrade; rc=$$?; [ $$rc -le 1 ] || rc=255; exit $$rc`],
      ['apt-daily-upgrade', `${gate} security; [ $$? -ne 1 ]`],
    ]) {
      const conf = readFileSync(join(DIR, `${unit}.service.d`, '50-maintenance-gate.conf'), 'utf8');
      const live = conf.split('\n').filter((l) => l.trim() && !l.startsWith('#'));
      expect(live).toEqual(['[Service]', `ExecCondition=/bin/sh -c '${condition}'`]);
    }
    const tmp = readFileSync(join(DIR, 'streamanator-maintenance.tmpfiles.conf'), 'utf8');
    expect(tmp.split('\n').filter((l) => l.trim() && !l.startsWith('#'))).toEqual(['d /run/streamanator-maintenance 0770 root arm -']);
  });

  it('SHA256SUMS and the owner packet pin every installed file and the installer, and the installer installs all of them', () => {
    const packet = readFileSync(join(REPO, 'docs', 'v2', 'evidence', 'cycle-20261224b', '428', 'INSTALL-PACKET.md'), 'utf8');
    const installer = readFileSync(join(DIR, '..', 'dev-streamanator-install.sh'), 'utf8');
    const sha = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');
    const files = (readdirSync(DIR, { recursive: true }) as string[]).filter((f) => statSync(join(DIR, f)).isFile())
      .map((f) => f.replaceAll('\\', '/')).filter((f) => f !== 'SHA256SUMS').sort();
    const lines = files.map((f) => `${sha(join(DIR, f))}  ${f}`);
    expect(readFileSync(join(DIR, 'SHA256SUMS'), 'utf8').trimEnd().split('\n').sort()).toEqual([...lines].sort());
    for (const line of [...lines, `${sha(join(DIR, 'SHA256SUMS'))}  SHA256SUMS`, `${sha(join(DIR, '..', 'dev-streamanator-install.sh'))}  dev-streamanator-install.sh`]) {
      expect(packet).toContain(`\n${line}\n`);
    }
    expect([...installer.matchAll(/^ {2}"([^|"]+)\|[^|"]+\|0(?:755|644)"$/gm)].map((m) => m[1]).sort()).toEqual(files);
  });

  it('the needrestart file is not mistaken by the host gate for a permanent hold', () => {
    expect(needrestartHold(readFileSync(join(DIR, 'needrestart-streamanator.conf'), 'utf8'))).toEqual({ afldb: false, postgresql: false });
  });

  describe.runIf(process.platform === 'linux')('streamanator-maintenance-gate against a fake root', () => {
    const GATE = join(DIR, 'streamanator-maintenance-gate');
    let base = '';
    let stubs = '';
    beforeAll(() => {
      base = mkdtempSync(join(tmpdir(), 'h-gate-'));
      stubs = join(base, 'stubs');
      mkdirSync(stubs);
      // pgrep: "running" only for the names listed in $FAKE_RUNNING (the real host's apt must not decide a case).
      writeFileSync(join(stubs, 'pgrep'), '#!/usr/bin/env bash\nfor n in ${FAKE_RUNNING:-}; do [[ "$*" == *"$n"* ]] && exit 0; done\n[[ "$1" == -f ]] && grep -Eq -- "$2" <<<"${FAKE_ARGS:-}"\n');
      // ps, dpkg, systemctl: only what a case names. reboot, shutdown and apt-get must never be called by either script.
      writeFileSync(join(stubs, 'ps'), '#!/usr/bin/env bash\n[[ "${FAKE_PS:-}" == fail ]] && exit 1\nprintf "1 999999 - systemd /sbin/init\\n%s\\n" "${FAKE_PS:-}"\n');
      writeFileSync(join(stubs, 'dpkg'), '#!/usr/bin/env bash\nprintf "%s" "${FAKE_AUDIT:-}"\n');
      writeFileSync(join(stubs, 'systemctl'), '#!/usr/bin/env bash\n[[ "$1" == show ]] || { echo "systemctl $*" >> "$FAKE_CALLS"; exit 1; }\n'
        + 'v="FAKE_$(tr -c "A-Za-z\\n" _ <<<"$2")_$4"\n[[ "$4" == ActiveState && "$2" == *.timer ]] && d=active || d=inactive\n'
        + '[[ "$4" == Result ]] && d=success\n[[ "$4" == InactiveExitTimestamp ]] && d=""\necho "${!v-$d}"\n');
      for (const never of ['reboot', 'shutdown', 'apt-get']) writeFileSync(join(stubs, never), `#!/usr/bin/env bash\necho "${never} $*" >> "$FAKE_CALLS"\n`);
      for (const f of ['pgrep', 'ps', 'dpkg', 'systemctl', 'reboot', 'shutdown', 'apt-get']) chmodSync(join(stubs, f), 0o755);
    });
    afterAll(() => {
      const called = base && existsSync(join(base, 'calls')) ? readFileSync(join(base, 'calls'), 'utf8') : '';
      if (base) rmSync(base, { recursive: true, force: true });
      expect(called).toBe('');
    });
    let n = 0;
    const fresh = () => {
      const root = join(base, `r${n += 1}`);
      for (const d of ['run/streamanator-maintenance', 'var/run', 'var/log', 'var/lib/dpkg/updates', 'var/lib/apt/periodic', 'proc', 'home/arm/afldb-releases']) mkdirSync(join(root, d), { recursive: true });
      writeFileSync(join(root, 'var/lib/apt/periodic/upgrade-stamp'), '');
      return root;
    };
    const nowS = () => Math.floor(Date.now() / 1000);
    const run = (root: string, mode: string, running = '', extra: Record<string, string> = {}) => {
      const r = spawnSync('bash', [GATE, mode], {
        encoding: 'utf8',
        env: { ...process.env, STREAMANATOR_MG_TEST_ROOT: root, FAKE_CALLS: join(base, 'calls'), FAKE_RUNNING: running, PATH: `${stubs}:${process.env.PATH}`, ...extra },
      });
      return { status: r.status, out: `${r.stdout}${r.stderr}` };
    };
    const hold = (root: string, text: string, writtenS?: number) => {
      const p = join(root, 'run/streamanator-maintenance/hold');
      writeFileSync(p, text);
      if (writtenS) utimesSync(p, writtenS, writtenS);
      return p;
    };
    const pend = (root: string) => writeFileSync(join(root, 'var/run/reboot-required'), '*** System restart required ***\n');

    it('reboot: skips when nothing is pending, proceeds when a reboot is pending and nothing holds it', () => {
      const root = fresh();
      expect(run(root, 'reboot')).toMatchObject({ status: 1 });
      expect(run(root, 'reboot').out).toMatch(/SKIP: no reboot required/);
      pend(root);
      const go = run(root, 'reboot');
      expect(go.status).toBe(0);
      expect(go.out).toMatch(/WARNING reboot pending since .*\n.*PROCEED: reboot required/);
    });

    it('an active hold skips both units and reports the pending reboot; an expired one does not', () => {
      const root = fresh();
      pend(root);
      hold(root, `until=${nowS() + 3600} reason=c24 sitting\n`);
      const held = run(root, 'reboot');
      expect(held.status).toBe(1);
      expect(held.out).toMatch(/SKIP: maintenance hold until .* \(c24 sitting\)/);
      expect(held.out).toMatch(/WARNING reboot pending since/);
      expect(run(root, 'upgrade').status).toBe(1);
      hold(root, `until=${nowS() - 60}\n`);
      expect(run(root, 'reboot')).toMatchObject({ status: 0 });
      expect(run(root, 'upgrade').out).toMatch(/expired hold .* ignored\n.*PROCEED: no hold, no release operation/);
    });

    it('a hold cannot postpone past 24 h, whatever its modification time, and only a regular file starting until= counts', () => {
      const root = fresh();
      pend(root);
      hold(root, `until=${nowS() + 25 * 3600}\n`);
      expect(run(root, 'reboot').out).toMatch(/IGNORED hold until .*: more than 24 h after it was written/);
      expect(run(root, 'reboot').status).toBe(0);
      // Written 2 h ago, until 23 h after the write (21 h from now): within the cap.
      hold(root, `until=${nowS() + 21 * 3600}\n`, nowS() - 2 * 3600);
      expect(run(root, 'reboot').status).toBe(1);
      // A forged (or clock-ahead) modification time cannot stretch the cap: "written" in the future is not obeyed ...
      const far = nowS() + 10 * 365 * 86400;
      hold(root, `until=${far} reason=forever\n`, far - 3600);
      for (const mode of ['reboot', 'upgrade']) {
        const r = run(root, mode);
        expect(r.out).toMatch(/IGNORED hold until .*: written in the future/);
        expect(r.status).toBe(0);
      }
      // ... and nothing more than 24 h from the gate's own clock is, whatever the file says.
      const ahead = nowS() + 30;
      hold(root, `until=${ahead + 86400}\n`, ahead);
      expect(run(root, 'reboot').out).toMatch(/IGNORED hold until .*: more than 24 h from now/);
      expect(run(root, 'reboot').status).toBe(0);
      const pwned = join(base, 'pwned');
      for (const bad of ['until=soon\n', 'reason=x until=9999999999\n', `$(touch ${pwned})\n`, 'until=1234567890; reboot\n']) {
        hold(root, bad);
        const r = run(root, 'reboot');
        expect(r.out).toMatch(/IGNORED hold: unrecognised content/);
        expect(r.status).toBe(0);
      }
      expect(existsSync(pwned)).toBe(false); // parsed, never executed
      // Only until= decides: any reason text, in any locale, is shown sanitised and truncated, never a reason to ignore.
      for (const locale of ['C', 'C.UTF-8', 'en_US.UTF-8']) {
        hold(root, `until=${nowS() + 3600} reason=c24 \u2013 sitting\n`);
        const r = run(root, 'reboot', '', { LC_ALL: locale });
        expect(r.status).toBe(1);
        expect(r.out).toMatch(/SKIP: maintenance hold until .* \(c24 \?+ sitting\)/);
      }
      hold(root, `until=${nowS() + 3600} reason=${'x'.repeat(300)}\tend\n`);
      const long = run(root, 'reboot');
      expect(long.status).toBe(1);
      expect(long.out).toMatch(new RegExp(`\\(${'x'.repeat(200)}\\.\\.\\.\\)`));
      hold(root, `until=${nowS() + 3600} free text, no reason= key\n`);
      expect(run(root, 'upgrade').out).toMatch(/SKIP: maintenance hold until .* \(free text, no reason= key\)/);
      hold(root, `until=${nowS() + 3600}\n`);
      expect(run(root, 'upgrade').out).toMatch(/\(no reason given\)/);
      const p = join(root, 'run/streamanator-maintenance/hold');
      rmSync(p);
      const target = join(root, 'elsewhere');
      writeFileSync(target, `until=${nowS() + 3600}\n`);
      symlinkSync(target, p);
      expect(run(root, 'reboot').out).toMatch(/IGNORED hold: .* is not a regular file/);
      expect(run(root, 'reboot').status).toBe(0);
    });

    it('an AFLDB release lock skips both units; a lock older than 6 h or dated in the future is reported and not obeyed', () => {
      const root = fresh();
      pend(root);
      const lock = join(root, 'home/arm/afldb-releases/links.lock');
      writeFileSync(lock, '{}');
      const busy = run(root, 'reboot');
      expect(busy.status).toBe(1);
      expect(busy.out).toMatch(/SKIP: AFLDB release operation in progress .*links\.lock/);
      expect(run(root, 'upgrade').status).toBe(1);
      const old = nowS() - 7 * 3600;
      utimesSync(lock, old, old);
      const stale = run(root, 'reboot');
      expect(stale.status).toBe(0);
      expect(stale.out).toMatch(/WARNING .*links\.lock is 7 h old: treated as a crashed tool's leftover, not obeyed/);
      // A modification time in the future would never age: reported, not obeyed.
      const future = nowS() + 3600;
      utimesSync(lock, future, future);
      const ahead = run(root, 'reboot');
      expect(ahead.status).toBe(0);
      expect(ahead.out).toMatch(/WARNING .*links\.lock has a modification time in the future .*: not obeyed/);
    });

    it('reboot waits for a running package manager; upgrade leaves apt to its own lock; a bad mode fails the unit', () => {
      const root = fresh();
      pend(root);
      const busy = run(root, 'reboot', 'dpkg');
      expect(busy.status).toBe(1);
      expect(busy.out).toMatch(/SKIP: a package manager is running/);
      expect(run(root, 'reboot', 'unattended-upgrade').status).toBe(1);
      expect(run(root, 'upgrade', 'dpkg').status).toBe(0);
      expect(run(root, 'nonsense').status).toBe(255);
      expect(run(root, '').status).toBe(255);
    });

    const H = 3600;
    const pendFor = (root: string, hours: number) => {
      pend(root);
      utimesSync(join(root, 'var/run/reboot-required'), nowS() - hours * H, nowS() - hours * H);
    };
    const upgradeLog = (root: string, hoursAgo: number, startedHoursAgo?: number) => {
      const at = (h: number) => new Date((nowS() - h * H) * 1000).toISOString().replace('.000Z', '+00:00');
      writeFileSync(join(root, 'var/log/apt-auto-upgrade.log'), `===== ${at(hoursAgo)} : Starting apt auto-upgrade (dist-upgrade) =====\n===== ${at(hoursAgo)} : Completed =====\n${
        startedHoursAgo === undefined ? '' : `===== ${at(startedHoursAgo)} : Starting apt auto-upgrade (dist-upgrade) =====\n`}`);
    };

    it('ISSUE-428: a running restore, dump, release or database tool defers all three jobs; one older than 12 h does not', () => {
      const root = fresh();
      pend(root);
      for (const ps of ['41 60 - pg_restore pg_restore -d x', '41 60 - pg_dump pg_dump -Fc x', '41 60 - node node /x/deploy/release.mjs build --root y',
        '41 60 - MainThread /n/bin/node /x/tsx tools/db/migrate.ts',
        '41 60 - python3.12 /w/.venv/bin/python3.12 tools/migration/import_awards.py --apply', '41 60 - python3 python3 -m tools.rebuild.x',
        '41 60 - node node --import tsx tools/v2/gap029-ops/restore.mjs', '41 60 x.scope node node /n/tsx /w/tools/current-season/settle-afl-api.ts',
        '41 60 - R /usr/lib/R/bin/exec/R --no-echo --file=tools/rebuild/a.R']) {
        for (const mode of ['reboot', 'upgrade', 'security']) {
          const r = run(root, mode, '', { FAKE_PS: ps });
          expect([ps, mode, r.status]).toEqual([ps, mode, 1]);
          expect(r.out).toMatch(/SKIP: .* is running \(pid 41\)/);
        }
      }
      for (const ps of ['41 60 - vim vim deploy/release.mjs build', '41 60 - node node deploy/server-cluster.mjs', '41 60 - node node deploy/release.mjs status',
        '41 60 - less less tools/migration/import_awards.py', '41 60 - grep grep -r python3 tools/migration/', '41 60 - nano /usr/bin/nano tools/v2/x.ts',
        '41 60 - python3 python3 /opt/mytools/db/x.py', '41 60 - tail tail -F node tools/db/x.log',
        '41 60 afldb-settle-afl-api-brownlow.service node node x/cli.mjs tools/current-season/settle-afl-api-brownlow.ts']) {
        expect(run(root, 'reboot', '', { FAKE_PS: ps }).status).toBe(0);
      }
      const stuck = run(root, 'reboot', '', { FAKE_PS: `41 ${13 * H} - pg_restore pg_restore` });
      expect(stuck.status).toBe(0);
      expect(stuck.out).toMatch(/WARNING pg_restore \(pid 41\) has run for 13 h: treated as stuck/);
    });

    it('ISSUE-428: live work defers security updates only until 70 h after the last success, and an unreadable success never counts as recent', () => {
      const root = fresh();
      const stamp = join(root, 'var/lib/apt/periodic/upgrade-stamp');
      const busy = { FAKE_PS: '41 60 - pg_dump pg_dump' };
      const at = (hours: number) => utimesSync(stamp, nowS() - hours * H, nowS() - hours * H);
      at(69);
      expect(run(root, 'security', '', busy).status).toBe(1);
      const over = (expected: RegExp) => {
        const r = run(root, 'security', '', busy);
        expect(r.status).toBe(0);
        expect(r.out).toMatch(expected);
      };
      at(71);
      over(/WARNING security updates run despite live work \(pg_dump is running \(pid 41\)\): last success \d{4}-/);
      writeFileSync(join(root, 'home/arm/afldb-releases/build.lock'), '{}');
      over(/WARNING security updates run despite live work \(AFLDB release operation/);
      expect(run(root, 'upgrade', '', busy).status).toBe(1); // so needrestart still leaves afldb and PostgreSQL running
      at(-2);
      over(/UNKNOWN: when security updates last succeeded cannot be read[^]*last success unknown/);
      rmSync(stamp);
      over(/UNKNOWN: when security updates last succeeded cannot be read/);
    });

    it('ISSUE-428: a hold that outlasts the total limit says when it stops counting', () => {
      const root = fresh();
      pendFor(root, 60);
      hold(root, `until=${nowS() + 11 * H}\n`);
      expect(run(root, 'reboot').out).not.toMatch(/stops counting/);
      hold(root, `until=${nowS() + 14 * H}\n`);
      const r = run(root, 'reboot');
      expect(r.status).toBe(1);
      const ends = Date.parse(/WARNING this hold stops counting at (\S+),/.exec(r.out)![1]) / 1000;
      expect(Math.abs(ends - (nowS() + 12 * H))).toBeLessThan(10);
      upgradeLog(root, 110);
      expect(run(root, 'upgrade').out).toMatch(/WARNING this hold stops counting at/);
    });

    it('ISSUE-428: a leading-zero until, a FIFO lock and a viewer of apt\'s scripts change nothing; a shell error is exit 254', () => {
      const root = fresh();
      pend(root);
      hold(root, 'until=0999999999\n');
      expect(run(root, 'reboot').out).toMatch(/IGNORED hold: unrecognised content[^]*PROCEED/);
      expect(spawnSync('mkfifo', [join(root, 'home/arm/afldb-releases/build.lock')]).status).toBe(0);
      expect(run(root, 'reboot').out).toMatch(/WARNING .*build\.lock is not a regular file: not obeyed[^]*PROCEED/);
      for (const args of ['vim /usr/bin/unattended-upgrade', 'less /usr/lib/apt/apt.systemd.daily', '/usr/bin/python3 /usr/share/unattended-upgrades/unattended-upgrade-shutdown --wait-for-signal']) {
        expect([args, run(root, 'reboot', '', { FAKE_ARGS: args }).status]).toEqual([args, 0]);
      }
      for (const args of ['/usr/bin/python3 /usr/bin/unattended-upgrade', '/bin/sh /usr/lib/apt/apt.systemd.daily install']) {
        expect([args, run(root, 'reboot', '', { FAKE_ARGS: args }).status]).toEqual([args, 1]);
      }
      const broken = join(base, 'broken-gate');
      const text = readFileSync(GATE, 'utf8');
      expect(text.split('\nuncertain=0\n')).toHaveLength(2);
      writeFileSync(broken, text.replace('\nuncertain=0\n', '\n: "$never_set"\n'));
      const r = spawnSync('bash', [broken, 'reboot'], { encoding: 'utf8' });
      expect(r.status).toBe(254);
      expect(r.stdout).toMatch(/ERROR: the gate ended without a decision/);
    });

    it('ISSUE-428: security updates are deferred by live work only, never by a hold or unreadable state', () => {
      const root = fresh();
      hold(root, `until=${nowS() + H}\n`);
      expect(run(root, 'upgrade').status).toBe(1);
      expect(run(root, 'security')).toMatchObject({ status: 0 });
      expect(run(root, 'security', '', { FAKE_PS: 'fail' }).status).toBe(0);
      writeFileSync(join(root, 'home/arm/afldb-releases/build.lock'), '{}');
      expect(run(root, 'security').status).toBe(1);
    });

    it('ISSUE-428: renewed holds stop deferring after 72 h pending (reboot) and 120 h without a dist-upgrade; live work still defers', () => {
      const root = fresh();
      hold(root, `until=${nowS() + H} reason=renewed\n`);
      pendFor(root, 71);
      expect(run(root, 'reboot').status).toBe(1);
      pendFor(root, 73);
      const over = run(root, 'reboot');
      expect(over.status).toBe(0);
      expect(over.out).toMatch(/WARNING hold until .* overruled: deferred too long already/);
      expect(run(root, 'reboot', '', { FAKE_PS: '41 60 - pg_restore pg_restore' }).status).toBe(1);
      upgradeLog(root, 119);
      expect(run(root, 'upgrade').status).toBe(1);
      upgradeLog(root, 121);
      expect(run(root, 'upgrade').status).toBe(0);
    });

    it('ISSUE-428: a later package rewriting the flag does not restart the pending clock', async () => {
      const root = fresh();
      pend(root);
      const flag = join(root, 'var/run/reboot-required');
      const born = Math.floor(statSync(flag).birthtimeMs / 1000);
      await new Promise((r) => { setTimeout(r, 2100); });
      pend(root);
      expect(Math.floor(statSync(flag).mtimeMs / 1000)).toBeGreaterThan(born);
      const shown = /pending since (\S+)/.exec(run(root, 'reboot').out)![1];
      expect(Date.parse(shown) / 1000).toBe(born);
    });

    it('ISSUE-428: state that cannot be read defers, but only until the cap', () => {
      const root = fresh();
      pendFor(root, 1);
      const blind = run(root, 'reboot', '', { FAKE_PS: 'fail' });
      expect(blind.status).toBe(1);
      expect(blind.out).toMatch(/UNKNOWN: the process list cannot be read[^]*SKIP: state above could not be read/);
      pendFor(root, 73);
      expect(run(root, 'reboot', '', { FAKE_PS: 'fail' }).status).toBe(0);
      pendFor(root, 1);
      rmSync(join(root, 'home/arm/afldb-releases'), { recursive: true });
      expect(run(root, 'reboot').out).toMatch(/UNKNOWN: the AFLDB release root .* cannot be read/);
      expect(run(root, 'reboot').status).toBe(1);
      expect(run(root, 'upgrade').status).toBe(1);
      expect(run(root, 'security').status).toBe(0);
    });

    it('ISSUE-428: interrupted maintenance: no reboot over a half-configured dpkg, and a dead holder\'s lock is a leftover at once', () => {
      const root = fresh();
      pendFor(root, 100);
      expect(run(root, 'reboot', '', { FAKE_AUDIT: 'linux-image half-configured' }).out).toMatch(/SKIP: interrupted or inconsistent package state/);
      writeFileSync(join(root, 'var/lib/dpkg/updates/0001'), '');
      expect(run(root, 'reboot').status).toBe(1);
      rmSync(join(root, 'var/lib/dpkg/updates/0001'));
      const lock = join(root, 'home/arm/afldb-releases/build.lock');
      writeFileSync(lock, JSON.stringify({ pid: 77, start: '5000', op: 'build' }));
      expect(run(root, 'reboot').out).toMatch(/WARNING .*build\.lock was left by a process that no longer runs[^]*PROCEED/);
      mkdirSync(join(root, 'proc/77'), { recursive: true });
      const stat = (start: string) => writeFileSync(join(root, 'proc/77/stat'), `77 (no de) S ${Array(18).fill('0').join(' ')} ${start} 0 0\n`);
      stat('5000');
      expect(run(root, 'reboot').status).toBe(1);
      stat('6000'); // the pid was reused after a reboot
      expect(run(root, 'reboot').status).toBe(0);
    });

    describe('streamanator-maintenance-check', () => {
      const CHECK = join(DIR, 'streamanator-maintenance-check');
      const healthy = () => {
        const root = fresh();
        upgradeLog(root, 20);
        return root;
      };
      const check = (root: string, extra: Record<string, string> = {}) => {
        const mail = join(root, 'mail');
        const r = spawnSync('bash', [CHECK], {
          encoding: 'utf8',
          env: { ...process.env, STREAMANATOR_MG_TEST_ROOT: root, STREAMANATOR_MG_GATE: GATE, AFLDB_OPS_STATE: join(root, 'state'), FAKE_CALLS: join(base, 'calls'),
            AFLDB_ALARM_CMD: `cat >> '${mail}'`, PATH: `${stubs}:${process.env.PATH}`, ...extra },
        });
        return { status: r.status, out: `${r.stdout}${r.stderr}`, mail: existsSync(mail) ? readFileSync(mail, 'utf8') : '' };
      };

      it('is quiet when healthy, for a fresh pending reboot, a valid hold and a gate skip', () => {
        const root = healthy();
        expect(check(root)).toMatchObject({ status: 0, mail: '' });
        pendFor(root, 20);
        hold(root, `until=${nowS() + H}\n`);
        const r = check(root, { FAKE_apt_auto_upgrade_service_Result: 'exec-condition' });
        expect(r).toMatchObject({ status: 0, mail: '' });
        expect(readFileSync(join(root, 'state/maintenance-status'), 'utf8')).toMatch(/maintenance OK[^]*WARNING reboot pending since .* \(20 h\)/);
      });

      it.each([
        ['an overdue reboot', (root: string) => pendFor(root, 31), {}, /reboot overdue: pending since/],
        ['a reboot past the cap although a hold exists', (root: string) => { pendFor(root, 73); hold(root, `until=${nowS() + H}\n`); }, {}, /past the 72 h limit[^]*overruled/],
        ['an ignored hold, before it is needed', (root: string) => hold(root, `until=${nowS() + 30 * H}\n`), {}, /- IGNORED hold/],
        ['a failed run', () => {}, { FAKE_apt_auto_upgrade_service_ActiveState: 'failed', FAKE_apt_auto_upgrade_service_Result: 'exit-code' }, /apt-auto-upgrade\.service failed/],
        ['a stuck run', () => {}, { FAKE_apt_daily_upgrade_service_ActiveState: 'activating', FAKE_apt_daily_upgrade_service_InactiveExitTimestamp: 'Thu 2026-01-01 00:00:00 UTC' }, /has been running for/],
        ['an unreadable unit', () => {}, { FAKE_apt_daily_upgrade_service_ActiveState: '' }, /state could not be read/],
        ['a disabled timer', () => {}, { FAKE_apt_auto_reboot_if_required_timer_ActiveState: 'inactive' }, /timer is not active/],
        ['an overdue dist-upgrade', (root: string) => upgradeLog(root, 101), {}, /dist-upgrade overdue/],
        ['an interrupted dist-upgrade', (root: string) => upgradeLog(root, 50, 2), {}, /started but never completed/],
        ['no upgrade record', (root: string) => rmSync(join(root, 'var/log/apt-auto-upgrade.log')), {}, /no completed dist-upgrade can be read/],
        ['overdue security updates', (root: string) => utimesSync(join(root, 'var/lib/apt/periodic/upgrade-stamp'), nowS() - 51 * H, nowS() - 51 * H), {}, /security updates overdue/],
        ['a half-configured package', () => {}, { FAKE_AUDIT: 'x' }, /interrupted or inconsistent package state/],
        ['a hold that will be overruled', (root: string) => { pendFor(root, 60); hold(root, `until=${nowS() + 14 * H}\n`); }, {}, /this hold stops counting at/],
        ['no security record', (root: string) => rmSync(join(root, 'var/lib/apt/periodic/upgrade-stamp')), {}, /no completed unattended-upgrades run can be read/],
        ['a missing gate', () => {}, { STREAMANATOR_MG_GATE: '/nonexistent/gate' }, /gate cannot decide 'reboot' \(exit 127\)/],
      ] as [string, (root: string) => void, Record<string, string>, RegExp][])('alarms on %s', (_name, arrange, env, expected) => {
        const root = healthy();
        arrange(root);
        const r = check(root, env);
        expect(r.status).toBe(1);
        expect(r.mail).toMatch(expected);
      });

      it('sends a finding once a day, sends a new one at once, and forgets a cleared one', () => {
        const root = healthy();
        pendFor(root, 31);
        const count = (r: { mail: string }) => r.mail.split('DEV host maintenance ATTENTION').length - 1;
        expect(count(check(root))).toBe(1);
        expect(check(root)).toMatchObject({ status: 1 });
        expect(count(check(root))).toBe(1);
        expect(count(check(root, { FAKE_AUDIT: 'x' }))).toBe(2);
        const alerted = join(root, 'state/maintenance-alerted');
        writeFileSync(alerted, `reboot-overdue\t${nowS() - 25 * H}\n`);
        expect(count(check(root))).toBe(3);
        rmSync(join(root, 'var/run/reboot-required'));
        expect(check(root).status).toBe(0);
        expect(existsSync(alerted)).toBe(false);
      });

      it('an undelivered alarm is a distinct failure, is retried, and is not recorded as sent', () => {
        const root = healthy();
        pendFor(root, 31);
        expect(check(root, { AFLDB_ALARM_CMD: 'exit 7' })).toMatchObject({ status: 4 });
        expect(check(root, { AFLDB_ALARM_CMD: '' })).toMatchObject({ status: 3 });
        expect(readFileSync(join(root, 'state/alarms.log'), 'utf8')).toMatch(/reboot overdue/);
        expect(check(root).mail).toMatch(/reboot overdue/);
        // The state directory is a file: nothing can be recorded, the alarm is still sent, and the unit fails.
        const blocked = healthy();
        pendFor(blocked, 31);
        writeFileSync(join(blocked, 'state'), '');
        const r = check(blocked);
        expect(r.status).toBe(5);
        expect(r.mail).toMatch(/reboot overdue/);
      });
    });

    it('ISSUE-428: needrestart leaves afldb and PostgreSQL alone only while the gate says so', () => {
      const conf = readFileSync(join(DIR, 'needrestart-streamanator.conf'), 'utf8');
      const held = (exit: number | null) => {
        const stub = join(base, 'nr-gate');
        rmSync(stub, { force: true });
        if (exit !== null) { writeFileSync(stub, `#!/bin/sh\nexit ${exit}\n`); chmodSync(stub, 0o755); }
        const probe = `our %nrconf = (override_rc => {}); eval do { local $/; <STDIN> }; die $@ if $@;
          for my $u (qw(afldb.service postgresql.service postgresql@16-main.service smbd.service)) {
            print "$u " if grep { $u =~ /$_/ && !$nrconf{override_rc}{$_} } keys %{$nrconf{override_rc}}; }`;
        const r = spawnSync('perl', ['-e', probe], { encoding: 'utf8', input: conf.replace('/usr/local/sbin/streamanator-maintenance-gate', stub) });
        expect(r.stderr).toBe('');
        return r.stdout.trim();
      };
      expect(held(1)).toBe('afldb.service postgresql.service postgresql@16-main.service');
      expect(held(0)).toBe('');
      expect(held(254)).toBe('');
      expect(held(null)).toBe('');
    });
  });
});

// ---------------------------------------------------------------------------- AFLDB-ISSUE-388

/**
 * AFLDB-ISSUE-388 — site designs on the release path. Pure rules and the per-worker check over an injected fetch; the
 * fresh-connection requirement against a real loopback server. The CLI wiring (build, promote, status) is in the Linux block.
 */
describe('AFLDB-ISSUE-388 — site design record, promote rule, witnesses and the per-worker check (pure)', () => {
  const CLASSIC_HTML = '<!DOCTYPE html><html lang="en" data-site-layout="classic"><body><header class="site-header">x</header></body></html>';
  const designHtml = (design: string) => `<!DOCTYPE html><html lang="en" data-site-layout="classic"><body><div class="site-design" data-site-design="${design}">x</div></body></html>`;
  type Res = { status: number; type: string; location: string | null; cache: string; cacheControl: string; worker: string; build: string; body: string };
  const res = (over: Partial<Res> = {}): Res => ({
    status: 200, type: 'text/html; charset=utf-8', location: null, cache: 'HIT', cacheControl: 's-maxage=3600, stale-while-revalidate',
    worker: '', build: '', body: CLASSIC_HTML, ...over,
  });
  const UNMATCHED = SITE_DESIGN_CHECK.unmatched;
  const paths = siteDesignCheckPaths({ season: '1964', club: 'fitzroy', player: 'jack-dyer-6244', unmatched: UNMATCHED });
  /** The worker answering rotates over `ring`; a worker's first answer for a path is a MISS, every later one a HIT. */
  const rotating = (ring: number[], make: (path: string, nth: number) => Partial<Res> = () => ({}), attributed = true) => {
    const nth = new Map<string, number>();
    let tick = 0;
    return async (path: string) => {
      const worker = ring[tick % ring.length];
      tick += 1;
      const key = attributed ? `${path}|${worker}` : path;
      const n = nth.get(key) ?? 0;
      nth.set(key, n + 1);
      const unmatched = path === UNMATCHED;
      return res({
        status: unmatched ? 404 : 200, cache: unmatched ? '' : (n === 0 ? 'MISS' : 'HIT'), worker: attributed ? String(worker) : '', ...make(path, n),
      });
    };
  };

  it('pins the tool\'s design list to src/lib/site-settings.ts', () => {
    expect([...SITE_DESIGN_NAMES]).toEqual(SITE_DESIGNS.map((option) => option.value));
    expect(isSiteDesign('classic')).toBe(true);
    expect(isSiteDesign('Classic')).toBe(false);
    expect(isSiteDesign(undefined)).toBe(false);
  });

  it('reads an absent siteDesign (every pre-388 release, and an adopted one) as classic, and refuses a malformed one', () => {
    expect(releaseSiteDesign({})).toEqual({ design: 'classic', source: 'none' });
    expect(releaseSiteDesign({ siteDesign: null })).toEqual({ design: 'classic', source: 'none' });
    expect(releaseSiteDesign({ siteDesign: { design: 'classic', source: 'adopted' } })).toEqual({ design: 'classic', source: 'adopted' });
    expect(releaseSiteDesign({ siteDesign: { design: 'stats-desk', source: 'env' } })).toEqual({ design: 'stats-desk', source: 'env' });
    expect(() => releaseSiteDesign({ siteDesign: { design: 'neon' } })).toThrow(Refusal);
    expect(() => releaseSiteDesign({ siteDesign: 'classic' })).toThrow(Refusal);
  });

  it('parses the resolver record, reads a build tree\'s record, and refuses env-unready or a malformed record', () => {
    expect(parseSiteDesignJson('{"design":"classic","source":"db"}')).toEqual({ design: 'classic', source: 'db' });
    expect(parseSiteDesignJson('{"design":"footy-record","source":"env","readAt":"2026-12-08T00:00:00Z"}')).toEqual({ design: 'footy-record', source: 'env' });
    for (const bad of ['', 'not json', '[]', '{"design":"neon","source":"db"}', '{"design":"classic","source":"guess"}', '{"design":"classic"}']) {
      expect(() => parseSiteDesignJson(bad), bad).toThrow(Refusal);
    }
    const dir = mkdtempSync(join(tmpdir(), 'afldb-388-record-'));
    try {
      // A revision built before 388 has no record: classic, source "none".
      expect(readBuildSiteDesign(dir)).toEqual({ design: 'classic', source: 'none' });
      writeFileSync(join(dir, 'site-design.build.json'), JSON.stringify({ design: 'classic', source: 'db', readAt: 'x' }));
      expect(readBuildSiteDesign(dir)).toEqual({ design: 'classic', source: 'db' });
      writeFileSync(join(dir, 'site-design.build.json'), JSON.stringify({ design: 'stats-desk', source: 'env-unready', readAt: 'x' }));
      expect(() => readBuildSiteDesign(dir)).toThrow(/env-unready.*never released/);
      writeFileSync(join(dir, 'site-design.build.json'), '{ truncated');
      expect(() => readBuildSiteDesign(dir)).toThrow(Refusal);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('adopt (PR #41 review): records the checkout\'s resolver record, refuses env-unready, a disagreeing --site-design and a stale record; no record keeps classic/adopted', () => {
    const dir = mkdtempSync(join(tmpdir(), 'afldb-388-adopt-'));
    const record = join(dir, 'site-design.build.json');
    const buildId = join(dir, '.next', 'standalone', '.next', 'BUILD_ID');
    const writeRecord = (value: object, recordAt: number, buildAt = 2_000_000) => {
      writeFileSync(record, JSON.stringify({ ...value, readAt: 'x' }));
      utimesSync(record, recordAt, recordAt);
      utimesSync(buildId, buildAt, buildAt);
    };
    try {
      // No record (a pre-388 bundle): unchanged behaviour.
      expect(adoptSiteDesign(dir, undefined)).toEqual({ design: 'classic', source: 'adopted' });
      expect(adoptSiteDesign(dir, 'stats-desk')).toEqual({ design: 'stats-desk', source: 'adopted' });
      expect(() => adoptSiteDesign(dir, 'neon')).toThrow(/--site-design must be one of/);
      // A record, but no in-place BUILD_ID: a refusal, not a raw ENOENT.
      writeFileSync(record, JSON.stringify({ design: 'stats-desk', source: 'env', readAt: 'x' }));
      expect(() => adoptSiteDesign(dir, undefined)).toThrow(Refusal);
      mkdirSync(join(dir, '.next', 'standalone', '.next'), { recursive: true });
      writeFileSync(buildId, 'B1\n');
      // The record (written before `next build`) is older than BUILD_ID, or the same tick: recorded as the build's own.
      writeRecord({ design: 'stats-desk', source: 'env' }, 1_000_000);
      expect(adoptSiteDesign(dir, undefined)).toEqual({ design: 'stats-desk', source: 'env' });
      expect(adoptSiteDesign(dir, 'stats-desk')).toEqual({ design: 'stats-desk', source: 'env' });
      writeRecord({ design: 'classic', source: 'db' }, 2_000_000);
      expect(adoptSiteDesign(dir, undefined)).toEqual({ design: 'classic', source: 'db' });
      // --site-design disagreeing with the record is refused and names the recorded design.
      expect(() => adoptSiteDesign(dir, 'stats-desk')).toThrow(/disagrees .*records classic \(db\)/);
      // env-unready is never adopted.
      writeRecord({ design: 'stats-desk', source: 'env-unready' }, 1_000_000);
      expect(() => adoptSiteDesign(dir, undefined)).toThrow(/env-unready.*never released/);
      // A record newer than BUILD_ID belongs to a later build that did not finish; the refusal names both exits.
      writeRecord({ design: 'stats-desk', source: 'env' }, 3_000_000);
      expect(() => adoptSiteDesign(dir, undefined)).toThrow(/newer than the in-place build's BUILD_ID.*rebuild.*--site-design/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('promote: an unchanged design passes; a change is refused without --accept-site-design naming the candidate, and the refusal names both exits', () => {
    const classic = { design: 'classic', source: 'none' };
    const adopted = { design: 'classic', source: 'adopted' };
    const stats = { design: 'stats-desk', source: 'db' };
    expect(evaluatePromoteDesign({ serving: classic, candidate: adopted })).toMatchObject({ ok: true, change: false });
    expect(evaluatePromoteDesign({ serving: adopted, candidate: classic, accept: 'stats-desk' })).toMatchObject({ ok: true, change: false });
    const refused = evaluatePromoteDesign({ serving: classic, candidate: stats });
    expect(refused).toMatchObject({ ok: false, change: true });
    expect(refused.message).toContain('classic (none) -> stats-desk (db)');
    expect(refused.message).toContain('--accept-site-design stats-desk');
    expect(refused.message).toContain('AFLDB_SITE_DESIGN=classic');
    expect(refused.message).toMatch(/Nothing was changed\.$/);
    expect(evaluatePromoteDesign({ serving: classic, candidate: stats, accept: 'club-archive' }).ok).toBe(false);
    expect(evaluatePromoteDesign({ serving: classic, candidate: stats, accept: null }).ok).toBe(false);
    expect(evaluatePromoteDesign({ serving: classic, candidate: stats, accept: 'stats-desk' })).toMatchObject({ ok: true, change: true });
    expect(evaluatePromoteDesign({ serving: stats, candidate: stats }).ok).toBe(true);
  });

  it('DEV gate: env-unready is refused always; an unreadable or different serving design needs -AcceptSiteDesign naming the resolved design', () => {
    const resolved = (design: string, source = 'db') => ({ design, source });
    const unready = evaluateSiteDesignGate({ resolved: resolved('stats-desk', 'env-unready'), serving: 'stats-desk', accept: 'stats-desk' });
    expect(unready.ok).toBe(false);
    expect(unready.message).toMatch(/UNREADY.*refused outright/);
    expect(evaluateSiteDesignGate({ resolved: resolved('classic'), serving: 'classic' })).toMatchObject({ ok: true, change: false });
    // unreachable or ambiguous (serving null)
    const unreachable = evaluateSiteDesignGate({ resolved: resolved('classic'), serving: null, why: 'request failed: ECONNREFUSED' });
    expect(unreachable.ok).toBe(false);
    expect(unreachable.message).toContain('could not be read (request failed: ECONNREFUSED)');
    expect(unreachable.message).toContain('-AcceptSiteDesign classic');
    expect(evaluateSiteDesignGate({ resolved: resolved('classic'), serving: null, why: 'x', accept: 'stats-desk' }).ok).toBe(false);
    expect(evaluateSiteDesignGate({ resolved: resolved('classic'), serving: null, why: 'x', accept: 'classic' })).toMatchObject({ ok: true, change: true });
    // a difference
    const differs = evaluateSiteDesignGate({ resolved: resolved('stats-desk'), serving: 'classic' });
    expect(differs.ok).toBe(false);
    expect(differs.message).toContain('Nothing was built or written');
    expect(evaluateSiteDesignGate({ resolved: resolved('stats-desk'), serving: 'classic', accept: 'club-archive' }).ok).toBe(false);
    expect(evaluateSiteDesignGate({ resolved: resolved('stats-desk'), serving: 'classic', accept: 'stats-desk' })).toMatchObject({ ok: true, change: true });
  });

  it('witness: Classic needs its positive markers and no design marker; a design needs data-site-design; a redirect, a wrong status or a wrong type is a FAIL', () => {
    expect(designWitness(res(), { expect: 'classic' })).toMatchObject({ ok: true, design: 'classic' });
    expect(designWitness(res({ body: designHtml('stats-desk') }), { expect: 'stats-desk' })).toMatchObject({ ok: true, design: 'stats-desk' });
    // Classic's markers are positive: a bare page proves nothing.
    const bare = designWitness(res({ body: '<html><body>hello</body></html>' }), { expect: 'classic' });
    expect(bare.ok).toBe(false);
    expect(bare.problems.join('|')).toMatch(/data-site-layout.*site-header|site-header/);
    expect(designWitness(res({ body: '<html data-site-layout="x"><body>no header</body></html>' }), { expect: 'classic' }).ok).toBe(false);
    expect(designWitness(res({ body: designHtml('stats-desk') }), { expect: 'classic' }).problems.join('|')).toContain('expected Classic');
    expect(designWitness(res({ body: CLASSIC_HTML }), { expect: 'stats-desk' }).problems.join('|')).toContain('data-site-design="stats-desk" missing');
    expect(designWitness(res({ body: designHtml('club-archive') }), { expect: 'stats-desk' }).problems.join('|')).toContain('carries data-site-design="club-archive"');
    // Redirect (the beta gate's 307) is a FAIL, even though its target would render.
    const redirect = designWitness(res({ status: 307, location: '/beta', body: '' }), { expect: 'classic' });
    expect(redirect.ok).toBe(false);
    expect(redirect.problems).toEqual(['redirect 307 to /beta']);
    expect(designWitness(res({ status: 500 }), { expect: 'classic' }).problems[0]).toBe('status 500, expected 200');
    expect(designWitness(res({ type: 'application/json' }), { expect: 'classic' }).problems.join('|')).toContain('content type application/json');
    // The unmatched URL must answer 404, and a 200 there is a FAIL.
    expect(designWitness(res({ status: 404 }), { expect: 'classic', expectStatus: 404 }).ok).toBe(true);
    expect(designWitness(res({ status: 200 }), { expect: 'classic', expectStatus: 404 }).problems[0]).toBe('status 200, expected 404');
  });

  it('serving design: read from `/` by its markers; a redirect, an error or a page with neither marker is ambiguous', () => {
    expect(servingDesignOf(res())).toEqual({ design: 'classic', why: null });
    expect(servingDesignOf(res({ body: designHtml('footy-record') }))).toEqual({ design: 'footy-record', why: null });
    expect(servingDesignOf(res({ body: designHtml('neon') })).design).toBeNull();
    expect(servingDesignOf(res({ status: 307, location: '/beta' })).why).toContain('/ answered 307 to /beta');
    expect(servingDesignOf(res({ status: 503 })).design).toBeNull();
    expect(servingDesignOf(res({ body: '<html>hello</html>' })).why).toContain('ambiguous');
  });

  it('caching: HIT and STALE pass; missing, MISS, private and no-store FAIL', () => {
    expect(cachingVerdict({ cache: 'HIT', cacheControl: 's-maxage=3600' }).ok).toBe(true);
    expect(cachingVerdict({ cache: 'stale', cacheControl: '' }).ok).toBe(true);
    expect(cachingVerdict({ cache: '', cacheControl: 's-maxage=3600' })).toEqual({ ok: false, reason: 'x-nextjs-cache missing' });
    expect(cachingVerdict({ cache: 'MISS', cacheControl: 's-maxage=3600' }).reason).toBe('x-nextjs-cache MISS, expected HIT or STALE');
    expect(cachingVerdict({ cache: 'HIT', cacheControl: 'private, no-cache, no-store, max-age=0, must-revalidate' }).ok).toBe(false);
    expect(cachingVerdict({ cache: 'HIT', cacheControl: 'public, no-store' }).ok).toBe(false);
    expect(cachingVerdict({ cache: 'HIT', cacheControl: 'PRIVATE' }).ok).toBe(false);
    expect(cachingVerdict({ cache: 'HIT', cacheControl: 'public, s-maxage=60' }).ok).toBe(true);
  });

  it('parses the check\'s arguments with the documented defaults and refuses a malformed one (R3-388-09)', () => {
    const argv = ['site-design-check', '--expect', 'classic', '--season', '1964', '--club', 'fitzroy', '--player', 'jack-dyer-6244'];
    const parse = (...extra: string[]) => parseSiteDesignCheckArgs(parseArgs([...argv, ...extra]).opts);
    expect(parse()).toEqual({
      url: 'http://127.0.0.1:3100', expect: 'classic', season: '1964', club: 'fitzroy', player: 'jack-dyer-6244', unmatched: '/afldb-design-check-404',
      expectBuild: null, workers: null, rounds: 8, envFile: null,
    });
    expect(parse('--workers', '4', '--rounds', '3', '--unmatched', '/nope', '--expect-build', 'abc_DEF-1', '--env-file', '/x/.env', '--url', 'https://host:1/'))
      .toMatchObject({ workers: 4, rounds: 3, unmatched: '/nope', expectBuild: 'abc_DEF-1', envFile: '/x/.env', url: 'https://host:1' });
    expect(siteDesignCheckPaths({ season: '1964', club: 'fitzroy', player: 'jack-dyer-6244', unmatched: '/u' }).map((p) => p.path))
      .toEqual(['/', '/seasons/1964', '/clubs/fitzroy', '/about', '/privacy', '/players/jack-dyer-6244', '/u']);
    const refused = (...extra: string[]) => expect(() => parse(...extra));
    refused('--workers', '0').toThrow(/--workers must be a whole number/);
    refused('--workers', 'four').toThrow(Refusal);
    refused('--rounds', '51').toThrow(/--rounds/);
    refused('--unmatched', 'nope').toThrow(/--unmatched/);
    refused('--expect-build', 'a b').toThrow(/--expect-build/);
    refused('--url', 'http://h/path').toThrow(/--url/);
    expect(() => parseSiteDesignCheckArgs(parseArgs(['site-design-check', '--expect', 'neon', '--season', '1964', '--club', 'a', '--player', 'p-1']).opts)).toThrow(/--expect/);
    expect(() => parseSiteDesignCheckArgs(parseArgs(['site-design-check', '--expect', 'classic', '--season', '64', '--club', 'a', '--player', 'p-1']).opts)).toThrow(/--season/);
    expect(() => parseSiteDesignCheckArgs(parseArgs(['site-design-check', '--expect', 'classic', '--season', '1964', '--club', 'A B', '--player', 'p-1']).opts)).toThrow(/--club/);
    expect(() => parseSiteDesignCheckArgs(parseArgs(['site-design-check', '--expect', 'classic', '--season', '1964', '--club', 'a', '--player', 'dyer']).opts)).toThrow(/--player/);
    expect(() => parseSiteDesignCheckArgs(parseArgs(['site-design-check', '--expect', 'classic', '--season', '1964', '--club', 'a']).opts)).toThrow(/--player is required/);
    expect(TOOL).toContain("case 'site-design-check': return cmdSiteDesignCheck(opts);");
    expect(TOOL).toContain("case 'site-design-gate': return cmdSiteDesignGate(opts);");
  });

  it('check: PASSES only when every worker 1..N answered every path with the witness, and a repeat from each worker is cached', async () => {
    const result = await runSiteDesignCheck({ expect: 'classic', paths, workers: 4, fetchOne: rotating([1, 2, 3, 4]) });
    expect(result.ok, result.lines.join('\n')).toBe(true);
    expect(result.rows).toHaveLength(7);
    for (const row of result.rows) expect(row.workers).toEqual(['1', '2', '3', '4']);
    expect(result.lines.at(-1)).toBe('SITE DESIGN CHECK PASS classic');
    expect(result.lines[0]).toBe('site design check: expect classic, workers: 4, 7 paths');
    // A non-Classic design is witnessed by its own marker.
    const stats = await runSiteDesignCheck({ expect: 'stats-desk', paths, workers: 2, fetchOne: rotating([1, 2], () => ({ body: designHtml('stats-desk') })) });
    expect(stats.ok, stats.lines.join('\n')).toBe(true);
  });

  it('check: a worker that never answers, an unexpected worker, a build mismatch or a worker serving another design FAILS', async () => {
    const missing = await runSiteDesignCheck({ expect: 'classic', paths, workers: 4, fetchOne: rotating([1, 2, 4]) });
    expect(missing.ok).toBe(false);
    expect(missing.lines.join('\n')).toContain('worker 3 answered 0 of the 2 request(s) needed');
    expect(missing.lines.at(-1)).toBe('SITE DESIGN CHECK FAIL classic');
    const stray = await runSiteDesignCheck({ expect: 'classic', paths, workers: 2, fetchOne: rotating([1, 2, 7]) });
    expect(stray.ok).toBe(false);
    expect(stray.lines.join('\n')).toContain('not one of workers 1..2');
    const build = await runSiteDesignCheck({ expect: 'classic', paths, workers: 2, expectBuild: 'NEW', fetchOne: rotating([1, 2], () => ({ build: 'OLD' })) });
    expect(build.ok).toBe(false);
    expect(build.lines.join('\n')).toContain('x-afldb-build OLD, expected NEW');
    // One worker still renders the previous design: the exact failure this check exists to catch.
    const oneStale = rotating([1, 2, 3, 4]);
    const mixed = await runSiteDesignCheck({
      expect: 'stats-desk', paths, workers: 4,
      fetchOne: async (path) => { const r = await oneStale(path); return { ...r, body: r.worker === '3' ? designHtml('classic') : designHtml('stats-desk') }; },
    });
    expect(mixed.ok).toBe(false);
    expect(mixed.lines.join('\n')).toContain('worker 3: carries data-site-design="classic", expected stats-desk');
  });

  it('check: --workers with no x-afldb-worker header ever seen FAILS naming AFLDB_TRACE_REQUESTS; without --workers it reports "workers: unattributed"', async () => {
    const noHeader = await runSiteDesignCheck({ expect: 'classic', paths, workers: 4, fetchOne: rotating([1], () => ({}), false) });
    expect(noHeader.ok).toBe(false);
    expect(noHeader.global.join('\n')).toContain('AFLDB_TRACE_REQUESTS=on');
    expect(noHeader.lines.join('\n')).toContain('x-afldb-worker header missing');
    const unattributed = await runSiteDesignCheck({ expect: 'classic', paths, fetchOne: rotating([1], () => ({}), false) });
    expect(unattributed.ok, unattributed.lines.join('\n')).toBe(true);
    expect(unattributed.lines[0]).toBe('site design check: expect classic, workers: unattributed, 7 paths');
    for (const row of unattributed.rows) expect(row.requests).toBe(row.path === UNMATCHED ? 1 : 2);
  });

  it('check: a repeat that is a MISS, private or no-store, a redirect, a wrong status or a failed request FAILS', async () => {
    const run = (make: (path: string, nth: number) => Partial<Res>) => runSiteDesignCheck({ expect: 'classic', paths, fetchOne: rotating([1], make, false) });
    const miss = await run((path, nth) => (path === '/about' && nth === 1 ? { cache: 'MISS' } : {}));
    expect(miss.ok).toBe(false);
    expect(miss.rows.find((r) => r.path === '/about')!.problems).toEqual(['request 2: x-nextjs-cache MISS, expected HIT or STALE']);
    expect(miss.rows.filter((r) => !r.ok).map((r) => r.path)).toEqual(['/about']);
    expect((await run((path, nth) => (path === '/' && nth === 1 ? { cacheControl: 'private, no-store' } : {}))).ok).toBe(false);
    expect((await run((path) => (path === '/' ? { cache: '' } : {}))).ok).toBe(false);
    const redirect = await run((path) => (path === '/privacy' ? { status: 307, location: '/beta', body: '' } : {}));
    expect(redirect.ok).toBe(false);
    expect(redirect.lines.join('\n')).toContain('redirect 307 to /beta');
    expect((await run((path) => (path === UNMATCHED ? { status: 200 } : {}))).lines.join('\n')).toContain('status 200, expected 404');
    const throwing = await runSiteDesignCheck({ expect: 'classic', paths, fetchOne: async () => { throw new Error('ECONNREFUSED'); } });
    expect(throwing.ok).toBe(false);
    expect(throwing.lines.join('\n')).toContain('request failed: ECONNREFUSED');
  });

  describe('over real loopback connections', () => {
    let server: Server;
    let base: string;
    let connections = 0;
    let requests = 0;
    const seenCookies: string[] = [];
    beforeAll(async () => {
      server = createServer((req, res) => {
        requests += 1;
        seenCookies.push(String(req.headers.cookie ?? ''));
        const unmatched = req.url === SITE_DESIGN_CHECK.unmatched;
        res.writeHead(unmatched ? 404 : 200, {
          'content-type': 'text/html; charset=utf-8', 'x-nextjs-cache': 'HIT', 'cache-control': 's-maxage=3600', 'x-afldb-worker': '1',
        });
        res.end(CLASSIC_HTML);
      });
      server.on('connection', () => { connections += 1; });
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    });
    afterAll(async () => { await new Promise((resolve) => server.close(resolve)); });

    it('uses a fresh connection for every request and sends the claim cookie', async () => {
      const result = await runSiteDesignCheck({
        expect: 'classic', paths, workers: 1, fetchOne: (path) => fetchFresh(`${base}${path}`, 'afldb_beta=claim'),
      });
      expect(result.ok, result.lines.join('\n')).toBe(true);
      expect(requests).toBeGreaterThan(6);
      expect(connections).toBe(requests);
      expect(new Set(seenCookies)).toEqual(new Set(['afldb_beta=claim']));
      // A refused connection is a failed request, never an exception out of the run.
      const dead = await runSiteDesignCheck({ expect: 'classic', paths: paths.slice(0, 1), fetchOne: (path) => fetchFresh(`http://127.0.0.1:1${path}`) });
      expect(dead.ok).toBe(false);
      expect(dead.lines.join('\n')).toContain('request failed');
    });
  });
});

// ---------------------------------------------------------------------------- Linux route test

const FIXTURE_SERVER = `'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
process.chdir(__dirname);
const types = { '.css': 'text/css; charset=utf-8', '.js': 'application/javascript' };
const staticDir = path.join(__dirname, '.next', 'static');
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/health') {
    const leak = 'AFLDB_OWNER_DATABASE_URL' in process.env;
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', database: leak ? 'leak' : process.env.DATABASE_URL ? 'ok' : 'missing' }));
    return;
  }
  if (url.pathname === '/' || url.pathname === '/beta') {
    // ISSUE-388: a build that baked a design writes design.txt; its \`/\` then witnesses the design and answers from the ISR cache.
    let design = null;
    try { design = fs.readFileSync(path.join(__dirname, 'design.txt'), 'utf8').trim(); } catch { /* a Classic fixture */ }
    res.writeHead(200, design
      ? { 'content-type': 'text/html; charset=utf-8', 'x-nextjs-cache': 'HIT', 'cache-control': 's-maxage=3600, stale-while-revalidate' }
      : { 'content-type': 'text/html; charset=utf-8' });
    res.end(design ? '<!doctype html><title>fixture</title><div data-site-design="' + design + '"></div>' : '<!doctype html><title>fixture</title>');
    return;
  }
  if (url.pathname.startsWith('/_next/static/')) {
    const file = path.join(staticDir, url.pathname.slice('/_next/static/'.length));
    if (file.startsWith(staticDir + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
      res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
      res.end(fs.readFileSync(file));
      return;
    }
  }
  res.writeHead(404);
  res.end('not found');
}).listen(Number(process.env.PORT), process.env.HOSTNAME || '127.0.0.1');
`;

// The fixture build behaves like `next build` where it matters: it deletes its
// own .next first, then (mode "good") writes a complete standalone bundle.
const FIXTURE_BUILD = `import fs from 'node:fs';
import crypto from 'node:crypto';
const mode = fs.readFileSync('MODE', 'utf8').trim();
fs.rmSync('.next', { recursive: true, force: true });
fs.writeFileSync('build.pid', String(process.pid));
// Like next build's type-check phase, which AFLDB_BUILD_TYPECHECK=off-host skips (next.config.ts).
if (mode === 'typefail' && process.env.AFLDB_BUILD_TYPECHECK !== 'off-host') {
  console.error('fixture: Type error: TS2339');
  process.exit(1);
}
if (mode === 'fail') {
  fs.mkdirSync('.next/static', { recursive: true });
  console.error('fixture: type error');
  process.exit(1);
}
if (mode === 'hang') setInterval(() => {}, 1 << 30);
if (mode === 'hog') {
  const held = [];
  setInterval(() => { if (held.length < 48) held.push(Buffer.alloc(64 * 1024 * 1024, 1)); }, 100);
}
if (mode === 'good') {
  const id = crypto.randomBytes(12).toString('base64url');
  const hsts = process.env.AFLDB_ENV === 'production';
  const routes = JSON.stringify({ headers: [{ source: '/:path*', headers: [{ key: hsts ? 'Strict-Transport-Security' : 'X-Frame-Options', value: 'x' }] }] });
  fs.mkdirSync(\`.next/static/\${id}\`, { recursive: true });
  fs.mkdirSync('.next/static/css', { recursive: true });
  fs.writeFileSync('.next/BUILD_ID', id);
  fs.writeFileSync('.next/routes-manifest.json', routes);
  fs.writeFileSync('.next/static/css/app.css', \`body{color:\${fs.readFileSync('COLOR', 'utf8').trim()}}\`);
  fs.writeFileSync(\`.next/static/\${id}/_buildManifest.js\`, 'self.__BUILD_MANIFEST={}');
  fs.mkdirSync('.next/standalone/.next/server/app', { recursive: true });
  fs.copyFileSync('server.template.js', '.next/standalone/server.js');
  fs.writeFileSync('.next/standalone/.next/BUILD_ID', id);
  fs.writeFileSync('.next/standalone/.next/routes-manifest.json', routes);
  fs.writeFileSync('.next/standalone/.next/server/app/page.js', 'module.exports = 1;');
  fs.cpSync('.next/static', '.next/standalone/.next/static', { recursive: true });
  // ISSUE-388: the resolver's record (tools/build/resolve-site-design.ts), when the revision carries one.
  if (fs.existsSync('SITE_DESIGN')) {
    fs.copyFileSync('SITE_DESIGN', 'site-design.build.json');
    fs.writeFileSync('.next/standalone/design.txt', JSON.parse(fs.readFileSync('SITE_DESIGN', 'utf8')).design);
  }
}
`;

interface ToolRun { code: number | null; signal: NodeJS.Signals | null; out: string }

const linux = process.platform === 'linux';

describe.runIf(linux)('AFLDB-ISSUE-329 — route on Linux: failed builds never touch the serving release', () => {
  const RELEASE = join(REPO, 'deploy', 'release.mjs');
  let base: string;
  let root: string;
  let checkout: string;
  const revs: Record<string, string> = {};
  const servePort = 41000 + Math.floor(Math.random() * 2000);
  const smokePort = servePort + 2500;
  let server: ChildProcess | null = null;
  const ids: string[] = [];

  const git = (...args: string[]) => {
    const r = spawnSync('git', ['-C', checkout, '-c', 'user.email=t@example.invalid', '-c', 'user.name=t', ...args], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
    return r.stdout.trim();
  };

  const ledgerProfile = (names: string[], pending: string[]) => {
    const base = names.slice(0, names.length - pending.length);
    writeFileSync(join(checkout, 'tools', 'v2', 'gap029-ops', 'profile.production.env'), [
      `EXPECT_LEDGER_ROWS="${names.length}"`, `EXPECT_LEDGER_LAST="${names.at(-1)}"`, `EXPECT_LEDGER_NAMES_DIGEST="${ledgerNamesDigest(names)}"`,
      `RELEASE_BASE_LEDGER_ROWS="${base.length}"`, `RELEASE_BASE_LEDGER_LAST="${base.at(-1)}"`, `RELEASE_BASE_LEDGER_NAMES_DIGEST="${ledgerNamesDigest(base)}"`,
      `RELEASE_PENDING_MIGRATIONS="${pending.join(' ')}"`, ''].join('\n'));
  };
  const commit = (mode: string, color: string) => {
    writeFileSync(join(checkout, 'MODE'), `${mode}\n`);
    writeFileSync(join(checkout, 'COLOR'), `${color}\n`);
    git('add', '-A');
    git('commit', '-q', '-m', mode);
    return git('rev-parse', 'HEAD');
  };

  const startTool = (args: string[]) => {
    const child = spawn(process.execPath, [RELEASE, ...args, '--root', root], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout!.on('data', (d) => { out += d; });
    child.stderr!.on('data', (d) => { out += d; });
    const done = new Promise<ToolRun>((res) => child.on('exit', (code, signal) => res({ code, signal, out })));
    return { child, done, output: () => out };
  };
  const tool = (...args: string[]) => startTool(args).done;
  const build = (rev: string, ...extra: string[]) => startTool([
    'build', '--checkout', checkout, '--revision', rev, '--afldb-env', 'production',
    '--smoke-port', String(smokePort), ...extra,
  ]);

  const waitFor = async (predicate: () => boolean, ms: number, what: string) => {
    const until = Date.now() + ms;
    while (!predicate()) {
      if (Date.now() > until) throw new Error(`timed out waiting for ${what}`);
      await new Promise((r) => setTimeout(r, 100));
    }
  };

  const fetchStatus = async (path: string) => {
    try {
      return (await fetch(`http://127.0.0.1:${servePort}${path}`, { signal: AbortSignal.timeout(2000) })).status;
    } catch {
      return 0;
    }
  };

  const startServer = async () => {
    server = spawn(process.execPath, ['deploy/server-cluster.mjs'], {
      // As systemd's WorkingDirectory: the kernel resolves `current` at chdir.
      cwd: join(root, 'current'),
      env: { PATH: process.env.PATH, PORT: String(servePort), HOSTNAME: '127.0.0.1', AFLDB_WORKERS: '1', DATABASE_URL: 'postgres://fixture' } as unknown as NodeJS.ProcessEnv,
      detached: true,
      stdio: 'ignore',
    });
    const until = Date.now() + 20_000;
    while ((await fetchStatus('/api/health')) !== 200) {
      if (Date.now() > until) throw new Error('fixture server did not start');
      await new Promise((r) => setTimeout(r, 200));
    }
  };

  const stopServer = async () => {
    if (!server) return;
    const exited = new Promise((r) => server!.once('exit', r));
    process.kill(-server.pid!, 'SIGTERM');
    await exited;
    server = null;
  };

  /** Probe the live assets every 100 ms while `run` is in flight; returns the failures seen. */
  const whileServing = async (run: () => Promise<unknown>) => {
    const failures: string[] = [];
    let probes = 0;
    let stop = false;
    const loop = (async () => {
      while (!stop) {
        for (const path of ['/_next/static/css/app.css', '/api/health']) {
          const status = await fetchStatus(path);
          probes += 1;
          if (status !== 200) failures.push(`${path} ${status}`);
        }
        await new Promise((r) => setTimeout(r, 100));
      }
    })();
    try {
      await run();
    } finally {
      stop = true;
      await loop;
    }
    expect(probes).toBeGreaterThan(5);
    return failures;
  };

  const live = () => ['--pid', String(server!.pid), '--url', `http://127.0.0.1:${servePort}`];
  // ISSUE-351: promote and rollback are attended steps; the host gate reads a fixture, never this machine's apt or systemd.
  const att = (state = 'clear') => ['--attended', '--host-state', join(base, `host-state-${state}.json`)];

  const assertIntact = async (current: string, previous: string | null) => {
    expect(readReleaseLink(root, 'current')).toBe(current);
    expect(readReleaseLink(root, 'previous')).toBe(previous);
    expect(readdirSync(join(root, 'releases')).sort()).toEqual([...ids].sort());
    for (const id of ids) expect((await tool('verify', id)).code, `verify ${id}`).toBe(0);
    const status = await tool('status', '--expect', current, ...live());
    expect(status.code, status.out).toBe(0);
  };

  const buildPid = () => {
    for (const ws of readdirSync(join(root, 'builds'))) {
      const file = join(root, 'builds', ws, 'src', 'build.pid');
      if (existsSync(file)) return Number(readFileSync(file, 'utf8'));
    }
    return null;
  };
  const clearBuildPids = () => {
    for (const ws of readdirSync(join(root, 'builds'))) rmSync(join(root, 'builds', ws, 'src', 'build.pid'), { force: true });
  };
  const alive = (pid: number) => {
    try { process.kill(pid, 0); return true; } catch { return false; }
  };

  beforeAll(() => {
    base = mkdtempSync(join(tmpdir(), 'afldb-329-route-'));
    root = join(base, 'afldb-releases');
    checkout = join(base, 'checkout');
    mkdirSync(join(checkout, 'deploy'), { recursive: true });
    spawnSync('git', ['init', '-q', checkout]);
    writeFileSync(join(checkout, 'package.json'), JSON.stringify({ name: 'fx', version: '1.0.0', private: true, scripts: { build: 'node build.mjs' } }));
    writeFileSync(join(checkout, 'package-lock.json'), JSON.stringify({ name: 'fx', version: '1.0.0', lockfileVersion: 3, requires: true, packages: { '': { name: 'fx', version: '1.0.0' } } }));
    writeFileSync(join(checkout, 'build.mjs'), FIXTURE_BUILD);
    writeFileSync(join(checkout, 'server.template.js'), FIXTURE_SERVER);
    writeFileSync(join(checkout, '.gitignore'), '.env\nnode_modules/\n.next/\n');
    copyFileSync(join(REPO, 'deploy', 'server-cluster.mjs'), join(checkout, 'deploy', 'server-cluster.mjs'));
    copyFileSync(join(REPO, 'deploy', 'afldb.service'), join(checkout, 'deploy', 'afldb.service'));
    // The serving checkout's .env: the owner DSN must not reach the smoke-started server.
    writeFileSync(join(checkout, '.env'), 'DATABASE_URL=postgres://fixture-app\nAFLDB_OWNER_DATABASE_URL=postgres://fixture-owner\nPORT=3100\n');
    mkdirSync(join(checkout, 'src', 'db', 'migrations'), { recursive: true });
    writeFileSync(join(checkout, 'src', 'db', 'migrations', '001_init.sql'), 'select 1;\n');
    // AFLDB-ISSUE-351: every revision carries the production ledger contract (release.mjs build refuses a production build without it).
    mkdirSync(join(checkout, 'tools', 'v2', 'gap029-ops'), { recursive: true });
    ledgerProfile(['001_init.sql'], []);
    revs.good1 = commit('good', 'red');
    revs.fail = commit('fail', 'red');
    revs.hang = commit('hang', 'red');
    revs.hog = commit('hog', 'red');
    revs.typefail = commit('typefail', 'red');
    // good2 carries one more migration than good1: its release records a newer migration head (ISSUE-351).
    writeFileSync(join(checkout, 'src', 'db', 'migrations', '002_more.sql'), 'select 2;\n');
    ledgerProfile(['001_init.sql', '002_more.sql'], ['002_more.sql']);
    revs.good2 = commit('good', 'blue');
    // A side revision that adds a migration without moving the profile: the CAND5 defect class. The checkout returns to good2.
    git('checkout', '-q', '-b', 'i351-incompatible');
    writeFileSync(join(checkout, 'src', 'db', 'migrations', '003_unpinned.sql'), 'select 3;\n');
    revs.incompatible = commit('good', 'green');
    git('checkout', '-q', '-');
    expect(git('rev-parse', 'HEAD')).toBe(revs.good2);
    // Host-state fixtures for the attended gate (ISSUE-351): the gate never reads this machine's apt or systemd here.
    const hostState = (over: Record<string, unknown>) => JSON.stringify({
      aptActive: [], aptProcesses: [], nextAptUpgradeMs: Date.now() + 20 * 3_600_000,
      rebootRequired: { present: false, pkgs: [] }, needrestartHold: { afldb: true, postgresql: true }, units: {}, ...over,
    });
    writeFileSync(join(base, 'host-state-clear.json'), hostState({}));
    writeFileSync(join(base, 'host-state-apt.json'), hostState({ aptActive: ['apt-daily-upgrade.service'] }));
  });

  afterAll(async () => {
    await stopServer();
    if (base) rmSync(base, { recursive: true, force: true });
  });

  it('builds outside the checkout, validates, boots the candidate and promotes it', async () => {
    const run = await build(revs.good1).done;
    expect(run.code, run.out).toBe(0);
    const id = /RELEASE READY (\S+)/.exec(run.out)![1];
    ids.push(id);
    expect(id.startsWith(revs.good1.slice(0, 12))).toBe(true);
    expect(run.out).toMatch(/smoke: health ok, _buildManifest\.js 200/);
    expect(existsSync(join(checkout, '.next'))).toBe(false); // the checkout was never built in
    const info = JSON.parse(readFileSync(join(root, 'releases', id, 'release.json'), 'utf8'));
    expect(info).toMatchObject({ id, revision: revs.good1, afldbEnv: 'production', createdBy: 'build' });
    expect(info.build.peakBuildRssMb).toBeGreaterThan(0);
    expect(readdirSync(join(root, 'releases', id, '.next', 'standalone')).some((n) => n.startsWith('.env'))).toBe(false);

    const promoted = await tool('promote', id, ...att());
    expect(promoted.code, promoted.out).toBe(0);
    await startServer();
    await assertIntact(id, null);
  }, 120_000);

  it('a failing build leaves the serving release, its assets and the links untouched', async () => {
    const failures = await whileServing(async () => {
      const run = await build(revs.fail).done;
      expect(run.code).toBe(1);
      expect(run.out).toMatch(/BUILD FAILED; nothing was promoted/);
    });
    expect(failures).toEqual([]);
    await assertIntact(ids[0], null);
  }, 120_000);

  it('AFLDB-ISSUE-351: a production build of a revision whose profile does not expect its own migrations is refused before any workspace', async () => {
    const before = readdirSync(join(root, 'builds')).length;
    const run = await build(revs.incompatible).done;
    expect(run.code).toBe(1);
    expect(run.out).toMatch(/REFUSED: candidate\/profile ledger incompatibility at [0-9a-f]{12}: .*EXPECT_LEDGER_ROWS is 2, but the revision's migration count is 3/);
    expect(run.out).toMatch(/nothing was built or recorded/);
    expect(readdirSync(join(root, 'builds')).length).toBe(before);
    await assertIntact(ids[0], null);
    const info = JSON.parse(readFileSync(join(root, 'releases', ids[0], 'release.json'), 'utf8'));
    expect(info.migrationLedger).toMatchObject({ status: 'ok', rows: 1, last: '001_init.sql', pending: [], problems: [] });
  }, 60_000);

  it('a type error fails the build; off-host type-checking needs recorded evidence; nothing changes', async () => {
    const failures = await whileServing(async () => {
      const run = await build(revs.typefail).done;
      expect(run.code).toBe(1);
      expect(run.out).toMatch(/build: exit 1/);
      const unproven = await build(revs.typefail, '--typecheck', 'off-host').done;
      expect(unproven.code).toBe(1);
      expect(unproven.out).toMatch(/needs --typecheck-evidence/);
    });
    expect(failures).toEqual([]);
    await assertIntact(ids[0], null);
  }, 120_000);

  for (const signal of ['SIGTERM', 'SIGHUP'] as const) {
    it(`a build interrupted by ${signal} is stopped with its whole process group; nothing changes`, async () => {
      clearBuildPids();
      const failures = await whileServing(async () => {
        const run = build(revs.hang);
        await waitFor(() => buildPid() !== null, 60_000, 'the hanging build to start');
        const pid = buildPid()!;
        run.child.kill(signal);
        const result = await run.done;
        expect(result.code).toBe(130);
        expect(result.out).toMatch(new RegExp(`${signal} received`));
        await waitFor(() => !alive(pid), 10_000, 'the build process to be killed');
      });
      expect(failures).toEqual([]);
      expect(existsSync(join(root, 'build.lock'))).toBe(false);
      await assertIntact(ids[0], null);
    }, 120_000);
  }

  it('a SIGKILLed tool leaves an orphan only in its workspace; the next build reaps it', async () => {
    clearBuildPids();
    const failures = await whileServing(async () => {
      const run = build(revs.hang);
      await waitFor(() => buildPid() !== null, 60_000, 'the hanging build to start');
      run.child.kill('SIGKILL');
      await run.done;
    });
    expect(failures).toEqual([]);
    const pid = buildPid()!;
    expect(alive(pid)).toBe(true);
    // Should the kernel have to choose, the orphan dies before PostgreSQL or the service.
    expect(readFileSync(`/proc/${pid}/oom_score_adj`, 'utf8').trim()).toBe('1000');
    expect(existsSync(join(root, 'build.lock'))).toBe(true);
    // The stale build lock does not block the links: the serving state still verifies and reports.
    await assertIntact(ids[0], null);
    // The next build breaks the stale lock and kills the orphaned group first.
    const next = await build(revs.fail).done;
    expect(next.code).toBe(1);
    expect(next.out).toMatch(/killing the orphaned process group/);
    expect(next.out).toMatch(/breaking stale build/);
    await waitFor(() => !alive(pid), 10_000, 'the orphaned build to be reaped');
    await assertIntact(ids[0], null);
  }, 120_000);

  it('the memory guard kills a build that drives MemAvailable below the floor; nothing changes', async () => {
    clearBuildPids();
    const available = parseMeminfo(readFileSync('/proc/meminfo', 'utf8')).memAvailableMb as number;
    const floor = available - 400;
    const failures = await whileServing(async () => {
      const run = await build(revs.hog, '--min-available-mb', String(floor), '--require-available-mb', '1').done;
      expect(run.code).toBe(1);
      expect(run.out).toMatch(/memory guard: MemAvailable \d+ MB < \d+ MB/);
    });
    expect(failures).toEqual([]);
    const pid = buildPid()!;
    await waitFor(() => !alive(pid), 10_000, 'the hog to be killed');
    await assertIntact(ids[0], null);
  }, 120_000);

  it('promotes a second release, then rolls back to the retained one without building, even mid-build', async () => {
    const run = await build(revs.good2).done;
    expect(run.code, run.out).toBe(0);
    const id2 = /RELEASE READY (\S+)/.exec(run.out)![1];
    ids.push(id2);
    expect((await tool('promote', id2, ...att(), ...live())).code).toBe(0);
    // Switching `current` does not touch the running server: it is pinned to the release it started in.
    const stale = await tool('status', '--expect', id2, ...live());
    expect(stale.code).toBe(1);
    expect(stale.out).toMatch(/restart pending/);
    // A second promotion before that restart would make `previous` a release that never served.
    const early = await tool('promote', ids[0], ...att(), ...live());
    expect(early.code).toBe(1);
    expect(early.out).toMatch(/is not running current/);
    await stopServer();
    await startServer();
    await assertIntact(id2, ids[0]);
    expect(await fetchStatus('/_next/static/css/app.css')).toBe(200);

    // Rollback needs no build and is not blocked by one in flight.
    clearBuildPids();
    const inFlight = build(revs.hang);
    await waitFor(() => buildPid() !== null, 60_000, 'a build to be in flight');
    const buildsBefore = readdirSync(join(root, 'builds')).length;
    const back = await tool('rollback', ...att());
    expect(back.code, back.out).toBe(0);
    expect(back.out).toMatch(/ROLLED BACK to \S+ \(no rebuild\)/);
    expect(back.out).toMatch(/migrations are forward-only/);
    expect(readdirSync(join(root, 'builds')).length).toBe(buildsBefore);
    inFlight.child.kill('SIGTERM');
    expect((await inFlight.done).code).toBe(130);
    await stopServer();
    await startServer();
    await assertIntact(ids[0], id2);
    const events = readFileSync(join(root, 'events.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l).op);
    expect(events).toContain('rollback-start');
    expect(events.filter((op) => op === 'status-pass').length).toBeGreaterThan(0);

    // An explicit target: forward again to id2 by name.
    const forward = await tool('rollback', '--to', id2, ...att());
    expect(forward.code, forward.out).toBe(0);
    expect(readReleaseLink(root, 'current')).toBe(id2);
    await stopServer();
    await startServer();
    await assertIntact(id2, ids[0]);
    expect((await tool('rollback', ...att())).code).toBe(0);
    await stopServer();
    await startServer();
    await assertIntact(ids[0], id2);
  }, 180_000);

  it('ISSUE-351: promote and rollback are attended; the host gate and the ledger check refuse before any link moves', async () => {
    const same = () => {
      expect(readReleaseLink(root, 'current')).toBe(ids[0]);
      expect(readReleaseLink(root, 'previous')).toBe(ids[1]);
    };
    same();
    // A bare promote or rollback is refused outright (the unattended-activation window), and nothing changes.
    const bare = await tool('promote', ids[1], ...live());
    expect(bare.code).toBe(1);
    expect(bare.out).toMatch(/promote switches the release the service starts from.*say so with --attended\. Nothing was changed\./);
    const bareBack = await tool('rollback', ...live());
    expect(bareBack.code).toBe(1);
    expect(bareBack.out).toMatch(/rollback switches the release the service starts from/);
    same();
    // apt running refuses promote; the links stay.
    const busy = await tool('promote', ids[1], ...att('apt'), ...live());
    expect(busy.code).toBe(1);
    expect(busy.out).toMatch(/host gate refused promote: apt is running now \(apt-daily-upgrade\.service\)/);
    same();
    // The releases record the migration head of the revision they were built from.
    expect(JSON.parse(readFileSync(join(root, 'releases', ids[0], 'release.json'), 'utf8')).migrationHead).toBe('001_init.sql');
    expect(JSON.parse(readFileSync(join(root, 'releases', ids[1], 'release.json'), 'utf8')).migrationHead).toBe('002_more.sql');
    // A PROVEN mismatch (the operator read ledger head 003; the target was built at 002) is refused ...
    const ahead = await tool('rollback', '--to', ids[1], ...att(), '--ledger-head', '003_later.sql');
    expect(ahead.code).toBe(1);
    expect(ahead.out).toMatch(/the database is 1 migration\(s\) ahead of the target \(003_later\.sql applied, target built at 002_more\.sql\)/);
    same();
    // ... and only an acknowledgement that names that ledger head passes.
    const wrongAck = await tool('rollback', '--to', ids[1], ...att(), '--ledger-head', '003_later.sql', '--accept-schema-ahead', '002_more.sql');
    expect(wrongAck.code).toBe(1);
    same();
    // AFLDB-ISSUE-351: names, not numbers. The same number under another name, or a database behind the target, is refused
    // whatever acknowledgement is given; the links never move.
    const diverged = await tool('rollback', '--to', ids[1], ...att(), '--ledger-head', '002_other.sql', '--accept-schema-ahead', '002_other.sql');
    expect(diverged.code).toBe(1);
    expect(diverged.out).toMatch(/share number 2 but not the name: the database and the target diverged; no acknowledgement accepts this/);
    same();
    const behind = await tool('rollback', '--to', ids[1], ...att(), '--ledger-head', '001_init.sql', '--accept-schema-ahead', '001_init.sql');
    expect(behind.code).toBe(1);
    expect(behind.out).toMatch(/the target expects 1 migration\(s\) the database has not applied .*--accept-schema-ahead does not apply/);
    same();
    const accepted = await tool('rollback', '--to', ids[1], ...att(), '--ledger-head', '003_later.sql', '--accept-schema-ahead', '003_later.sql');
    expect(accepted.code, accepted.out).toBe(0);
    expect(readReleaseLink(root, 'current')).toBe(ids[1]);
    // Database down: no ledger head. Rollback is not blocked; it says nothing was checked and records that.
    const back = await tool('rollback', '--to', ids[0], ...att());
    expect(back.code, back.out).toBe(0);
    expect(back.out).toMatch(/ledger: database ledger head not supplied \(--ledger-head\): compatibility NOT checked/);
    same();
    const rollbacks = readFileSync(join(root, 'events.log'), 'utf8').split('\n').filter((l) => l.includes('"op":"rollback"'));
    expect(JSON.parse(rollbacks[rollbacks.length - 1])).toMatchObject({ attended: true, ledger: 'not-checked', ledgerHead: null });
    expect(JSON.parse(rollbacks[rollbacks.length - 2])).toMatchObject({ ledger: 'accepted', ledgerHead: '003_later.sql', targetMigrationHead: '002_more.sql' });
  }, 60_000);

  it('ISSUE-351: status --expect fails a restart that coincides with an apt run, and names the owner\'s way past it', async () => {
    const unitState = (invocationId: string, activeEnterMs: number) => JSON.stringify({
      aptActive: [], aptProcesses: [], nextAptUpgradeMs: Date.now() + 20 * 3_600_000, rebootRequired: { present: false, pkgs: [] },
      needrestartHold: { afldb: true, postgresql: true },
      units: { afldb: { activeState: 'active', mainPid: 1, invocationId, nRestarts: 0, activeEnterMs } },
    });
    const pad = (n: number) => String(n).padStart(2, '0');
    const stamp = (ms: number) => {
      const d = new Date(ms);
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}  ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    };
    const t = Date.now();
    writeFileSync(join(base, 'host-state-before.json'), unitState('AAAA', t - 3_600_000));
    writeFileSync(join(base, 'host-state-after.json'), unitState('BBBB', t));
    writeFileSync(join(base, 'apt-history.log'), [
      `Start-Date: ${stamp(t - 20_000)}`, 'Commandline: /usr/bin/unattended-upgrade', `End-Date: ${stamp(t - 5_000)}`, '',
    ].join('\n'));
    // Open an attended window with the service identity recorded (matching ledger head: no acknowledgement needed).
    const opened = await tool('rollback', '--to', ids[1], '--attended', '--host-state', join(base, 'host-state-before.json'), '--ledger-head', '002_more.sql');
    expect(opened.code, opened.out).toBe(0);
    const audit = (...extra: string[]) => tool('status', '--expect', ids[1], '--host-state', join(base, 'host-state-after.json'),
      '--apt-history', join(base, 'apt-history.log'), ...extra, ...live());
    const unattended = await audit();
    expect(unattended.code).toBe(1);
    expect(unattended.out).toMatch(/activation restarted since rollback \(InvocationID AAAA -> BBBB\)/);
    expect(unattended.out).toMatch(/unattended-upgrade signature, so this may not be your attended restart/);
    const confirmed = await audit('--confirm-attended-restart');
    expect(confirmed.out).toMatch(/activation restarted since rollback/);
    expect(confirmed.out).not.toMatch(/unattended-upgrade signature/);
    // ISSUE-366 §5: the confirmation bound to this restart's InvocationID passes exactly as the unbound flag does ...
    const bound = await audit('--confirm-restart-invocation', 'BBBB');
    expect(bound.out).toMatch(/owner-attested restart: InvocationID BBBB/);
    expect(bound.out).not.toMatch(/unattended-upgrade signature/);
    expect(bound.code, bound.out).toBe(confirmed.code);
    if (bound.code === 0) {
      const passes = readFileSync(join(root, 'events.log'), 'utf8').split('\n').filter((l) => l.includes('"op":"status-pass"'));
      expect(JSON.parse(passes[passes.length - 1])).toMatchObject({ invocationId: 'BBBB', restartConfirmation: { invocationId: 'BBBB' } });
    }
    // ... one naming any other restart fails, even after that PASS ...
    const other = await audit('--confirm-restart-invocation', 'AAAA');
    expect(other.code).toBe(1);
    expect(other.out).toMatch(/names InvocationID AAAA, but the service is now InvocationID BBBB/);
    // ... and it is accepted only on a live status --expect, with a well-formed InvocationID.
    const noExpect = await tool('status', '--host-state', join(base, 'host-state-after.json'), '--confirm-restart-invocation', 'BBBB', ...live());
    expect(noExpect.code).not.toBe(0);
    expect(noExpect.out).toMatch(/REFUSED: --confirm-restart-invocation applies only to a live status --expect/);
    const malformed = await audit('--confirm-restart-invocation', 'BB;BB');
    expect(malformed.code).not.toBe(0);
    expect(malformed.out).toMatch(/REFUSED: --confirm-restart-invocation needs the InvocationID/);
    // Restore the previous order (current ids[0], previous ids[1]) for the tests that follow.
    const restored = await tool('rollback', '--to', ids[0], ...att());
    expect(restored.code, restored.out).toBe(0);
    expect(readReleaseLink(root, 'current')).toBe(ids[0]);
    expect(readReleaseLink(root, 'previous')).toBe(ids[1]);
  }, 60_000);

  it('review finding 6: promote --not-after moves no link after the deadline, even when it passes during validation; rollback has no deadline', async () => {
    const snap = () => [readlinkSync(join(root, 'current')), readlinkSync(join(root, 'previous')), readFileSync(join(root, 'events.log'), 'hex')].join('|');
    const before = snap();
    expect(before.startsWith(`releases/${ids[0]}|releases/${ids[1]}|`)).toBe(true);
    const clear = join(base, 'host-state-clear.json');
    const nowS = Math.floor(Date.now() / 1000);
    // A malformed value is refused before anything is read; nothing changes.
    for (const bad of ['soon', '12345', `${nowS}.5`, `${nowS}0`]) {
      const run = await tool('promote', ids[1], ...att(), ...live(), '--not-after', bad);
      expect(run.code, run.out).toBe(1);
      expect(run.out).toMatch(/REFUSED: --not-after must be an epoch time in whole seconds .* Nothing was changed\./);
      expect(snap()).toBe(before);
    }
    // Through the CLI on the real clock: a deadline already past is refused, links and events.log byte-identical.
    const past = await tool('promote', ids[1], ...att(), ...live(), '--not-after', String(nowS - 1));
    expect(past.code, past.out).toBe(1);
    expect(past.out).toMatch(/REFUSED: promotion deadline passed \(before validation\): --not-after \d{10} .*No link was switched and events\.log was not written\. Nothing was changed\./);
    expect(snap()).toBe(before);
    // host-gate (read-only) proves the tool enforces the deadline: one exact line when it has not passed, a refusal when it has.
    const proof = await tool('host-gate', '--host-state', clear, '--not-after', String(nowS + 3600));
    expect(proof.code, proof.out).toBe(0);
    expect(proof.out.split('\n')).toContain(`release: ${deadlineEnforcedLine(nowS + 3600)}`);
    expect(proof.out).toMatch(/HOST GATE PASS/);
    const lateGate = await tool('host-gate', '--host-state', clear, '--not-after', String(nowS - 1));
    expect(lateGate.code, lateGate.out).toBe(1);
    expect(lateGate.out).toMatch(/release: REFUSE promotion deadline passed: --not-after \d{10} /);
    expect(lateGate.out).toMatch(/HOST GATE REFUSED/);
    expect(lateGate.out).not.toMatch(/DEADLINE ENFORCED/);
    const badGate = await tool('host-gate', '--host-state', clear, '--not-after', 'soon');
    expect(badGate.code, badGate.out).toBe(1);
    expect(badGate.out).toMatch(/REFUSED: --not-after must be an epoch time/);
    const plainGate = await tool('host-gate', '--host-state', clear);
    expect(plainGate.code, plainGate.out).toBe(0);
    expect(plainGate.out).not.toMatch(/DEADLINE/);
    const rollbackGate = await tool('host-gate', '--mode', 'rollback', '--host-state', clear, '--not-after', String(nowS - 1));
    expect(rollbackGate.code, rollbackGate.out).toBe(0);
    expect(snap()).toBe(before);

    // Injected clock, in process: the same command function the CLI runs, with the deadline of the 24 Nov packet.
    const deadline = 1795480200;
    const opts = parseArgs(['promote', ids[1], ...att(), ...live(), '--root', root, '--not-after', String(deadline)]).opts;
    const clock = (...values: number[]) => { let i = 0; return () => values[Math.min(i++, values.length - 1)]; };
    // 1 ms late at the first check.
    await expect(cmdPromote(opts, ids[1], clock(deadline * 1000 + 1))).rejects.toThrow(/promotion deadline passed \(before validation\)/);
    expect(snap()).toBe(before);
    // In time at the first check (the deadline instant itself), 1 ms late once validation has finished: no link moves.
    const expired = await cmdPromote(opts, ids[1], clock(deadline * 1000, deadline * 1000 + 1)).then(() => null, (error: unknown) => error);
    expect(expired).toBeInstanceOf(Refusal);
    expect((expired as Error).message).toBe('promotion deadline passed (after validation, immediately before the link switch): --not-after 1795480200 '
      + '(2026-11-24T00:30:00.000Z), now 2026-11-24T00:30:00.001Z. No link was switched and events.log was not written. Nothing was changed.');
    expect(snap()).toBe(before);
    expect(existsSync(join(root, 'links.lock'))).toBe(false);
    // Exactly at the deadline instant at both checks: permitted. The event records the deadline it ran under.
    expect(await cmdPromote(opts, ids[1], clock(deadline * 1000))).toBe(0);
    expect(readReleaseLink(root, 'current')).toBe(ids[1]);
    expect(readReleaseLink(root, 'previous')).toBe(ids[0]);
    const events = () => readFileSync(join(root, 'events.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    expect(events().at(-1)).toMatchObject({ op: 'promote', id: ids[1], previous: ids[0], attended: true, notAfter: deadline });
    // Without the option nothing is recorded or checked: the promotions earlier in this file carry no notAfter.
    const earlier = events().filter((e) => e.op === 'promote').slice(0, -1);
    expect(earlier.length).toBeGreaterThan(0);
    for (const e of earlier) expect(e).not.toHaveProperty('notAfter');
    // A rollback is never subject to a deadline, even one long past, and it restores the order for the tests that follow.
    const back = await tool('rollback', '--to', ids[0], ...att(), '--not-after', String(nowS - 86_400));
    expect(back.code, back.out).toBe(0);
    expect(back.out).toMatch(/--not-after ignored: a rollback has no deadline/);
    expect(back.out).toMatch(/ROLLED BACK to /);
    expect(readReleaseLink(root, 'current')).toBe(ids[0]);
    expect(readReleaseLink(root, 'previous')).toBe(ids[1]);
  }, 60_000);

  it('R6 r12 (Astra release case 3): promote --access-hold runs only under the ACTIVE hold, holds its use lease to the end, and refuses when the hold ends at the final check', async () => {
    const snap = () => [readlinkSync(join(root, 'current')), readlinkSync(join(root, 'previous')), readFileSync(join(root, 'events.log'), 'hex')].join('|');
    const before = snap();
    expect(before.startsWith(`releases/${ids[0]}|releases/${ids[1]}|`)).toBe(true);
    // Injected paths: the same files the tool reads on production, owned here by this test's uid (streamanator has no sudo; the
    // uid-0 rule is exercised as root in the Phase 4 container scenarios). The hold's process is a real sleep.
    const acc = mkdtempSync(join(base, 'access-'));
    // ISSUE-378: tsc types the `access = ACCESS_PATHS` parameter as the frozen literal paths; these injected paths share its shape
    const P = { lease: join(acc, 'use.lock'), record: join(acc, 'hold'), epoch: join(acc, 'epoch'), bootId: join(acc, 'boot_id'),
      proc: '/proc', owner: process.getuid!(), flock: '/usr/bin/flock' } as unknown as typeof ACCESS_PATHS;
    const EP = 'e'.repeat(32); const EP2 = 'f'.repeat(32); const BOOT = 'b'.repeat(32); const HID = '0123456789abcdef';
    const put = (file: string, text: string, mode: number) => { writeFileSync(file, text); chmodSync(file, mode); };
    put(P.epoch, `${EP}\n`, 0o644); put(P.bootId, 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb\n', 0o444);
    const holder = spawn('sleep', ['600'], { stdio: 'ignore' });
    const startOf = (pid: number) => { const s = readFileSync(`/proc/${pid}/stat`, 'utf8'); return s.slice(s.lastIndexOf(')') + 2).split(' ')[19]; };
    const pst = startOf(holder.pid!);
    const rec = (state: string, id = HID) => put(P.record, `hold-id=${id} epoch=${EP} boot=${BOOT} pid=${holder.pid} pstart=${pst} state=${state} since=2026-11-29T00:00:00Z\n`, 0o644);
    const exclusiveBlocked = () => spawnSync('/usr/bin/flock', ['-x', '-n', P.lease, 'true']).status !== 0;
    const far = String(Math.floor(Date.now() / 1000) + 86_400);
    const opts = (hold: string) => parseArgs(['promote', ids[1], ...att(), ...live(), '--root', root, '--not-after', far, '--access-hold', hold]).opts;
    // now() is called before validation and again at the final check, inside the links lock, just before the renames: the hook
    // runs `at` there, which is exactly where Astra paused promotion and ended the hold
    const atFinal = (at: () => void) => { let i = 0; return () => { i += 1; if (i === 2) at(); return Date.now(); }; };
    const refusedWith = async (o: Record<string, unknown>, clock: () => number, re: RegExp, leaseFreeAfter = true) => {
      const error = await cmdPromote(o, ids[1], clock, P).then(() => null, (e: unknown) => e);
      expect(error).toBeInstanceOf(Refusal);
      expect((error as Error).message).toMatch(re);
      expect((error as Error).message).toMatch(/No link was switched and events\.log was not written\. Nothing was changed\.$/);
      expect(snap()).toBe(before);
      expect(existsSync(join(root, 'links.lock'))).toBe(false);
      if (leaseFreeAfter) expect(exclusiveBlocked()).toBe(false);   // the lease is released when promote returns
    };
    try {
      // no use lease on this boot (no hold has made one)
      await refusedWith(opts(HID), Date.now, /^access hold 0123456789abcdef \(taking the use lease\): .*use\.lock does not exist/);
      put(P.lease, '', 0o640);
      // the lease, but no hold record; then a hold record of another hold; then one that is already releasing
      await refusedWith(opts(HID), Date.now, /\(before validation\): no access hold record/);
      rec('active', 'fedcba9876543210');
      await refusedWith(opts(HID), Date.now, /\(before validation\): the hold on record is fedcba9876543210, not 0123456789abcdef/);
      rec('releasing');
      await refusedWith(opts(HID), Date.now, /\(before validation\): the hold is releasing/);
      // a lease held EXCLUSIVELY (an access change running, or a drained hold): refused before anything is read
      rec('active');
      // -o: flock itself keeps the lock and the command does not inherit it; the group is killed whole (a forked child that
      // inherited the locked descriptor would keep the lock after flock was killed)
      const ex = spawn('/usr/bin/flock', ['-o', '-x', P.lease, 'sleep', '600'], { stdio: 'ignore', detached: true });
      while (!exclusiveBlocked()) await new Promise((r) => setTimeout(r, 20));
      try { await refusedWith(opts(HID), Date.now, /\(taking the use lease\): the use lease .* is held exclusively/, false); }
      finally {
        const gone = new Promise((r) => ex.once('exit', r));
        process.kill(-ex.pid!, 'SIGKILL'); await gone;
        while (exclusiveBlocked()) await new Promise((r) => setTimeout(r, 20));
      }
      // Astra's EOF/TERM case: the hold is ended (its record marked releasing) while promotion is at its final check. While promote
      // runs, an exclusive lease (what the hold's release and every access change need) is refused; promotion then refuses.
      let heldAtFinal = false;
      await refusedWith(opts(HID), atFinal(() => { heldAtFinal = exclusiveBlocked(); rec('releasing'); }),
        /^access hold 0123456789abcdef \(after validation, immediately before the link switch\): the hold is releasing/);
      expect(heldAtFinal).toBe(true);
      // an access change recorded at the final check (only possible outside the supported paths): VOID
      rec('active');
      await refusedWith(opts(HID), atFinal(() => put(P.epoch, `${EP2}\n`, 0o644)),
        /\(after validation, immediately before the link switch\): the live access epoch is f{32}, not the hold's e{32}/);
      put(P.epoch, `${EP}\n`, 0o644);
      // a lease file or record that is group-writable is not trusted
      chmodSync(P.lease, 0o660);
      await refusedWith(opts(HID), Date.now, /\(taking the use lease\): .*writable by group or others/);
      chmodSync(P.lease, 0o640);
      // host-gate --access-hold: the one exact line while the hold is ACTIVE, a refusal otherwise (read-only, no lease taken)
      const clear = join(base, 'host-state-clear.json');
      const lines: string[] = [];
      const spy = vi.spyOn(console, 'log').mockImplementation((m: unknown) => { lines.push(String(m)); });
      const espy = vi.spyOn(console, 'error').mockImplementation((m: unknown) => { lines.push(String(m)); });
      try {
        expect(await cmdHostGate(parseArgs(['host-gate', '--host-state', clear, '--access-hold', HID]).opts, Date.now, P)).toBe(0);
        expect(lines.filter((l) => l === `release: ${accessHoldEnforcedLine(HID)}`)).toHaveLength(1);
        lines.length = 0; rec('releasing');
        expect(await cmdHostGate(parseArgs(['host-gate', '--host-state', clear, '--access-hold', HID]).opts, Date.now, P)).toBe(1);
        expect(lines.some((l) => l.includes('ENFORCED'))).toBe(false);
        expect(lines).toContain('release: HOST GATE REFUSED');
      } finally { spy.mockRestore(); espy.mockRestore(); }
      rec('active');
      expect(checkAccessHold(P, HID, 'probe')).toEqual({ holdId: HID, epoch: EP, boot: BOOT });
      // the hold's process is killed at the final check (kill -9: its record still says active): refused
      const doomed = spawn('sleep', ['600'], { stdio: 'ignore' }); const dpst = startOf(doomed.pid!);
      put(P.record, `hold-id=${HID} epoch=${EP} boot=${BOOT} pid=${doomed.pid} pstart=${dpst} state=active since=2026-11-29T00:00:00Z\n`, 0o644);
      await refusedWith(opts(HID), atFinal(() => {
        process.kill(doomed.pid!, 'SIGKILL');
        // until the kernel has ended it (a zombie, not yet reaped, counts as ended)
        for (let k = 0; k < 500; k += 1) { const s = (() => { try { return readFileSync(`/proc/${doomed.pid}/stat`, 'utf8'); } catch { return ''; } })(); if (!s || s.slice(s.lastIndexOf(')') + 2)[0] === 'Z') break; spawnSync('sleep', ['0.02']); }
      }), /\(after validation, immediately before the link switch\): the hold's process \d+ has ended/);
      // positive: the ACTIVE hold through both checks. At the final check the lease is held (an exclusive request fails), and the
      // promote event records the hold it ran under.
      rec('active');
      let blockedAtFinal = false;
      expect(await cmdPromote(opts(HID), ids[1], atFinal(() => { blockedAtFinal = exclusiveBlocked(); }), P)).toBe(0);
      expect(blockedAtFinal).toBe(true);
      expect(exclusiveBlocked()).toBe(false);
      expect(readReleaseLink(root, 'current')).toBe(ids[1]);
      expect(readReleaseLink(root, 'previous')).toBe(ids[0]);
      const last = JSON.parse(readFileSync(join(root, 'events.log'), 'utf8').trim().split('\n').at(-1)!);
      expect(last).toMatchObject({ op: 'promote', id: ids[1], previous: ids[0], accessHold: { holdId: HID, epoch: EP, boot: BOOT } });
      // rollback is never gated by the hold, and restores the order for the tests that follow
      rec('releasing');
      const back = await tool('rollback', '--to', ids[0], ...att(), '--access-hold', HID);
      expect(back.code, back.out).toBe(0);
      expect(back.out).toMatch(/--access-hold ignored: a rollback \(the emergency path\) is never gated by an access hold/);
      expect(readReleaseLink(root, 'current')).toBe(ids[0]);
      expect(readReleaseLink(root, 'previous')).toBe(ids[1]);
    } finally {
      holder.kill('SIGKILL');
    }
  }, 120_000);

  it('verify fails a tampered release and tolerates the server\'s ISR output', async () => {
    const isr = join(root, 'releases', ids[0], '.next', 'standalone', '.next', 'server', 'app', 'matches');
    mkdirSync(isr, { recursive: true });
    writeFileSync(join(isr, '1.html'), '<html></html>');
    const ok = await tool('verify', ids[0]);
    expect(ok.code, ok.out).toBe(0);
    expect(ok.out).toMatch(/server-output file\(s\) differ/);

    appendFileSync(join(root, 'releases', ids[1], '.next', 'standalone', 'server.js'), '\n// tampered\n');
    const bad = await tool('verify', ids[1]);
    expect(bad.code).toBe(1);
    expect(bad.out).toMatch(/changed 1 \[\.next\/standalone\/server\.js\]/);
    // A tampered rollback target is refused before any link moves.
    const rollback = await tool('rollback', ...att());
    expect(rollback.code).toBe(1);
    expect(readReleaseLink(root, 'current')).toBe(ids[0]);
  }, 60_000);

  it('adopt --from-manifest takes a settled regenerated ISR page live and refuses a changed code file', async () => {
    const { revision } = JSON.parse(readFileSync(join(root, 'releases', ids[0], 'release.json'), 'utf8'));
    const inPlace = join(checkout, '.next', 'standalone');
    cpSync(join(root, 'releases', ids[0], '.next', 'standalone'), inPlace, { recursive: true });
    const page = join(inPlace, '.next', 'server', 'app', 'matches', '2.html');
    writeFileSync(page, '<html>built</html>');
    const manifestFile = join(base, 'inplace.sha256');
    writeFileSync(manifestFile, formatManifest(hashTree(inPlace)).replace(/^([0-9a-f]{64}) {2}/gm, '$1  ./'));
    // The running server regenerates the page after the manifest was recorded.
    writeFileSync(page, '<html>regenerated</html>');
    const old = new Date(Date.now() - 60_000);
    utimesSync(page, old, old);
    const adopt = (adoptRoot: string) => new Promise<ToolRun>((res) => {
      const child = spawn(process.execPath, [RELEASE, 'adopt', '--checkout', checkout, '--revision', revision,
        '--afldb-env', 'production', '--from-manifest', manifestFile, '--root', adoptRoot], { stdio: ['ignore', 'pipe', 'pipe'] });
      let out = '';
      child.stdout!.on('data', (d) => { out += d; });
      child.stderr!.on('data', (d) => { out += d; });
      child.on('exit', (code, signal) => res({ code, signal, out }));
    });
    try {
      const good = await adopt(join(base, 'adopt-ok'));
      expect(good.code, good.out).toBe(0);
      expect(good.out).toMatch(/1 regenerated ISR file/);
      const adopted = readReleaseLink(join(base, 'adopt-ok'), 'current')!;
      const info = JSON.parse(readFileSync(join(base, 'adopt-ok', 'releases', adopted, 'release.json'), 'utf8'));
      expect(info.adoptedServerOutput).toEqual(['.next/server/app/matches/2.html']);
      expect(readFileSync(join(base, 'adopt-ok', 'releases', adopted, '.next', 'standalone', '.next', 'server', 'app', 'matches', '2.html'), 'utf8'))
        .toBe('<html>regenerated</html>');

      appendFileSync(join(inPlace, 'server.js'), '\n// changed after the manifest\n');
      const bad = await adopt(join(base, 'adopt-bad'));
      expect(bad.code).toBe(1);
      expect(bad.out).toMatch(/server\.js differs from the recorded manifest/);
      expect(existsSync(join(base, 'adopt-bad', 'current'))).toBe(false);
    } finally {
      rmSync(join(checkout, '.next'), { recursive: true, force: true });
    }
  }, 60_000);

  it('finds a symlink that leaves the release, and accepts one that stays inside', () => {
    const dir = mkdtempSync(join(tmpdir(), 'afldb-329-sym-'));
    try {
      mkdirSync(join(dir, 'a', 'b'), { recursive: true });
      writeFileSync(join(dir, 'a', 'f'), 'x');
      symlinkSync('../f', join(dir, 'a', 'b', 'inside'));
      expect(linksOutside(dir)).toEqual([]);
      symlinkSync('/etc/hostname', join(dir, 'a', 'out'));
      symlinkSync('../../..', join(dir, 'a', 'b', 'up'));
      expect(linksOutside(dir).sort()).toEqual(['a/b/up -> ../../..', 'a/out -> /etc/hostname']);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('switches a link by rename and refuses a link that points outside releases/', () => {
    const dir = mkdtempSync(join(tmpdir(), 'afldb-329-link-'));
    try {
      switchLink(dir, 'current', 'releases/aaaaaaaaaaaa-B1');
      switchLink(dir, 'current', 'releases/aaaaaaaaaaaa-B2');
      expect(readReleaseLink(dir, 'current')).toBe('aaaaaaaaaaaa-B2');
      expect(readdirSync(dir)).toEqual(['current']);
      switchLink(dir, 'previous', '/etc');
      expect(() => readReleaseLink(dir, 'previous')).toThrow(/not releases/);
      expect(readReleaseLink(dir, 'absent')).toBeNull();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  // Last in this block on purpose: it adds a release and moves `current` away and back.
  it('ISSUE-388: build records the design and refuses env-unready; a design change needs a witnessed `/` in the smoke and --accept-site-design at promote', async () => {
    const releasesBefore = readdirSync(join(root, 'releases')).sort();
    const start = readReleaseLink(root, 'current')!;
    expect(start).toBe(ids[0]);
    const info = (id: string) => JSON.parse(readFileSync(join(root, 'releases', id, 'release.json'), 'utf8'));
    // A revision with no resolver record (the fixture's, like any built before 388) is recorded as classic, source "none".
    expect(info(ids[0]).siteDesign).toEqual({ design: 'classic', source: 'none' });
    const before = await tool('status', '--no-live');
    expect(before.out).toMatch(/design {3}classic \(source none\)/);

    // env-unready is refused after the build and nothing is published.
    writeFileSync(join(checkout, 'SITE_DESIGN'), JSON.stringify({ design: 'stats-desk', source: 'env-unready', readAt: 'x' }));
    const unready = await build(commit('good', 'green')).done;
    expect(unready.code, unready.out).toBe(1);
    expect(unready.out).toMatch(/env-unready.*never released/);
    expect(readdirSync(join(root, 'releases')).sort()).toEqual(releasesBefore);

    // A design the serving release does not have: the smoke must witness it on `/` (the fixture server does, from design.txt).
    writeFileSync(join(checkout, 'SITE_DESIGN'), JSON.stringify({ design: 'stats-desk', source: 'env', readAt: 'x' }));
    const built = await build(commit('good', 'amber')).done;
    expect(built.code, built.out).toBe(0);
    const id = /RELEASE READY (\S+)/.exec(built.out)![1];
    ids.push(id);
    expect(built.out).toMatch(/site design baked: stats-desk \(source env\)/);
    expect(built.out).toMatch(/RELEASE READY \S+ .*site design stats-desk \(env\)/);
    expect(built.out).toMatch(/site design classic -> stats-desk/);
    expect(info(id).siteDesign).toEqual({ design: 'stats-desk', source: 'env' });
    expect(info(id).smoke.siteDesign).toMatchObject({ design: 'stats-desk', from: 'classic', witnessed: true, cache: 'HIT' });

    // promote refuses the unaccepted change and writes nothing.
    const eventsBefore = readFileSync(join(root, 'events.log'), 'hex');
    const promote = (...extra: string[]) => tool('promote', id, ...att(), '--no-live', ...extra);
    for (const extra of [[], ['--accept-site-design', 'club-archive'], ['--accept-site-design', 'neon']]) {
      const refused = await promote(...extra);
      expect(refused.code, refused.out).toBe(1);
      expect(readReleaseLink(root, 'current')).toBe(start);
      expect(readFileSync(join(root, 'events.log'), 'hex')).toBe(eventsBefore);
    }
    const noAccept = await promote();
    expect(noAccept.out).toMatch(/site design: serving classic \(none\), candidate stats-desk \(env\)/);
    expect(noAccept.out).toMatch(/would change classic \(none\) -> stats-desk \(env\)/);
    expect(noAccept.out).toMatch(/--accept-site-design stats-desk/);
    expect(noAccept.out).toMatch(/AFLDB_SITE_DESIGN=classic/);

    const accepted = await promote('--accept-site-design', 'stats-desk');
    expect(accepted.code, accepted.out).toBe(0);
    expect(accepted.out).toMatch(/site design change ACCEPTED: classic \(none\) -> stats-desk \(env\)/);
    expect(readReleaseLink(root, 'current')).toBe(id);
    const promoted = readFileSync(join(root, 'events.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((e) => e.op === 'promote').at(-1);
    expect(promoted).toMatchObject({ id, siteDesign: { from: 'classic', to: 'stats-desk', changed: true } });
    const during = await tool('status', '--no-live');
    expect(during.out).toMatch(/design {3}stats-desk \(source env\)/);

    // Restore the serving release (the emergency path is never gated by a design change, but it says what changed).
    const back = await tool('rollback', '--to', start, ...att());
    expect(back.code, back.out).toBe(0);
    expect(back.out).toMatch(/site design: stats-desk -> classic; after the restart run site-design-check --expect classic/);
    expect(readReleaseLink(root, 'current')).toBe(start);

    // adopt records classic, source "adopted", unless --site-design says otherwise; an unknown design is refused.
    const adoptRoot = join(base, 'adopt-design');
    const inPlace = join(checkout, '.next', 'standalone');
    cpSync(join(root, 'releases', ids[0], '.next', 'standalone'), inPlace, { recursive: true });
    try {
      const adoptInto = (into: string, ...extra: string[]) => new Promise<ToolRun>((res) => {
        const child = spawn(process.execPath, [RELEASE, 'adopt', '--checkout', checkout, '--revision', revs.good1, '--afldb-env', 'production',
          '--root', into, ...extra], { stdio: ['ignore', 'pipe', 'pipe'] });
        let out = '';
        child.stdout!.on('data', (d) => { out += d; });
        child.stderr!.on('data', (d) => { out += d; });
        child.on('exit', (code, signal) => res({ code, signal, out }));
      });
      const adopt = (...extra: string[]) => adoptInto(adoptRoot, ...extra);
      const bad = await adopt('--site-design', 'neon');
      expect(bad.code).toBe(1);
      expect(bad.out).toMatch(/--site-design must be one of/);
      expect(existsSync(adoptRoot)).toBe(false);
      const ok = await adopt();
      expect(ok.code, ok.out).toBe(0);
      const adopted = readReleaseLink(adoptRoot, 'current')!;
      expect(JSON.parse(readFileSync(join(adoptRoot, 'releases', adopted, 'release.json'), 'utf8')).siteDesign).toEqual({ design: 'classic', source: 'adopted' });

      // PR #41 review: a checkout with a resolver record (written before `next build`, so older than BUILD_ID) is adopted
      // with that record's design and source; a disagreeing --site-design and env-unready are refused, creating nothing.
      const recordFile = join(checkout, 'site-design.build.json');
      const setRecord = (value: object) => {
        writeFileSync(recordFile, JSON.stringify({ ...value, readAt: 'x' }));
        utimesSync(recordFile, 1_000_000, 1_000_000);
        utimesSync(join(inPlace, '.next', 'BUILD_ID'), 2_000_000, 2_000_000);
      };
      setRecord({ design: 'stats-desk', source: 'env' });
      const disagree = await adoptInto(join(base, 'adopt-disagree'), '--site-design', 'classic');
      expect(disagree.code, disagree.out).toBe(1);
      expect(disagree.out).toMatch(/--site-design classic disagrees with site-design\.build\.json, which records stats-desk \(env\)/);
      expect(existsSync(join(base, 'adopt-disagree'))).toBe(false);
      const recorded = await adoptInto(join(base, 'adopt-record'));
      expect(recorded.code, recorded.out).toBe(0);
      const recordedId = readReleaseLink(join(base, 'adopt-record'), 'current')!;
      expect(JSON.parse(readFileSync(join(base, 'adopt-record', 'releases', recordedId, 'release.json'), 'utf8')).siteDesign)
        .toEqual({ design: 'stats-desk', source: 'env' });
      setRecord({ design: 'stats-desk', source: 'env-unready' });
      const unreadyAdopt = await adoptInto(join(base, 'adopt-unready'), '--site-design', 'stats-desk');
      expect(unreadyAdopt.code, unreadyAdopt.out).toBe(1);
      expect(unreadyAdopt.out).toMatch(/env-unready.*never released/);
      expect(existsSync(join(base, 'adopt-unready'))).toBe(false);
    } finally {
      rmSync(join(checkout, '.next'), { recursive: true, force: true });
      rmSync(join(checkout, 'site-design.build.json'), { force: true });
    }
  }, 240_000);
});

/**
 * AFLDB-ISSUE-330 maintenance — the maintained post-install checker (deploy/post-install-check.sh).
 *
 * At ISSUE-329 B2 the frozen package's checker failed on the public previous-BUILD_ID 404 because
 * Cloudflare answered that immutable asset from cache (HIT) while the origin answered 404. The
 * maintained checker proves the previous build absent at the origin (loopback and a cache-busted
 * public request), reports an old public cache HIT separately, and still fails on genuine origin,
 * identity and asset errors. Each case runs the real script against stub curl, systemctl,
 * journalctl and node.
 */
const checkerBash = (() => {
  const r = spawnSync('bash', ['-c', 'command -v awk sha256sum >/dev/null && stat -c %s /dev/null >/dev/null'], { encoding: 'utf8' });
  return r.status === 0;
})();

// ---------------------------------------------------------------------------- AFLDB-ISSUE-446

/**
 * AFLDB-ISSUE-446 — a stopping primary took its workers' exit code 143 for a crash and forked replacements, so the old
 * release answered again inside a restart. The REAL server-cluster.mjs supervises a stub that ends as Next's own handler does
 * (close, then exit 143 or 130). Linux only: Windows has no signals to deliver.
 */
describe.runIf(linux)('AFLDB-ISSUE-446 — a stopping cluster forks nothing; a crashed worker is still replaced', () => {
  const STUB = `
    import http from 'node:http';
    const mode = process.env.STUB_MODE ?? '';
    console.log('[stub] up ' + process.pid + ' ordinal ' + process.env.AFLDB_WORKER_ID);
    if (mode === 'crash-at-boot') process.exit(1);
    if (mode === 'slow-boot') await new Promise((r) => setTimeout(r, 10_000));
    const server = http.createServer((req, res) => {
      if (req.url === '/slow') { console.log('[stub] slow'); setTimeout(() => res.end('slow ' + process.pid), 1500); }
      else if (req.url === '/slower') { console.log('[stub] busy ' + process.pid); setTimeout(() => res.end('slower'), 3000); }
      else if (req.url === '/big') { console.log('[stub] big'); setTimeout(() => res.end(Buffer.alloc(8 * 1024 * 1024)), 700); }
      else if (req.url === '/quick') setTimeout(() => res.end('quick'), 10); else res.end(String(process.pid));
    });
    server.listen(Number(process.env.PORT), '127.0.0.1', () => console.log('[stub] listening ' + process.pid));
    const end = (code) => () => { if (mode === 'block') for (;;); if (mode !== 'ignore') server.close(() => process.exit(code)); };
    process.on('SIGTERM', end(143));
    process.on('SIGINT', end(130));
  `;
  const started: { child: ChildProcess; dir: string }[] = [];
  afterAll(() => {
    for (const { child, dir } of started) {
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
      rmSync(dir, { recursive: true, force: true });
    }
  });

  async function cluster(workers: number, mode = '') {
    const { createServer: tcp } = await import('node:net');
    const port = await new Promise<number>((done) => {
      const s = tcp();
      s.listen(0, '127.0.0.1', () => { const p = (s.address() as { port: number }).port; s.close(() => done(p)); });
    });
    const dir = mkdtempSync(join(tmpdir(), 'afldb-446-'));
    mkdirSync(join(dir, 'deploy'));
    mkdirSync(join(dir, '.next', 'standalone'), { recursive: true });
    copyFileSync(join(REPO, 'deploy', 'server-cluster.mjs'), join(dir, 'deploy', 'server-cluster.mjs'));
    writeFileSync(join(dir, '.next', 'standalone', 'package.json'), '{"type":"module"}');
    writeFileSync(join(dir, '.next', 'standalone', 'server.js'), STUB);
    const child = spawn(process.execPath, ['deploy/server-cluster.mjs'], {
      cwd: dir, stdio: ['ignore', 'pipe', 'pipe'],
      env: { PATH: process.env.PATH, PORT: String(port), AFLDB_WORKERS: String(workers), STUB_MODE: mode } as unknown as NodeJS.ProcessEnv,
    });
    started.push({ child, dir });
    let out = '';
    child.stdout!.on('data', (d) => { out += d; });
    child.stderr!.on('data', (d) => { out += d; });
    const exited = new Promise<{ code: number | null; signal: string | null; at: number }>((done) => {
      child.once('close', (code, signal) => done({ code, signal, at: Date.now() }));
    });
    const until = async (what: string, ok: () => boolean, ms = 15_000) => {
      const deadline = Date.now() + ms;
      while (!ok()) {
        if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}: ${out}`);
        await new Promise((r) => setTimeout(r, 10));
      }
    };
    const count = (text: string) => out.split(text).length - 1;
    const pids = () => [...out.matchAll(/\[stub\] listening (\d+)/g)].map((m) => Number(m[1]));
    const ordinalOf = (pid: number) => new RegExp(`up ${pid} ordinal (\\d+)`).exec(out)?.[1];
    // Its own connection each time: a kept-alive one would not show whether the port is open.
    const ask = async (path = '/') => (await fetch(`http://127.0.0.1:${port}${path}`, { headers: { connection: 'close' } })).text();
    if (mode === 'slow-boot') await until('every worker to be started', () => count('[stub] up ') === workers);
    else if (mode !== 'crash-at-boot') await until('every worker', () => pids().length === workers);
    return { port, child, exited, until, count, pids, ordinalOf, ask, out: () => out, forks: () => count('[stub] up ') };
  }

  it.each([['SIGTERM'], ['SIGINT']] as const)('%s: no replacement, status 0, and the primary leaves with its last worker', async (signal) => {
    const c = await cluster(4);
    const at = Date.now();
    c.child.kill(signal);
    const end = await c.exited;
    expect(end).toMatchObject({ code: 0, signal: null });
    expect(end.at - at).toBeLessThan(2500); // it used to wait 5 s, with replacements serving
    expect(c.forks()).toBe(4);
    expect(c.out()).not.toContain('restarting in');
    expect(c.out()).toContain('[afldb] all workers stopped');
    await expect(c.ask()).rejects.toThrow();
  }, 30_000);

  it('repeated signals: one stop; a request in progress is answered, a new connection is refused', async () => {
    const c = await cluster(2);
    const slow = c.ask('/slow');
    await c.until('the slow request', () => c.count('[stub] slow') === 1);
    c.child.kill('SIGTERM');
    await c.until('the stop', () => c.count('SIGTERM received, stopping workers') === 1);
    c.child.kill('SIGTERM');
    c.child.kill('SIGINT');
    await c.until('the repeats', () => c.count('received, already stopping') === 2);
    expect(await slow).toMatch(/^slow \d+$/);
    await expect(c.ask()).rejects.toThrow();
    expect(await c.exited).toMatchObject({ code: 0, signal: null });
    expect(c.count('stopping workers')).toBe(1);
    expect(c.forks()).toBe(2);
  }, 30_000);

  it('a kept-alive connection in use does not keep the old release answering until the bound', async () => {
    const c = await cluster(2);
    const { Agent, get } = await import('node:http');
    const agents = [new Agent({ keepAlive: true, maxSockets: 1 }), new Agent({ keepAlive: true, maxSockets: 1 })];
    const via = (agent: InstanceType<typeof Agent>, path: string) => new Promise<{ body: string; connection?: string }>((done, fail) => {
      get({ host: '127.0.0.1', port: c.port, path, agent }, (res) => {
        let body = ''; res.on('data', (d) => { body += d; }); res.on('end', () => done({ body, connection: res.headers.connection })); res.on('error', fail);
      }).on('error', fail);
    });
    // One connection is never idle (a proxy under load); the other falls idle only after the stop has begun.
    const answers: { at: number; connection?: string }[] = [];
    let busy = true;
    const loop = (async () => { while (busy) { try { answers.push({ ...(await via(agents[0], '/quick')), at: Date.now() }); } catch { busy = false; } } })();
    await c.until('traffic', () => answers.length > 20);
    const slow = via(agents[1], '/slow');
    await c.until('the slow request', () => c.count('[stub] slow') === 1);
    const at = Date.now();
    c.child.kill('SIGTERM');
    const end = await c.exited;
    busy = false;
    await loop;
    expect((await slow).body).toMatch(/^slow /);
    expect(end).toMatchObject({ code: 0, signal: null });
    expect(end.at - at).toBeLessThan(3000); // the slow answer takes 1.5 s; the bound is 5 s
    expect(answers.filter((a) => a.at > at + 500)).toEqual([]);
    expect(answers[0].connection).toBe('keep-alive');
    expect(c.forks()).toBe(2);
    for (const agent of agents) agent.destroy();
  }, 30_000);

  it('a connection opened before the stop and first used after it gets one answer, from a worker that had served nothing', async () => {
    const c = await cluster(1);
    const { connect } = await import('node:net');
    const socket = connect(c.port, '127.0.0.1');
    await new Promise((r) => socket.once('connect', r));
    await new Promise((r) => setTimeout(r, 200)); // the primary hands it to the worker
    const at = Date.now();
    c.child.kill('SIGTERM');
    await c.until('the stop', () => c.count('stopping workers') === 1);
    await new Promise((r) => setTimeout(r, 200));
    let got = '';
    const closed = new Promise((r) => socket.once('close', r));
    socket.on('error', () => {});
    socket.on('data', (d) => { got += d; socket.write('GET / HTTP/1.1\r\nHost: x\r\n\r\n'); });
    socket.write('GET / HTTP/1.1\r\nHost: x\r\n\r\n');
    const end = await c.exited;
    await closed;
    expect(end).toMatchObject({ code: 0, signal: null });
    expect(end.at - at).toBeLessThan(2500);
    expect(got.split('HTTP/1.1 200').length - 1).toBe(1);
    expect(got).toMatch(/connection: close/i);
  }, 30_000);

  it('a large response to a slow reader is sent whole when it ends during the stop', async () => {
    const c = await cluster(1);
    const { Agent, get } = await import('node:http');
    const agent = new Agent({ keepAlive: true });
    const size = new Promise<number>((done, fail) => {
      get({ host: '127.0.0.1', port: c.port, path: '/big', agent }, (res) => {
        let n = 0;
        res.on('data', (d: Buffer) => { n += d.length; });
        res.on('end', () => done(n));
        res.on('error', () => done(n));
        res.pause();
        setTimeout(() => res.resume(), 1500);
      }).on('error', fail);
    });
    await c.until('the big request', () => c.count('[stub] big') === 1);
    c.child.kill('SIGTERM');
    expect(await size).toBe(8 * 1024 * 1024);
    expect(await c.exited).toMatchObject({ code: 0, signal: null });
    agent.destroy();
  }, 30_000);

  it('a waiting replacement is cancelled by the stop, also while another worker is still busy past the back-off', async () => {
    const c = await cluster(2);
    const busy = c.ask('/slower');
    await c.until('the busy worker', () => c.count('[stub] busy') === 1);
    const busyPid = Number(/\[stub\] busy (\d+)/.exec(c.out())![1]);
    process.kill(c.pids().find((pid) => pid !== busyPid)!, 'SIGKILL');
    await c.until('the back-off', () => c.out().includes('restarting in 1000ms'));
    const at = Date.now();
    c.child.kill('SIGTERM');
    expect(await busy).toBe('slower');
    const end = await c.exited;
    expect(end).toMatchObject({ code: 0, signal: null });
    expect(end.at - at).toBeGreaterThan(1500); // the replacement was due after 1 s
    expect(c.forks()).toBe(2);
  }, 30_000);

  it('a worker with a blocked event loop does not outlive the primary', async () => {
    const c = await cluster(2, 'block');
    const alive = () => c.pids().filter((pid) => existsSync(`/proc/${pid}`));
    try {
      const gone = new Promise<number | null>((r) => { c.child.once('exit', (code) => r(code)); }); // `close` would wait for an orphan
      c.child.kill('SIGTERM');
      expect(await gone).toBe(0);
      await new Promise((r) => setTimeout(r, 500));
      expect(alive()).toEqual([]);
    } finally {
      for (const pid of alive()) process.kill(pid, 'SIGKILL');
    }
  }, 30_000);

  it('a stop during a worker boot is not ignored', async () => {
    const c = await cluster(2, 'slow-boot');
    const at = Date.now();
    c.child.kill('SIGTERM');
    const end = await c.exited;
    expect(end).toMatchObject({ code: 0, signal: null });
    expect(end.at - at).toBeLessThan(2500);
    expect(c.pids()).toEqual([]);
    expect(c.forks()).toBe(2);
  }, 30_000);

  it('a worker that ignores the signal is killed after the old 5 s wait, and none is forked', async () => {
    const c = await cluster(2, 'ignore');
    const at = Date.now();
    c.child.kill('SIGTERM');
    const end = await c.exited;
    expect(end).toMatchObject({ code: 0, signal: null });
    expect(end.at - at).toBeGreaterThanOrEqual(4900);
    expect(end.at - at).toBeLessThan(7000);
    expect(c.out()).toContain('2 worker(s) still running after 5000ms; killing them');
    expect(c.forks()).toBe(2);
    for (const pid of c.pids()) expect(existsSync(`/proc/${pid}`)).toBe(false);
  }, 30_000);

  it('a worker that crashes during the stop is not replaced', async () => {
    const c = await cluster(2, 'ignore');
    c.child.kill('SIGTERM');
    await c.until('the stop', () => c.count('stopping workers') === 1);
    const at = Date.now();
    for (const pid of c.pids()) process.kill(pid, 'SIGKILL');
    expect(await c.exited).toMatchObject({ code: 0, signal: null });
    expect(Date.now() - at).toBeLessThan(2500);
    expect(c.forks()).toBe(2);
    expect(c.out()).not.toContain('restarting in');
  }, 30_000);

  it('while serving, any worker exit is replaced with back-off under the same ordinal; a stop cancels a waiting replacement', async () => {
    const c = await cluster(2);
    const [first, second] = c.pids();
    process.kill(first, 'SIGKILL');
    await c.until('the first replacement', () => c.pids().length === 3);
    expect(c.out()).toContain(`worker ${first} (id ${c.ordinalOf(first)}) exited (SIGKILL); restarting in 1000ms`);
    expect(c.ordinalOf(c.pids()[2])).toBe(c.ordinalOf(first));
    process.kill(second, 'SIGTERM'); // to the worker alone: not a stop of the cluster
    await c.until('the second replacement', () => c.pids().length === 4);
    expect(c.out()).toContain(`worker ${second} (id ${c.ordinalOf(second)}) exited (143); restarting in 2000ms`);
    expect(await c.ask()).toMatch(/^\d+$/);
    process.kill(c.pids()[3], 'SIGKILL');
    await c.until('the third crash', () => c.out().includes('restarting in 4000ms'));
    const at = Date.now();
    c.child.kill('SIGTERM');
    const end = await c.exited;
    expect(end).toMatchObject({ code: 0, signal: null });
    expect(end.at - at).toBeLessThan(2500);
    expect(c.forks()).toBe(4);
  }, 40_000);

  it('a crash loop still ends the primary with status 1, and a stop inside one ends it with 0', async () => {
    const loop = await cluster(12, 'crash-at-boot');
    expect(await loop.exited).toMatchObject({ code: 1, signal: null });
    expect(loop.out()).toContain('giving up so systemd can back off');
    expect(loop.forks()).toBeLessThanOrEqual(12);

    const one = await cluster(1, 'crash-at-boot');
    await one.until('the second crash', () => one.out().includes('restarting in 2000ms'));
    const at = Date.now();
    one.child.kill('SIGTERM');
    const end = await one.exited;
    expect(end).toMatchObject({ code: 0, signal: null });
    expect(end.at - at).toBeLessThan(1500);
    expect(one.forks()).toBe(2);
  }, 30_000);
});

describe.runIf(checkerBash)('AFLDB-ISSUE-330 — post-install check: origin absence, cache HIT, genuine failures', () => {
  const fwd = (p: string) => p.replace(/\\/g, '/');
  const ID = 'bbbbbbbbbbbb-NEWBUILD';
  const LOCAL = 'http://local.test';
  const PUBLIC = 'https://public.test';
  const OLD = '/_next/static/OLDBUILD/_buildManifest.js';
  let dir: string;
  let stubs: string;
  let rel: string;

  beforeAll(() => {
    dir = fwd(mkdtempSync(join(tmpdir(), 'afldb-pic-')));
    stubs = `${dir}/bin`;
    mkdirSync(stubs);
    const stub = (name: string, body: string) => writeFileSync(`${stubs}/${name}`, `#!/bin/bash\n${body}\n`, { mode: 0o755 });
    // Answers from $STUB_ROUTES lines "<METHOD> <url> <code> <content-type> <cf-cache-status|-> <body|->".
    stub('curl', [
      'out=; fmt=; hdr=; method=GET; url=',
      'while [ $# -gt 0 ]; do',
      '  case $1 in -o) out=$2; shift;; -w) fmt=$2; shift;; -D) hdr=$2; shift;; -X) method=$2; shift;; -m) shift;; -*) ;; *) url=$1;; esac; shift',
      'done',
      'key=$(sed -E "s/afldb-origin-check=[0-9]+/afldb-origin-check=N/" <<< "$url")',
      'line=$(awk -v m="$method" -v u="$key" \'$1 == m && $2 == u { print; exit }\' "$STUB_ROUTES")',
      'read -r _ _ code type cf body <<< "${line:-x x 404 text/html - -}"',
      'if [ -n "$hdr" ]; then { printf "HTTP/1.1 %s\\r\\ncontent-type: %s\\r\\n" "$code" "$type"; [ "$cf" = - ] || printf "cf-cache-status: %s\\r\\n" "$cf"; printf "\\r\\n"; } > "$hdr"; fi',
      'if [ -n "$out" ]; then if [ "$body" = - ]; then : > "$out"; else cat "$body" > "$out"; fi',
      'elif [ "$body" != - ]; then cat "$body"; fi',
      'w=${fmt//"%{http_code}"/$code}; w=${w//"%{content_type}"/$type}; printf "%s" "${w//"%{url_effective}"/$url}"',
    ].join('\n'));
    stub('systemctl', 'case $4 in ActiveState) echo active;; Result) echo success;; ActiveEnterTimestamp) echo "Sat 2026-10-31 18:02:55 AEDT";; MemoryCurrent) echo 154140672;; NRestarts) echo 0;; esac');
    stub('journalctl', 'cat "$STUB_JOURNAL"');
    stub('node', 'echo "release: STATUS stub"; [ -n "${STUB_LOG_ARGV:-}" ] && echo "release: STATUS stub argv=$*"; exit "${STUB_STATUS_EXIT:-0}"');

    rel = `${dir}/root/releases/${ID}/.next/standalone/.next`;
    mkdirSync(`${rel}/static/chunks`, { recursive: true });
    mkdirSync(`${rel}/static/css`, { recursive: true });
    mkdirSync(`${dir}/root/previous/.next/standalone/.next`, { recursive: true });
    writeFileSync(`${rel}/BUILD_ID`, 'NEWBUILD');
    writeFileSync(`${dir}/root/previous/.next/standalone/.next/BUILD_ID`, 'OLDBUILD');
    writeFileSync(`${rel}/static/chunks/app.js`, `/* app */${'a'.repeat(200)}`);
    writeFileSync(`${rel}/static/css/site.css`, `/* css */${'c'.repeat(200)}`);
    writeFileSync(`${dir}/wrong.js`, `/* old */${'b'.repeat(200)}`);
    writeFileSync(`${dir}/health.json`, '{"status":"ok","database":"ok","latencyMs":1}');
    writeFileSync(`${dir}/health-bad.json`, '{"status":"degraded","database":"error"}');
    writeFileSync(`${dir}/manifest.js`, 'self.__BUILD_MANIFEST={}');
    writeFileSync(`${dir}/page.html`, '<link href="/_next/static/css/site.css"><script src="/_next/static/chunks/app.js"></script>');
    writeFileSync(`${dir}/journal`, `[afldb] primary 1 started\n[afldb] serving build NEWBUILD release ${ID} revision ${'b'.repeat(40)}\n`);
  });

  afterAll(() => { rmSync(dir, { recursive: true, force: true }); });

  const baseRoutes = (): Record<string, string> => ({
    [`GET ${LOCAL}/api/health`]: `200 application/json - ${dir}/health.json`,
    [`GET ${PUBLIC}/api/health`]: `200 application/json DYNAMIC ${dir}/health.json`,
    [`GET ${LOCAL}/_next/static/NEWBUILD/_buildManifest.js`]: `200 application/javascript - ${dir}/manifest.js`,
    [`GET ${PUBLIC}/_next/static/NEWBUILD/_buildManifest.js`]: `200 application/javascript HIT ${dir}/manifest.js`,
    [`GET ${LOCAL}${OLD}`]: '404 text/html - -',
    [`GET ${PUBLIC}${OLD}?afldb-origin-check=N`]: '404 text/html BYPASS -',
    [`GET ${PUBLIC}${OLD}`]: '404 text/html MISS -',
    [`GET ${PUBLIC}/`]: `200 text/html DYNAMIC ${dir}/page.html`,
    [`GET ${PUBLIC}/players`]: `200 text/html DYNAMIC ${dir}/page.html`,
    [`GET ${PUBLIC}/_next/static/chunks/app.js`]: `200 application/javascript HIT ${rel}/static/chunks/app.js`,
    [`GET ${PUBLIC}/_next/static/css/site.css`]: `200 text/css HIT ${rel}/static/css/site.css`,
    [`POST ${PUBLIC}/api/admin/email-intake`]: '410 application/json DYNAMIC -',
  });

  const check = (over: Record<string, string> = {}, env: Record<string, string> = {}, argv: string[] = [ID]) => {
    const routes = { ...baseRoutes(), ...over };
    const file = `${dir}/routes-${Math.random().toString(36).slice(2)}`;
    writeFileSync(file, Object.entries(routes).map(([k, v]) => `${k} ${v}\n`).join(''));
    const r = spawnSync('bash', [fwd(join(REPO, 'deploy', 'post-install-check.sh')), ...argv], {
      encoding: 'utf8',
      env: {
        ...process.env, PATH: `${stubs}${process.platform === 'win32' ? ';' : ':'}${process.env.PATH}`,
        STUB_ROUTES: file, STUB_JOURNAL: `${dir}/journal`, CHECKOUT: dir, ROOT: `${dir}/root`,
        NODE: `${stubs}/node`, LOCAL, PUBLIC, PAGES: '/ /players', ...env,
      },
    });
    return { status: r.status, out: r.stdout + r.stderr };
  };

  it('passes when the previous build is 404 everywhere, deriving it from the retained previous release', () => {
    const { status, out } = check();
    expect(out).toContain('previous OLDBUILD');
    expect(out).toContain('ok    origin (loopback) previous OLDBUILD 404');
    expect(out).toContain('ok    origin (public, cache-busted) previous OLDBUILD 404, cf-cache-status BYPASS');
    expect(out).toContain('ok    public previous OLDBUILD 404');
    expect(out).not.toMatch(/FAIL|CACHE/);
    expect(out).toContain(`POST-INSTALL CHECK PASS ${ID}\n`);
    expect(status).toBe(0);
  });

  it('reports an old Cloudflare cache HIT of the previous build separately and still passes', () => {
    const { status, out } = check({ [`GET ${PUBLIC}${OLD}`]: `200 application/javascript HIT ${dir}/manifest.js` });
    expect(out).toContain('CACHE public previous OLDBUILD 200 from an old Cloudflare cache HIT');
    expect(out).not.toContain('FAIL');
    expect(out).toContain(`POST-INSTALL CHECK PASS ${ID} (1 old Cloudflare cache HIT(s) reported above, origin 404)`);
    expect(status).toBe(0);
  });

  it('fails when the origin still serves the previous build on loopback', () => {
    const { status, out } = check({ [`GET ${LOCAL}${OLD}`]: `200 application/javascript - ${dir}/manifest.js` });
    expect(out).toContain('FAIL  origin (loopback) serves previous OLDBUILD: 200');
    expect(out).toContain('POST-INSTALL CHECK FAIL (1)');
    expect(status).toBe(1);
  });

  it('fails when the cache-busted public request reaches an origin serving the previous build, even beside a cache HIT', () => {
    const { status, out } = check({
      [`GET ${PUBLIC}${OLD}?afldb-origin-check=N`]: `200 application/javascript MISS ${dir}/manifest.js`,
      [`GET ${PUBLIC}${OLD}`]: `200 application/javascript HIT ${dir}/manifest.js`,
    });
    expect(out).toContain('FAIL  origin (public, cache-busted) serves previous OLDBUILD: 200, cf-cache-status MISS');
    expect(out).toContain('CACHE public previous OLDBUILD');
    expect(out).toContain('POST-INSTALL CHECK FAIL (1)');
    expect(status).toBe(1);
  });

  it('fails a public 200 for the previous build that is not a cache HIT', () => {
    const { status, out } = check({ [`GET ${PUBLIC}${OLD}`]: `200 application/javascript MISS ${dir}/manifest.js` });
    expect(out).toContain('FAIL  public previous OLDBUILD answered 200, cf-cache-status MISS (not a cache HIT)');
    expect(out).not.toContain('CACHE');
    expect(status).toBe(1);
  });

  it('fails when status --expect fails (identity)', () => {
    const { status, out } = check({}, { STUB_STATUS_EXIT: '1' });
    expect(out).toContain(`FAIL  status --expect ${ID}`);
    expect(status).toBe(1);
  });

  it('fails when the public health check reports a database error', () => {
    const { status, out } = check({ [`GET ${PUBLIC}/api/health`]: `200 application/json DYNAMIC ${dir}/health-bad.json` });
    expect(out).toContain(`FAIL  ${PUBLIC}/api/health`);
    expect(status).toBe(1);
  });

  it('fails a public asset whose bytes are not the release\'s, and one that is missing', () => {
    const wrong = check({ [`GET ${PUBLIC}/_next/static/chunks/app.js`]: `200 application/javascript HIT ${dir}/wrong.js` });
    expect(wrong.out).toContain(`FAIL  only 1 of 2 served assets match ${ID}'s files`);
    expect(wrong.status).toBe(1);
    const missing = check({ [`GET ${PUBLIC}/_next/static/css/site.css`]: '404 text/html - -' });
    expect(missing.out).toContain('FAIL  2 assets, 1 bad');
    expect(missing.status).toBe(1);
  });

  describe('ISSUE-366 §5 — the owner-attested restart reaches the nested status --expect', () => {
    const argvOf = (out: string) => /^\s*release: STATUS stub argv=(.*)$/m.exec(out)?.[1];
    const logged = { STUB_LOG_ARGV: '1' };
    it('forwards --confirm-restart-invocation, before or after the positionals, and says so', () => {
      for (const argv of [['--confirm-restart-invocation', 'BBBB', ID], [ID, '--confirm-restart-invocation', 'BBBB'], [ID, 'OLDBUILD', '--confirm-restart-invocation', 'BBBB']]) {
        const { status, out } = check({}, logged, argv);
        expect(out).toContain('owner-attested restart: InvocationID BBBB (passed to status --expect; this invocation only)');
        expect(argvOf(out)).toMatch(new RegExp(`^deploy/release\\.mjs status --expect ${ID} --confirm-restart-invocation BBBB --root `));
        expect(out).toContain(`POST-INSTALL CHECK PASS ${ID}\n`);
        expect(status).toBe(0);
      }
    });
    it('without it, status --expect gets no confirmation (legacy forms, with and without the previous BUILD_ID)', () => {
      for (const argv of [[ID], [ID, 'OLDBUILD']]) {
        const { status, out } = check({}, logged, argv);
        expect(argvOf(out)).toMatch(new RegExp(`^deploy/release\\.mjs status --expect ${ID} --root `));
        expect(out).not.toContain('confirm');
        expect(out).toContain('previous OLDBUILD');
        expect(status).toBe(0);
      }
    });
    it('a failing nested status fails the check even with a confirmation', () => {
      const { status, out } = check({}, { ...logged, STUB_STATUS_EXIT: '1' }, ['--confirm-restart-invocation', 'BBBB', ID]);
      expect(out).toContain(`FAIL  status --expect ${ID}`);
      expect(status).toBe(1);
    });
    it('refuses a malformed or missing InvocationID and a third positional with the usage line, exit 2', () => {
      for (const argv of [['--confirm-restart-invocation', 'BB;BB', ID], [ID, '--confirm-restart-invocation'], [ID, 'OLDBUILD', 'extra'], []]) {
        const { status, out } = check({}, logged, argv);
        expect(out).toMatch(/^usage: bash deploy\/post-install-check\.sh \[--confirm-restart-invocation <InvocationID>\]/m);
        expect(out).not.toContain('STATUS stub');
        expect(status).toBe(2);
      }
    });
  });
});
