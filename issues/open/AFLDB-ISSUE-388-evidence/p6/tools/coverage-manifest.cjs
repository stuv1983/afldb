// deploy | Script deriving P6 final visual coverage manifest by frame
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
/*
 * ISSUE-388 P6 final visual coverage manifest (brief 116). Local, read-only over the frame folders; writes only
 *   p6/results/s7-visual-coverage-manifest.tsv  (one row per frame)
 *   p6/results/s7-visual-coverage-manifest.md   (method, totals, GAP list, PENDING-r5 group, matrix, derived inventory)
 * Deterministic: no clock, sorted walks, no network, no git. Re-run when raw-r5 arrives (default location
 *   reports/ui-evidence/2026-12-16-issue388-p6-s4v/raw-r5, override --r5 <dir>):
 *   node issues/open/AFLDB-ISSUE-388-evidence/p6/tools/coverage-manifest.cjs
 * Options: --r5 <dir>  --head <sha>  --no-rehash (trust SHA256SUMS, rehash only frames that have no sum entry).
 * Statuses: current | superseded | retained | PENDING-r5 | GAP | current-S7-SWEEP (exactly one per frame). Rules: brief 116;
 * S7 additions (brief 124): recapture/{first-paint,fault} frames (sd 53a7bc7d) are current and supersede the same-name fd205ce9 frames;
 * sweep frames form their own class current-S7-SWEEP (one instance per route, no states, not phase acceptance; never fill matrix cells).
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const REPO = path.resolve(__dirname, '../../../../..');
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const EV = path.join(REPO, 'reports/ui-evidence');
const S4V = path.join(EV, '2026-12-16-issue388-p6-s4v');
const S6X = path.join(EV, '2026-12-16-issue388-p6-s6x');
const S7 = path.join(EV, '2026-12-16-issue388-p6-s7');
const R5DIR = path.resolve(REPO, opt('r5', path.relative(REPO, path.join(S4V, 'raw-r5'))));
const RES = path.join(REPO, 'issues/open/AFLDB-ISSUE-388-evidence/p6/results');
const INST = path.join(REPO, 'issues/open/AFLDB-ISSUE-388-evidence/p6/instances.json');
const HEAD = opt('head', '53a7bc7d');
const REHASH = !argv.includes('--no-rehash');
const OUT_TSV = path.join(RES, 's7-visual-coverage-manifest.tsv');
const OUT_MD = path.join(RES, 's7-visual-coverage-manifest.md');

const posix = (p) => p.split(path.sep).join('/');
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const exists = (p) => fs.existsSync(p);
function walk(dir, out = []) {
  if (!exists(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => cmp(a.name, b.name))) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

// ---------- constants ----------
const DIRD = { 'footy-record': 'fr', 'stats-desk': 'sd', 'club-archive': 'ca' };
const VPW = { 1440: '1440x900', 834: '834x1112', 761: '761x1112', 760: '760x1112', 390: '390x844', 360: '360x780' };
const SCH = '(light|dark|system-light|system-dark|toggled-dark)';
const RANK = { 'raw-classic': 5, raw: 10, 'first-paint': 12, 'raw-r1': 20, 'raw-r3': 30, s6x: 35, 'raw-r4': 40, 'raw-r5': 50, 's7-recapture': 60, 's7-sweep': 70 };
const BUILD = { 'raw-classic': 'Classic cand 3081a45c', raw: 'fd205ce9', 'first-paint': 'fd205ce9', 'raw-r1': 'SD 15662e59', 'raw-r3': 'FR 2f38db26', s6x: 'FR 2f38db26/SD 15662e59/CA fd205ce9', 'raw-r4': 'FR 709b5ea8', 'raw-r5': 'FR ' + HEAD, 's7-recapture': 'SD ' + HEAD, 's7-sweep': 'S7 sweep ' + HEAD };
const STATUSES = ['current', 'superseded', 'retained', 'PENDING-r5', 'GAP', 'current-S7-SWEEP'];
const SWEEPDIR = { cand: 'classic', fr: 'fr', sd: 'sd', ca: 'ca' };
const SCOPE = 'head ' + HEAD + ' differs from 709b5ea8 only by one privacy-scoped FR rule (brief 114 reach: FR /privacy only; rule 8.3: s6a-r4-admissibility.txt)';

// ---------- inputs: instances, comparisons, class tables ----------
const inst = JSON.parse(fs.readFileSync(INST, 'utf8'));
const routes = inst.p6_routes;

function readSummaryClasses(name) {
  const f = path.join(RES, name);
  const out = {};
  if (!exists(f)) return out;
  for (const l of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = /^(\S+)\s+\d+\s+(NOISE|RANDOM-BLOCK|IN-REACH)\b/.exec(l);
    if (m) out[m[1]] = m[2];
  }
  return out;
}
const norm = (r) => r.replace(/^p6\/[a-z-]+\//, '');
function loadCmp(name, classes) {
  const f = path.join(RES, name);
  if (!exists(f)) return null;
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  return {
    name, j, classes: classes || {},
    diff: new Map(j.different.map((e) => [norm(e.rel), e])),
    missNew: new Set((j.missingInNew || []).map(norm)),
    missOld: new Set((j.missingInOld || []).map(norm)),
  };
}
const cSd1 = loadCmp('s4r1-retention-counted.json', readSummaryClasses('s4r1-retention-summary.txt'));
const cSd2 = loadCmp('s4r2-compare-vs-r1.json');
const frClasses = readSummaryClasses('s6a-r3-retention-summary.txt');
const cFr3 = loadCmp('s6a-r3-retention-counted.json', frClasses);
const cFr4 = loadCmp('s6a-r4-retention-counted.json');
const cFr5 = loadCmp('s6a-r5-retention-counted.json');
const cFrPh4 = loadCmp('s6a-r4-retention-ph.json');
const cFrPh5 = loadCmp('s6a-r5-retention-ph.json');

function classOf(e, classes) {
  const file = e.rel.split('/').pop();
  const route = file.split('__')[0];
  if (classes && classes[route]) return classes[route];
  if (/^before__/.test(file)) return /___aflw__/.test(file) ? 'PH-COMPLETED-WAIT' : 'UNEXPLAINED';
  if (route === 'aflw-home') return 'RANDOM-BLOCK';
  if (e.kind === 'pixels' && e.diffPixels <= 16) return 'NOISE';
  return 'UNEXPLAINED';
}
// Walk a chain of comparisons for one relative name: equal pair / explained class / IN-REACH (unproven) / eliminated stop.
function chain(rel, cmps) {
  const proofs = [];
  const classes = [];
  for (const c of cmps) {
    if (!c) continue;
    if (c.missNew.has(rel)) return { kind: 'eliminated', proofs: [c.name] };
    if (c.missOld.has(rel)) return { kind: 'none', proofs: [] }; // new-only in this comparison: no older pair to prove it
    const d = c.diff.get(rel);
    if (d) {
      const cl = classOf(d, c.classes);
      if (cl === 'IN-REACH' || cl === 'UNEXPLAINED') return { kind: 'reach', cl, proofs: [c.name] };
      classes.push(cl);
    }
    proofs.push(c.name);
  }
  if (!proofs.length) return { kind: 'none', proofs };
  return { kind: classes.length ? 'class' : 'equal', classes, proofs };
}

// ---------- frame discovery and classification ----------
const frames = [];
const derived = new Map(); // folder label -> {png, other}
const aux = new Map();     // frame-set folder -> count of non-PNG files
function bump(map, key, isPng) {
  const v = map.get(key) || { png: 0, other: 0 };
  if (isPng) v.png++; else v.other++;
  map.set(key, v);
}
function parseCounted(file) {
  const m = new RegExp('^(.+?)__(\\d+x\\d+)__' + SCH + '(?:__(.+))?\\.png$').exec(file.split('/').pop());
  return m ? { route: m[1], vp: m[2], scheme: m[3], state: m[4] || '' } : null;
}
function parsePh(file) {
  let m = new RegExp('^before__([a-z-]+)___(.+?)__(\\d+)__(light|dark)\\.png$').exec(file);
  if (m) return { dir: m[1], tok: m[2], vp: m[3], scheme: m[4], state: 'before' };
  m = new RegExp('^ph__([a-z-]+)__(served|completed)___(.+?)__(\\d+)__(light|dark)__(.+)\\.png$').exec(file);
  if (m) return { dir: m[1], tok: m[3], vp: m[4], scheme: m[5], state: m[2] + ':' + m[6] };
  m = new RegExp('^cmp__([a-z-]+)___(.+?)__(\\d+)__(light|dark)__(.+)\\.png$').exec(file);
  if (m) return { dir: m[1], tok: m[2], vp: m[3], scheme: m[4], state: 'cmp:' + m[5] };
  return null;
}
function rec(f) { frames.push(f); }
function addCounted(abs, set, run, design, kind, rel) {
  const p = parseCounted(rel);
  rec({ abs, set, run, design, kind, key: design + '|' + kind + '|' + rel, rel, route: p ? p.route : '?', vp: p ? p.vp : '', scheme: p ? p.scheme : '', state: p ? p.state : '', parsed: !!p, privacy: design === 'fr' && p && p.route === 'privacy' });
}
function addPh(abs, set, run, rel, kindPrefix, ctl) {
  const file = rel.split('/').pop();
  const p = parsePh(file);
  const design = p ? DIRD[p.dir] : '?';
  const kind = ctl ? 'phctl-' + ctl : kindPrefix;
  rec({ abs, set, run, design, kind, key: design + '|' + kind + '|' + file, rel: file, route: p ? kindPrefix + ':' + p.tok : '?', vp: p ? p.vp : '', scheme: p ? p.scheme : '', state: p ? p.state : '', parsed: !!p, privacy: design === 'fr' && !!p && p.tok === 'privacy' });
}
function classifyRun(run, dir, setBase) {
  for (const abs of walk(dir)) {
    const rest = posix(path.relative(dir, abs));
    const isPng = /\.png$/.test(rest);
    let m;
    if (!isPng) { bump(aux, setBase, false); continue; }
    if (run === 'raw') {
      if ((m = /^classic\/p6\/out\/pw-classic-cand\/images\/([^/]+)$/.exec(rest))) { addCounted(abs, setBase + '/classic', 'raw-classic', 'classic', 'counted', m[1]); continue; }
      if ((m = /^out\/pw-live-p6-(fr|sd|ca)\/images\/p6\/[a-z-]+\/(.+)$/.exec(rest))) { addCounted(abs, setBase, 'raw', m[1], 'counted', m[2]); continue; }
      if ((m = /^out\/pw-live-p6-(fr|sd|ca)-unanswered\/images\/p6\/[a-z-]+\/(.+)$/.exec(rest))) { addCounted(abs, setBase, 'raw', m[1], 'unanswered', m[2]); continue; }
      if ((m = /^out\/ph-(fr|sd|ca)\/shots\/(.+)$/.exec(rest))) { addPh(abs, setBase, 'raw', m[2], 'ph'); continue; }
      if ((m = /^out\/fault\/frames\/(.+)$/.exec(rest))) {
        const f = /^(base|fr|sd|ca)-(\d+)-(light|dark)-(_.+?)(?:-after-(click|enter|space))?\.png$/.exec(m[1]);
        const design = f ? (f[1] === 'base' ? 'classic' : f[1]) : '?';
        rec({ abs, set: setBase, run: 'raw', design, kind: 'fault', key: design + '|fault|' + m[1], rel: m[1], route: f ? 'fault:' + f[4] : '?', vp: f ? f[2] : '', scheme: f ? f[3] : '', state: f ? f[5] || 'rest' : '', parsed: !!f, privacy: false, faultTok: f ? f[4] : '' });
        continue;
      }
    } else if (/^raw-r[1345]$/.test(run)) {
      if ((m = /^pw-live-p6-(fr|sd|ca)\/images\/p6\/[a-z-]+\/(.+)$/.exec(rest))) { addCounted(abs, setBase, run, m[1], 'counted', m[2]); continue; }
      if ((m = /^ph-(fr|sd|ca)\/shots\/(.+)$/.exec(rest))) { addPh(abs, setBase, run, m[2], 'ph'); continue; }
    } else if (run === 'first-paint') {
      if (/^sheets\//.test(rest)) { bump(derived, 's4v/first-paint/sheets', true); continue; }
      if ((m = /^(fr|sd|ca)-(.+?)__(\d+x\d+)__(light|dark)__first-paint\.png$/.exec(rest))) {
        rec({ abs, set: setBase, run, design: m[1], kind: 'firstpaint', key: m[1] + '|firstpaint|' + rest, rel: rest, route: m[2], vp: m[3], scheme: m[4], state: 'first-paint', parsed: true, privacy: false });
        continue;
      }
    } else if (run === 's7-recapture') {
      // same-name keys as s4v/first-paint and s4v/raw fault frames, so they supersede the fd205ce9 captures
      if ((m = /^first-paint\/((fr|sd|ca)-(.+?)__(\d+x\d+)__(light|dark)__first-paint\.png)$/.exec(rest))) {
        rec({ abs, set: setBase + '/first-paint', run, design: m[2], kind: 'firstpaint', key: m[2] + '|firstpaint|' + m[1], rel: m[1], route: m[3], vp: m[4], scheme: m[5], state: 'first-paint', parsed: true, privacy: false });
        continue;
      }
      if ((m = /^fault\/((sd|fr|ca|base)-(\d+)-(light|dark)-(_.+?)(?:-after-(click|enter|space))?\.png)$/.exec(rest))) {
        const design = m[2] === 'base' ? 'classic' : m[2];
        rec({ abs, set: setBase + '/fault', run, design, kind: 'fault', key: design + '|fault|' + m[1], rel: m[1], route: 'fault:' + m[5], vp: m[3], scheme: m[4], state: m[6] || 'rest', parsed: true, privacy: false, faultTok: m[5] });
        continue;
      }
    } else if (run === 's7-sweep') {
      if ((m = /^(cand|fr|sd|ca)\/(sweep__[a-z-]+__(.+?)__(\d+)__(light|dark)\.png)$/.exec(rest))) {
        const design = SWEEPDIR[m[1]];
        rec({ abs, set: setBase + '/' + m[1], run, design, kind: 'sweep', key: design + '|sweep|' + m[2], rel: m[2], route: 'sweep:' + m[3], vp: m[4], scheme: m[5], state: '', parsed: true, privacy: false });
        continue;
      }
    } else if (run === 's6x') {
      if ((m = /^ph-r4\/(fr|sd|ca)\/(.+)$/.exec(rest))) { addPh(abs, 's6x/ph-r4', 's6x', m[2], 'ph'); continue; }
      if ((m = /^ph-r4\/controls\/([a-z]+)\/(.+)$/.exec(rest))) { addPh(abs, 's6x/ph-r4', 's6x', m[2], 'ph', m[1]); continue; }
      if ((m = /^completed\/(fr|sd|ca)\/(.+)$/.exec(rest))) { addPh(abs, 's6x/completed', 's6x', m[2], 'completed'); continue; }
      if ((m = /^sd1440\/(p5|p6)\/(.+)$/.exec(rest))) {
        const s = /^sd1440__(.+?)(?:__(r\d+))?__(light|dark)__(.+)\.png$/.exec(m[2]);
        rec({ abs, set: 's6x/sd1440', run: 's6x', design: 'sd', kind: 'sd1440', key: 'sd|sd1440|' + rest, rel: rest, route: s ? 'sd1440:' + s[1] : '?', vp: '1440x900', scheme: s ? s[3] : '', state: s ? (s[2] ? s[2] + ':' : '') + s[4] : '', parsed: !!s, privacy: false });
        continue;
      }
    }
    // not matched by any frame pattern: keep as an unclassified frame so it surfaces as GAP, never silently dropped
    rec({ abs, set: setBase, run, design: '?', kind: 'unclassified', key: '?|unclassified|' + setBase + '/' + rest, rel: rest, route: '?', vp: '', scheme: '', state: '', parsed: false, privacy: false });
  }
}
classifyRun('raw', path.join(S4V, 'raw'), 's4v/raw');
classifyRun('raw-r1', path.join(S4V, 'raw-r1'), 's4v/raw-r1');
classifyRun('raw-r3', path.join(S4V, 'raw-r3'), 's4v/raw-r3');
classifyRun('raw-r4', path.join(S4V, 'raw-r4'), 's4v/raw-r4');
const r5Present = exists(R5DIR);
if (r5Present) classifyRun('raw-r5', R5DIR, 's4v/raw-r5');
classifyRun('first-paint', path.join(S4V, 'first-paint'), 's4v/first-paint');
classifyRun('s6x', S6X, 's6x');
classifyRun('s7-recapture', path.join(S7, 'recapture'), 's7/recapture');
classifyRun('s7-sweep', path.join(S7, 'sweep'), 's7/sweep');
for (const d of ['review', 'contact-sheets']) {
  for (const abs of walk(path.join(S4V, d))) bump(derived, 's4v/' + d + '/' + (posix(path.relative(path.join(S4V, d), abs)).split('/').slice(0, -1)[0] || '(root)'), /\.png$/.test(abs));
}
for (const abs of walk(path.join(S7, 'review'))) bump(derived, 's7/review/' + (posix(path.relative(path.join(S7, 'review'), abs)).split('/').slice(0, -1)[0] || '(root)'), /\.png$/.test(abs));
for (const f of frames) { f.runRank = RANK[f.run]; f.path = posix(path.relative(EV, f.abs)); }

// ---------- hashes ----------
function loadSums(file, baseDir, map) {
  if (!exists(file)) return;
  for (const l of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^([0-9a-f]{64}) [ *](.+)$/.exec(l.trim());
    if (m) map.set(posix(path.relative(EV, path.join(baseDir, m[2].replace(/^\.\//, '')))), m[1]);
  }
}
const sums = new Map();
loadSums(path.join(S4V, 'SHA256SUMS.txt'), path.join(S4V, 'raw'), sums);
for (const r of ['raw-r1', 'raw-r3', 'raw-r4']) loadSums(path.join(S4V, r, 'SHA256SUMS.txt'), path.join(S4V, r), sums);
if (r5Present) loadSums(path.join(R5DIR, 'SHA256SUMS.txt'), R5DIR, sums);
loadSums(path.join(S4V, 'first-paint', 'SHA256SUMS.txt'), path.join(S4V, 'first-paint'), sums);
loadSums(path.join(S6X, 'SHA256SUMS.txt'), S6X, sums);
for (const d of ['recapture/first-paint', 'recapture/fault', 'sweep/cand', 'sweep/fr', 'sweep/sd', 'sweep/ca']) loadSums(path.join(S7, d, 'SHA256SUMS.txt'), path.join(S7, d), sums);
const sumStat = { ok: 0, mismatch: 0, nosum: 0 };
const mismatches = [];
for (const f of frames) {
  const listed = sums.get(f.path);
  if (listed && !REHASH) { f.sha = listed; f.sums = 'OK(sums)'; sumStat.ok++; continue; }
  f.sha = crypto.createHash('sha256').update(fs.readFileSync(f.abs)).digest('hex');
  if (!listed) { f.sums = 'NOSUM'; sumStat.nosum++; } else if (listed === f.sha) { f.sums = 'OK'; sumStat.ok++; } else { f.sums = 'MISMATCH'; sumStat.mismatch++; mismatches.push(f.path); }
}
const onDisk = new Set(frames.map((f) => f.path));
const sumsNotOnDisk = [...sums.keys()].filter((k) => !onDisk.has(k) && /\.png$/.test(k)).sort(cmp);

// ---------- status resolution ----------
const groups = new Map();
for (const f of frames) { if (!groups.has(f.key)) groups.set(f.key, []); groups.get(f.key).push(f); }
const r0Counted = new Set(frames.filter((f) => f.run === 'raw' && f.kind === 'counted').map((f) => f.design + '|' + f.rel));

function fromChain(r, design, what) {
  if (r.kind === 'eliminated') return ['superseded', 'by head: stop no longer taken, the table fits its region (' + r.proofs[0] + '); the base frame of the route is the current evidence'];
  if (r.kind === 'reach') return ['GAP', what + ' ' + r.cl + ' difference in ' + r.proofs[0] + ' and no newer same-name capture pulled'];
  if (r.kind === 'none') return ['GAP', what + ' not covered by any comparison'];
  const tail = design === 'fr' ? '; ' + SCOPE + (cFr5 ? '' : '; s6a-r5-retention-* pending') : '';
  if (r.kind === 'class') return ['retained', what + ' explained class ' + [...new Set(r.classes)].join('+') + ': ' + r.proofs.join(', ') + tail];
  return ['retained', what + ' pixel-equal pair: ' + r.proofs.join(', ') + tail];
}
function routeProxy(design, route, vp, scheme) {
  const rel = route + '__' + vp + '__' + scheme + '.png';
  if (!r0Counted.has(design + '|' + rel)) return { kind: 'none', proofs: [] };
  if (design === 'sd') return chain(rel, [cSd1]);
  if (design === 'fr') return chain(rel, [cFr3, cFr4, cFr5]);
  return { kind: 'none', proofs: [] };
}
function resolveNewest(f) {
  const d = f.design;
  if (!f.parsed) return ['GAP', 'frame name not parsed by any capture pattern'];
  if (f.run === 's7-sweep') return ['current-S7-SWEEP', 'S7 whole-site sweep frame (one instance per route, no states, not phase acceptance; never fills a phase-matrix cell)'];
  if (f.run === 's7-recapture') return ['current', 'S7 recapture at sd build ' + HEAD + ' (brief 119 step 4b), newest capture of this key; supersedes the same-name fd205ce9 frame'];
  if (d === 'classic') return ['current', 'Classic unchanged since part-A capture 3081a45c (s4a2-admissibility.txt facts 3-4; carried in s6a-r4-admissibility.txt)'];
  if (f.privacy) {
    if (f.run === 'raw-r5') return ['current', 'raw-r5 newest FR privacy capture at ' + HEAD + ' (F-S6a-r4-01 fix)'];
    if (f.run === 'raw') {
      const r = chain(f.rel, [cFr3]);
      return r.kind === 'eliminated' ? fromChain(r, d, '') : ['GAP', 'FR privacy frame in raw/ only, not an eliminated stop'];
    }
    return ['PENDING-r5', 'FR privacy group: newest capture present is ' + f.set + ' (' + BUILD[f.run] + '), before the head fix ' + HEAD + ' (F-S6a-r4-01); current evidence is raw-r5 (brief 114)'];
  }
  if (f.run === 'raw-r1') return ['current', 'newest SD capture at 15662e59 (SD design source = head; s4r2 hook-only repeat differs from it only by noise/random block: s4r2-compare-vs-r1.json)'];
  if (f.run === 's6x') return ['current', 'newest capture; s6x supplementary run (all s6x frames current, brief 116)'];
  if (f.run === 'raw-r5') return ['current', 'newest FR capture at ' + HEAD];
  if (f.run === 'raw-r4') return fromChain(chain(f.rel, [cFrPh4, cFrPh5]), d, 'FR ph frame, newest capture raw-r4 (709b5ea8), not recaptured at head;');
  if (f.run === 'raw' || f.run === 'first-paint') {
    if (d === 'ca') return ['current', 'CA design source unchanged since fd205ce9; newest capture (brief 116; no CA counted/ph run later)'];
    if (f.kind === 'counted') return fromChain(chain(f.rel, d === 'sd' ? [cSd1] : [cFr3, cFr4, cFr5]), d, d.toUpperCase() + ' counted frame, no newer same-name capture pulled;');
    let route = f.route;
    let vp = f.vp;
    if (f.kind === 'fault') {
      route = f.faultTok.replace(/^_/, '').replace(/_/g, '-');
      vp = VPW[f.vp];
    }
    const px = routeProxy(d, route, vp, f.scheme);
    if (f.kind === 'unanswered' || f.kind === 'fault' || f.kind === 'firstpaint') {
      return fromChain(px, d, f.kind + ' frame, route proxy (counted base frame ' + route + '__' + vp + '__' + f.scheme + '.png);');
    }
  }
  return ['GAP', 'no newer same-name capture and no retention rule matches (' + f.kind + ')'];
}
for (const g of groups.values()) {
  g.sort((a, b) => b.runRank - a.runRank);
  for (let i = 0; i < g.length; i++) {
    const f = g[i];
    if (i > 0) { f.status = 'superseded'; f.basis = 'superseded by newer same-name capture in ' + g[i - 1].set + ' (' + BUILD[g[i - 1].run] + ')'; continue; }
    const r = resolveNewest(f);
    f.status = r[0];
    f.basis = r[1];
  }
}
// SD consent-unanswered and any SD sd-only note: sd annotation of R2 noise for R0 retained frames
for (const f of frames) {
  if (f.status === 'retained' && f.design === 'sd' && f.kind === 'counted' && cSd2 && cSd2.diff.has(f.rel)) f.basis += '; s4r2-compare-vs-r1.json notes ' + classOf(cSd2.diff.get(f.rel), {}) + ' on the repeat';
}

// ---------- expected matrix ----------
const idx = new Map(); // design|route|vp|scheme -> best rank among base counted frames
const BR = { current: 3, retained: 2, 'PENDING-r5': 1 };
for (const f of frames) {
  if (f.kind !== 'counted' || f.state !== '' || /^control\//.test(f.rel)) continue;
  const k = [f.design, f.route, f.vp, f.scheme].join('|');
  idx.set(k, Math.max(idx.get(k) || 0, BR[f.status] || 0));
}
const matrix = { ok_current: 0, ok_retained: 0, pending: 0, gap: 0, na: 0 };
const cellGaps = [];
const cellPending = [];
const naCells = [];
function cell(design, route, vp, scheme) {
  const b = idx.get([design, route, vp, scheme].join('|')) || 0;
  if (b === 3) matrix.ok_current++; else if (b === 2) matrix.ok_retained++;
  else if (b === 1) { matrix.pending++; cellPending.push([design, route, vp, scheme].join(' ')); } else { matrix.gap++; cellGaps.push([design, route, vp, scheme].join(' ')); }
}
for (const r of routes) {
  if (r.noCapture || !r.widths) continue;
  for (const w of r.widths) for (const s of ['light', 'dark']) {
    for (const d of ['fr', 'sd', 'ca']) cell(d, r.name, VPW[w], s);
    const classicOk = [1440, 834, 390].includes(w) && r.expect !== 404;
    if (classicOk) cell('classic', r.name, VPW[w], s); else { matrix.na++; naCells.push('classic ' + r.name + ' ' + VPW[w] + ' ' + s); }
  }
}
function extra(list, label) {
  if (!list.length) { matrix.gap++; cellGaps.push(label); } else if (list.some((f) => f.status === 'current')) matrix.ok_current++; else matrix.ok_retained++;
}
// E3 extras per design: system/toggled frames on /aflw at 390 and 1440, consent-unanswered at 390 and 1440, nav open at 390
for (const d of ['fr', 'sd', 'ca']) {
  for (const vp of ['390x844', '1440x900']) {
    for (const s of ['system-light', 'system-dark', 'toggled-dark']) cell(d, 'aflw-home', vp, s);
    const un = frames.filter((f) => f.design === d && f.kind === 'unanswered' && f.vp === vp && (f.status === 'current' || f.status === 'retained'));
    extra(un, d + ' consent-unanswered aflw-home ' + vp);
  }
  // FR menu and CA drawer open at 390; SD: tab bar is always rendered at 390 (base frames), its rail opens at 761/834 (nav-open-rail)
  const navVps = d === 'sd' ? ['761x1112', '834x1112'] : ['390x844'];
  extra(frames.filter((f) => f.design === d && f.kind === 'counted' && navVps.includes(f.vp) && /^nav-open/.test(f.state) && (f.status === 'current' || f.status === 'retained')), d + ' AFLW nav open at ' + navVps.join('/'));
}
const expectedCells = matrix.ok_current + matrix.ok_retained + matrix.pending + matrix.gap;

// ---------- INDEX.txt reconciliation ----------
const indexChecks = [];
const idxFile = path.join(S4V, 'INDEX.txt');
if (exists(idxFile)) {
  for (const l of fs.readFileSync(idxFile, 'utf8').split(/\r?\n/)) {
    const m = /^(out\/\S+)\s+(\d+)\b/.exec(l.trim());
    if (!m) continue;
    const dir = path.join(S4V, 'raw', m[1]);
    const n = walk(dir).filter((p) => /\.png$/.test(p)).length;
    indexChecks.push([m[1], Number(m[2]), n]);
  }
}

// ---------- outputs ----------
frames.sort((a, b) => cmp(a.set, b.set) || cmp(a.path, b.path));
const clean = (s) => String(s).replace(/[\t\r\n]+/g, ' ');
const rows = ['set\tpath\tsha256\tdesign\troute\tviewport\tscheme\tstatus\tbasis\tkind\tstate\tsums'];
for (const f of frames) rows.push([f.set, f.path, f.sha, f.design, f.route, f.vp, f.scheme, f.status, f.basis, f.kind, f.state, f.sums].map(clean).join('\t'));
fs.writeFileSync(OUT_TSV, rows.join('\n') + '\n');

const tot = (arr) => { const t = {}; for (const s of STATUSES) t[s] = 0; for (const f of arr) t[f.status]++; return t; };
const T = tot(frames);
const grp = (keyFn) => { const m = new Map(); for (const f of frames) { const k = keyFn(f); if (!m.has(k)) m.set(k, []); m.get(k).push(f); } return [...m.entries()].sort((a, b) => cmp(String(a[0]), String(b[0]))); };
const tableRows = (title, entries) => {
  const out = ['| ' + title + ' | ' + STATUSES.join(' | ') + ' | total |', '|---|' + STATUSES.map(() => '---:').join('|') + '|---:|'];
  for (const [k, arr] of entries) { const t = tot(arr); out.push('| ' + k + ' | ' + STATUSES.map((s) => t[s]).join(' | ') + ' | ' + arr.length + ' |'); }
  return out;
};
const gaps = frames.filter((f) => f.status === 'GAP');
const pend = frames.filter((f) => f.status === 'PENDING-r5');
const md = [];
md.push('# ISSUE-388 P6 final visual coverage manifest (script-derived, brief 116)', '');
md.push('Generated by `issues/open/AFLDB-ISSUE-388-evidence/p6/tools/coverage-manifest.cjs` (deterministic: no clock, no git, no network). Code head: `' + HEAD + '`. Rows: `' + path.basename(OUT_TSV) + '` (one per frame; columns set, path, sha256, design, route, viewport, scheme, status, basis, then kind, state, sums). Paths are relative to `reports/ui-evidence/` (images are gitignored).', '');
md.push('Re-run after `raw-r5` arrives (or any later pull): `node issues/open/AFLDB-ISSUE-388-evidence/p6/tools/coverage-manifest.cjs` (optional `--r5 <dir>`, `--head <sha>`, `--no-rehash`). `raw-r5` present on this run: **' + (r5Present ? 'yes' : 'NO (the FR privacy group is PENDING-r5)') + '**; `s6a-r5-retention-*` json present: **' + (cFr5 ? 'yes' : 'no') + '**.', '');
md.push('## Totals', '');
md.push('Frames: **' + frames.length + '**. current ' + T.current + '; superseded ' + T.superseded + '; retained ' + T.retained + '; PENDING-r5 ' + T['PENDING-r5'] + '; GAP ' + T.GAP + '; current-S7-SWEEP ' + T['current-S7-SWEEP'] + ' (separate class: S7 whole-site sweep, one instance per route, no states, not phase acceptance, never counted in the matrix).', '');
md.push('SHA-256: ' + (REHASH ? 'every frame rehashed from disk' : 'SHA256SUMS trusted where listed') + '; vs SHA256SUMS: ok ' + sumStat.ok + ', mismatch ' + sumStat.mismatch + ', no sum entry ' + sumStat.nosum + ' (the Classic folder `raw/classic` ships no SHA256SUMS; its hashes are computed here). Sums listed but PNG not on disk: ' + sumsNotOnDisk.length + '.', '');
md.push('### Per design', '', ...tableRows('design', grp((f) => f.design)), '');
md.push('### Per set', '', ...tableRows('set', grp((f) => f.set)), '');
md.push('### Per viewport (width)', '', ...tableRows('width', grp((f) => (f.vp ? String(parseInt(f.vp, 10)) : '(none)'))), '');
md.push('### Per theme', '', ...tableRows('scheme', grp((f) => f.scheme || '(none)')), '');
md.push('### Per route (all designs; route is the instance name for counted, unanswered, first-paint and Classic frames; `ph:`, `fault:`, `completed:`, `sd1440:` prefixes mark the other capture kinds)', '', ...tableRows('route', grp((f) => f.route)), '');
md.push('## GAP list (target 0): ' + gaps.length, '');
if (!gaps.length) md.push('None. Every frame matched exactly one rule.', '');
else {
  md.push('Each GAP frame has no newer same-name capture and no retention rule covers it (reason in the TSV basis column). Grouped by design, kind, route and width; scheme and action variants are listed under each group.', '');
  for (const [k, arr] of grp((f) => (f.status === 'GAP' ? f.design + ' ' + f.kind + ' ' + f.route + ' ' + (parseInt(f.vp, 10) || '') : null)).filter((e) => e[0])) {
    md.push('- ' + k + ': ' + arr.length + ' frames; ' + arr[0].basis.replace(/\(counted base frame [^)]*\);\s*/, ''));
    for (const f of arr) md.push('  - `' + f.path.replace(/^2026-12-16-issue388-p6-s4v\//, '') + '`');
  }
  md.push('');
}
const proofCount = new Map();
for (const f of frames) if (f.status === 'retained') for (const p of new Set(f.basis.match(/s[0-9a-z]+-[a-z0-9-]+\.(?:json|txt)/g) || [])) proofCount.set(p, (proofCount.get(p) || 0) + 1);
md.push('Retained frames per proof file (a frame can cite several): ' + [...proofCount.entries()].sort((x, y) => cmp(x[0], y[0])).map((e) => '`' + e[0] + '` ' + e[1]).join('; ') + '.', '');
md.push('## PENDING-r5 group: ' + pend.length + ' frames (FR privacy, newest capture predates the head fix ' + HEAD + ')', '');
for (const [k, arr] of grp((f) => (f.status === 'PENDING-r5' ? f.set + ' / ' + f.kind : null)).filter((e) => e[0])) md.push('- ' + k + ': ' + arr.length + ' (' + [...new Set(arr.map((f) => f.route.replace(/^ph:/, '')))].join(', ') + ')');
md.push('', 'Superseded members of the same group (older captures of the same names; they are not pending): ' + frames.filter((f) => f.design === 'fr' && f.privacy && f.status === 'superseded').length + '. Eliminated stops (raw/ `privacy__{760,761,834}...cookies-mid|max`, no frame at head because the cookie table fits): ' + frames.filter((f) => f.privacy && /stop no longer taken/.test(f.basis)).length + '; on re-run with raw-r5 present none of them may reappear in raw-r5 (checked below).', '');
const reappear = frames.filter((f) => f.run === 'raw-r5' && cFr3 && cFr3.missNew.has(f.rel));
md.push('Eliminated stops that reappear in raw-r5: ' + reappear.length + (reappear.length ? ' (FINDING: ' + reappear.map((f) => f.rel).join(', ') + ')' : '') + '.', '');
md.push('## Expected matrix (design x route instance x viewport x scheme)', '');
md.push('Source: `p6/instances.json` `p6_routes` (name, widths; redirect instances with `noCapture` have no frame) x light and dark, for FR, SD, CA; plus the E3 extras per design (system-light, system-dark, toggled-dark on `aflw-home` at 390 and 1440; consent-unanswered at 390 and 1440; FR menu and CA drawer open at 390, SD rail open at 761/834). A cell is satisfied by a base (no state suffix) counted frame whose status is current or retained.', '');
md.push('Cells expected: ' + expectedCells + '. current ' + matrix.ok_current + '; retained ' + matrix.ok_retained + '; PENDING-r5 ' + matrix.pending + '; GAP ' + matrix.gap + '. Classic cells not applicable (not expected): ' + matrix.na + '.', '');
md.push('Classic expectation (JUDGEMENT, stated so it can be overruled): `raw/classic` is the Classic reference captured at 1440, 834 and 390 only (`capture-meta.{1440,834,390}.json`); the six 404-class P6 instances are not pw-classic frames (`s4a-summary.txt` line 1: kit NO404 groups; Classic not-found is covered by the E1 `/_not-found` chunk compare and `classic-nr.json` notFound 6). So Classic cells are expected only for widths 1440/834/390 and non-404 instances; 360, 760, 761 and the 404 instances are listed as N/A, not GAP.', '');
md.push('GAP cells: ' + (cellGaps.length ? '' : 'none.'));
for (const c of cellGaps.slice(0, 60)) md.push('- ' + c);
md.push('', 'PENDING-r5 cells: ' + cellPending.length + (cellPending.length ? ' (FR `privacy` base frames: ' + cellPending.join('; ') + ')' : '') + '.', '');
md.push('## Method (rules applied, in order, per frame; exactly one status each)', '');
md.push('1. Frames are the PNGs of `s4v/raw` (counted, consent-unanswered, ph, fault, `raw/classic`), `raw-r1`, `raw-r3`, `raw-r4`, `raw-r5` (if present), `first-paint` (not `first-paint/sheets`), and `s6x` (`ph-r4` incl. controls, `completed`, `sd1440`). Frames are grouped by identity key = design + capture kind + relative frame name; runs are ordered raw-classic < raw/first-paint (fd205ce9) < raw-r1 (SD 15662e59) < raw-r3 (FR 2f38db26) < s6x < raw-r4 (FR 709b5ea8) < raw-r5 (FR ' + HEAD + ').');
md.push('2. **superseded**: every capture of a key that is not the newest (basis names the immediately newer capture). Also the stops that no longer exist at head (SD team-sheet mid/max at 760, SD venues mid/max at 390, FR privacy cookies mid/max at 760/761/834: the tables fit, per the `missingInNew` list of `s4r1-retention-counted.json` / `s6a-r3-retention-counted.json`).');
md.push('3. Newest capture of a key: **current** when Classic (`raw/classic`, unchanged: `s4a2-admissibility.txt`), CA `raw/` (CA unchanged since fd205ce9), SD `raw-r1`, any `s6x` frame, or `raw-r5`. **PENDING-r5** for any FR `privacy` frame (counted `privacy*`, ph `privacy` route) whose newest capture is not raw-r5.');
md.push('4. **retained** when the newest capture is older than the head and a recorded proof still covers it: a pixel-equal pair or an explained class (aflw-home random block, anti-alias noise <= 16 px / delta <= 2, ph-completed-wait) in `s4r1-retention-counted.json` (SD, R1 vs fd205ce9), `s6a-r3-retention-counted.json` and `s6a-r4-retention-counted.json` (FR chain, plus `s6a-r5-retention-counted.json` when present); FR ph before__ frames via `s6a-r4-retention-ph.json`; FR additionally by scope (' + SCOPE + '). Frames that are not counted run frames (consent-unanswered, fault, first-paint) are retained by a ROUTE PROXY (JUDGEMENT): the counted full-page base frame of the same route, viewport and scheme is pixel-equal or only in an explained class across the same chain, so the change cannot have altered that render; a base frame with an IN-REACH or UNEXPLAINED difference leaves the frame a GAP.');
md.push('5. Anything else is **GAP**.', '');
md.push('S7 additions (brief 124): `s7/recapture/{first-paint,fault}` (SD at head ' + HEAD + ') use the same identity keys as the `s4v` first-paint and `raw` fault frames, so rule 2 supersedes the fd205ce9 captures and the new frames are **current**; `s7/sweep/{cand,fr,sd,ca}` frames are the separate class **current-S7-SWEEP** (kind `sweep`, route prefixed `sweep:`), never matched to phase-matrix cells.', '');
md.push('Not frames, listed separately as derived (contact sheets, review crops and sheets, first-paint sheets):', '', '| derived folder | PNG | other files |', '|---|---:|---:|');
for (const [k, v] of [...derived.entries()].sort((a, b) => cmp(a[0], b[0]))) md.push('| ' + k + ' | ' + v.png + ' | ' + v.other + ' |');
md.push('', 'Non-PNG files inside the frame sets (json, txt, log; not frames, not listed): ' + [...aux.entries()].sort((a, b) => cmp(a[0], b[0])).map((e) => e[0] + ' ' + e[1].other).join('; ') + '.', '');
md.push('## Integrity', '');
md.push('- SHA256SUMS: mismatches ' + sumStat.mismatch + (mismatches.length ? ' (' + mismatches.slice(0, 10).join(', ') + ')' : '') + '; frames without a sum entry ' + sumStat.nosum + '; sums for PNGs not on disk ' + sumsNotOnDisk.length + '.');
md.push('- `INDEX.txt` per-folder PNG counts vs disk (expected from INDEX / found): ' + indexChecks.map((c) => c[0].replace(/^out\//, '') + ' ' + c[1] + '/' + c[2] + (c[1] === c[2] ? '' : ' MISMATCH')).join('; ') + '.');
md.push('- Frame counts per set: ' + grp((f) => f.set).map(([k, a]) => k + ' ' + a.length).join('; ') + '.', '');
md.push('## Judgements the orchestrator may overrule', '');
md.push('1. Classic matrix scope (above).', '2. Route proxy for consent-unanswered, fault and first-paint frames (rule 4).', '3. FR `raw-r4` before__ frames are `retained` (scope + `s6a-r4-retention-ph.json`), not `current`, until raw-r5 recaptures them; the brief names raw-r5 as their current set.', '4. s6x FR frames (build 2f38db26) are `current` outside the privacy group because brief 116 makes every s6x frame current; privacy ph frames in s6x are superseded by raw-r4 and so ride the PENDING-r5 chain.', '');
fs.writeFileSync(OUT_MD, md.join('\n') + '\n');
console.log(JSON.stringify({ frames: frames.length, totals: T, matrix: Object.assign({ expected: expectedCells }, matrix), sums: sumStat, r5Present }));
