// deploy | Uncapped residual analysis of the Classic HTML equality run
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// Shared-fixes run, S6 worker H6 (20 Dec 2026). Same method as the S5a residual analysis of worker H3 (results/s5a-equal-residual-script.txt), parametrised and
// extended: reads the kit html-compare output directory (html-compare.json plus norm/<cand|base>/<route>.html, after the frozen normaliser), applies ONLY the footer
// third-line mask (M1) of APPROVED-DIFFS.md, tokenises at tag boundaries, `diff -U0`, and separates the `<script src="/_next/static/[hashed]" async="">` / `</script>`
// lines (added chunk references) from every other line. Per route it prints the class:
//   EQUAL         identical after M1
//   SCRIPT-ONLY   only added or removed chunk script lines (F-301 class); the number of script lines per side is recorded
//   BODY          at least one other line differs (listed, at most 40 lines per side)
// For `/players` (and every route whose path starts with /players? or equals /players) the FULL diff lines, scripts included, are printed (review 16 item 4).
// Usage: node s6-h6-residual.cjs <html-compare dir> <out.json>
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const [dir, outJson] = process.argv.slice(2);
if (!dir || !outJson) { console.error('usage: node s6-h6-residual.cjs <html-compare dir> <out.json>'); process.exit(4); }
const res = JSON.parse(fs.readFileSync(path.join(dir, 'html-compare.json'), 'utf8'));
const FO = /Statistics not collected in a given era are shown as “—”, never as zero\./g;
const FN = /Statistics that were not recorded are shown as “—”, “n\/r” or “not rec\.”, depending on the site design\. A zero means the statistic was recorded and the result was zero\./g;
const scr = /^<script src="\/_next\/static\/\[hashed\]" async="">$|^<\/script>$/;
const tok = (h) => h.replace(/></g, '>\n<').split('\n');
const isPlayers = (p) => /^\/players(\?|$)/.test(p);
const out = { equal: 0, scriptOnly: [], body: [], missing: [], players: [] };
for (const r of res.results) {
  const f = (b) => { const p = path.join(dir, 'norm', b, `${r.name}.html`); return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null; };
  let c = f('cand'); let b = f('base');
  if (c === null || b === null) { out.missing.push(r.path); continue; }
  b = b.replace(FO, '[F]'); c = c.replace(FN, '[F]');
  if (b === c) { out.equal += 1; continue; }
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'h6-'));
  fs.writeFileSync(`${t}/a`, tok(b).join('\n')); fs.writeFileSync(`${t}/b`, tok(c).join('\n'));
  const d = spawnSync('diff', ['-U0', `${t}/a`, `${t}/b`], { encoding: 'utf8', maxBuffer: 1 << 28 }).stdout.split('\n');
  fs.rmSync(t, { recursive: true, force: true });
  const delAll = d.filter((l) => l.startsWith('-') && !l.startsWith('---')).map((l) => l.slice(1));
  const addAll = d.filter((l) => l.startsWith('+') && !l.startsWith('+++')).map((l) => l.slice(1));
  const del = delAll.filter((l) => !scr.test(l)); const add = addAll.filter((l) => !scr.test(l));
  const scriptDel = delAll.length - del.length; const scriptAdd = addAll.length - add.length;
  if (isPlayers(r.path)) out.players.push({ path: r.path, delAll: delAll.map((l) => l.slice(0, 300)), addAll: addAll.map((l) => l.slice(0, 300)) });
  if (del.length || add.length) out.body.push({ path: r.path, del: del.length, add: add.length, scriptDel, scriptAdd, lines: del.slice(0, 40).map((l) => `- ${l.slice(0, 260)}`).concat(add.slice(0, 40).map((l) => `+ ${l.slice(0, 260)}`)) });
  else out.scriptOnly.push({ path: r.path, scriptDel, scriptAdd });
}
const hist = {}; for (const s of out.scriptOnly) { const k = `-${s.scriptDel}/+${s.scriptAdd}`; hist[k] = (hist[k] || 0) + 1; }
out.summary = { routes: res.results.length, equal: out.equal, scriptOnly: out.scriptOnly.length, body: out.body.length, missing: out.missing.length, scriptOnlyHistogram: hist };
fs.writeFileSync(outJson, JSON.stringify(out, null, 1));
console.log(`routes ${res.results.length}: EQUAL ${out.equal}, SCRIPT-ONLY ${out.scriptOnly.length} (script-line delta histogram ${JSON.stringify(hist)}), BODY ${out.body.length}, missing ${out.missing.length}`);
for (const x of out.body) {
  console.log(`\n## BODY ${x.path.slice(0, 90)} del ${x.del} add ${x.add} (script lines -${x.scriptDel}/+${x.scriptAdd})`);
  if (/hall-of-fame|aflw\/seasons|\/players/.test(x.path) || x.del + x.add > 6) x.lines.forEach((l) => console.log(`   ${l}`));
}
console.log('\n=== /players routes, FULL diff lines (scripts included) ===');
for (const x of out.players) { console.log(`## ${x.path}`); x.delAll.forEach((l) => console.log(`   - ${l}`)); x.addAll.forEach((l) => console.log(`   + ${l}`)); }
