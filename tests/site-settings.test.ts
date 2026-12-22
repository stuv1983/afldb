/**
 * The settings parsers, which is where the risk in migration 034 actually
 * lives: these values arrive from a jsonb column that a previous deploy — or
 * a hand-run UPDATE — may have written, and they are read on the one page
 * every visitor lands on. Every case below is "what the front page does when
 * the stored value is not what this build expects".
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { readFileSync } from 'node:fs';

import {
  comboboxKey,
  fittingPlaceholders,
  focusLeaves,
  placeholderMotion,
  prefersReducedMotion,
  subscribeReducedMotion,
  suggestionsOpenAfterFetch,
} from '@/components/SearchBox';

import { DEFAULT_SITE_FOOTER } from '@/lib/site-content';
import {
  HOME_RECORD_CATALOGUE,
  homeRecordOptionGroups,
} from '@/lib/home-records';
import {
  DEFAULT_AFL_PLACEHOLDERS,
  DEFAULT_AFLW_PLACEHOLDERS,
  DEFAULT_EARLY_ACCESS_INTRO,
  DEFAULT_EARLY_ACCESS_NOTIFY_TO,
  DEFAULT_EARLY_ACCESS_QUESTIONS,
  DEFAULT_GRID_AUDIENCE,
  DEFAULT_HOME_LAYOUT,
  DEFAULT_HOME_RECORD,
  DEFAULT_PAGE_INTROS,
  DEFAULT_PLACEHOLDER_INTERVAL,
  DEFAULT_SEARCH_ANIMATION,
  DEFAULT_SITE_DESIGN,
  DEFAULT_SITE_LAYOUT,
  DEFAULT_SITE_THEME,
  EARLY_ACCESS_LIMITS,
  HOME_SECTIONS,
  SETTING_KEYS,
  SITE_DESIGNS,
  SITE_DESIGN_READINESS,
  homeSectionRows,
  isSiteDesign,
  parseAflwLeaders,
  parseEarlyAccessNotifyTo,
  parseEarlyAccessQuestions,
  parseGridAudience,
  parseHomeLayout,
  parseHomeRecord,
  parsePlaceholderInterval,
  parsePlaceholders,
  parseSearchAnimation,
  parseSiteDesign,
  parseSiteLayout,
  parseSiteSettings,
  visibleHomeSections,
  type HomeSectionId,
} from '@/lib/site-settings';

const ALL = HOME_SECTIONS.map((section) => section.id);

describe('parseHomeLayout', () => {
  it('falls back to the default for a missing or non-object value', () => {
    expect(parseHomeLayout(undefined)).toEqual(DEFAULT_HOME_LAYOUT);
    expect(parseHomeLayout(null)).toEqual(DEFAULT_HOME_LAYOUT);
    expect(parseHomeLayout('browse')).toEqual(DEFAULT_HOME_LAYOUT);
    expect(parseHomeLayout(42)).toEqual(DEFAULT_HOME_LAYOUT);
  });

  it('keeps a stored order and appends sections it has never heard of', () => {
    // What a settings row written before a section existed looks like.
    const layout = parseHomeLayout({ order: ['browse', 'stats'], hidden: [] });
    expect(layout.order.slice(0, 2)).toEqual(['browse', 'stats']);
    expect([...layout.order].sort()).toEqual([...ALL].sort());
  });

  it('drops ids this build no longer has', () => {
    const layout = parseHomeLayout({ order: ['ticker', 'browse'], hidden: ['ticker'] });
    expect(layout.order).not.toContain('ticker');
    expect(layout.hidden).toEqual([]);
    expect(layout.order[0]).toBe('browse');
  });

  it('renders a repeated id once', () => {
    const layout = parseHomeLayout({ order: ['vault', 'vault', 'stats'] });
    expect(layout.order.filter((id) => id === 'vault')).toHaveLength(1);
  });

  it('hides only what is asked for', () => {
    const layout = parseHomeLayout({ order: ALL, hidden: ['record'] });
    expect(visibleHomeSections(layout)).toEqual(ALL.filter((id) => id !== 'record'));
  });
});

describe('homeSectionRows', () => {
  it('pairs the two adjacent panels into one split row', () => {
    expect(homeSectionRows(ALL)).toEqual([['stats'], ['vault', 'record'], ['browse']]);
  });

  it('gives a lone panel a row of its own', () => {
    expect(homeSectionRows(['stats', 'vault', 'browse'])).toEqual([
      ['stats'], ['vault'], ['browse'],
    ]);
  });

  it('does not pair panels that are not adjacent', () => {
    const order: HomeSectionId[] = ['vault', 'browse', 'record'];
    expect(homeSectionRows(order)).toEqual([['vault'], ['browse'], ['record']]);
  });

  it('never puts three in a row', () => {
    // Guards the layout rule rather than today's section list: a third panel
    // must start a new split, not squeeze into a two-column grid.
    for (const row of homeSectionRows(['vault', 'record', 'vault'] as HomeSectionId[])) {
      expect(row.length).toBeLessThanOrEqual(2);
    }
  });
});

describe('single-value settings', () => {
  it('accepts every legacy record value and representative expanded domains', () => {
    for (const value of [
      'most-goals', 'most-games', 'most-finals', 'most-premierships',
      'most-brownlow-votes',
    ]) {
      expect(parseHomeRecord(value)).toBe(value);
    }
    expect(parseHomeRecord('most-goals-in-a-game')).toBe('most-goals-in-a-game');
    expect(parseHomeRecord('coach-most-wins')).toBe('coach-most-wins');
    expect(parseHomeRecord('venue-most-finals')).toBe('venue-most-finals');
    expect(parseHomeRecord('after-siren-most-goals')).toBe('after-siren-most-goals');
    expect(parseHomeRecord('first-kick-most-consecutive-goals'))
      .toBe('first-kick-most-consecutive-goals');
  });

  it('falls back safely for stale and malformed record values', () => {
    for (const value of ['most-marks', 'constructor', '', null, 42, {}]) {
      expect(parseHomeRecord(value)).toBe(DEFAULT_HOME_RECORD);
    }
  });

  it('falls back to super admins when the audience is unrecognised', () => {
    // The consequential direction: a bad value must never open the page up.
    expect(parseGridAudience('everyone')).toBe(DEFAULT_GRID_AUDIENCE);
    expect(parseGridAudience(null)).toBe(DEFAULT_GRID_AUDIENCE);
    expect(parseGridAudience('')).toBe(DEFAULT_GRID_AUDIENCE);
    expect(DEFAULT_GRID_AUDIENCE).toBe('super_admin');
    expect(parseGridAudience('public')).toBe('public');
  });

  it('accepts the AFLW leader categories and nothing else', () => {
    expect(parseAflwLeaders('tackles')).toBe('tackles');
    expect(parseAflwLeaders('metres_gained')).toBe('goals');
  });
});

describe('home record catalogue', () => {
  it('has unique stable values and a complete provider/render contract', () => {
    const values = HOME_RECORD_CATALOGUE.map((entry) => entry.value);
    expect(new Set(values).size).toBe(values.length);

    for (const entry of HOME_RECORD_CATALOGUE) {
      expect(entry.adminLabel).toBeTruthy();
      expect(entry.publicTitle).toBeTruthy();
      expect(entry.definition).toBeTruthy();
      expect(entry.unit).toBeTruthy();
      expect(entry.provider.kind).toBeTruthy();
      expect(entry.renderKind).toBeTruthy();
      const expectedRender = {
        career: 'player-total',
        match: 'player-match',
        season: 'player-season',
        coach: 'coach-total',
        venue: 'venue-total',
        'after-siren': 'special-player-total',
        'first-kick': 'special-player-total',
      } as const;
      expect(entry.renderKind).toBe(expectedRender[entry.provider.kind]);
    }
  });

  it('builds manageable admin groups with representative expanded options', () => {
    const groups = homeRecordOptionGroups();
    expect(groups.map((group) => group.label)).toEqual([
      'Players — Career', 'Players — Match', 'Players — Season',
      'Coaches', 'Venues', 'Special records',
    ]);
    expect(groups.find((group) => group.id === 'coaches')?.options)
      .toContainEqual({ value: 'coach-most-wins', label: 'Most Wins Coached' });
    expect(groups.find((group) => group.id === 'venues')?.options)
      .toContainEqual({ value: 'venue-most-finals', label: 'Most Finals Hosted' });
  });
});

describe('parseSiteSettings', () => {
  it('supplies every default from an empty table', () => {
    expect(parseSiteSettings([])).toEqual({
      homeLayout: DEFAULT_HOME_LAYOUT,
      homeRecord: DEFAULT_HOME_RECORD,
      aflwLeaders: 'goals',
      gridAudience: DEFAULT_GRID_AUDIENCE,
      earlyAccessOpen: false,
      earlyAccessIntro: DEFAULT_EARLY_ACCESS_INTRO,
      earlyAccessQuestions: DEFAULT_EARLY_ACCESS_QUESTIONS,
      earlyAccessNotify: false,
      earlyAccessNotifyTo: DEFAULT_EARLY_ACCESS_NOTIFY_TO,
      footer: DEFAULT_SITE_FOOTER,
      searchPlaceholdersAfl: DEFAULT_AFL_PLACEHOLDERS,
      searchPlaceholdersAflw: DEFAULT_AFLW_PLACEHOLDERS,
      searchPlaceholderInterval: DEFAULT_PLACEHOLDER_INTERVAL,
      searchPlaceholderAnimation: DEFAULT_SEARCH_ANIMATION,
      pageIntros: DEFAULT_PAGE_INTROS,
      frontendTheme: DEFAULT_SITE_THEME,
      frontendLayout: DEFAULT_SITE_LAYOUT,
      frontendDesign: DEFAULT_SITE_DESIGN,
      // The AFL API write-path switches default OFF (src/lib/site-settings.ts: they gate a WRITE
      // path and must never fail open). Pinned as literals so a default that silently turned
      // acquisition on would fail here.
      aflApiCurrentSeasonEnabled: false,
      aflApiBrownlowEnabled: false,
    });
  });

  it('ISSUE-395: the default footer names every not-recorded glyph and separates NULL from a recorded zero', () => {
    const lines = parseSiteSettings([]).footer.lines;
    expect(lines).toHaveLength(3);
    expect(lines[2]).toBe(
      'Statistics that were not recorded are shown as “—”, “n/r” or “not rec.”, depending on the '
      + 'site design. A zero means the statistic was recorded and the result was zero.',
    );
    // The retired wording claimed "—" was the only glyph.
    expect(lines.join(' ')).not.toContain('not collected in a given era');
  });

  it('reads a jsonb column handed back as raw text', () => {
    // The shape the postgres.js client this project uses actually returns:
    // the five characters `"admin"`, and an object as its serialisation.
    // Reading these as opaque strings is what made every saved setting
    // silently fall back to its default — caught on the dev server, because
    // falling back is also the correct behaviour for a value we do not
    // recognise, so nothing looked broken except that saving did nothing.
    const settings = parseSiteSettings([
      { key: SETTING_KEYS.gridAudience, value: '"admin"' },
      { key: SETTING_KEYS.homeLayout, value: '{"order":["browse","stats"],"hidden":["stats"]}' },
    ]);
    expect(settings.gridAudience).toBe('admin');
    expect(settings.homeLayout.order.slice(0, 2)).toEqual(['browse', 'stats']);
    expect(settings.homeLayout.hidden).toEqual(['stats']);
  });

  it('reads the same values from a client that decodes jsonb itself', () => {
    // The other half of that fix: a driver upgrade must not flip the
    // behaviour back, so an already-decoded value has to work too.
    const settings = parseSiteSettings([
      { key: SETTING_KEYS.gridAudience, value: 'admin' },
      { key: SETTING_KEYS.homeLayout, value: { order: ['browse', 'stats'], hidden: ['stats'] } },
    ]);
    expect(settings.gridAudience).toBe('admin');
    expect(settings.homeLayout.order.slice(0, 2)).toEqual(['browse', 'stats']);
    expect(settings.homeLayout.hidden).toEqual(['stats']);
  });

  it('reads each key independently', () => {
    const settings = parseSiteSettings([
      { key: SETTING_KEYS.gridAudience, value: 'admin' },
      { key: SETTING_KEYS.homeRecord, value: 'most-premierships' },
      { key: 'home.something_removed', value: { any: 'thing' } },
    ]);
    expect(settings.gridAudience).toBe('admin');
    expect(settings.homeRecord).toBe('most-premierships');
    expect(settings.homeLayout).toEqual(DEFAULT_HOME_LAYOUT);
  });

  it('keeps the frontend theme and the frontend layout as independent settings', () => {
    // AFLDB-ISSUE-173: a layout preset is a separate axis from the colour/
    // typography theme, stored under a separate key, and neither read
    // depends on the other.
    const both = parseSiteSettings([
      { key: SETTING_KEYS.frontendTheme, value: 'modern' },
      { key: SETTING_KEYS.frontendLayout, value: 'sidebar' },
    ]);
    expect(both.frontendTheme).toBe('modern');
    expect(both.frontendLayout).toBe('sidebar');

    // Setting one must not move the other off its own default.
    const themeOnly = parseSiteSettings([
      { key: SETTING_KEYS.frontendTheme, value: 'editorial' },
    ]);
    expect(themeOnly.frontendTheme).toBe('editorial');
    expect(themeOnly.frontendLayout).toBe(DEFAULT_SITE_LAYOUT);

    const layoutOnly = parseSiteSettings([
      { key: SETTING_KEYS.frontendLayout, value: 'sidebar' },
    ]);
    expect(layoutOnly.frontendLayout).toBe('sidebar');
    expect(layoutOnly.frontendTheme).toBe(DEFAULT_SITE_THEME);
  });
});

describe('parseSiteLayout', () => {
  it('accepts every declared layout value', () => {
    expect(parseSiteLayout('classic')).toBe('classic');
    expect(parseSiteLayout('sidebar')).toBe('sidebar');
  });

  it('falls back to classic for a missing or unrecognised value', () => {
    // The same direction as `parseGridAudience`: a settings row that fails
    // to parse must not be the thing that restructures the public site.
    expect(parseSiteLayout(undefined)).toBe(DEFAULT_SITE_LAYOUT);
    expect(parseSiteLayout(null)).toBe(DEFAULT_SITE_LAYOUT);
    expect(parseSiteLayout('')).toBe(DEFAULT_SITE_LAYOUT);
    expect(parseSiteLayout('dashboard')).toBe(DEFAULT_SITE_LAYOUT);
    expect(parseSiteLayout(42)).toBe(DEFAULT_SITE_LAYOUT);
    expect(DEFAULT_SITE_LAYOUT).toBe('classic');
  });
});

describe('site design selection (AFLDB-ISSUE-388)', () => {
  it('isSiteDesign is strict: a known design string and nothing else', () => {
    for (const design of ['classic', 'footy-record', 'stats-desk', 'club-archive']) {
      expect(isSiteDesign(design)).toBe(true);
    }
    for (const value of ['', 'garbage', 'Classic', ' classic', 'classic ', null, undefined, 0, 1, {}, ['classic']]) {
      expect(isSiteDesign(value)).toBe(false);
    }
  });

  it('parseSiteDesign is lenient: unknown and absent fall back to classic', () => {
    expect(parseSiteDesign('stats-desk')).toBe('stats-desk');
    expect(parseSiteDesign('garbage')).toBe('classic');
    expect(parseSiteDesign(undefined)).toBe('classic');
    expect(parseSiteDesign(null)).toBe('classic');
    expect(parseSiteDesign(7)).toBe('classic');
    expect(DEFAULT_SITE_DESIGN).toBe('classic');
  });

  it('SITE_DESIGN_READINESS lists every design, each with its reviewed readiness (one entry per P6 readiness commit)', () => {
    expect(Object.keys(SITE_DESIGN_READINESS).sort()).toEqual(SITE_DESIGNS.map((d) => d.value).sort());
    expect(SITE_DESIGNS.map((d) => d.label)).toEqual(['Classic', 'Footy Record', 'Stats Desk', 'Club Archive']);
    expect(SITE_DESIGN_READINESS.classic).toBe(true);
    expect(SITE_DESIGN_READINESS['footy-record']).toBe(true);
    expect(SITE_DESIGN_READINESS['stats-desk']).toBe(true);
    expect(SITE_DESIGN_READINESS['club-archive']).toBe(true);
  });

  it('parseSiteSettings reads frontendDesign leniently, from raw text or a decoded value', () => {
    expect(SETTING_KEYS.frontendDesign).toBe('site.frontend_design');
    expect(parseSiteSettings([{ key: SETTING_KEYS.frontendDesign, value: '"stats-desk"' }]).frontendDesign)
      .toBe('stats-desk');
    expect(parseSiteSettings([{ key: SETTING_KEYS.frontendDesign, value: 'club-archive' }]).frontendDesign)
      .toBe('club-archive');
    expect(parseSiteSettings([{ key: SETTING_KEYS.frontendDesign, value: '"nonsense"' }]).frontendDesign)
      .toBe('classic');
    expect(parseSiteSettings([]).frontendDesign).toBe('classic');
  });
});

/**
 * The early-access question list is the one setting whose value is written by
 * a person rather than chosen from a fixed list, and it is rendered on a
 * public page and used to validate what strangers submit. Every case here is
 * "what the apex form does when the stored questions are not what this build
 * expects".
 */
describe('parseEarlyAccessQuestions', () => {
  it('falls back to the defaults for a value that is not a list', () => {
    expect(parseEarlyAccessQuestions(undefined)).toEqual(DEFAULT_EARLY_ACCESS_QUESTIONS);
    expect(parseEarlyAccessQuestions(null)).toEqual(DEFAULT_EARLY_ACCESS_QUESTIONS);
    expect(parseEarlyAccessQuestions('interest')).toEqual(DEFAULT_EARLY_ACCESS_QUESTIONS);
  });

  it('keeps a deliberately empty list rather than restoring the defaults', () => {
    // "Email and name only" is a coherent form, and a super admin who removed
    // every question must not have them reappear on the next read.
    expect(parseEarlyAccessQuestions([])).toEqual([]);
  });

  it('drops a question with no usable id or label', () => {
    expect(parseEarlyAccessQuestions([
      { id: 'ok', label: 'Fine', type: 'short', required: false },
      { id: 'NO CAPS OR SPACES', label: 'Bad id', type: 'short' },
      { id: 'blank', label: '   ', type: 'short' },
      { label: 'No id at all', type: 'short' },
    ])).toEqual([
      { id: 'ok', label: 'Fine', type: 'short', required: false },
    ]);
  });

  it('drops a duplicate id, keeping the first', () => {
    // Answers are keyed by id, so two questions sharing one would overwrite
    // each other in the stored object.
    const questions = parseEarlyAccessQuestions([
      { id: 'why', label: 'First', type: 'short' },
      { id: 'why', label: 'Second', type: 'long' },
    ]);
    expect(questions).toHaveLength(1);
    expect(questions[0].label).toBe('First');
  });

  it('drops a choice with no options, which could not be answered', () => {
    expect(parseEarlyAccessQuestions([
      { id: 'how', label: 'How?', type: 'select', options: [] },
    ])).toEqual([]);
    expect(parseEarlyAccessQuestions([
      { id: 'how', label: 'How?', type: 'select' },
    ])).toEqual([]);
  });

  it('cleans up a choice’s options', () => {
    const [question] = parseEarlyAccessQuestions([
      { id: 'how', label: 'How?', type: 'select', options: ['  Search  ', '', 'Search', 'Word of mouth'] },
    ]);
    expect(question.options).toEqual(['Search', 'Word of mouth']);
  });

  it('falls back to short text for an unknown answer type', () => {
    const [question] = parseEarlyAccessQuestions([
      { id: 'q', label: 'Q', type: 'signature' },
    ]);
    expect(question.type).toBe('short');
  });

  it('treats required as strictly boolean true', () => {
    const [a, b] = parseEarlyAccessQuestions([
      { id: 'a', label: 'A', type: 'short', required: 'yes' },
      { id: 'b', label: 'B', type: 'short', required: true },
    ]);
    expect(a.required).toBe(false);
    expect(b.required).toBe(true);
  });

  it('caps the list and the field lengths', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({
      id: `q${i}`, label: 'x'.repeat(500), type: 'short' as const,
    }));
    const questions = parseEarlyAccessQuestions(many);
    expect(questions).toHaveLength(EARLY_ACCESS_LIMITS.maxQuestions);
    expect(questions[0].label).toHaveLength(EARLY_ACCESS_LIMITS.labelChars);
  });
});

describe('early access, the other settings', () => {
  it('only accepts an email-shaped notification address', () => {
    expect(parseEarlyAccessNotifyTo('someone@example.com')).toBe('someone@example.com');
    expect(parseEarlyAccessNotifyTo('not-an-email')).toBe(DEFAULT_EARLY_ACCESS_NOTIFY_TO);
    expect(parseEarlyAccessNotifyTo(null)).toBe(DEFAULT_EARLY_ACCESS_NOTIFY_TO);
  });

  it('keeps the form shut and quiet unless the stored value is exactly true', () => {
    // A malformed row must never be the thing that opens a public form or
    // starts sending mail. Note 1 and 'on' are the near-misses that matter:
    // both read as "yes" to a human and neither is a jsonb boolean.
    for (const stored of [1, 'on', 'yes', null, undefined, {}, '']) {
      const settings = parseSiteSettings([
        { key: SETTING_KEYS.earlyAccessOpen, value: stored },
        { key: SETTING_KEYS.earlyAccessNotify, value: stored },
      ]);
      expect(settings.earlyAccessOpen).toBe(false);
      expect(settings.earlyAccessNotify).toBe(false);
    }
  });

  it('reads a stored boolean through both jsonb paths', () => {
    // 'true' is not a near-miss: it is what a jsonb boolean looks like coming
    // back as raw text from this project's client, and is the normal path.
    for (const stored of ['true', true]) {
      const settings = parseSiteSettings([
        { key: SETTING_KEYS.earlyAccessOpen, value: stored },
      ]);
      expect(settings.earlyAccessOpen).toBe(true);
    }
    expect(parseSiteSettings([
      { key: SETTING_KEYS.earlyAccessOpen, value: 'false' },
    ]).earlyAccessOpen).toBe(false);
  });

  it('reads the questions through the jsonb-as-text path too', () => {
    const settings = parseSiteSettings([
      {
        key: SETTING_KEYS.earlyAccessQuestions,
        value: '[{"id":"why","label":"Why?","type":"long","required":true}]',
      },
    ]);
    expect(settings.earlyAccessQuestions).toEqual([
      { id: 'why', label: 'Why?', type: 'long', required: true },
    ]);
  });

  it('falls back to the built-in intro for an empty one', () => {
    const settings = parseSiteSettings([
      { key: SETTING_KEYS.earlyAccessIntro, value: '   ' },
    ]);
    expect(settings.earlyAccessIntro).toBe(DEFAULT_EARLY_ACCESS_INTRO);
  });

  it('parses and clamps search placeholder settings', () => {
    expect(parsePlaceholders(' pendles \n dusty \n\n ', DEFAULT_AFL_PLACEHOLDERS)).toEqual(['pendles', 'dusty']);
    expect(parsePlaceholders([], DEFAULT_AFL_PLACEHOLDERS)).toEqual(DEFAULT_AFL_PLACEHOLDERS);
    expect(parsePlaceholders(['daisy', ' '], DEFAULT_AFLW_PLACEHOLDERS)).toEqual(['daisy']);

    expect(parsePlaceholderInterval(10)).toBe(10);
    expect(parsePlaceholderInterval(1)).toBe(2); // Min clamp 2s
    expect(parsePlaceholderInterval(100)).toBe(60); // Max clamp 60s
    expect(parsePlaceholderInterval('invalid')).toBe(DEFAULT_PLACEHOLDER_INTERVAL);

    expect(parseSearchAnimation('typewriter')).toBe('typewriter');
    expect(parseSearchAnimation('fade')).toBe('fade');
    expect(parseSearchAnimation('slide')).toBe('slide');
    expect(parseSearchAnimation('none')).toBe('none');
    expect(parseSearchAnimation('unknown')).toBe(DEFAULT_SEARCH_ANIMATION);
  });
});

describe('SearchBox placeholder motion (ISSUE-403, reduced motion)', () => {
  afterEach(() => vi.unstubAllGlobals());

  const base = { count: 5, animation: 'typewriter' as const, paused: false };

  it('shows the first placeholder still under reduced motion, whatever the animation setting', () => {
    for (const animation of ['typewriter', 'fade', 'slide', 'none'] as const) {
      expect(placeholderMotion({ ...base, animation, reducedMotion: true }), animation).toBe('static-first');
    }
    // A focused or filled field also shows the first string (no timed swap to the next one).
    expect(placeholderMotion({ ...base, reducedMotion: true, paused: true })).toBe('static-first');
  });

  it('keeps today\'s behaviour when motion is allowed: typewriter, the timed swap, and holding the current string while focused', () => {
    expect(placeholderMotion({ ...base, reducedMotion: false })).toBe('typewriter');
    for (const animation of ['fade', 'slide', 'none'] as const) {
      expect(placeholderMotion({ ...base, animation, reducedMotion: false }), animation).toBe('swap');
    }
    expect(placeholderMotion({ ...base, reducedMotion: false, paused: true })).toBe('static-current');
    expect(placeholderMotion({ ...base, count: 1, reducedMotion: false })).toBe('static-first');
  });

  it('reads the preference from matchMedia, is false where there is no browser, and follows a change', () => {
    expect(prefersReducedMotion()).toBe(false);
    expect(subscribeReducedMotion(() => undefined)()).toBeUndefined();

    let matches = true;
    const listeners = new Set<() => void>();
    vi.stubGlobal('window', {
      matchMedia: (query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)' && matches,
        addEventListener: (_type: string, fn: () => void) => void listeners.add(fn),
        removeEventListener: (_type: string, fn: () => void) => void listeners.delete(fn),
      }),
    });
    expect(prefersReducedMotion()).toBe(true);
    const onChange = vi.fn();
    const unsubscribe = subscribeReducedMotion(onChange);
    matches = false;
    listeners.forEach((fn) => fn());
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(prefersReducedMotion()).toBe(false);
    unsubscribe();
    expect(listeners.size).toBe(0);
  });
});

describe('SearchBox suggestions list and focus (AFLDB-ISSUE-407)', () => {
  // A stand-in for the box element: `contains` answers for its own descendants only.
  const field = { id: 'field' } as unknown as Node;
  const submit = { id: 'submit' } as unknown as Node;
  const elsewhere = { id: 'aflw-only-link' } as unknown as Node;
  const box = { contains: (node: Node | null) => node === field || node === submit };

  it('closes when focus leaves the box, and only then', () => {
    expect(focusLeaves(box, elsewhere)).toBe(true); // Tab to "Search AFLW only": the F-V1 step
    expect(focusLeaves(box, null)).toBe(true); // focus to the page body or another window
    expect(focusLeaves(box, submit)).toBe(false); // Tab from the field to its own Search button
    expect(focusLeaves(box, field)).toBe(false);
    expect(focusLeaves(null, field)).toBe(true);
  });

  it('opens fetched suggestions only while focus is in the box, never on load from a ?q= value', () => {
    expect(suggestionsOpenAfterFetch(5, false)).toBe(false); // /search?q=<term> render, nothing focused: the defect
    expect(suggestionsOpenAfterFetch(5, true)).toBe(true); // the reader typing
    expect(suggestionsOpenAfterFetch(0, true)).toBe(false);
  });

  it('moves through options with Down and Up, wrapping, and opens a closed list that has options', () => {
    const open = (active: number) => ({ open: true, active });
    expect(comboboxKey(open(-1), 'ArrowDown', 3)).toEqual({ state: open(0), handled: true, choose: null });
    expect(comboboxKey(open(2), 'ArrowDown', 3).state).toEqual(open(0));
    expect(comboboxKey(open(0), 'ArrowUp', 3).state).toEqual(open(2));
    expect(comboboxKey(open(-1), 'ArrowUp', 3).state).toEqual(open(2));
    expect(comboboxKey({ open: false, active: -1 }, 'ArrowDown', 3)).toEqual({ state: open(0), handled: true, choose: null });
    expect(comboboxKey({ open: false, active: -1 }, 'ArrowUp', 3)).toEqual({ state: open(2), handled: true, choose: null });
    // Nothing to show: keys pass through to the field.
    expect(comboboxKey({ open: false, active: -1 }, 'ArrowDown', 0).handled).toBe(false);
    expect(comboboxKey(open(-1), 'ArrowDown', 0).handled).toBe(false);
  });

  it('chooses the highlighted option on Enter, and lets Enter submit the form with none highlighted or the list closed', () => {
    expect(comboboxKey({ open: true, active: 1 }, 'Enter', 3)).toEqual({ state: { open: true, active: 1 }, handled: true, choose: 1 });
    expect(comboboxKey({ open: true, active: -1 }, 'Enter', 3).handled).toBe(false);
    expect(comboboxKey({ open: false, active: -1 }, 'Enter', 3).handled).toBe(false);
  });

  it('closes on Escape (handled, so a search field does not also clear), and never handles Tab', () => {
    expect(comboboxKey({ open: true, active: 1 }, 'Escape', 3)).toEqual({ state: { open: false, active: -1 }, handled: true, choose: null });
    expect(comboboxKey({ open: false, active: -1 }, 'Escape', 3).handled).toBe(false);
    expect(comboboxKey({ open: true, active: 1 }, 'Tab', 3).handled).toBe(false);
  });

  it('wires the rules into the component: focus-out closes, the fetch checks focus, activedescendant only while open', () => {
    const source = readFileSync('src/components/SearchBox.tsx', 'utf8');
    expect(source).toMatch(/onBlur=\{\(event\) => \{\s*if \(focusLeaves\(event\.currentTarget, event\.relatedTarget\)\) \{\s*setOpen\(false\);/);
    expect(source).toMatch(/setOpen\(suggestionsOpenAfterFetch\(/);
    expect(source).not.toMatch(/setOpen\(data\.results\.length > 0\)/);
    expect(source).toContain('aria-activedescendant={open && active >= 0 ?');
    expect(source).toContain('comboboxKey({ open, active }, event.key, suggestions.length)');
    // A click on an option still keeps focus in the field (no blur before the choice).
    expect(source).toMatch(/onMouseDown=\{\(e\) => \{\s*e\.preventDefault\(\);\s*go\(s\);/);
  });

  // CAND-M review RF A-1: the list scrolls past 20rem; a press on its scrollbar targets the <ul>, not an option.
  it('a press anywhere in the scrolling list, its scrollbar included, keeps focus in the field', () => {
    const source = readFileSync('src/components/SearchBox.tsx', 'utf8');
    expect(source).toMatch(/role="listbox"[\s\S]*?maxHeight: '20rem',\s*overflowY: 'auto',\s*\}\}[\s\S]*?onMouseDown=\{\(event\) => event\.preventDefault\(\)\}\s*>/);
  });
});

describe('SearchBox placeholder fit (ISSUE-396)', () => {
  const candidates = ['first', 'second', 'third', 'fourth'];

  it('keeps every string when all fit, and preserves order', () => {
    expect(fittingPlaceholders(candidates, [100, 120, 90, 300], 300)).toEqual(candidates);
  });

  it('drops only the strings wider than the field, keeping the order of the rest', () => {
    expect(fittingPlaceholders(candidates, [100, 320, 90, 300.5], 300)).toEqual(['first', 'third']);
  });

  it('always keeps the first string, even when it does not fit, and even when nothing fits', () => {
    expect(fittingPlaceholders(candidates, [400, 410, 420, 430], 300)).toEqual(['first']);
    expect(fittingPlaceholders(candidates, [400, 100, 420, 430], 300)).toEqual(['first', 'second']);
  });

  it('copes with an empty list, a single string and a missing width', () => {
    expect(fittingPlaceholders([], [], 300)).toEqual([]);
    expect(fittingPlaceholders(['only'], [999], 10)).toEqual(['only']);
    expect(fittingPlaceholders(candidates, [100], 300)).toEqual(['first']);
  });

  it('stacks only SearchBox\'s own form, only in Classic, up to 430px, and ellipsises the field', () => {
    const css = readFileSync('src/styles/globals.css', 'utf8');
    // The <=380 rule is unchanged.
    expect(css).toMatch(/@media \(max-width: 380px\) \{[\s\S]*?\.search-form \{ flex-direction: column; \}/);
    // The new range excludes every `.ds-root` frame, so the three site designs are not stacked at 381-430px.
    const range = /@media \(max-width: 430px\) \{([^@]*?)\n\}/.exec(css);
    expect(range).not.toBeNull();
    const selectors = [...range![1].matchAll(/^\s*([^{}]+)\{/gm)].map((m) => m[1].trim());
    expect(selectors.length).toBeGreaterThan(0);
    for (const selector of selectors) expect(selector).toContain(':not(.ds-root .search-form)');
    // V-03: the ellipsis is scoped to SearchBox's own field (admin and beta forms unchanged).
    expect(css).toMatch(/\.search-box-form input \{ text-overflow: ellipsis; \}/);
    expect(css).not.toMatch(/\.search-form input \{[^}]*text-overflow/);
    // V-01: Classic-only, placeholder-shown-only removal of Chromium's hidden clear-button reserve, in a rule of its own.
    expect(css).toMatch(/^\.search-form\.search-box-form:not\(\.ds-root \.search-form\) input\[type="search"\]:placeholder-shown::-webkit-search-cancel-button \{\s*display: none;\s*\}/m);
  });
});
