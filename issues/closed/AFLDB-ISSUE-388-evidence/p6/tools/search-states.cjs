// deploy | ISSUE-388 P5 search page expected state assertions for every reader
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P5 (new, 12 Dec 2026; R11-388-03, amendments 15.5, launch review section 3.4): every reader that loads a `/search` instance
// (html-compare, body-witness, seo-compare, probe-overflow, the capture spec) asserts the instance's EXPECTED STATE first. A page that is
// not in its expected state is a FAIL, never an EQUAL: two builds that both render "Too many searches" or the route error shell would
// otherwise compare equal. Every assertion is scoped to `main#main`; the Classic strings are kept by every design (parity), so a design
// build is judged on the same text (non-strict) and Classic on the text plus the Classic structure (strict).
//   kind          instance                       asserts (inside main#main)
//   none          /search                        "Enter at least 2 characters to search."; combobox input empty; no scope link
//   below-min     /search?q=a                    the same sentence; combobox value = exp.q; no scope link
//   no-results    /search?q=zzqxv                an h2 "No results for “<q>”" (strict: under div.empty); no clientRef input
//   unanswerable  per lookup                     an h2 beginning "AFLDB can’t answer this" (strict: div.empty h2 under section.section); exactly one clientRef input (feedback form)
//   nl-answer     one per payload kind           an h2 equal to exp.headline (strict: section.section > h2); summary "How was this calculated?"; exactly one clientRef input
//   legacy-player per lookup                     text "Players with "; no clientRef input; exp.refine !== false: the "Open in the grid solver to refine" link present (Grid Solver audience is public, plan 15.11)
//   legacy-club   per lookup                     text "Teams with "; no clientRef input
//   intent        matchup                        a.search-intent-link (or an anchor containing exp.intentText)
//   aflw-none     scope=aflw, no result          h1 "Search AFLW"; "No AFLW results for"
//   aflw-results  scope=aflw, results            h1 "Search AFLW"; an "AFLW career" or "AFLW clubs" heading or header; no "No AFLW results for"
//   qm-rows       qualifying-matches with rows   h1 "Qualifying Matches"; no "No qualifying matches"
//   qm-empty      qualifying-matches, no rows    NO h1; "No qualifying matches"
// Every kind also asserts: status 200 (when given), main#main present, the route error shell absent, "Too many searches" absent, and no
// `[data-ds-search]` form inside main (the header search form lives outside it, plan 15.5).
// Two ways to read the facts (the SAME facts object, the SAME judge): factsFromHtml(raw html) for the HTTP readers and domFacts, a
// self-contained function for page.evaluate, for the browser readers.
// Usage as a module: assertHtml(html, status, exp, { strict }), assertDom(page, exp, { strict }), stateFor(route, html, status, { strict }).
//        node search-states.cjs --self-test     pure checks on synthetic markup
const KINDS = ['none', 'below-min', 'no-results', 'unanswerable', 'nl-answer', 'legacy-player', 'legacy-club', 'intent', 'aflw-none', 'aflw-results', 'qm-rows', 'qm-empty'];
const MIN_SENTENCE = 'Enter at least 2 characters to search.';
const UNANSWERABLE = 'AFLDB can’t answer this';

// ---- facts ------------------------------------------------------------------------------------------------------------------------
const decode = (s) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
// React text-node separators (<!-- -->) are removed first, not replaced by a space (P2/S4a fix kept from seo-compare).
const text = (html) => decode(html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`, 'i')); return m ? decode(m[1]) : null; };

function factsFromHtml(html) {
  const errorShell = /<html\b[^>]*\bid="__next_error__"/.test(html);
  const open = html.match(/<main\b[^>]*\bid="main"[^>]*>/);
  if (!open) return { hasMain: false, errorShell };
  const start = open.index + open[0].length;
  const end = html.indexOf('</main>', start);
  const main = html.slice(start, end < 0 ? undefined : end);
  const all = (re) => [...main.matchAll(re)].map((m) => text(m[1]));
  const combo = main.match(/<input\b[^>]*\brole="combobox"[^>]*>/i);
  const refs = [...main.matchAll(/<input\b[^>]*\bname="clientRef"[^>]*>/gi)];
  return {
    hasMain: true, errorShell, text: text(main),
    h1s: all(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi), h2s: all(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi),
    emptyH2s: all(/<div\b[^>]*\bclass="[^"]*\bempty\b[^"]*"[^>]*>\s*<h2\b[^>]*>([\s\S]*?)<\/h2>/gi),
    sectionH2s: all(/<section\b[^>]*\bclass="[^"]*\bsection\b[^"]*"[^>]*>\s*<h2\b[^>]*>([\s\S]*?)<\/h2>/gi),
    summaries: all(/<summary\b[^>]*>([\s\S]*?)<\/summary>/gi), anchors: all(/<a\b[^>]*>([\s\S]*?)<\/a>/gi),
    intentLink: /<a\b[^>]*\bclass="[^"]*\bsearch-intent-link\b/.test(main),
    clientRefCount: refs.length, clientRefValue: refs[0] ? attr(refs[0][0], 'value') : null,
    comboValue: combo ? (attr(combo[0], 'value') ?? '') : null,
    dsSearchInMain: (main.match(/\bdata-ds-search\b/g) || []).length,
  };
}
// Runs in the page (page.evaluate(domFacts)): must stay self-contained.
function domFacts() {
  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const errorShell = document.documentElement.id === '__next_error__';
  const main = document.querySelector('main#main');
  if (!main) return { hasMain: false, errorShell };
  const q = (sel) => [...main.querySelectorAll(sel)].map((e) => clean(e.textContent));
  const combo = main.querySelector('input[role="combobox"]');
  const ref = main.querySelector('input[name="clientRef"]');
  return {
    hasMain: true, errorShell, text: clean(main.textContent),
    h1s: q('h1'), h2s: q('h2'), emptyH2s: q('div.empty h2'), sectionH2s: q('section.section > h2'), summaries: q('summary'), anchors: q('a'),
    intentLink: Boolean(main.querySelector('a.search-intent-link')),
    clientRefCount: main.querySelectorAll('input[name="clientRef"]').length, clientRefValue: ref ? ref.value : null,
    comboValue: combo ? combo.value : null, dsSearchInMain: main.querySelectorAll('[data-ds-search]').length,
  };
}

// ---- judge ------------------------------------------------------------------------------------------------------------------------
function judge(f, exp, opt = {}) {
  const strict = opt.strict !== false;
  const problems = [];
  const need = (cond, msg) => { if (!cond) problems.push(msg); };
  if (!exp || !KINDS.includes(exp.kind)) return { ok: false, kind: exp && exp.kind, problems: [`no valid expected state declared (${exp && exp.kind})`] };
  if (opt.status !== undefined) need(opt.status === 200, `status ${opt.status}, expected 200`);
  need(!f.errorShell, 'route error shell (__next_error__) present');
  if (!f.hasMain) { problems.push('no main#main'); return { ok: false, kind: exp.kind, problems }; }
  need(!/Too many searches/.test(f.text), '"Too many searches" present');
  need(f.dsSearchInMain === 0, `${f.dsSearchInMain} [data-ds-search] form(s) inside main#main`);
  const hasH2 = (pred) => f.h2s.some(pred);
  const scopeLink = f.anchors.some((a) => /^Search AFLW only/.test(a) || /^Search all AFL history instead/.test(a));
  switch (exp.kind) {
    case 'none':
      need(f.text.includes(MIN_SENTENCE), `missing "${MIN_SENTENCE}"`);
      need(f.comboValue === '' || f.comboValue === null, `search input is not empty (${JSON.stringify(f.comboValue)})`);
      need(!scopeLink, 'scope link present'); need(f.clientRefCount === 0, 'clientRef input present'); break;
    case 'below-min':
      need(f.text.includes(MIN_SENTENCE), `missing "${MIN_SENTENCE}"`);
      need(f.comboValue === (exp.q ?? 'a'), `search input value ${JSON.stringify(f.comboValue)}, expected ${JSON.stringify(exp.q ?? 'a')}`);
      need(!scopeLink, 'scope link present'); need(f.clientRefCount === 0, 'clientRef input present'); break;
    case 'no-results': {
      const want = `No results for “${exp.q}”`;
      need(hasH2((h) => h === want), `no h2 "${want}"`);
      if (strict) need(f.emptyH2s.includes(want), `"${want}" not in div.empty h2`);
      need(f.clientRefCount === 0, 'clientRef input present'); break;
    }
    case 'unanswerable': {
      const prefix = exp.headlinePrefix || UNANSWERABLE;
      need(hasH2((h) => h.startsWith(prefix)), `no h2 beginning "${prefix}"`);
      if (strict) need(f.emptyH2s.some((h) => h.startsWith(prefix)), `no div.empty h2 beginning "${prefix}"`);
      need(f.clientRefCount === 1, `${f.clientRefCount} clientRef inputs, expected exactly 1 (the feedback form)`); break;
    }
    case 'nl-answer':
      need(Boolean(exp.headline), 'instance has no recorded headline');
      need(hasH2((h) => h === exp.headline), `no h2 equal to the recorded headline ${JSON.stringify(exp.headline)}`);
      if (strict) need(f.sectionH2s.includes(exp.headline), 'headline not in section.section > h2');
      need(f.summaries.includes('How was this calculated?'), 'no "How was this calculated?" summary');
      need(f.clientRefCount === 1, `${f.clientRefCount} clientRef inputs, expected exactly 1`); break;
    case 'legacy-player':
      need(f.text.includes('Players with '), 'no "Players with " table title'); need(f.clientRefCount === 0, 'clientRef input present');
      if (exp.refine !== false) need(f.anchors.some((a) => a.startsWith('Open in the grid solver to refine')), 'refine link absent (Grid Solver audience is public)'); break;
    case 'legacy-club':
      need(f.text.includes('Teams with '), 'no "Teams with " table title'); need(f.clientRefCount === 0, 'clientRef input present'); break;
    case 'intent':
      need(f.intentLink || (exp.intentText && f.anchors.some((a) => a.includes(exp.intentText))), 'no search-intent link'); break;
    case 'aflw-none':
      need(f.h1s.includes('Search AFLW'), 'h1 is not "Search AFLW"'); need(f.text.includes('No AFLW results for'), 'no "No AFLW results for"'); break;
    case 'aflw-results':
      need(f.h1s.includes('Search AFLW'), 'h1 is not "Search AFLW"'); need(!f.text.includes('No AFLW results for'), '"No AFLW results for" present');
      need(f.text.includes('AFLW career') || f.text.includes('AFLW clubs'), 'no AFLW result table or list'); break;
    case 'qm-rows':
      need(f.h1s.includes('Qualifying Matches'), 'h1 is not "Qualifying Matches"'); need(!f.text.includes('No qualifying matches'), 'empty state present'); break;
    case 'qm-empty':
      need(f.h1s.length === 0, `${f.h1s.length} h1 on the empty state (none expected)`); need(f.text.includes('No qualifying matches'), 'no "No qualifying matches"'); break;
    default: break;
  }
  return { ok: problems.length === 0, kind: exp.kind, problems };
}

const assertHtml = (html, status, exp, opt = {}) => judge(factsFromHtml(html), exp, { ...opt, status });
async function assertDom(page, exp, opt = {}) { return judge(await page.evaluate(domFacts), exp, opt); }
// A route needs a state when it is /search, or the 200 qualifying-matches page.
const needsState = (route) => { const p = route.path.split('?')[0].replace(/\/+$/, ''); return p === '/search' || (p === '/search/qualifying-matches' && (route.expect ?? 200) === 200); };
// { checked, ok, problems }: a route that needs a state and declares none is a configuration FAIL, not a skip.
function stateFor(route, html, status, opt = {}) {
  if (!needsState(route)) return { checked: false, ok: true, problems: [] };
  return { checked: true, ...assertHtml(html, status, route.state, opt) };
}

module.exports = { KINDS, MIN_SENTENCE, UNANSWERABLE, factsFromHtml, domFacts, judge, assertHtml, assertDom, needsState, stateFor };

// ---- self-test --------------------------------------------------------------------------------------------------------------------
if (require.main === module && process.argv.includes('--self-test')) {
  const assert = require('node:assert/strict');
  const page = (main, extra = '') => `<html><body><header><form data-ds-search><input role="combobox" value="hdr"/></form></header><main id="main" class="x">${main}</main>${extra}</body></html>`;
  const box = (v) => `<input role="combobox" aria-expanded="false" value="${v}"/>`;
  const ref = '<input type="hidden" name="clientRef" value="11111111-1111-4111-8111-111111111111"/>';
  const fixtures = [
    [{ kind: 'none' }, page(`<h1>Search</h1>${box('')}<p class="muted">Enter at least 2 characters to search.</p>`)],
    [{ kind: 'below-min', q: 'a' }, page(`<h1>Search</h1>${box('a')}<p class="muted">Enter at least 2<!-- --> characters to search.</p>`)],
    [{ kind: 'no-results', q: 'zzqxv' }, page(`${box('zzqxv')}<div class="empty"><h2>No results for “<!-- -->zzqxv<!-- -->”</h2></div>`)],
    [{ kind: 'unanswerable' }, page(`<section class="section"><div class="empty"><h2>AFLDB can’t answer this yet</h2><p>why</p>${ref}</div></section>`)],
    [{ kind: 'nl-answer', headline: 'Most goals: X' }, page(`<section class="section"><h2>Most goals: X</h2><details><summary class="muted">How was this calculated?</summary></details>${ref}</section>`)],
    [{ kind: 'legacy-player', refine: true }, page(`<section class="section"><h2>Players with a thing</h2><p><a href="/grid-solver?g=1">Open in the grid solver to refine →</a></p></section>`)],
    [{ kind: 'legacy-club' }, page('<section class="section"><h2>Teams with a thing</h2></section>')],
    [{ kind: 'intent' }, page('<section class="section search-intent"><a href="/x" class="search-intent-link"><strong>A v B</strong></a></section>')],
    [{ kind: 'aflw-none' }, page('<h1>Search AFLW</h1><div class="empty"><h2>No AFLW results for “zz”</h2></div>')],
    [{ kind: 'aflw-results' }, page('<h1>Search AFLW</h1><section class="section"><h2>AFLW players</h2><table><th>AFLW career</th></table></section>')],
    [{ kind: 'qm-rows' }, page('<div class="page-header"><h1>Qualifying Matches</h1></div><table></table>')],
    [{ kind: 'qm-empty' }, page('<div class="empty"><h2>No qualifying matches</h2></div>')],
  ];
  for (const [exp, html] of fixtures) {
    const r = assertHtml(html, 200, exp);
    assert.equal(r.ok, true, `${exp.kind}: ${r.problems.join('; ')}`);
    assert.equal(assertHtml(html, 200, exp, { strict: false }).ok, true, `${exp.kind} non-strict`);
  }
  // wrong states are FAIL, never EQUAL
  assert.equal(assertHtml(fixtures[0][1], 200, { kind: 'below-min', q: 'a' }).ok, false, 'none page is not below-min');
  assert.equal(assertHtml(fixtures[4][1], 200, { kind: 'nl-answer', headline: 'Other' }).ok, false, 'wrong headline');
  assert.equal(assertHtml(fixtures[4][1].replace(ref, ref + ref), 200, { kind: 'nl-answer', headline: 'Most goals: X' }).ok, false, 'two clientRef inputs');
  assert.equal(assertHtml(page('<div class="empty"><h2>Too many searches</h2></div>'), 200, { kind: 'no-results', q: 'zz' }).ok, false, 'rate limited');
  assert.equal(assertHtml('<html id="__next_error__"><body><main id="main"></main></body></html>', 200, { kind: 'none' }).ok, false, 'error shell');
  assert.equal(assertHtml(fixtures[0][1], 500, { kind: 'none' }).ok, false, 'status');
  assert.equal(assertHtml(page(`<form data-ds-search>${box('')}</form><p>${MIN_SENTENCE}</p>`), 200, { kind: 'none' }).ok, false, 'search form inside main');
  assert.equal(assertHtml(fixtures[5][1].replace('Open in the grid solver to refine', 'x'), 200, { kind: 'legacy-player', refine: true }).ok, false, 'refine link absent');
  assert.equal(assertHtml(fixtures[5][1].replace('Open in the grid solver to refine', 'x'), 200, { kind: 'legacy-player', refine: false }).ok, true, 'refine parity-only');
  assert.equal(assertHtml(fixtures[11][1], 200, { kind: 'qm-empty' }).ok, true);
  assert.equal(assertHtml(page('<h1>Qualifying Matches</h1><div class="empty"><h2>No qualifying matches</h2></div>'), 200, { kind: 'qm-empty' }).ok, false, 'h1 on the empty state');
  assert.equal(stateFor({ path: '/search?q=ab', expect: 200 }, '<html></html>', 200).ok, false, 'a /search instance with no declared state fails');
  assert.equal(stateFor({ path: '/players', expect: 200 }, '<html></html>', 200).checked, false);
  assert.equal(stateFor({ path: '/search/qualifying-matches', expect: 404 }, '<html></html>', 404).checked, false);
  console.log(`search-states self-test: ${fixtures.length} states pass (strict and non-strict), and the wrong-state cases fail as required`);
}
