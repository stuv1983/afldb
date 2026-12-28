/**
 * AFLDB-ISSUE-332: can a wrong link still be undone after a settle has used it? Run on the private copy a season replay
 * left behind. Three wrong links are simulated by moving a provider that a settle has used to another player:
 *   A  the provider's player was registered from the list, so it has only the administrator's own identity;
 *   B  both players come from AFL Tables;
 *   C  the right player is one that an administrator registered.
 * Each is tried with the page's own revoke and with the attended correction tool (AFLDB-ISSUE-238).
 *   isolated-pg run <name>_test -- node --conditions=react-server --import tsx <this file>
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import postgres from 'postgres';

const load = (path: string) => import(pathToFileURL(join(process.cwd(), path)).href);
const url = process.env.AFLDB_OWNER_DATABASE_URL ?? process.env.AFLDB_TEST_DATABASE_URL ?? '';
const database = new URL(url).pathname.slice(1);
if (!/_test$/.test(database)) throw new Error('refused: not a *_test database');
const { revokeAflApiLink, readAflApiProviderEvidence } = await load('src/db/queries/afl-api-player-links.ts');
const { adjudicationFingerprint } = await load('src/lib/acquisition/afl-api-adjudication.ts');
const own = postgres(url, { max: 1, onnotice: () => {} });
const NOTE = 'Rehearsal: undo a wrong link after a settle has used it.';
const evidenceFile = join(mkdtempSync(join(tmpdir(), 'i332-')), 'evidence.txt');
writeFileSync(evidenceFile, `${NOTE}\n`);
const [{ id: adminId }] = await own`SELECT id::int FROM auth_users WHERE email = 'rehearsal@example.test'`;

// During a season there are no Brownlow votes yet. The copy still holds the finished season's; with them case B is refused (BG2, SV-2a).
if (process.env.UNDO_BEFORE_BROWNLOW) {
  const gone = await own`DELETE FROM brownlow_round_votes WHERE season = (SELECT max(season) FROM matches)`;
  const totals = await own`DELETE FROM brownlow_season_votes WHERE season = (SELECT max(season) FROM matches)`;
  console.log(`Brownlow rows of the season removed from the copy: ${gone.count} round, ${totals.count} season`);
}

/** Linked by a person, used by a settle; `via` is the only stable identity its player has. */
const used = async (via: string) => own`
  SELECT ei.external_id AS provider, ei.player_id AS player, count(*)::int AS games
    FROM external_identities ei JOIN sources s ON s.id = ei.source_id AND s.key = 'afl_api'
    JOIN player_match_stats st ON st.player_id = ei.player_id AND st.source_id = ei.source_id
   WHERE ei.match_method = 'afl_api_admin_adjudication'
     AND ARRAY(SELECT DISTINCT k.key FROM external_identities x JOIN sources k ON k.id = x.source_id
                WHERE x.player_id = ei.player_id AND k.key IN ('afltables', 'manual_admin_edit')) = ARRAY[${via}]::text[]
   GROUP BY 1, 2 ORDER BY 3, 1 LIMIT 1`;
const spare = async (via: string) => own`
  SELECT p.id FROM players p
   WHERE NOT EXISTS (SELECT 1 FROM external_identities e JOIN sources k ON k.id = e.source_id WHERE e.player_id = p.id AND k.key = 'afl_api')
     AND EXISTS (SELECT 1 FROM external_identities e JOIN sources k ON k.id = e.source_id WHERE e.player_id = p.id AND k.key = ${via})
   ORDER BY p.final_season DESC NULLS LAST, p.id LIMIT 1`;

for (const [name, from, to] of [['A', 'manual_admin_edit', 'afltables'], ['B', 'afltables', 'afltables'], ['C', 'afltables', 'manual_admin_edit']] as const) {
  const [wrong] = await used(from);
  let [right] = await spare(to);
  if (wrong && !right && to === 'manual_admin_edit') {
    const { createPlayer } = await load('src/db/queries/players.ts');
    right = await createPlayer({ displayName: 'Rehearsal Person', givenName: 'Rehearsal', surname: 'Person' }, { adminUserId: adminId, note: NOTE });
  }
  if (!wrong || !right) { console.log(`${name}: no case (${!wrong ? 'no used link' : 'no other player'})`); continue; }
  const rows = async () => (await own`
    SELECT count(*) FILTER (WHERE player_id = ${wrong.player})::int AS wrong, count(*) FILTER (WHERE player_id = ${right.id})::int AS "right"
      FROM player_match_stats WHERE source_id = (SELECT id FROM sources WHERE key = 'afl_api')`)[0];
  console.log(`\n${name}: ${from} -> ${to}; rows before ${JSON.stringify(await rows())}`);
  const ev = await readAflApiProviderEvidence(wrong.provider);
  const revoked = await revokeAflApiLink({
    providerId: wrong.provider, adminUserId: adminId, note: NOTE,
    fingerprint: adjudicationFingerprint({
      providerId: wrong.provider, existing: ev.existing, pendingCandidates: ev.pendingCandidates, latestAdjudicationId: ev.latestAdjudicationId,
      chosenPlayerId: ev.existing.playerId, chosenPlayerExistingRows: [{ id: ev.existing.id, status: ev.existing.status, matchMethod: ev.existing.matchMethod }],
    }),
  });
  console.log(`${name}: revoke ok=${revoked.ok} ${revoked.code ?? ''}`);
  const correct = (...mode: string[]) => {
    const r = spawnSync(process.execPath, ['--import', 'tsx', 'tools/migration/correct_afl_api_identity.ts', ...mode, '--provider-id', wrong.provider,
      '--to-player-id', String(right.id), '--admin-user-id', String(adminId), '--note', NOTE, '--evidence-file', evidenceFile,
      '--expect-database', database, '--acknowledge-surname-disagreement'], { encoding: 'utf8' });
    return { code: r.status, text: `${r.stdout}${r.stderr}` };
  };
  const plan = correct('--validate-only');
  console.log(`${name}: correction --validate-only exit ${plan.code}`);
  if (process.env.UNDO_VERBOSE) console.log(plan.text);
  else console.log(plan.text.split('\n').filter((l) => /STOP|REFUS|fingerprint/i.test(l)).slice(0, 8).join('\n'));
  const fingerprint = /\b[0-9a-f]{64}\b/.exec(plan.text.split('\n').find((l) => /fingerprint/i.test(l)) ?? '')?.[0];
  if (plan.code === 0 && fingerprint) {
    const applied = correct('--apply', '--expect-fingerprint', fingerprint);
    console.log(`${name}: correction --apply exit ${applied.code}; rows after ${JSON.stringify(await rows())}`);
    if (applied.code !== 0) console.log(applied.text.split('\n').slice(-25).join('\n'));
  } else console.log(`${name}: not applied; rows after ${JSON.stringify(await rows())}`);
}
await own.end();
process.exit(0);
