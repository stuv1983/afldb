// redate-evening.js <worktree> <D YYYY-MM-DD> <WSTART HH:MM> <WEND HH:MM> <CUTOFF HH:MM> <RESTART HH:MM> [--fixture]
// Parameterised copy of redate.js (run succdated-20261202, 2 Dec evening window). Only the window, cutoff and restart values became
// arguments; the budget shape is checked before any byte is touched: WEND-WSTART >= 120 min, CUTOFF = WSTART+60, RESTART = CUTOFF+5.
// Applies the dated-packet byte changes (orchestrator recipe, run succdated-20261202). Exact-count replacements only; throws on any miss.
const fs = require('fs'), path = require('path');
const [wt, D, WS, WE, CU, RB, flag] = process.argv.slice(2);
const hm = x => { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(x || "")) throw new Error("not HH:MM " + x); return +x.slice(0, 2) * 60 + +x.slice(3); };
if (flag !== undefined && flag !== "--fixture") throw new Error("unknown flag " + flag);
{ const ws = hm(WS), we = hm(WE), cu = hm(CU), rb = hm(RB); if (!(we - ws >= 120 && cu === ws + 60 && rb === cu + 5 && we - 15 > rb)) throw new Error(`budget shape: window ${WS}-${WE}, cutoff ${CU}, restart ${RB}`); }
if (!wt || !/^20\d\d-\d\d-\d\d$/.test(D || '')) throw new Error('usage: redate-evening.js <worktree> <YYYY-MM-DD> <WSTART> <WEND> <CUTOFF> <RESTART> [--fixture]');
const d0 = new Date(D + 'T00:00:00Z'); if (d0.toISOString().slice(0, 10) !== D) throw new Error('not a real date ' + D);
const N = new Date(d0.getTime() + 86400000).toISOString().slice(0, 10);
const PKT = 'docs/v2/evidence/release-18a018d6-successor-20261201/scripts';
const R7 = 'docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128/verify';
const who = flag === '--fixture' ? 'FIXTURE date, not a sitting date' : 'owner sitting date';
function edit(rel, fn) { const f = path.join(wt, rel); const s = fs.readFileSync(f, 'utf8'); if (s.includes('\r')) throw new Error('CR in ' + rel); const t = fn(s); if (t === s) throw new Error('no change ' + rel); fs.writeFileSync(f, t); }
function rep1(s, a, b, rel) { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${rel}: ${n} occurrences of ${a.slice(0, 60)}`); return s.replace(a, () => b); }
function insertAfterForms(s, line, rel) {
  const L = s.split('\n'); let at = 2; // after line 3 (index 2) by default
  for (let i = 0; i < 14 && i < L.length; i++) if (/^# (D4 AMENDED FORM|ASTRA R1 FORM)/.test(L[i])) at = i;
  L.splice(at + 1, 0, line); return L.join('\n');
}
const ROLE_A = 'PREP/main = 1175f212 (the 2 Dec merge of PR #8 = afldb-gate-reviewed^{}; never a release target';
const ROLE_B = 'PREP/main = origin/main = afldb-gate-reviewed^{} ON THE DAY, read and verified by RUNBOOK section 0a and never a packet literal (it was 1175f212, then d28d7160, on 2 Dec); never a release target';
const SDC = `      # the sitting date (${who}), Australia/Melbourne, YYYY-MM-DD; a change is new bytes: a new tested commit, a new SREV4 and manifest pin, a new review and a new approval`;
const dated = {
  'r1-p1-precheck.sh': `SITTING_DATE='${D}'`, 'r1-p2-ff.sh': `SITTING_DATE='${D}'`, 'r1-p3-build.sh': `SITTING_DATE='${D}'`, 'r1-rawhead.sh': `SITTING_DATE='${D}'`,
  'r1-p4-gate-promote.sh': `CUTOFF_LOCAL='${D} ${CU}', RESTART_BY_LOCAL='${D} ${RB}'`,
};
for (const f of ['r1-p1-precheck.sh', 'r1-p2-ff.sh', 'r1-p3-build.sh', 'r1-rawhead.sh']) edit(`${PKT}/${f}`, s => {
  const re = /^SITTING_DATE='PENDING' .*$/m; if ((s.match(/^SITTING_DATE=/mg) || []).length !== 1 || !re.test(s)) throw new Error(f + ': SITTING_DATE line');
  return s.replace(re, () => `SITTING_DATE='${D}'${SDC}`);
});
edit(`${PKT}/r1-p4-gate-promote.sh`, s => {
  let t = s; const c = /^CUTOFF_LOCAL='PENDING' .*$/m, r = /^RESTART_BY_LOCAL='PENDING' .*$/m;
  if (!c.test(t) || !r.test(t)) throw new Error('P4 literals');
  t = t.replace(c, () => `CUTOFF_LOCAL='${D} ${CU}'      # promotion cutoff, Australia/Melbourne wall time YYYY-MM-DD HH:MM (${who}; window ${WS}-${WE}). A change means new bytes, a new tested commit, a new manifest pin, a new review and a new approval. Never an argument or environment variable.`);
  t = t.replace(r, () => `RESTART_BY_LOCAL='${D} ${RB}'  # the restart deadline printed to the owner (cutoff + 5 min); likewise`);
  return t;
});
const ALL = ['r1-p1-precheck.sh', 'r1-p2-ff.sh', 'r1-p3-build.sh', 'r1-p3b-build-check.sh', 'r1-p4-gate-promote.sh', 'r1-p5-accept.sh', 'r1-p6-observe.sh', 'r1-rollback.sh'];
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Melbourne" }).format(new Date()); // Melbourne preparation date
for (const f of ALL) edit(`${PKT}/${f}`, s => {
  let t = rep1(s, ROLE_A, ROLE_B, f);
  if (f === 'r1-p1-precheck.sh') t = rep1(t, '(PREP 1175f212 since 2 Dec 2026)', '(read and verified on the day by RUNBOOK section 0a)', f);
  if (f === 'r1-p2-ff.sh') t = rep1(t, 'origin/main = PREP 1175f212)', 'origin/main = PREP, read on the day by RUNBOOK section 0a)', f);
  const line = dated[f]
    ? `# DATED FORM (${today}; ${who} ${D}; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 1ccc333f. Changes: ${dated[f]}; the role comment (PREP is read and verified on the day by RUNBOOK section 0a, never a literal). No other code change.`
    : `# DATED PACKET (${today}; comment only; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 1ccc333f. Only the role comment changed (PREP is read and verified on the day by RUNBOOK section 0a, never a literal). No code change.`;
  return insertAfterForms(t, line, f);
});
// the G0 verify packet (R7): exactly the three date sites; the wrapper's BUNDLE_SHA and both manifests are left to build-sums.sh
edit(`${R7}/bundle/g0-core.sh`, s => rep1(s,
  'DAY=${1:-}; [[ $DAY =~ ^2026-11-2[4-9]$ ]] || { echo "STOP usage: <YYYY-MM-DD Melbourne date of the run, 2026-11-24..29>"; exit 2; }',
  `DAY=\${1:-}; [[ $DAY =~ ^(${D}|${N})$ ]] || { echo "STOP usage: <YYYY-MM-DD Melbourne date of the run, ${D} or ${N}>"; exit 2; }`, 'g0-core.sh'));
edit(`${R7}/afldb-verify-call.sh`, s => {
  let t = rep1(s, '    [ $# = 1 ] && [[ $1 =~ ^2026-11-2[4-9]$ ]] || usage; D=$1', `    [ $# = 1 ] && [[ $1 =~ ^(${D}|${N})$ ]] || usage; D=$1`, 'wrapper:378');
  t = rep1(t, "AEDT=39600   # Australia/Melbourne's UTC offset (s) on every date g0 accepts (2026-11-24..29 are AEDT); Git Bash has no zoneinfo",
    `AEDT=39600   # Australia/Melbourne's UTC offset (s) on every date g0 accepts (${D} and ${N} are AEDT, checked against zoneinfo when re-dated); Git Bash has no zoneinfo`, 'wrapper:91');
  return t;
});
console.log(`REDATE APPLIED D=${D} N=${N} window ${WS}-${WE} cutoff ${CU} restart ${RB} prepared ${today} (${who})`);
