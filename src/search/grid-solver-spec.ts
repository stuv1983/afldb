/**
 * Grid solver specification: a 3x3 board where each cell answers "who
 * satisfies this row's question AND this column's question". Modelled on
 * sports_data_lab's Grid Solver (app_pages/11_Grid_Solver.py,
 * afl/constraints.py); a sibling to the query builder in
 * query-builder-spec.ts, which asks for a column/operator/value instead of a
 * named question.
 *
 * Deliberately not ported: the daily board fetch from an external trivia site,
 * saved grids per account (AFLDB has no regular-user accounts), practice and
 * auto-grid modes, and the obscurity star-rating (a precomputed score with no
 * AFLDB equivalent — see GridOrder for the substitute).
 *
 * The catalogue is 164 builders across 12 categories: the original 107
 * checked against the reference's afl_grid_criteria.md and verified against
 * live data, plus the 22Under22 builder and the 29 that AFLDB-ISSUE-118's
 * Gridley compatibility corpus required (src/search/gridley-compat.ts maps
 * every stored Gridley criterion onto this catalogue), then the later
 * additions each recorded beside the builders themselves -- height and age
 * on debut, the two coaching builders, the father-son pair, has_brother,
 * after_siren_winner, and AFLDB-ISSUE-152 Phase D's six relationship
 * builders. Derbies have no schema definition, but the matchup_* builders
 * sidestep that by taking the two clubs as parameters.
 *
 * Every builder is a fixed, named SQL shape with typed parameters, so unlike
 * the generic query builder nothing here lets a request choose a column or
 * operator. The one exception is the `stat` family (including `statA`/`statB`),
 * checked against GRID_STATS before `sql.unsafe` sees it.
 */

import { decodeUrlState, encodeUrlState } from '@/lib/urlState';

// ------------------------------------------------------------- parameters

export type GridParamKind =
  | 'integer' | 'decimal' | 'season' | 'club' | 'venue' | 'player' | 'stat'
  | 'award' | 'draftType' | 'signingKind' | 'aaPosition' | 'matchEvent' | 'text' | 'coach';

export type GridParamDef = {
  key: string;
  label: string;
  kind: GridParamKind;
};

// ----------------------------------------------------------------- stats
// Every real player_match_stats column, plus goals, each tagged with how
// far it's precomputed:
//  - 'always'      goals -- always recorded, no recorded-games gating.
//  - 'era_limited' the original 7 -- precomputed totals on BOTH
//                  player_career_stats and player_season_stats.
//  - 'live_only'   the other 13 -- no precomputed total anywhere; builders
//                  using these aggregate player_match_stats directly.
// grid-solver.ts's statTotalExpr() branches on this so "X+ of a stat"
// builders use the cheap precomputed column wherever one exists and only
// fall back to a live scan for the 13 stats that have no alternative.

export type StatGrain = 'always' | 'era_limited' | 'live_only';

export const GRID_STATS: Record<string, { key: string; label: string; grain: StatGrain }> = {
  goals: { key: 'goals', label: 'Goals', grain: 'always' },
  behinds: { key: 'behinds', label: 'Behinds', grain: 'era_limited' },
  kicks: { key: 'kicks', label: 'Kicks', grain: 'era_limited' },
  handballs: { key: 'handballs', label: 'Handballs', grain: 'era_limited' },
  disposals: { key: 'disposals', label: 'Disposals', grain: 'era_limited' },
  marks: { key: 'marks', label: 'Marks', grain: 'era_limited' },
  tackles: { key: 'tackles', label: 'Tackles', grain: 'era_limited' },
  hitouts: { key: 'hitouts', label: 'Hitouts', grain: 'era_limited' },
  rebounds: { key: 'rebounds', label: 'Rebound 50s', grain: 'live_only' },
  inside_50s: { key: 'inside_50s', label: 'Inside 50s', grain: 'live_only' },
  clearances: { key: 'clearances', label: 'Clearances', grain: 'live_only' },
  clangers: { key: 'clangers', label: 'Clangers', grain: 'live_only' },
  frees_for: { key: 'frees_for', label: 'Frees for', grain: 'live_only' },
  frees_against: { key: 'frees_against', label: 'Frees against', grain: 'live_only' },
  contested: { key: 'contested', label: 'Contested possessions', grain: 'live_only' },
  uncontested: { key: 'uncontested', label: 'Uncontested possessions', grain: 'live_only' },
  contested_marks: { key: 'contested_marks', label: 'Contested marks', grain: 'live_only' },
  marks_inside_50: { key: 'marks_inside_50', label: 'Marks inside 50', grain: 'live_only' },
  one_percenters: { key: 'one_percenters', label: 'One percenters', grain: 'live_only' },
  bounces: { key: 'bounces', label: 'Bounces', grain: 'live_only' },
  goal_assists: { key: 'goal_assists', label: 'Goal assists', grain: 'live_only' },
} as const;

export type GridStatKey = keyof typeof GRID_STATS;
export const GRID_STAT_KEYS = Object.keys(GRID_STATS) as GridStatKey[];

export function isGridStatKey(value: string): value is GridStatKey {
  return Object.hasOwn(GRID_STATS, value);
}

// ------------------------------------------------- other closed vocabularies
// Small, real, hand-verified sets (queried live without LIMIT to confirm
// completeness) -- hardcoded here rather than DB-driven, the same choice
// already made for GRID_STATS: the whole catalogue is a fixed set of
// named questions, so a fixed set of option lists fits it, and it avoids
// another server round-trip for a dropdown that essentially never changes.

// AFLDB-ISSUE-221. The draft-type question is asked of draft_picks.draft_kind,
// the frozen DraftGuru event-kind enumeration (migration 069,
// data/reference/draftguru-event-kinds.json), NOT of draft_picks.draft_type,
// which is the source's own label and spells the same national draft two
// ways: the 1981/1982/1987 pages carry no Draft column, so those 113 rows are
// ('National Draft', 'national') while every other national row is
// ('National', 'national'). Offering the raw labels split one draft into two
// dropdown entries and made "National" silently miss three drafts. The
// values here are the ten kinds, verbatim; the labels are for the form.
// AFLDB-ISSUE-379 C1 (owner, 6 Dec 2026): pre_draft and post_draft are
// signings, not draft selections, so their options say "signing". Chosen
// explicitly they still answer exactly as before; the generic "drafted"
// clues leave them out (DRAFTED_KINDS, D-379-2).
export const GRID_DRAFT_TYPES: { value: string; label: string }[] = [
  { value: 'national', label: 'National Draft' },
  { value: 'rookie', label: 'Rookie Draft' },
  { value: 'preseason', label: 'Pre-Season Draft' },
  { value: 'pre_draft', label: 'Pre-draft signing' },
  { value: 'midseason', label: 'Mid-Season Draft' },
  { value: 'post_draft', label: 'Post-draft signing' },
  { value: 'trade', label: 'Trade' },
  { value: 'free_agency', label: 'Free Agency' },
  { value: 'mini_draft', label: 'Mini-Draft' },
  { value: 'training_squad_selection', label: 'Training Squad Selection' },
];

/**
 * The raw draft_type labels the builder accepted before AFLDB-ISSUE-221, so a
 * share link or Gridley rule written against them still means the same
 * thing. Both national spellings resolve to the one kind; the table is the
 * contract's own draft_type -> draft_kind pairs, never a mechanical
 * transform (the contract forbids one: 'Pre-Season' -> 'preseason' but
 * 'Pre-Draft' -> 'pre_draft').
 */
const LEGACY_DRAFT_TYPE_LABELS: Record<string, string> = {
  'National': 'national',
  'National Draft': 'national',
  'Rookie': 'rookie',
  'Trade': 'trade',
  'Pre-Season': 'preseason',
  'Pre-Draft': 'pre_draft',
  'Mid-Season': 'midseason',
  'Post-Draft': 'post_draft',
  'Free Agency': 'free_agency',
  'Mini-Draft': 'mini_draft',
  'Training Squad Selection': 'training_squad_selection',
};

/** The draft_kind a draftType parameter names -- a kind value or a legacy label -- or null when it names neither. */
export function resolveDraftKind(value: string): string | null {
  const trimmed = value.trim();
  if (GRID_DRAFT_TYPES.some((o) => o.value === trimmed)) return trimmed;
  return Object.hasOwn(LEGACY_DRAFT_TYPE_LABELS, trimmed) ? LEGACY_DRAFT_TYPE_LABELS[trimmed] : null;
}

/** The form label for a draftType parameter value; the raw value when it resolves to no kind. */
export function draftTypeLabel(value: string): string {
  const kind = resolveDraftKind(value);
  return GRID_DRAFT_TYPES.find((o) => o.value === kind)?.label ?? value;
}

export const GRID_SIGNING_KINDS = [
  'Academy', 'Foundation', 'Father-Son', 'Zone', 'International', 'SSP',
  'FA', 'DFA', 'Uncontracted', 'Unregistered', 'Scholarship', 'Underage',
  'Concessional', 'Concession', 'Top-Up', 'Supplementary', 'Compensation', 'Special Cat B',
  'Intl Schol', // D-336-1 (AFLDB-ISSUE-336): DraftGuru Pre-Draft international scholarship head
] as const;

// The complete set of tagged marquee fixtures in matches.match_event
// (every other row is NULL -- see docs/data-dictionary.md). Club-pair
// rivalries with no tag of their own (Showdown, Western Derby, QClash)
// are covered by the matchup_played_min builder instead, which needs no
// tagging at all.
export const GRID_MATCH_EVENTS = [
  'Anzac Day', "Dreamtime at the 'G", "King's Birthday",
] as const;

export const GRID_AA_POSITIONS: { value: string; label: string }[] = [
  { value: 'FB', label: 'FB — Full Back' },
  { value: 'BP', label: 'BP — Back Pocket' },
  { value: 'HBF', label: 'HBF — Half Back Flank' },
  { value: 'CHB', label: 'CHB — Centre Half Back' },
  { value: 'W', label: 'W — Wing' },
  { value: 'C', label: 'C — Centre' },
  { value: 'HFF', label: 'HFF — Half Forward Flank' },
  { value: 'CHF', label: 'CHF — Centre Half Forward' },
  { value: 'FP', label: 'FP — Forward Pocket' },
  { value: 'FF', label: 'FF — Full Forward' },
  { value: 'Ru', label: 'Ru — Ruck' },
  { value: 'RR', label: 'RR — Ruck Rover' },
  { value: 'Ro', label: 'Ro — Rover' },
  { value: 'IC', label: 'IC — Interchange' },
];

// -------------------------------------------------------------- builders

export type GridBuilderDef = {
  key: string;
  label: string;
  group: string;
  params: GridParamDef[];
};

const club = (label = 'Club'): GridParamDef => ({ key: 'club', label, kind: 'club' });
const venue = (label = 'Venue'): GridParamDef => ({ key: 'venue', label, kind: 'venue' });
const player = (label = 'Player'): GridParamDef => ({ key: 'player', label, kind: 'player' });
const coach = (label = 'Coach'): GridParamDef => ({ key: 'coach', label, kind: 'coach' });
const stat = (key = 'stat', label = 'Statistic'): GridParamDef => ({ key, label, kind: 'stat' });
const int = (key: string, label: string): GridParamDef => ({ key, label, kind: 'integer' });
const decimal = (key: string, label: string): GridParamDef => ({ key, label, kind: 'decimal' });
const season = (key: string, label: string): GridParamDef => ({ key, label, kind: 'season' });
const award = (label = 'Award'): GridParamDef => ({ key: 'award', label, kind: 'award' });
const draftType = (label = 'Draft type'): GridParamDef => ({ key: 'draftType', label, kind: 'draftType' });
const signingKind = (label = 'Recruited from'): GridParamDef => ({ key: 'signingKind', label, kind: 'signingKind' });
const aaPosition = (label = 'Position'): GridParamDef => ({ key: 'position', label, kind: 'aaPosition' });
const matchEvent = (label = 'Marquee match'): GridParamDef => ({ key: 'event', label, kind: 'matchEvent' });
const text = (key: string, label: string): GridParamDef => ({ key, label, kind: 'text' });

export const GRID_GROUP_ORDER = [
  'Clubs & journeys',
  'Career milestones',
  'Single-game feats',
  'Season & era',
  'Finals & premierships',
  'Grounds & venues',
  'Rivalries & marquee matches',
  'Teammates',
  'Captaincy',
  'Coaching',
  'Awards & honours',
  'Draft & recruitment',
  'Names & numbers',
  'Biography',
] as const;

// Phase A ships infrastructure only: the original 31 builders (unchanged
// behaviour) plus the captaincy fix (2 relabels + 2 new). Phases B/C/D add
// the remaining ~60 entries category by category, each landing here in the
// same commit as its compileAxis case so GRID_BUILDER_KEYS never names a
// builder grid-solver.ts can't yet compile -- tests/integration/grid-solver.test.ts's
// it.each(GRID_BUILDER_KEYS) loop would otherwise fail between phases.
export const GRID_BUILDERS: Record<string, GridBuilderDef> = {
  // Clubs & journeys -- club-scoped builders resolve at the organization
  // level (lineage-inclusive: "Western Bulldogs" also matches Footscray-
  // era rows), the same convention club pages already use.
  played_for_club: { key: 'played_for_club', label: 'Played for club', group: 'Clubs & journeys', params: [club()] },
  debut_club: { key: 'debut_club', label: 'First career game for club', group: 'Clubs & journeys', params: [club()] },
  one_club_player: { key: 'one_club_player', label: 'One-club player', group: 'Clubs & journeys', params: [] },
  multi_club_player: { key: 'multi_club_player', label: 'Multi-club player', group: 'Clubs & journeys', params: [] },
  games_at_one_club_min: { key: 'games_at_one_club_min', label: 'X+ games at one club', group: 'Clubs & journeys', params: [int('games', 'Games')] },
  clubs_played_min: { key: 'clubs_played_min', label: 'Played for X+ clubs', group: 'Clubs & journeys', params: [int('clubs', 'Clubs')] },
  goals_at_multiple_clubs_min: { key: 'goals_at_multiple_clubs_min', label: 'X+ goals at 2+ clubs', group: 'Clubs & journeys', params: [int('goals', 'Goals'), int('clubs', 'Clubs')] },
  games_at_multiple_clubs_min: { key: 'games_at_multiple_clubs_min', label: 'X+ games at 2+ clubs', group: 'Clubs & journeys', params: [int('games', 'Games'), int('clubs', 'Clubs')] },
  // Mergers are link-only in AFLDB's lineage model (club_organization_relations,
  // relation = 'merged_into'), so played_for_club deliberately stops at the
  // organization. These two follow the merger link as well, for the question
  // Gridley asks of the Brisbane Lions: "includes Brisbane Bears and Fitzroy
  // Lions players" (AFLDB-ISSUE-118 §7.3). Renames are already one organization.
  played_for_club_incl_merged: { key: 'played_for_club_incl_merged', label: 'Played for club, incl. merged predecessors', group: 'Clubs & journeys', params: [club()] },
  debut_club_incl_merged: { key: 'debut_club_incl_merged', label: 'First career game for club, incl. merged predecessors', group: 'Clubs & journeys', params: [club()] },
  // The club-COUNT builders with the same merger fold: Bears/Fitzroy then
  // Lions is one club here (Michael Voss is a one-club player in this
  // reading and a two-club player in the organization reading above). The
  // organization-level originals keep AFLDB's own lineage rule.
  one_club_player_incl_merged: { key: 'one_club_player_incl_merged', label: 'One-club player, mergers folded', group: 'Clubs & journeys', params: [] },
  multi_club_player_incl_merged: { key: 'multi_club_player_incl_merged', label: 'Multi-club player, mergers folded', group: 'Clubs & journeys', params: [] },
  clubs_played_min_incl_merged: { key: 'clubs_played_min_incl_merged', label: 'Played for X+ clubs, mergers folded', group: 'Clubs & journeys', params: [int('clubs', 'Clubs')] },
  games_at_one_club_min_incl_merged: { key: 'games_at_one_club_min_incl_merged', label: 'X+ games at one club, mergers folded', group: 'Clubs & journeys', params: [int('games', 'Games')] },
  games_at_multiple_clubs_min_incl_merged: { key: 'games_at_multiple_clubs_min_incl_merged', label: 'X+ games at 2+ clubs, mergers folded', group: 'Clubs & journeys', params: [int('games', 'Games'), int('clubs', 'Clubs')] },
  goals_at_multiple_clubs_min_incl_merged: { key: 'goals_at_multiple_clubs_min_incl_merged', label: 'X+ goals at 2+ clubs, mergers folded', group: 'Clubs & journeys', params: [int('goals', 'Goals'), int('clubs', 'Clubs')] },
  finals_clubs_min_incl_merged: { key: 'finals_clubs_min_incl_merged', label: 'Played finals for X+ clubs, mergers folded', group: 'Finals & premierships', params: [int('clubs', 'Clubs')] },
  grand_final_clubs_min_incl_merged: { key: 'grand_final_clubs_min_incl_merged', label: 'Grand Final for X+ clubs, mergers folded', group: 'Finals & premierships', params: [int('clubs', 'Clubs')] },

  // Career milestones
  career_games_min: { key: 'career_games_min', label: 'X+ career games', group: 'Career milestones', params: [int('games', 'Games')] },
  career_games_max: { key: 'career_games_max', label: 'Fewer than X career games', group: 'Career milestones', params: [int('games', 'Games')] },
  career_goals_min: { key: 'career_goals_min', label: 'X+ career goals', group: 'Career milestones', params: [int('goals', 'Goals')] },
  career_goals_max: { key: 'career_goals_max', label: 'X or fewer career goals', group: 'Career milestones', params: [int('goals', 'Goals')] },
  career_stat_total_min: { key: 'career_stat_total_min', label: 'X+ of a stat in a career', group: 'Career milestones', params: [stat(), int('x', 'At least')] },
  career_stat_avg_min: { key: 'career_stat_avg_min', label: 'Career average of a stat', group: 'Career milestones', params: [stat(), decimal('avg', 'At least (average)'), int('minGames', 'Minimum games')] },
  career_stat_exceeds: { key: 'career_stat_exceeds', label: 'More of stat A than stat B (career)', group: 'Career milestones', params: [stat('statA', 'Statistic A'), stat('statB', 'Statistic B')] },
  career_teammates_min: { key: 'career_teammates_min', label: 'X+ career teammates', group: 'Career milestones', params: [int('x', 'At least')] },

  // Single-game feats -- the per-game sibling of the career/season
  // stat-total builders; shares the same GRID_STATS mechanism.
  single_game_stat_min: { key: 'single_game_stat_min', label: 'X+ of a stat in one game', group: 'Single-game feats', params: [stat(), int('x', 'At least')] },
  single_game_two_stats_min: { key: 'single_game_two_stats_min', label: 'Two stats in the same game', group: 'Single-game feats', params: [stat('statA', 'Statistic A'), int('xA', 'At least (A)'), stat('statB', 'Statistic B'), int('xB', 'At least (B)')] },
  games_with_stat_min_count: { key: 'games_with_stat_min_count', label: 'X+ games with Y+ of a stat', group: 'Single-game feats', params: [stat(), int('y', 'At least (per game)'), int('times', 'In this many games')] },
  // The feat achieved for X+ distinct clubs (organizations, by lineage).
  single_game_stat_multi_club_min: { key: 'single_game_stat_multi_club_min', label: 'X+ of a stat in one game, for Y+ clubs (mergers folded)', group: 'Single-game feats', params: [stat(), int('x', 'At least'), int('clubs', 'Clubs')] },
  // AFLDB-ISSUE-118 §23.32–§23.35. A goal or behind kicked after the final
  // siren (of the match, or of extra time) that WON a premiership-season
  // match: a curated, cited after_siren_kicks row (migration 089) with the
  // kicker canonically linked. Never a miss, a draw, or another competition.
  after_siren_winner: { key: 'after_siren_winner', label: 'Won a game with a kick after the siren', group: 'Single-game feats', params: [] },

  // Season & era
  debuted_between: { key: 'debuted_between', label: 'Debuted between seasons', group: 'Season & era', params: [season('from', 'From season'), season('to', 'To season')] },
  debuted_in_decade: { key: 'debuted_in_decade', label: 'Debuted in a decade', group: 'Season & era', params: [season('decade', 'Decade start (e.g. 1990)')] },
  played_in_decade: { key: 'played_in_decade', label: 'Played in a decade', group: 'Season & era', params: [season('decade', 'Decade start (e.g. 1990)')] },
  played_between_seasons: { key: 'played_between_seasons', label: 'Played between seasons', group: 'Season & era', params: [season('from', 'From season'), season('to', 'To season')] },
  season_stat_total_min: { key: 'season_stat_total_min', label: 'X+ of a stat in one season', group: 'Season & era', params: [stat(), int('x', 'At least')] },
  games_in_season_min: { key: 'games_in_season_min', label: 'X+ games in one season', group: 'Season & era', params: [int('games', 'Games')] },
  season_stat_avg_min: { key: 'season_stat_avg_min', label: 'Season average of a stat', group: 'Season & era', params: [stat(), decimal('avg', 'At least (average)')] },
  season_wins_min: { key: 'season_wins_min', label: 'X+ wins in one season', group: 'Season & era', params: [int('times', 'Wins')] },
  season_losses_min: { key: 'season_losses_min', label: 'X+ losses in one season', group: 'Season & era', params: [int('times', 'Losses')] },
  season_draws_min: { key: 'season_draws_min', label: 'X+ draws in one season', group: 'Season & era', params: [int('times', 'Draws')] },
  drawn_matches_min: { key: 'drawn_matches_min', label: 'Played in X+ drawn matches', group: 'Season & era', params: [int('times', 'Drawn matches')] },
  never_played_in_draw: { key: 'never_played_in_draw', label: 'Never played in a draw', group: 'Season & era', params: [] },
  club_season_stat_leader: { key: 'club_season_stat_leader', label: 'Led club in a stat (season)', group: 'Season & era', params: [stat()] },
  club_season_stat_leader_min_times: { key: 'club_season_stat_leader_min_times', label: 'Led club in a stat, X+ times', group: 'Season & era', params: [stat(), int('times', 'Times')] },
  wooden_spoon_season: { key: 'wooden_spoon_season', label: 'Wooden spoon season', group: 'Season & era', params: [] },
  minor_premiership_season: { key: 'minor_premiership_season', label: 'Minor premiership', group: 'Season & era', params: [] },
  never_minor_premier: { key: 'never_minor_premier', label: 'No minor premierships', group: 'Season & era', params: [] },
  minor_premierships_min: { key: 'minor_premierships_min', label: 'X+ minor premierships', group: 'Season & era', params: [int('times', 'Times')] },
  // Named-season variants of games_in_season_min / season_stat_total_min
  // (ISSUE-118 §8.2: "20+ games in 2023"). Separate builders rather than an
  // optional parameter because isAxisComplete requires every declared
  // parameter to be filled.
  games_in_named_season_min: { key: 'games_in_named_season_min', label: 'X+ games in a named season', group: 'Season & era', params: [season('season', 'Season'), int('games', 'Games')] },
  named_season_stat_total_min: { key: 'named_season_stat_total_min', label: 'X+ of a stat in a named season', group: 'Season & era', params: [season('season', 'Season'), stat(), int('x', 'At least')] },
  // League-wide season rank: "top 10 goalkicker in a season". Standard
  // competition ranking (rank()), so a tie for the last place is included.
  league_season_stat_rank_top: { key: 'league_season_stat_rank_top', label: 'Top X in the league for a stat (season)', group: 'Season & era', params: [stat(), int('place', 'Top place')] },
  club_season_brownlow_leader: { key: 'club_season_brownlow_leader', label: 'Most Brownlow votes at club (season)', group: 'Season & era', params: [] },
  won_by_margin_min: { key: 'won_by_margin_min', label: 'Played in a win by X+ points', group: 'Season & era', params: [int('margin', 'Margin')] },
  consecutive_wins_min: { key: 'consecutive_wins_min', label: 'Played in X+ consecutive wins', group: 'Season & era', params: [int('times', 'Wins in a row')] },

  // Finals & premierships
  played_in_a_final: { key: 'played_in_a_final', label: 'Played in a final', group: 'Finals & premierships', params: [] },
  never_played_finals: { key: 'never_played_finals', label: 'Never played finals', group: 'Finals & premierships', params: [] },
  finals_games_min: { key: 'finals_games_min', label: 'X+ finals games', group: 'Finals & premierships', params: [int('games', 'Games')] },
  premiership_player: { key: 'premiership_player', label: 'Premiership player', group: 'Finals & premierships', params: [] },
  won_a_final: { key: 'won_a_final', label: 'Won a final', group: 'Finals & premierships', params: [] },
  finals_wins_min: { key: 'finals_wins_min', label: 'X+ finals wins', group: 'Finals & premierships', params: [int('x', 'At least')] },
  never_won_a_final: { key: 'never_won_a_final', label: 'Never won a final', group: 'Finals & premierships', params: [] },
  played_finals_no_wins: { key: 'played_finals_no_wins', label: 'Played finals, never won one', group: 'Finals & premierships', params: [] },
  finals_clubs_min: { key: 'finals_clubs_min', label: 'Played finals for X+ clubs', group: 'Finals & premierships', params: [int('clubs', 'Clubs')] },
  final_game_stat_min: { key: 'final_game_stat_min', label: 'X+ of a stat in a final', group: 'Finals & premierships', params: [stat(), int('x', 'At least')] },
  grand_final_game_stat_min: { key: 'grand_final_game_stat_min', label: 'X+ of a stat in a grand final', group: 'Finals & premierships', params: [stat(), int('x', 'At least')] },
  finals_stat_total_min: { key: 'finals_stat_total_min', label: 'X+ of a stat in finals (career)', group: 'Finals & premierships', params: [stat(), int('x', 'At least')] },
  finals_stat_avg_min: { key: 'finals_stat_avg_min', label: 'Finals average of a stat', group: 'Finals & premierships', params: [stat(), decimal('avg', 'At least (average)')] },
  played_a_grand_final: { key: 'played_a_grand_final', label: 'Played a grand final', group: 'Finals & premierships', params: [] },
  never_played_grand_final: { key: 'never_played_grand_final', label: 'No grand finals', group: 'Finals & premierships', params: [] },
  grand_finals_played_min: { key: 'grand_finals_played_min', label: 'Played in X+ Grand Finals', group: 'Finals & premierships', params: [int('times', 'Times')] },
  prelim_finals_played_min: { key: 'prelim_finals_played_min', label: 'Played in X+ Preliminary Finals', group: 'Finals & premierships', params: [int('times', 'Times')] },
  grand_final_clubs_min: { key: 'grand_final_clubs_min', label: 'Grand Final for X+ clubs', group: 'Finals & premierships', params: [int('clubs', 'Clubs')] },
  grand_final_between_seasons: { key: 'grand_final_between_seasons', label: 'Grand Final between seasons', group: 'Finals & premierships', params: [season('from', 'From season'), season('to', 'To season')] },
  premierships_min: { key: 'premierships_min', label: 'Won X+ premierships', group: 'Finals & premierships', params: [int('times', 'Premierships')] },
  premiership_between_seasons: { key: 'premiership_between_seasons', label: 'Premiership between seasons', group: 'Finals & premierships', params: [season('from', 'From season'), season('to', 'To season')] },
  grand_finals_lost_min: { key: 'grand_finals_lost_min', label: 'Lost X+ Grand Finals', group: 'Finals & premierships', params: [int('times', 'Times')] },
  lost_grand_final_against: { key: 'lost_grand_final_against', label: 'Lost a Grand Final against…', group: 'Finals & premierships', params: [player()] },
  finals_winning_record: { key: 'finals_winning_record', label: 'More finals wins than losses', group: 'Finals & premierships', params: [] },
  grand_finals_with_stat_min_count: { key: 'grand_finals_with_stat_min_count', label: 'X+ Grand Finals with Y+ of a stat', group: 'Finals & premierships', params: [stat(), int('y', 'At least (per Grand Final)'), int('times', 'In this many Grand Finals')] },
  grand_final_won_against_club: { key: 'grand_final_won_against_club', label: 'Won a Grand Final against club', group: 'Finals & premierships', params: [club('Beaten club')] },
  premiership_captain: { key: 'premiership_captain', label: 'Premiership captain', group: 'Finals & premierships', params: [] },

  // Grounds & venues
  played_at_venue: { key: 'played_at_venue', label: 'Played at venue', group: 'Grounds & venues', params: [venue()] },
  games_at_venue_min: { key: 'games_at_venue_min', label: 'X+ games at venue', group: 'Grounds & venues', params: [venue(), int('games', 'Games')] },
  won_final_at_venue: { key: 'won_final_at_venue', label: 'Won a final at venue', group: 'Grounds & venues', params: [venue()] },
  venue_game_stat_min: { key: 'venue_game_stat_min', label: 'X+ of a stat in a game at venue', group: 'Grounds & venues', params: [venue(), stat(), int('x', 'At least')] },
  venue_stat_total_min: { key: 'venue_stat_total_min', label: 'X+ of a stat at venue (career)', group: 'Grounds & venues', params: [venue(), stat(), int('x', 'At least')] },
  // Goals only, not the full stat family: a career max over an
  // era_limited stat would silently count "not recorded" games as 0
  // (docs/data-dictionary.md's NULL semantics); goals is the one stat
  // recorded for every player-game, so only it can honestly answer
  // "no more than X".
  venue_goals_max: { key: 'venue_goals_max', label: 'X or fewer goals at venue (played there)', group: 'Grounds & venues', params: [venue(), int('goals', 'Goals')] },

  // Rivalries & marquee matches -- match_event covers the tagged
  // marquee fixtures (Anzac Day, Dreamtime, King's Birthday);
  // matchup_played_min covers any club-pair rivalry (Showdown, Western
  // Derby, QClash, ...) by naming the two organizations directly, since
  // no derby definition exists in the schema.
  match_event_played: { key: 'match_event_played', label: 'Played in a marquee match', group: 'Rivalries & marquee matches', params: [matchEvent()] },
  match_event_min: { key: 'match_event_min', label: 'X+ marquee matches', group: 'Rivalries & marquee matches', params: [matchEvent(), int('times', 'Matches')] },
  matchup_played_min: { key: 'matchup_played_min', label: 'X+ matches between two clubs', group: 'Rivalries & marquee matches', params: [{ key: 'clubA', label: 'Club A', kind: 'club' }, { key: 'clubB', label: 'Club B', kind: 'club' }, int('times', 'Matches')] },
  match_event_won: { key: 'match_event_won', label: 'Won a marquee match', group: 'Rivalries & marquee matches', params: [matchEvent()] },
  // The Big Freeze is the King's Birthday fixture from 2015 on, so a marquee
  // match bounded by season answers it without a tag of its own.
  match_event_played_between: { key: 'match_event_played_between', label: 'Played in a marquee match between seasons', group: 'Rivalries & marquee matches', params: [matchEvent(), season('from', 'From season'), season('to', 'To season')] },
  matchup_won_min: { key: 'matchup_won_min', label: 'X+ wins between two clubs', group: 'Rivalries & marquee matches', params: [{ key: 'clubA', label: 'Club A', kind: 'club' }, { key: 'clubB', label: 'Club B', kind: 'club' }, int('times', 'Wins')] },
  matchup_game_stat_min: { key: 'matchup_game_stat_min', label: 'X+ of a stat in a match between two clubs', group: 'Rivalries & marquee matches', params: [{ key: 'clubA', label: 'Club A', kind: 'club' }, { key: 'clubB', label: 'Club B', kind: 'club' }, stat(), int('x', 'At least')] },
  matchup_winning_record: { key: 'matchup_winning_record', label: 'Winning record between two clubs', group: 'Rivalries & marquee matches', params: [{ key: 'clubA', label: 'Club A', kind: 'club' }, { key: 'clubB', label: 'Club B', kind: 'club' }] },
  // Gather Round (2023-) is the one home-and-away round a season played
  // entirely in South Australia; it carries no round tag in matches, so the
  // compiler derives it from the round's venues (grid-solver.ts).
  gather_round_played: { key: 'gather_round_played', label: 'Played in Gather Round', group: 'Rivalries & marquee matches', params: [] },
  gather_round_game_stat_min: { key: 'gather_round_game_stat_min', label: 'X+ of a stat in a Gather Round game', group: 'Rivalries & marquee matches', params: [stat(), int('x', 'At least')] },

  // Teammates -- the same player_match_stats self-join as
  // getPlayerOverlapSummary in db/queries/player-compare.ts.
  teammate_of: { key: 'teammate_of', label: 'Teammate of…', group: 'Teammates', params: [player()] },
  played_against: { key: 'played_against', label: 'Played against…', group: 'Teammates', params: [player()] },

  // Coaching -- match_coaches is the coaching grain (ISSUE-118 §23.27): a
  // player was coached by X when they played a match for a club while X was
  // that club's coach for that exact match. Caretakers and mid-season
  // changes need no special case; there are no season ranges to get wrong.
  coached_by: { key: 'coached_by', label: 'Coached by…', group: 'Coaching', params: [coach()] },
  // A player who, as a coach, coached the winning club in a Grand Final.
  // Derived from the Grand Final result and that match's coaching
  // assignment through the coach's proven player link; nothing stored.
  premiership_coach: { key: 'premiership_coach', label: 'Premiership coach', group: 'Coaching', params: [] },
  // AFLDB-ISSUE-152 Phase F. A player who ALSO coached -- the cross-domain
  // composition, and the subject is the coach, not their players (which is
  // what coached_by answers). A `coaches` row is an IDENTITY claim and
  // nothing more: 368 linked coach identities exist but only 365 of those
  // people ever coached a match, so both builders join match_coaches and
  // neither is satisfied by the identity row alone. Parameterless and
  // club-scoped are two keys rather than one optional parameter, exactly
  // as club_captain / club_captain_any already are.
  has_coached: { key: 'has_coached', label: 'Also coached', group: 'Coaching', params: [] },
  coached_club: { key: 'coached_club', label: 'Coached club', group: 'Coaching', params: [club()] },

  // Captaincy -- club_captain/captain_between_seasons kept their original
  // keys and behaviour from V1 but are relabelled here: they were always
  // "captain of a specific club" and "captain of any club in a season
  // range" respectively, not the generic questions their old labels
  // suggested. club_captain_any and captain_of_club_between_seasons fill
  // the two gaps that mislabelling was hiding.
  club_captain: { key: 'club_captain', label: 'Captain of club', group: 'Captaincy', params: [club()] },
  club_captain_any: { key: 'club_captain_any', label: 'Club captain', group: 'Captaincy', params: [] },
  captain_between_seasons: { key: 'captain_between_seasons', label: 'Club captain between seasons', group: 'Captaincy', params: [season('from', 'From season'), season('to', 'To season')] },
  captain_of_club_between_seasons: { key: 'captain_of_club_between_seasons', label: 'Captain of club between seasons', group: 'Captaincy', params: [club(), season('from', 'From season'), season('to', 'To season')] },

  // Awards & honours
  hall_of_fame_player: { key: 'hall_of_fame_player', label: 'Hall of Fame player', group: 'Awards & honours', params: [] },
  // Curated source-only facts from player_achievements -- linked rows
  // only, the same rule the draft and Hall of Fame builders follow.
  first_kick_goal_player: { key: 'first_kick_goal_player', label: 'Goal with their first VFL/AFL kick', group: 'Awards & honours', params: [] },
  first_kick_goal_only_career_goal: { key: 'first_kick_goal_only_career_goal', label: 'First-kick goal was their only career goal', group: 'Awards & honours', params: [] },
  first_kick_goal_consecutive_min: { key: 'first_kick_goal_consecutive_min', label: 'Goal with each of their first X kicks', group: 'Awards & honours', params: [int('kicks', 'Kicks')] },
  // Scoped to where and when the feat happened, which is not the same as
  // "has the feat and also played for this club": a player can do it on
  // debut for one club and be traded to another years later.
  first_kick_goal_for_club: { key: 'first_kick_goal_for_club', label: 'Goal with their first kick, for club', group: 'Awards & honours', params: [club()] },
  first_kick_goal_between: { key: 'first_kick_goal_between', label: 'Goal with their first kick, between seasons', group: 'Awards & honours', params: [season('from', 'From season'), season('to', 'To season')] },
  brownlow_medallist: { key: 'brownlow_medallist', label: 'Brownlow medallist', group: 'Awards & honours', params: [] },
  brownlow_votes_career_min: { key: 'brownlow_votes_career_min', label: 'X+ career Brownlow votes', group: 'Awards & honours', params: [int('votes', 'Votes')] },
  award_winner: { key: 'award_winner', label: 'Won an award…', group: 'Awards & honours', params: [award()] },
  award_winner_min_times: { key: 'award_winner_min_times', label: 'Won an award X+ times', group: 'Awards & honours', params: [award(), int('times', 'Times')] },
  award_winner_between_seasons: { key: 'award_winner_between_seasons', label: 'Won an award between years', group: 'Awards & honours', params: [award(), season('from', 'From season'), season('to', 'To season')] },
  under_22_selection: { key: 'under_22_selection', label: 'Selected in AFLPA 22Under22 team', group: 'Awards & honours', params: [] },
  all_australian_captain: { key: 'all_australian_captain', label: 'All-Australian captain', group: 'Awards & honours', params: [] },
  all_australian_position: { key: 'all_australian_position', label: 'All-Australian in a position', group: 'Awards & honours', params: [aaPosition()] },
  club_best_and_fairest_min_times: { key: 'club_best_and_fairest_min_times', label: 'Club best and fairest, X+ times', group: 'Awards & honours', params: [int('times', 'Times')] },
  best_and_fairest_multi_club: { key: 'best_and_fairest_multi_club', label: 'Best and fairest at 2+ clubs', group: 'Awards & honours', params: [int('clubs', 'Clubs')] },
  brownlow_finish_exact: { key: 'brownlow_finish_exact', label: 'Exact Brownlow finish', group: 'Awards & honours', params: [int('place', 'Finishing place')] },
  brownlow_top_finish: { key: 'brownlow_top_finish', label: 'Top X Brownlow finish', group: 'Awards & honours', params: [int('place', 'Top place')] },
  brownlow_top_finish_min_times: { key: 'brownlow_top_finish_min_times', label: 'Top X Brownlow finish, X+ times', group: 'Awards & honours', params: [int('place', 'Top place'), int('times', 'Times')] },
  brownlow_winner_votes_min: { key: 'brownlow_winner_votes_min', label: 'Won the Brownlow with X+ votes', group: 'Awards & honours', params: [int('votes', 'Votes')] },
  brownlow_season_votes_min: { key: 'brownlow_season_votes_min', label: 'X+ Brownlow votes in a season', group: 'Awards & honours', params: [int('votes', 'Votes')] },
  rising_star_nominee: { key: 'rising_star_nominee', label: 'Rising Star nominee', group: 'Awards & honours', params: [] },
  rising_star_nominee_between_seasons: { key: 'rising_star_nominee_between_seasons', label: 'Rising Star nominee between seasons', group: 'Awards & honours', params: [season('from', 'From season'), season('to', 'To season')] },
  rising_star_nominee_for_club: { key: 'rising_star_nominee_for_club', label: 'Rising Star nominee for club', group: 'Awards & honours', params: [club()] },
  rising_star_nominee_for_club_between_seasons: { key: 'rising_star_nominee_for_club_between_seasons', label: 'Rising Star nominee for club, between seasons', group: 'Awards & honours', params: [club(), season('from', 'From season'), season('to', 'To season')] },
  rising_star_nominee_in_season: { key: 'rising_star_nominee_in_season', label: 'Rising Star nominee in season', group: 'Awards & honours', params: [season('season', 'Season')] },
  // Position groups over the 1991+ named All-Australian positions: the
  // back six, the forward six and the four on-ball positions. Ruck and
  // interchange belong to no group, matching the source's own wording.
  all_australian_defender: { key: 'all_australian_defender', label: 'All-Australian final-team defender (1991 onwards)', group: 'Awards & honours', params: [] },
  all_australian_forward: { key: 'all_australian_forward', label: 'All-Australian final-team forward (1991 onwards)', group: 'Awards & honours', params: [] },
  all_australian_midfielder: { key: 'all_australian_midfielder', label: 'All-Australian final-team midfielder (1991 onwards)', group: 'Awards & honours', params: [] },
  // The final All-Australian team itself (award slug all-australian): the
  // selected side of 20-22 each season, 1953 onwards, with the 1953-1988
  // carnival teams and the 1982-1990 VFL Team of the Year in the same
  // award -- exactly Gridley's definition. NOT the 40/44-man squad, which
  // is a separate award below. Dedicated builders so the page never
  // relies on finding "All-Australian Team" inside the generic award
  // dropdown (it sits under the honour_team group there, not award).
  // Repeat selections count DISTINCT seasons: the 1984 team lists nine
  // players under both their club and their state (two rows, one honour).
  all_australian_team: { key: 'all_australian_team', label: 'All-Australian final team (1953 onwards)', group: 'Awards & honours', params: [] },
  all_australian_team_min_times: { key: 'all_australian_team_min_times', label: 'All-Australian final team, X+ times', group: 'Awards & honours', params: [int('times', 'Times')] },
  all_australian_team_between_seasons: { key: 'all_australian_team_between_seasons', label: 'All-Australian final team, between seasons', group: 'Awards & honours', params: [season('from', 'From season'), season('to', 'To season')] },
  // The 40/44-man squad (award slug all-australian-squad, 2007 onwards):
  // AFLDB's squad rows are the members NOT selected in the final team, so
  // a squad member is a squad row OR a final-team row in a squad-era season.
  all_australian_squad_member: { key: 'all_australian_squad_member', label: 'All-Australian 40-man squad member (2007 onwards)', group: 'Awards & honours', params: [] },
  all_australian_squad_in_season: { key: 'all_australian_squad_in_season', label: 'All-Australian 40-man squad member, in season', group: 'Awards & honours', params: [season('season', 'Season')] },
  best_and_fairest_in_premiership_season: { key: 'best_and_fairest_in_premiership_season', label: 'Club best and fairest in a premiership season', group: 'Awards & honours', params: [] },

  // Draft & recruitment -- linked rows only (link_status_value IN
  // ('unique','resolved')), the same rule every other draft query follows.
  // draft_picks is the whole DraftGuru recruitment history, so the three
  // builders that say "drafted" (drafted_by_club, drafted_by_club_never_played,
  // draft_year_between) count only a selection in an eligible draft:
  // DRAFTED_KINDS in src/lib/draft-categories.ts (AFLDB-ISSUE-379 D-379-2).
  // Trades and free agency (AFLDB-ISSUE-221) and Pre-Draft / Post-Draft
  // signings answer only the clues that name them (draft_type_is,
  // recruited_via, traded_min_times). draft_pick_between asks for a pick
  // number in ANY eligible draft (DRAFTED_KINDS: National, Rookie,
  // Pre-Season, Mid-Season, Mini-Draft; the Training Squad Selection is
  // excluded, AFLDB-ISSUE-379 C3), and says so; a pick number means something
  // only within its draft (AFLDB-ISSUE-336), so national_draft_pick_between
  // is the National Draft question. Signings carry no pick number.
  drafted_by_club: { key: 'drafted_by_club', label: 'Drafted by club', group: 'Draft & recruitment', params: [club()] },
  draft_pick_between: { key: 'draft_pick_between', label: 'Draft pick between (any draft)', group: 'Draft & recruitment', params: [int('from', 'From pick'), int('to', 'To pick')] },
  draft_year_between: { key: 'draft_year_between', label: 'Drafted between years', group: 'Draft & recruitment', params: [season('from', 'From year'), season('to', 'To year')] },
  // Asked of draft_kind (GRID_DRAFT_TYPES); a legacy raw label still resolves.
  draft_type_is: { key: 'draft_type_is', label: 'Draft type', group: 'Draft & recruitment', params: [draftType()] },
  drafted_by_club_never_played: { key: 'drafted_by_club_never_played', label: 'Drafted by club, never played there', group: 'Draft & recruitment', params: [club()] },
  recruited_via: { key: 'recruited_via', label: 'Recruited from…', group: 'Draft & recruitment', params: [signingKind()] },
  traded_min_times: { key: 'traded_min_times', label: 'Traded X+ times', group: 'Draft & recruitment', params: [int('times', 'Times')] },
  // AFLDB-ISSUE-118 §23.29. The AFL father–son rule, from father_son_selections
  // (the tracked, normalised Wikipedia list; every person linked only through
  // an AFL Tables profile path). father_son_selection is the SON — a player
  // selected under the rule (national or rookie draft, or a pre-draft
  // selection); father_son_father is the FATHER — a player whose son was so
  // selected. Linked rows only, the draft and Hall of Fame rule.
  father_son_selection: { key: 'father_son_selection', label: 'Father–son selection', group: 'Draft & recruitment', params: [] },
  father_son_father: { key: 'father_son_father', label: 'Father of a father–son selection', group: 'Draft & recruitment', params: [] },
  // AFLDB-ISSUE-153 Stage 3 (FS2/FS3). The club that MADE the selection,
  // folded by organization lineage, and the year the selection was made.
  // The year parameter is deliberately labelled "draft year" everywhere a
  // reader can see it: draft_year is not a playing season, and 0 of the
  // 99 linked selected players debuted in theirs.
  father_son_selection_for_club: { key: 'father_son_selection_for_club', label: 'Father–son selection by club', group: 'Draft & recruitment', params: [club()] },
  father_son_selection_between: { key: 'father_son_selection_between', label: 'Father–son selection, draft years', group: 'Draft & recruitment', params: [season('from', 'From draft year'), season('to', 'To draft year')] },
  // National draft only (draft_kind = 'national'), unlike draft_pick_between
  // which spans every numbered draft -- "pick 1 in the National Draft".
  national_draft_pick_between: { key: 'national_draft_pick_between', label: 'National Draft pick between', group: 'Draft & recruitment', params: [int('from', 'From pick'), int('to', 'To pick')] },

  // Names & numbers -- facts about the player record itself.
  given_name_in: { key: 'given_name_in', label: 'First name is one of…', group: 'Names & numbers', params: [text('names', 'Names (comma-separated)')] },
  surname_hyphenated: { key: 'surname_hyphenated', label: 'Hyphenated surname', group: 'Names & numbers', params: [] },
  jumper_number_worn: { key: 'jumper_number_worn', label: 'Wore guernsey number', group: 'Names & numbers', params: [int('number', 'Number')] },

  // Biography -- players.height_cm. NULL means unknown and never qualifies
  // on either side of the bound; an unknown height is not a short one.
  height_min: { key: 'height_min', label: 'Height X cm or taller', group: 'Biography', params: [int('cm', 'Centimetres')] },
  height_max: { key: 'height_max', label: 'Height X cm or shorter', group: 'Biography', params: [int('cm', 'Centimetres')] },
  // Age on debut in completed years, from players.dob and the derived
  // player_career_stats.debut_date (AFLDB-ISSUE-118 §23.24/§23.25). Either
  // unknown and the player never qualifies: an unknown age is not a young one.
  age_on_debut_min: { key: 'age_on_debut_min', label: 'Aged X or older on debut', group: 'Biography', params: [int('years', 'Years')] },
  // AFLDB-ISSUE-118 §23.31. A player with at least one brother who played VFL/AFL:
  // an explicit canonical `sibling` row in player_relationships (the tracked,
  // normalised Wikipedia football-families export) labelled brothers, both sides
  // linked through an AFL Tables profile path, the brother with a match played.
  has_brother: { key: 'has_brother', label: 'Brother played VFL/AFL', group: 'Biography', params: [] },
  // AFLDB-ISSUE-152 Phase D (C3/C4). The same tracked player_relationships
  // export, at its OTHER relationship type: `parent_child`, whose roles are
  // exhaustively father -> son in this database (measured, §22.1) and are
  // therefore named explicitly rather than inferred from which column a
  // person sits in. Every one of these applies has_brother's fail-closed
  // rule: both sides linked to a canonical player, and -- for the "played"
  // builders -- the OTHER side having played a VFL/AFL match. An unlinked
  // side is a NAME in the source, never an identity, and can satisfy none
  // of them.
  //
  // parent_child is NOT the father-son draft rule, whatever the two
  // populations happen to coincide at today: father_son_selection /
  // father_son_father above are the rule, these are the relationship.
  // AFLDB-ISSUE-153 decides what the bare phrase "father-son" means.
  has_afl_father: { key: 'has_afl_father', label: 'Father played VFL/AFL', group: 'Biography', params: [] },
  has_afl_son: { key: 'has_afl_son', label: 'Son played VFL/AFL', group: 'Biography', params: [] },
  has_afl_parent_or_child: { key: 'has_afl_parent_or_child', label: 'Parent or child played VFL/AFL', group: 'Biography', params: [] },
  // The per-player relationship questions ("who are X's brothers"). The
  // parameter is a player id, bound exactly the way teammate_of binds one;
  // the answer is a set of canonical players, so a same-named relative is
  // still a distinct row and no answer is ever deduplicated by name.
  brother_of_player: { key: 'brother_of_player', label: 'Brother of…', group: 'Biography', params: [player()] },
  father_of_player: { key: 'father_of_player', label: 'Father of…', group: 'Biography', params: [player()] },
  son_of_player: { key: 'son_of_player', label: 'Son of…', group: 'Biography', params: [player()] },
};

export const GRID_BUILDER_KEYS = Object.keys(GRID_BUILDERS);

/** Builders grouped in display order, derived from GRID_BUILDERS so there is one source of truth for membership. */
export function buildersByGroup(): { group: string; builders: GridBuilderDef[] }[] {
  return GRID_GROUP_ORDER.map((group) => ({
    group,
    builders: Object.values(GRID_BUILDERS).filter((b) => b.group === group),
  }));
}

// ------------------------------------------------------------------- limits

export const GRID_LIMITS = {
  defaultRowsPerCell: 25,
  maxRowsPerCell: 200,
  /** Hard ceiling on a share token's decoded size. */
  maxStateChars: 4_096,
} as const;

// --------------------------------------------------------------------- AST

export type GridAxisState = {
  builder: string;
  /** Raw string values as typed into the form; parsed and validated by the compiler. */
  params: Record<string, string>;
};

/**
 * "Obscurity" in the reference is a bespoke precomputed rarity percentile
 * AFLDB has no equivalent of. Fewest career games first is the honest,
 * simple substitute: a player who barely played but still satisfies two
 * specific constraints is the same kind of surprising answer.
 */
export type GridOrder = 'games_asc' | 'games_desc' | 'debut_asc' | 'debut_desc';

export const GRID_ORDER_LABELS: Record<GridOrder, string> = {
  games_asc: 'Fewest games',
  games_desc: 'Most games',
  debut_asc: 'Earliest debut',
  debut_desc: 'Most recent debut',
};

export type GridBoardState = {
  rows: [GridAxisState, GridAxisState, GridAxisState];
  cols: [GridAxisState, GridAxisState, GridAxisState];
  order: GridOrder;
};

/**
 * A self-contained default board: three career-games thresholds against
 * three debut-era bands. Deliberately built from nothing but integers --
 * no club/venue/player id has to be guessed at and looked up just to give
 * the page something non-empty to show on first load.
 */
export const DEFAULT_BOARD_STATE: GridBoardState = {
  rows: [
    { builder: 'career_games_min', params: { games: '50' } },
    { builder: 'career_games_min', params: { games: '150' } },
    { builder: 'career_games_min', params: { games: '300' } },
  ],
  cols: [
    { builder: 'played_in_decade', params: { decade: '1990' } },
    { builder: 'played_in_decade', params: { decade: '2000' } },
    { builder: 'played_in_decade', params: { decade: '2010' } },
  ],
  order: 'games_asc',
};

// ------------------------------------------------------------ URL state

export function serializeBoardState(state: GridBoardState): string {
  return encodeUrlState(state, GRID_LIMITS.maxStateChars);
}

export function parseBoardState(token: string): GridBoardState | null {
  const raw = decodeUrlState(token, GRID_LIMITS.maxStateChars);
  return raw === null ? null : validateBoardState(raw);
}

const ORDERS: GridOrder[] = ['games_asc', 'games_desc', 'debut_asc', 'debut_desc'];

function validateAxis(raw: unknown): GridAxisState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.builder !== 'string' || !Object.hasOwn(GRID_BUILDERS, obj.builder)) return null;
  const paramsRaw = obj.params;
  if (paramsRaw !== undefined && (typeof paramsRaw !== 'object' || paramsRaw === null)) return null;
  const params: Record<string, string> = {};
  for (const [key, value] of Object.entries((paramsRaw as Record<string, unknown>) ?? {})) {
    if (typeof value !== 'string') return null;
    params[key] = value.slice(0, 200);
  }
  return { builder: obj.builder, params };
}

function validateAxisTriple(raw: unknown): [GridAxisState, GridAxisState, GridAxisState] | null {
  if (!Array.isArray(raw) || raw.length !== 3) return null;
  const axes = raw.map(validateAxis);
  if (axes.some((a) => a === null)) return null;
  return axes as [GridAxisState, GridAxisState, GridAxisState];
}

function validateBoardState(raw: unknown): GridBoardState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rows = validateAxisTriple(obj.rows);
  const cols = validateAxisTriple(obj.cols);
  if (!rows || !cols) return null;
  const order = typeof obj.order === 'string' && ORDERS.includes(obj.order as GridOrder)
    ? (obj.order as GridOrder) : 'games_asc';
  return { rows, cols, order };
}

/** True once every param a builder declares has a non-empty value -- mirrors "both axes defined" in the reference. */
export function isAxisComplete(axis: GridAxisState): boolean {
  const def = GRID_BUILDERS[axis.builder];
  if (!def) return false;
  return def.params.every((p) => (axis.params[p.key] ?? '').trim() !== '');
}
