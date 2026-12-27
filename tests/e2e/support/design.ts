import type { Locator, Page } from '@playwright/test';

import { SITE_DESIGNS, type SiteDesign } from '../../../src/lib/site-design-names';

/**
 * The page-object layer that lets ONE set of journeys run on the four site designs (docs/testing.md section 10).
 *
 * A spec states behaviour (what a reader can reach, what a page says); this file states where each design puts it and
 * what each design calls it. Every value below is a literal expectation of that design, typed out rather than imported
 * from src/lib/site-nav-model.ts, so a relabelled, reordered or dropped destination fails here. The Classic values are
 * the selectors the suite used before it knew other designs.
 *
 * The design under test is what the server RENDERS (global-setup.ts reads it from `/`), never an assumption; `AFLDB_E2E_DESIGN` only states what it must be.
 */

export type { SiteDesign };
export const E2E_DESIGNS: readonly SiteDesign[] = SITE_DESIGNS.map((d) => d.value);

export function parseDesign(raw: string | undefined): SiteDesign | null {
  const value = raw?.trim();
  if (!value) return null;
  if (!(E2E_DESIGNS as readonly string[]).includes(value)) {
    throw new Error(`AFLDB_E2E_DESIGN must be one of ${E2E_DESIGNS.join(', ')}; got "${value}".`);
  }
  return value as SiteDesign;
}

const DESIGN_MARKER = /data-site-design="([^"]*)"/g;
const CLASSIC_HTML_MARKER = /<html\b[^>]*\sdata-site-layout=/;
const CLASSIC_HEADER_MARKER = /class="(?:[^"]*\s)?site-header(?:\s[^"]*)?"/;

/**
 * The design a page was rendered in, from its HTML; throws when the markers are missing or ambiguous, or when it is
 * not `expected`. A design is witnessed by `data-site-design="<x>"`; Classic by `data-site-layout` on <html> and the
 * Classic masthead with no design marker. These are the rules of `designWitness` in deploy/release.mjs, which
 * Playwright cannot load (it compiles imports to CommonJS); tests/playwright-timeout-policy.test.ts holds the two to
 * the same answers.
 */
export function witnessDesign(html: string, expected: SiteDesign | null, where: string): SiteDesign {
  const marked = [...new Set([...html.matchAll(DESIGN_MARKER)].map((m) => m[1]))];
  const classic = CLASSIC_HTML_MARKER.test(html) && CLASSIC_HEADER_MARKER.test(html);
  const found = marked.length === 0 && classic ? 'classic' : marked[0];
  if (marked.length > 1 || marked[0] === 'classic' || !found || !(E2E_DESIGNS as readonly string[]).includes(found)) {
    throw new Error(`Cannot tell which site design ${where} renders: ${marked.length ? `data-site-design ${marked.map((m) => `"${m}"`).join(', ')}` : 'no design marker and no Classic masthead'}.`);
  }
  if (expected && found !== expected) throw new Error(`${where} renders the ${found} design, not ${expected}.`);
  return found as SiteDesign;
}

/** The nine AFL sections, by the name Classic gives them. A design may show another word (`SECTION_LABELS`). */
export type Section = 'Players' | 'Clubs' | 'Seasons' | 'Venues' | 'Records' | 'Coaches' | 'Awards' | 'Draft' | 'AFLW';

type DesignFacts = {
  /** The wide layout's primary nav (a CSS selector: two designs have a second nav with the same role). */
  wideNav: string;
  /** Its links, in the order shown at 1280 px. */
  wideLabels: string[];
  /** The links of `wideLabels` that sit behind a "More" disclosure in the bar. */
  wideMore: string[];
  /** The one-tap bar a phone shows, or null for a design that has none. */
  quickBar: string[] | null;
  /** The button that opens the phone's full list of sections, and the panel it opens. */
  menuButton: string;
  menuPanel: string;
  /** Under /aflw: how the way back to the AFL side is named. */
  aflHome: string;
  /** Sections this design names differently from Classic. */
  sectionLabels: Partial<Record<Section, string>>;
  /** The statement under a page's h1 (the count of a list, a season's premier, a medal's winners). */
  intro: string;
  /** A notice panel. */
  notice: string;
  /** The sentence above a match-search result that states the search that ran. */
  resultNote: string;
  /** The panel shown instead of an empty table. */
  emptyPanel: string;
  /** The line under a season's h1 that names its premiers, where that is not `intro`. */
  seasonIntro?: string;
  /** One figure of a player's career strip, its value and its note. */
  figure: string;
  figureValue: string;
  figureNote: string;
  /** What a statistic that was never recorded prints. */
  notRecorded: string;
  /** The scroll region of the players table. */
  playersTable: string;
  /** Whether a season's rounds are open when the page loads. */
  roundsStartOpen: boolean;
  /** The accessible name of a club's entry on the clubs index. */
  clubEntry: (club: string) => RegExp;
};

const DESIGNS: Record<SiteDesign, DesignFacts> = {
  classic: {
    wideNav: 'nav[aria-label="Primary"]',
    wideLabels: ['Players', 'Clubs', 'Seasons', 'Venues', 'Records', 'Coaches', 'Awards', 'Draft', 'AFLW'],
    wideMore: [],
    quickBar: ['Home', 'Players', 'Clubs', 'Seasons'],
    menuButton: 'More',
    menuPanel: '[role="dialog"][aria-label="All sections"]',
    aflHome: 'AFL',
    sectionLabels: {},
    intro: '.subtitle',
    notice: '.notice',
    resultNote: '.section-note',
    emptyPanel: '.empty',
    figure: '.stat',
    figureValue: '.value',
    figureNote: '.note',
    notRecorded: '—',
    playersTable: '.table-wrap',
    roundsStartOpen: false,
    clubEntry: (club) => new RegExp(`^${club}\\b`),
  },
  'footy-record': {
    wideNav: 'nav.ds-fr-bar[aria-label="Primary"]',
    wideLabels: ['Seasons', 'Clubs', 'Players', 'Draft', 'Records', 'Venues', 'Coaches', 'Awards', 'AFLW'],
    wideMore: ['Venues', 'Coaches', 'Awards', 'AFLW'],
    quickBar: null,
    menuButton: 'Menu',
    menuPanel: '[data-ds-panel="menu"]',
    aflHome: 'AFL',
    sectionLabels: {},
    intro: '.ds-fr-masthead .ds-fr-lede',
    notice: '.ds-fr-notice',
    resultNote: '.ds-fr-section-note',
    emptyPanel: '.ds-fr-empty',
    figure: '[data-ds-table="career"] dl > div',
    figureValue: 'dd[data-ds-col]',
    figureNote: 'dd.ds-fr-figure-note',
    notRecorded: 'n/r',
    playersTable: '[data-ds-table="players"] [data-ds-scroll]',
    roundsStartOpen: true,
    // The lettered tag comes first in the card.
    clubEntry: (club) => new RegExp(`^[A-Z]+ ${club}\\b`),
  },
  'stats-desk': {
    wideNav: 'nav.ds-sd-rail[aria-label="Browse"]',
    wideLabels: ['Players', 'Clubs', 'Seasons', 'Draft', 'Records', 'Coaches', 'Venues', 'Awards', 'VFL/AFL', 'AFLW'],
    wideMore: [],
    quickBar: ['Home', 'Players', 'Clubs', 'Seasons'],
    menuButton: 'More',
    menuPanel: '[data-ds-panel="more"]',
    aflHome: 'VFL/AFL',
    sectionLabels: {},
    intro: '.ds-page-title .ds-subline',
    notice: '.ds-notice',
    resultNote: '.ds-section-note',
    emptyPanel: '.ds-empty',
    figure: '[data-ds-table="career"] dl.ds-stat',
    figureValue: 'dd[data-ds-col]',
    figureNote: 'dd.ds-stat-note',
    notRecorded: 'n/r',
    playersTable: '[data-ds-table="players"] [data-ds-scroll]',
    roundsStartOpen: false,
    clubEntry: (club) => new RegExp(`^${club}$`),
  },
  'club-archive': {
    wideNav: 'nav.ds-ca-nav[aria-label="Archive"]',
    wideLabels: ['Clubs', 'Seasons', 'People', 'Drafts', 'Records', 'Grounds', 'Coaches', 'Awards', 'AFLW'],
    wideMore: [],
    quickBar: null,
    menuButton: 'Menu',
    menuPanel: '[data-ds-panel="tools"]',
    aflHome: 'AFL',
    sectionLabels: { Players: 'People', Venues: 'Grounds', Draft: 'Drafts' },
    intro: 'header .ds-ca-lede',
    seasonIntro: 'header .ds-ca-lede-small',
    notice: '.ds-ca-notice',
    resultNote: '#results .ds-ca-lede-small.ds-ca-line',
    emptyPanel: '.ds-ca-empty',
    figure: '[data-ds-table="career"] dl > div',
    figureValue: 'dd[data-ds-col]',
    figureNote: 'dd.ds-ca-figure-note',
    notRecorded: 'not rec.',
    playersTable: '[data-ds-table="players"] [data-ds-scroll]',
    roundsStartOpen: false,
    clubEntry: (club) => new RegExp(`^(?:Current club|Former identity) ${club}\\b`),
  },
};

/** One page seen through the design under test: `const site = siteView(page)` (or the `site` fixture of test.ts). */
export class SiteView {
  readonly facts: DesignFacts;

  constructor(readonly page: Page, readonly design: SiteDesign) {
    this.facts = DESIGNS[design];
  }

  get isClassic(): boolean {
    return this.design === 'classic';
  }

  /* --------------------------------------------------------------------------------------------- page parts */

  get main(): Locator { return this.page.locator('#main'); }
  get intro(): Locator { return this.page.locator(this.facts.intro); }
  get seasonIntro(): Locator { return this.page.locator(this.facts.seasonIntro ?? this.facts.intro); }
  get notice(): Locator { return this.page.locator(this.facts.notice); }
  get resultNote(): Locator { return this.page.locator(this.facts.resultNote); }

  /** A player's season-by-season table: Classic names it in its caption, the other designs by its table id. */
  get playerSeasons(): Locator {
    return this.isClassic
      ? this.page.getByRole('table', { name: /not recorded in that era/ })
      : this.page.locator('[data-ds-table="seasons"] table');
  }

  /** The empty-state panel headed `title`. */
  emptyPanel(title: string): Locator {
    return this.page.locator(this.facts.emptyPanel)
      .filter({ has: this.page.getByRole('heading', { name: title, exact: true }) });
  }

  /** One figure of the career strip, by its label. */
  careerFigure(label: string): { value: Locator; note: Locator } {
    const figure = this.page.locator(this.facts.figure).filter({ hasText: label });
    return { value: figure.locator(this.facts.figureValue), note: figure.locator(this.facts.figureNote) };
  }

  /** The section (or, in Footy Record, the fold) headed exactly `title`. */
  section(title: string): Locator {
    return this.page.locator('section, details')
      .filter({ has: this.page.getByRole('heading', { name: title, exact: true }) })
      .last();
  }

  /** A `<details>` whose heading is exactly `title`. */
  disclosure(title: string): Locator {
    return this.page.locator('details').filter({ has: this.page.getByRole('heading', { name: title, exact: true }) });
  }

  /* --------------------------------------------------------------------------------------------- navigation */

  get wideNav(): Locator { return this.page.locator(this.facts.wideNav); }
  get menuButton(): Locator { return this.page.getByRole('button', { name: this.facts.menuButton, exact: true }); }
  get menuPanel(): Locator { return this.page.locator(this.facts.menuPanel); }

  label(section: Section): string {
    return this.facts.sectionLabels[section] ?? section;
  }

  /** Opens the phone's full list of sections. */
  async openMenu(): Promise<Locator> {
    await this.menuButton.click();
    return this.menuPanel;
  }

  /** Shows every link of the wide nav: opens the bar's own "More" where the design has one. */
  async revealWideNav(): Promise<Locator> {
    if (this.facts.wideMore.length > 0) {
      await this.wideNav.getByRole('button', { name: 'More', exact: true }).click();
    }
    return this.wideNav;
  }

  /**
   * Reaches a primary destination the way a reader on this device would: from the masthead, rail or section bar on a
   * wide screen, and from the full list behind the menu button on a narrow one. Neither device is allowed to have a
   * destination the other cannot reach (AFLDB-ISSUE-147).
   */
  async reach(section: Section, isMobile: boolean | undefined): Promise<void> {
    const name = this.label(section);
    if (isMobile) {
      const panel = await this.openMenu();
      await panel.getByRole('link', { name, exact: true }).click();
      return;
    }
    const nav = this.facts.wideMore.includes(name) ? await this.revealWideNav() : this.wideNav;
    await nav.getByRole('link', { name, exact: true }).click();
  }

  /* ------------------------------------------------------------------------------------------------- search */

  /**
   * Opens the search box that suggests as the reader types. Classic has it on the home page; the other designs keep a
   * plain form there and the suggesting box on /search, reached from their tools (declared in ISSUE-388 P2).
   */
  async openSuggestingSearch(isMobile: boolean | undefined): Promise<Locator> {
    await this.page.goto('/');
    if (!this.isClassic) {
      const tools = isMobile
        ? await this.openMenu()
        : this.page.getByRole('navigation', { name: 'Tools', exact: true });
      if (!isMobile && this.design === 'club-archive') {
        await this.page.getByRole('button', { name: 'Tools', exact: true }).click();
      }
      await tools.getByRole('link', { name: 'Search', exact: true }).click();
      await this.page.waitForURL((url) => url.pathname === '/search');
    }
    return this.page.getByRole('combobox');
  }
}
