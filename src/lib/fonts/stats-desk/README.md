// lib | Source, checksums and verification of the Stats Desk font files
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

# Stats Desk fonts (AFLDB-ISSUE-388 P1b-F5)

`src/lib/site-design-fonts.ts` declares these files with `next/font/local` under two
AFLDB-owned family names, so no Stats Desk face shares a family with Classic's
`IBM Plex Sans` / `IBM Plex Mono` faces (`src/app/layout.tsx`, unchanged):

| Family | Weight(s) declared | File |
|---|---|---|
| `AFLDB Stats Sans` | 400, 500, 600 | `ibm-plex-sans-latin-wght-normal.woff2` (variable, `wght` 100-700) |
| `AFLDB Stats Sans` | 700 | `ibm-plex-sans-latin-700-normal.woff2` |
| `AFLDB Stats Mono` | 400 | `ibm-plex-mono-latin-400-normal.woff2` |
| `AFLDB Stats Mono` | 500 | `ibm-plex-mono-latin-500-normal.woff2` |
| `AFLDB Stats Mono` | 600 | `ibm-plex-mono-latin-600-normal.woff2` |

This is the same face set Stats Desk used before (Classic's sans 400/500/600 and mono
400/500 plus its own sans 700 and mono 600), declared the same way (one face per weight,
the three sans weights on one variable file, as Google's CSS does), so CSS weight
matching is unchanged. Every face carries Google's latin `unicode-range`; characters
outside it fall through to the next family in the token's stack.

## Source

Each file is byte-identical to the Google Fonts latin-subset build that
`next/font/google` downloaded into `.next/static/media` in the P1b DEV-host loopback
builds at commit `653bcac3` (`IBM_Plex_Sans` / `IBM_Plex_Mono`, `subsets: ['latin']`):
the Stats Desk build (BUILD_ID `dl6cExait2iIlxrnK3Eji`) and the candidate build
(`ca7m--tDMlKsQpJxamfGO`) produced the same five files. They were picked from the
built CSS by family, weight and the latin `unicode-range`, and renamed only on disk.
No file was modified.

| File | Build file name | Bytes | SHA-256 |
|---|---|---|---|
| `ibm-plex-sans-latin-wght-normal.woff2` | `26d4368bf94c0ec4-s.p.woff2` | 40240 | `056e4e2459f57a0033c8c9c844ff19d6e42ac8602027803d4345823bcc939818` |
| `ibm-plex-sans-latin-700-normal.woff2` | `666245a38dc13cf3-s.woff2` | 17816 | `778057b6fd17afef2077791f45ce5dc7352e971c0b1cda7d38b16c6430c5eece` |
| `ibm-plex-mono-latin-400-normal.woff2` | `cdec7fa3927eb560-s.p.woff2` | 10016 | `52de70091213c9eab340e2a7ac59e7b6b2b94e089bf69ef38479b22cfde4274c` |
| `ibm-plex-mono-latin-500-normal.woff2` | `af5dd2b5d3f396f3-s.p.woff2` | 10056 | `f17f51948d10b67d907393ccbac551912f2c2bd2c5af19be3aabe2f456f8fe54` |
| `ibm-plex-mono-latin-600-normal.woff2` | `d9a2293b6b8212a5-s.woff2` | 10108 | `5b7716398b823c97f0553b4d0d45bdba9b8a6efe73c429d3fc1cbceadd64adb0` |

`tests/site-design.test.ts` fails if a declared file's SHA-256 is missing from this table.

## Verification (Next's bundled fontkit, DEV host, 9 Dec 2026)

| File | Name table family / subfamily | `usWeightClass` | Version | Fixed pitch |
|---|---|---|---|---|
| sans wght | IBM Plex Sans / Regular (`wght` axis 100-700, default 400) | 400 | 3.201 | no |
| sans 700 | IBM Plex Sans / Bold | 700 | 3.201 | no |
| mono 400 | IBM Plex Mono / Regular | 400 | 2.3 | yes |
| mono 500 | IBM Plex Mono Medium / Regular | 500 | 2.3 | yes |
| mono 600 | IBM Plex Mono SemiBold / Regular | 600 | 2.3 | yes |

All five are WOFF2 (`wOF2` signature) and have a glyph for every code point in
U+0020-007E and U+00A0-00FF, and for U+2013, U+2014, U+2018, U+2019, U+201C, U+201D,
U+2026, U+20AC, U+2122 and U+2212 (sans: 233 mapped code points, 270 glyphs; mono: 230
and 280).

## Licence

SIL Open Font License 1.1: see `OFL.txt` here, which carries the copyright notices read
from the files' name tables (licence URL field: `http://scripts.sil.org/OFL`).
