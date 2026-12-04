import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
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

  it('--min-age-minutes N gates on the .meta age', () => {
    const young = run(app, '--min-age-minutes', '1');
    expect(wouldDelete(young.stdout)).toEqual([...NOT_FOUND, 'players/fresh404-1'].sort());
    const old = run(app, '--min-age-minutes', '600');
    expect(old.stdout).toMatch(/entries=0 /);
    expect(run(app, '--min-age-minutes', '1', '--delete').status).toBe(0);
    expect(existsSync(join(app, 'players/fresh404-1.meta'))).toBe(false);
  });

  it('a missing, unknown or invalid argument exits 2 without touching anything', () => {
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

  it.skipIf(process.getuid?.() === 0)('an unreadable .meta stops the run with exit 4 before anything is deleted', () => {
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

  it('never follows or removes anything outside the cache root, even through symlinks', () => {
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
});
