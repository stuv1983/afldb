'use strict';
// local analysis of a ph-probe JSON (served or completed). Usage: node s6x-analyse-ph.cjs <json> [--list]
const fs = require('node:fs');
const j = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const out = { mode: j.mode, design: j.design, build: j.build, startedAt: j.startedAt, finishedAt: j.finishedAt, items: j.items.length, images: (j.images || []).length, notes: j.notes, completedFail: j.completedFail, expectFilter: j.expectFilter, fatal: j.fatal, telemetry: j.telemetry && { logging: j.telemetry.logging, autocomplete: j.telemetry.autocomplete, rscPrefetch: j.telemetry.rscPrefetch, beacons: j.telemetry.beacons, blocked: j.telemetry.blocked.length, refused: j.telemetry.refused.length } };
if (j.mode === 'served') {
  const fields = j.items.flatMap((it) => it.fields.map((f) => ({ ...f, route: it.route, width: it.width, scheme: it.scheme })));
  const by = {}; for (const f of fields) by[f.where] = (by[f.where] || 0) + 1; out.fieldsByWhere = by; out.fieldTotal = fields.length;
  const ok = (f) => !f.error && f.pixel && (f.pixel.verdict === 'PASS' || f.pixel.verdict === 'NA-transparent') && f.rowsFail === 0;
  const byWhereOk = {}; for (const f of fields) { byWhereOk[f.where] = byWhereOk[f.where] || { n: 0, pass: 0 }; byWhereOk[f.where].n += 1; if (ok(f)) byWhereOk[f.where].pass += 1; } out.byWhereOk = byWhereOk;
  out.notPass = fields.filter((f) => !ok(f)).map((f) => ({ route: f.route, w: f.width, s: f.scheme, where: f.where, error: f.error, pixel: f.pixel && f.pixel.verdict, rowsFail: f.rowsFail }));
  out.fontUnder12 = fields.filter((f) => (f.ph && f.ph.fontSize < 12) || (f.completed && f.completed.fontPx < 12)).length;
  out.minMargin = Math.min(...fields.filter((f) => Number.isFinite(f.minMargin)).map((f) => f.minMargin));
  out.marginUnder4 = fields.filter((f) => Number.isFinite(f.minMargin) && f.minMargin < 4).length;
  const comp = fields.filter((f) => f.completed); out.completed = { fields: comp.length, verdicts: comp.reduce((a, f) => { a[f.completed.verdict] = (a[f.completed.verdict] || 0) + 1; return a; }, {}),
    minMargin: comp.length ? Math.min(...comp.filter((f) => Number.isFinite(f.completed.margin)).map((f) => f.completed.margin)) : null,
    fails: comp.filter((f) => f.completed.verdict !== 'PASS' && f.completed.verdict !== 'NA-transparent').map((f) => ({ route: f.route, w: f.width, s: f.scheme, where: f.where, verdict: f.completed.verdict, reasons: f.completed.reasons, tries: f.completed.tries, text: f.completed.text, margin: f.completed.margin, textWidth: f.completed.textWidth, textArea: f.completed.textArea, pixel: f.completed.pixel && f.completed.pixel.verdict })),
    texts: [...new Set(comp.map((f) => f.completed.text))] };
  const fr = j.items.filter((it) => it.frameWait); out.frames = { items: fr.length, ok: fr.filter((it) => it.frameWait.ok).length, notOk: fr.filter((it) => !it.frameWait.ok).map((it) => ({ route: it.route, w: it.width, s: it.scheme, reason: it.frameWait.reason })), withAnimated: fr.filter((it) => it.frameWait.animated.length).length,
    tries: fr.reduce((a, it) => { a[it.frameWait.tries] = (a[it.frameWait.tries] || 0) + 1; return a; }, {}), beforeImages: (j.images || []).filter((n) => n.startsWith('before__')).length, beforeAflw: (j.images || []).filter((n) => /^before__.*aflw/.test(n)) };
  out.themeNotOk = j.items.filter((it) => !it.themeOk).length; out.docOverflow = j.items.filter((it) => it.doc && it.doc.over).length;
} else if (j.mode === 'completed') {
  const rows = []; const fieldsNA = [];
  for (const it of j.items) for (const f of it.fields) { if (!f.strings || !f.strings.length) { fieldsNA.push({ route: it.route, w: it.width, s: it.scheme, where: f.where, i: f.i, verdict: f.verdict, reasons: f.reasons, ownPlaceholder: f.ownPlaceholder, list: f.list && f.list.length, error: f.error }); }
    for (const s of f.strings || []) rows.push({ route: it.route, w: it.width, s: it.scheme, where: f.where, i: f.i, configured: (f.list || []).length, k: s.k, text: s.text, textWidth: s.textWidth, textArea: s.textArea, margin: s.margin, fontPx: s.fontPx, pixel: s.pixel && s.pixel.verdict, inkClear: s.pixel && s.pixel.inkClear, verdict: s.verdict, reasons: s.reasons, shot: s.viewportShot }); }
  out.cases = rows.length; out.pass = rows.filter((r) => r.verdict === 'PASS').length; out.fail = rows.filter((r) => r.verdict !== 'PASS' && r.verdict !== 'NA-transparent'); out.transparent = rows.filter((r) => r.verdict === 'NA-transparent').length;
  out.minMargin = rows.length ? Math.min(...rows.map((r) => r.margin).filter(Number.isFinite)) : null; out.minFont = rows.length ? Math.min(...rows.map((r) => r.fontPx)) : null; out.minInkClear = rows.length ? Math.min(...rows.map((r) => r.inkClear).filter(Number.isFinite)) : null;
  out.fieldsWithoutStrings = fieldsNA; out.unmeasuredFields = j.items.flatMap((it) => it.fields.filter((f) => f.unmeasured && f.unmeasured.length).map((f) => ({ route: it.route, w: it.width, s: it.scheme, where: f.where, unmeasured: f.unmeasured })));
  out.loads = j.items.map((it) => ({ route: it.route, w: it.width, s: it.scheme, themeOk: it.themeOk, status: it.status, fields: it.fields.map((f) => `${f.where}${f.i}:${f.verdict}:${(f.strings || []).length}/${(f.list || []).length}`), over: it.doc && it.doc.over }));
  out.rows = rows;
}
if (process.argv.includes('--list')) console.log(JSON.stringify(out, null, 1)); else { const o = { ...out }; delete o.rows; delete o.loads; console.log(JSON.stringify(o, null, 1)); }
