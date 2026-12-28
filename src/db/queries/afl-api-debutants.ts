import 'server-only';

import type postgres from 'postgres';

import aflApiIdentitiesJson from '../../../data/reference/afl-api-identities.json';

import { authSql } from '@/db/authClient';
import { sql } from '@/db/client';
import {
  linkAflApiProvider, listAflApiUnresolvedProviders, readPlayersWithStableIdentity,
  type AflApiUnresolvedProviderRow,
} from '@/db/queries/afl-api-player-links';
import { createPlayerAndResolveLink, UNRESOLVED_LINK_STATUSES } from '@/db/queries/player-links';
import { readPlayerSummaries, type PlayerSummary } from '@/db/queries/player-match-candidates';
import {
  ADJUDICATION_NOTE_MAX_LENGTH, ADJUDICATION_NOTE_MIN_LENGTH, adjudicationFingerprint,
} from '@/lib/acquisition/afl-api-adjudication';
import { parseAflApiIdentities } from '@/lib/acquisition/afl-api-bundle';
import {
  AVAILABLE_SEASONS, classifyDebutants, DEBUTANT_BULK_LIMIT, DEBUTANT_RULE_VERSION,
  type DebutantDraftFacts, type DebutantOutcome, type DebutantPlayerFacts, type DebutantProviderFacts,
} from '@/lib/acquisition/afl-api-debutant-rule';

/**
 * AFLDB-ISSUE-332: the facts behind `/admin/player-links/afl-api`, and the confirmation of several
 * providers in one step.
 *
 * The rule itself is `afl-api-debutant-rule.ts`. Nothing here writes a row: a confirmation runs the two
 * existing audited writes, `createPlayerAndResolveLink()` (register from a draft selection) and
 * `linkAflApiProvider()` (which re-checks T2-T9 under its own locks), once per provider.
 */

const AFL_API_IDENTITIES = parseAflApiIdentities(aflApiIdentitiesJson);

export type DebutantQueueRow = {
  providerId: string;
  givenName: string | null;
  surname: string | null;
  clubNames: readonly string[];
  season: number;
  jumperNumbers: readonly number[];
  providerMatchIds: readonly string[];
  /** The provider-side link fingerprint, exactly as the provider's own page computes it. */
  fingerprint: string;
  outcome: DebutantOutcome;
};

export type DebutantQueue = {
  /** U1 providers: everything that needs a person. */
  rows: readonly DebutantQueueRow[];
  /** Linked, with a pending row no settle has consumed yet. */
  awaitingSettle: readonly AflApiUnresolvedProviderRow[];
  /** A state this surface cannot act on (`X`). */
  anomalous: readonly AflApiUnresolvedProviderRow[];
  players: ReadonlyMap<number, PlayerSummary>;
  /** The draft selection each `register` row would register its player from. */
  selections: ReadonlyMap<number, { name: string; draftYear: number; draftType: string }>;
};

type EvidenceRow = {
  providerId: string; candidateId: number; sourceVersionSeq: number; season: number;
  providerMatchId: string; providerTeamId: string;
  givenName: string | null; surname: string | null; jumperNumber: string | null;
};

/** The pending evidence of these providers, one row per observed match. */
async function readEvidence(providerIds: readonly string[]): Promise<EvidenceRow[]> {
  return sql<EvidenceRow[]>`
    SELECT split_part(c.external_record_id, '|', 3) AS "providerId", c.id AS "candidateId",
           c.source_version_seq AS "sourceVersionSeq", c.season::int AS season,
           split_part(c.external_record_id, '|', 1) AS "providerMatchId",
           split_part(c.external_record_id, '|', 2) AS "providerTeamId",
           p.raw_payload #>> '{playerStats,player,playerName,givenName}' AS "givenName",
           p.raw_payload #>> '{playerStats,player,playerName,surname}' AS surname,
           p.raw_payload #>> '{playerStats,player,playerJumperNumber}' AS "jumperNumber"
      FROM promotion_candidates c
      JOIN sources s ON s.id = c.source_id AND s.key = 'afl_api'
      JOIN staging.source_record_versions v
        ON v.source_id = c.source_id AND v.family = c.family
       AND v.external_record_id = c.external_record_id AND v.version_seq = c.source_version_seq
      JOIN staging.source_payloads p
        ON p.source_id = v.source_id AND p.family = v.family AND p.payload_hash = v.payload_hash
     WHERE c.verb = 'unresolved_identity' AND c.status = 'pending'
       AND split_part(c.external_record_id, '|', 3) = ANY(${[...providerIds]})
     ORDER BY c.id
  `;
}

/**
 * The linked providers a settle has already consumed: every pending row has a typed projection at its
 * version or later. Nothing retires a pending candidate, so without this the page would list every
 * player ever linked here for ever.
 */
async function readSettledProviders(providerIds: readonly string[]): Promise<ReadonlySet<string>> {
  if (providerIds.length === 0) return new Set();
  const rows = await sql<{ providerId: string }[]>`
    SELECT split_part(c.external_record_id, '|', 3) AS "providerId"
      FROM promotion_candidates c
      JOIN sources s ON s.id = c.source_id AND s.key = 'afl_api'
      LEFT JOIN staging.afl_api_player_match pm
        ON pm.source_id = c.source_id AND pm.family = c.family
       AND pm.external_record_id = c.external_record_id AND pm.version_seq >= c.source_version_seq
     WHERE c.verb = 'unresolved_identity' AND c.status = 'pending'
       AND split_part(c.external_record_id, '|', 3) = ANY(${[...providerIds]})
     GROUP BY 1
    HAVING bool_and(pm.external_record_id IS NOT NULL)
  `;
  return new Set(rows.map((row) => row.providerId));
}

/** The one SQL normaliser `players.search_name` is built with, applied to each distinct text. */
async function normaliseNames(names: readonly string[]): Promise<ReadonlyMap<string, string>> {
  if (names.length === 0) return new Map();
  const rows = await sql<{ name: string; key: string }[]>`
    SELECT n AS name, afldb_normalise_name(n) AS key FROM unnest(${[...new Set(names)]}::text[]) AS n
  `;
  return new Map(rows.map((row) => [row.name, row.key]));
}

async function readPlayerFacts(
  names: { full: readonly string[]; surnames: readonly string[]; given: readonly string[] }, season: number,
): Promise<DebutantPlayerFacts[]> {
  const pool = await sql<{
    playerId: number; nameKeys: string[]; surnameKey: string | null; givenKey: string | null;
    games: number; finalSeason: number | null; aflApiProviderId: string | null;
  }[]>`
    SELECT p.id AS "playerId",
           array_prepend(p.search_name, coalesce((SELECT array_agg(a.search_alias) FROM player_name_aliases a WHERE a.player_id = p.id), '{}')) AS "nameKeys",
           afldb_normalise_name(p.surname) AS "surnameKey", afldb_normalise_name(p.given_name) AS "givenKey",
           coalesce(pcs.games, 0)::int AS games, p.final_season::int AS "finalSeason",
           (SELECT min(ei.external_id) FROM external_identities ei JOIN sources s ON s.id = ei.source_id
             WHERE s.key = 'afl_api' AND ei.player_id = p.id) AS "aflApiProviderId"
      FROM players p
      LEFT JOIN player_career_stats pcs ON pcs.player_id = p.id
     WHERE p.search_name = ANY(${[...names.full]})
        OR p.id IN (SELECT a.player_id FROM player_name_aliases a WHERE a.search_alias = ANY(${[...names.full]}))
        OR ((coalesce(pcs.games, 0) = 0 OR p.final_season IS NULL OR p.final_season >= ${season - AVAILABLE_SEASONS})
            AND (afldb_normalise_name(p.surname) = ANY(${[...names.surnames]})
                 OR afldb_normalise_name(p.given_name) = ANY(${[...names.given]})))
     ORDER BY p.id
  `;
  const ids = pool.map((p) => p.playerId);
  const [stable, clubs] = await Promise.all([
    readPlayersWithStableIdentity(ids),
    sql<{ playerId: number; kind: 'season_list' | 'match' | 'draft'; clubId: number; season: number }[]>`
      SELECT player_id AS "playerId", 'season_list' AS kind, club_id AS "clubId", season::int AS season
        FROM season_list_members WHERE player_id = ANY(${ids}) AND season = ${season}
      UNION
      SELECT pms.player_id, 'match', pms.club_id, m.season::int
        FROM player_match_stats pms JOIN matches m ON m.id = pms.match_id
       WHERE pms.player_id = ANY(${ids}) AND m.season BETWEEN ${season - 1} AND ${season}
      UNION
      SELECT player_id, 'draft', club_id, draft_year::int
        FROM draft_picks WHERE player_id = ANY(${ids}) AND club_id IS NOT NULL
    `,
  ]);
  const clubsOf = Map.groupBy(clubs, (club) => club.playerId);
  return pool.map((p) => ({
    ...p, surnameKey: p.surnameKey ?? '', givenKey: p.givenKey ?? '',
    hasStableIdentity: stable.has(p.playerId), clubs: clubsOf.get(p.playerId) ?? [],
  }));
}

type SelectionRow = {
  id: number; personId: number | null; name: string; nameKey: string; status: string;
  playerId: number | null; clubId: number | null; draftYear: number; draftType: string;
};

/** Every drafted person carrying one of the names, with all of that person's selections considered. */
async function readDraftFacts(fullNames: readonly string[]): Promise<{
  facts: DebutantDraftFacts[]; selections: Map<number, { name: string; draftYear: number; draftType: string }>;
}> {
  const picks = await sql<SelectionRow[]>`
    SELECT id, draft_person_id AS "personId", player_name_raw AS name, afldb_normalise_name(player_name_raw) AS "nameKey",
           link_status_value::text AS status, player_id AS "playerId", club_id AS "clubId", draft_year::int AS "draftYear", draft_type AS "draftType"
      FROM draft_picks
     WHERE afldb_normalise_name(player_name_raw) = ANY(${[...fullNames]})
        OR draft_person_id IN (SELECT draft_person_id FROM draft_picks
                                WHERE afldb_normalise_name(player_name_raw) = ANY(${[...fullNames]}))
     ORDER BY draft_year DESC, id DESC
  `;
  const decided = picks.length === 0 ? new Set<number>() : new Set((await authSql<{ id: number }[]>`
    SELECT DISTINCT target_id::int AS id FROM player_link_resolutions
     WHERE target_table = 'draft_picks' AND target_id = ANY(${picks.map((p) => p.id)})
  `).map((row) => row.id));
  // A selection with no person identity cannot be registered from, but still counts as a second person.
  const persons = Map.groupBy(picks, (pick) => pick.personId ?? -pick.id);
  const facts: DebutantDraftFacts[] = [];
  const selections = new Map<number, { name: string; draftYear: number; draftType: string }>();
  for (const [draftPersonId, own] of persons) {
    const [latest] = own;
    const latestClubs = new Set(own.filter((p) => p.draftYear === latest.draftYear).map((p) => p.clubId));
    const open = draftPersonId > 0 && own.every((p) => !decided.has(p.id)
      && (UNRESOLVED_LINK_STATUSES as readonly string[]).includes(p.status));
    selections.set(latest.id, { name: latest.name, draftYear: latest.draftYear, draftType: latest.draftType });
    for (const nameKey of new Set(own.map((p) => p.nameKey))) {
      facts.push({
        draftPersonId, nameKey, open, draftPickId: latest.id,
        playerId: own.every((p) => p.playerId === latest.playerId) ? latest.playerId : null,
        clubId: latestClubs.size === 1 ? latest.clubId : null, draftYear: latest.draftYear,
      });
    }
  }
  return { facts, selections };
}

export async function readDebutantQueue(): Promise<DebutantQueue> {
  const listed = await listAflApiUnresolvedProviders();
  const linked = listed.filter((p) => p.state === 'L-I' || p.state === 'L-H');
  const unresolved = listed.filter((p) => p.state === 'U1').map((p) => p.providerId);
  const settled = await readSettledProviders(linked.map((p) => p.providerId));
  const rest = {
    awaitingSettle: linked.filter((p) => !settled.has(p.providerId)),
    anomalous: listed.filter((p) => p.state === 'X'),
  };
  if (unresolved.length === 0) return { rows: [], ...rest, players: new Map(), selections: new Map() };

  const [evidence, ledger, contradictions] = await Promise.all([
    readEvidence(unresolved),
    authSql<{ providerId: string; latestId: number }[]>`
      SELECT external_id AS "providerId", max(id) AS "latestId" FROM afl_api_identity_adjudications
       WHERE source_key = 'afl_api' AND external_id = ANY(${unresolved}) GROUP BY 1
    `,
    sql<{ providerId: string; n: number }[]>`
      SELECT details->>'external_id' AS "providerId", count(*)::int AS n FROM data_issues
       WHERE issue_type = 'afl_api_identity_contradiction' AND resolved_at IS NULL
         AND details->>'external_id' = ANY(${unresolved}) GROUP BY 1
    `,
  ]);
  const latestAdjudication = new Map(ledger.map((row) => [row.providerId, Number(row.latestId)]));
  const contradictionCount = new Map(contradictions.map((row) => [row.providerId, row.n]));

  const hists = [...new Set(evidence.map((row) => AFL_API_IDENTITIES.teams.get(row.providerTeamId)?.hist)
    .filter((hist): hist is string => hist !== undefined))];
  const clubs = await sql<{ hist: string; id: number; name: string }[]>`
    SELECT legacy_club_hist AS hist, id, name FROM clubs WHERE legacy_club_hist = ANY(${hists})
  `;
  const clubByHist = new Map(clubs.map((club) => [club.hist, club]));
  const clubOf = (teamId: string) => clubByHist.get(AFL_API_IDENTITIES.teams.get(teamId)?.hist ?? '') ?? null;
  const fullName = (row: EvidenceRow) => [row.givenName, row.surname].filter(Boolean).join(' ');
  const keys = await normaliseNames(evidence.flatMap((row) => [fullName(row), row.givenName ?? '', row.surname ?? '']));
  const keyOf = (text: string | null) => keys.get(text ?? '') ?? '';

  const byProvider = Map.groupBy(evidence, (row) => row.providerId);
  const providers: DebutantProviderFacts[] = [...byProvider].map(([providerId, own]) => ({
    providerId,
    nameKeys: [...new Set(own.map((row) => keyOf(fullName(row))).filter((key) => key !== ''))],
    surnameKey: keyOf(own[0].surname), givenKey: keyOf(own[0].givenName),
    clubIds: [...new Set(own.map((row) => clubOf(row.providerTeamId)?.id ?? null))],
    season: Math.max(...own.map((row) => row.season)),
    adjudicatedBefore: latestAdjudication.has(providerId),
    openContradictions: contradictionCount.get(providerId) ?? 0,
  }));

  // One season per read: older evidence is judged with its own season's facts.
  const outcomes = new Map<string, DebutantOutcome>();
  const selections = new Map<number, { name: string; draftYear: number; draftType: string }>();
  for (const [season, own] of Map.groupBy(providers, (p) => p.season)) {
    const full = [...new Set(own.flatMap((p) => p.nameKeys))];
    const [players, drafts] = await Promise.all([
      readPlayerFacts({
        full, surnames: own.map((p) => p.surnameKey).filter(Boolean), given: own.map((p) => p.givenKey).filter(Boolean),
      }, season),
      readDraftFacts(full),
    ]);
    for (const [id, selection] of drafts.selections) selections.set(id, selection);
    // Every unresolved provider competes for the same names, whatever its season.
    const judged = classifyDebutants({ providers: [...own, ...providers.filter((p) => p.season !== season)], players, drafts: drafts.facts });
    for (const p of own) outcomes.set(p.providerId, judged.get(p.providerId)!);
  }

  const rows = providers.map((p): DebutantQueueRow => {
    const own = byProvider.get(p.providerId)!;
    return {
      providerId: p.providerId, givenName: own[0].givenName, surname: own[0].surname, season: p.season,
      clubNames: [...new Set(own.map((row) => clubOf(row.providerTeamId)?.name ?? row.providerTeamId))],
      jumperNumbers: [...new Set(own.flatMap((row) => (row.jumperNumber === null ? [] : [Number(row.jumperNumber)])))],
      providerMatchIds: [...new Set(own.map((row) => row.providerMatchId))],
      fingerprint: adjudicationFingerprint({
        providerId: p.providerId, existing: null,
        pendingCandidates: own.map((row) => ({ id: row.candidateId, sourceVersionSeq: row.sourceVersionSeq })),
        latestAdjudicationId: latestAdjudication.get(p.providerId) ?? null, chosenPlayerId: 0, chosenPlayerExistingRows: [],
      }),
      outcome: outcomes.get(p.providerId)!,
    };
  }).sort((a, b) => (a.clubNames[0] ?? '').localeCompare(b.clubNames[0] ?? '')
    || (a.surname ?? '').localeCompare(b.surname ?? '') || a.providerId.localeCompare(b.providerId));

  const playerIds = [...new Set(rows.flatMap(({ outcome }) => (
    outcome.group === 'link' ? [outcome.playerId] : outcome.group === 'review' ? outcome.possiblePlayerIds : [])))];
  return { rows, ...rest, players: await readPlayerSummaries(sql, playerIds), selections };
}

const CHANGED = 'The evidence changed after this page was loaded; review this player again.';

/**
 * No other transaction may add or change a player until this one ends. Refuses rather than waits behind a long job.
 *
 * `playerId` is the player about to be linked. Its row is locked BEFORE the table (AFLDB-ISSUE-444): the player editor
 * locks the row and then updates the table, so taking the table first and the row later (the link's foreign key) let
 * each wait for the other. KEY SHARE is the lock that foreign key needs.
 */
async function holdPlayers(tx: postgres.TransactionSql, playerId?: number): Promise<void> {
  await tx`SELECT set_config('lock_timeout', '2s', true)`;
  try {
    if (playerId !== undefined) await tx`SELECT 1 FROM players WHERE id = ${playerId} FOR KEY SHARE`;
    await tx`LOCK TABLE players IN SHARE ROW EXCLUSIVE MODE`;
  } catch (error) {
    if ((error as { code?: string }).code !== '55P03') throw error;
    throw new Error('player records are being changed by another job; try this player again shortly');
  }
}

export type DebutantConfirmation = {
  providerId: string;
  group: 'link' | 'register';
  /** The player (`link`) or draft selection (`register`) the page showed. */
  targetId: number;
  fingerprint: string;
};

export type DebutantConfirmationResult = {
  providerId: string;
  name: string;
  registeredPlayerId: number | null;
  linkedPlayerId: number | null;
  /** Null exactly when the provider was linked. */
  error: string | null;
};

/**
 * Apply the rows a person ticked. A row is applied only when the rule, evaluated again INSIDE that row's own
 * transaction, still gives the group, the target and the evidence the page showed; everything else is refused
 * by name. Each provider has its own transactions, so one refusal never undoes another provider's link.
 *
 * A registration and its link are two transactions. If the second is refused the player stays registered
 * with the draft selection linked, and the page then offers the same provider as a plain link.
 *
 * The check holds the `players` table against other writers until the row commits, so no player can be added or
 * changed between the check and the write. Aliases, draft records and contradictions are read fresh but not
 * held: one committed in the instant between that read and the commit is not seen.
 */
export async function confirmDebutants(input: {
  confirmations: readonly DebutantConfirmation[]; adminUserId: number; note: string;
}): Promise<{ ok: false; error: string } | { ok: true; results: DebutantConfirmationResult[] }> {
  const { confirmations, adminUserId } = input;
  const note = input.note.trim();
  if (confirmations.length === 0) return { ok: false, error: 'Select at least one player.' };
  if (confirmations.length > DEBUTANT_BULK_LIMIT) {
    return { ok: false, error: `Confirm at most ${DEBUTANT_BULK_LIMIT} players at a time.` };
  }
  if (new Set(confirmations.map((c) => c.providerId)).size !== confirmations.length) {
    return { ok: false, error: 'The same provider was submitted twice.' };
  }
  if (note.length < ADJUDICATION_NOTE_MIN_LENGTH) {
    return { ok: false, error: `The note must be at least ${ADJUDICATION_NOTE_MIN_LENGTH} characters.` };
  }

  const queue = await readDebutantQueue();
  const current = new Map(queue.rows.map((row) => [row.providerId, row]));
  const results: DebutantConfirmationResult[] = [];
  for (const asked of confirmations) {
    const row = current.get(asked.providerId);
    const result: DebutantConfirmationResult = {
      providerId: asked.providerId, name: row ? [row.givenName, row.surname].filter(Boolean).join(' ') : asked.providerId,
      registeredPlayerId: null, linkedPlayerId: null, error: null,
    };
    results.push(result);
    const outcome = row?.outcome;
    const target = outcome?.group === 'link' ? outcome.playerId : outcome?.group === 'register' ? outcome.draftPickId : null;
    if (!row || !outcome || outcome.group !== asked.group || target !== asked.targetId || row.fingerprint !== asked.fingerprint) {
      result.error = CHANGED;
      continue;
    }
    const recorded = `${note} [Confirmed from the list under rule ${DEBUTANT_RULE_VERSION}: ${outcome.because.join('; ')}.]`;
    if (recorded.length > ADJUDICATION_NOTE_MAX_LENGTH) {
      result.error = 'The note is too long.';
      continue;
    }

    const same = (row: DebutantQueueRow | undefined) => row?.fingerprint === asked.fingerprint;
    let playerId = target!;
    if (outcome.group === 'register') {
      const created = await createPlayerAndResolveLink({
        targetTable: 'draft_picks', targetId: outcome.draftPickId, adminUserId, note: recorded,
        player: { displayName: queue.selections.get(outcome.draftPickId)!.name, givenName: row.givenName, surname: row.surname },
        recheck: async (tx) => {
          await holdPlayers(tx);
          const [namesake] = await tx`
            SELECT 1 FROM players p
             WHERE p.search_name = afldb_normalise_name(${result.name})
                OR EXISTS (SELECT 1 FROM player_name_aliases a
                            WHERE a.player_id = p.id AND a.search_alias = afldb_normalise_name(${result.name}))
             LIMIT 1`;
          if (namesake) return 'A player with this name was added after this page was loaded; review this player again.';
          const now = (await readDebutantQueue()).rows.find((r) => r.providerId === asked.providerId);
          return same(now) && now!.outcome.group === 'register' && now!.outcome.draftPickId === asked.targetId ? null : CHANGED;
        },
      });
      if (!created.ok) {
        result.error = created.error;
        continue;
      }
      playerId = created.player.id;
      result.registeredPlayerId = playerId;
    }
    const linked = await linkAflApiProvider({
      providerId: asked.providerId, playerId, adminUserId, note: recorded,
      surnameAcknowledged: false, fingerprint: asked.fingerprint,
      recheck: async (tx) => {
        await holdPlayers(tx, playerId);
        const now = (await readDebutantQueue()).rows.find((r) => r.providerId === asked.providerId);
        return same(now) && now!.outcome.group === 'link' && now!.outcome.playerId === playerId ? null : CHANGED;
      },
    });
    if (linked.ok) result.linkedPlayerId = playerId;
    else result.error = linked.error;
  }
  return { ok: true, results };
}
