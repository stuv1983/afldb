// deploy | ISSUE-388 P5 shared one-fetch-per-instance HTTP reader cache
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P5 (new, 12 Dec 2026; amendments 15.6 volume reduction 1, R11-388-17): body-witness.cjs and seo-compare.cjs read the same
// page of the same build. Each instance is fetched ONCE per build per pass: the first reader stores status, Location, a few headers and
// the body under <cacheDir>/<passId>/, the second reads that file and sends nothing (so no second logging load and no second ledger line).
// A reader passes cfg.cacheDir and cfg.passId; without both there is no cache (every read is a real request through the pacer).
// The cache lives in the workspace (0600 files); it holds anonymous public page bodies only.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const KEEP = ['x-nextjs-cache', 'cache-control', 'content-type', 'x-afldb-worker', 'x-afldb-build', 'location'];

// target: a lib-telemetry target; route: a routes.cjs entry or any { path }; opt: { cookie, accept }; cache: { dir, passId } | null
async function sharedGet(target, route, opt, cache) {
  const key = crypto.createHash('sha256').update(`${target.base}|${route.path}`).digest('hex').slice(0, 24);
  const dir = cache && cache.dir && cache.passId ? path.join(cache.dir, String(cache.passId)) : null;
  if (dir) {
    const meta = path.join(dir, `${key}.json`);
    if (fs.existsSync(meta)) {
      const m = JSON.parse(fs.readFileSync(meta, 'utf8'));
      return { status: m.status, location: m.location, headers: m.headers, body: fs.readFileSync(path.join(dir, `${key}.body`)), cached: true };
    }
  }
  const res = await target.get(route.path, opt || {});
  if (dir) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(path.join(dir, `${key}.body`), res.body, { mode: 0o600 });
    const headers = Object.fromEntries(KEEP.filter((k) => res.headers[k] !== undefined).map((k) => [k, res.headers[k]]));
    fs.writeFileSync(path.join(dir, `${key}.json`), JSON.stringify({ path: route.path, base: target.base, status: res.status, location: res.location, headers }), { mode: 0o600 });
  }
  return { status: res.status, location: res.location, headers: res.headers, body: res.body, cached: false };
}

module.exports = { sharedGet };
