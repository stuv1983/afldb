// tests | About and privacy static page fixtures for P6 parity
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { Fixture } from './model';

/**
 * `/about` and `/privacy` read no database; their Classic text is the contract (P6-I-5: normalised text of `main#main`
 * equal to Classic with element order kept; the `/privacy` cookie table cells and links unchanged). `/about` keeps its
 * `Breadcrumbs` (one JSON-LD object); `/privacy` has none and, under Club Archive, carries no shell trail (P6-I-6 exception).
 */
const statics = (route: 'about' | 'privacy', note: string, headings: string[], texts: Record<string, string>, jsonLd: number, notices: string[]): Fixture => ({
  route, key: 'full', note, apply: () => undefined, props: () => ({}),
  expected: { nulls: [], zeros: [] }, brownlowText: {}, headings, notices, countsOnly: true,
  p4: { jsonLd, texts }, p6: {},
});

export const STATIC_FIXTURES: Fixture[] = [
  statics('about', 'the project text: three sections, the breadcrumb, external links that open in a new tab, the admin mailto', ['What this is', 'Where the data comes from'], {}, 1, [
    'Australian Football statistics, 1897 to present.',
  ]),
  statics('privacy', 'the privacy inventory: the cookie table (four columns, prose cells) and the back link', ['What AFLDB does not do', 'Cookies'], {
    'cookies|afldb_consent|consent': 'No — it exists to honour your choice',
    'cookies|nl_sid|lasts': '30 minutes',
  }, 0, ['What AFLDB stores, and what it does not.']),
];
