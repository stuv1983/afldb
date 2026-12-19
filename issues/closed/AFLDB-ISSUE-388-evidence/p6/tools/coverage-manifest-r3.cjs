// deploy | ISSUE-388 P6 remediation visual coverage manifest overlay script
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

'use strict';
// ISSUE-388 P6 remediation stage (17 Dec 2026): the visual coverage manifest after the new captures at code head 1c01a541. Local, read-only over the frames; deterministic.
// Reads the S7 manifest (one row per earlier frame), the masked-compare results (new capture against each retained frame, header search box masked) and the new frame folder.
// Writes results/r3-visual-coverage-manifest.tsv (one row per frame) and .md (totals, rules, matrix, GAP list).
// An earlier frame that was live (current, retained, current-S7-SWEEP) becomes:
//   retained             the new capture is pixel-equal, or differs only by noise (<= 17 px, <= 2 levels), by the random home block, or by a named capture cause
//   retained-body        the new capture differs only in the header search; the page body stays evidence, the header strip is superseded by the scope frames
//   superseded           an approved page changed here; a new frame replaces it
//   GAP                  live, and none of the above could be shown
const fs = require('fs'); const path = require('path'); const crypto = require('crypto');
const REPO = path.resolve(__dirname, '../../../../..'); const RES = path.join(__dirname, '../results'); const R3 = path.join(REPO, 'reports/ui-evidence/2026-12-17-issue388-p6-r3'); const HEAD = '1c01a541';
const lines = fs.readFileSync(path.join(RES, 's7-visual-coverage-manifest.tsv'), 'utf8').trim().split('\n').map((l) => l.split('\t')); const head = lines.shift(); const old = lines.map((c) => Object.fromEntries(head.map((h, i) => [h, c[i] || ''])));
const FULL = { fr: 'footy-record', sd: 'stats-desk', ca: 'club-archive' }; const base = (p) => p.split('/').pop(); const isCtl = (p) => /\/control\//.test(p);
const masks = {}; for (const f of fs.readdirSync(path.join(R3, 'mask')).filter((x) => x.endsWith('.json'))) { const j = JSON.parse(fs.readFileSync(path.join(R3, 'mask', f), 'utf8')); masks[f.replace('.json', '')] = { j, by: new Map(j.rows.map((r) => [(isCtl(r.rel) ? 'control/' : '') + base(r.rel), r])) }; }
// every frame name of every new capture: a frame is 'equal' only when the new capture really holds it (the compare files list differences only)
const names = {}; for (const l of fs.readFileSync(path.join(R3, 'mask/names.tsv'), 'utf8').trim().split('\n')) { const [k, rel] = l.split('\t'); (names[k] = names[k] || new Set()).add((isCtl(rel) ? 'control/' : '') + base(rel)); }
// footy-record frames taken with the menu open: the same search box, pushed down to y 759-817 (x within 60-266)
const menuOpen = (d, r) => d === 'fr' && r.bbox && r.bbox[1] >= 757 && r.bbox[3] <= 819 && r.bbox[0] >= 60 && r.bbox[2] <= 266;
const APPROVED = { fr: /^(coach-compare|coaches-index|home|draft)/, sd: /^(home|draft)/, ca: /^(hall-of-fame|venue-|venues-index|draft)/ };
const KIND = { counted: 'counted', ph: 'ph', unanswered: 'consent' };
function judge(f) {
  const aflw = /aflw/.test(f.route) || /aflw/.test(base(f.path)); const strip = aflw ? `; header strip superseded by r3/scope-${f.design}` : '';
  if (f.design === 'cand' || f.design === 'classic' || /classic/.test(f.set) || /sweep\/cand/.test(f.path)) { if (/sweep/.test(f.path) && !names['sweep-cand'].has(base(f.path))) return ['GAP', 'no new Classic sweep frame']; const n = masks['sweep-cand'].by.get(base(f.path)); if (/sweep/.test(f.path) && n && !/__(aflw-)?home__/.test(base(f.path))) return ['GAP', 'Classic sweep frame differs']; return ['retained', `Classic: HTML, computed styles, fonts equal at ${HEAD} (E1; results/r3-e1-*), sweep frames equal except the random home block`]; }
  const d = f.design; const key = f.status === 'current-S7-SWEEP' ? `sweep-${d}` : KIND[f.kind] ? `${KIND[f.kind]}-${d}` : null;
  if (!key) return [aflw ? 'retained-body' : 'retained', `${f.kind} frame: no new capture; the design CSS change names no selector of this page (scope test in tests/site-design.test.ts) and its counted frames are body-equal${strip}`];
  const m = masks[key]; const b = (isCtl(f.path) ? 'control/' : '') + base(f.path); const newHas = names[key].has(b); const r = m.by.get(b); const proof = `mask/${key}.json`;
  if (!newHas) return ['GAP', `no new capture of this name (${proof})`]; if (!r) return ['retained', `pixel-equal to the new capture at ${HEAD} (${proof})`];
  if (r.cls === 'noise' || (r.px <= 17 && r.delta <= 2)) return ['retained', `${r.px} px of at most ${r.delta} levels (${proof})${r.inside ? strip : ''}`];
  if (r.cls === 'header' || menuOpen(d, r)) return ['retained-body', `differs only in the header search (${proof})${strip}`];
  if (/header0/.test(b)) return ['superseded', `crop of the header search itself (${proof}); replaced by r3/scope-${d}`];
  const page = b.replace(/^sweep__[a-z-]+__/, ''); if (f.status === 'current-S7-SWEEP' && APPROVED[d].test(page) && !(d === 'ca' && /^home/.test(page))) return ['superseded', `approved page changed (${proof}); replaced by r3/remed-${d} and r3/sweep`];
  if (/(^|_)(aflw-)?home__|___aflw__|___aflw$/.test(b) || /^(aflw-)?home/.test(page)) return [aflw ? 'retained-body' : 'retained', `the randomly drawn home block (${proof})${strip}`];
  if (d === 'fr' && /__(brownlow-2003|matches-jack-dyer|player-jack-dyer|season-1964)__360__dark/.test(b)) return ['retained', `1 px row-line rounding in the pinned column layer, viewed (${proof})`];
  return ['GAP', `unexplained difference ${r.px} px ${r.bbox || r.dim} (${proof})`];
}
const LIVE = new Set(['current', 'retained', 'current-S7-SWEEP']); const rows = []; for (const f of old) { if (!LIVE.has(f.status)) { rows.push({ ...f, status: f.status === 'PENDING-r5' ? 'GAP' : f.status }); continue; } const [status, basis] = judge(f); rows.push({ ...f, status, basis }); }
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.png') ? [path.join(d, e.name)] : [])) : []).sort();
const fresh = []; for (const abs of walk(R3)) { const rel = path.relative(R3, abs).split(path.sep).join('/'); const n = base(rel).replace('.png', '').split('__'); const d = Object.keys(FULL).find((k) => rel.includes(FULL[k])); const kind = rel.split('/')[0].split('-')[0]; const [, , route, width, scheme, state] = /^(scope|remed|sweep)$/.test(n[0]) ? n : [null, null, n[0], n[1].split('x')[0], n[2], n[3]];
  fresh.push({ set: `r3/${rel.split('/')[0]}`, path: `2026-12-17-issue388-p6-r3/${rel}`, sha256: crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex'), design: d, route, viewport: width, scheme, status: 'current', basis: `captured at ${HEAD}; viewed (results/r3-frame-views.md)`, kind, state: state || '', sums: 'OK' }); }
const gaps = []; let cells = 0; const W = ['360', '390', '760', '761', '834', '1440']; const S = ['light', 'dark']; const has = new Set(fresh.map((f) => [f.design, f.kind, f.route, f.viewport, f.scheme].join('|')));
const need = { fr: ['ph-draft', 'ph-draft-filtered', 'ph-home', 'coach-career', 'coach-links'], sd: ['ph-draft', 'ph-draft-filtered', 'ph-home'], ca: ['ph-draft', 'ph-draft-filtered', 'venue-records', 'venues-index', 'hof-inductees'] };
const scopeRoutes = [...new Set(fresh.filter((f) => f.kind === 'scope').map((f) => f.route))]; for (const d of Object.keys(FULL)) for (const w of W) for (const s of S) { for (const p of need[d]) { cells += 1; if (!has.has([d, 'remed', p, w, s].join('|'))) gaps.push(`${d} remed ${p} ${w} ${s}`); } for (const p of scopeRoutes) { cells += 1; if (!has.has([d, 'scope', p, w, s].join('|'))) gaps.push(`${d} scope ${p} ${w} ${s}`); } }
const all = [...rows, ...fresh]; const tot = {}; for (const r of all) tot[r.status] = (tot[r.status] || 0) + 1; const byD = {}; for (const r of all) { const k = r.design || '-'; (byD[k] = byD[k] || {})[r.status] = (byD[k][r.status] || 0) + 1; }
fs.writeFileSync(path.join(RES, 'r3-visual-coverage-manifest.tsv'), [head.join('\t'), ...all.map((r) => head.map((h) => r[h] || '').join('\t'))].join('\n') + '\n');
const g2 = rows.filter((r) => r.status === 'GAP'); const st = ['current', 'retained', 'retained-body', 'superseded', 'GAP']; const md = ['# ISSUE-388 P6: visual coverage manifest after the approved remediation', '', `Generated by \`p6/tools/coverage-manifest-r3.cjs\` at code head \`${HEAD}\`. One row per frame: \`r3-visual-coverage-manifest.tsv\`. The rules are in the script header.`, '',
  `Frames: **${all.length}** (${old.length} earlier, ${fresh.length} new). ${st.map((s) => `${s} ${tot[s] || 0}`).join('; ')}.`, '', '| Design | ' + st.join(' | ') + ' |', '|---|' + st.map(() => '---').join('|') + '|', ...Object.keys(byD).sort().map((d) => `| ${d} | ${st.map((s) => byD[d][s] || 0).join(' | ')} |`), '',
  `New matrix: ${cells} cells (every approved page part and ${scopeRoutes.length} header routes x 6 widths x light and dark x 3 designs); missing ${gaps.length}.`, `GAP: **${g2.length + gaps.length}**`, ...g2.map((r) => `- ${r.path}: ${r.basis}`), ...gaps.map((x) => `- ${x}`), '', 'Masked compare results:', '', '| Set | Counts |', '|---|---|', ...Object.keys(masks).sort().map((k) => `| ${k} | ${JSON.stringify(masks[k].j.counts).replace(/["{}]/g, '').replace(/,/g, ', ')} |`), ''];
fs.writeFileSync(path.join(RES, 'r3-visual-coverage-manifest.md'), md.join('\n')); console.log(md.slice(4, 14).join('\n')); console.log(`cells ${cells} missing ${gaps.length} GAP rows ${g2.length}`); g2.slice(0, 12).forEach((r) => console.log(r.path.slice(0, 130), r.basis)); gaps.slice(0, 5).forEach((x) => console.log(x)); process.exit(g2.length + gaps.length ? 1 : 0);
