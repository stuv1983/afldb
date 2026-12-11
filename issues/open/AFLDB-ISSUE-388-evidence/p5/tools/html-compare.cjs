// deploy | ISSUE-388 P5 Classic normalised HTML compare with clientRef pre-step
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P5 (adapted 12 Dec 2026 from p4/tools/html-compare.cjs; plan E1, E1-early, E1-mid, R11-388-03/-10/-17, amendment 15.8, P4-E1-LAYOUT):
// anonymous GET of every route instance of routes.cjs (default group: all) from the Classic CANDIDATE build and the same-day BASE build over
// loopback with the beta cookie, normalised with the baseline normaliser. The documents must be identical once the declared added design
// stylesheet links are removed from BOTH sides; link counts, font preloads, script-element counts and distinct chunk counts are recorded (an
// added script element or a changed chunk count stops S2 and goes to the owner). Redirect routes compare status and Location.
// P5 additions, every one a gate:
//   clientRef pre-step (15.8)  the UUID in input[name="clientRef"] is captured and EVERY occurrence of that string (the attribute and the inlined
//                              flight data) is replaced by one fixed token on both sides BEFORE the frozen normaliser, which is unchanged
//   --self                     base against base: two loads per instance of the same build (default group p5-nl, the NL kinds); every one must be EQUAL.
//                              Acceptance of the pre-step comes first, before any base-versus-candidate comparison
//   --rerun-from <json>        a second run loads only the instances whose entry in that earlier html-compare.json was not ok (R11-388-17); --only a,b names others
//   state assertion (R11-388-03) a /search instance must be in its EXPECTED state on both builds (search-states.cjs); a wrong state is DIFFERENT, never EQUAL
//   layout bytes (P4-E1-LAYOUT) the app/layout-*.js and app/error-*.js chunks each page references are fetched and compared by size and SHA-256, cand vs base
//   build cap (15.7)           the recorded AFLDB_BUILD_WORKERS of the two builds must be equal (build.sh writes p5/build-record.json) or the tool refuses
//   telemetry                  both builds are paced loopback targets (lib-telemetry.cjs): logging /search loads are spaced, ledgered and tagged
// Chunk counts come from the RAW html: distinct /_next/static/chunks/<name> files with the 16-hex content hash stripped.
// Usage: node html-compare.cjs <config.json> [--self] [--rerun-from <html-compare.json>] [--only a,b]
//        node html-compare.cjs --self-test           pure checks of the pre-step and the layout-chunk matcher
//   config: { builds: { cand: { repo, base }, base: { repo, base } }, normaliser, redactor, out, runTag, telemetryDir, passId?, planned?, group? }
// Never prints a secret or a DSN. Raw and normalised HTML stay in the workspace out/ (0600); the committable evidence is the JSON.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { pick, accepts, locationOk } = require('./routes.cjs');
const { makeTarget, readEnv, betaCookie, assertSameBuildCap } = require('./lib-telemetry.cjs');
const { stateFor } = require('./search-states.cjs');

const ZERO_UUID = '00000000-0000-4000-8000-000000000000';
const SHEET_LINK = /<link rel="stylesheet" href="\/_next\/static\/\[hashed\]" data-precedence="next"\/>/g;
const LAYOUT_RE = /\/_next\/static\/chunks\/app\/(?:[^"'\s)<>,?]*\/)?(?:layout|error)-[0-9a-f]{16}\.js/g;
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const mkdir = (p) => fs.mkdirSync(p, { recursive: true, mode: 0o700 });
const sheetLinks = (html) => (html.match(SHEET_LINK) || []).length;
const stripSheetLinks = (html) => html.replace(SHEET_LINK, '');
const scriptTags = (html) => (html.match(/<script\b/g) || []).length;
const chunkNames = (raw) => [...new Set([...raw.matchAll(/\/_next\/static\/chunks\/([^"'\s)<>,?]+)/g)].map((m) => m[1].replace(/-[0-9a-f]{16}(?=\.js$)/, '')))].sort();
const layoutUrls = (raw) => [...new Set(raw.match(LAYOUT_RE) || [])].sort();
const unhash = (u) => u.replace(/-[0-9a-f]{16}(?=\.js$)/, '');

// 15.8: capture the clientRef UUID and replace every occurrence with one fixed token. A page with no clientRef input is returned unchanged.
function preStep(raw) {
  const tag = raw.match(/<input\b[^>]*\bname="clientRef"[^>]*>/i);
  const v = tag && tag[0].match(/\svalue="([^"]*)"/i);
  const ref = v ? v[1] : null;
  if (!ref) return { html: raw, ref: null, count: 0, length: 0 };
  const parts = raw.split(ref);
  return { html: parts.join(ZERO_UUID), ref, count: parts.length - 1, length: ref.length };
}
function firstDiff(a, b) {
  const n = Math.min(a.length, b.length);
  let i = 0; while (i < n && a[i] === b[i]) i += 1;
  if (i === n && a.length === b.length) return null;
  return { at: i, cand: a.slice(Math.max(0, i - 120), i + 200), base: b.slice(Math.max(0, i - 120), i + 200) };
}

if (process.argv[2] === '--self-test') {
  const assert = require('node:assert/strict');
  const u1 = '8f14e45f-ceea-4e7b-9d1a-2c3b4a5d6e7f'; const u2 = '1b4e28ba-2fa1-41d2-883f-0016d3cca427';
  const page = (u) => `<main><input type="hidden" name="clientRef" value="${u}"/></main><script>self.__next_f.push([1,"{\\"clientRef\\":\\"${u}\\"}"])</script>`;
  const a = preStep(page(u1)); const b = preStep(page(u2));
  assert.equal(a.html, b.html, 'two loads with different UUIDs are equal after the pre-step');
  assert.equal(a.count, 2); assert.equal(a.ref, u1); assert.ok(!a.html.includes(u1) && a.html.includes(ZERO_UUID));
  assert.equal(ZERO_UUID.length, 36);
  assert.deepEqual(preStep('<main>no ref</main>'), { html: '<main>no ref</main>', ref: null, count: 0, length: 0 });
  const raw = '<script src="/_next/static/chunks/app/layout-0123456789abcdef.js"></script><script src="/_next/static/chunks/app/players/%5Bslug%5D/error-fedcba9876543210.js"></script><script src="/_next/static/chunks/app/page-0123456789abcdef.js"></script>';
  assert.deepEqual(layoutUrls(raw).map(unhash), ['/_next/static/chunks/app/layout.js', '/_next/static/chunks/app/players/%5Bslug%5D/error.js']);
  assert.equal(firstDiff('abc', 'abc'), null); assert.equal(firstDiff('abc', 'abd').at, 2);
  console.log('html-compare self-test: clientRef pre-step equalises two loads (2 occurrences replaced), layout and error chunk matcher finds 2 of 3 chunks');
  process.exit(0);
}

const argv = process.argv.slice(2);
const cfg = JSON.parse(fs.readFileSync(argv[0], 'utf8'));
const flag = (n) => { const i = argv.indexOf(n); return i > 0 ? argv[i + 1] : null; };
const SELF = argv.includes('--self');
if (SELF) cfg.builds.cand = { ...cfg.builds.base };   // the second load of the same build
const { normaliseHtml } = require(cfg.normaliser);
const { redactEmails } = require(cfg.redactor);
const OUT = cfg.out;
const env = readEnv(path.join(cfg.builds.base.repo, '.env'));
const cookie = `afldb_beta=${betaCookie(env)}; afldb_consent=declined`;
const mkTarget = (b, label) => makeTarget({ cls: 'loopback', base: cfg.builds[b].base, build: label, tool: 'html-compare', telemetryDir: cfg.telemetryDir,
  passId: cfg.passId, planned: cfg.planned, runTag: cfg.runTag });
const T = { cand: mkTarget('cand', SELF ? 'base-b' : 'cand'), base: mkTarget('base', SELF ? 'base-a' : 'base') };
const meta = { startedAt: new Date().toISOString(), mode: SELF ? 'self (base against base)' : 'cand vs base', builds: {}, fetch: [] };
const layoutCache = { cand: new Map(), base: new Map() };
async function layoutInfo(b, url) {
  if (!layoutCache[b].has(url)) {
    const r = await T[b].get(url, { accept: '*/*', cookie });
    layoutCache[b].set(url, { name: unhash(url), status: r.status, bytes: r.body.length, sha256: sha256(r.body) });
  }
  return layoutCache[b].get(url);
}

async function main() {
  mkdir(OUT);
  if (!SELF) meta.buildCap = assertSameBuildCap(cfg.builds.cand.repo, cfg.builds.base.repo);
  let routes = pick(cfg.group || (SELF ? 'p5-nl' : 'all'));
  const rerun = flag('--rerun-from');
  const only = flag('--only');
  if (rerun) {
    const prior = JSON.parse(fs.readFileSync(rerun, 'utf8')).results;
    const differed = new Set(prior.filter((r) => !r.ok).map((r) => r.name));
    routes = routes.filter((r) => differed.has(r.name));
    meta.rerunOf = { file: path.basename(rerun), differed: [...differed] };
    if (routes.length === 0) { console.log('html-compare: nothing differed in the earlier run; nothing to re-run'); process.exit(0); }
  }
  if (only) { const names = new Set(only.split(',')); routes = routes.filter((r) => names.has(r.name)); }
  for (const b of ['cand', 'base']) {
    meta.builds[b] = { base: cfg.builds[b].base, buildId: fs.readFileSync(path.join(cfg.builds[b].repo, '.next/BUILD_ID'), 'utf8').trim() };
  }
  const results = [];
  for (const route of routes) {
    const rec = { name: route.name, path: route.path, group: route.group, logging: route.logging };
    const norm = {}; const loc = {}; const chunks = {};
    for (const b of ['cand', 'base']) {
      const resp = await T[b].get(route.path, { cookie });
      const { status, body } = resp;
      loc[b] = resp.location ?? null;
      meta.fetch.push({ build: b, name: route.name, status, at: new Date().toISOString(), cache: resp.headers['x-nextjs-cache'] ?? null, cacheControl: resp.headers['cache-control'] ?? null });
      if (!accepts(route).includes(status)) throw new Error(`${b} ${route.path} status ${status}, expected ${accepts(route).join('|')}`);
      const raw = body.toString('utf8');
      const pre = preStep(raw);
      const n = normaliseHtml(pre.html, { buildId: meta.builds[b].buildId });
      mkdir(path.join(OUT, 'html', b)); mkdir(path.join(OUT, 'norm', b)); mkdir(path.join(OUT, 'norm-redacted', b));
      fs.writeFileSync(path.join(OUT, 'html', b, `${route.name}.html`), body, { mode: 0o600 });
      fs.writeFileSync(path.join(OUT, 'norm', b, `${route.name}.html`), n, { mode: 0o600 });
      fs.writeFileSync(path.join(OUT, 'norm-redacted', b, `${route.name}.html`), redactEmails(n), { mode: 0o600 });
      norm[b] = n;
      chunks[b] = chunkNames(raw);
      const layout = [];
      for (const u of layoutUrls(raw)) layout.push(await layoutInfo(b, u));
      rec[b] = { status, location: loc[b], rawSha256: sha256(body), normSha256: sha256(Buffer.from(n)), bytes: body.length,
        stylesheetLinks: sheetLinks(n), fontPreloads: (n.match(/<link[^>]*\sas="font"/g) || []).length, scriptTags: scriptTags(n), chunkCount: chunks[b].length,
        clientRef: { present: pre.ref !== null, occurrencesReplaced: pre.count, length: pre.length }, layout,
        state: stateFor(route, raw, status, { strict: true }) };
    }
    rec.equalCandBaseExact = norm.cand === norm.base;
    rec.addedStylesheetLinks = rec.cand.stylesheetLinks - rec.base.stylesheetLinks;
    rec.addedScriptTags = rec.cand.scriptTags - rec.base.scriptTags;
    rec.addedChunks = rec.cand.chunkCount - rec.base.chunkCount;
    rec.chunksOnlyCand = chunks.cand.filter((c) => !chunks.base.includes(c));
    rec.chunksOnlyBase = chunks.base.filter((c) => !chunks.cand.includes(c));
    for (const b of ['cand', 'base']) norm[b] = stripSheetLinks(norm[b]);
    rec.equalCandBase = norm.cand === norm.base && rec.cand.status === rec.base.status && loc.cand === loc.base;
    rec.redirectOk = !route.location || (locationOk(route, loc.cand) && locationOk(route, loc.base));
    rec.layoutEqual = JSON.stringify(rec.cand.layout.map((l) => [l.name, l.status, l.bytes, l.sha256])) === JSON.stringify(rec.base.layout.map((l) => [l.name, l.status, l.bytes, l.sha256]));
    rec.clientRefCountsEqual = rec.cand.clientRef.occurrencesReplaced === rec.base.clientRef.occurrencesReplaced;
    rec.stateOk = rec.cand.state.ok && rec.base.state.ok;
    rec.firstDiff = rec.equalCandBase ? null : firstDiff(norm.cand, norm.base);
    rec.ok = rec.equalCandBase && rec.addedStylesheetLinks >= 0 && rec.addedScriptTags === 0 && rec.addedChunks === 0
      && rec.cand.fontPreloads === rec.base.fontPreloads && rec.redirectOk && rec.layoutEqual && rec.clientRefCountsEqual && rec.stateOk;
    results.push(rec);
  }
  meta.finishedAt = new Date().toISOString();
  meta.telemetry = { cand: T.cand.report(), base: T.base.report() };
  const failing = results.filter((r) => !r.ok).length;
  const linkCounts = [...new Set(results.map((r) => `${r.cand.stylesheetLinks}/${r.base.stylesheetLinks}`))].sort();
  fs.writeFileSync(path.join(OUT, 'html-compare.json'), JSON.stringify({ meta, summary: { routes: results.length, failing, linkCountsCandBase: linkCounts,
    routesWithChunkOrScriptDifference: results.filter((r) => r.addedChunks !== 0 || r.addedScriptTags !== 0).map((r) => r.name),
    routesWithLayoutByteDifference: results.filter((r) => !r.layoutEqual).map((r) => r.name),
    routesInWrongState: results.filter((r) => !r.stateOk).map((r) => ({ name: r.name, cand: r.cand.state.problems, base: r.base.state.problems })),
    loggingInstances: results.filter((r) => r.logging).length }, results }, null, 2));
  for (const r of results) {
    console.log(`${r.name.padEnd(42)} ${r.ok ? 'EQUAL' : 'DIFFERENT'} cand=base(declared links removed):${r.equalCandBase} exact:${r.equalCandBaseExact} `
      + `links cand/base:${r.cand.stylesheetLinks}/${r.base.stylesheetLinks} fontPreload cand/base:${r.cand.fontPreloads}/${r.base.fontPreloads} `
      + `scripts cand/base:${r.cand.scriptTags}/${r.base.scriptTags} chunks cand/base:${r.cand.chunkCount}/${r.base.chunkCount} layout:${r.layoutEqual} `
      + `state:${r.cand.state.checked ? (r.stateOk ? 'ok' : `WRONG ${[...r.cand.state.problems, ...r.base.state.problems].join('; ')}`) : 'n/a'} `
      + `status:${r.cand.status}/${r.base.status}${r.cand.location || r.base.location ? ` location:${r.cand.location}|${r.base.location} ok:${r.redirectOk}` : ''}`);
  }
  const t = meta.telemetry;
  console.log(`html-compare${SELF ? ' --self' : ''}: ${results.length} routes, ${failing} different; stylesheet links cand/base seen: ${linkCounts.join(', ')}; `
    + `logging loads ${t.cand.logging + t.base.logging}; blocked ${t.cand.blocked.length + t.base.blocked.length}`);
  process.exit(failing ? 1 : 0);
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
