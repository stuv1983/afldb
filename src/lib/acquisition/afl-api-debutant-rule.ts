/**
 * AFLDB-ISSUE-332: which unresolved `afl_api` providers a person may confirm several at a time.
 *
 * Pure: no database, clock or network. `src/db/queries/afl-api-debutants.ts` reads the facts.
 *
 * It never decides an identity. It sorts each unresolved provider into one of three groups, and every
 * group still needs an administrator:
 *
 *   link      Rule L holds: the registered player is named, and may be confirmed with others in one step.
 *   register  Rule R holds: nobody by that name is registered, and one unlinked draft selection of the
 *             same club has the name. Confirming registers that person from the selection, then links.
 *   review    Neither holds. The reasons are listed and the provider is handled on its own page.
 *
 * RULE L. All of:
 *   L1 the provider has never been adjudicated and has no open contradiction;
 *   L2 every observed row agrees on one full name and one AFLDB club;
 *   L3 exactly ONE registered player, of any era, has that name (display name or alias);
 *   L4 that player has a stable identity and no `afl_api` identity;
 *   L5 the player's career can include this season (no games yet, or a last season no earlier than the one before);
 *   L6 something other than the name ties the player to the club: a season-list entry for this season, a
 *      match for the club this season or last, or the player's latest draft selection being the club's own
 *      within `DRAFT_EVIDENCE_SEASONS`; and nothing this season ties the player to another club;
 *   L7 no other available player could be the same person under a near name (same surname, same initial);
 *   L8 no other unresolved provider has the name, or any other name of that player;
 *   L9 no other drafted person has the name: every draft person with it is already linked to that player.
 *
 * RULE R. L1 and L2, and:
 *   R1 no registered player of any era has the name;
 *   R2 no available registered player has a near name, the same given name at the same club (a changed surname)
 *      or the same surname at the same club (another form of the given name); and no player still active with a
 *      near name is linked to another provider (the source may have issued a new id);
 *   R3 exactly one draft person has the name, it is unlinked and undecided, and its latest selection is the
 *      club's own within `DRAFT_EVIDENCE_SEASONS`;
 *   R4 no other unresolved provider has the name, or any other name of that drafted person.
 *
 * "Available" means: no `afl_api` identity, and no games yet or a last season within `AVAILABLE_SEASONS`.
 * It is wider than L5 on purpose: a player who missed a season, or whose last season is unknown, still counts
 * as a possible conflict.
 */
export const DEBUTANT_RULE_VERSION = 'afl-api-debutant/1';

/** Four drafts before the season, and the season's own mid-season draft. */
export const DRAFT_EVIDENCE_SEASONS = 4;

/** How far back a last season still makes a player a possible conflict (L7, R2). */
export const AVAILABLE_SEASONS = 3;

/** One submission. A round of nine matches has never had more than 16 debutants (2026, round 2). */
export const DEBUTANT_BULK_LIMIT = 60;

export type DebutantProviderFacts = {
  providerId: string;
  /** Normalised full names, one per distinct name observed; empty when none was published. */
  nameKeys: readonly string[];
  surnameKey: string;
  givenKey: string;
  /** AFLDB club ids of the observed teams; `null` for a team the tracked map does not name. */
  clubIds: readonly (number | null)[];
  season: number;
  adjudicatedBefore: boolean;
  openContradictions: number;
};

export type DebutantPlayerFacts = {
  playerId: number;
  /** Normalised display name and aliases. */
  nameKeys: readonly string[];
  surnameKey: string;
  givenKey: string;
  hasStableIdentity: boolean;
  aflApiProviderId: string | null;
  games: number;
  finalSeason: number | null;
  /** Every club fact that could tie the player to a club; the rule filters by season. */
  clubs: readonly { kind: 'season_list' | 'match' | 'draft'; clubId: number; season: number }[];
};

export type DebutantDraftFacts = {
  draftPersonId: number;
  nameKey: string;
  /** Unlinked, and no recorded decision about it. */
  open: boolean;
  /** The one player every selection of this person is linked to; null when any is not. */
  playerId: number | null;
  /** The person's latest selection: the row a registration links. */
  draftPickId: number;
  clubId: number | null;
  draftYear: number;
};

export type DebutantOutcome =
  | { group: 'link'; playerId: number; because: readonly string[] }
  | { group: 'register'; draftPickId: number; because: readonly string[] }
  | { group: 'review'; reasons: readonly string[]; possiblePlayerIds: readonly number[] };

function playedWithin(player: DebutantPlayerFacts, season: number, seasons: number): boolean {
  return player.games === 0 || (player.finalSeason !== null && player.finalSeason >= season - seasons);
}

/** Wider than `playedWithin`: games with no known last season are a possible conflict, never a reason to link. */
function couldConflict(player: DebutantPlayerFacts, season: number): boolean {
  return playedWithin(player, season, AVAILABLE_SEASONS) || player.finalSeason === null;
}

function draftYearCounts(draftYear: number, season: number): boolean {
  return draftYear <= season && draftYear >= season - DRAFT_EVIDENCE_SEASONS;
}

/** The non-name facts that tie the player to the club, in words; empty when there are none. */
function clubEvidence(player: DebutantPlayerFacts, clubId: number, season: number): string[] {
  const found: string[] = [];
  if (player.clubs.some((c) => c.kind === 'season_list' && c.clubId === clubId && c.season === season)) {
    found.push(`on the club's ${season} list`);
  }
  const matchSeasons = player.clubs
    .filter((c) => c.kind === 'match' && c.clubId === clubId && c.season >= season - 1 && c.season <= season)
    .map((c) => c.season);
  if (matchSeasons.length > 0) found.push(`played for the club in ${Math.max(...matchSeasons)}`);
  const drafts = player.clubs.filter((c) => c.kind === 'draft' && c.season <= season);
  const latest = Math.max(...drafts.map((c) => c.season));
  const latestClubs = new Set(drafts.filter((c) => c.season === latest).map((c) => c.clubId));
  if (latestClubs.size === 1 && latestClubs.has(clubId) && draftYearCounts(latest, season)) {
    found.push(`selected by the club in the ${latest} draft`);
  }
  return found;
}

function tiedToAnotherClub(player: DebutantPlayerFacts, clubId: number, season: number): boolean {
  return player.clubs.some((c) => c.kind !== 'draft' && c.season === season && c.clubId !== clubId);
}

function review(reasons: string[], possible: readonly DebutantPlayerFacts[]): DebutantOutcome {
  return { group: 'review', reasons, possiblePlayerIds: [...new Set(possible.map((p) => p.playerId))].sort((a, b) => a - b) };
}

function classifyOne(
  provider: DebutantProviderFacts,
  players: readonly DebutantPlayerFacts[],
  drafts: readonly DebutantDraftFacts[],
): DebutantOutcome {
  const { season } = provider;
  const named = players.filter((p) => p.nameKeys.some((key) => provider.nameKeys.includes(key)));
  const possible = players.filter((p) => couldConflict(p, season));
  const available = possible.filter((p) => p.aflApiProviderId === null);
  const isNear = (p: DebutantPlayerFacts) => !named.includes(p)
    && p.surnameKey !== '' && p.surnameKey === provider.surnameKey
    && p.givenKey !== '' && p.givenKey[0] === provider.givenKey[0];
  const near = available.filter(isNear);
  const persons = drafts.filter((d) => provider.nameKeys.includes(d.nameKey));

  const blockers: string[] = [];
  if (provider.adjudicatedBefore) blockers.push('This provider already has a decision in its history.');
  if (provider.openContradictions > 0) blockers.push('There is an open contradiction about this provider.');
  if (provider.nameKeys.length !== 1) {
    blockers.push(provider.nameKeys.length === 0
      ? 'The source published no name.' : 'The source published more than one name.');
  }
  const clubId = provider.clubIds.length === 1 ? provider.clubIds[0] : null;
  if (clubId === null) {
    blockers.push(provider.clubIds.length > 1
      ? 'The source shows this player at more than one club.' : 'The club could not be identified.');
  }
  if (blockers.length > 0 || clubId === null) return review(blockers, [...named, ...near]);

  if (named.length > 1) {
    return review([`${named.length} registered players have this name.`], [...named, ...near]);
  }

  if (named.length === 1) {
    const [player] = named;
    const reasons: string[] = [];
    if (player.aflApiProviderId !== null) {
      reasons.push('The registered player with this name is already linked to another provider.');
    }
    if (!player.hasStableIdentity) reasons.push('The registered player with this name has no stable identity.');
    if (!playedWithin(player, season, 1)) {
      reasons.push(`The registered player with this name last played in ${player.finalSeason ?? 'an unknown season'}.`);
    }
    if (tiedToAnotherClub(player, clubId, season)) {
      reasons.push(`The registered player with this name is at another club in ${season}.`);
    }
    const because = clubEvidence(player, clubId, season);
    if (because.length === 0) reasons.push('Only the name matches; nothing else ties the registered player to this club.');
    if (near.length > 0) reasons.push('Another available player has a very similar name.');
    if (persons.some((d) => d.playerId !== player.playerId)) {
      reasons.push('A drafted person with this name is not linked to that player and may be someone else.');
    }
    if (reasons.length > 0) return review(reasons, [...named, ...near]);
    return { group: 'link', playerId: player.playerId, because: ['only registered player with this name', ...because] };
  }

  const sameGivenAtClub = available.filter((p) => p.givenKey !== '' && p.givenKey === provider.givenKey
    && clubEvidence(p, clubId, season).length > 0);
  const sameSurnameAtClub = available.filter((p) => !near.includes(p)
    && p.surnameKey !== '' && p.surnameKey === provider.surnameKey && clubEvidence(p, clubId, season).length > 0);
  const nearLinked = possible.filter((p) => p.aflApiProviderId !== null && isNear(p));
  const others = [...near, ...sameGivenAtClub, ...sameSurnameAtClub, ...nearLinked];
  const reasons = ['No registered player has this name.'];
  if (near.length > 0) reasons.push('An available player has a very similar name.');
  if (sameGivenAtClub.length > 0) {
    reasons.push('An available player at this club has the same given name, so the surname may have changed.');
  }
  if (sameSurnameAtClub.length > 0) {
    reasons.push('An available player at this club has the same surname, so the given name may be another form.');
  }
  if (nearLinked.length > 0) {
    reasons.push('A player with a very similar name is linked to another provider, and the source may have issued a new one.');
  }
  const [person] = persons;
  if (persons.length === 0) reasons.push('No draft selection has this name.');
  else if (persons.length > 1) reasons.push('More than one drafted person has this name.');
  else if (!person.open) reasons.push('The draft selection with this name is already linked or decided.');
  else if (person.clubId !== clubId) reasons.push('The draft selection with this name was made by another club.');
  else if (!draftYearCounts(person.draftYear, season)) {
    reasons.push(`The draft selection with this name is from ${person.draftYear}.`);
  } else if (others.length === 0) {
    return {
      group: 'register', draftPickId: person.draftPickId,
      because: ['no registered player has this name', `only drafted person with this name, selected by the club in the ${person.draftYear} draft`],
    };
  }
  return review(reasons, others);
}

export function classifyDebutants(input: {
  providers: readonly DebutantProviderFacts[];
  players: readonly DebutantPlayerFacts[];
  drafts: readonly DebutantDraftFacts[];
}): ReadonlyMap<string, DebutantOutcome> {
  const outcomes = new Map(input.providers.map((provider) =>
    [provider.providerId, classifyOne(provider, input.players, input.drafts)] as const));

  // L8 / R4: a target two unresolved providers could mean is confirmed for neither. Rivals are found by the
  // target's names (aliases included) as well as the provider's own, whether or not they were ready themselves.
  for (const [providerId, outcome] of outcomes) {
    if (outcome.group === 'review') continue;
    const own = input.providers.find((p) => p.providerId === providerId)!;
    const names = new Set([...own.nameKeys, ...(outcome.group === 'link'
      ? input.players.filter((p) => p.playerId === outcome.playerId).flatMap((p) => p.nameKeys)
      : input.drafts.filter((d) => d.draftPickId === outcome.draftPickId).map((d) => d.nameKey))]);
    const rivals = input.providers.filter((p) => p.providerId !== providerId && p.nameKeys.some((key) => names.has(key)));
    if (rivals.length === 0) continue;
    outcomes.set(providerId, {
      group: 'review',
      reasons: [`Another unresolved provider could be the same person (${rivals.map((r) => r.providerId).join(', ')}).`],
      possiblePlayerIds: outcome.group === 'link' ? [outcome.playerId] : [],
    });
  }
  return outcomes;
}
