'use strict';
// ISSUE-388 P1a: assemble the committable evidence from a candidate workspace (runs on the DEV host).
// Staff HTML never leaves the host: staff first-diff snippets are dropped, every email-shaped string is redacted,
// and staff pages are represented by hashes and verdicts only.
// Usage: node export-evidence.cjs <cand-ws> <base-ws> <redactor.cjs> <out-dir>
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const [C, B, redactor, OUT] = process.argv.slice(2);
const { redactEmails } = require(redactor);
fs.mkdirSync(OUT, { recursive: true, mode: 0o700 });
const P = (...p) => path.join(C, 'p1a', ...p);
const write = (name, text) => fs.writeFileSync(path.join(OUT, name), redactEmails(text).replace(/\s*$/, '\n'));
const json = (name, obj) => write(name, JSON.stringify(obj, null, 2));
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

// 1. Classic DOM comparison (13 routes). Staff rows: hashes and verdicts only.
const hc = readJson(P('html-compare', 'html-compare.json'));
json('html-compare.json', {
  meta: { ...hc.meta, logins: hc.meta.logins.map(({ build, at, landed }) => ({ build, at, landed })) },
  results: hc.results.map((r) => {
    const out = { ...r };
    if (r.audience === 'admin') delete out.firstDiff;
    return out;
  }),
});
// 2. The /admin/settings attribution (analysis-only masking of tree-position tokens).
json('settings-attribution.json', readJson(P('settings-attribution.json')));
// 3. Preview / ISR proof (5.4 items 2-4; cookie attributes, never values).
for (const f of ['isr-proof.json', 'isr-proof-item2.json', 'isr-proof-after-window.json', 'cold-slugs.json']) {
  if (fs.existsSync(P('isr', f))) json(f, readJson(P('isr', f)));
}
// 4. site-design-check rehearsal on the 4-worker loopback cluster, CSS bytes, route tables.
write('site-design-check.txt', fs.readFileSync(P('site-design-check.txt'), 'utf8'));
json('css-bytes.json', readJson(P('css-bytes.json')));
write('route-table-cand.txt', fs.readFileSync(P('route-table.txt'), 'utf8'));
write('route-table-base.txt', fs.readFileSync(path.join(B, 'p1a', 'route-table.txt'), 'utf8'));
// 5. Build facts: R4-388-01 acceptance order, BUILD_IDs, the build record.
const buildFacts = {};
for (const [label, ws] of [['cand', C], ['base', B]]) {
  const repo = path.join(ws, 'repo');
  buildFacts[label] = {
    workspace: ws,
    buildId: fs.readFileSync(path.join(repo, '.next', 'BUILD_ID'), 'utf8').trim(),
    siteDesignBuildRecord: fs.existsSync(path.join(repo, 'site-design.build.json')) ? readJson(path.join(repo, 'site-design.build.json')) : null,
    typecheckBeforeBuildLogTail: fs.existsSync(path.join(ws, 'p1a', 'typecheck-before-build.log'))
      ? fs.readFileSync(path.join(ws, 'p1a', 'typecheck-before-build.log'), 'utf8').trim().split('\n').slice(-3) : null,
    directNextBuildRefusal: fs.existsSync(path.join(ws, 'p1a', 'direct-next-build.log'))
      ? (fs.readFileSync(path.join(ws, 'p1a', 'direct-next-build.log'), 'utf8').split('\n').find((l) => /site-design\.build\.json is missing/.test(l)) ?? null) : null,
  };
}
json('build-facts.json', buildFacts);
// 6. Linux-only suites run in the candidate workspace.
const tail = (f, n) => fs.readFileSync(f, 'utf8').replace(/\x1b\[[0-9;]*m/g, '').trim().split('\n').slice(-n).join('\n');
write('linux-tests.txt', `tests/deploy-release.test.ts (vitest, Linux):\n${tail(P('vitest-deploy-release-linux.log'), 6)}\n\ntests/sync-dev-remote.test.sh (Linux):\n${tail(P('sync-dev-remote-linux.log'), 1)}\n`);
// 7. Playwright run logs (list reporter).
for (const f of ['pw-cand.log', 'pw-preview.log', 'pw-signout.log', 'pw-base.log']) {
  if (fs.existsSync(P(f))) write(f, fs.readFileSync(P(f), 'utf8').replace(/\x1b\[[0-9;]*m/g, ''));
}
// 8. Temporary admin and tagged search rows: census/cleanup records (counts only).
for (const f of fs.readdirSync(P()).filter((n) => /^admin-(census|sessions)-.*\.json$/.test(n) || n === 'search-log-cleanup.json')) {
  write(f, fs.readFileSync(P(f), 'utf8'));
}
const listed = fs.readdirSync(OUT).sort();
console.log(listed.map((n) => `${sha(path.join(OUT, n))}  ${n}`).join('\n'));
