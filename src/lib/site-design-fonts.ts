// lib | next font google calls for the three site designs
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

/**
 * Web fonts for the three public site designs (AFLDB-ISSUE-388 plan 3.8, P1b
 * R5-388-07, LQ5-1, LQ5-2).
 *
 * - Licences: every family below is SIL Open Font License 1.1 (Barlow,
 *   Barlow Condensed, Source Serif 4, Libre Caslon Text, Libre Franklin,
 *   Courier Prime, IBM Plex Sans, IBM Plex Mono).
 * - Self-hosted: `next/font` downloads the files at build time and serves them
 *   from our own origin, so the Content-Security-Policy `font-src 'self'` holds.
 * - `preload: false` on EVERY call: no `<link rel="preload">` is emitted, so a
 *   Classic page's `<head>` does not change. The `@font-face` rules still ship
 *   inert in the root layout's stylesheet (declared in plan 3.6 item 1); a face
 *   is fetched only when a design's wrapper actually uses it.
 * - Each call declares its own `--font-ds-*` variable; the variable classes are
 *   put on the design WRAPPER (never `<html>`) by `designFontClass`.
 * - Classic's three font calls stay in `src/app/layout.tsx`, untouched. Stats
 *   Desk reuses Classic's `--font-plex-sans` / `--font-plex-mono` (already on
 *   `<html>`) and adds only the two heavier weights below (option B).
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
  IBM_Plex_Mono,
  IBM_Plex_Sans,
  Libre_Caslon_Text,
  Libre_Franklin,
  Source_Serif_4,
} from 'next/font/google';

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

// --- Stats Desk (Plex weights Classic does not load; R5-388-07 option B) ---

const plexSans700 = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: '700',
  display: 'swap',
  preload: false,
  variable: '--font-ds-plex-sans-700',
});

const plexMono600 = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: '600',
  display: 'swap',
  preload: false,
  variable: '--font-ds-plex-mono-600',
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
 * The space-joined variable class names for a design's wrapper. Stats Desk's
 * base Plex faces come from Classic's classes on `<html>`, so only the two
 * extra weights ride on its wrapper.
 */
export function designFontClass(design: Exclude<SiteDesign, 'classic'>): string {
  switch (design) {
    case 'footy-record':
      return [barlowCondensed.variable, barlow.variable, sourceSerif.variable].join(' ');
    case 'stats-desk':
      return [plexSans700.variable, plexMono600.variable].join(' ');
    case 'club-archive':
      return [
        caslon.variable,
        caslonItalic.variable,
        libreFranklin.variable,
        courierPrime.variable,
      ].join(' ');
  }
}
