// lib | next font local calls for the three site designs
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

/**
 * Web fonts for the three public site designs (AFLDB-ISSUE-388 plan 3.8, P1b
 * R5-388-07, LQ5-1, LQ5-2), self-hosted from `src/lib/fonts/site-design/`.
 *
 * - Files, sources, SHA-256s and licences: `src/lib/fonts/site-design/README.md`.
 *   Barlow Condensed, Barlow, Libre Caslon Text, Libre Franklin and Courier
 *   Prime are the Google Fonts latin subsets byte-identical; the IBM Plex files
 *   (Stats Desk) and Source Serif 4 are unmodified upstream release files
 *   (IBM, Adobe). All are SIL Open Font License 1.1; "Plex" and "Source" are
 *   Reserved Font Names, which is why those files are never subset or edited.
 * - `next/font/local` only: nothing is downloaded at build time (ISSUE-391 for
 *   these families). Faces are served from our own origin (`font-src 'self'`).
 * - Family names (`declarations` sets `font-family`) are the published ones for
 *   Footy Record and Club Archive. Stats Desk's Plex faces are declared as
 *   `AFLDB Stats Sans` / `AFLDB Stats Mono` (F-001): every `@font-face` here is
 *   global, so a face under a Classic family name (`IBM Plex Sans`, `IBM Plex
 *   Mono`, `Newsreader`) would be matched by Classic text too. A second call of
 *   the same family (Pi, the Caslon italic) reuses the first call's fallback
 *   face (`adjustFontFallback: false` + its `'… Fallback'` name).
 * - `preload: false` on EVERY call: no `<link rel="preload">` is emitted, so a
 *   Classic page's `<head>` does not change. The `@font-face` rules still ship
 *   inert in the root layout's stylesheet (declared in plan 3.6 item 1); a face
 *   is fetched only when a design's wrapper actually uses it.
 * - Each call declares its own `--font-ds-*` variable; the variable classes are
 *   put on the design WRAPPER (never `<html>`) by `designFontClass`.
 * - Classic's three font calls stay in `src/app/layout.tsx` on
 *   `next/font/google`, untouched (ISSUE-391 stays open for them). Stats Desk
 *   no longer reads Classic's `--font-plex-*` inside its wrapper; only its
 *   consent banner (outside the wrapper, 400/500) still does.
 * - `next/font` requires literal arguments, so the unicode ranges are repeated
 *   per call rather than shared through a constant.
 *
 * LQ5-1: this module is imported ONLY by `src/app/layout.tsx`, which hands the
 * resulting class string to `SiteFrame` as a prop. Shells and unit tests never
 * import it (`next/font/local` is compiler-transformed and cannot run in
 * vitest); `tests/site-design.test.ts` enforces that by static scan.
 */
import localFont from 'next/font/local';

import type { SiteDesign } from '@/lib/site-settings';

// --- Footy Record ---------------------------------------------------------

const barlowCondensed = localFont({
  src: [
    { path: './fonts/site-design/barlow-condensed/barlow-condensed-latin-600-normal.woff2', weight: '600', style: 'normal' },
    { path: './fonts/site-design/barlow-condensed/barlow-condensed-latin-700-normal.woff2', weight: '700', style: 'normal' },
    { path: './fonts/site-design/barlow-condensed/barlow-condensed-latin-800-normal.woff2', weight: '800', style: 'normal' },
  ],
  declarations: [
    { prop: 'font-family', value: "'Barlow Condensed'" },
    { prop: 'unicode-range', value: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD' },
  ],
  display: 'swap',
  preload: false,
  variable: '--font-ds-barlow-condensed',
});

const barlow = localFont({
  src: [
    { path: './fonts/site-design/barlow/barlow-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: './fonts/site-design/barlow/barlow-latin-500-normal.woff2', weight: '500', style: 'normal' },
    { path: './fonts/site-design/barlow/barlow-latin-600-normal.woff2', weight: '600', style: 'normal' },
  ],
  declarations: [
    { prop: 'font-family', value: "'Barlow'" },
    { prop: 'unicode-range', value: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD' },
  ],
  display: 'swap',
  preload: false,
  variable: '--font-ds-barlow',
});

// Adobe's SmText optical-size statics (full upstream files, no unicode-range).
const sourceSerif = localFont({
  src: [
    { path: './fonts/site-design/source-serif-4/SourceSerif4SmText-Regular.ttf.woff2', weight: '400', style: 'normal' },
    { path: './fonts/site-design/source-serif-4/SourceSerif4SmText-Semibold.ttf.woff2', weight: '600', style: 'normal' },
  ],
  declarations: [{ prop: 'font-family', value: "'Source Serif 4'" }],
  display: 'swap',
  preload: false,
  adjustFontFallback: 'Times New Roman',
  variable: '--font-ds-source-serif',
});

// --- Stats Desk (F-001: AFLDB-owned family names) --------------------------
// Every weight the design draws (Sans 400/500/600/700, Mono 400/500/600) under
// names Classic never uses, so no Classic text can match a Stats Desk face and
// no Stats Desk text matches a Classic one. The files are IBM's own split
// subsets with IBM's own unicode ranges: Latin1, plus Pi (arrows, primes,
// maths) so the sortable-header arrows keep the Plex face. Italic is not
// declared: `<em>` is synthesised from the upright face, as on the reference
// board and in the previous build.

const statsSans = localFont({
  src: [
    { path: './fonts/site-design/ibm-plex-sans/IBMPlexSans-Regular-Latin1.woff2', weight: '400', style: 'normal' },
    { path: './fonts/site-design/ibm-plex-sans/IBMPlexSans-Medium-Latin1.woff2', weight: '500', style: 'normal' },
    { path: './fonts/site-design/ibm-plex-sans/IBMPlexSans-SemiBold-Latin1.woff2', weight: '600', style: 'normal' },
    { path: './fonts/site-design/ibm-plex-sans/IBMPlexSans-Bold-Latin1.woff2', weight: '700', style: 'normal' },
  ],
  declarations: [
    { prop: 'font-family', value: "'AFLDB Stats Sans'" },
    { prop: 'unicode-range', value: 'U+0000, U+000D, U+0020-007E, U+00A0-00A3, U+00A4-00FF, U+0131, U+0152-0153, U+02C6, U+02DA, U+02DC, U+2013-2014, U+2018-201A, U+201C-201E, U+2020-2022, U+2026, U+2030, U+2039-203A, U+2044, U+2074, U+20AC, U+2122, U+2212, U+FB01-FB02' },
  ],
  display: 'swap',
  preload: false,
  variable: '--font-ds-stats-sans',
});

const statsSansPi = localFont({
  src: [
    { path: './fonts/site-design/ibm-plex-sans/IBMPlexSans-Regular-Pi.woff2', weight: '400', style: 'normal' },
    { path: './fonts/site-design/ibm-plex-sans/IBMPlexSans-Medium-Pi.woff2', weight: '500', style: 'normal' },
    { path: './fonts/site-design/ibm-plex-sans/IBMPlexSans-SemiBold-Pi.woff2', weight: '600', style: 'normal' },
    { path: './fonts/site-design/ibm-plex-sans/IBMPlexSans-Bold-Pi.woff2', weight: '700', style: 'normal' },
  ],
  declarations: [
    { prop: 'font-family', value: "'AFLDB Stats Sans'" },
    { prop: 'unicode-range', value: 'U+0E3F, U+2032-2033, U+2070, U+2075-2079, U+2080-2081, U+2083, U+2085-2089, U+2113, U+2116, U+2126, U+212E, U+2150-2151, U+2153-215E, U+2190-2199, U+21A9-21AA, U+21B0-21B3, U+21B6-21B7, U+21BA-21BB, U+21C4, U+21C6, U+2202, U+2206, U+220F, U+2211, U+221A, U+221E, U+222B, U+2248, U+2260, U+2264-2265, U+25CA, U+2713, U+274C, U+2B0E-2B11, U+EBE1-EBE7, U+ECE0, U+EFCC' },
  ],
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  fallback: ["'AFLDB Stats Sans Fallback'"],
  variable: '--font-ds-stats-sans',
});

const statsMono = localFont({
  src: [
    { path: './fonts/site-design/ibm-plex-mono/IBMPlexMono-Regular-Latin1.woff2', weight: '400', style: 'normal' },
    { path: './fonts/site-design/ibm-plex-mono/IBMPlexMono-Medium-Latin1.woff2', weight: '500', style: 'normal' },
    { path: './fonts/site-design/ibm-plex-mono/IBMPlexMono-SemiBold-Latin1.woff2', weight: '600', style: 'normal' },
  ],
  declarations: [
    { prop: 'font-family', value: "'AFLDB Stats Mono'" },
    { prop: 'unicode-range', value: 'U+0020-007E, U+00A0-00FF, U+0131, U+0152-0153, U+02C6, U+02DA, U+02DC, U+2013-2014, U+2018-201A, U+201C-201E, U+2020-2022, U+2026, U+2030, U+2039-203A, U+2044, U+20AC, U+2122, U+2212, U+FB01-FB02' },
  ],
  display: 'swap',
  preload: false,
  variable: '--font-ds-stats-mono',
});

const statsMonoPi = localFont({
  src: [
    { path: './fonts/site-design/ibm-plex-mono/IBMPlexMono-Regular-Pi.woff2', weight: '400', style: 'normal' },
    { path: './fonts/site-design/ibm-plex-mono/IBMPlexMono-Medium-Pi.woff2', weight: '500', style: 'normal' },
    { path: './fonts/site-design/ibm-plex-mono/IBMPlexMono-SemiBold-Pi.woff2', weight: '600', style: 'normal' },
  ],
  declarations: [
    { prop: 'font-family', value: "'AFLDB Stats Mono'" },
    { prop: 'unicode-range', value: 'U+03C0, U+0E3F, U+2000-200D, U+2010-2012, U+2015, U+2028-2029, U+202F, U+2032-2033, U+203E, U+205F, U+2070, U+2074-2079, U+2080-2089, U+2113, U+2116, U+2126, U+212E, U+2150-2151, U+2153-215E, U+2190-2199, U+21A9-21AA, U+21B0-21B3, U+21B6-21B7, U+21BA-21BB, U+21C4, U+21C6, U+2202, U+2206, U+220F, U+2211, U+2215, U+2219-221A, U+221E, U+222B, U+2236, U+2248, U+2260, U+2264-2265, U+2400-2421, U+2500-259F, U+25CA, U+2713, U+274C, U+2B0E-2B11, U+3000, U+FEFF, U+FFFD' },
  ],
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  fallback: ["'AFLDB Stats Mono Fallback'"],
  variable: '--font-ds-stats-mono',
});

// --- Club Archive ---------------------------------------------------------

const caslon = localFont({
  src: [
    { path: './fonts/site-design/libre-caslon-text/libre-caslon-text-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: './fonts/site-design/libre-caslon-text/libre-caslon-text-latin-700-normal.woff2', weight: '700', style: 'normal' },
  ],
  declarations: [
    { prop: 'font-family', value: "'Libre Caslon Text'" },
    { prop: 'unicode-range', value: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD' },
  ],
  display: 'swap',
  preload: false,
  adjustFontFallback: 'Times New Roman',
  variable: '--font-ds-caslon',
});

// LQ5-2: the italic is its own call (400 only). It shares the roman's family
// name, so it reuses the roman's fallback face rather than emitting its own.
const caslonItalic = localFont({
  src: [{ path: './fonts/site-design/libre-caslon-text/libre-caslon-text-latin-400-italic.woff2', weight: '400', style: 'italic' }],
  declarations: [
    { prop: 'font-family', value: "'Libre Caslon Text'" },
    { prop: 'unicode-range', value: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD' },
  ],
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  fallback: ["'Libre Caslon Text Fallback'"],
  variable: '--font-ds-caslon-italic',
});

// One variable file (wght 100-900) declared once per weight, as Google's CSS does.
const libreFranklin = localFont({
  src: [
    { path: './fonts/site-design/libre-franklin/libre-franklin-latin-wght-normal.woff2', weight: '400', style: 'normal' },
    { path: './fonts/site-design/libre-franklin/libre-franklin-latin-wght-normal.woff2', weight: '500', style: 'normal' },
    { path: './fonts/site-design/libre-franklin/libre-franklin-latin-wght-normal.woff2', weight: '600', style: 'normal' },
  ],
  declarations: [
    { prop: 'font-family', value: "'Libre Franklin'" },
    { prop: 'unicode-range', value: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD' },
  ],
  display: 'swap',
  preload: false,
  variable: '--font-ds-libre-franklin',
});

const courierPrime = localFont({
  src: [
    { path: './fonts/site-design/courier-prime/courier-prime-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: './fonts/site-design/courier-prime/courier-prime-latin-700-normal.woff2', weight: '700', style: 'normal' },
  ],
  declarations: [
    { prop: 'font-family', value: "'Courier Prime'" },
    { prop: 'unicode-range', value: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD' },
  ],
  display: 'swap',
  preload: false,
  variable: '--font-ds-courier-prime',
});

/**
 * The space-joined variable class names for a design's wrapper. Stats Desk's
 * Latin1 and Pi calls of each family set the same variable to the same value.
 */
export function designFontClass(design: Exclude<SiteDesign, 'classic'>): string {
  switch (design) {
    case 'footy-record':
      return [barlowCondensed.variable, barlow.variable, sourceSerif.variable].join(' ');
    case 'stats-desk':
      return [statsSans.variable, statsSansPi.variable, statsMono.variable, statsMonoPi.variable].join(' ');
    case 'club-archive':
      return [
        caslon.variable,
        caslonItalic.variable,
        libreFranklin.variable,
        courierPrime.variable,
      ].join(' ');
  }
}
