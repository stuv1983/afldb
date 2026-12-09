// lib | next font google and local calls for the three site designs
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

/**
 * Web fonts for the three public site designs (AFLDB-ISSUE-388 plan 3.8, P1b
 * R5-388-07, LQ5-1, LQ5-2).
 *
 * - Licences: every family below is SIL Open Font License 1.1 (Barlow,
 *   Barlow Condensed, Source Serif 4, Libre Caslon Text, Libre Franklin,
 *   Courier Prime, IBM Plex Sans, IBM Plex Mono).
 * - Self-hosted: `next/font/google` downloads the files at build time and
 *   `next/font/local` reads committed files (Stats Desk, P1b-F5); both are
 *   served from our own origin, so the Content-Security-Policy
 *   `font-src 'self'` holds.
 * - `preload: false` on EVERY call: no `<link rel="preload">` is emitted, so a
 *   Classic page's `<head>` does not change. The `@font-face` rules still ship
 *   inert in the root layout's stylesheet (declared in plan 3.6 item 1); a face
 *   is fetched only when a design's wrapper actually uses it.
 * - Each call declares its own `--font-ds-*` variable; the variable classes are
 *   put on the design WRAPPER (never `<html>`) by `designFontClass`.
 * - Classic's three font calls stay in `src/app/layout.tsx`, untouched. Stats
 *   Desk no longer reuses Classic's `--font-plex-*` faces (R5-388-07 option B
 *   is superseded by P1b-F5): its own families `AFLDB Stats Sans` and
 *   `AFLDB Stats Mono` cover every weight it uses.
 *
 * LQ5-1: this module is imported ONLY by `src/app/layout.tsx`, which hands the
 * resulting class string to `SiteFrame` as a prop. Shells and unit tests never
 * import it (`next/font/google` is compiler-transformed and cannot run in
 * vitest); `tests/site-design.test.ts` enforces that by static scan.
 */
import {
  Barlow,
  Barlow_Condensed,
  Courier_Prime,
  Libre_Caslon_Text,
  Libre_Franklin,
  Source_Serif_4,
} from 'next/font/google';
import localFont from 'next/font/local';

import type { SiteDesign } from '@/lib/site-settings';

// --- Footy Record ---------------------------------------------------------

const barlowCondensed = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  display: 'swap',
  preload: false,
  variable: '--font-ds-barlow-condensed',
});

const barlow = Barlow({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
  preload: false,
  variable: '--font-ds-barlow',
});

const sourceSerif = Source_Serif_4({
  subsets: ['latin'],
  weight: ['400', '600'],
  display: 'swap',
  preload: false,
  variable: '--font-ds-source-serif',
});

// --- Stats Desk (P1b-F5: self-hosted IBM Plex under AFLDB-owned family names) ---
//
// The faces are the Google Fonts latin builds, committed byte-identical under
// ./fonts/stats-desk/ (README.md there: source, SHA-256, verification; OFL.txt).
// They are declared under family names Classic never uses, so no face inside
// the Stats Desk wrapper shares a family with Classic's `IBM Plex Sans` /
// `IBM Plex Mono` faces from `src/app/layout.tsx` (P1b-F5: sharing the family
// left the 600 mono face unrequested at first render in Chromium). The weight
// set per family equals what Stats Desk had before (sans 400/500/600 from the
// variable file plus a static 700; mono 400/500/600), so weight matching is
// unchanged. `next/font` loader options must be literals, hence the repeated
// unicode-range (Google's latin range).

const statsSans = localFont({
  src: [
    { path: './fonts/stats-desk/ibm-plex-sans-latin-wght-normal.woff2', weight: '400', style: 'normal' },
    { path: './fonts/stats-desk/ibm-plex-sans-latin-wght-normal.woff2', weight: '500', style: 'normal' },
    { path: './fonts/stats-desk/ibm-plex-sans-latin-wght-normal.woff2', weight: '600', style: 'normal' },
    { path: './fonts/stats-desk/ibm-plex-sans-latin-700-normal.woff2', weight: '700', style: 'normal' },
  ],
  display: 'swap',
  preload: false,
  declarations: [
    { prop: 'font-family', value: "'AFLDB Stats Sans'" },
    {
      prop: 'unicode-range',
      value: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
    },
  ],
  variable: '--font-ds-stats-sans',
});

const statsMono = localFont({
  src: [
    { path: './fonts/stats-desk/ibm-plex-mono-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: './fonts/stats-desk/ibm-plex-mono-latin-500-normal.woff2', weight: '500', style: 'normal' },
    { path: './fonts/stats-desk/ibm-plex-mono-latin-600-normal.woff2', weight: '600', style: 'normal' },
  ],
  display: 'swap',
  preload: false,
  declarations: [
    { prop: 'font-family', value: "'AFLDB Stats Mono'" },
    {
      prop: 'unicode-range',
      value: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
    },
  ],
  variable: '--font-ds-stats-mono',
});

// --- Club Archive ---------------------------------------------------------

const caslon = Libre_Caslon_Text({
  subsets: ['latin'],
  weight: ['400', '700'],
  style: 'normal',
  display: 'swap',
  preload: false,
  variable: '--font-ds-caslon',
});

// LQ5-2: the italic is its own call (400 only), so a missing 700 italic can
// never fail the build; if even this call fails, drop it and declare it.
const caslonItalic = Libre_Caslon_Text({
  subsets: ['latin'],
  weight: '400',
  style: 'italic',
  display: 'swap',
  preload: false,
  variable: '--font-ds-caslon-italic',
});

const libreFranklin = Libre_Franklin({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
  preload: false,
  variable: '--font-ds-libre-franklin',
});

const courierPrime = Courier_Prime({
  subsets: ['latin'],
  weight: ['400', '700'],
  display: 'swap',
  preload: false,
  variable: '--font-ds-courier-prime',
});

/**
 * The space-joined variable class names for a design's wrapper. Every Stats
 * Desk face, base weights included, comes from its own two families above;
 * Classic's `--font-plex-*` variables are not read inside its wrapper.
 */
export function designFontClass(design: Exclude<SiteDesign, 'classic'>): string {
  switch (design) {
    case 'footy-record':
      return [barlowCondensed.variable, barlow.variable, sourceSerif.variable].join(' ');
    case 'stats-desk':
      return [statsSans.variable, statsMono.variable].join(' ');
    case 'club-archive':
      return [
        caslon.variable,
        caslonItalic.variable,
        libreFranklin.variable,
        courierPrime.variable,
      ].join(' ');
  }
}
