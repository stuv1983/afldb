// deploy | masked Classic HTML equality post-processor for shared fixes
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// Shared-fixes run, S5a (A-5, review R-06). Reads the output directory of the ISSUE-388 kit's html-compare.cjs (html-compare.json plus norm/<cand|base>/<route>.html, the
// documents after the frozen normaliser: flight scripts removed, /_next/static/ URLs -> [hashed], BUILD_ID -> [build-id], action ids and the random "From the vault" meeting
// masked) and compares them AGAIN with ONLY the masks of docs/v2/evidence/shared-fixes-20261219/APPROVED-DIFFS.md:
//   M1  the footer's third line: the old sentence (base) and the ISSUE-395 sentence (candidate) -> [FOOTER-LINE-3]; the number of replacements per side is recorded
//   M2  build-hashed asset references: already normalised by the kit; added <link rel=stylesheet ... [hashed]> elements are NOT stripped here (a changed stylesheet
//       link count is recorded as a difference), nothing else is masked
// The two documents are tokenised at tag boundaries and compared with `diff -u`; every hunk is kept (cut to 400 characters per line) so the exact differing fragments are
// reported. A route is classified:
//   EQUAL                 identical after M1 (and equal status and Location)
//   DIFF-approved         the route is on the approved-difference list AND every hunk line is explained by a pattern of that issue
//   DIFF-approved-partly  the route is on the list but some hunk lines match no pattern of it (finding unless judged by hand)
//   DIFF-UNAPPROVED       a difference on a route that is not on the list (a finding, never a new mask)
// `--self` marks a base-against-base noise run: no approved patterns apply, every difference is noise.
// Usage: node s5a-equal.cjs <html-compare out dir> <out.json> <out.txt> [--self]
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const [dir, outJson, outTxt] = process.argv.slice(2);
const SELF = process.argv.includes('--self');
if (!dir || !outJson || !outTxt) { console.error('usage: node s5a-equal.cjs <html-compare out dir> <out.json> <out.txt> [--self]'); process.exit(4); }

const FOOTER_OLD = /Statistics not collected in a given era are shown as “—”, never as zero\./g;
const FOOTER_NEW = /Statistics that were not recorded are shown as “—”, “n\/r” or “not rec\.”, depending on the site design\. A zero means the statistic was recorded and the result was zero\./g;

// Approved routes (APPROVED-DIFFS.md) with the patterns that explain a hunk line of that route.
const pathOf = (p) => p.split('?')[0].replace(/\/+$/, '') || '/';
const CATEGORIES = [
  { id: '396-players', test: (p) => pathOf(p) === '/players', explain: [/table-wrap players-pin/, /players-pin/] },
  { id: '396/403-5-searchbox', test: (p) => ['/', '/search', '/aflw'].includes(pathOf(p)), explain: [/search-form search-box-form/, /search-box-form/] },
  { id: '403-1-hall-of-fame-empty', test: (p) => pathOf(p) === '/hall-of-fame' && /[?&]q=/.test(p), explain: [/Clear all filters/, /No (?:Hall of Fame )?(?:members|entries|inductees)/i, /hof-empty|empty/i] },
  { id: '403-2-grid-solver-labels', test: (p) => pathOf(p) === '/grid-solver', explain: [/grid-solver-field/] },
  { id: '403-4-aflw-seasons', test: (p) => pathOf(p) === '/aflw/seasons', explain: [/Not yet decided/] },
  { id: '400-aflw-match', test: (p) => /^\/aflw\/matches\/[^/]+$/.test(pathOf(p)), explain: [] },
];
const categoryOf = (p) => CATEGORIES.find((c) => c.test(p)) || null;

const tokens = (html) => html.replace(/></g, '>\n<').split('\n');
const cut = (s) => (s.length > 400 ? `${s.slice(0, 400)}…[+${s.length - 400}]` : s);

function diffHunks(a, b) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 's5a-eq-'));
  try {
    const fa = path.join(tmp, 'base.txt'); const fb = path.join(tmp, 'cand.txt');
    fs.writeFileSync(fa, tokens(a).join('\n')); fs.writeFileSync(fb, tokens(b).join('\n'));
    const r = spawnSync('diff', ['-U0', fa, fb], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const hunks = []; let cur = null;
    for (const line of r.stdout.split('\n')) {
      if (line.startsWith('@@')) { cur = { at: line, base: [], cand: [] }; hunks.push(cur); }
      else if (cur && line.startsWith('-') && !line.startsWith('---')) cur.base.push(cut(line.slice(1)));
      else if (cur && line.startsWith('+') && !line.startsWith('+++')) cur.cand.push(cut(line.slice(1)));
    }
    return hunks;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

const res = JSON.parse(fs.readFileSync(path.join(dir, 'html-compare.json'), 'utf8'));
const rows = []; const lines = [];
const counts = { EQUAL: 0, 'DIFF-approved': 0, 'DIFF-approved-partly': 0, 'DIFF-UNAPPROVED': 0, NOISE: 0 };
for (const r of res.results) {
  const readNorm = (b) => { const f = path.join(dir, 'norm', b, `${r.name}.html`); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; };
  let cand = readNorm('cand'); let base = readNorm('base');
  const mask = { candFooterNew: 0, baseFooterOld: 0 };
  if (cand !== null && base !== null) {
    base = base.replace(FOOTER_OLD, () => { mask.baseFooterOld += 1; return '[FOOTER-LINE-3]'; });
    cand = cand.replace(FOOTER_NEW, () => { mask.candFooterNew += 1; return '[FOOTER-LINE-3]'; });
    if (SELF) { base = readNorm('base'); cand = readNorm('cand'); }
  }
  const statusEqual = r.cand.status === r.base.status && (r.cand.location ?? null) === (r.base.location ?? null);
  const bodyEqual = cand !== null && base !== null && cand === base;
  const hunks = bodyEqual ? [] : (cand !== null && base !== null ? diffHunks(base, cand) : []);
  const cat = categoryOf(r.path);
  let cls;
  if (bodyEqual && statusEqual) cls = 'EQUAL';
  else if (SELF) cls = 'NOISE';
  else if (!cat) cls = 'DIFF-UNAPPROVED';
  else {
    const allLines = hunks.flatMap((h) => [...h.base, ...h.cand]);
    const unexplained = allLines.filter((l) => !cat.explain.some((re) => re.test(l)));
    cls = unexplained.length === 0 && statusEqual && hunks.length > 0 ? 'DIFF-approved' : 'DIFF-approved-partly';
  }
  counts[cls] += 1;
  const row = {
    name: r.name, path: r.path, class: cls, category: cat ? cat.id : null,
    status: `${r.cand.status}/${r.base.status}`, location: r.cand.location || r.base.location ? `${r.cand.location}|${r.base.location}` : null,
    footerMask: mask, hunkCount: hunks.length,
    scriptTagsCandBase: `${r.cand.scriptTags}/${r.base.scriptTags}`, chunkCountCandBase: `${r.cand.chunkCount}/${r.base.chunkCount}`,
    stylesheetLinksCandBase: `${r.cand.stylesheetLinks}/${r.base.stylesheetLinks}`, fontPreloadsCandBase: `${r.cand.fontPreloads}/${r.base.fontPreloads}`,
    chunksOnlyCand: r.chunksOnlyCand, chunksOnlyBase: r.chunksOnlyBase, layoutEqual: r.layoutEqual, layoutProblems: r.layoutProblems, stateOk: r.stateOk,
    hunks: hunks.slice(0, 12),
  };
  rows.push(row);
  lines.push(`${cls.padEnd(21)} ${r.path.slice(0, 90).padEnd(90)} st ${row.status}${row.location ? ` loc ${row.location}` : ''} footer(base-old/cand-new) ${mask.baseFooterOld}/${mask.candFooterNew} scripts ${row.scriptTagsCandBase} chunks ${row.chunkCountCandBase} sheets ${row.stylesheetLinksCandBase}${row.layoutEqual ? '' : ' LAYOUT-CHUNKS-DIFFER'}${row.stateOk ? '' : ' STATE-WRONG'}`);
  if (cls !== 'EQUAL') {
    for (const h of hunks.slice(0, 12)) {
      lines.push(`    ${h.at}`);
      for (const l of h.base.slice(0, 6)) lines.push(`      - base ${l}`);
      for (const l of h.cand.slice(0, 6)) lines.push(`      + cand ${l}`);
    }
    if (hunks.length > 12) lines.push(`    ... ${hunks.length - 12} more hunk(s) in the JSON`);
  }
}
const summary = {
  mode: SELF ? 'self (base against base: noise)' : 'base vs candidate, M1 footer mask only',
  routes: rows.length, counts,
  routesScriptCountDiffers: rows.filter((r) => r.scriptTagsCandBase.split('/')[0] !== r.scriptTagsCandBase.split('/')[1]).map((r) => r.path),
  routesChunkCountDiffers: rows.filter((r) => r.chunkCountCandBase.split('/')[0] !== r.chunkCountCandBase.split('/')[1]).map((r) => r.path),
  routesStylesheetLinksDiffer: rows.filter((r) => r.stylesheetLinksCandBase.split('/')[0] !== r.stylesheetLinksCandBase.split('/')[1]).map((r) => r.path),
  routesLayoutChunksDiffer: rows.filter((r) => !r.layoutEqual).map((r) => r.path),
  routesStateWrong: rows.filter((r) => !r.stateOk).map((r) => r.path),
  routesFooterMaskNot1: rows.filter((r) => r.status.startsWith('200') && (r.footerMask.baseFooterOld !== 1 || r.footerMask.candFooterNew !== 1)).map((r) => `${r.path} (${r.footerMask.baseFooterOld}/${r.footerMask.candFooterNew})`),
};
fs.writeFileSync(outJson, JSON.stringify({ summary, rows }, null, 2));
lines.push('', `s5a-equal ${summary.mode}: ${rows.length} routes; ${Object.entries(counts).filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join(', ')}`,
  `script-count differs: ${summary.routesScriptCountDiffers.length}; chunk-count differs: ${summary.routesChunkCountDiffers.length}; stylesheet-links differ: ${summary.routesStylesheetLinksDiffer.length}; layout chunks differ: ${summary.routesLayoutChunksDiffer.length}; wrong /search state: ${summary.routesStateWrong.length}`,
  `200-routes whose footer mask did not replace exactly once per side: ${summary.routesFooterMaskNot1.length}${summary.routesFooterMaskNot1.length ? `: ${summary.routesFooterMaskNot1.slice(0, 20).join(', ')}` : ''}`);
fs.writeFileSync(outTxt, lines.join('\n') + '\n');
console.log(lines.slice(-3).join('\n'));
process.exit(0);
