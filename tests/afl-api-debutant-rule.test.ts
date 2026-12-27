/** AFLDB-ISSUE-332: the bulk-confirmation rule. Each case removes ONE condition of a provider that qualifies. */
import { describe, expect, it } from 'vitest';

import {
  classifyDebutants, DRAFT_EVIDENCE_SEASONS,
  type DebutantDraftFacts, type DebutantPlayerFacts, type DebutantProviderFacts,
} from '../src/lib/acquisition/afl-api-debutant-rule';

const CLUB = 5;
const OTHER_CLUB = 6;
const provider = (over: Partial<DebutantProviderFacts> = {}): DebutantProviderFacts => ({
  providerId: 'CD_I1', nameKeys: ['sam example'], surnameKey: 'example', givenKey: 'sam', clubIds: [CLUB],
  season: 2027, adjudicatedBefore: false, openContradictions: 0, ...over,
});
const player = (over: Partial<DebutantPlayerFacts> = {}): DebutantPlayerFacts => ({
  playerId: 10, nameKeys: ['sam example'], surnameKey: 'example', givenKey: 'sam', hasStableIdentity: true,
  aflApiProviderId: null, games: 0, finalSeason: null, clubs: [{ kind: 'draft', clubId: CLUB, season: 2026 }], ...over,
});
const draft = (over: Partial<DebutantDraftFacts> = {}): DebutantDraftFacts => ({
  draftPersonId: 70, nameKey: 'sam example', open: true, playerId: null, draftPickId: 700, clubId: CLUB, draftYear: 2026, ...over,
});
const one = (p: DebutantProviderFacts, players: DebutantPlayerFacts[], drafts: DebutantDraftFacts[] = []) =>
  classifyDebutants({ providers: [p], players, drafts }).get(p.providerId)!;
const reasonsOf = (outcome: ReturnType<typeof one>) => (outcome.group === 'review' ? outcome.reasons.join(' ') : outcome.group);

describe('rule L: link to a registered player', () => {
  it('qualifies on one name, one player and a draft selection by the club', () => {
    expect(one(provider(), [player()])).toEqual({
      group: 'link', playerId: 10,
      because: ['only registered player with this name', 'selected by the club in the 2026 draft'],
    });
  });

  it.each([
    ['a season list entry', [{ kind: 'season_list', clubId: CLUB, season: 2027 }]],
    ['a match for the club last season', [{ kind: 'match', clubId: CLUB, season: 2026 }]],
  ] as const)('qualifies on %s alone', (_, clubs) => {
    expect(one(provider(), [player({ clubs })]).group).toBe('link');
  });

  it.each<[string, Partial<DebutantProviderFacts>, Partial<DebutantPlayerFacts>, RegExp]>([
    ['L1 an earlier decision', { adjudicatedBefore: true }, {}, /already has a decision/],
    ['L1 an open contradiction', { openContradictions: 1 }, {}, /open contradiction/],
    ['L2 two observed names', { nameKeys: ['sam example', 'samuel example'] }, {}, /more than one name/],
    ['L2 no observed name', { nameKeys: [] }, {}, /no name/],
    ['L2 two clubs', { clubIds: [CLUB, OTHER_CLUB] }, {}, /more than one club/],
    ['L2 an unmapped club', { clubIds: [null] }, {}, /could not be identified/],
    ['L4 another provider', {}, { aflApiProviderId: 'CD_I9' }, /already linked to another provider/],
    ['L4 no stable identity', {}, { hasStableIdentity: false }, /no stable identity/],
    ['L5 a finished career', {}, { games: 40, finalSeason: 2025 }, /last played in 2025/],
    ['L6 no club evidence', {}, { clubs: [] }, /Only the name matches/],
    ['L6 last year\'s list entry', {}, { clubs: [{ kind: 'season_list', clubId: CLUB, season: 2026 }] }, /Only the name matches/],
    ['L6 a match two seasons ago', {}, { clubs: [{ kind: 'match', clubId: CLUB, season: 2025 }] }, /Only the name matches/],
    ['L6 a draft too long ago', {}, { clubs: [{ kind: 'draft', clubId: CLUB, season: 2027 - DRAFT_EVIDENCE_SEASONS - 1 }] }, /Only the name matches/],
    ['L6 a later draft by another club', {}, {
      clubs: [{ kind: 'draft', clubId: CLUB, season: 2024 }, { kind: 'draft', clubId: OTHER_CLUB, season: 2026 }],
    }, /Only the name matches/],
    ['L6 at another club this season', {}, {
      clubs: [{ kind: 'draft', clubId: CLUB, season: 2026 }, { kind: 'season_list', clubId: OTHER_CLUB, season: 2027 }],
    }, /at another club in 2027/],
  ])('refuses %s', (_, p, q, reason) => {
    expect(reasonsOf(one(provider(p), [player(q)]))).toMatch(reason);
  });

  it('L3 refuses two registered players of the name, even when one is long retired, and shows both', () => {
    const outcome = one(provider(), [player(), player({ playerId: 11, games: 50, finalSeason: 1925, clubs: [] })]);
    expect(outcome).toMatchObject({ group: 'review', possiblePlayerIds: [10, 11] });
    expect(reasonsOf(outcome)).toMatch(/2 registered players/);
  });

  it('L3 counts an alias as the name', () => {
    expect(one(provider(), [player({ nameKeys: ['samuel example', 'sam example'] })]).group).toBe('link');
    expect(one(provider(), [player(), player({ playerId: 11, nameKeys: ['bob other', 'sam example'] })]).group).toBe('review');
  });

  it('L7 refuses an available near name, but not one already linked or retired', () => {
    const near = { playerId: 11, nameKeys: ['samuel example'], givenKey: 'samuel' };
    expect(reasonsOf(one(provider(), [player(), player(near)]))).toMatch(/very similar name/);
    expect(one(provider(), [player(), player({ ...near, aflApiProviderId: 'CD_I9' })]).group).toBe('link');
    expect(one(provider(), [player(), player({ ...near, games: 3, finalSeason: 2001 })]).group).toBe('link');
    // A near name who missed last season is still a possible conflict, though too old to be linked by L5.
    expect(one(provider(), [player(), player({ ...near, games: 3, finalSeason: 2024 })]).group).toBe('review');
    expect(one(provider(), [player(), player({ ...near, games: 3, finalSeason: 2023 })]).group).toBe('link');
  });

  it('L8 confirms a player for neither of two providers with the name', () => {
    const outcomes = classifyDebutants({
      providers: [provider(), provider({ providerId: 'CD_I2', clubIds: [OTHER_CLUB] })], players: [player()], drafts: [],
    });
    expect([...outcomes.values()].map((o) => o.group)).toEqual(['review', 'review']);
  });

  it('L8 confirms neither when two providers reach one player by its name and its alias', () => {
    const aliased = player({ nameKeys: ['sam example', 'samuel example'] });
    const other = provider({ providerId: 'CD_I2', nameKeys: ['samuel example'], givenKey: 'samuel' });
    expect(one(other, [aliased]).group).toBe('link'); // either alone would qualify
    const outcomes = classifyDebutants({ providers: [provider(), other], players: [aliased], drafts: [] });
    expect([...outcomes.values()].map((o) => o.group)).toEqual(['review', 'review']);
  });

  it('L9 refuses while a drafted person of the name is not linked to that player', () => {
    expect(one(provider(), [player()], [draft({ open: false, playerId: 10 })]).group).toBe('link'); // the player's own record
    for (const person of [draft(), draft({ open: false }), draft({ open: false, playerId: 11 })]) {
      expect(reasonsOf(one(provider(), [player()], [draft({ draftPersonId: 71, open: false, playerId: 10 }), person])))
        .toMatch(/drafted person with this name is not linked/);
    }
  });

  it('never links a player whose last season is unknown', () => {
    expect(one(provider(), [player({ games: 3, finalSeason: null })]).group).toBe('review');
  });
});

describe('rule R: register from the club\'s own draft selection', () => {
  it('qualifies when nobody has the name and one open selection of the club does', () => {
    expect(one(provider(), [], [draft()])).toMatchObject({ group: 'register', draftPickId: 700 });
  });

  it.each<[string, DebutantDraftFacts[], RegExp]>([
    ['no selection', [], /No draft selection/],
    ['two people of the name', [draft(), draft({ draftPersonId: 71, draftPickId: 701 })], /More than one drafted person/],
    ['a decided selection', [draft({ open: false })], /already linked or decided/],
    ['another club\'s selection', [draft({ clubId: OTHER_CLUB })], /made by another club/],
    ['an old selection', [draft({ draftYear: 2022 })], /from 2022/],
  ])('refuses %s', (_, drafts, reason) => {
    expect(reasonsOf(one(provider(), [], drafts))).toMatch(reason);
  });

  it('refuses a possible renamed or near-named registered player, and shows them', () => {
    const renamed = one(provider(), [player({ nameKeys: ['sam former'], surnameKey: 'former' })], [draft()]);
    expect(renamed).toMatchObject({ group: 'review', possiblePlayerIds: [10] });
    expect(reasonsOf(renamed)).toMatch(/surname may have changed/);
    const near = one(provider(), [player({ nameKeys: ['samuel example'], givenKey: 'samuel', clubs: [] })], [draft()]);
    expect(near).toMatchObject({ group: 'review', possiblePlayerIds: [10] });
  });

  it.each<[string, Partial<DebutantPlayerFacts>, RegExp]>([
    ['another given name with the same surname at the club', { givenKey: 'ted' }, /same surname/],
    ['a near name linked to another provider', { givenKey: 'samuel', aflApiProviderId: 'CD_I9', clubs: [] }, /linked to another provider/],
    ['a near name with games but no known last season', { givenKey: 'samuel', games: 3, finalSeason: null, clubs: [] }, /very similar name/],
  ])('refuses %s, and shows the player', (_, over, reason) => {
    const outcome = one(provider(), [player({ nameKeys: ['other example'], ...over })], [draft()]);
    expect(outcome).toMatchObject({ group: 'review', possiblePlayerIds: [10] });
    expect(reasonsOf(outcome)).toMatch(reason);
  });

  it('still registers beside a same-surname player of another club, and a linked near name long retired', () => {
    const elsewhere = player({ nameKeys: ['ted example'], givenKey: 'ted', clubs: [{ kind: 'draft', clubId: OTHER_CLUB, season: 2026 }] });
    const retired = player({ playerId: 11, nameKeys: ['samuel example'], givenKey: 'samuel', aflApiProviderId: 'CD_I9', games: 9, finalSeason: 2001 });
    expect(one(provider(), [elsewhere, retired], [draft()]).group).toBe('register');
  });

  it('never registers over a retired namesake', () => {
    expect(one(provider(), [player({ games: 90, finalSeason: 1961, clubs: [] })], [draft()]).group).toBe('review');
  });

  it('R4 registers for neither of two providers with the name', () => {
    const outcomes = classifyDebutants({ providers: [provider(), provider({ providerId: 'CD_I2' })], players: [], drafts: [draft()] });
    expect([...outcomes.values()].map((o) => o.group)).toEqual(['review', 'review']);
  });

  it('R4 registers for neither when two providers reach one drafted person by two names', () => {
    const both = [draft(), draft({ nameKey: 'samuel example' })];
    const other = provider({ providerId: 'CD_I2', nameKeys: ['samuel example'], givenKey: 'samuel' });
    expect(one(other, [], both).group).toBe('register');
    const outcomes = classifyDebutants({ providers: [provider(), other], players: [], drafts: both });
    expect([...outcomes.values()].map((o) => o.group)).toEqual(['review', 'review']);
  });
});
