import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

/**
 * Regression test for AFLDB-ISSUE-168: the suggested-player link on
 * /admin/player-links was built as `/players/${match.playerSlug}`, omitting
 * the `-${id}` the canonical route requires (see playerPath in
 * src/lib/format.ts, and every other call site). This exercises the page
 * end to end with faked queries so the assertion is against the actual
 * rendered href, not a hand-copied string.
 */

const mocks = vi.hoisted(() => ({
  requireCapability: vi.fn(async () => undefined),
  listUnresolvedLinks: vi.fn(),
  listConfirmedUnlinked: vi.fn(),
  listSuggestions: vi.fn(),
  readBestSuggestions: vi.fn(),
  readSuggestionsForEntities: vi.fn(),
  readSourceDetails: vi.fn(),
  readPlayerSummaries: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({ requireCapability: mocks.requireCapability }));
vi.mock('@/db/client', () => ({ sql: vi.fn() }));

vi.mock('@/db/queries/player-links', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/db/queries/player-links')>();
  return {
    ...actual,
    listUnresolvedLinks: mocks.listUnresolvedLinks,
    listConfirmedUnlinked: mocks.listConfirmedUnlinked,
    listSuggestions: mocks.listSuggestions,
  };
});

vi.mock('@/db/queries/player-match-candidates', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/db/queries/player-match-candidates')>();
  return {
    ...actual,
    readBestSuggestions: mocks.readBestSuggestions,
    readSuggestionsForEntities: mocks.readSuggestionsForEntities,
    readSourceDetails: mocks.readSourceDetails,
    readPlayerSummaries: mocks.readPlayerSummaries,
  };
});

// Client-only leaf components pull in useRouter/useActionState, which have
// no app-router context in a plain unit test and are irrelevant to the
// suggested-player link this test targets.
vi.mock('@/app/admin/player-links/RefreshSuggestionsControls', () => ({
  RefreshSuggestionsControls: () => null,
}));
vi.mock('@/app/admin/player-links/SuggestionControls', () => ({ SuggestionControls: () => null }));
vi.mock('@/app/admin/player-links/ResolvePanel', () => ({ ResolvePanel: () => null }));

import PlayerLinksPage from '@/app/admin/player-links/page';
import { ALGORITHM_VERSION } from '@/lib/player-matching/confidence';

const QUEUE_ROW = {
  targetTable: 'award_winners' as const,
  targetId: 1,
  playerName: 'John Smith',
  linkStatus: 'unresolved',
  context: 'Best and Fairest · 1990 · Richmond',
  resolutionEntityType: 'award_winners',
  resolutionEntityId: 1,
};

const MATCH = {
  resolutionEntityType: 'award_winners',
  resolutionEntityId: 1,
  targetTable: 'award_winners' as const,
  targetId: 1,
  rank: 1,
  playerId: 42,
  playerName: 'Jonathan Smith',
  playerSlug: 'jonathan-smith',
  score: 85,
  band: 'high',
  gap: 10,
  nearTies: 0,
  ambiguous: false,
  hardConflict: false,
  bulkEligible: false,
  evidence: [],
  conflicts: [],
  algorithmVersion: ALGORITHM_VERSION,
  computedAt: new Date('2026-09-01T00:00:00Z'),
};

async function renderPage(
  searchParams: Record<string, string> = {},
  rows: Array<Record<string, unknown>> = [QUEUE_ROW],
) {
  mocks.listUnresolvedLinks.mockResolvedValue(rows);
  mocks.listConfirmedUnlinked.mockResolvedValue(new Set());
  mocks.listSuggestions.mockResolvedValue([]);
  mocks.readBestSuggestions.mockResolvedValue(new Map([['award_winners:1', MATCH]]));
  mocks.readSuggestionsForEntities.mockResolvedValue(new Map());
  mocks.readSourceDetails.mockResolvedValue(new Map());
  mocks.readPlayerSummaries.mockResolvedValue(new Map([[42, {
    playerId: 42,
    displayName: 'Jonathan Smith',
    slug: 'jonathan-smith',
    debutSeason: 1985,
    finalSeason: 1995,
    games: 200,
    goals: 150,
    clubs: ['Richmond'],
  }]]));

  const element = await PlayerLinksPage({ searchParams: Promise.resolve(searchParams) });
  return renderToStaticMarkup(element);
}

describe('PlayerLinksPage suggestion link', () => {
  it('links to the canonical slug-id player route, not the bare slug', async () => {
    const html = await renderPage();
    expect(html).toContain('href="/players/jonathan-smith-42"');
    expect(html).not.toContain('href="/players/jonathan-smith"');
  });
});

/**
 * AFLDB-ISSUE-380: DraftGuru stores draft names with U+00A0 between given
 * name and surname, so `q=nick stevens` (ordinary space) listed nothing while
 * the same query typed with U+00A0 found pick 5989. Both spellings must find
 * the pick, and the filter stays a case-insensitive substring test.
 */
describe('AFLDB-ISSUE-380: queue search treats U+00A0 as a space', () => {
  const DRAFT_ROW = {
    targetTable: 'draft_picks' as const,
    targetId: 5989,
    playerName: 'Nick Stevens',
    linkStatus: 'unresolved',
    context: null,
    resolutionEntityType: 'draft_persons',
    resolutionEntityId: 9001,
  };
  const OTHER_ROW = { ...QUEUE_ROW, targetId: 7001, resolutionEntityId: 7001 };
  const PICK = 'data-target-id="5989"';
  const OTHER = 'data-target-id="7001"';

  it.each([
    ['ordinary space', 'nick stevens'],
    ['non-breaking space', 'nick stevens'],
    ['mixed case', 'Nick Stevens'],
  ])('finds the pick when the query uses an %s', async (_label, q) => {
    const html = await renderPage({ q }, [DRAFT_ROW, OTHER_ROW]);
    expect(html).toContain(PICK);
    expect(html).not.toContain(OTHER);
  });

  it.each([
    ['surname fragment', 'stev'],
    ['fragment spanning the space', 'ck st'],
  ])('keeps substring matching: %s', async (_label, q) => {
    const html = await renderPage({ q }, [DRAFT_ROW, OTHER_ROW]);
    expect(html).toContain(PICK);
    expect(html).not.toContain(OTHER);
  });

  it('still excludes rows that do not contain the query', async () => {
    const html = await renderPage({ q: 'nick smith' }, [DRAFT_ROW, OTHER_ROW]);
    expect(html).not.toContain(PICK);
    expect(html).not.toContain(OTHER);
  });
});

/**
 * AFLDB-ISSUE-382 D-382-1 (a): the queue hides, by default, the draft rows
 * the query flagged `hiddenByDefault` (draft person reports 0 games and has no
 * name, alias or punctuation-loosened candidate), one `zeroGame=show` filter
 * away. The flag itself is decided in SQL (SQL shape: tests/player-link-mutations
 * .test.ts; real database: tests/integration/admin-draft.test.ts); this block proves the
 * page's handling of it: the default, the toggle, the count, the shared
 * filtered set, and that nothing without the flag is ever hidden.
 */
describe('AFLDB-ISSUE-382: zero-game draft rows with no candidate are hidden by default', () => {
  const draft = (id: number, name: string, hiddenByDefault?: boolean) => ({
    targetTable: 'draft_picks' as const,
    targetId: id,
    playerName: name,
    linkStatus: 'unmatched',
    context: 'National · 1989',
    resolutionEntityType: 'draft_person',
    resolutionEntityId: id,
    ...(hiddenByDefault === undefined ? {} : { hiddenByDefault }),
  });
  const HIDDEN_A = draft(8001, 'Zero Gamer', true);
  const HIDDEN_B = draft(8002, 'Another Gamer', true);
  // Gary Stevens shape: 0 games, but a canonical player shares the name, so
  // the query leaves the flag false and the row must stay visible.
  const WITH_CANDIDATE = draft(8003, 'Gary Stevens', false);
  // A caller that does not set the flag at all is never hidden.
  const UNFLAGGED = draft(8004, 'Unflagged Pick');
  const ROWS = [QUEUE_ROW, HIDDEN_A, HIDDEN_B, WITH_CANDIDATE, UNFLAGGED];
  /** The href of the anchor whose visible text is exactly `text`, as rendered. */
  const hrefOf = (html: string, text: string) =>
    html.match(new RegExp(`<a [^>]*href="([^"]*)"[^>]*>${text}</a>`))?.[1];
  const checkboxes = (html: string) => (html.match(/bulk-resolve-cb/g) ?? []).length;

  it('hides the flagged rows by default and keeps every other row', async () => {
    const html = await renderPage({}, ROWS);
    expect(html).not.toContain('data-target-id="8001"');
    expect(html).not.toContain('data-target-id="8002"');
    expect(html).toContain('data-target-id="8003"');
    expect(html).toContain('data-target-id="8004"');
    expect(html).toContain('data-target-id="1"');
  });

  it('states the hidden count and links to the shown view', async () => {
    const html = await renderPage({}, ROWS);
    expect(html).toContain(
      '2 zero-game draft rows with no name or alias candidate are hidden. ',
    );
    expect(hrefOf(html, 'Show them')).toBe('/admin/player-links?zeroGame=show');
  });

  it('shows the flagged rows with zeroGame=show, says so, and links back', async () => {
    const html = await renderPage({ zeroGame: 'show' }, ROWS);
    for (const id of [8001, 8002, 8003, 8004, 1]) {
      expect(html).toContain(`data-target-id="${id}"`);
    }
    expect(html).toContain('Showing 2 zero-game draft rows with no name or alias candidate. ');
    expect(hrefOf(html, 'Hide them')).toBe('/admin/player-links');
    expect(html).not.toContain('are hidden');
  });

  it('only the exact value "show" reveals them', async () => {
    const html = await renderPage({ zeroGame: '1' }, ROWS);
    expect(html).not.toContain('data-target-id="8001"');
    expect(html).toContain('are hidden.');
  });

  it('keeps the other filters in the toggle link and in the filter links once shown', async () => {
    const hidden = await renderPage({ table: 'draft_picks', q: 'er' }, ROWS);
    expect(hrefOf(hidden, 'Show them'))
      .toBe('/admin/player-links?table=draft_picks&amp;q=er&amp;zeroGame=show');
    const shown = await renderPage({ table: 'draft_picks', q: 'er', zeroGame: 'show' }, ROWS);
    expect(hrefOf(shown, 'Hide them')).toBe('/admin/player-links?table=draft_picks&amp;q=er');
    // The table filter links and the search form must not silently collapse the rows again.
    expect(hrefOf(shown, 'Award winners'))
      .toBe('/admin/player-links?table=award_winners&amp;q=er&amp;zeroGame=show');
    expect(shown).toContain('name="zeroGame" value="show"');
    // And with the default view the form carries no zeroGame field.
    expect(hidden).not.toContain('name="zeroGame"');
  });

  it('band counts, the bulk count and pagination describe the same filtered set', async () => {
    // QUEUE_ROW is "High"; the draft rows have no cached suggestion.
    const collapsed = await renderPage({}, ROWS);
    expect(collapsed).toContain('High (1)');
    expect(collapsed).toContain('No suggestion (2)');
    expect(checkboxes(collapsed)).toBe(3);
    const expanded = await renderPage({ zeroGame: 'show' }, ROWS);
    expect(expanded).toContain('No suggestion (4)');
    expect(checkboxes(expanded)).toBe(5);

    // 60 hidden rows plus one visible row is ONE page by default and TWO
    // pages (PAGE_SIZE 50) once shown: the pager reads the filtered set.
    const many = [
      WITH_CANDIDATE,
      ...Array.from({ length: 60 }, (_, i) => draft(9000 + i, `Bulk Hidden ${i}`, true)),
    ];
    expect(await renderPage({}, many)).not.toContain('Page 1 of');
    expect(await renderPage({ zeroGame: 'show' }, many)).toContain('Page 1 of 2');
  });

  it('counts only the hidden rows the current search matches, and shows no notice when none', async () => {
    const searched = await renderPage({ q: 'another' }, ROWS);
    expect(searched).toContain('1 zero-game draft row with no name or alias candidate is hidden.');
    const none = await renderPage({ q: 'stevens' }, ROWS);
    expect(none).toContain('data-target-id="8003"');
    expect(none).not.toContain('zero-game draft');
  });

  it('prints no notice and hides nothing when no row is flagged', async () => {
    const html = await renderPage({}, [QUEUE_ROW, WITH_CANDIDATE, UNFLAGGED]);
    expect(html).not.toContain('zero-game draft');
    expect(html).toContain('data-target-id="8003"');
  });
});

/**
 * AFLDB-ISSUE-235 §10.1 B1-B4, B3b — the afl_api admin pages, DB-free.
 * `AflApiAdjudicationForm` (the write surface) is mocked to `null` here, the same way
 * `ResolvePanel` is mocked above: these tests are about the SERVER-RENDERED page content
 * (no bulk/suggestion/confirm-unlinked control anywhere, the honours queue untouched), not
 * about `useRouter`/`useActionState`, which need real App Router context this unit test
 * harness does not provide.
 */
const aflApiMocks = vi.hoisted(() => ({
  listAflApiUnresolvedProviders: vi.fn(),
  readAflApiProviderEvidence: vi.fn(),
  readAflApiAdjudicationHistory: vi.fn(),
}));

vi.mock('@/db/queries/afl-api-player-links', () => ({
  listAflApiUnresolvedProviders: aflApiMocks.listAflApiUnresolvedProviders,
  readAflApiProviderEvidence: aflApiMocks.readAflApiProviderEvidence,
  readAflApiAdjudicationHistory: aflApiMocks.readAflApiAdjudicationHistory,
}));
const debutantMocks = vi.hoisted(() => ({ readDebutantQueue: vi.fn() }));
vi.mock('@/db/queries/afl-api-debutants', () => ({
  readDebutantQueue: debutantMocks.readDebutantQueue, confirmDebutants: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('@/app/admin/player-links/afl-api/AflApiAdjudicationForm', () => ({
  AflApiAdjudicationForm: () => null,
}));

const debutantRow = (providerId: string, outcome: Record<string, unknown>) => ({
  providerId, givenName: 'Matt', surname: 'Taberner', clubNames: ['Fremantle'], jumperNumbers: [23],
  fingerprint: 'f'.repeat(64), outcome,
});
const debutantQueue = (rows: ReturnType<typeof debutantRow>[]) => ({
  rows, players: new Map(), awaitingSettle: [], anomalous: [],
  selections: new Map([[9, { name: 'Matt Taberner', draftYear: 2025, draftType: 'National Draft' }]]),
});

describe('AFLDB-ISSUE-235: AFL API admin pages', () => {
  it('B2 — the list page empty state renders', async () => {
    const { default: AflApiPlayerLinksPage } = await import('@/app/admin/player-links/afl-api/page');
    debutantMocks.readDebutantQueue.mockResolvedValueOnce(debutantQueue([]));
    const html = renderToStaticMarkup(await AflApiPlayerLinksPage());
    expect(html).toContain('No players are ready to confirm together.');
    expect(html).toContain('Needs individual review (0)');
    expect(html).not.toMatch(/<(form|button|input)/);
  });

  // AFLDB-ISSUE-332 replaced D9 on this page, for players that meet the rule and for nobody else.
  it('B1, B4 — a player who needs individual review gets a reason and no control to confirm them', async () => {
    const { default: AflApiPlayerLinksPage } = await import('@/app/admin/player-links/afl-api/page');
    debutantMocks.readDebutantQueue.mockResolvedValueOnce(debutantQueue([debutantRow('CD_I700', {
      group: 'review', reasons: ['2 registered players have this name.'], possiblePlayerIds: [],
    })]));
    const html = renderToStaticMarkup(await AflApiPlayerLinksPage());
    expect(html).toContain('2 registered players have this name.');
    expect(html).toContain('href="/admin/player-links/afl-api/CD_I700"');
    expect(html).not.toMatch(/<(form|button|input)/);
    for (const table of ['award_winners', 'award_nominations', 'hall_of_fame', 'honour_team_members', 'captaincies', 'draft_picks']) {
      expect(html).not.toContain(table);
    }
  });

  it('AFLDB-ISSUE-332 — a ready player arrives unticked, with evidence, and nothing can be submitted yet', async () => {
    const { default: AflApiPlayerLinksPage } = await import('@/app/admin/player-links/afl-api/page');
    debutantMocks.readDebutantQueue.mockResolvedValueOnce(debutantQueue([
      debutantRow('CD_I701', { group: 'register', draftPickId: 9, because: ['drafted by this club in 2025'] }),
      debutantRow('CD_I702', { group: 'review', reasons: ['Not sure.'], possiblePlayerIds: [] }),
    ]));
    const html = renderToStaticMarkup(await AflApiPlayerLinksPage());
    expect(html).toContain('drafted by this club in 2025');
    expect(html).toContain('adds a new player, who is public at once. Revoking the link later does not');
    const boxes = html.match(/<input[^>]*type="checkbox"[^>]*>/g);
    expect(boxes).toHaveLength(1); // the ready row only, and no "select all"
    expect(boxes![0]).not.toContain('checked');
    expect(html).toContain('name="confirmations" value="[]"');
    expect(html.match(/<button[^>]*>/g)).toEqual([expect.stringContaining('disabled')]);
  });

  it('B1 — the detail page renders no bulk/suggestion/confirm-unlinked control', async () => {
    const { default: AflApiProviderDetailPage } = await import('@/app/admin/player-links/afl-api/[providerId]/page');
    aflApiMocks.readAflApiProviderEvidence.mockResolvedValueOnce({
      providerId: 'CD_I700', state: 'U1', existing: null,
      observedGivenName: 'Matt', observedSurname: 'Taberner',
      teamIds: [], seasons: [2026], jumperNumbers: [23],
      matches: [], classification: null, candidatePlayerIds: [],
      playerSummaries: new Map(), playerStableIdentity: new Map(),
      openContradictions: [], pendingCandidates: [{ id: 1, sourceVersionSeq: 5 }],
      latestAdjudicationId: null,
    });
    aflApiMocks.readAflApiAdjudicationHistory.mockResolvedValueOnce([]);
    const html = renderToStaticMarkup(
      await AflApiProviderDetailPage({ params: Promise.resolve({ providerId: 'CD_I700' }) }),
    );
    expect(html).not.toMatch(/bulk/i);
    expect(html).not.toMatch(/suggestion/i);
    expect(html).not.toMatch(/confirm.?unlink/i);
    // Display-only labelling on the observed name (D11).
    expect(html).toContain('display-only');
  });

  it('B4 — LINK_TARGET_TABLES is unchanged, and afl_api is not a link target table', async () => {
    const { LINK_TARGET_TABLES } = await import('@/db/queries/player-links');
    expect(LINK_TARGET_TABLES).toEqual([
      'award_winners', 'award_nominations', 'hall_of_fame', 'honour_team_members',
      'captaincies', 'player_achievements', 'draft_picks',
    ]);
    expect((LINK_TARGET_TABLES as readonly string[])).not.toContain('afl_api');
    expect((LINK_TARGET_TABLES as readonly string[])).not.toContain('external_identities');
  });

  it('B3b (R7) — AflApiAdjudicationForm does not import ResolveControls, its PlayerPicker is never seeded, and it sends no name field', () => {
    const source = readFileSync(
      join(process.cwd(), 'src', 'app', 'admin', 'player-links', 'afl-api', 'AflApiAdjudicationForm.tsx'), 'utf8',
    );
    // The doc comment names ResolveControls to explain the DEVIATION from it; only an
    // actual import or usage would defeat R7, so strip line comments before checking.
    const withoutLineComments = source.split('\n').filter((l) => !l.trim().startsWith('*') && !l.trim().startsWith('//')).join('\n');
    expect(withoutLineComments).not.toMatch(/ResolveControls/);
    // PlayerPicker is rendered with no initialSelected -- an empty query even when the
    // provider's observed name is present in the page data (observedSurnameForDisplay is a
    // prop, read only for the acknowledgement checkbox's text, never passed to PlayerPicker).
    expect(source).toMatch(/<PlayerPicker\s+label="[^"]*"\s+onSelect=\{setPicked\}\s*\/>/);
    // Exactly one PlayerPicker JSX tag, self-closing, carrying only label/onSelect --
    // checked directly rather than by scanning outward from it (which would also match
    // prose in the doc comment above, an easy false pass/fail either way).
    const playerPickerTags = [...source.matchAll(/<PlayerPicker\b[^>]*\/>/g)];
    expect(playerPickerTags).toHaveLength(1);
    expect(playerPickerTags[0][0]).not.toMatch(/initialSelected|observedSurname|observedGivenName/);
    // No name field is ever posted -- only providerId/playerId/note/surnameAcknowledged/fingerprint.
    expect(source.match(/name="[a-zA-Z]+"/g)?.sort()).toEqual([
      'name="fingerprint"', 'name="fingerprint"', 'name="note"', 'name="note"',
      'name="playerId"', 'name="providerId"', 'name="providerId"', 'name="surnameAcknowledged"',
    ]);
  });

  it('A6, A8 — every action calls requireCapability first and never calls revalidatePath', () => {
    const source = readFileSync(
      join(process.cwd(), 'src', 'app', 'admin', 'player-links', 'afl-api', 'actions.ts'), 'utf8',
    );
    const withoutLineComments = source.split('\n').filter((l) => !l.trim().startsWith('*') && !l.trim().startsWith('//')).join('\n');
    expect(withoutLineComments).not.toMatch(/revalidatePath|revalidatePublicLinkPages|next\/cache/);
    const linkFn = source.slice(source.indexOf('export async function linkAflApiPlayer'));
    expect(linkFn.indexOf('requireCapability')).toBeLessThan(linkFn.indexOf('linkAflApiProvider('));
    const revokeFn = source.slice(source.indexOf('export async function revokeAflApiPlayerLink'));
    expect(revokeFn.indexOf('requireCapability')).toBeLessThan(revokeFn.indexOf('revokeAflApiLink('));
    // AFLDB-ISSUE-332: the list confirmation has its own guard, and its registrations refresh the public
    // pages through the browser follow-up of AFLDB-ISSUE-308.
    const listFn = source.slice(source.indexOf('export async function confirmAflApiDebutants'));
    expect(listFn).toMatch(/^[^{]*\{\s*const admin = await requireCapability\('data\.playerLinks'\);/);
    const form = readFileSync(
      join(process.cwd(), 'src', 'app', 'admin', 'player-links', 'afl-api', 'DebutantConfirmForm.tsx'), 'utf8',
    );
    expect(form).toMatch(/result\.registered\)\) void postPublicRevalidate\(\);\s*router\.refresh\(\);\s*\}, \[state, router\]\);/);
  });

  it('A7 — the actions read only providerId/playerId/note/surnameAcknowledged/fingerprint, and the ticked rows, from the posted form', () => {
    const source = readFileSync(
      join(process.cwd(), 'src', 'app', 'admin', 'player-links', 'afl-api', 'actions.ts'), 'utf8',
    );
    // Two access shapes: a direct formData.get('x') (playerId) and the stringField(formData,
    // 'x') helper (everything else) -- both must be counted, or this test would silently
    // pass while missing exactly the indirection a careless refactor might introduce.
    const direct = [...source.matchAll(/formData\.get\('([a-zA-Z]+)'\)/g)].map((m) => m[1]);
    const viaHelper = [...source.matchAll(/stringField\(formData, '([a-zA-Z]+)'\)/g)].map((m) => m[1]);
    expect([...new Set([...direct, ...viaHelper])].sort()).toEqual([
      'confirmations', 'fingerprint', 'note', 'playerId', 'providerId', 'surnameAcknowledged',
    ]);
    // Of each ticked row, only these (AFLDB-ISSUE-332): no name, score or reason from the browser.
    expect(source).toContain('const { providerId, group, targetId, fingerprint } = entry;');
    expect(source).not.toMatch(/(formData\.get|stringField\(formData,) ?\(?'(name|score|status|observedName|observedSurname)'\)/);
  });
});
