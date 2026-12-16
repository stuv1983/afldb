'use strict';
// Ad hoc E1 measure v2 (worker, 15 Dec 2026, outside the kit; module comparison by evaluated function sources): every JS chunk the /_not-found document loads, cand vs base, masked-equal.
// Usage: node notfound-chunks.cjs <kit-dir> <cand-repo> <cand-base-url> <base-repo> <base-base-url> <telemetry-dir> <out.json>
// Reads the chunk files from the two build directories (no request beyond the two documents), masks them exactly as html-compare.cjs does
// (module ids, webpack require ids, chunk ids, 40+ hex server-action ids) and compares the multisets of masked modules. Non-logging GETs only, run tag sent by lib-telemetry.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const [kit, candRepo, candBase, baseRepo, baseBase, teleDir, outFile] = process.argv.slice(2);
const { makeTarget, readEnv, betaCookie } = require(path.join(kit, 'lib-telemetry.cjs'));
const ACTION_RE = /(createServerReference\)?\()"[0-9a-f]{40,}"/g;
const MODULE_SPLIT = /,(?=\d+:(?:\([\w$,\s]*\)=>|[\w$]+=>|function\s*\())/;
const maskPiece = (s) => s
  .replace(ACTION_RE, '$1"ACTIONID"')
  .replace(/^\d+:/, '#:')
  .replace(/(\],\{)\d+:/, '$1#:')
  .replace(/(?<![.\w$])([A-Za-z_$]{1,2})\(\d{2,}\)/g, '$1(#)')
  .replace(/\.bind\(([\w$]+),\d+/g, '.bind($1,#')
  .replace(/\.e\(\d+\)/g, '.e(#)')
  .replace(/\.s=\d+/g, '.s=#')
  .replace(/\.O\(0,\[[\d,\s]*\]/g, '.O(0,[#]')
  .replace(/\[\[[\d,\s]*\]/g, '[[#]');
const unhash = (n) => n.replace(/-[0-9a-f]{16}(\.js)$/, '$1');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const env = readEnv(path.join(baseRepo, '.env'));
const cookie = `afldb_beta=${betaCookie(env)}; afldb_consent=declined`;
const mk = (base, label) => makeTarget({ cls: 'loopback', base, build: label, tool: 'notfound-chunks', telemetryDir: teleDir, runTag: 'afldb-issue388-p6' });
const T = { cand: mk(candBase, 'cand'), base: mk(baseBase, 'base') };
const REPO = { cand: candRepo, base: baseRepo };
const chunkUrls = (html) => [...new Set([...html.matchAll(/\/_next\/static\/chunks\/[^"'\\ )>]+?\.js/g)].map((m) => m[0]))];
(async () => {
  const report = { docs: [], equal: true };
  for (const p of ['/afldb-design-check-404', '/aflw/zz-not-a-page']) {
    const doc = {};
    for (const b of ['cand', 'base']) {
      const r = await T[b].get(p, { accept: 'text/html', cookie });
      doc[b] = { status: r.status, urls: chunkUrls(String(r.body ?? r.text ?? '')) };
    }
    const byName = (urls) => new Map(urls.map((u) => [unhash(u.replace('/_next/static/chunks/', '')), u]));
    const c = byName(doc.cand.urls); const bm = byName(doc.base.urls);
    const names = [...new Set([...c.keys(), ...bm.keys()])].sort();
    const rows = [];
    for (const n of names) {
      const cu = c.get(n); const bu = bm.get(n);
      if (!cu || !bu) { rows.push({ name: n, result: 'ONLY-' + (cu ? 'CAND' : 'BASE') }); report.equal = false; continue; }
      const read = (b, u) => fs.readFileSync(path.join(REPO[b], '.next', 'static', 'chunks', decodeURIComponent(u.replace('/_next/static/chunks/', ''))));
      const cb = read('cand', cu); const bb = read('base', bu);
      if (sha(cb) === sha(bb)) { rows.push({ name: n, result: 'BYTE-EQUAL', bytes: cb.length }); continue; }
      // v2 (S4a final head, brief 24): evaluate the chunk in a stub context and compare the multiset of masked module function sources plus the masked runtime function,
      // so that the position of a module in the chunk (webpack assigns entry module ids per build) cannot move text between pieces.
      const vm = require('node:vm');
      const mm = (buf) => { const ctx = { self: {} }; vm.runInNewContext(buf.toString('utf8'), ctx); const [, mods, rt] = ctx.self.webpackChunk_N_E[0]; return [...Object.values(mods).map((f) => maskPiece(f.toString())), ...(rt ? ['RUNTIME:' + maskPiece(rt.toString())] : [])].sort(); };
      const ca = mm(cb); const ba = mm(bb);
      const eq = ca.length === ba.length && ca.every((x, i) => x === ba[i]);
      if (!eq) report.equal = false;
      rows.push({ name: n, result: eq ? 'MASKED-EQUAL' : 'DIFFERENT', candBytes: cb.length, baseBytes: bb.length, modules: `${ca.length}/${ba.length}` });
    }
    report.docs.push({ path: p, status: `${doc.cand.status}/${doc.base.status}`, chunks: names.length, rows });
  }
  fs.writeFileSync(outFile, JSON.stringify(report, null, 2));
  for (const d of report.docs) {
    console.log(`${d.path}: status cand/base ${d.status}; ${d.chunks} chunk(s)`);
    for (const r of d.rows) console.log(`  ${r.result.padEnd(13)} ${r.name}${r.modules ? ` modules ${r.modules} bytes ${r.candBytes}/${r.baseBytes}` : r.bytes ? ` ${r.bytes} B` : ''}`);
  }
  console.log(`notfound-chunks: ${report.equal ? 'ALL EQUAL (byte or masked)' : 'DIFFERENCE FOUND'}`);
  process.exit(report.equal ? 0 : 1);
})().catch((e) => { console.error('notfound-chunks failed:', e.message); process.exit(2); });
