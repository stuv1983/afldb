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
//   layout/error chunks (E1-early F-001 ruling, replaces the P4-E1-LAYOUT byte gate) the app/**/layout-*.js and app/**/error-*.js chunks each page references are
//                              fetched for cand and base. GATE: same chunk NAMES (route path part, hash stripped) in the same order, same HTTP status, and EQUAL
//                              MODULE BODIES AFTER MASKING (the webpack chunk is split into its modules; numeric module and chunk ids and the 40+ hex server-action ids
//                              in createServerReference("...") are masked; the multisets of masked bodies are compared, an empty module counts like any other).
//                              Raw bytes and SHA-256 per side are INFO only (layoutBytesInfo): two separately built workspaces never agree on them.
//                              Any added, removed or changed module is a difference and is printed with the first 300 characters of its text.
//   build cap (15.7)           the recorded AFLDB_BUILD_WORKERS of the two builds must be equal (build.sh writes p5/build-record.json) or the tool refuses
//   telemetry                  both builds are paced loopback targets (lib-telemetry.cjs): logging /search loads are spaced, ledgered and tagged
// Chunk counts come from the RAW html: distinct /_next/static/chunks/<name> files with the 16-hex content hash stripped.
// Usage: node html-compare.cjs <config.json> [--self] [--rerun-from <html-compare.json>] [--only a,b]
//        node html-compare.cjs --self-test           pure checks of the pre-step, the layout-chunk matcher and the masked module comparison
//        node html-compare.cjs --chunk-files <cand .next/static/chunks/app> <base .next/static/chunks/app> [out.json] [--names /layout.js,/error.js]
//                                                    the masked gate over every layout-*.js / error-*.js file of two build directories (no request is sent);
//                                                    --names restricts it to the chunk names a page set references (the others are not read)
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
const unhash = (u) => u.replace(/-[0-9a-f]{16}(?=\.js$)/, '');
const layoutUrls = (raw) => [...new Set(raw.match(LAYOUT_RE) || [])].sort((a, b) => (unhash(a) < unhash(b) ? -1 : unhash(a) > unhash(b) ? 1 : 0));

// ---- E1-early F-001: masked module comparison of a webpack chunk (logic of the E1-early chunkperm.cjs scratch tool, no dependency) -----------------------
// A chunk is `(self.webpackChunk_N_E=...).push([[chunkIds],{<id>:(e,t,r)=>{...},<id>:()=>{},...},e=>{e.O(0,[ids],()=>e(e.s=<entry id>)),_N_E=e.O()}]);`.
// Pieces: the head, every module (split where `,<id>:<arrow function>` starts), the runtime tail. Masked: the leading module id, a webpack require call
// `t(95155)`, `.bind(t,17267)`, `.e(1234)`, `.s=55506`, the chunk id lists, and any 40+ hex string given to createServerReference. Nothing else is masked, so a changed
// string or number literal, an added module, a removed module (an empty `NNN:()=>{}` included) or changed code is a difference.
const ACTION_RE = /(createServerReference\)?\()"[0-9a-f]{40,}"/g;
const MODULE_SPLIT = /,(?=\d+:(?:\([\w$,\s]*\)=>|[\w$]+=>|function\s*\())/;
const RUNTIME_RE = /\},([\w$]+)=>\{\1\.O\(/g;
const maskPiece = (s) => s
  .replace(ACTION_RE, '$1"ACTIONID"')
  .replace(/^\d+:/, '#:')
  .replace(/(?<![.\w$])([A-Za-z_$]{1,2})\(\d{2,}\)/g, '$1(#)')
  .replace(/\.bind\(([\w$]+),\d+/g, '.bind($1,#')
  .replace(/\.e\(\d+\)/g, '.e(#)')
  .replace(/\.s=\d+/g, '.s=#')
  .replace(/\.O\(0,\[[\d,\s]*\]/g, '.O(0,[#]')
  .replace(/\[\[[\d,\s]*\]/g, '[[#]');
function chunkPieces(text) {
  const p = text.indexOf('push([[');
  const open = p < 0 ? -1 : text.indexOf('{', p);
  let tailAt = -1;
  for (const m of text.matchAll(RUNTIME_RE)) tailAt = m.index;
  if (open < 0 || tailAt < open) return [`whole:${maskPiece(text)}`];
  return [`head:${maskPiece(text.slice(0, open + 1))}`, ...text.slice(open + 1, tailAt).split(MODULE_SPLIT).map((m) => `module:${maskPiece(m)}`), `tail:${maskPiece(text.slice(tailAt))}`];
}
const countMap = (list) => { const m = new Map(); for (const x of list) m.set(x, (m.get(x) || 0) + 1); return m; };
// Multiset comparison; the lists carry the first 300 characters of each module that has no partner on the other side.
function compareChunks(candText, baseText) {
  const a = chunkPieces(candText); const b = chunkPieces(baseText);
  const ca = countMap(a); const cb = countMap(b);
  const onlyCand = []; const onlyBase = [];
  for (const [k, n] of ca) for (let i = cb.get(k) || 0; i < n; i += 1) onlyCand.push(k.slice(0, 300));
  for (const [k, n] of cb) for (let i = ca.get(k) || 0; i < n; i += 1) onlyBase.push(k.slice(0, 300));
  return { equal: onlyCand.length === 0 && onlyBase.length === 0, modulesCand: a.length, modulesBase: b.length, onlyCand, onlyBase,
    maskedSha256Cand: sha256(Buffer.from([...a].sort().join('\n'))), maskedSha256Base: sha256(Buffer.from([...b].sort().join('\n'))) };
}
// The gate for one page: the same chunk names in the same order, the same status, equal masked bodies. `c` and `b` are lists of { name, status, text }.
function layoutGate(c, b) {
  const problems = []; const diffs = [];
  if (JSON.stringify(c.map((x) => x.name)) !== JSON.stringify(b.map((x) => x.name))) problems.push(`chunk names differ: cand [${c.map((x) => x.name).join(', ')}] base [${b.map((x) => x.name).join(', ')}]`);
  else for (let i = 0; i < c.length; i += 1) {
    if (c[i].status !== b[i].status) problems.push(`${c[i].name} status ${c[i].status}/${b[i].status}`);
    const d = compareChunks(c[i].text, b[i].text);
    if (!d.equal) { diffs.push({ name: c[i].name, ...d }); problems.push(`${c[i].name}: masked modules differ (only cand ${d.onlyCand.length}, only base ${d.onlyBase.length})`); }
  }
  return { equal: problems.length === 0, problems, diffs };
}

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
  // F-001: the masked module comparison. Chunk A and chunk B are the same code built twice: every module id, chunk id, entry id and server-action id differs,
  // the module order differs, the id lengths differ.
  const act = (h) => h.repeat(42).slice(0, 42);
  const modsOf = (o) => [`${o.m1}:(e,a,s)=>{"use strict";var r=s(${o.r1}),l=s(12115);let n=(0,t.createServerReference)("${act(o.act)}",t.callServer,void 0);a.x=n;let k={label:"Accept all",max:200}}`,
    `${o.m2}:()=>{}`, `${o.m3}:e=>{e.exports=function(){return s.e(${o.lazy}).then(s.bind(s,${o.r2}))}}`];
  const wrap = (o, list) => `(self.webpackChunk_N_E=self.webpackChunk_N_E||[]).push([[${o.chunk}],{${list.join(',')}},e=>{e.O(0,[${o.runtime}],()=>e(e.s=${o.entry})),_N_E=e.O()}]);`;
  const oa = { chunk: 7177, m1: 492, r1: 95155, act: 'a', m2: 30772, m3: 48750, lazy: 4321, r2: 22222, runtime: '4456,5326,1470', entry: 55506 };
  const ob = { chunk: 8039, m1: 12617, r1: 17267, act: 'b', m2: 7, m3: 123456, lazy: 98765, r2: 333, runtime: '8500,8441', entry: 15734 };
  const A = wrap(oa, modsOf(oa)); const B = wrap(ob, modsOf(ob));
  assert.notEqual(A, B);
  assert.equal(compareChunks(A, B).equal, true, 'only ids and action ids changed: equal');
  assert.equal(compareChunks(A, B).modulesCand, 5, 'head, three modules (one empty), tail');
  const [b1, b2, b3] = modsOf(ob);
  assert.equal(compareChunks(A, wrap(ob, [b2, b3, b1])).equal, true, 'module order does not matter (the empty module moved first)');
  const added = compareChunks(A, wrap(ob, [...modsOf(ob), '555:(e,t,r)=>{r.d(t,{DesignShell:()=>9})}']));
  assert.equal(added.equal, false, 'an added module is a difference'); assert.equal(added.onlyBase.length, 1); assert.match(added.onlyBase[0], /^module:#:\(e,t,r\)=>\{r\.d\(t,\{DesignShell/); assert.equal(added.onlyCand.length, 0);
  const changed = compareChunks(A, B.replace('"Accept all"', '"Accept every"'));
  assert.equal(changed.equal, false, 'a changed string literal is a difference'); assert.equal(changed.onlyCand.length, 1); assert.equal(changed.onlyBase.length, 1); assert.match(changed.onlyBase[0], /Accept every/);
  assert.equal(compareChunks(A, B.replace('max:200', 'max:201')).equal, false, 'a changed numeric literal is a difference');
  assert.equal(compareChunks(A, wrap(ob, [b1, b3])).equal, false, 'a removed empty module is a difference');
  assert.equal(compareChunks(A, wrap(ob, [b1, b2, '8:()=>{}', b3])).onlyBase.length, 1, 'an added empty module counts like any other');
  const mk = (name, status, text) => ({ name, status, text });
  assert.equal(layoutGate([mk('/a/layout.js', 200, A)], [mk('/a/layout.js', 200, B)]).equal, true);
  assert.equal(layoutGate([mk('/a/layout.js', 200, A)], [mk('/a/layout.js', 404, B)]).equal, false, 'status is part of the gate');
  assert.equal(layoutGate([mk('/a/layout.js', 200, A)], [mk('/b/layout.js', 200, B)]).equal, false, 'names are part of the gate');
  assert.equal(layoutGate([mk('/a/layout.js', 200, A), mk('/a/error.js', 200, B)], [mk('/a/error.js', 200, B), mk('/a/layout.js', 200, A)]).equal, false, 'order is part of the gate');
  assert.equal(layoutGate([mk('/a/layout.js', 200, A)], []).equal, false, 'a missing chunk is a difference');
  assert.equal(layoutGate([], []).equal, true, 'a page that references none is trivially equal');
  console.log('html-compare self-test: clientRef pre-step equalises two loads (2 occurrences replaced), layout and error chunk matcher finds 2 of 3 chunks, '
    + 'masked module gate: ids and action ids ignored, order ignored, an added module, a changed string or number, a removed empty module, a status, name or order change all differ');
  process.exit(0);
}

// --chunk-files <cand app dir> <base app dir> [out.json]: the masked gate over two directories of built chunks (no request, no secret, no database).
if (process.argv[2] === '--chunk-files') {
  const [, , , candDir, baseDir] = process.argv;
  const rest = process.argv.slice(5); const ni = rest.indexOf('--names');
  const wanted = ni >= 0 ? new Set(rest[ni + 1].split(',')) : null;
  const outFile = rest.find((x, i) => !x.startsWith('--') && (ni < 0 || i !== ni + 1));
  const walk = (d, rel = '') => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name), `${rel}/${e.name}`)
    : /^(layout|error)-[0-9a-f]{16}\.js$/.test(e.name) ? [{ name: unhash(`${rel}/${e.name}`), file: path.join(d, e.name) }] : []));
  const pickNames = (l) => l.filter((x) => !wanted || wanted.has(x.name)).sort((x, y) => (x.name < y.name ? -1 : 1));
  const lists = { cand: pickNames(walk(candDir)), base: pickNames(walk(baseDir)) };
  const load = (l) => l.map((x) => { const buf = fs.readFileSync(x.file); return { name: x.name, status: 200, text: buf.toString('utf8'), bytes: buf.length, sha256: sha256(buf), file: path.basename(x.file) }; });
  const c = load(lists.cand); const b = load(lists.base);
  const g = layoutGate(c, b);
  const rep = { gate: 'masked module bodies (E1-early F-001)', equal: g.equal, problems: g.problems,
    layoutBytesInfo: { cand: c.map(({ name, file, bytes, sha256: h }) => ({ name, file, bytes, sha256: h })), base: b.map(({ name, file, bytes, sha256: h }) => ({ name, file, bytes, sha256: h })) },
    chunks: g.diffs.length ? g.diffs : c.map((x, i) => ({ name: x.name, ...(({ modulesCand, modulesBase, maskedSha256Cand, maskedSha256Base }) => ({ modulesCand, modulesBase, maskedSha256Cand, maskedSha256Base }))(compareChunks(x.text, b[i] ? b[i].text : '')) })) };
  if (outFile) fs.writeFileSync(outFile, JSON.stringify(rep, null, 2));
  for (const x of c) console.log(`cand ${x.name.padEnd(28)} ${String(x.bytes).padStart(6)} B sha256 ${x.sha256.slice(0, 12)} (${x.file})`);
  for (const x of b) console.log(`base ${x.name.padEnd(28)} ${String(x.bytes).padStart(6)} B sha256 ${x.sha256.slice(0, 12)} (${x.file})`);
  for (const d of g.diffs) { for (const t of d.onlyCand) console.log(`  ONLY CAND ${d.name}: ${t}`); for (const t of d.onlyBase) console.log(`  ONLY BASE ${d.name}: ${t}`); }
  console.log(`html-compare --chunk-files: ${c.length} cand chunks, ${b.length} base chunks, masked module gate ${g.equal ? 'EQUAL' : `DIFFERENT: ${g.problems.join('; ')}`}`);
  process.exit(g.equal ? 0 : 1);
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
const printedDiffs = new Set();
async function layoutInfo(b, url) {
  if (!layoutCache[b].has(url)) {
    const r = await T[b].get(url, { accept: '*/*', cookie });
    layoutCache[b].set(url, { name: unhash(url), status: r.status, bytes: r.body.length, sha256: sha256(r.body), text: r.body.toString('utf8') });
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
    const norm = {}; const loc = {}; const chunks = {}; const layouts = {};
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
      const layout = [];   // { name, status, bytes, sha256, text }: bytes and sha256 are INFO (layoutBytesInfo); the gate reads name, status and the masked text
      for (const u of layoutUrls(raw)) layout.push(await layoutInfo(b, u));
      layouts[b] = layout;
      rec[b] = { status, location: loc[b], rawSha256: sha256(body), normSha256: sha256(Buffer.from(n)), bytes: body.length,
        stylesheetLinks: sheetLinks(n), fontPreloads: (n.match(/<link[^>]*\sas="font"/g) || []).length, scriptTags: scriptTags(n), chunkCount: chunks[b].length,
        clientRef: { present: pre.ref !== null, occurrencesReplaced: pre.count, length: pre.length },
        layoutBytesInfo: layout.map(({ name, status: st, bytes: by, sha256: h }) => ({ name, status: st, bytes: by, sha256: h })),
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
    const gate = layoutGate(layouts.cand, layouts.base);   // E1-early F-001: names, order, status and MASKED module bodies; raw bytes are INFO only
    rec.layoutEqual = gate.equal;
    rec.layoutProblems = gate.problems;
    rec.layoutDiffs = gate.diffs.map((d) => ({ name: d.name, onlyCand: d.onlyCand, onlyBase: d.onlyBase }));
    for (const d of gate.diffs) { const key = `${d.name}|${d.maskedSha256Cand}|${d.maskedSha256Base}`;
      if (!printedDiffs.has(key)) { printedDiffs.add(key); for (const t of d.onlyCand) console.log(`  LAYOUT ONLY CAND ${d.name}: ${t}`); for (const t of d.onlyBase) console.log(`  LAYOUT ONLY BASE ${d.name}: ${t}`); } }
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
    routesWithLayoutMaskedDifference: results.filter((r) => !r.layoutEqual).map((r) => r.name),
    layoutBytesInfoDistinct: [...new Set(results.flatMap((r) => ['cand', 'base'].flatMap((b) => r[b].layoutBytesInfo.map((l) => `${b} ${l.name} ${l.bytes} B ${l.sha256.slice(0, 12)}`))))].sort(),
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
