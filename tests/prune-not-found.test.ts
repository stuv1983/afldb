import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/**
 * AFLDB-ISSUE-357 (F-09) — tools/maintenance/prune-not-found.sh.
 *
 * The fixture follows what the retired evidence harness (caddy357 `prunetest.sh`) built: persisted ISR entries
 * under a `.next/server/app` tree, where a not-found or redirect carries a non-200 `"status"` in its `.meta`
 * and a 200 entry has none. The script runs against a disposable tree only; nothing here touches a real `.next`.
 */
const SCRIPT = 'tools/maintenance/prune-not-found.sh';
const OLD = '{"headers":{"x-next-cache-tags":"_N_T_/x"},"status":404}';
const NEW200 = '{"headers":{"x-next-cache-tags":"_N_T_/x"}}';
// Next 16.3.1 file-system-cache.js writes ROUTE-handler metas (the sitemap's .xml.meta beside its .body) with
// JSON.stringify(meta, null, 2), so the status reads `"status": 404` with a space; page metas are compact.
const ROUTE = (status: number) => JSON.stringify({ headers: { 'content-type': 'application/xml' }, status }, null, 2);
const HOUR = 3600;

let root: string; // disposable workspace
let app: string; // <root>/.next/server/app

const put = (rel: string, body: string, ageSeconds = 2 * HOUR) => {
  const p = join(app, rel);
  mkdirSync(join(p, '..'), { recursive: true });
  writeFileSync(p, body);
  const t = Date.now() / 1000 - ageSeconds;
  utimesSync(p, t, t);
};
const entry = (prefix: string, name: string, meta: string, exts: string[], ageSeconds = 2 * HOUR) => {
  put(`${prefix}/${name}.meta`, meta, ageSeconds);
  for (const e of exts) put(`${prefix}/${name}.${e}`, `${e} of ${name}`, ageSeconds);
};

/** Every path under dir with its content (or link target), so "nothing was touched" is one equality. */
const snapshot = (dir: string): Record<string, string> => {
  const out: Record<string, string> = {};
  const walk = (d: string) => {
    for (const name of readdirSync(d).sort()) {
      const p = join(d, name);
      const st = lstatSync(p);
      if (st.isSymbolicLink()) out[p] = `-> ${readlinkSync(p)}`;
      else if (st.isDirectory()) { out[p] = '<dir>'; walk(p); }
      else out[p] = `${st.mtimeMs}:${readFileSync(p, 'utf8')}`;
    }
  };
  walk(dir);
  return out;
};

const run = (...args: string[]) => spawnSync('bash', [SCRIPT, ...args], { encoding: 'utf8' });
const wouldDelete = (stdout: string) => stdout.split('\n').filter((l) => l.startsWith('would delete: ')).map((l) => l.slice(14)).sort();
const deleted = (stdout: string) => stdout.split('\n').filter((l) => l.startsWith('deleted: ') && !l.startsWith('deleted: entries=')).map((l) => l.slice(9)).sort();

const NOT_FOUND = [
  ...Array.from({ length: 40 }, (_, i) => `players/prunetest${i + 1}-9${i + 1}`),
  'players/prunetestwrong-11724', // a persisted 308
  'players/moved-5', // a persisted 307
  'sitemap/971.xml',
  'sitemap/972.xml',
  'sitemap/973.xml',
  'seasons/1899',
].sort();

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'prune-nf-'));
  app = join(root, '.next', 'server', 'app');
  mkdirSync(app, { recursive: true });
  for (let i = 1; i <= 40; i++) entry('players', `prunetest${i}-9${i}`, OLD, ['html', 'rsc']);
  put('players/prunetest1-91.segments/_tree.segment.rsc', 'segment');
  entry('players', 'prunetestwrong-11724', '{"headers":{},"status":308,"postponed":null}', ['html']);
  entry('players', 'moved-5', '{"headers":{},"status":307}', ['html']);
  for (const n of [971, 972, 973]) { put(`sitemap/${n}.xml.meta`, ROUTE(404)); put(`sitemap/${n}.xml.body`, '<urlset/>'); }
  entry('seasons', '1899', OLD, ['html', 'rsc']);
  // entries that must survive: prebuilt 200s, an explicit 200, a status-free meta, an unlisted route prefix, a young 404
  entry('players', 'aaron-sandilands-19', NEW200, ['html', 'rsc']);
  entry('players', 'explicit200-3', '{"headers":{},"status":200}', ['html']);
  entry('seasons', '2024', NEW200, ['html', 'rsc']);
  entry('awards', 'zzz', OLD, ['html']);
  entry('players', 'fresh404-1', OLD, ['html'], 120);
  // a valid sitemap route entry (pretty-printed "status": 200), a status that only starts with 404, and a
  // "status":404 that is text inside a header value (JSON-escaped), all of which must survive
  put('sitemap/0.xml.meta', ROUTE(200)); put('sitemap/0.xml.body', '<urlset/>');
  entry('players', 'status4040-1', '{"headers":{},"status":4040}', ['html']);
  entry('players', 'escaped-2', JSON.stringify({ headers: { 'x-a': '"status":404' } }), ['html']);
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('AFLDB-ISSUE-357 prune-not-found.sh', () => {
  it('a dry run (the default) deletes nothing and lists exactly the not-found and redirect entries', () => {
    const before = snapshot(root);
    const r = run(app);
    expect(r.status, r.stderr).toBe(0);
    expect(wouldDelete(r.stdout)).toEqual(NOT_FOUND);
    expect(r.stdout).toMatch(/^would delete \(dry run\): entries=46 disk_KiB=\d+$/m);
    expect(snapshot(root)).toEqual(before);
    // an unnormalised target path resolves to the same root
    const dotted = run(join(app, 'players', '..'));
    expect(dotted.status, dotted.stderr).toBe(0);
    expect(wouldDelete(dotted.stdout)).toEqual(NOT_FOUND);
  });

  it('--delete removes exactly those entries (every file kind) and keeps valid, young and unlisted pages', () => {
    const r = run(app, '--delete');
    expect(r.status, r.stderr).toBe(0);
    expect(deleted(r.stdout)).toEqual(NOT_FOUND);
    expect(r.stdout).toMatch(/^deleted: entries=46 disk_KiB=\d+$/m);

    for (const rel of NOT_FOUND) {
      const leftovers = readdirSync(join(app, rel, '..')).filter((f) => f.startsWith(`${rel.split('/')[1]}.`));
      expect(leftovers, rel).toEqual([]);
    }
    expect(existsSync(join(app, 'players/prunetest1-91.segments'))).toBe(false);

    for (const keep of [
      'players/aaron-sandilands-19.html', 'players/aaron-sandilands-19.meta', 'players/aaron-sandilands-19.rsc',
      'players/explicit200-3.html', 'players/explicit200-3.meta',
      'seasons/2024.html', 'seasons/2024.meta', 'seasons/2024.rsc',
      'awards/zzz.meta', 'awards/zzz.html', // a route prefix the tool does not manage
      'players/fresh404-1.meta', 'players/fresh404-1.html', // younger than the default 30 minutes
      'sitemap/0.xml.meta', 'sitemap/0.xml.body', // a valid route entry, "status": 200
      'players/status4040-1.meta', 'players/escaped-2.meta', // not a 404/307/308 status
    ]) expect(existsSync(join(app, keep)), keep).toBe(true);
    // the real (pretty-printed) sitemap 404 metas were matched and removed
    for (const n of [971, 972, 973]) expect(existsSync(join(app, `sitemap/${n}.xml.body`)), `${n}`).toBe(false);

    const again = run(app);
    expect(again.stdout).toMatch(/^would delete \(dry run\): entries=0 disk_KiB=0$/m);
  });

  it('--delete across several 500-entry chunks removes every listed entry, every file kind, and keeps the rest', () => {
    for (let i = 0; i < 1203; i++) {
      entry('clubs', `bulk${i}`, OLD, ['html', 'rsc']);
      put(`clubs/bulk${i}.segments/clubs/$d$slug/__PAGE__.segment.rsc`, 'seg');
    }
    const dry = run(app);
    expect(dry.stdout).toMatch(/^would delete \(dry run\): entries=1249 disk_KiB=\d+$/m);
    const r = run(app, '--delete');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/^deleted: entries=1249 disk_KiB=\d+$/m);
    expect(deleted(r.stdout)).toHaveLength(1249);
    expect(readdirSync(join(app, 'clubs'))).toEqual([]);
    expect(existsSync(join(app, 'players/aaron-sandilands-19.meta'))).toBe(true);
    expect(run(app).stdout).toMatch(/^would delete \(dry run\): entries=0 disk_KiB=0$/m);
  });

  it('--min-age-minutes N gates on the .meta age', () => {
    const young = run(app, '--min-age-minutes', '1');
    expect(wouldDelete(young.stdout)).toEqual([...NOT_FOUND, 'players/fresh404-1'].sort());
    const old = run(app, '--min-age-minutes', '600');
    expect(old.stdout).toMatch(/entries=0 /);
    expect(run(app, '--min-age-minutes', '1', '--delete').status).toBe(0);
    expect(existsSync(join(app, 'players/fresh404-1.meta'))).toBe(false);
  });

  // AFLDB-ISSUE-412: the [requires Linux] tests below need POSIX symlinks or chmod read-denial, which Windows does not
  // give an unprivileged process (symlink EPERM; chmod 0 leaves the file readable). The script is Linux-only.
  it.skipIf(process.platform !== 'linux')('[requires Linux: POSIX symlinks] a missing, unknown or invalid argument exits 2 without touching anything', () => {
    const notADir = join(root, 'file.txt');
    writeFileSync(notADir, 'x');
    const noPlayers = join(root, 'empty-cache');
    mkdirSync(noPlayers);
    const linkedPlayers = join(root, 'linked-cache');
    mkdirSync(linkedPlayers);
    symlinkSync(join(app, 'players'), join(linkedPlayers, 'players'));

    const before = snapshot(root);
    const cases: string[][] = [
      [],
      ['--delete'], // the target is mandatory and comes first
      [join(root, 'does-not-exist'), '--delete'],
      [notADir, '--delete'],
      [root, '--delete'], // a directory, but not the cache root
      [noPlayers, '--delete'],
      [linkedPlayers, '--delete'],
      [app, '--delte'],
      [app, '--delete', 'extra'],
      [app, '--delete', '--min-age-minutes'],
      [app, '--delete', '--min-age-minutes', 'abc'],
      [app, '--delete', '--min-age-minutes', '-1'],
      [app, '--delete', '--min-age-minutes', '5x'],
      [app, '--delete', '--min-age-minutes', ''],
      ['', '--delete'],
    ];
    for (const args of cases) {
      const r = run(...args);
      expect(r.status, `${JSON.stringify(args)}: ${r.stdout}${r.stderr}`).toBe(2);
      expect(r.stdout, JSON.stringify(args)).not.toMatch(/deleted|would delete/);
      expect(snapshot(root), JSON.stringify(args)).toEqual(before);
    }
  });

  it.skipIf(process.platform !== 'linux' || process.getuid?.() === 0)('[requires Linux: chmod read-denial] an unreadable .meta stops the run with exit 4 before anything is deleted', () => {
    chmodSync(join(app, 'players', 'prunetest2-92.meta'), 0o000);
    try {
      const before = snapshot(join(app, 'seasons'));
      const r = run(app, '--delete');
      expect(r.status, r.stdout + r.stderr).toBe(4);
      expect(r.stderr).toMatch(/^STOP cannot read the \.meta files under .*nothing deleted$/m);
      expect(r.stdout).not.toMatch(/deleted/);
      expect(existsSync(join(app, 'players', 'prunetest1-91.html'))).toBe(true);
      expect(snapshot(join(app, 'seasons'))).toEqual(before);
    } finally {
      chmodSync(join(app, 'players', 'prunetest2-92.meta'), 0o644);
    }
  });

  it.skipIf(process.platform !== 'linux')('[requires Linux: POSIX symlinks] never follows or removes anything outside the cache root, even through symlinks', () => {
    const outside = join(root, 'outside');
    mkdirSync(join(outside, 'segdir'), { recursive: true });
    mkdirSync(join(outside, 'brownlow-dir'));
    const old = Date.now() / 1000 - 2 * HOUR;
    const files: [string, string][] = [
      [join(outside, 'victim.meta'), OLD],
      [join(outside, 'victim.html'), 'outside html'],
      [join(outside, 'keep.html'), 'outside keep'],
      [join(outside, 'segdir', 'a'), 'outside segment'],
      [join(outside, 'brownlow-dir', 'b.meta'), OLD],
    ];
    for (const [p, body] of files) { writeFileSync(p, body); utimesSync(p, old, old); }

    // a .meta that is a symlink to an outside 404 meta is not an entry
    symlinkSync(join(outside, 'victim.meta'), join(app, 'players', 'linked.meta'));
    // a real 404 entry whose sibling files are symlinks out of the tree: the links go, the targets stay
    put('players/trap.meta', OLD);
    symlinkSync(join(outside, 'keep.html'), join(app, 'players', 'trap.html'));
    symlinkSync(join(outside, 'segdir'), join(app, 'players', 'trap.segments'));
    // a whole route prefix replaced by a symlink out of the tree is skipped
    symlinkSync(join(outside, 'brownlow-dir'), join(app, 'brownlow'));

    const outsideBefore = snapshot(outside);
    const r = run(app, '--delete');
    expect(r.status, r.stderr).toBe(0);
    expect(deleted(r.stdout)).toEqual([...NOT_FOUND, 'players/trap'].sort());
    expect(snapshot(outside)).toEqual(outsideBefore);
    expect(lstatSync(join(app, 'players', 'linked.meta')).isSymbolicLink()).toBe(true);
    for (const gone of ['trap.meta', 'trap.html', 'trap.segments']) expect(existsSync(join(app, 'players', gone)), gone).toBe(false);
  });

  // Astra review of PR #17, finding 1. The symlink test above covers links present BEFORE listing; this one changes a
  // prefix's parent route AFTER it was validated and listed: a `find` stub on PATH runs the real find and then moves
  // <app>/clubs away and puts a symlink to an outside directory, holding same-named 404 entries, in its place. A
  // script that deletes through the pathname again would remove the outside files.
  it.skipIf(process.platform !== 'linux')('a prefix swapped for a symlink after listing cannot redirect the deletion', () => {
    const realApp = realpathSync(app);
    const outside = join(realpathSync(root), 'other-release', 'clubs');
    mkdirSync(outside, { recursive: true });
    const old = Date.now() / 1000 - 2 * HOUR;
    for (const [f, body] of [['victim.meta', OLD], ['victim.html', 'other release html'], ['victim.rsc', 'other release rsc']]) {
      writeFileSync(join(outside, f), body);
      utimesSync(join(outside, f), old, old);
    }
    mkdirSync(join(outside, 'victim.segments'));
    writeFileSync(join(outside, 'victim.segments', 'a'), 'other release segment');
    entry('clubs', 'victim', OLD, ['html', 'rsc']);
    put('clubs/victim.segments/a', 'seg');

    const bin = join(root, 'stub-bin');
    mkdirSync(bin);
    const realFind = spawnSync('sh', ['-c', 'command -v find'], { encoding: 'utf8' }).stdout.trim();
    writeFileSync(join(bin, 'find'), [
      '#!/bin/sh',
      `"${realFind}" "$@"; rc=$?`,
      'if [ "$(pwd -P)" = "$SWAP_DIR" ] && [ ! -L "$SWAP_DIR" ]; then',
      '  mv "$SWAP_DIR" "$SWAP_DIR.moved" && ln -s "$SWAP_TARGET" "$SWAP_DIR"',
      'fi',
      'exit $rc',
      '',
    ].join('\n'));
    chmodSync(join(bin, 'find'), 0o755);

    const outsideBefore = snapshot(outside);
    const r = spawnSync('bash', [SCRIPT, realApp, '--delete'], {
      encoding: 'utf8',
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, SWAP_DIR: join(realApp, 'clubs'), SWAP_TARGET: outside },
    });
    expect(r.status, r.stderr).toBe(0);
    expect(lstatSync(join(realApp, 'clubs')).isSymbolicLink(), 'the swap happened').toBe(true);
    expect(snapshot(outside), 'the other release is untouched').toEqual(outsideBefore);
    // the entry that WAS validated and listed is deleted, in the directory that was listed (now clubs.moved)
    expect(deleted(r.stdout)).toEqual([...NOT_FOUND, 'clubs/victim'].sort());
    expect(readdirSync(join(realApp, 'clubs.moved'))).toEqual([]);
  });

  // Astra review of PR #17, finding 10: a delete chunk that FAILS (the exit-4 test above fails in listing, before any
  // deletion), and an order check a .meta-first regression cannot pass.
  it.skipIf(process.platform !== 'linux' || process.getuid?.() === 0)('[requires Linux: chmod read-denial] a failed delete chunk exits non-zero, keeps that chunk\'s .meta files and prints no deleted: line', () => {
    for (const name of ['stuck-1', 'free-2', 'free-3']) entry('clubs', name, OLD, ['html', 'rsc']);
    put('clubs/stuck-1.segments/locked/file', 'seg');
    const locked = join(app, 'clubs', 'stuck-1.segments', 'locked');
    chmodSync(locked, 0o555); // rm -rf cannot unlink the file inside
    try {
      const r = run(app, '--delete');
      expect(r.status, r.stdout + r.stderr).toBe(123);
      expect(r.stderr).toMatch(/^STOP delete failed under .*\/clubs \(xargs exit 123\); some entries were removed and are NOT listed/m);
      expect(r.stdout).not.toMatch(/deleted/);
      // inside the failed chunk: siblings went first, every .meta is still there (so a .meta-first order fails here)
      for (const name of ['stuck-1', 'free-2', 'free-3']) {
        expect(existsSync(join(app, 'clubs', `${name}.html`)), `${name}.html`).toBe(false);
        expect(existsSync(join(app, 'clubs', `${name}.rsc`)), `${name}.rsc`).toBe(false);
        expect(existsSync(join(app, 'clubs', `${name}.meta`)), `${name}.meta`).toBe(true);
      }
      // prefixes before the failure were completed; prefixes after it were not attempted
      expect(existsSync(join(app, 'players', 'prunetest1-91.meta'))).toBe(false);
      expect(existsSync(join(app, 'sitemap', '971.xml.meta'))).toBe(true);
      expect(existsSync(join(app, 'sitemap', '971.xml.body'))).toBe(true);
    } finally {
      chmodSync(locked, 0o755);
    }
    // the next run lists exactly what still has a .meta, and finishes it
    const again = run(app, '--delete');
    expect(again.status, again.stderr).toBe(0);
    expect(deleted(again.stdout)).toEqual(['clubs/free-2', 'clubs/free-3', 'clubs/stuck-1', 'sitemap/971.xml', 'sitemap/972.xml', 'sitemap/973.xml']);
    expect(readdirSync(join(app, 'clubs'))).toEqual([]);
  });
});

/**
 * AFLDB-ISSUE-357 P1-P11 — the scheduled job around the unchanged prune script: the wrapper
 * deploy/afldb-isr-prune.sh (running-release resolution, pinned sha256, flock, summary-only output that exits with the
 * PRUNE's status), its units, the read-only status line deploy/afldb-disk-status.sh and the streamanator pull
 * deploy/afldb-disk-check.sh. The real scripts run against disposable trees; `systemctl` and `ssh` are stubs that answer
 * from files, and the "web service" is a real process whose working directory is the release, so the wrapper's
 * /proc/<MainPID>/cwd resolution is exercised for real. Linux only (/proc, flock).
 */
const WRAPPER = 'deploy/afldb-isr-prune.sh';
const STATUS = 'deploy/afldb-disk-status.sh';
const CHECK = 'deploy/afldb-disk-check.sh';
const PINNED_SHA = 'f4ebfb73d553dcec93f9ab0d4951e3eb2ae8962159cb28b8258f35d2d31540eb';
const sha256 = (p: string) => createHash('sha256').update(readFileSync(p)).digest('hex');
/** systemd's `systemctl show` timestamp form under TZ=UTC, e.g. `Sat 2026-12-05 01:02:03 UTC`. */
const sdTime = (epochS: number) => {
  const d = new Date(epochS * 1000);
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()];
  return `${day} ${d.toISOString().slice(0, 19).replace('T', ' ')} UTC`;
};

describe.skipIf(process.platform !== 'linux')('AFLDB-ISSUE-357 scheduled prune job and disk status', () => {
  let ws: string; // job workspace: releases, ops, stub bin, stub systemd state
  let stub: string; // <ws>/sd: one file per "<unit>.<Property>"
  let apps: ChildProcess[] = [];

  /** A release tree with a serving server/app holding one aged 404 entry and one 200 entry. */
  const release = (name: string) => {
    const a = join(ws, 'releases', name, '.next', 'standalone', '.next', 'server', 'app');
    mkdirSync(join(a, 'players'), { recursive: true });
    const old = Date.now() / 1000 - 2 * HOUR;
    for (const [f, body] of [[`gone-${name}-1.meta`, OLD], [`gone-${name}-1.html`, 'x'], ['ok-2.meta', NEW200], ['ok-2.html', 'y']]) {
      writeFileSync(join(a, 'players', f), body);
      utimesSync(join(a, 'players', f), old, old);
    }
    return a;
  };
  const setProp = (unit: string, prop: string, value: string) => writeFileSync(join(stub, `${unit}.${prop}`), `${value}\n`);
  /** Start the "web service": a real process whose cwd is `dir` (as systemd chdirs into WorkingDirectory=). */
  const startApp = (dir: string) => {
    const p = spawn('sleep', ['600'], { cwd: dir, stdio: 'ignore' });
    apps.push(p);
    setProp('afldb.service', 'ActiveState', 'active');
    setProp('afldb.service', 'MainPID', String(p.pid));
    return p;
  };
  const env = (extra: Record<string, string> = {}) => ({
    ...process.env,
    PATH: `${join(ws, 'bin')}:${process.env.PATH}`,
    STUB_SD: stub,
    AFLDB_ISR_PRUNE_SCRIPT: join(ws, 'ops', 'prune-not-found.sh'),
    AFLDB_ISR_PRUNE_LOCK: join(ws, 'ops', 'isr-prune.lock'),
    AFLDB_ISR_PRUNE_STATE_DIR: join(ws, 'ops'),
    AFLDB_DISK_PRUNE_STATE_DIR: join(ws, 'ops'),
    AFLDB_ISR_SYSTEMCTL: join(ws, 'bin', 'systemctl'),
    AFLDB_DISK_SYSTEMCTL: join(ws, 'bin', 'systemctl'),
    ...extra,
  });
  const wrap = (extra: Record<string, string> = {}) => spawnSync('bash', [WRAPPER], { encoding: 'utf8', env: env(extra) });
  const status = (extra: Record<string, string> = {}) => spawnSync('sh', [STATUS], { encoding: 'utf8', env: env(extra) });

  beforeEach(() => {
    ws = mkdtempSync(join(tmpdir(), 'isr-prune-job-'));
    stub = join(ws, 'sd');
    for (const d of ['sd', 'bin', 'ops']) mkdirSync(join(ws, d));
    // stub: `systemctl show <unit> -p <Prop> --value` prints <sd>/<unit>.<Prop>, nothing when absent
    writeFileSync(join(ws, 'bin', 'systemctl'), '#!/bin/sh\n[ "$1" = show ] || exit 1\ncat "$STUB_SD/$2.$4" 2>/dev/null\nexit 0\n');
    chmodSync(join(ws, 'bin', 'systemctl'), 0o755);
    writeFileSync(join(ws, 'ops', 'prune-not-found.sh'), readFileSync(SCRIPT));
    apps = [];
  });
  afterEach(() => {
    for (const p of apps) p.kill('SIGKILL');
    rmSync(ws, { recursive: true, force: true });
  });

  it('pins the prune script: the repository copy is the sha256 the wrapper refuses any other copy against', () => {
    expect(sha256(SCRIPT)).toBe(PINNED_SHA);
    expect(readFileSync(WRAPPER, 'utf8')).toContain(`AFLDB_ISR_PRUNE_SHA256:-${PINNED_SHA}`);
  });

  it('the units: oneshot as arm every 15 min at :07, dry run by default, delete only through the Phase B drop-in', () => {
    const svc = readFileSync('deploy/afldb-isr-prune.service', 'utf8');
    for (const line of ['Type=oneshot', 'User=arm', 'Nice=10', 'IOSchedulingClass=idle', 'SyslogIdentifier=afldb-isr-prune',
      'Environment=AFLDB_ISR_PRUNE_MODE=dry-run', 'ExecStart=/bin/bash /home/arm/afldb-ops-prod/afldb-isr-prune.sh', 'SuccessExitStatus=75',
      'ReadWritePaths=/home/arm/afldb-releases/releases']) expect(svc.split('\n'), line).toContain(line);
    const timer = readFileSync('deploy/afldb-isr-prune.timer', 'utf8').split('\n');
    expect(timer).toContain('OnCalendar=*:07/15');
    expect(timer).toContain('Persistent=false');
    expect(readFileSync('deploy/afldb-isr-prune.service.d/phase-b-delete.conf', 'utf8').split('\n')).toContain('Environment=AFLDB_ISR_PRUNE_MODE=delete');
  });

  it('dry run (Phase A) against the running release prints one summary line and deletes nothing', () => {
    const a = release('r1');
    startApp(join(ws, 'releases', 'r1'));
    const r = wrap();
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout.trim().split('\n')).toHaveLength(1);
    expect(r.stdout).toMatch(new RegExp(`^afldb-isr-prune: mode=dry-run rc=0 elapsed_s=\\d+ target=${a.replace(/[.]/g, '\\.')} \\| would delete \\(dry run\\): entries=1 disk_KiB=\\d+\\n$`));
    expect(existsSync(join(a, 'players', 'gone-r1-1.meta'))).toBe(true);
  });

  it('delete (Phase B) removes the aged 404 entry of the running release only, and keeps the 200 entry', () => {
    const a = release('r1');
    startApp(join(ws, 'releases', 'r1'));
    const r = wrap({ AFLDB_ISR_PRUNE_MODE: 'delete' });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).toMatch(/^afldb-isr-prune: mode=delete rc=0 .* \| deleted: entries=1 disk_KiB=\d+\n$/);
    expect(existsSync(join(a, 'players', 'gone-r1-1.meta'))).toBe(false);
    expect(existsSync(join(a, 'players', 'ok-2.meta'))).toBe(true);
  });

  it('follows the release the service RUNS, not where `current` points: a switch takes effect only at the restart', () => {
    const a1 = release('r1');
    const a2 = release('r2');
    symlinkSync(join(ws, 'releases', 'r1'), join(ws, 'current'));
    const first = startApp(join(ws, 'current')); // systemd: WorkingDirectory=/home/arm/afldb-releases/current
    // promote before restart: `current` -> r2 while the server still runs r1
    const tmp = join(ws, 'current.new');
    symlinkSync(join(ws, 'releases', 'r2'), tmp);
    renameSync(tmp, join(ws, 'current'));
    const before = wrap({ AFLDB_ISR_PRUNE_MODE: 'delete' });
    expect(before.status, before.stdout).toBe(0);
    expect(before.stdout).toContain(`target=${a1} |`);
    expect(existsSync(join(a1, 'players', 'gone-r1-1.meta'))).toBe(false);
    expect(existsSync(join(a2, 'players', 'gone-r2-1.meta'))).toBe(true);
    // the restart: a new MainPID started in `current`, now r2
    first.kill('SIGKILL');
    startApp(join(ws, 'current'));
    const after = wrap({ AFLDB_ISR_PRUNE_MODE: 'delete' });
    expect(after.status, after.stdout).toBe(0);
    expect(after.stdout).toContain(`target=${a2} |`);
    expect(existsSync(join(a2, 'players', 'gone-r2-1.meta'))).toBe(false);
  });

  it.skipIf(process.getuid?.() === 0)('a prune that exits 4 makes the wrapper exit 4 (never the status of a filter), with the STOP line', () => {
    const a = release('r1');
    startApp(join(ws, 'releases', 'r1'));
    chmodSync(join(a, 'players', 'gone-r1-1.meta'), 0o000);
    try {
      const r = wrap({ AFLDB_ISR_PRUNE_MODE: 'delete' });
      expect(r.status, r.stdout).toBe(4);
      expect(r.stdout).toMatch(/^afldb-isr-prune: mode=delete rc=4 .* \| STOP cannot read the \.meta files under .*nothing deleted\n$/);
    } finally {
      chmodSync(join(a, 'players', 'gone-r1-1.meta'), 0o644);
    }
    expect(existsSync(join(a, 'players', 'gone-r1-1.html'))).toBe(true);
  });

  it('a prune refusal (exit 2: the target is not a cache root) propagates as exit 2', () => {
    const a = release('r1');
    startApp(join(ws, 'releases', 'r1'));
    rmSync(join(a, 'players'), { recursive: true });
    const r = wrap({ AFLDB_ISR_PRUNE_MODE: 'delete' });
    expect(r.status, r.stdout).toBe(2);
    expect(r.stdout).toMatch(/rc=2 .* \| refusing: .* does not look like \.next\/server\/app\n$/);
  });

  it('refuses before pruning: service not active or no PID (6), pinned sha256 mismatch (5), bad mode (7), lock held (75)', () => {
    const a = release('r1');
    const keep = join(a, 'players', 'gone-r1-1.meta');
    setProp('afldb.service', 'ActiveState', 'inactive');
    expect(wrap({ AFLDB_ISR_PRUNE_MODE: 'delete' }).status).toBe(6);
    startApp(join(ws, 'releases', 'r1'));
    setProp('afldb.service', 'MainPID', '0');
    expect(wrap({ AFLDB_ISR_PRUNE_MODE: 'delete' }).status).toBe(6);
    startApp(join(ws, 'releases', 'r1'));

    writeFileSync(join(ws, 'ops', 'prune-not-found.sh'), `${readFileSync(SCRIPT, 'utf8')}\n# tampered\n`);
    const bad = wrap({ AFLDB_ISR_PRUNE_MODE: 'delete' });
    expect(bad.status, bad.stdout).toBe(5);
    expect(bad.stdout).toContain(`is not the pinned ${PINNED_SHA}`);
    writeFileSync(join(ws, 'ops', 'prune-not-found.sh'), readFileSync(SCRIPT));

    expect(wrap({ AFLDB_ISR_PRUNE_MODE: 'deleet' }).status).toBe(7);
    const held = spawnSync('bash', ['-c', 'exec 8>>"$AFLDB_ISR_PRUNE_LOCK"; flock 8 && bash "$0"', WRAPPER],
      { encoding: 'utf8', env: env({ AFLDB_ISR_PRUNE_MODE: 'delete' }) });
    expect(held.status, held.stdout).toBe(75);
    expect(held.stdout).toMatch(/SKIPPED another run holds/);
    expect(existsSync(keep)).toBe(true);
    // none of these is a completed prune: no completion record; the refusals left an event, the skip did not add one
    expect(existsSync(join(ws, 'ops', 'isr-prune.last'))).toBe(false);
    expect(readFileSync(join(ws, 'ops', 'isr-prune.event'), 'utf8')).toMatch(/^at=\d+ kind=refused rc=7\n$/);
  });

  // Astra review of PR #17, findings 3, 8 and 9.
  it('records a completion only when the prune script returned, and an event for a failure or an interrupted run', () => {
    const a = release('r1');
    startApp(join(ws, 'releases', 'r1'));
    const last = join(ws, 'ops', 'isr-prune.last');
    const ok = wrap({ AFLDB_ISR_PRUNE_MODE: 'delete' });
    expect(ok.status, ok.stdout).toBe(0);
    expect(readFileSync(last, 'utf8')).toMatch(/^completed=\d+ rc=0 mode=delete elapsed_s=\d+\n$/);
    expect(existsSync(join(ws, 'ops', 'isr-prune.event'))).toBe(false);
    expect(existsSync(join(ws, 'ops', 'isr-prune.started'))).toBe(false);

    // a skipped run (lock held) does not refresh the completion record
    writeFileSync(last, 'completed=1 rc=0 mode=delete elapsed_s=0\n');
    const held = spawnSync('bash', ['-c', 'exec 8>>"$AFLDB_ISR_PRUNE_LOCK"; flock 8 && bash "$0"', WRAPPER], { encoding: 'utf8', env: env() });
    expect(held.status).toBe(75);
    expect(readFileSync(last, 'utf8')).toBe('completed=1 rc=0 mode=delete elapsed_s=0\n');

    // a start marker left by a killed run is recorded as an interrupted event by the next run, which then completes
    writeFileSync(join(ws, 'ops', 'isr-prune.started'), '1\n');
    const next = wrap();
    expect(next.status, next.stdout).toBe(0);
    expect(next.stdout).toMatch(/NOTE the previous run never completed/);
    expect(readFileSync(join(ws, 'ops', 'isr-prune.event'), 'utf8')).toMatch(/^at=\d+ kind=interrupted rc=0\n$/);
    expect(existsSync(join(ws, 'ops', 'isr-prune.started'))).toBe(false);

    // a failed prune (exit 2: not a cache root) is a completion with rc=2 and a failed event
    rmSync(join(a, 'players'), { recursive: true });
    const failed = wrap();
    expect(failed.status, failed.stdout).toBe(2);
    expect(readFileSync(last, 'utf8')).toMatch(/^completed=\d+ rc=2 mode=dry-run elapsed_s=\d+\n$/);
    expect(readFileSync(join(ws, 'ops', 'isr-prune.event'), 'utf8')).toMatch(/^at=\d+ kind=failed rc=2\n$/);
  });

  it('executes the copy it hashed, never a second open of the installed file', () => {
    release('r1');
    startApp(join(ws, 'releases', 'r1'));
    const installed = join(ws, 'ops', 'prune-not-found.sh');
    writeFileSync(installed, '#!/usr/bin/env bash\necho "ran-from=$0"\n');
    const r = wrap({ AFLDB_ISR_PRUNE_SHA256: sha256(installed) });
    expect(r.status, r.stdout).toBe(0);
    expect(r.stdout).toMatch(/\| ran-from=\S+\n$/);
    expect(r.stdout).not.toContain(`ran-from=${installed}`);
  });

  // Astra re-review of PR #17, finding 6: the pathname check above would also pass for "hash the installed file, copy
  // it afterwards". Here a `sha256sum` stub replaces the installed file the moment the hash has been taken: the run
  // must still execute the bytes that were hashed.
  it('a replacement of the installed file after the hash was taken does not change what runs', () => {
    release('r1');
    startApp(join(ws, 'releases', 'r1'));
    const installed = join(ws, 'ops', 'prune-not-found.sh');
    writeFileSync(installed, '#!/usr/bin/env bash\necho "ran=original"\n');
    const realSha = spawnSync('sh', ['-c', 'command -v sha256sum'], { encoding: 'utf8' }).stdout.trim();
    writeFileSync(join(ws, 'bin', 'sha256sum'), [
      '#!/bin/sh',
      `"${realSha}" "$@"; rc=$?`,
      `printf '#!/usr/bin/env bash\\necho "ran=swapped"\\n' > "$SWAP_FILE"`,
      'exit $rc',
      '',
    ].join('\n'));
    chmodSync(join(ws, 'bin', 'sha256sum'), 0o755);
    const r = wrap({ AFLDB_ISR_PRUNE_SHA256: sha256(installed), SWAP_FILE: installed });
    expect(readFileSync(installed, 'utf8'), 'the swap happened').toContain('ran=swapped');
    expect(r.status, r.stdout).toBe(0);
    expect(r.stdout).toMatch(/\| ran=original\n$/);
  });

  // Astra re-review of PR #17, finding 1: the scheduled path gives the prune the PHYSICAL serving tree and refuses one
  // that a link takes out of the running release.
  it('refuses (6) a serving tree that a link takes outside the running release, and prunes nothing there', () => {
    const other = release('r2');
    mkdirSync(join(ws, 'releases', 'r1', '.next', 'standalone', '.next', 'server'), { recursive: true });
    symlinkSync(other, join(ws, 'releases', 'r1', '.next', 'standalone', '.next', 'server', 'app'));
    startApp(join(ws, 'releases', 'r1'));
    const r = wrap({ AFLDB_ISR_PRUNE_MODE: 'delete' });
    expect(r.status, r.stdout).toBe(6);
    expect(r.stdout).toMatch(/REFUSED .* outside the running release /);
    expect(existsSync(join(other, 'players', 'gone-r2-1.meta'))).toBe(true);
    expect(readFileSync(join(ws, 'ops', 'isr-prune.event'), 'utf8')).toMatch(/^at=\d+ kind=refused rc=6\n$/);
    // a link that stays inside the release is followed, and the summary names the physical tree
    const inner = join(ws, 'releases', 'r3', 'real-app');
    mkdirSync(join(inner, 'players'), { recursive: true });
    mkdirSync(join(ws, 'releases', 'r3', '.next', 'standalone', '.next', 'server'), { recursive: true });
    symlinkSync(inner, join(ws, 'releases', 'r3', '.next', 'standalone', '.next', 'server', 'app'));
    startApp(join(ws, 'releases', 'r3'));
    const ok = wrap();
    expect(ok.status, ok.stdout).toBe(0);
    expect(ok.stdout).toContain(`target=${realpathSync(inner)} |`);
  });

  // Astra third review of PR #17, HIGH: the wrapper must hand the prune the directory it validated, not a pathname that
  // may resolve elsewhere by then. A `sha256sum` stub (run after the containment check, before the prune) moves the
  // validated release's .next away and puts a decoy tree with its own aged 404 entry at the same pathname. The prune
  // must work in the validated (moved) directory and leave the decoy untouched. This covers a swap BEFORE the prune
  // starts only; a swap while the prune is listing is the documented limit pinned by the next two tests.
  it('hands the prune the validated serving directory, not its pathname: a swap after the check, before the prune starts, does not redirect it', () => {
    const a = release('r1');
    release('decoy');
    startApp(join(ws, 'releases', 'r1'));
    const r1Next = join(ws, 'releases', 'r1', '.next');
    const movedNext = join(ws, 'releases', 'r1-moved-next');
    const decoyNext = join(ws, 'releases', 'decoy', '.next');
    const realSha = spawnSync('sh', ['-c', 'command -v sha256sum'], { encoding: 'utf8' }).stdout.trim();
    writeFileSync(join(ws, 'bin', 'sha256sum'), [
      '#!/bin/sh',
      `"${realSha}" "$@"; rc=$?`,
      `mv "${r1Next}" "${movedNext}" && mv "${decoyNext}" "${r1Next}"`,
      'exit $rc',
      '',
    ].join('\n'));
    chmodSync(join(ws, 'bin', 'sha256sum'), 0o755);
    const r = wrap({ AFLDB_ISR_PRUNE_MODE: 'delete' });
    expect(existsSync(join(movedNext, 'standalone', '.next', 'server', 'app', 'players', 'ok-2.meta')), 'the swap happened').toBe(true);
    expect(r.status, r.stdout).toBe(0);
    expect(r.stdout).toContain(`target=${a} |`);
    expect(r.stdout).toMatch(/\| deleted: entries=1 disk_KiB=\d+\n$/);
    // the validated directory (now moved) was pruned; the decoy now at the old pathname was not
    expect(existsSync(join(movedNext, 'standalone', '.next', 'server', 'app', 'players', 'gone-r1-1.meta'))).toBe(false);
    expect(existsSync(join(a, 'players', 'gone-decoy-1.meta'))).toBe(true);
    expect(existsSync(join(a, 'players', 'gone-decoy-1.html'))).toBe(true);
  });

  // Astra fourth review of PR #17, MED. The pinned prune script (f4ebfb73…, unchanged) turns /proc/self/fd/7 into a
  // pathname string ROOT (prune-not-found.sh:84) and opens each route prefix BY PATHNAME, $ROOT/<prefix> (:99-102),
  // listing each before opening the next. These two tests PIN the resulting residual as documented behaviour: they are
  // NOT a guarantee. A `find` stub swaps a component of ROOT (the release's .next) on the prune's FIRST listing call,
  // which is after ROOT was derived and the `players` prefix was opened and held, before `seasons` is opened.
  const residualSwap = (link: boolean) => {
    const a = release('r1');
    release('decoy');
    const old = Date.now() / 1000 - 2 * HOUR;
    for (const name of ['r1', 'decoy']) {
      const s = join(ws, 'releases', name, '.next', 'standalone', '.next', 'server', 'app', 'seasons');
      mkdirSync(s, { recursive: true });
      for (const [f, body] of [[`gone-${name}-s.meta`, OLD], [`gone-${name}-s.html`, 's']]) {
        writeFileSync(join(s, f), body);
        utimesSync(join(s, f), old, old);
      }
    }
    startApp(join(ws, 'releases', 'r1'));
    const r1Next = join(ws, 'releases', 'r1', '.next');
    const movedNext = join(ws, 'releases', 'r1-moved-next');
    const decoyNext = join(ws, 'releases', 'decoy', '.next');
    const realFind = spawnSync('sh', ['-c', 'command -v find'], { encoding: 'utf8' }).stdout.trim();
    const mark = join(ws, 'find-swapped');
    const replace = link ? `ln -s "${decoyNext}" "${r1Next}"` : `mv "${decoyNext}" "${r1Next}"`;
    writeFileSync(join(ws, 'bin', 'find'), [
      '#!/bin/sh',
      `if [ ! -e "${mark}" ]; then : > "${mark}"; mv "${r1Next}" "${movedNext}" && ${replace}; fi`,
      `exec "${realFind}" "$@"`,
      '',
    ].join('\n'));
    chmodSync(join(ws, 'bin', 'find'), 0o755);
    const r = wrap({ AFLDB_ISR_PRUNE_MODE: 'delete' });
    const moved = join(movedNext, 'standalone', '.next', 'server', 'app');
    expect(existsSync(join(moved, 'players', 'ok-2.meta')), 'the swap happened').toBe(true);
    return { r, a, moved };
  };

  it('DOCUMENTED LIMIT, not a guarantee: a real directory put at a component of the prune root while it lists earlier prefixes receives the remaining prefixes, which are pruned in its place', () => {
    const { r, a, moved } = residualSwap(false);
    expect(r.status, r.stdout).toBe(0);
    expect(r.stdout).toContain(`target=${a} |`);
    expect(r.stdout).toMatch(/\| deleted: entries=2 disk_KiB=\d+\n$/);
    // players was opened and held before the swap: pruned in the validated (moved) tree, untouched in the replacement
    expect(existsSync(join(moved, 'players', 'gone-r1-1.meta'))).toBe(false);
    expect(existsSync(join(a, 'players', 'gone-decoy-1.meta'))).toBe(true);
    // seasons was opened by pathname after the swap: the replacement's entry is pruned, the validated tree's is not
    expect(existsSync(join(a, 'seasons', 'gone-decoy-s.meta'))).toBe(false);
    expect(existsSync(join(a, 'seasons', 'gone-decoy-s.html'))).toBe(false);
    expect(existsSync(join(moved, 'seasons', 'gone-r1-s.meta'))).toBe(true);
    expect(existsSync(join(moved, 'seasons', 'gone-r1-s.html'))).toBe(true);
  });

  it('DOCUMENTED LIMIT, symlink variant: a symlink put at a component of the prune root while it lists is refused (exit 3) and nothing is deleted', () => {
    const { r, moved } = residualSwap(true);
    const decoy = join(ws, 'releases', 'decoy', '.next', 'standalone', '.next', 'server', 'app');
    expect(r.status, r.stdout).toBe(3);
    expect(r.stdout).toMatch(/rc=3 .* \| refusing: .*\/seasons resolved to .*, which is outside .*; nothing deleted\n$/);
    for (const f of ['players/gone-r1-1.meta', 'players/gone-r1-1.html', 'seasons/gone-r1-s.meta', 'seasons/gone-r1-s.html']) {
      expect(existsSync(join(moved, f)), f).toBe(true);
    }
    for (const f of ['players/gone-decoy-1.meta', 'players/gone-decoy-1.html', 'seasons/gone-decoy-s.meta', 'seasons/gone-decoy-s.html']) {
      expect(existsSync(join(decoy, f)), f).toBe(true);
    }
  });

  // Astra re-review of PR #17, finding 3: a refusal that cannot be recorded is still said on the journal line.
  it.skipIf(process.getuid?.() === 0)('a state directory that cannot be written refuses (7) and says the event was not recorded', () => {
    release('r1');
    startApp(join(ws, 'releases', 'r1'));
    chmodSync(join(ws, 'ops'), 0o555);
    try {
      const r = wrap();
      expect(r.status, r.stdout).toBe(7);
      expect(r.stdout).toMatch(/REFUSED the state directory .* is missing or not writable/);
      expect(r.stdout).toMatch(/WARNING could not record the refused event \(rc=7\)/);
    } finally {
      chmodSync(join(ws, 'ops'), 0o755);
    }
    expect(existsSync(join(ws, 'ops', 'isr-prune.event'))).toBe(false);
  });

  describe('afldb-disk-status.sh (P9/P10)', () => {
    const NOW = 1_796_000_000;
    const lastFile = () => join(ws, 'ops', 'isr-prune.last');
    const eventFile = () => join(ws, 'ops', 'isr-prune.event');
    const completed = (agoS: number, rc = 0) => writeFileSync(lastFile(), `completed=${NOW - agoS} rc=${rc} mode=delete elapsed_s=3\n`);
    const okProps = () => {
      setProp('afldb-isr-prune.service', 'LoadState', 'loaded');
      setProp('afldb-isr-prune.service', 'ActiveState', 'inactive');
      setProp('afldb-isr-prune.service', 'Result', 'success');
      setProp('afldb-isr-prune.service', 'ExecMainStatus', '0');
      setProp('afldb-isr-prune.service', 'ExecMainStartTimestamp', sdTime(NOW - 10 * 60));
      completed(10 * 60);
    };
    const st = (extra: Record<string, string> = {}) => status({ AFLDB_DISK_NOW: String(NOW), AFLDB_DISK_MIN_FREE_GIB: '0', ...extra });

    beforeEach(() => {
      release('r1');
      startApp(join(ws, 'releases', 'r1'));
      okProps();
    });

    it('OK: one line with every fact, exit 0', () => {
      const r = st();
      expect(r.status, r.stdout).toBe(0);
      expect(r.stdout).toMatch(/^AFLDB_DISK_STATUS OK free_gib=\d+\.\d app_files=4 app_mib=\d+ prune_result=success\/0 prune_age_min=10\n$/);
    });

    it('LOW when the last prune run failed (the wrapper passed on a prune exit 4)', () => {
      setProp('afldb-isr-prune.service', 'ActiveState', 'failed');
      setProp('afldb-isr-prune.service', 'Result', 'exit-code');
      completed(10 * 60, 4);
      const r = st();
      expect(r.status).toBe(1);
      expect(r.stdout).toMatch(/^AFLDB_DISK_STATUS LOW .* prune_result=exit-code\/4 prune_age_min=10 reasons=prune-failed,prune-rc=4\n$/);
    });

    it('LOW when a run is stalled past the next tick (compared in seconds), or timed out', () => {
      setProp('afldb-isr-prune.service', 'ActiveState', 'activating');
      setProp('afldb-isr-prune.service', 'ExecMainStartTimestamp', sdTime(NOW - 20 * 60));
      const r = st();
      expect(r.status).toBe(1);
      expect(r.stdout).toMatch(/prune_result=running prune_age_min=10 reasons=prune-stalled>15min\n$/);
      // 15 min 59 s is past the 15 minute bound; it is not rounded down to 15
      setProp('afldb-isr-prune.service', 'ExecMainStartTimestamp', sdTime(NOW - (15 * 60 + 59)));
      expect(st().stdout).toMatch(/reasons=prune-stalled>15min\n$/);
      setProp('afldb-isr-prune.service', 'ExecMainStartTimestamp', sdTime(NOW - 5 * 60));
      expect(st().status).toBe(0); // a run that is still inside its interval is fine
      setProp('afldb-isr-prune.service', 'ExecMainStartTimestamp', '');
      expect(st().stdout).toMatch(/reasons=prune-run-unknown\n$/);
      setProp('afldb-isr-prune.service', 'ActiveState', 'failed');
      setProp('afldb-isr-prune.service', 'Result', 'timeout');
      expect(st().stdout).toMatch(/prune_result=timeout\/0 .*reasons=prune-failed/);
    });

    it('LOW when the last COMPLETED prune is older than 2 h, or none is recorded, or the unit is not installed', () => {
      completed(121 * 60);
      expect(st().stdout).toMatch(/prune_age_min=121 reasons=prune-age>120min\n$/);
      rmSync(lastFile());
      expect(st().stdout).toMatch(/prune_result=success\/unknown prune_age_min=unknown reasons=prune-never-completed\n$/);
      writeFileSync(lastFile(), 'garbage\n');
      expect(st().stdout).toMatch(/reasons=prune-never-completed\n$/);
      completed(10 * 60);
      setProp('afldb-isr-prune.service', 'LoadState', 'not-found');
      expect(st().stdout).toMatch(/reasons=prune-unit-not-loaded\n$/);
    });

    // Astra review of PR #17, finding 3: a start or a timer trigger is an attempt, not a completed prune.
    it('repeated lock skips and timer triggers do not keep the status OK', () => {
      completed(121 * 60);
      setProp('afldb-isr-prune.service', 'ExecMainStatus', '75'); // SuccessExitStatus=75: Result stays success
      setProp('afldb-isr-prune.service', 'ExecMainStartTimestamp', sdTime(NOW - 60));
      setProp('afldb-isr-prune.timer', 'LastTriggerUSec', sdTime(NOW - 60));
      const r = st();
      expect(r.status).toBe(1);
      expect(r.stdout).toMatch(/prune_result=success\/0 prune_age_min=121 reasons=prune-age>120min\n$/);
      // and the reverse error: systemd lost the service timestamps, but a completed prune is recorded
      completed(60);
      setProp('afldb-isr-prune.service', 'ExecMainStartTimestamp', '');
      setProp('afldb-isr-prune.timer', 'LastTriggerUSec', '');
      expect(st().stdout).toMatch(/^AFLDB_DISK_STATUS OK .* prune_age_min=1\n$/);
    });

    // Astra review of PR #17, finding 8: a failure replaced by a later successful run is still sampled by one pull.
    it('LOW while a recorded problem is inside its window, even after a later successful run', () => {
      completed(8 * 60); // the :22 run succeeded
      writeFileSync(eventFile(), `at=${NOW - 40 * 60} kind=failed rc=4\n`); // the :07 run failed
      const r = st();
      expect(r.status).toBe(1);
      expect(r.stdout).toMatch(/prune_result=success\/0 prune_age_min=8 reasons=prune-failed-recent\n$/);
      writeFileSync(eventFile(), `at=${NOW - 40 * 60} kind=slow rc=0\n`); // a stall that resolved between pulls
      expect(st().stdout).toMatch(/reasons=prune-slow-recent\n$/);
      writeFileSync(eventFile(), `at=${NOW - 76 * 60} kind=failed rc=4\n`);
      expect(st().status).toBe(0); // older than the 75 minute window: already sampled by an earlier pull
    });

    // Astra re-review of PR #17, finding 3: failure evidence the wrapper could not, or did not yet, record.
    it('LOW for a start marker with no run in progress, without waiting for a later wrapper run', () => {
      const started = join(ws, 'ops', 'isr-prune.started');
      completed(8 * 60); // a recent genuine success, unit Result=success, no event: this used to read OK
      writeFileSync(started, `${NOW - 5 * 60}\n`); // the :22 run was killed outright
      const r = st();
      expect(r.status).toBe(1);
      expect(r.stdout).toMatch(/prune_result=success\/0 prune_age_min=8 reasons=prune-interrupted\n$/);
      writeFileSync(started, 'garbage\n');
      expect(st().stdout).toMatch(/reasons=prune-interrupted\n$/);
      // a run that started after the unit state was read (marker younger than 60 s) is not an interruption
      writeFileSync(started, `${NOW - 5}\n`);
      expect(st().status).toBe(0);
      // a run in progress owns its marker; a stalled one is reported by the stall rule
      writeFileSync(started, `${NOW - 5 * 60}\n`);
      setProp('afldb-isr-prune.service', 'ActiveState', 'activating');
      setProp('afldb-isr-prune.service', 'ExecMainStartTimestamp', sdTime(NOW - 5 * 60));
      expect(st().status).toBe(0);
    });

    it.skipIf(process.getuid?.() === 0)('LOW when the state directory cannot be written, even with a recent success on record', () => {
      chmodSync(join(ws, 'ops'), 0o555);
      try {
        const r = st();
        expect(r.status).toBe(1);
        expect(r.stdout).toMatch(/prune_result=success\/0 prune_age_min=10 reasons=prune-state-unwritable\n$/);
      } finally {
        chmodSync(join(ws, 'ops'), 0o755);
      }
    });

    // Astra review of PR #17, finding 7: a partial traversal is not a measurement.
    it.skipIf(process.getuid?.() === 0)('LOW when the serving tree cannot be fully read (no partial count or size)', () => {
      const hidden = join(ws, 'releases', 'r1', '.next', 'standalone', '.next', 'server', 'app', 'hidden');
      mkdirSync(hidden);
      writeFileSync(join(hidden, 'f'), 'x');
      chmodSync(hidden, 0o000);
      try {
        const r = st();
        expect(r.status).toBe(1);
        expect(r.stdout).toMatch(/app_files=unknown app_mib=unknown .*reasons=files-unknown,size-unknown\n$/);
      } finally {
        chmodSync(hidden, 0o755);
      }
    });

    // Astra third review of PR #17, MED: the status measures the directory the wrapper prunes, not a link to it.
    it('measures the physical serving tree when the serving path is a symlink, and is LOW when it leaves the release or cannot be entered', () => {
      const inner = join(ws, 'releases', 'r2', 'real-app');
      mkdirSync(join(inner, 'players'), { recursive: true });
      for (let i = 0; i < 6; i++) writeFileSync(join(inner, 'players', `p${i}.html`), 'x'.repeat(4096));
      mkdirSync(join(ws, 'releases', 'r2', '.next', 'standalone', '.next', 'server'), { recursive: true });
      symlinkSync(inner, join(ws, 'releases', 'r2', '.next', 'standalone', '.next', 'server', 'app'));
      startApp(join(ws, 'releases', 'r2'));
      const r = st();
      expect(r.status, r.stdout).toBe(0);
      expect(r.stdout).toMatch(/ app_files=6 /);
      expect(st({ AFLDB_DISK_MAX_APP_FILES: '5' }).stdout).toMatch(/app_files=6 .*reasons=files>5\n$/);
      // a serving path that a link takes out of the running release is not measured and raises the alarm
      const outside = release('elsewhere');
      mkdirSync(join(ws, 'releases', 'r3', '.next', 'standalone', '.next', 'server'), { recursive: true });
      symlinkSync(outside, join(ws, 'releases', 'r3', '.next', 'standalone', '.next', 'server', 'app'));
      startApp(join(ws, 'releases', 'r3'));
      const out = st();
      expect(out.status).toBe(1);
      expect(out.stdout).toMatch(/app_files=unknown app_mib=unknown .*reasons=app-tree-outside-release,files-unknown,size-unknown\n$/);
      // Astra fourth review of PR #17, LOW: a link to a directory this user can stat but not enter cannot be resolved;
      // it is not measured as the link alone (which read OK) but fails closed. Root enters any directory: skipped as root.
      if (process.getuid?.() !== 0) {
        const shut = join(ws, 'releases', 'r4', 'real-app');
        mkdirSync(join(shut, 'players'), { recursive: true });
        for (let i = 0; i < 6; i++) writeFileSync(join(shut, 'players', `p${i}.html`), 'x'.repeat(4096));
        mkdirSync(join(ws, 'releases', 'r4', '.next', 'standalone', '.next', 'server'), { recursive: true });
        symlinkSync(shut, join(ws, 'releases', 'r4', '.next', 'standalone', '.next', 'server', 'app'));
        startApp(join(ws, 'releases', 'r4'));
        chmodSync(shut, 0o600);
        try {
          const closed = st();
          expect(closed.status, closed.stdout).toBe(1);
          expect(closed.stdout).toMatch(/app_files=unknown app_mib=unknown .*reasons=files-unknown,size-unknown\n$/);
        } finally {
          chmodSync(shut, 0o755);
        }
      }
    });

    it('LOW on the disk thresholds and when the web service is down', () => {
      expect(st({ AFLDB_DISK_MAX_APP_FILES: '3' }).stdout).toMatch(/app_files=4 .*reasons=files>3\n$/);
      expect(st({ AFLDB_DISK_MAX_APP_MIB: '0', AFLDB_DISK_MAX_APP_FILES: '99' }).stdout).toMatch(/reasons=size>0MiB\n$/);
      expect(st({ AFLDB_DISK_MIN_FREE_GIB: '999999' }).stdout).toMatch(/reasons=free<999999GiB\n$/);
      setProp('afldb.service', 'ActiveState', 'failed');
      const r = st();
      expect(r.status).toBe(1);
      expect(r.stdout).toMatch(/^AFLDB_DISK_STATUS LOW free_gib=unknown app_files=unknown app_mib=unknown .*reasons=app-not-active\n$/);
    });
  });

  describe('afldb-disk-check.sh (the streamanator pull)', () => {
    const check = (out: string, rc: number, alarm?: string) => {
      writeFileSync(join(ws, 'bin', 'ssh'), `#!/bin/sh\nprintf '%s\\n' "$STUB_OUT"\nexit ${rc}\n`);
      chmodSync(join(ws, 'bin', 'ssh'), 0o755);
      const extra: Record<string, string> = { STUB_OUT: out, AFLDB_OPS_STATE: join(ws, 'state'), AFLDB_PROD_SSH: 'arm@afldb-disk.invalid' };
      if (alarm !== undefined) extra.AFLDB_ALARM_CMD = alarm;
      return spawnSync('sh', [CHECK], { encoding: 'utf8', env: env(extra) });
    };
    const sink = () => (existsSync(join(ws, 'sink')) ? readFileSync(join(ws, 'sink'), 'utf8') : '');

    it('OK answer: exit 0, logged, no alarm', () => {
      const r = check('AFLDB_DISK_STATUS OK free_gib=40.1 app_files=767 app_mib=700 prune_result=success/0 prune_age_min=9', 0, `cat >> ${join(ws, 'sink')}`);
      expect(r.status).toBe(0);
      expect(sink()).toBe('');
      expect(readFileSync(join(ws, 'state', 'disk-check.log'), 'utf8')).toMatch(/ rc=0 AFLDB_DISK_STATUS OK /);
    });

    it('LOW, unreachable, or an unexpected rc 0 answer raise the alarm through AFLDB_ALARM_CMD', () => {
      const dest = `cat >> ${join(ws, 'sink')}`;
      expect(check('AFLDB_DISK_STATUS LOW free_gib=12.0 app_files=1 app_mib=1 prune_result=exit-code/4 prune_age_min=3 reasons=free<20GiB,prune-failed', 1, dest).status).toBe(1);
      expect(sink()).toMatch(/^AFLDB disk check alarm rc=1 .*\nAFLDB_DISK_STATUS LOW .*prune-failed\n$/);
      expect(check('ssh: connect to host afldb-disk.invalid port 22: failure', 255, dest).status).toBe(1);
      expect(check('AFLDB_SETTLE_STATUS OK', 0, dest).status).toBe(1); // the key runs the wrong script
      expect(sink().match(/^AFLDB disk check alarm/gm)).toHaveLength(3);
    });

    it('no destination: logged only, exit 3; a failing destination: exit 4', () => {
      expect(check('AFLDB_DISK_STATUS LOW x reasons=prune-failed', 1).status).toBe(3);
      expect(readFileSync(join(ws, 'state', 'alarms.log'), 'utf8')).toMatch(/AFLDB disk check alarm rc=1/);
      expect(check('AFLDB_DISK_STATUS LOW x reasons=prune-failed', 1, 'exit 9').status).toBe(4);
    });
  });
});
