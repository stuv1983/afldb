/**
 * AFLDB-ISSUE-332: turn the 27 Dec 2026 round-by-round rehearsal into one for any season with a retained AFL API snapshot.
 *   node make-season-replay.cjs <cycle-20261227/332/rehearse-rounds.mts> <output .mts>      then set REHEARSAL_SEASON
 * It only moves the season: everything from that season on (matches, debuts, later drafts) has not happened yet.
 */
const fs = require('node:fs');
let s = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
const rep = (a, b) => {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error(`${n} matches: ${a.slice(0, 70)}`);
  s = s.replace(a, () => b);
};
rep('const [root, label, victimRound] = process.argv.slice(2);',
  'const [root, label, victimRound] = process.argv.slice(2);\nconst S = Number(process.env.REHEARSAL_SEASON ?? 2026);');
rep('bool_or(m.season = 2025) AS in2025, bool_or(m.season = 2026) AS in2026', 'bool_or(m.season = ${S - 1}) AS in2025, bool_or(m.season = ${S}) AS in2026');
rep('seen.first = 2026 AS debutant', 'seen.first = ${S} AS debutant');
// Players of the season whose id DEV does not hold: identified by their statistics (identity-by-statistics.mts).
rep('  const debutants = [...truth.values()]', `  for (const { providerId, playerId } of JSON.parse(readFileSync(process.env.REHEARSAL_TRUTH!, 'utf8')) as { providerId: string; playerId: number }[]) {
    if (truth.has(providerId)) { if (truth.get(providerId)!.playerId !== playerId) throw new Error(\`two answers for \${providerId}\`); continue; }
    const r = await one(tx\`SELECT p.display_name, min(m.season) = \${S} AS debutant, NOT bool_or(m.season = \${S - 1}) AS hidden,
        ARRAY(SELECT d.id::int FROM draft_persons d WHERE d.player_id = p.id) AS persons
      FROM players p JOIN player_match_stats s ON s.player_id = p.id JOIN matches m ON m.id = s.match_id WHERE p.id = \${playerId} GROUP BY p.id\`);
    truth.set(providerId, { providerId, playerId, name: r.display_name as string, debutant: r.debutant as boolean, hidden: r.hidden as boolean, draftPersons: r.persons as number[] });
    if (!r.hidden) await tx\`INSERT INTO external_identities (source_id, external_id, player_id, status, candidate_count, match_method)
      VALUES ((SELECT id FROM sources WHERE key = 'afl_api'), \${providerId}, \${playerId}, 'unique', 1, 'afl_api_stat_vector_season')\`;
  }
  const debutants = [...truth.values()]`);
rep('  const debutants = [...truth.values()].filter((t) => t.debutant).map((t) => t.playerId);\n',
  `  const debutants = (await tx\`SELECT s.player_id AS id FROM player_match_stats s JOIN matches m ON m.id = s.match_id GROUP BY 1 HAVING min(m.season) >= \${S}\`).map((r) => r.id);
  const later = (await tx\`SELECT DISTINCT s.player_id AS id FROM player_match_stats s JOIN matches m ON m.id = s.match_id WHERE m.season > \${S}\`).map((r) => r.id);
`);
rep('const played = [...truth.values()].filter((t) => !t.debutant).map((t) => t.playerId);',
  'const played = [...new Set([...[...truth.values()].map((t) => t.playerId), ...later])].filter((id) => !debutants.includes(id));');
rep('IN (SELECT id FROM matches WHERE season = 2026)`;', 'IN (SELECT id FROM matches WHERE season >= ${S})`;');
rep('await tx`DELETE FROM matches WHERE season = 2026`;', `await tx\`DELETE FROM matches WHERE season >= \${S}\`;
  const laterPicks = (await tx\`SELECT id FROM draft_picks WHERE draft_year > \${S} OR (draft_year = \${S} AND draft_kind <> 'midseason')\`).map((r) => r.id);
  for (const { s, t, col } of await refsTo('public.draft_picks')) await tx\`DELETE FROM \${tx(s)}.\${tx(t)} WHERE \${tx(col)} = ANY(\${laterPicks})\`;
  await tx\`DELETE FROM draft_picks WHERE id = ANY(\${laterPicks})\`;`);
rep("  for (const { s, t, col } of await refsTo('public.players')) ", "  await tx`UPDATE players SET height_evidence_id = NULL, dob_evidence_id = NULL WHERE id = ANY(${debutants})`;\n  for (const { s, t, col } of await refsTo('public.players')) ");
rep('await recomputePlayerDerivedStats(tx, played, 2026);', 'for (let y = S; y <= 2026; y += 1) await recomputePlayerDerivedStats(tx, played, y);');
rep('matches2026: (await one(own`SELECT count(*)::int AS n FROM matches WHERE season = 2026`)).n,', 'matchesLeft: (await one(own`SELECT count(*)::int AS n FROM matches WHERE season = ${S}`)).n,');
rep('(SELECT count(*) FROM matches WHERE season = 2026)::int AS matches,\n         (SELECT count(*) FROM promotion', '(SELECT count(*) FROM matches WHERE season = ${S})::int AS matches,\n         (SELECT count(*) FROM promotion');
rep('season: 2026, since', 'season: S, since');
rep('AND final_season = 2025', 'AND final_season = ${S - 1}');
rep('(SELECT count(*) FROM matches WHERE season = 2026)::int AS matches,\n         (SELECT count(*) FROM player_match', '(SELECT count(*) FROM matches WHERE season = ${S})::int AS matches,\n         (SELECT count(*) FROM player_match');
rep('WHERE m.season = 2026)::int AS "playerRows"', 'WHERE m.season = ${S})::int AS "playerRows"');
// Matches the settle cannot build at all (the four 2025 finals) would refuse every night; they are left out and counted.
rep('const { bundle } = loadAflApiSettleBundle(process.cwd(), label);', `const { bundle: loaded } = loadAflApiSettleBundle(process.cwd(), label);
const bundle = { ...loaded, buildFailures: [] };
console.log(\`# \${loaded.units.length} matches built, \${loaded.buildFailures.length} left out because they cannot be built\`);`);
fs.writeFileSync(process.argv[3], s);
