// Deliberate faults in the L-14 code: each must fail at least one test. Run from the checkout under isolated-pg run <copy>.
// Restores every file from memory; the caller checks git status afterwards.
const { readFileSync, writeFileSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const W = 'src/lib/acquisition/afl-api-fixture-writer.ts'; const C = 'packages/acquisition/src/fixture-contract.ts';
const L = 'packages/acquisition/src/fixture-lifecycle.ts'; const T = 'tools/current-season/settle-afl-api-fixture-schedule.ts';
const I = 'tests/integration/v2-fixture-writer.test.ts'; const U = 'tests/v2-fixture-contract.test.ts';
const faults = [
  ['held games count as not listed', W, '        ...isolatedById.keys(),\n', '', I],
  ['a held game keeps no place in its round', W, 'const states = [...final.values(), ...elsewhere];', 'const states = [...final.values()];', I],
  ['a cancelled stored game keeps its place', W, "own === undefined || (own.status === 'scheduled'\n          && ", 'own === undefined || (', I],
  ['a held reissue explains nothing', W, '...stage.completedOrDeferredClubs, ...isolated.map((x) => x.record)]', '...stage.completedOrDeferredClubs]', I],
  ['clubs of a held game are not compared', W, 'if (own !== undefined && !clubs.includes(null)', 'if (false as boolean && own !== undefined && !clubs.includes(null)', I],
  ['no mass rule', W, 'if (n < MASS_UNKNOWN_VALUES.atLeast ||', 'if (n >= 0 ||', I],
  ['no mass rule for venues this database lacks', W, "if (massUnknown !== null) refuse(null, 'mass_unknown_values', massUnknown);", '', I],
  ['a new unknown value is not news', W, '? ` ${x.detail}` : \'\'', "? '' : ''", I],
  ['a reversal can be accepted for a held game', W, 'if (isolatedById.has(providerId)) return', 'if (false as boolean) return', I],
  ['a returning game loses to an unstored held one', W, ', ...elsewhere.filter((place) => !owned.has(place.sourceRecordId)),', ',', I],
  ['held games are not in records_read', W, 'observedTransitions.length + isolated.length +', 'observedTransitions.length +', I],
  ['the held game is not reported', W, 'refuse(r.providerId, code, detail);', '', I],
  ['the stored fixture takes the date of a held game', W, 'for (const x of isolated) holdIsolated(x);', "for (const x of isolated) { holdIsolated(x); const own = owned.get(x.record.providerId); if (own) await tx.query('UPDATE fixtures SET match_date = NULL WHERE id = $1', [own.id]); }", I],
  ['a second fault is ignored', C, 'refusals.length !== 1 ||', '', U],
  ['a missing venue counts as unknown', C, 'venueUnknown = venueProviderId !== null;', 'venueUnknown = true;', U],
  ['faults beside an unknown status are ignored', C, 'if (faults.length > 0 || providerId', 'if (providerId', U],
  ['an acknowledged status on an undecided side refuses the season', L, 'refusals: identity, ...(isolated && { isolated }) };', 'refusals: identity };', U],
  ['--validate-only reports nothing to review', T, 'needsReview: unknown > 0 }', 'needsReview: false }', U],
  ['--validate-only passes a refused snapshot', T, 'if (refusals.length > 0) throw', 'if (refusals.length < 0) throw', U],
];
// Optional argument: run only the faults whose name contains it.
const only = process.argv[2] ?? '';
let missed = 0;
for (const [name, file, from, to, suite] of faults.filter(([n]) => n.includes(only))) {
  const original = readFileSync(file, 'utf8');
  if (original.split(from).length !== 2) { console.log(`NOT APPLIED ${name}`); missed += 1; continue; }
  try {
    writeFileSync(file, original.replace(from, () => to));
    const r = spawnSync('npx', ['vitest', 'run', suite], { encoding: 'utf8' });
    const tests = /Tests\s+(.*)/.exec(r.stdout)?.[1] ?? 'no result';
    const caught = r.status !== 0 && /\d+ failed/.test(tests);
    if (!caught) missed += 1;
    console.log(`${caught ? 'CAUGHT' : 'MISSED'} ${name}: exit ${r.status}, ${tests.replace(/\x1b\[\d+m/g, '')}`);
  } finally { writeFileSync(file, original); }
}
console.log(`faults ${faults.filter(([n]) => n.includes(only)).length}, missed ${missed}`);
process.exitCode = missed === 0 ? 0 : 1;
