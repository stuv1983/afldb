/**
 * AFLDB-ISSUE-118 -- exhaustive Gridley compatibility regression.
 *
 * Every cell of every stored Gridley board (tests/fixtures/gridley, 1,143
 * boards, 10,287 cells) is pushed through the production Grid Solver path
 * against afldb_test, offline from Gridley itself:
 *
 *   1. every criterion is mapped (src/search/gridley-compat.ts) with ids
 *      resolved from THIS database -- clubs, venues, awards and players;
 *   2. each distinct mapped criterion is compiled by compileAxis and its
 *      full eligible-player set fetched once, timed;
 *   3. each cell is solved by solveCellSummary (the page's own call) and
 *      checked against the intersection of its two criterion sets, against
 *      Gridley's answer-set size, and -- for every Gridley player id the
 *      corpus itself lets us bridge to an AFLDB player -- against Gridley's
 *      own per-cell answer key in both directions.
 *
 * A failure names the board, the cell, the source criterion, the AFLDB
 * axis it became and one of the categories: parse (unrecognised),
 * unsupported (data absent), dataset gap, partial dataset, query failure,
 * timeout, empty answer, incorrect known answer. No catch-and-ignore.
 *
 * Acceptance (ISSUE-118, reopened 2026-09-05 -- runbook §23): every valid
 * Gridley criterion must be answered exactly. A criterion AFLDB holds no
 * data for is therefore a FAILURE of this suite, not an informational
 * count: `unsupported`, `dataset gap` and `partial dataset` fail by
 * default. Set AFLDB_GRIDLEY_DIAGNOSTIC=1 to downgrade those three to
 * counted-and-named while the acquisitions are in progress; the two
 * documented semantic differences (`time of board`, `list membership`)
 * stay informational in both modes, as do the two evidence-backed height
 * categories (`external source disagreement`, §23.19; `adjudicated source
 * conflict`, §23.26), while an open `source conflict` fails like a data gap.
 * AFLDB-ISSUE-225 (D4-D6) adds `adjudicated key disagreement`, also
 * informational: the guarded teammates semantic contract, and a tracked,
 * re-derived known-answer adjudication (data/players/
 * gridley-known-answer-adjudications.csv) that turns back into `incorrect known
 * answer`, marked STALE, the moment the AFLDB fact it was decided on changes.
 */
import './guard';

import { performance } from 'node:perf_hooks';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { sql } from '@/db/client';
import { compileAxis, solveCellSummary } from '@/db/queries/grid-solver';
import {
  mapGridleyCriterion,
  type GridleyItem,
  type GridleyLookups,
  type GridleyMapping,
} from '@/search/gridley-compat';
import { type GridAxisState } from '@/search/grid-solver-spec';
import { loadAnswers, loadCorpus, type CorpusBoard } from '../gridley-compat.test';
import {
  buildCoachResolver, buildCriterionListingIndex, buildResolver, CLUB_COUNT_BUILDER, criterionListedElsewhere, knownAnswerAdjudication,
  knownAnswerEvidenceStaleness, LIST_MEMBERSHIP_LACKING_BUILDER, nationalPickKeyDisagreement, playerRegisterHorizon, type CoachRow, rookieSourceCoverageGap, siblingCriterionDisagreement, teammateListMembership, tradesAfterBoard, triageDraftFinding, type KnownAnswerRecord, type LinkedDraftRow, type PlayerRow,
} from '../gridley-corpus-support';
import { loadGridleyKnownAnswerAdjudications } from '../gridley-known-answer-adjudications';
import { adjudicationStaleness, loadHeightAdjudications, type HeightAdjudication } from '../height-adjudications';
import { loadRookieRelistingOutcomes, type RookieRelistingOutcome } from '../rookie-relisting-outcomes';
import { gridleyPolicyResults, loadGridleyDeferrals } from '../gridley-release-policy';
import { ACCEPTED_RESIDUAL_CELLS, ACCEPTED_RESIDUAL_FINDINGS, compareAcceptedResidual, loadAcceptedResidual } from '../gridley-accepted-residual';

afterAll(async () => {
  await sql.end();
});

// ---------------------------------------------------------------------------
// Player resolution: by normalised full name; ambiguous names are settled by
// the debut season recorded in PLAYER_OVERRIDES (tests/gridley-corpus-support.ts,
// pure and pinned DB-free), each one checked against Gridley's own answer key
// for that player's teammate cells (ISSUE-118 §Stage 2).
// ---------------------------------------------------------------------------

/**
 * Datasets the corpus depends on that a rebuilt afldb_test may not carry.
 * Probed once from the database; a criterion whose builder reads an absent
 * dataset is reported as a `dataset gap` (named, counted) rather than as a
 * solver failure, and the list of such criteria is asserted so a gap cannot
 * widen silently. On a database with the data, the list must be empty.
 */
/** `maxSeason` is the match horizon (max matches.season); `registerSeason` the player register's (max debut season). They differ on a database holding a new season's matches before its debutants are registered (AFLDB-ISSUE-224). */
type DatasetGaps = { maxSeason: number; registerSeason: number; draftLinks: boolean; matchEvents: boolean; heights: boolean; dobs: boolean; coaches: boolean; fatherSon: boolean; siblings: boolean; afterSiren: boolean };
const SIBLING_BUILDERS = new Set(['has_brother']);
const AFTER_SIREN_BUILDERS = new Set(['after_siren_winner']);
const HEIGHT_BUILDERS = new Set(['height_min', 'height_max']);
const DOB_BUILDERS = new Set(['age_on_debut_min']);
const COACH_BUILDERS = new Set(['coached_by', 'premiership_coach']);
const FATHER_SON_BUILDERS = new Set(['father_son_selection', 'father_son_father']);
const DRAFT_BUILDERS = new Set(['national_draft_pick_between', 'draft_pick_between', 'draft_year_between', 'draft_type_is', 'drafted_by_club', 'drafted_by_club_never_played', 'recruited_via', 'traded_min_times']);
const MATCH_EVENT_BUILDERS = new Set(['match_event_played', 'match_event_min', 'match_event_won', 'match_event_played_between']);

// ---------------------------------------------------------------------------

type CriterionRecord = {
  id: string;
  item: GridleyItem;
  mapping: GridleyMapping;
  occurrences: number;
  /** AFLDB eligible player ids, when mapped. */
  set: Set<number> | null;
  elapsedMs: number | null;
  error: string | null;
};

type CellFinding = {
  board: number;
  cell: string;
  category: 'parse' | 'unsupported' | 'dataset gap' | 'partial dataset' | 'query failure' | 'timeout' | 'empty answer'
    | 'incorrect known answer' | 'count mismatch' | 'time of board' | 'list membership'
    | 'external source disagreement' | 'source conflict' | 'adjudicated source conflict' | 'source coverage gap'
    | 'adjudicated key disagreement' | 'criterion disagreement';
  row: string;
  col: string;
  rowAxis: string;
  colAxis: string;
  detail: string;
  siblingEvidence?: Parameters<typeof siblingCriterionDisagreement>[0];
};

const boards: CorpusBoard[] = loadCorpus();
const answers = loadAnswers();
const criteria = new Map<string, CriterionRecord>();
const findings: CellFinding[] = [];
const deferralPolicy = loadGridleyDeferrals();
const afltablesProfiles = new Map<number, string>();
const memberships = new Map<string, { expectedGridleyIds: number[]; actualAfldbIds: number[] | null }>();
const unresolvedLog: string[] = [];
const gapLog: string[] = [];
let gaps: DatasetGaps = { maxSeason: 0, registerSeason: 0, draftLinks: true, matchEvents: true, heights: true, dobs: true, coaches: true, fatherSon: true, siblings: true, afterSiren: true };
/**
 * V2-GAP-029 evidence-scope record. The 149/99/50 baseline was measured on `afldb_test` (no 2026 season,
 * ~5.1k linked draft picks, 1,781 captaincies); a production restore differs on exactly these probes. The
 * report carries them so two runs can be compared by scope instead of by count alone. Diagnostic only: no
 * assertion reads it.
 */
let scope: Record<string, unknown> = {};
/** Diagnostic mode: dataset-shaped findings are counted and named instead of failing. Never the default. */
const DIAGNOSTIC = process.env.AFLDB_GRIDLEY_DIAGNOSTIC === '1';
/**
 * AFLDB-ISSUE-222 §6.3 item 2. The probe's 50% draftLinks threshold means a bridged
 * population below it cannot be scored against Gridley's answer keys at all -- every
 * draft criterion is routed straight to `dataset gap` before any known-answer comparison
 * runs. This override forces `gaps.draftLinks = true` so the six draft criteria are
 * evaluated on the real linked population regardless of the probe. It changes nothing
 * else: the probe's measured value is still logged, every other `gaps.*` flag, the
 * strict/diagnostic split and the "NOT an acceptance run" notice are untouched. Intended
 * to run together with AFLDB_GRIDLEY_DIAGNOSTIC=1 (revised runbook §6.3 item 3) so a
 * still-incomplete bridged population reports findings instead of hard-failing.
 */
const SCORE_DRAFT = process.env.AFLDB_GRIDLEY_SCORE_DRAFT === '1';
/** Criteria whose builder reads a dataset this database does not carry. */
const gappedCriteria = new Set<string>();
/** Gridley player id -> AFLDB player id, from the corpus' own player-valued criteria. */
const bridge = new Map<number, number>();
/** AFLDB player id -> final season, for the date-aware oracle. */
const finalSeasons = new Map<number, number | null>();
/**
 * AFLDB-ISSUE-222 §6.3 item 4. AFLDB player id -> every trusted-linked draft_picks row. A
 * draft-criterion disagreement on a bridged player is triaged from these rows (unlinked / a
 * satisfying row / a non-national pick inside a national range / no matching row) and the
 * evidence is appended to the finding's detail. The category is NOT changed by the triage.
 */
const linkedDraftRows = new Map<number, LinkedDraftRow[]>();
/** AFLDB player id -> Hall of Fame induction year: an honour a retired player can still gain after a board's date. */
const hallOfFameYears = new Map<number, number>();
/**
 * AFLDB player id -> every height an INDEPENDENT source asserts (player_height_evidence
 * rows from any source but AFL Tables: the AFL API season rosters, the tracked Wikipedia
 * adjudication set). ISSUE-118 §23.19: a height cell Gridley disagrees on is classified
 * from this evidence, never from Gridley's own answer.
 */
const heightEvidence = new Map<number, { source: string; height: number }[]>();
/**
 * ISSUE-118 §23.26. AFLDB player id -> the tracked operator adjudication of a height source
 * conflict (data/players/height-adjudications.csv), keyed by the AFL Tables profile the player's
 * afltables identity holds. An adjudication applies only while the canonical height and the
 * competing evidence it was decided on are exactly what the database holds now: any change to
 * either makes it stale and the cell returns to `source conflict`.
 */
const heightAdjudications = new Map<number, HeightAdjudication & { stale: string | null }>();
/**
 * AFLDB-ISSUE-222 §11.19.12/§11.19.13, operator decision D2. AFLDB player id -> the tracked,
 * independently-sourced review outcome of a `pickrookie` disagreement (data/players/
 * rookie-relisting-outcomes.csv), keyed by the AFL Tables profile the player's afltables
 * identity holds. Only a `gridley_supported` row is ever read for classification
 * (rookieSourceCoverageGap, tests/gridley-corpus-support.ts); a player absent from this map,
 * or present with any other verdict, is never reclassified.
 */
const rookieOutcomes = new Map<number, RookieRelistingOutcome>();
/**
 * ISSUE-118 §23.23. AFLDB player id -> the co-captaincy AFLDB's own canonical data records for a
 * premiership: more than one linked captain of the premier club that season, each of whom played in
 * and won the Grand Final. Built from captaincies + match facts, never from Gridley's answer.
 */
const coCaptaincy = new Map<number, string>();
/**
 * AFLDB-ISSUE-225 §19.2 (D4). AFLDB player id -> the tracked known-answer adjudications
 * (data/players/gridley-known-answer-adjudications.csv) for the AFL Tables profile the player's
 * afltables identity holds, each with its staleness against this database: the AFLDB fact it was
 * decided on (games per merged organization, or every trusted captaincies row) is re-derived here.
 */
const knownAnswerRecords = new Map<number, KnownAnswerRecord[]>();
/** One line per tracked known-answer adjudication: resolved, stale or absent on this database (logged and reported). */
const knownAnswerStatus: string[] = [];
/** AFLDB-ISSUE-225 §19.1 (D5). Bridged AFLDB player id -> played teammates at career_teammates_min's own grain (same club, same season). */
const playedTeammates = new Map<number, number>();
/** AFLDB-ISSUE-225 D10. Gridley player id + criterion id -> cells whose frozen key LISTS the player under that criterion. */
let criterionListing = new Map<string, Set<string>>();
/** Documented semantic differences between Gridley and AFLDB: reported and counted, never failed. */
const INFORMATIONAL: Record<string, string> = {
  'time of board': "Gridley's answer key is frozen at the board's date and the player was still playing then; AFLDB answers for today",
  'list membership': "Gridley's club, decade, teammate, club-count, wooden-spoon, minor-premiership and coached-by criteria include players merely listed by a club that season (a trade-period move, the suspended 2016 Essendon players, a listed player who did not play a caretaker coach's one match); AFLDB models games played",
  'external source disagreement': "a height cell where every independent source AFLDB holds (AFL API roster, Wikipedia infobox) sits on AFLDB's side of the bound and none on Gridley's (ISSUE-118 §23.19); or a premiership-captain cell where AFLDB's canonical captaincies record the player as one of several captains of the premier club that season who all played and won the Grand Final, and Gridley's key names one premiership captain per flag (ISSUE-118 §23.23); or a National Draft pick-range cell where Gridley lists a linked player whose only trusted-linked pick inside the range is a non-national selection, named in the finding (AFLDB-ISSUE-222 §11.19.12 D1). AFLDB's answer is source-backed; the definitions differ",
  'adjudicated source conflict': "a height source conflict the operator has reviewed against every source AFLDB holds and decided in a tracked record (data/players/height-adjudications.csv, ISSUE-118 §23.26): AFL Tables is retained under the §23.19 precedence policy and the competing values are named; the record applies only while the canonical height and the competing evidence are exactly those it was decided on",
  'adjudicated key disagreement': "an operator-adjudicated difference from Gridley's answer key (AFLDB-ISSUE-225 §19, D4-D6), one of two mechanisms named in each finding: (a) the teammates semantic contract -- Gridley lists, AFLDB omits, career_teammates_min is the only lacking axis and the career reaches 2001: Gridley counts list co-members after 2000, AFLDB counts players who played for the same club in the same season, and AFLDB's played-teammate count is in the detail; or (b) a tracked known-answer adjudication (data/players/gridley-known-answer-adjudications.csv) keyed by AFL Tables profile, applying only on its criterion and direction, only while the AFLDB fact it was decided on is exactly what the database holds (otherwise the cell stays `incorrect known answer`, marked STALE), and for a self-inconsistent key only where AFLDB satisfies the other criterion and Gridley's own frozen key lists the player under that criterion elsewhere in the corpus (D10)",
};
/** ISSUE-118 §23.31: the cited brothers rows behind each has_brother player (player id -> evidence), for the reverse direction. */
const brotherEvidence = new Map<number, string>();
/**
 * Data AFLDB (or this database) does not hold. These FAIL the run: the
 * acceptance target is zero. In diagnostic mode they are counted and named
 * so the remaining acquisitions can be tracked without hiding them.
 */
const DATA_GAPS: Record<string, string> = {
  unsupported: 'the criterion needs data AFLDB does not hold (src/search/gridley-compat.ts names it) -- acquisition required',
  'dataset gap': 'this database lacks a dataset the criterion reads (draft links, marquee tags, a later season, player heights, dates of birth, coaches, after-the-siren events)',
  'partial dataset': 'a mapped criterion whose builder reads a dataset its mapping note declares partial (none since AFLDB-ISSUE-118 §23.21 completed captaincies)',
  'source conflict': "a height cell where an independent source supports Gridley's side of the bound, or no independent source exists; AFLDB keeps the AFL Tables value (ISSUE-118 §23.19) but its answer is not proven, so the cell stays open",
  'source coverage gap': "a has_brother cell where Gridley lists a player and AFLDB's canonical sibling sources (the tracked Wikipedia football-families export and its evidenced supplements, ISSUE-118 §23.31) carry no brothers row linking him to a VFL/AFL player -- the absence of a row is UNKNOWN coverage, never 'no brother', open until an explicitly evidenced pair is admitted through data/players/sibling-supplements.csv; or a pickrookie cell where Gridley lists a linked player whose DraftGuru page carries no Rookie event, and an independent source AFLDB has reviewed confirms the selection anyway (data/players/rookie-relisting-outcomes.csv, AFLDB-ISSUE-222 §11.19.12/§11.19.13 D2) -- a DraftGuru source-coverage gap, not a linkage or builder defect, open until DraftGuru's rows are supplemented",
};
/**
 * ISSUE-118 §23.36 (W.2): the formally accepted residual unsupported-valid criteria.
 * Each is an accepted deferral against the closure contract, not a defect: a redundant
 * compatibility alias (season2024player -- generic season/era filters already cover it),
 * a future/non-core canonical domain (International Rules, nationality/origin, other-code
 * careers, recruiter history), or a statistic no free source AFLDB ingests carries
 * (spoils). The strict corpus still records them as `unsupported`; this set is what the
 * criterion-level acceptance check tolerates. A criterion that leaves this set (because it
 * became supported) or a NEW unsupported criterion both fail the check -- the same
 * spent-entry drift guard fk-indexes.test.ts uses. The same seven ids are the
 * data-absent list tests/gridley-compat.test.ts pins and issues/closed/AFLDB-ISSUE-118.md
 * §23.36 §W.2 classifies.
 */
const ACCEPTED_UNSUPPORTED = [
  'intrulesplayer', 'irish', 'nfl', 'recruitedByDodoro', 'season2024player',
  'spoils5season', 'tasmanian',
].sort();
const cellStats: { board: number; cell: string; gridley: number; afldb: number; ms: number }[] = [];

const describeAxis = (m: GridleyMapping) => (m.status === 'mapped' ? `${m.axis.builder}(${JSON.stringify(m.axis.params)})` : m.status);

function isTimeout(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && (err as { code?: string }).code === '57014';
}

async function eligibleSet(axis: GridAxisState): Promise<Set<number>> {
  const rows = await sql<{ id: number }[]>`
    SELECT p.id FROM players p JOIN player_career_stats c ON c.player_id = p.id
     WHERE ${compileAxis(axis)}
  `;
  return new Set(rows.map((r) => r.id));
}

beforeAll(async () => {
  const [clubs, venues, awards, players, coaches, hof, evidence, profiles, coCaptains, [probe], draftRows] = await Promise.all([
    sql<{ slug: string; id: number }[]>`SELECT slug, id FROM club_organizations`,
    sql<{ name: string; id: number }[]>`SELECT canonical_name AS name, id FROM venues`,
    sql<{ slug: string; id: number }[]>`SELECT slug, id FROM awards`,
    sql<PlayerRow[]>`SELECT p.id, p.display_name AS "displayName", p.given_name AS "givenName", p.surname,
                            c.debut_season AS "debutSeason", c.final_season AS "finalSeason"
                       FROM players p LEFT JOIN player_career_stats c ON c.player_id = p.id`,
    sql<CoachRow[]>`SELECT id, display_name AS "displayName" FROM coaches`,
    sql<{ playerId: number; inductedYear: number | null }[]>`SELECT player_id AS "playerId", inducted_year AS "inductedYear" FROM hall_of_fame WHERE player_id IS NOT NULL`,
    sql<{ playerId: number; source: string; height: number }[]>`SELECT e.player_id AS "playerId", s.key AS source, e.height_cm AS height
                                                                  FROM player_height_evidence e JOIN sources s ON s.id = e.source_id WHERE s.key <> 'afltables'`,
    sql<{ playerId: number; profile: string; height: number | null }[]>`SELECT ei.player_id AS "playerId", ei.external_id AS profile, p.height_cm AS height
                                                                          FROM external_identities ei JOIN sources s ON s.id = ei.source_id JOIN players p ON p.id = ei.player_id
                                                                         WHERE s.key = 'afltables'`,
    // Premiership club-seasons with more than one linked captain who played in and won the Grand Final.
    sql<{ playerId: number; season: number; club: string; others: string }[]>`
      WITH prem AS (SELECT m.season, m.winner_club_id AS club_id, m.id AS match_id FROM matches m
                     WHERE m.round_type = 'grand_final' AND m.winner_club_id IS NOT NULL),
           caps AS (SELECT cp.season, cp.club_id, cp.player_id, p.display_name
                      FROM captaincies cp JOIN players p ON p.id = cp.player_id
                      JOIN prem ON prem.season = cp.season AND prem.club_id = cp.club_id
                      JOIN player_match_stats pms ON pms.match_id = prem.match_id AND pms.player_id = cp.player_id
                     WHERE cp.link_status_value IN ('unique', 'resolved'))
      SELECT a.player_id AS "playerId", a.season, c.name AS club,
             string_agg(b.display_name, ', ' ORDER BY b.display_name) AS others
        FROM caps a JOIN caps b ON b.season = a.season AND b.club_id = a.club_id AND b.player_id <> a.player_id
        JOIN clubs c ON c.id = a.club_id
       GROUP BY a.player_id, a.season, c.name`,
    sql<{ database: string; captaincies: string; maxSeason: number; draftTotal: string; draftLinked: string; matchEvents: string; heights: string; players: string; dobs: string; fatherSon: string; siblings: string; afterSiren: string }[]>`
      SELECT current_database() AS "database",
             (SELECT count(*) FROM captaincies) AS "captaincies",
             (SELECT max(season) FROM matches)::int AS "maxSeason",
             (SELECT count(*) FROM draft_picks) AS "draftTotal",
             (SELECT count(*) FROM draft_picks WHERE link_status_value IN ('unique', 'resolved')) AS "draftLinked",
             (SELECT count(*) FROM matches WHERE match_event IS NOT NULL) AS "matchEvents",
             (SELECT count(*) FROM players WHERE height_cm IS NOT NULL) AS "heights",
             (SELECT count(*) FROM players) AS "players",
             (SELECT count(*) FROM players WHERE dob IS NOT NULL) AS "dobs",
             (SELECT count(*) FROM father_son_selections WHERE father_player_id IS NOT NULL) AS "fatherSon",
             (SELECT count(*) FROM player_relationships WHERE relationship = 'sibling' AND person_a_player_id IS NOT NULL AND person_b_player_id IS NOT NULL) AS "siblings",
             (SELECT count(*) FROM after_siren_kicks WHERE player_id IS NOT NULL) AS "afterSiren"`,
    // Every trusted-linked draft row, for the §6.3 triage of draft-criterion findings.
    sql<{ playerId: number; draftYear: number; draftKind: string | null; pickNumber: number | null; club: string | null }[]>`
      SELECT dp.player_id AS "playerId", dp.draft_year::int AS "draftYear", dp.draft_kind AS "draftKind",
             dp.pick_number::int AS "pickNumber", c.name AS club
        FROM draft_picks dp LEFT JOIN clubs c ON c.id = dp.club_id
       WHERE dp.link_status_value IN ('unique', 'resolved') AND dp.player_id IS NOT NULL`,
  ]);
  for (const r of draftRows) {
    const l = linkedDraftRows.get(r.playerId) ?? [];
    l.push({ draftYear: r.draftYear, draftKind: r.draftKind, pickNumber: r.pickNumber, club: r.club });
    linkedDraftRows.set(r.playerId, l);
  }
  // A dataset counts as present when at least half of it is usable. Every
  // current database links 5 of 6,810 draft picks (the tracked human decisions;
  // the legacy auto-linker was retired and AFLDB-ISSUE-164 D-9 suspends
  // unattended draft linking -- AFLDB-ISSUE-221), so the draft builders are a
  // dataset gap until that population exists.
  gaps = {
    maxSeason: probe.maxSeason,
    registerSeason: playerRegisterHorizon(players),
    draftLinks: SCORE_DRAFT || Number(probe.draftLinked) * 2 >= Number(probe.draftTotal),
    matchEvents: Number(probe.matchEvents) > 0,
    heights: Number(probe.heights) > 0,
    // ISSUE-118 Stage D1: fitzRoy alone dates ~6% of players (855); the birth-dates
    // rebuild stage takes it to ~99.9%. Half is the same threshold as draft links.
    dobs: Number(probe.dobs) * 2 >= Number(probe.players),
    // ISSUE-118 Stage E2: the coaches rebuild stage loads every AFL Tables coach page.
    coaches: coaches.length > 0,
    // ISSUE-118 §23.29: the father-son rebuild stage loads the tracked list (123 linked fathers).
    fatherSon: Number(probe.fatherSon) > 0,
    // ISSUE-118 §23.31: the siblings rebuild stage loads the tracked football-families export.
    siblings: Number(probe.siblings) > 0,
    // ISSUE-118 §23.35: the after-siren load carries the tracked Wikipedia after-the-siren artefact.
    afterSiren: Number(probe.afterSiren) > 0,
  };
  scope = {
    database: probe.database, maxSeason: probe.maxSeason, registerSeason: gaps.registerSeason,
    draftPicks: Number(probe.draftTotal), draftPicksLinked: Number(probe.draftLinked), captaincies: Number(probe.captaincies),
    matchesWithEvent: Number(probe.matchEvents), players: Number(probe.players), playersWithDob: Number(probe.dobs),
    playersWithHeight: Number(probe.heights), fatherSon: Number(probe.fatherSon), siblings: Number(probe.siblings),
    afterSiren: Number(probe.afterSiren), diagnostic: DIAGNOSTIC, scoreDraft: SCORE_DRAFT, gaps,
  };
  if (SCORE_DRAFT) {
    console.log(`[gridley-corpus] AFLDB_GRIDLEY_SCORE_DRAFT=1: draft criteria are scored `
      + `regardless of the draftLinks probe (measured ${probe.draftLinked}/${probe.draftTotal} `
      + 'linked). This is NOT an acceptance run.');
  }
  for (const p of players) finalSeasons.set(p.id, p.finalSeason);
  for (const h of hof) if (h.inductedYear !== null) hallOfFameYears.set(h.playerId, h.inductedYear);
  for (const e of evidence) {
    const l = heightEvidence.get(e.playerId) ?? []; l.push({ source: e.source, height: e.height }); heightEvidence.set(e.playerId, l);
  }
  const byProfile = new Map(profiles.map((r) => [r.profile, r]));
  for (const profile of profiles) afltablesProfiles.set(profile.playerId, profile.profile);
  for (const adj of loadHeightAdjudications()) {
    const row = byProfile.get(adj.afltablesProfile);
    if (!row) continue; // this database has no afltables identity for the profile: nothing to adjudicate
    heightAdjudications.set(row.playerId, { ...adj, stale: adjudicationStaleness(adj, row.height, heightEvidence.get(row.playerId) ?? []) });
  }
  for (const outcome of loadRookieRelistingOutcomes()) {
    const row = byProfile.get(outcome.afltablesProfile);
    if (!row) continue; // this database has no afltables identity for the profile: nothing to classify
    rookieOutcomes.set(row.playerId, outcome);
  }
  for (const r of coCaptains) {
    coCaptaincy.set(r.playerId, `${coCaptaincy.get(r.playerId) ? `${coCaptaincy.get(r.playerId)}; ` : ''}co-captain of ${r.club} ${r.season} with ${r.others} (all played and won the Grand Final)`);
  }
  const brothers = await sql<{ playerId: number; other: string; record: string; evidence: string }[]>`
    SELECT x.player_id AS "playerId", x.other, r.source_record_id AS record, r.evidence
      FROM player_relationships r
      JOIN LATERAL (VALUES (r.person_a_player_id, r.person_b_name), (r.person_b_player_id, r.person_a_name)) AS x(player_id, other) ON TRUE
     WHERE r.relationship = 'sibling' AND r.relationship_label IN ('brothers', 'twin brothers')
       AND r.person_a_player_id IS NOT NULL AND r.person_b_player_id IS NOT NULL
  `;
  for (const r of brothers) {
    brotherEvidence.set(r.playerId, `${brotherEvidence.get(r.playerId) ? `${brotherEvidence.get(r.playerId)}; ` : ''}${r.other} (${r.record}: ${r.evidence})`);
  }
  const lookups: GridleyLookups = {
    clubs: Object.fromEntries(clubs.map((c) => [c.slug, c.id])),
    venues: Object.fromEntries(venues.map((v) => [v.name, v.id])),
    awards: Object.fromEntries(awards.map((a) => [a.slug, a.id])),
    resolvePlayer: buildResolver(players, unresolvedLog, gapLog, probe.maxSeason),
    resolveCoach: buildCoachResolver(coaches, unresolvedLog, gapLog),
  };

  for (const b of boards) {
    for (const item of [...b.rows, ...b.cols]) {
      const existing = criteria.get(item.id);
      if (existing) {
        existing.occurrences++;
        continue;
      }
      const mapping = mapGridleyCriterion(item, lookups);
      criteria.set(item.id, { id: item.id, item, mapping, occurrences: 1, set: null, elapsedMs: null, error: null });
      if (mapping.status === 'mapped') {
        if ((!gaps.draftLinks && DRAFT_BUILDERS.has(mapping.axis.builder))
          || (!gaps.matchEvents && MATCH_EVENT_BUILDERS.has(mapping.axis.builder))
          || (!gaps.heights && HEIGHT_BUILDERS.has(mapping.axis.builder))
          || (!gaps.dobs && DOB_BUILDERS.has(mapping.axis.builder))
          || (!gaps.coaches && COACH_BUILDERS.has(mapping.axis.builder))
          || (!gaps.fatherSon && FATHER_SON_BUILDERS.has(mapping.axis.builder))
          || (!gaps.siblings && SIBLING_BUILDERS.has(mapping.axis.builder))
          || (!gaps.afterSiren && AFTER_SIREN_BUILDERS.has(mapping.axis.builder))) gappedCriteria.add(item.id);
      } else if (mapping.status === 'unresolved' && gapLog.some((g) => g.startsWith(`${item.id}:`))) {
        gappedCriteria.add(item.id);
      }
      if (mapping.status === 'mapped' && mapping.axis.params.player) {
        const m = /-(?:teammate|gf-opp)-(\d+)$/.exec(item.id);
        if (m) bridge.set(Number(m[1]), Number(mapping.axis.params.player));
      }
    }
  }

  // AFLDB-ISSUE-225 §19 (D4/D5/D10). The D10 guard reads Gridley's own key for the bridged players;
  // the teammate count and the adjudication evidence read this database.
  criterionListing = buildCriterionListingIndex(boards, answers, new Set(bridge.keys()));
  const adjudications = loadGridleyKnownAnswerAdjudications().map((adj) => ({ adj, playerId: byProfile.get(adj.afltablesProfile)?.playerId ?? null }));
  const adjudicatedIds = [...new Set(adjudications.flatMap((a) => (a.playerId === null ? [] : [a.playerId])))];
  const [teammateCounts, organizationGames, trustedCaptaincies] = await Promise.all([
    sql<{ playerId: number; teammates: number }[]>`
      SELECT pcs.player_id AS "playerId", count(DISTINCT o.player_id)::int AS teammates
        FROM player_club_season_stats pcs
        JOIN player_club_season_stats o ON o.season = pcs.season AND o.club_id = pcs.club_id AND o.player_id <> pcs.player_id
       WHERE pcs.player_id = ANY(${[...new Set(bridge.values())]}::int[])
       GROUP BY pcs.player_id`,
    // Games per merged organization: the fold games_at_one_club_min_incl_merged and
    // games_at_multiple_clubs_min_incl_merged apply (grid-solver.ts mergedOrgExpr).
    sql<{ playerId: number; slug: string; games: number }[]>`
      SELECT pc.player_id AS "playerId", o.slug, sum(pc.games)::int AS games
        FROM player_clubs pc JOIN clubs cl ON cl.id = pc.club_id
        JOIN club_organizations o ON o.id = COALESCE((SELECT r.to_organization_id FROM club_organization_relations r
                                                       WHERE r.from_organization_id = cl.organization_id AND r.relation = 'merged_into'), cl.organization_id)
       WHERE pc.player_id = ANY(${adjudicatedIds}::int[])
       GROUP BY pc.player_id, o.slug`,
    // Every trusted captaincies row: the rows club_captain_any reads.
    sql<{ playerId: number; club: string; season: number }[]>`
      SELECT cp.player_id AS "playerId", c.name AS club, cp.season::int AS season
        FROM captaincies cp JOIN clubs c ON c.id = cp.club_id
       WHERE cp.player_id = ANY(${adjudicatedIds}::int[]) AND cp.link_status_value IN ('unique', 'resolved')`,
  ]);
  for (const r of teammateCounts) playedTeammates.set(r.playerId, r.teammates);
  for (const { adj, playerId } of adjudications) {
    if (playerId === null) {
      // No afltables identity for the profile on this database: the record can apply to nobody (fail closed).
      knownAnswerStatus.push(`${adj.afltablesProfile} ${adj.gridleyCriterion}/${adj.direction}: no afltables identity on this database`);
      continue;
    }
    const stale = knownAnswerEvidenceStaleness(adj, {
      organizationGames: organizationGames.filter((r) => r.playerId === playerId),
      trustedCaptaincies: trustedCaptaincies.filter((r) => r.playerId === playerId),
    });
    knownAnswerRecords.set(playerId, [...(knownAnswerRecords.get(playerId) ?? []), { ...adj, stale }]);
    knownAnswerStatus.push(`${adj.afltablesProfile} ${adj.gridleyCriterion}/${adj.direction} -> afldb ${playerId}: ${stale === null ? 'current' : `STALE: ${stale}`}`);
  }
  console.log(`[gridley-corpus] known-answer adjudications (AFLDB-ISSUE-225):\n${knownAnswerStatus.join('\n')}`);

  // One set per distinct mapped criterion, through the production compiler.
  for (const rec of criteria.values()) {
    if (rec.mapping.status !== 'mapped') continue;
    const started = performance.now();
    try {
      rec.set = await eligibleSet(rec.mapping.axis);
    } catch (err) {
      rec.error = `${isTimeout(err) ? 'timeout' : 'query failure'}: ${(err as Error).message}`;
    }
    rec.elapsedMs = performance.now() - started;
  }
}, 900_000);

describe('Gridley corpus -- criteria', () => {
  it('names every dataset this database lacks, and nothing else is empty or unresolved', () => {
    console.log(`[gridley-corpus] dataset gaps on this database: ${JSON.stringify(gaps)}; gapped criteria: ${[...gappedCriteria].sort().join(', ') || 'none'}`);
    expect(unresolvedLog).toEqual([]);
    const unresolved = [...criteria.values()].filter((r) => (r.mapping.status === 'unresolved' && !gappedCriteria.has(r.id)) || r.mapping.status === 'unrecognised');
    expect(unresolved.map((r) => `${r.id}: ${describeAxis(r.mapping)} ${'reason' in r.mapping ? r.mapping.reason : ''}`)).toEqual([]);
    // Every empty eligible set must be explained by a probed gap.
    const empty = [...criteria.values()].filter((r) => r.set !== null && r.set.size === 0 && !gappedCriteria.has(r.id));
    expect(empty.map((r) => `${r.id} [${r.occurrences}] -> ${describeAxis(r.mapping)}`)).toEqual([]);
    // And a probed gap must actually be a gap here: on a complete database the list is empty.
    if (gaps.draftLinks && gaps.matchEvents && gaps.heights && gaps.dobs && gaps.coaches && gaps.fatherSon && gaps.siblings && gaps.afterSiren && gaps.maxSeason >= 2026 && gaps.registerSeason >= 2026) expect([...gappedCriteria]).toEqual([]);
  });

  it('leaves unsupported exactly the §23.36 accepted deferrals -- no more, no fewer', () => {
    // The unsupported set comes from the mapping (src/search/gridley-compat.ts
    // `absent(...)`), not from probing this database, so this holds in both modes.
    // ISSUE-118 §23.36: the residual unsupported set is a formally accepted list of
    // deferrals, not zero. A criterion outside ACCEPTED_UNSUPPORTED (a new gap) fails
    // here; so does an ACCEPTED_UNSUPPORTED id that is no longer unsupported (a spent
    // entry that should be removed from the list) -- the same drift guard
    // fk-indexes.test.ts uses.
    const unsupportedRecords = [...criteria.values()].filter((r) => r.mapping.status === 'unsupported')
      .sort((a, b) => b.occurrences - a.occurrences || a.id.localeCompare(b.id));
    console.log(`[gridley-corpus] unsupported valid criteria: ${unsupportedRecords.length}\n`
      + unsupportedRecords.map((r) => `${r.id} [${r.occurrences}]: ${'reason' in r.mapping ? r.mapping.reason : ''}`).join('\n'));
    expect([...new Set(unsupportedRecords.map((r) => r.id))].sort()).toEqual(ACCEPTED_UNSUPPORTED);
  });

  it('has no probed dataset gap, unless run in diagnostic mode', () => {
    if (DIAGNOSTIC) {
      console.log('[gridley-corpus] AFLDB_GRIDLEY_DIAGNOSTIC=1: unsupported criteria and dataset gaps are counted, not failed. This is NOT an acceptance run.');
      return;
    }
    // Strict mode only: a database that carries every ISSUE-118 dataset AND whose player
    // register reaches season 2026 has nothing here. The repository-standard afldb_test
    // baseline registers players to 2025 (it may still hold 2026 matches), so this fails
    // strict on 2026-debutant teammate refs; the acceptance proof is the diagnostic corpus run.
    expect([...gappedCriteria].sort()).toEqual([]);
  });

  it('bridges the Gridley player ids the corpus embeds', () => {
    // 403 criteria embed a Gridley player id (401 teammate ids + 2 Grand Final
    // opponents who also appear as teammates: 401 distinct players), less any
    // 2026 debutant this database does not yet hold.
    const gappedBridges = [...gappedCriteria].filter((id) => /-(?:teammate|gf-opp)-\d+$/.test(id)).length;
    expect(bridge.size + gappedBridges).toBe(401);
    expect(bridge.size).toBeGreaterThanOrEqual(395);
  });

  it('compiles and answers every mapped criterion without error or timeout', () => {
    const failed = [...criteria.values()].filter((r) => r.error !== null);
    expect(failed.map((r) => `${r.id} -> ${describeAxis(r.mapping)}: ${r.error}`)).toEqual([]);
  });

  it('flags every criterion whose full eligible set takes over one second and fails any over four', () => {
    const slow = [...criteria.values()].filter((r) => (r.elapsedMs ?? 0) > 1000)
      .sort((a, b) => (b.elapsedMs ?? 0) - (a.elapsedMs ?? 0))
      .map((r) => `${r.id} -> ${describeAxis(r.mapping)}: ${Math.round(r.elapsedMs ?? 0)} ms (${r.set?.size ?? '?'} players)`);
    console.log(`[gridley-corpus] criteria over 1 s: ${slow.length}\n${slow.join('\n')}`);
    // 4 s is the ISSUE-076 safety margin under the 5 s statement timeout.
    expect([...criteria.values()].filter((r) => (r.elapsedMs ?? 0) > 4000).map((r) => r.id)).toEqual([]);
  });
});

describe('Gridley corpus -- every cell through solveCellSummary', () => {
  it.each(boards.map((b) => [b.board, b] as const))('board #%i', async (_n, board) => {
    const key = answers[String(board.board)];
    await Promise.all(board.rows.flatMap((rowItem, r) => board.cols.map(async (colItem, c) => {
      const cell = `${r}-${c}`;
      const rowRec = criteria.get(rowItem.id)!;
      const colRec = criteria.get(colItem.id)!;
      const base = { board: board.board, cell, row: rowItem.id, col: colItem.id, rowAxis: describeAxis(rowRec.mapping), colAxis: describeAxis(colRec.mapping) };
      const gridleyIds = key[r][c];
      const membership = { expectedGridleyIds: gridleyIds, actualAfldbIds: null as number[] | null };
      memberships.set(`${board.board}:${cell}`, membership);

      if (rowRec.mapping.status === 'unsupported' || colRec.mapping.status === 'unsupported') {
        const reason = [rowRec, colRec].filter((x) => x.mapping.status === 'unsupported')
          .map((x) => `${x.id}: ${(x.mapping as { reason: string }).reason}`).join('; ');
        findings.push({ ...base, category: 'unsupported', detail: reason });
        return;
      }
      if (gappedCriteria.has(rowItem.id) || gappedCriteria.has(colItem.id)) {
        findings.push({ ...base, category: 'dataset gap', detail: [rowItem.id, colItem.id].filter((id) => gappedCriteria.has(id)).join(', ') });
        return;
      }
      for (const rec of [rowRec, colRec]) {
        if (rec.mapping.status === 'unrecognised' || rec.mapping.status === 'unresolved') {
          findings.push({ ...base, category: 'parse', detail: rec.mapping.reason });
          return;
        }
      }
      if (rowRec.error || colRec.error) {
        findings.push({ ...base, category: (rowRec.error ?? colRec.error)!.startsWith('timeout') ? 'timeout' : 'query failure', detail: rowRec.error ?? colRec.error ?? '' });
        return;
      }

      // A freebie on one axis means the cell is the other axis alone.
      const axes: GridAxisState[] = [];
      const sets: Set<number>[] = [];
      for (const rec of [rowRec, colRec]) {
        if (rec.mapping.status === 'mapped') {
          axes.push(rec.mapping.axis);
          sets.push(rec.set!);
        }
      }
      let expected: Set<number>;
      if (sets.length === 2) {
        const [a, b] = sets[0].size <= sets[1].size ? sets : [sets[1], sets[0]];
        expected = new Set([...a].filter((id) => b.has(id)));
      } else if (sets.length === 1) {
        expected = sets[0];
      } else {
        // Two freebies never occur in the corpus; a board built of them would be "every player".
        findings.push({ ...base, category: 'parse', detail: 'both axes are freebies' });
        return;
      }

      membership.actualAfldbIds = [...expected].sort((a, b) => a - b);
      // IDs use the AFLDB namespace; the report preserves Gridley IDs separately.
      // The production call. For a freebie cell the other axis is paired
      // with itself, which the AND-fold makes a no-op.
      const started = performance.now();
      let summary;
      try {
        summary = await solveCellSummary(axes[0], axes[1] ?? axes[0], 'games_asc');
      } catch (err) {
        findings.push({ ...base, category: isTimeout(err) ? 'timeout' : 'query failure', detail: (err as Error).message });
        return;
      }
      const ms = performance.now() - started;
      cellStats.push({ board: board.board, cell, gridley: gridleyIds.length, afldb: summary.eligible, ms });

      if (summary.eligible !== expected.size) {
        findings.push({ ...base, category: 'count mismatch', detail: `solveCellSummary eligible=${summary.eligible} but criterion-set intersection=${expected.size}` });
      }
      const boardYear = Number(board.date.slice(0, 4));
      const partial = [rowRec, colRec].some((x) => x.mapping.status === 'mapped' && (x.mapping.note ?? '').startsWith('captaincies'));
      if (summary.eligible === 0) {
        if (partial) {
          findings.push({ ...base, category: 'partial dataset', detail: `Gridley lists ${gridleyIds.length} answers; ${INFORMATIONAL['partial dataset']}` });
        } else if (boardYear > gaps.maxSeason) {
          findings.push({ ...base, category: 'dataset gap', detail: `Gridley lists ${gridleyIds.length} answers on a ${boardYear} board; this database ends at season ${gaps.maxSeason}` });
        } else {
          findings.push({ ...base, category: 'empty answer', detail: `Gridley lists ${gridleyIds.length} answers; AFLDB returns none` });
        }
      }
      // Known answers, both directions, over the bridged players. Gridley's
      // key is frozen at the board's date, so only a player whose career had
      // ended before that year is a fair comparison for today's AFLDB.
      const gridleySet = new Set(gridleyIds);
      const axisItems = [rowItem, colItem];
      const axisBuilders = [rowRec, colRec].map((x) => (x.mapping.status === 'mapped' ? x.mapping.axis.builder : ''));
      for (const [gid, afldbId] of bridge) {
        const inGridley = gridleySet.has(gid);
        const inAfldb = expected.has(afldbId);
        if (inGridley === inAfldb) continue;
        // Which mapped axis lacks the player (a freebie axis has no set and can lack nobody).
        const mappedIdx = [rowRec, colRec].map((x, i) => (x.mapping.status === 'mapped' ? i : -1)).filter((i) => i >= 0);
        const lackingIdx = !inAfldb ? mappedIdx.filter((i, n) => !sets[n].has(afldbId)) : [];
        const lacking = lackingIdx.map((i) => axisItems[i].id).join('+');
        let detail = `gridley player ${gid} = afldb ${afldbId}: Gridley ${inGridley ? 'lists' : 'omits'}, AFLDB ${inAfldb ? 'lists' : 'omits'}${lacking ? ` (missing from ${lacking})` : ''}`;
        const finalSeason = finalSeasons.get(afldbId) ?? null;
        const inductedAfterBoard = axisBuilders.includes('hall_of_fame_player') && (hallOfFameYears.get(afldbId) ?? 0) >= boardYear;
        // AFLDB-ISSUE-225 §19 (D4/D5): both rules are pure (tests/gridley-corpus-support.ts) and
        // read only where the chain below reaches them, after `time of board`.
        const ti = axisBuilders.indexOf('career_teammates_min');
        const teammateMapping = ti >= 0 ? [rowRec, colRec][ti].mapping : null;
        const teammateRule = teammateMapping?.status === 'mapped'
          ? teammateListMembership({
            inGridley, inAfldb, lackingBuilders: lackingIdx.map((i) => axisBuilders[i]), finalSeason,
            threshold: Number(teammateMapping.axis.params.x), playedTeammates: playedTeammates.get(afldbId) ?? 0,
          })
          : null;
        const adjudicationRecords = knownAnswerRecords.get(afldbId);
        const keyAdjudication = adjudicationRecords
          ? knownAnswerAdjudication({
            records: adjudicationRecords, axisCriteria: axisItems.map((x) => x.id), lackingCriteria: lackingIdx.map((i) => axisItems[i].id),
            inGridley, inAfldb, gridleyListsElsewhere: (criterion) => criterionListedElsewhere(criterionListing, gid, criterion, board.board, cell),
          })
          : null;
        // V2-GAP-029: a traded cell whose qualifying trade post-dates the board (tests/gridley-corpus-support.ts).
        const tradedIdx = axisBuilders.indexOf('traded_min_times');
        const tradedMapping = tradedIdx >= 0 ? [rowRec, colRec][tradedIdx].mapping : null;
        const tradeDated = tradedMapping?.status === 'mapped'
          ? tradesAfterBoard({
            board: board.board, cell, row: rowItem.id, col: colItem.id,
            profile: afltablesProfiles.get(afldbId) ?? '', gridleyPlayerId: gid,
            boardDate: board.date, rows: linkedDraftRows.get(afldbId) ?? [], threshold: Number(tradedMapping.axis.params.times), inGridley, inAfldb,
          })
          : null;
        let category: CellFinding['category'] = 'incorrect known answer';
        if (partial) category = 'partial dataset';
        else if (tradeDated !== null && !(finalSeason === null || finalSeason >= boardYear || boardYear > gaps.maxSeason || inductedAfterBoard)) {
          findings.push({ ...base, category: 'time of board', detail: `${detail}; ${tradeDated}` });
          continue;
        }
        else if (finalSeason === null || finalSeason >= boardYear || boardYear > gaps.maxSeason || inductedAfterBoard) category = 'time of board';
        // ISSUE-118 Stage E2: coached_by is the same shape. Gridley's "has played on a
        // team coached by X" counts a player listed by the club in a season X coached a
        // match for it (Heppell and Daniher under Goodwin's one 2013 Essendon game, which
        // neither played in); AFLDB's coached_by is a match the player played while X was
        // that club's coach for that exact match.
        else if (inGridley && lackingIdx.length > 0 && lackingIdx.every((i) => LIST_MEMBERSHIP_LACKING_BUILDER.test(axisBuilders[i]))) category = 'list membership';
        // AFLDB-ISSUE-225 §19.1, operator decision D5: the teammates semantic contract. Gridley
        // lists, AFLDB omits, career_teammates_min is the ONLY lacking axis, and the career reaches
        // the list era (2001+). The played-teammate count is in the detail. Never the reverse
        // direction, never a mixed lacking set, never a player exception.
        else if (teammateRule !== null) {
          findings.push({ ...base, category: 'adjudicated key disagreement', detail: `${detail}; ${teammateRule}` });
          continue;
        }
        // A club-count criterion in either direction: Gridley's own text counts a
        // trade-period move to a club the player never played for.
        else if (axisBuilders.some((b) => CLUB_COUNT_BUILDER.test(b))) category = 'list membership';
        // ISSUE-118 §23.23. A premiership-captain cell where AFLDB lists a co-captain Gridley
        // omits. Gridley's key names one premiership captain per flag (the tracked captain
        // lists carry the same single designation as a note); AFLDB's canonical captaincies
        // record every appointed captain, and the compile requires the player to have played
        // in and won the Grand Final. Classified from AFLDB's own co-captaincy evidence, never
        // from Gridley's answer: a definitional disagreement, reported, not failed.
        else if (category === 'incorrect known answer' && axisBuilders.includes('premiership_captain')
                 && inAfldb && !inGridley && coCaptaincy.has(afldbId)) {
          findings.push({ ...base, category: 'external source disagreement', detail: `${detail}; ${coCaptaincy.get(afldbId)}` });
          continue;
        }
        // ISSUE-118 §23.31. A brother cell. Gridley lists a player AFLDB omits: the canonical
        // sibling sources carry no brothers row for him -- a SOURCE COVERAGE GAP (unknown,
        // never "no brother"), counted and named, open until an evidenced pair is admitted.
        // AFLDB lists a player Gridley omits: AFLDB's answer rests on a cited brothers row,
        // named here -- a disagreement with the external key, reported, not failed.
        else if (category === 'incorrect known answer' && axisBuilders.includes('has_brother')
                 && ((!inAfldb && lackingIdx.includes(axisBuilders.indexOf('has_brother'))) || (inAfldb && !inGridley && brotherEvidence.has(afldbId)))) {
          if (!inAfldb) {
            const siblingEvidence = { ...base, profile: afltablesProfiles.get(afldbId) ?? '',
              gridleyPlayerId: gid, inGridley, inAfldb, lackingBuilders: lackingIdx.map((i) => axisBuilders[i]) };
            const disagreement = siblingCriterionDisagreement(siblingEvidence);
            findings.push({ ...base, category: disagreement ? 'criterion disagreement' : 'source coverage gap',
              ...(disagreement ? { siblingEvidence } : {}),
              detail: `${detail}; ${disagreement ?? 'no canonical brothers row links him to a VFL/AFL player'}` });
          } else {
            findings.push({ ...base, category: 'external source disagreement', detail: `${detail}; canonical brothers row: ${brotherEvidence.get(afldbId)}` });
          }
          continue;
        }
        // AFLDB-ISSUE-225 §19.2, operator decisions D4/D6. A tracked known-answer adjudication
        // for this player, criterion and direction (and, for a self-inconsistent key, the
        // criterion-pair guard). Reported, never failed -- unless the AFLDB fact it was decided on
        // has changed: then the record is STALE and the cell stays `incorrect known answer`.
        else if (category === 'incorrect known answer' && keyAdjudication !== null) {
          findings.push({
            ...base, category: keyAdjudication.outcome === 'adjudicated' ? 'adjudicated key disagreement' : 'incorrect known answer',
            detail: `${detail}; ${keyAdjudication.detail}`,
          });
          continue;
        }
        // ISSUE-118 §23.19. A height cell: Gridley's height source differs from the AFL
        // Tables register. Classify from the independent evidence AFLDB holds for the
        // player, never from Gridley's answer: corroborated on AFLDB's side of the bound
        // and unsupported on Gridley's -> external source disagreement (reported);
        // otherwise a source conflict that stays open.
        else if (category === 'incorrect known answer') {
          const hi = axisBuilders.findIndex((b) => b.startsWith('height_'));
          const heightIsTheDifference = hi >= 0 && (inAfldb || lackingIdx.includes(hi));
          if (heightIsTheDifference) {
            const m = [rowRec, colRec][hi].mapping;
            const cm = m.status === 'mapped' ? Number(m.axis.params.cm) : NaN;
            const satisfies = (h: number) => (axisBuilders[hi] === 'height_min' ? h >= cm : h <= cm);
            const independent = heightEvidence.get(afldbId) ?? [];
            const onAfldbSide = independent.filter((e) => satisfies(e.height) === inAfldb);
            const onGridleySide = independent.filter((e) => satisfies(e.height) === inGridley);
            const list = (l: { source: string; height: number }[]) => l.map((e) => `${e.source} ${e.height}`).join(', ');
            const adj = heightAdjudications.get(afldbId);
            if (independent.length > 0 && onGridleySide.length === 0) {
              findings.push({ ...base, category: 'external source disagreement', detail: `${detail}; independent sources on AFLDB's side: ${list(onAfldbSide)}` });
            } else if (adj && adj.stale === null) {
              findings.push({ ...base, category: 'adjudicated source conflict', detail: `${detail}; ${adj.decision} (${adj.decidedOn}, ${adj.reference}): AFL Tables ${adj.afltablesCm} against ${adj.competingEvidence}` });
            } else if (adj) {
              findings.push({ ...base, category: 'source conflict', detail: `${detail}; adjudication of ${adj.decidedOn} is STALE: ${adj.stale}` });
            } else {
              findings.push({ ...base, category: 'source conflict', detail: `${detail}; ${independent.length === 0 ? 'no independent height source' : `independent sources on Gridley's side: ${list(onGridleySide)}${onAfldbSide.length ? `; on AFLDB's side: ${list(onAfldbSide)}` : ''}`}` });
            }
            continue;
          }
        }
        // AFLDB-ISSUE-222 §6.3 item 4. A draft-criterion disagreement on a bridged player:
        // append the triage from AFLDB's own linked draft rows (tests/gridley-corpus-support.ts).
        // Evidence only -- the category stays `incorrect known answer` until an operator
        // decision records the cause (linkage / builder semantics / Gridley's key / source gap).
        // The one decided cause (§11.19.12 D1, approved narrowly): a national-pick cell where
        // Gridley lists a linked player whose only pick inside the range is a non-national
        // selection is Gridley's own key -> `external source disagreement`, the row named.
        if (category === 'incorrect known answer') {
          const di = axisBuilders.findIndex((b) => DRAFT_BUILDERS.has(b));
          if (di >= 0 && (inAfldb || lackingIdx.includes(di))) {
            const m = [rowRec, colRec][di].mapping;
            if (m.status === 'mapped') {
              const rows = linkedDraftRows.get(afldbId) ?? [];
              const keyDisagreement = inGridley && !inAfldb && lackingIdx.includes(di) ? nationalPickKeyDisagreement(rows, m.axis) : null;
              if (keyDisagreement !== null) {
                findings.push({ ...base, category: 'external source disagreement', detail: `${detail}; ${keyDisagreement}` });
                continue;
              }
              // AFLDB-ISSUE-222 §11.19.12/§11.19.13, operator decision D2: the same direction as
              // D1 (Gridley lists, AFLDB omits, this draft axis is the lacking axis), but for a
              // `pickrookie` cell on one of the exact players an independent source confirmed.
              const sourceGap = inGridley && !inAfldb && lackingIdx.includes(di)
                ? rookieSourceCoverageGap(rows, m.axis, rookieOutcomes.get(afldbId)) : null;
              if (sourceGap !== null) {
                findings.push({ ...base, category: 'source coverage gap', detail: `${detail}; ${sourceGap}` });
                continue;
              }
              const t = triageDraftFinding(rows, m.axis);
              detail = `${detail}; draft triage [${t.cause}]: ${t.evidence}`;
            }
          }
        }
        findings.push({ ...base, category, detail });
      }
    })));
  }, 120_000);

  it('writes the run report and has no failing cells beyond the accepted ISSUE-373 residual', () => {
    const byCategory = new Map<string, number>();
    for (const f of findings) byCategory.set(f.category, (byCategory.get(f.category) ?? 0) + 1);
    const slowCells = cellStats.filter((s) => s.ms > 1000).sort((a, b) => b.ms - a.ms);
    const report = {
      scope,
      releaseOutcomes: gridleyPolicyResults(findings.filter((f) => !Object.hasOwn(INFORMATIONAL, f.category)), deferralPolicy),
      residualMemberships: [...new Set(findings.filter((f) => !Object.hasOwn(INFORMATIONAL, f.category)).map((f) => `${f.board}:${f.cell}`))]
        .sort().map((key) => ({ key, ...memberships.get(key) })),
      boards: boards.length,
      cells: boards.length * 9,
      solvedCells: cellStats.length,
      findingsByCategory: Object.fromEntries(byCategory),
      knownAnswerAdjudications: knownAnswerStatus,
      slowCells: slowCells.slice(0, 50),
      criteria: [...criteria.values()].map((r) => ({
        id: r.id, occurrences: r.occurrences, status: r.mapping.status, axis: describeAxis(r.mapping),
        players: r.set?.size ?? null, ms: r.elapsedMs === null ? null : Math.round(r.elapsedMs), error: r.error,
      })),
      cellStats,
      findings,
    };
    const out = process.env.AFLDB_GRIDLEY_REPORT;
    if (out) writeFileSync(join(out), JSON.stringify(report, null, 1));
    console.log(`[gridley-corpus] cells solved ${cellStats.length}/${boards.length * 9}; findings ${JSON.stringify(report.findingsByCategory)}; cells over 1 s: ${slowCells.length}`);
    for (const [category, reason] of Object.entries(INFORMATIONAL)) {
      if (byCategory.has(category)) console.log(`[gridley-corpus]   ${category} (${byCategory.get(category)}): ${reason}`);
    }
    for (const [category, reason] of Object.entries(DATA_GAPS)) {
      if (byCategory.has(category)) console.log(`[gridley-corpus]   ${category} (${byCategory.get(category)}): ${reason}${DIAGNOSTIC ? ' [diagnostic: not failed]' : ' [FAILS: acceptance is zero]'}`);
    }

    if (DIAGNOSTIC) {
      // Diagnostic mode is unchanged and never uses the equality path below: it drops the DATA_GAPS categories, and a
      // reduced set must not be allowed to pass by being compared with the full accepted list.
      const failing = findings.filter((f) => !Object.hasOwn(INFORMATIONAL, f.category) && !(DIAGNOSTIC && Object.hasOwn(DATA_GAPS, f.category)));
      expect(failing.slice(0, 40).map((f) => `#${f.board} ${f.cell} [${f.category}] ${f.row} x ${f.col} :: ${f.rowAxis} x ${f.colAxis} :: ${f.detail}`)).toEqual([]);
      expect(failing).toHaveLength(0);
    } else {
      // AFLDB-ISSUE-373 accepted residual (ISSUE-412 round 2, plan R2-005/R2-006): the strict findings must EQUAL the tracked
      // list of 118 findings over 113 cells (Gridley player in the key); any added, vanished or duplicated finding fails.
      // The list is read, never written (tests/gridley-accepted-residual.ts, sha256 pinned). Tier P only: tier S gives 183.
      const residual = compareAcceptedResidual(findings.filter((f) => !Object.hasOwn(INFORMATIONAL, f.category)), loadAcceptedResidual());
      expect(residual.added).toEqual([]);
      expect(residual.removed).toEqual([]);
      expect(residual.findings).toBe(ACCEPTED_RESIDUAL_FINDINGS);
      expect(residual.distinctCells).toBe(ACCEPTED_RESIDUAL_CELLS);
      expect(residual.passed).toBe(true);
    }
    // Over 1 s is flagged in the report; over 4 s (the ISSUE-076 margin) fails.
    expect(slowCells.filter((s) => s.ms > 4000).map((s) => `#${s.board} ${s.cell}: ${Math.round(s.ms)} ms`)).toEqual([]);
  });

  it('conforms to the bounded approved-deferral policy, independently of diagnostic mode', () => {
    const strict = findings.filter((f) => !Object.hasOwn(INFORMATIONAL, f.category));
    const result = gridleyPolicyResults(strict, deferralPolicy);
    expect(result.approvedPolicyConformance.unapprovedDifferences).toEqual([]);
  });
});
