/**
 * AFLDB-ISSUE-332 rehearsal: the real 2026 AFL API snapshot, replayed one round per night against a private
 * copy of the DEV data in which 2026 has not happened yet.
 *
 *   isolated-pg run <name>_test -- node --conditions=react-server --import tsx <this file> <snapshot parent> <label>
 *
 * Preparation (private copy only): every 2026 match and AFL API 2026 record is removed; every player whose first
 * match is in 2026 is unregistered (their draft selection goes back to "unmatched"); every player who appears in
 * 2026 without a 2025 match loses their afl_api identity, as an identity map built from 2025 would not have it.
 * Derived statistics are recomputed, so careers end in 2025.
 *
 * Each night is the scheduled command's own flags. After a refused night the script plays the administrator:
 * everything in "ready to confirm" is one submission; every other row is handled singly. It then checks each
 * link against the identity the DEV data really holds. Output: counts and provider ids only.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import postgres from 'postgres';

const [root, label, victimRound] = process.argv.slice(2);
const load = (path: string) => import(pathToFileURL(join(process.cwd(), path)).href);
const importUrl = process.env.AFLDB_IMPORT_DATABASE_URL ?? '';
const ownerUrl = process.env.AFLDB_OWNER_DATABASE_URL ?? process.env.AFLDB_TEST_DATABASE_URL ?? '';
for (const url of [importUrl, ownerUrl]) if (!/_test$/.test(new URL(url).pathname)) throw new Error('refused: not a *_test database');

const { loadAflApiSettleBundle } = await load('tools/current-season/settle-afl-api.ts');
const { runSettleAflApi } = await load('src/lib/acquisition/settle-afl-api.ts');
const { parseSourceFamilyRegistry } = await load('src/lib/acquisition/source-families.ts');
const { recomputePlayerDerivedStats } = await load('src/db/queries/player-derived.ts');
const { readDebutantQueue, confirmDebutants } = await load('src/db/queries/afl-api-debutants.ts');
const { linkAflApiProvider, revokeAflApiLink, readAflApiProviderEvidence } = await load('src/db/queries/afl-api-player-links.ts');
const { createPlayer } = await load('src/db/queries/players.ts');
const { adjudicationFingerprint } = await load('src/lib/acquisition/afl-api-adjudication.ts');
const { readC7Facts, classifyC7 } = await load('src/lib/acquisition/afl-api-c7-observation.ts');

const own = postgres(ownerUrl, { max: 1, onnotice: () => {} });
const sql = postgres(importUrl, { max: 1, onnotice: () => {}, connection: { application_name: victimRound ? 'rehearsal-victim' : 'rehearsal' } });
const one = async (query: Promise<Record<string, unknown>[]>) => (await query)[0];

/* ---------------- preparation ---------------- */
type Truth = { providerId: string; playerId: number; name: string; debutant: boolean; hidden: boolean; draftPersons: number[] };
const truth = new Map<string, Truth>();
let adminId = 0;

if (victimRound === undefined) await own.begin(async (tx) => {
  for (const r of await tx`
    WITH seen AS (SELECT s.player_id, min(m.season) AS first, bool_or(m.season = 2025) AS in2025, bool_or(m.season = 2026) AS in2026
                    FROM player_match_stats s JOIN matches m ON m.id = s.match_id GROUP BY 1)
    SELECT ei.external_id, p.id, p.display_name, seen.first = 2026 AS debutant, NOT seen.in2025 AS hidden,
           ARRAY(SELECT d.id::int FROM draft_persons d WHERE d.player_id = p.id) AS "draftPersons"
      FROM seen JOIN players p ON p.id = seen.player_id
      JOIN external_identities ei ON ei.player_id = p.id AND ei.source_id = (SELECT id FROM sources WHERE key = 'afl_api')
     WHERE seen.in2026`) {
    truth.set(r.external_id, { providerId: r.external_id, playerId: r.id, name: r.display_name, debutant: r.debutant, hidden: r.hidden, draftPersons: r.draftPersons });
  }
  const debutants = [...truth.values()].filter((t) => t.debutant).map((t) => t.playerId);
  const hidden = [...truth.values()].filter((t) => t.hidden).map((t) => t.providerId);
  const played = [...truth.values()].filter((t) => !t.debutant).map((t) => t.playerId);

  const refsTo = (table: string) => tx`
    SELECT n.nspname AS s, c.relname AS t, a.attname AS col FROM pg_constraint k
      JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
      JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = k.conkey[1]
     WHERE k.contype = 'f' AND k.confrelid = ${table}::regclass AND array_length(k.conkey, 1) = 1`;

  await tx`DELETE FROM canonical_applications WHERE source_id = (SELECT id FROM sources WHERE key = 'afl_api')`;
  await tx`DELETE FROM promotion_candidates WHERE source_id = (SELECT id FROM sources WHERE key = 'afl_api')`;
  for (const { s, t } of await tx`
    SELECT n.nspname AS s, c.relname AS t FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'staging' AND c.relkind = 'r' AND c.relname LIKE 'afl\\_api\\_%'`) await tx`DELETE FROM ${tx(s)}.${tx(t)}`;
  await tx`DELETE FROM staging.source_records WHERE source_id = (SELECT id FROM sources WHERE key = 'afl_api')`;
  await tx`DELETE FROM staging.source_record_versions WHERE source_id = (SELECT id FROM sources WHERE key = 'afl_api')`;
  for (const { s, t, col } of await refsTo('public.matches')) {
    await tx`DELETE FROM ${tx(s)}.${tx(t)} WHERE ${tx(col)} IN (SELECT id FROM matches WHERE season = 2026)`;
  }
  await tx`DELETE FROM matches WHERE season = 2026`;

  await tx`UPDATE draft_picks SET player_id = NULL, link_status_value = 'unmatched' WHERE player_id = ANY(${debutants})`;
  await tx`UPDATE draft_persons SET player_id = NULL, link_status = 'unmatched' WHERE player_id = ANY(${debutants})`;
  await tx`UPDATE external_identities SET player_id = NULL, status = 'unmatched'
            WHERE player_id = ANY(${debutants}) AND source_id = (SELECT id FROM sources WHERE key = 'draftguru')`;
  await tx`DELETE FROM external_identities WHERE source_id = (SELECT id FROM sources WHERE key = 'afl_api') AND external_id = ANY(${hidden})`;
  for (const { s, t, col } of await refsTo('public.players')) await tx`DELETE FROM ${tx(s)}.${tx(t)} WHERE ${tx(col)} = ANY(${debutants})`;
  await tx`DELETE FROM players WHERE id = ANY(${debutants})`;
  await recomputePlayerDerivedStats(tx, played, 2026);
  adminId = Number((await one(tx`
    INSERT INTO auth_users (email, password_hash, role) VALUES ('rehearsal@example.test', 'x', 'admin') RETURNING id`)).id);
});
const prepared = [...truth.values()];
if (victimRound === undefined) console.log(JSON.stringify({
  providersIn2026: prepared.length, unregisteredDebutants: prepared.filter((t) => t.debutant).length,
  registeredButUnlinked: prepared.filter((t) => t.hidden && !t.debutant).length,
  matches2026: (await one(own`SELECT count(*)::int AS n FROM matches WHERE season = 2026`)).n,
}));

/* ---------------- the season ---------------- */
const local = join(process.cwd(), 'data/sources/afl_api/matches', label);
if (!existsSync(local)) { mkdirSync(join(local, '..'), { recursive: true }); symlinkSync(join(root, label), local); }
const { bundle } = loadAflApiSettleBundle(process.cwd(), label);
const registry = parseSourceFamilyRegistry(JSON.parse(readFileSync('data/reference/source-families.json', 'utf8')));
const feed = JSON.parse(readFileSync(join(local, '00-season-matches.json'), 'utf8')).matches as { providerId: string; round: { roundNumber: number } }[];
const roundOf = new Map(feed.map((m) => [m.providerId, m.round.roundNumber]));
const rounds = [...new Set(roundOf.values())].sort((a, b) => a - b);

const night = (units: typeof bundle.units) => runSettleAflApi(sql, {
  bundle: { ...bundle, units }, registry, apply: true, autoApply: true, requireCompleteSource: true, inProgressSeasons: [bundle.season],
});
if (victimRound !== undefined) {
  await night(bundle.units.filter((u: { bundle: { match: { sourceRecordId: string } } }) => roundOf.get(u.bundle.match.sourceRecordId) === Number(victimRound)));
  process.exit(0);
}
const kept = () => one(own`
  SELECT (SELECT count(*) FROM matches WHERE season = 2026)::int AS matches,
         (SELECT count(*) FROM promotion_candidates WHERE status = 'pending')::int AS candidates,
         (SELECT count(*) FROM staging.source_records WHERE source_id = (SELECT id FROM sources WHERE key = 'afl_api'))::int AS records`);
const NOTE = 'Rehearsal: checked against the club list and the draft record.';
const total = { nights: 0, refused: 0, unresolved: 0, link: 0, register: 0, review: 0, submissions: 0, singleLinks: 0, singleRegistrations: 0, wrong: 0, checkedByDraftPerson: 0, stepsAfter: 0, stepsBefore: 0 };
const reviewReasons = new Map<string, number>();
const since = String((await one(own`SELECT now()::text AS t`)).t);

/** What the provider's own page would submit. */
async function linkSingly(providerId: string, playerId: number) {
  const evidence = await readAflApiProviderEvidence(providerId);
  const fingerprint = adjudicationFingerprint({
    providerId, existing: evidence.existing, pendingCandidates: evidence.pendingCandidates,
    latestAdjudicationId: evidence.latestAdjudicationId, chosenPlayerId: 0, chosenPlayerExistingRows: [],
  });
  return linkAflApiProvider({ providerId, playerId, adminUserId: adminId, note: NOTE, surnameAcknowledged: true, fingerprint });
}

console.log('round\tmatches\tunresolved\tready:link\tready:register\treview\tafter:steps\tbefore:steps');
for (const round of rounds) {
  const units = bundle.units.filter((u: { bundle: { match: { sourceRecordId: string } } }) => roundOf.get(u.bundle.match.sourceRecordId) === round);

  if (round === rounds[1]) {
    // An interrupted run (simulated): a second process runs the same night and is killed (SIGKILL) inside its
    // transaction. Nothing may survive it.
    const before = JSON.stringify(await kept());
    const child = spawn(process.execPath, [...process.execArgv, process.argv[1], root, label, String(round)], { stdio: 'ignore' });
    const exited = new Promise<string>((resolve) => { child.on('exit', (code, signal) => resolve(signal ?? `exit ${code}`)); });
    const open = () => one(sql`SELECT count(*)::int AS n FROM pg_stat_activity
      WHERE datname = current_database() AND application_name = 'rehearsal-victim' AND now() - xact_start > interval '400 milliseconds'`);
    while (Number((await open()).n) === 0) {
      if (child.exitCode !== null) throw new Error('the interrupted run finished before it could be killed');
      await new Promise((resolve) => { setTimeout(resolve, 50); });
    }
    child.kill('SIGKILL');
    const end = await exited;
    while (Number((await one(sql`SELECT count(*)::int AS n FROM pg_stat_activity WHERE application_name = 'rehearsal-victim'`)).n) > 0) {
      await new Promise((resolve) => { setTimeout(resolve, 100); });
    }
    console.log(`# round ${round}: second process ended by ${end} inside its transaction; state unchanged: ${before === JSON.stringify(await kept())}`);
  }

  let result = await night(units);
  total.nights += 1;
  const line = { unresolved: 0, link: 0, register: 0, review: 0, after: 0, before: 0 };
  if (result.rollbackReason === 'require_complete_source') {
    total.refused += 1;
    if (!result.refusedNightEvidence?.kept) throw new Error(`round ${round}: evidence not kept: ${JSON.stringify(result.refusedNightEvidence)}`);
    if (round === rounds[2]) {
      const first = JSON.stringify(await kept());
      const again = await night(units);
      total.nights += 1; total.refused += 1;
      console.log(`# round ${round}: repeat night refreshed ${again.refusedNightEvidence.candidatesRefreshed}, created ${again.refusedNightEvidence.candidatesCreated}; state unchanged: ${first === JSON.stringify(await kept())}`);
    }
    const verdict = classifyC7(await readC7Facts(sql, { season: 2026, since, round: null, expectedConcluded: null, unit: null })).verdict;
    if (verdict !== 'FAILED_PROCESSING') throw new Error(`observer said ${verdict} after a refused night`);

    if (process.env.REHEARSAL_STOP_AT === String(round)) {
      // One of them is registered already (from the draft selection, by the existing route), so that the page shows
      // both kinds of ready row.
      const early = (await readDebutantQueue()).rows.find((r: { outcome: { group: string } }) => r.outcome.group === 'register');
      const { createPlayerAndResolveLink } = await load('src/db/queries/player-links.ts');
      const made = await createPlayerAndResolveLink({
        targetTable: 'draft_picks', targetId: early.outcome.draftPickId, adminUserId: adminId, note: NOTE,
        player: { displayName: `${early.givenName} ${early.surname}`, givenName: early.givenName, surname: early.surname },
      });
      if (!made.ok) throw new Error(made.error);
      console.log(`# stopped after the refused night of round ${round}, before any confirmation (for the browser run)`);
      process.exit(0);
    }
    const queue = await readDebutantQueue();
    line.unresolved = queue.rows.length;
    const ready = queue.rows.filter((r: { outcome: { group: string } }) => r.outcome.group !== 'review');
    line.link = ready.filter((r: { outcome: { group: string } }) => r.outcome.group === 'link').length;
    line.register = ready.length - line.link;
    if (ready.length > 0) {
      const outcome = await confirmDebutants({
        adminUserId: adminId, note: NOTE,
        confirmations: ready.map((r: { providerId: string; fingerprint: string; outcome: { group: string; playerId?: number; draftPickId?: number } }) => ({
          providerId: r.providerId, group: r.outcome.group, targetId: r.outcome.playerId ?? r.outcome.draftPickId, fingerprint: r.fingerprint,
        })),
      });
      total.submissions += 1; line.after += 1;
      for (const r of outcome.results ?? []) if (r.error) throw new Error(`round ${round}: ${r.providerId}: ${r.error}`);
      if (!outcome.ok) throw new Error(outcome.error);
    }
    for (const row of queue.rows) {
      if (row.outcome.group !== 'review') continue;
      line.review += 1;
      console.log(`# review ${row.providerId} (${truth.get(row.providerId)!.debutant ? 'new player' : 'registered player'}): ${row.outcome.reasons.join(' ')}`);
      for (const reason of row.outcome.reasons) {
        const key = reason.replace(/\d{4}/g, 'YYYY').replace(/CD_I\d+/g, 'CD_I…');
        reviewReasons.set(key, (reviewReasons.get(key) ?? 0) + 1);
      }
      const real = truth.get(row.providerId)!;
      let playerId = real.playerId;
      if (real.debutant) {
        playerId = (await createPlayer({ displayName: real.name, givenName: row.givenName, surname: row.surname },
          { adminUserId: adminId, note: NOTE } as never) as { id: number }).id;
        total.singleRegistrations += 1; line.after += 1;
      }
      if (total.singleLinks === 0) {
        // A wrong single link, made and undone before any settle used it.
        const wrongId = Number((await one(own`SELECT id FROM players p WHERE id <> ${playerId} AND final_season = 2025
          AND NOT EXISTS (SELECT 1 FROM external_identities e JOIN sources s ON s.id = e.source_id WHERE s.key = 'afl_api' AND e.player_id = p.id)
          AND EXISTS (SELECT 1 FROM external_identities e JOIN sources s ON s.id = e.source_id WHERE s.key = 'afltables' AND e.player_id = p.id) ORDER BY id LIMIT 1`))?.id ?? 0);
        if (wrongId > 0) {
          const wrong = await linkSingly(row.providerId, wrongId);
          const ev = await readAflApiProviderEvidence(row.providerId);
          const undone = await revokeAflApiLink({
            providerId: row.providerId, adminUserId: adminId, note: NOTE,
            fingerprint: adjudicationFingerprint({
              providerId: row.providerId, existing: ev.existing, pendingCandidates: ev.pendingCandidates, latestAdjudicationId: ev.latestAdjudicationId,
              chosenPlayerId: ev.existing.playerId, chosenPlayerExistingRows: [{ id: ev.existing.id, status: ev.existing.status, matchMethod: ev.existing.matchMethod }],
            }),
          });
          console.log(`# round ${round}: wrong link made ${wrong.ok}, revoked before use ${undone.ok}`);
        } else console.log(`# round ${round}: no unlinked 2025 player to mislink`);
      }
      const linked = await linkSingly(row.providerId, playerId);
      if (!linked.ok) throw new Error(`round ${round}: ${row.providerId}: ${linked.error}`);
      total.singleLinks += 1; line.after += 1;
    }
    // Before this change: one attended run, then a registration form per new player and a link page per player.
    line.before = 1 + line.unresolved + queue.rows.filter((r: { providerId: string }) => truth.get(r.providerId)!.debutant).length;
    result = await night(units);
    total.nights += 1;
  }
  if (!result.applied || result.sourceCompleteness?.status !== 'complete') {
    throw new Error(`round ${round} did not settle: ${JSON.stringify(result.rollbackReason)} ${JSON.stringify(result.halt)} ${JSON.stringify(result.sourceCompleteness)}`);
  }
  total.unresolved += line.unresolved; total.link += line.link; total.register += line.register; total.review += line.review;
  total.stepsAfter += line.after; total.stepsBefore += line.before;
  console.log([round, units.length, line.unresolved, line.link, line.register, line.review, line.after, line.before].join('\t'));
}

/* ---------------- proof ---------------- */
for (const row of await own`
  SELECT ei.external_id, ei.player_id, p.display_name,
         ARRAY(SELECT DISTINCT dp.draft_person_id::int FROM draft_picks dp WHERE dp.player_id = p.id AND dp.draft_person_id IS NOT NULL) AS persons
    FROM external_identities ei JOIN players p ON p.id = ei.player_id
   WHERE ei.source_id = (SELECT id FROM sources WHERE key = 'afl_api') AND ei.external_id = ANY(${prepared.map((t) => t.providerId)})`) {
  const real = truth.get(row.external_id)!;
  // A player registered from the list is judged by the drafted person DEV had for that provider before it was
  // hidden, not by the name the rule itself selects on. A singly registered player has only the name to compare.
  const persons = row.persons as number[];
  if (real.debutant && persons.length > 0) total.checkedByDraftPerson += 1;
  const same = real.debutant && persons.length > 0 ? persons.every((id) => real.draftPersons.includes(id)) : real.debutant ? row.display_name.toLowerCase().replace(/[^a-z]/g, '') === real.name.toLowerCase().replace(/[^a-z]/g, '') : row.player_id === real.playerId;
  if (!same || persons.length > 1) { total.wrong += 1; console.log(`# CHECK ${row.external_id}: debutant ${real.debutant}`); }
}
console.log(JSON.stringify({ total, reviewReasons: Object.fromEntries([...reviewReasons].sort((a, b) => b[1] - a[1])) }, null, 1));
console.log(JSON.stringify(await one(own`
  SELECT (SELECT count(*) FROM matches WHERE season = 2026)::int AS matches,
         (SELECT count(*) FROM player_match_stats s JOIN matches m ON m.id = s.match_id WHERE m.season = 2026)::int AS "playerRows",
         (SELECT count(*) FROM afl_api_identity_adjudications)::int AS "ledgerRows",
         (SELECT count(*) FROM player_link_resolutions)::int AS "draftLinks",
         (SELECT count(*) FROM promotion_candidates WHERE status = 'pending' AND verb <> 'unresolved_identity')::int AS "pendingProposals"`)));
const after = await readDebutantQueue();
console.log(JSON.stringify({ pageAfterSeason: { needAPerson: after.rows.length, awaitingSettle: after.awaitingSettle.length, anomalous: after.anomalous.length } }));
await own.end(); await sql.end();
process.exit(0);
