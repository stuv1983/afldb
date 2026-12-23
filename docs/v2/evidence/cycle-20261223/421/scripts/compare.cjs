// Stream P (ISSUE-421 E2E): compare the state documents of the live, rebuilt, candidate and changed databases.
// node compare.cjs <dir of state-*.json>  -> prints a JSON summary of the survival checks.
const fs = require('fs');
const path = require('path');
const dir = process.argv[2];
const load = (n) => { const f = path.join(dir, `state-${n}.json`); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };
const names = ['live0', 'live1', 'live2', 'rebuilt', 'cand0', 'cand1', 'cand2', 'cand3', 'chg'];
const s = Object.fromEntries(names.map((n) => [n, load(n)]));
const strip = (rows) => rows.map((r) => ({ ...r }));
// The comparable decision per subject: the current (last) row's open/resolution/adjudication/admin, ignoring ids.
function decisions(doc) {
  if (!doc) return null;
  const out = {};
  for (const [k, v] of Object.entries(doc.state)) {
    const rows = Array.isArray(v) ? v : v?.rows ?? [];
    out[k] = {
      rows: rows.length,
      current: rows.length ? (({ open, resolution, adjudicationId, adminUserId, reopened }) => ({ open, resolution, adjudicationId, adminUserId, reopened }))(rows[rows.length - 1]) : null,
      accepted: rows.filter((r) => (r.resolution || '').startsWith('accepted: ')).map((r) => ({ adjudicationId: r.adjudicationId, adminUserId: r.adminUserId, reopened: r.reopened })),
      ...(Array.isArray(v) ? {} : { dob: v?.dob, disputed: v?.disputed }),
    };
  }
  return out;
}
const d = Object.fromEntries(names.map((n) => [n, decisions(s[n])]));
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ledgerEq = (a, b) => a && b && eq(a.ledger, b.ledger);
const summary = {
  counts: Object.fromEntries(names.filter((n) => s[n]).map((n) => [n, s[n].counts])),
  ledgerRows: s.live2?.ledger.map((l) => [l.id, l.issueType, l.decision, l.supersedesId, l.adminUserId, l.fpOk]),
  checks: {
    'ledger live1 == live2 (unchanged imports append nothing)': ledgerEq(s.live1, s.live2),
    'ledger live2 == cand0 (reinstated byte-for-byte)': ledgerEq(s.live2, s.cand0),
    'ledger cand0 == cand1 == cand2 == cand3 (replay and imports append nothing)': ledgerEq(s.cand0, s.cand1) && ledgerEq(s.cand1, s.cand2) && ledgerEq(s.cand2, s.cand3),
    'every fingerprint verifies': (s.cand3?.ledger ?? []).every((l) => l.fpOk),
    'rebuilt has no ledger and no accepted rows (the ISSUE-421 loss, before replay)': s.rebuilt?.counts.ledger === 0 && s.rebuilt?.counts.acceptedRows === 0,
    'cand0 (reinstated, before replay): no accepted rows': s.cand0?.counts.acceptedRows === 0,
    // A reopened acceptance is NOT re-applied (its head is the reopen): live keeps the superseded accepted row beside the
    // reopened open row; the rebuilt candidate holds only the open row, the superseded acceptance stays in the ledger.
    'cand1 accepted rows == live2 accepted rows minus reopened ones': s.cand1?.counts.acceptedRows
      === (s.live2?.counts.acceptedRows ?? 0) - (s.live2?.ledger ?? []).filter((l) => l.decision === 'reopened').length,
    'decisions cand1 current == live2 current (open/resolution/adjudication/admin per subject)':
      d.cand1 && d.live2 && Object.keys(d.live2).every((k) => eq(d.live2[k].current?.resolution, d.cand1[k].current?.resolution)
        && eq(d.live2[k].current?.open, d.cand1[k].current?.open) && eq(d.live2[k].current?.adminUserId, d.cand1[k].current?.adminUserId)
        && eq(d.live2[k].current?.adjudicationId ?? null, d.cand1[k].current?.adjudicationId ?? null)),
    'birth dates and dob_disputed equal live2 vs cand1': d.cand1 && d.live2 && Object.keys(d.live2).every((k) => eq(d.live2[k].dob, d.cand1[k].dob) && eq(d.live2[k].disputed, d.cand1[k].disputed)),
    'cand1 == cand2 data_issues (second replay idempotent)': s.cand1?.counts.dataIssuesMd5 === s.cand2?.counts.dataIssuesMd5,
    'no duplicate open issues anywhere': names.filter((n) => s[n]).every((n) => s[n].counts.duplicateOpenKeys === 0 && s[n].counts.duplicateOpenDob === 0),
    'data_edits and auth_audit_log unchanged by replay (cand0 -> cand3)': s.cand0 && s.cand3 && s.cand0.counts.dataEdits === s.cand3.counts.dataEdits && s.cand0.counts.authAuditLog === s.cand3.counts.authAuditLog,
  },
  decisions: { live2: d.live2, cand1: d.cand1, cand3: d.cand3, chg: d.chg },
};
console.log(JSON.stringify(summary, null, 1));
