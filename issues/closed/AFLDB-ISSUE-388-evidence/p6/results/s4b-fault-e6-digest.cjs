'use strict';
// digest of a fault-pilot-<label>.json: E6 measures as demonstrated (read-only, local)
const fs = require('fs');
const f = process.argv[2];
const j = JSON.parse(fs.readFileSync(f, 'utf8'));
const mask = (s) => String(s).replace(/[0-9a-f]{6,}/gi, '<digest>');
const uniq = (arr) => { const m = new Map(); for (const a of arr) m.set(a, (m.get(a) || 0) + 1); return [...m].map(([k, v]) => `${v}x ${k}`); };
const R = j.results;
const out = [];
out.push(`label ${j.label}  frames ${R.length}  checkFailures ${j.checkFailures}  at ${j.at}`);
out.push(`widths ${[...new Set(R.map((r) => r.width))]}  schemes ${[...new Set(R.map((r) => r.scheme))]}  routes ${[...new Set(R.map((r) => r.route))]}`);
out.push(`status: ${uniq(R.map((r) => r.status)).join('; ')}`);
out.push(`boundary h1: ${uniq(R.map((r) => r.dom.h1)).join('; ')}`);
out.push(`boundary placement main#main > .empty direct child: ${uniq(R.map((r) => r.dom.emptyDirectChild)).join('; ')}`);
out.push(`inside .site-design wrapper: ${uniq(R.map((r) => r.dom.insideDesignWrapper)).join('; ')}`);
out.push(`designWrapper class: ${uniq(R.map((r) => r.dom.designWrapper)).join('; ')}`);
out.push(`boundary parents chain: ${uniq(R.map((r) => r.dom.emptyParents.join(' < '))).join('; ')}`);
out.push(`digest line: ${uniq(R.map((r) => r.dom.digestLine)).join('; ')}`);
out.push(`secondary link: ${uniq(R.map((r) => JSON.stringify(r.dom.secondaryLink))).join('; ')}`);
out.push(`data-theme: ${uniq(R.map((r) => `${r.scheme}:${r.dom.dataTheme}`)).join('; ')}`);
out.push(`page-level overflow none: ${uniq(R.map((r) => r.dom.scroll.html[0] <= r.dom.scroll.html[1] + 0.5 && r.dom.scroll.body[0] <= r.dom.scroll.body[1] + 0.5)).join('; ')}`);
out.push(`beacon count on load: ${uniq(R.map((r) => r.beaconCount)).join('; ')}`);
out.push(`beacon payload (key set, eventType, route==path, detail): ${uniq(R.map((r) => { const b = r.beacons[0] || {}; return `${Object.keys(b).sort().join(',')} | ${b.eventType} | routeEqualsPath=${b.route === r.route} | ${mask(b.detail)}`; })).join('; ')}`);
out.push(`keyboard Tab reached "Try again": ${uniq(R.map((r) => r.keyboard.reached)).join('; ')}; :focus-visible on arrival: ${uniq(R.map((r) => r.keyboard.focusVisible)).join('; ')}; tabs to reach: ${uniq(R.map((r) => r.keyboard.tabs)).join('; ')}`);
out.push(`console count per frame: ${uniq(R.map((r) => r.consoleCount)).join('; ')}; pageErrors total ${R.reduce((n, r) => n + r.pageErrors.length, 0)}`);
out.push(`console messages (masked): ${uniq(R.flatMap((r) => r.console.map((c) => mask(c).replace(/https?:\/\/[^\s]+/g, '<url>')))).join('; ')}`);
for (const mode of ['click', 'enter', 'space']) {
  const A = R.map((r) => r.activations[mode]);
  out.push(`[${mode}] available ${uniq(A.map((a) => a.available)).join('; ')}; fresh-load tab (non-click) reached ${uniq(A.map((a) => a.tab ? `${a.tab.reached}/${a.tab.focusVisible}` : '-')).join('; ')}`);
  out.push(`[${mode}] requests after activation: ${uniq(A.map((a) => a.requests.map((q) => `${q.method} ${mask(q.url)} ${q.type}${q.rsc ? ' rsc' : ''}`).join(' + ') || '(none)')).join('; ')}`);
  out.push(`[${mode}] document/RSC re-requested ${uniq(A.map((a) => a.documentRerequested)).join('; ')}; navigations ${uniq(A.map((a) => a.navigations)).join('; ')}; beaconsAdded ${uniq(A.map((a) => a.beaconsAdded)).join('; ')}; beacon payloads ${uniq(A.map((a) => (a.beaconPayloads || []).map((b) => `${b.eventType} ${mask(b.detail)}`).join(',') )).join('; ')}`);
  out.push(`[${mode}] boundary shown again ${uniq(A.map((a) => a.boundaryShownAgain)).join('; ')}; pageErrors ${A.reduce((n, a) => n + a.pageErrors.length, 0)}`);
  out.push(`[${mode}] focus after: ${uniq(A.map((a) => { const x = a.focusAfter; return x ? `${x.tag}${x.isBody ? '(body)' : ''} insideBoundary=${x.insideBoundary} isTryAgain=${x.isTryAgain} focusVisible=${x.focusVisible}` : '-'; })).join('; ')}`);
}
console.log(out.join('\n'));
