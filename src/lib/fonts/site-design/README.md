// lib | Source, checksums, licences and verification of the self-hosted site design font files
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

# Site design fonts (AFLDB-ISSUE-388 P1b, plan 3.8)

`src/lib/site-design-fonts.ts` declares these files with `next/font/local`, so building a site
design downloads nothing (ISSUE-391 no longer applies to these eight families). Since ISSUE-391
Classic's three families (Newsreader, IBM Plex Sans, IBM Plex Mono) are self-hosted the same way, in
`src/lib/classic-fonts.ts` with their files in `../classic/`; no build downloads a font.

Every file is either a **byte-identical Google subset** (the exact latin-subset file the previous
`next/font/google` build downloaded) or an **unmodified upstream** release file. No file was edited,
re-subset, converted or renamed internally; only the on-disk name of the Google files is new.
`tests/site-design.test.ts` checks every file against the `sha256` list at the end of this file.

## Files

| File | Family, weight, style | Origin | Bytes | Replaces (Google build file, bytes) |
|---|---|---|---|---|
| `barlow-condensed/barlow-condensed-latin-600-normal.woff2` | Barlow Condensed 600 | byte-identical Google subset | 14844 | same file `5fb5c05ff73c0616-s.woff2` |
| `barlow-condensed/barlow-condensed-latin-700-normal.woff2` | Barlow Condensed 700 | byte-identical Google subset | 14888 | same file `437e5f23c97e320c-s.woff2` |
| `barlow-condensed/barlow-condensed-latin-800-normal.woff2` | Barlow Condensed 800 | byte-identical Google subset | 14764 | same file `79f0f365efbf4f90-s.woff2` |
| `barlow/barlow-latin-400-normal.woff2` | Barlow 400 | byte-identical Google subset | 15656 | same file `61d96c4884191721-s.woff2` |
| `barlow/barlow-latin-500-normal.woff2` | Barlow 500 | byte-identical Google subset | 15640 | same file `b0bb26939bb40fdb-s.woff2` |
| `barlow/barlow-latin-600-normal.woff2` | Barlow 600 | byte-identical Google subset | 15832 | same file `60c9b95e8d9e49be-s.woff2` |
| `libre-caslon-text/libre-caslon-text-latin-400-normal.woff2` | Libre Caslon Text 400 | byte-identical Google subset | 16984 | same file `bde84f5436717993-s.woff2` |
| `libre-caslon-text/libre-caslon-text-latin-700-normal.woff2` | Libre Caslon Text 700 | byte-identical Google subset | 17292 | same file `dbdc01c23a00f505-s.woff2` |
| `libre-caslon-text/libre-caslon-text-latin-400-italic.woff2` | Libre Caslon Text 400 italic | byte-identical Google subset | 19576 | same file `a79b36546e861154-s.woff2` |
| `libre-franklin/libre-franklin-latin-wght-normal.woff2` | Libre Franklin 400/500/600 (variable, wght 100-900) | byte-identical Google subset | 29336 | same file `92daa4d0098aa288-s.woff2` |
| `courier-prime/courier-prime-latin-400-normal.woff2` | Courier Prime 400 | byte-identical Google subset | 11192 | same file `111c93f1bc244164-s.woff2` |
| `courier-prime/courier-prime-latin-700-normal.woff2` | Courier Prime 700 | byte-identical Google subset | 11588 | same file `828e2958d60bafae-s.woff2` |
| `ibm-plex-sans/IBMPlexSans-Regular-Latin1.woff2` | AFLDB Stats Sans 400 (IBM Plex Sans Regular, IBM Latin1 split) | unmodified upstream (IBM) | 21300 | Classic's `26d4368bf94c0ec4-s.p.woff2` (variable, 400-600), 40240 |
| `ibm-plex-sans/IBMPlexSans-Regular-Pi.woff2` | AFLDB Stats Sans 400 (IBM Pi split) | unmodified upstream (IBM) | 9324 | (Classic's other Google subsets) |
| `ibm-plex-sans/IBMPlexSans-Medium-Latin1.woff2` | AFLDB Stats Sans 500 (IBM Plex Sans Medium, Latin1) | unmodified upstream (IBM) | 22304 | Classic's `26d4368bf94c0ec4-s.p.woff2` |
| `ibm-plex-sans/IBMPlexSans-Medium-Pi.woff2` | AFLDB Stats Sans 500 (Pi) | unmodified upstream (IBM) | 9600 | (Classic's other Google subsets) |
| `ibm-plex-sans/IBMPlexSans-SemiBold-Latin1.woff2` | AFLDB Stats Sans 600 (IBM Plex Sans SemiBold, Latin1) | unmodified upstream (IBM) | 22736 | Classic's `26d4368bf94c0ec4-s.p.woff2` |
| `ibm-plex-sans/IBMPlexSans-SemiBold-Pi.woff2` | AFLDB Stats Sans 600 (Pi) | unmodified upstream (IBM) | 9664 | (Classic's other Google subsets) |
| `ibm-plex-sans/IBMPlexSans-Bold-Latin1.woff2` | AFLDB Stats Sans 700 (IBM Plex Sans Bold, Latin1) | unmodified upstream (IBM) | 21504 | `666245a38dc13cf3-s.woff2`, 17816 |
| `ibm-plex-sans/IBMPlexSans-Bold-Pi.woff2` | AFLDB Stats Sans 700 (Pi) | unmodified upstream (IBM) | 9436 | (in the same Google file) |
| `ibm-plex-mono/IBMPlexMono-Regular-Latin1.woff2` | AFLDB Stats Mono 400 (IBM Plex Mono Regular, Latin1) | unmodified upstream (IBM) | 17544 | Classic's `cdec7fa3927eb560-s.p.woff2`, 10016 |
| `ibm-plex-mono/IBMPlexMono-Regular-Pi.woff2` | AFLDB Stats Mono 400 (Pi) | unmodified upstream (IBM) | 13780 | (Classic's other Google subsets) |
| `ibm-plex-mono/IBMPlexMono-Medium-Latin1.woff2` | AFLDB Stats Mono 500 (IBM Plex Mono Medium, Latin1) | unmodified upstream (IBM) | 17868 | Classic's `af5dd2b5d3f396f3-s.p.woff2`, 10056 |
| `ibm-plex-mono/IBMPlexMono-Medium-Pi.woff2` | AFLDB Stats Mono 500 (Pi) | unmodified upstream (IBM) | 13968 | (Classic's other Google subsets) |
| `ibm-plex-mono/IBMPlexMono-SemiBold-Latin1.woff2` | AFLDB Stats Mono 600 (IBM Plex Mono SemiBold, Latin1) | unmodified upstream (IBM) | 17872 | `d9a2293b6b8212a5-s.woff2`, 10108 |
| `ibm-plex-mono/IBMPlexMono-SemiBold-Pi.woff2` | AFLDB Stats Mono 600 (Pi) | unmodified upstream (IBM) | 13872 | (in the same Google file) |
| `source-serif-4/SourceSerif4SmText-Regular.ttf.woff2` | Source Serif 4 400 (SmText optical size) | unmodified upstream (Adobe) | 78116 | `597b6a5d799c44de-s.woff2`, 50952 (one variable file for 400 and 600) |
| `source-serif-4/SourceSerif4SmText-Semibold.ttf.woff2` | Source Serif 4 600 (SmText optical size) | unmodified upstream (Adobe) | 81544 | (the same Google file) |

Totals: Google-subset files 197,592 bytes (unchanged); upstream files 380,432 bytes (Plex
220,772, Source Serif 159,660). A face is still fetched only when a design's wrapper uses it.

## Family names (F-001)

Every `@font-face` rule `next/font` emits is global: the root layout's stylesheet carries the
design faces on every route, Classic included. A design face declared under a Classic family name
is therefore a face OF that Classic family, and CSS font matching picks it for Classic text at
that weight. Stats Desk's Plex faces are declared as **`AFLDB Stats Sans`** (400/500/600/700)
and **`AFLDB Stats Mono`** (400/500/600), names Classic never uses; Stats Desk's wrapper tokens
(`src/styles/designs/stats-desk.css`) read only those (`--font-ds-stats-sans`,
`--font-ds-stats-mono`). `tests/site-design.test.ts` fails if any family or fallback name in
`site-design-fonts.ts` equals a family `src/app/layout.tsx` loads. The CSS name is only an alias
for unmodified files: the fonts' own name tables still say IBM Plex, and nothing is distributed
under a new font name. Italic is not declared: Stats Desk's only italic text (`<em>` on
`/privacy`) is synthesised from the upright face, as on the reference board (which loads no
italic) and in the previous build.

Only the latin subset is shipped. `next/font/google` also emitted inert `@font-face` rules for
the other subsets Google publishes (latin-ext, vietnamese, cyrillic, greek, depending on the
family); those are gone, so a character outside the declared ranges now falls through to the next
family in the design's stack. No player `display_name` or club name in `afldb_dev` contains a
non-ASCII character (read-only scan, 2026-12-09). The Adobe files cover all of Latin and more.

## Licences and Reserved Font Names

All eight families are SIL Open Font License 1.1. Each folder carries its licence text verbatim.

| Folder | Licence file | Copyright line | Reserved Font Name |
|---|---|---|---|
| `barlow-condensed/`, `barlow/` | `OFL.txt` | Copyright 2017 The Barlow Project Authors | none |
| `libre-caslon-text/` | `OFL.txt` | Copyright 2018 The Libre Caslon Text Project Authors | none |
| `libre-franklin/` | `OFL.txt` (CRLF line endings, as upstream) | Copyright 2020 The Libre Franklin Project Authors | none |
| `courier-prime/` | `OFL.txt` | Copyright 2015 The Courier Prime Project Authors | none |
| `ibm-plex-sans/`, `ibm-plex-mono/` | `LICENSE.txt` (IBM's, identical in both packages) | Copyright © 2017 IBM Corp. | **"Plex"** |
| `source-serif-4/` | `LICENSE.md` (Adobe's) | Copyright 2014 - 2023 Adobe | **"Source"** |

Because "Plex" and "Source" are Reserved Font Names, the OFL forbids distributing a Modified
Version under those names; Google's subsets of them are modified versions. Those two families
therefore use the upstream release files exactly as published. The five families without a
Reserved Font Name use Google's latin subsets, which the OFL permits under the original names.
`.gitattributes` marks every file in the family folders `-text`, so the licence texts keep their
exact bytes (and hashes) on every checkout.

## Sources

**Google subsets.** Each file equals, byte for byte, both the file `next/font/google` (Next.js
16.3.1) wrote to `.next/static/media` in the P1b DEV-host loopback builds at `bee4795f` (candidate,
Footy Record, Stats Desk and Club Archive builds all produced the same files) and the `latin`
`@font-face` file the public Google Fonts CSS API serves today, fetched on 2026-12-09 without
credentials using the User-Agent `next/font/google` sends (`dist/google/fetch-resource.js`):

| CSS request (`https://fonts.googleapis.com/css2?…&display=swap`) | latin file(s) on `fonts.gstatic.com` |
|---|---|
| `family=Barlow+Condensed:wght@600;700;800` | `/s/barlowcondensed/v13/HTxwL3I-JCGChYJ8VI-L6OO_au7B4873z3bWuYMBYro.woff2` (600), `…au7B46r2z3bWuYMBYro.woff2` (700), `…au7B47b1z3bWuYMBYro.woff2` (800) |
| `family=Barlow:wght@400;500;600` | `/s/barlow/v13/7cHpv4kjgoGqM7E_DMs5ynghnQ.woff2` (400), `7cHqv4kjgoGqM7E3_-gs51ostz0rdg.woff2` (500), `7cHqv4kjgoGqM7E30-8s51ostz0rdg.woff2` (600) |
| `family=Libre+Caslon+Text:ital,wght@0,400;0,700;1,400` | `/s/librecaslontext/v5/DdT878IGsGw1aF1JU10PUbTvNNaDMfq41-JJHRO0.woff2` (400), `DdT578IGsGw1aF1JU10PUbTvNNaDMfID8vdkPx6esdPs.woff2` (700), `DdT678IGsGw1aF1JU10PUbTvNNaDMfq95-BDGjG2u9s.woff2` (400 italic) |
| `family=Libre+Franklin:wght@400;500;600` | `/s/librefranklin/v20/jizDREVItHgc8qDIbSTKq4XkRiUf2zcZiVbJ.woff2` (one file for all three weights) |
| `family=Courier+Prime:wght@400;700` | `/s/courierprime/v11/u-450q2lgwslOqpF_6gQ8kELawFpWs39pvk.woff2` (400), `u-4k0q2lgwslOqpF_6gQ8kELY7pMT-Dfq9PrNX0.woff2` (700) |

Licence texts: `ofl/<family>/OFL.txt` from `https://raw.githubusercontent.com/google/fonts/main/`
(google/fonts `main` was `1179807583d55291a13604e30b6affd988d08bb4`, 2026-12-07), fetched
2026-12-09.

**IBM Plex (npm, IBM's own release packages).** Files copied unmodified from the tarballs:

| Package | Tarball | SHA-256 of the tarball | npm `shasum` / `integrity` | Path in the tarball |
|---|---|---|---|---|
| `@ibm/plex-sans@2.0.0` (latest; published 2026-11-18; gitHead `2e90fe36`) | `https://registry.npmjs.org/@ibm/plex-sans/-/plex-sans-2.0.0.tgz` (3,998,765 bytes) | `2d3fe0bd0261a1941562bf9b793436ca66d97e334759ca316178d1b84cd2cf59` | `ebf105b7fb4bbf3381ba6bfd884966e8ee19934b` / `sha512-iGvuyYd1nBw5ojlspC+uMKvQNd1rlbPR4LX9bzn6KsnXULPemANYmHyZPlrDGDBWaJb84crU/A4rNoH5dl3/Wg==` | `package/fonts/split/woff2/IBMPlexSans-{Regular,Medium,SemiBold,Bold}-{Latin1,Pi}.woff2`, `package/LICENSE.txt` |
| `@ibm/plex-mono@2.5.0` (latest; published 2026-06-11; gitHead `2f9ba1b2`) | `https://registry.npmjs.org/@ibm/plex-mono/-/plex-mono-2.5.0.tgz` (3,125,106 bytes) | `55b5ffcfcd5e9db36ef2070b2b07a573434ca02c6f3be2b921c0b88fff29acad` | `152c0b1dda619ef5f032db258bda798cf278125e` / `sha512-STBJIPxPomOYPmBMO7z5TKPJUotAF9u3gAUumTqVgwgrAO+K4FRNh0MlhsoJjKhJKsMbBJR10/bk4inkj/wc1w==` | `package/fonts/split/woff2/IBMPlexMono-{Regular,Medium,SemiBold}-{Latin1,Pi}.woff2`, `package/LICENSE.txt` |

The tarballs' `shasum` and `integrity` match the registry's. The `unicode-range` of each call is
IBM's own, copied from the package's `css/ibm-plex-sans-all.css` / `css/ibm-plex-mono-all.css`
for the same file (identical for every weight of a family). IBM's split subsets are used (Latin1
for text, Pi for arrows, primes and maths); the complete files (about 63-67 KB / 47 KB per weight)
were not needed.

**Source Serif 4 (Adobe's GitHub release).** Tag `4.005R` (commit
`2823e993c53fca27c5c8749f529b56a5a7c77b6b`, released 2023-01-20), asset
`https://github.com/adobe-fonts/source-serif/releases/download/4.005R/source-serif-4.005_WOFF2.zip`
(11,623,196 bytes, SHA-256 `af10e80dcd2296748b04cb9917db9f7ba0ae65101165fd2f0c16b9812d9abd28`);
files `source-serif-4.005_WOFF2/TTF/SourceSerif4SmText-Regular.ttf.woff2` and
`…/TTF/SourceSerif4SmText-Semibold.ttf.woff2`. The zip carries no licence file, so `LICENSE.md`
is `https://raw.githubusercontent.com/adobe-fonts/source-serif/4.005R/LICENSE.md` at the same tag.

Why the SmText statics. The brief allowed the variable woff2 or a static woff2 per weight,
whichever reproduces 400 and 600 with least size: the two statics (159,660 bytes) against the
variable roman (429,100 bytes; `wght` 200-900, `opsz` 8-60). Of Adobe's static optical sizes, SmText
was measured in Chromium (rendering each file from bytes, no network) as the one closest to what
the design references and the previous build draw. The previous Google file is the `opsz` 14
instance (it renders identically to the variable file at `opsz` 14); the reference boards request
`opsz,wght@8..60` with automatic optical sizing. Width of a fixed 92-character sample, weight 400:

| Size | Boards (variable, opsz auto) | Previous Google build | SmText (chosen) | Regular (Text) |
|---|---|---|---|---|
| 16px | 724 | 732 (+1.1%) | 724 (0.0%) | 693 (-4.3%) |
| 18px | 800 | 836 (+4.5%) | 817 (+2.1%) | 778 (-2.8%) |
| 20px | 872 | 931 (+6.8%) | 907 (+4.0%) | 870 (-0.2%) |

Regular is 2,668 bytes smaller in total but is further from the boards at 16px and 18px, the sizes
Footy Record uses for the serif (`main caption`, `.ds-fr-motto`).

## Verification (Next's bundled fontkit, 2026-12-09)

| File | Name-table family / subfamily | Version | usWeightClass, italic angle | Axes | Google-latin code points covered |
|---|---|---|---|---|---|
| Barlow Condensed 600 / 700 / 800 | Barlow Condensed SemiBold / Bold / ExtraBold | 1.408 | 600 / 700 / 800, 0 | none | 222 (the Google subset itself) |
| Barlow 400 / 500 / 600 | Barlow / Barlow Medium / Barlow SemiBold | 1.408 | 400 / 500 / 600, 0 | none | 222 |
| Libre Caslon Text 400 / 700 / 400 italic | Libre Caslon Text Regular / Bold / Italic | 1.100 | 400 / 700 / 400, 0 / 0 / -20 | none | 217 |
| Libre Franklin | Libre Franklin Thin (variable) | 3.000 | 100, 0 | wght 100-900 | 221 |
| Courier Prime 400 / 700 | Courier Prime Regular / Bold | 3.018 | 400 / 700, 0 | none | 217 |
| IBMPlexSans-Regular-{Latin1,Pi} | IBM Plex Sans Regular | 3.006 (Classic's Google variable file: 3.201) | 400, 0 | none | see below |
| IBMPlexSans-Medium-{Latin1,Pi} | IBM Plex Sans Medm (typographic: IBM Plex Sans Medium) | 3.006 | 500, 0 | none | see below |
| IBMPlexSans-SemiBold-{Latin1,Pi} | IBM Plex Sans SmBld (typographic: IBM Plex Sans SemiBold) | 3.006 | 600, 0 | none | see below |
| IBMPlexSans-Bold-Latin1 | IBM Plex Sans Bold | 3.006 (Google's was 3.201) | 700, 0 | none | 216 of the 227 in Google's file |
| IBMPlexSans-Bold-Pi | IBM Plex Sans Bold | 3.006 | 700, 0 | none | adds U+2032-2033, U+2191, U+2193 |
| IBMPlexMono-Regular-{Latin1,Pi} | IBM Plex Mono Regular | 2.005 (Classic's Google file: 2.3) | 400, 0 | none | see below |
| IBMPlexMono-Medium-{Latin1,Pi} | IBM Plex Mono Medm (typographic: IBM Plex Mono Medium) | 2.005 | 500, 0 | none | see below |
| IBMPlexMono-SemiBold-Latin1 | IBM Plex Mono SmBld (typographic: IBM Plex Mono SemiBold) | 2.005 (Google's was 2.3) | 600, 0 | none | 216 of the 224 in Google's file |
| IBMPlexMono-SemiBold-Pi | IBM Plex Mono SmBld (typographic: IBM Plex Mono SemiBold) | 2.005 | 600, 0 | none | adds U+2032-2033, U+2191, U+2193, U+2215 |
| SourceSerif4SmText-Regular | Source Serif 4 SmText Regular | 4.005 (Google's was 4.004) | 400, 0 | none | all 226 in Google's file, plus 19 |
| SourceSerif4SmText-Semibold | Source Serif 4 SmText Semibold (typographic: Source Serif 4 SmText Semibold) | 4.005 | 600, 0 | none | all 226, plus 19 |

Every file starts with the `wOF2` signature. Every IBM file carries TrueType hinting (`cvt `,
`fpgm`, `prep`); the Google files it replaces carry none. Plex: under IBM's declared ranges, the
latin code points the previously used Google latin file served that the Latin1 + Pi pair does not
are, for every Sans weight, U+02BB-02BC, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+2002,
U+2009, U+200B, U+2215, U+FEFF, U+FFFD and, for every Mono weight, U+0000, U+000D, U+02BB-02BC,
U+0300-0301, U+0303-0304, U+0308-0309, U+0323 (2026-12-09 fontkit scan). They fall through to the
next family in the stack (none occurs in a player or club name in `afldb_dev`, 2026-12-09); the
arrows U+2191/U+2193 (`SortableHeader`) and the primes U+2032-2033 stay on Plex through the Pi
files. Unkerned advances of a fixed sample equal the Google files' for Sans 700 and every Mono
weight; Sans 400-600 replace instances of Classic's variable file, and in Windows Chromium
(no hinting applied to advances) they draw at equal widths for 400 and 600 and within 0.05% for 500.

## Fallback faces (`adjustFontFallback`)

`next/font/local` computes the fallback face from the file; `next/font/google` used a per-family
metrics table. Values are ascent / descent / line gap / size-adjust:

| Family | Previous (Google) | Now (local) | Effect on fallback text width |
|---|---|---|---|
| Barlow Condensed (Arial) | 130.73% / 26.15% / 0% / 76.49% | 123.84% / 24.77% / 0% / 80.75% | +5.6% |
| Barlow (Arial) | 103.43% / 20.69% / 0% / 96.68% | 103.13% / 20.63% / 0% / 96.96% | +0.3% |
| Source Serif 4 (Times New Roman) | 87.87% / 28.41% / 0% / 117.91% | 89.45% / 28.93% / 0% / 115.81% | -1.8% |
| Libre Caslon Text (Times New Roman) | 82.44% / 22.10% / 0% / 117.66% | 82.51% / 22.12% / 0% / 117.57% | -0.1% |
| Libre Franklin (Arial) | 92.61% / 23.58% / 0% / 104.31% | 94.14% / 23.97% / 0% / 102.61% | -1.6% |
| Courier Prime (Arial) | 58.08% / 25.41% / 0% / 134.50% | 59.45% / 26.01% / 0% / 131.41% | -2.3% |
| AFLDB Stats Sans (Arial) | Classic's `IBM Plex Sans Fallback`: 101.32% / 27.18% / 0% / 101.17% | own rule `AFLDB Stats Sans Fallback`: 101.35% / 27.19% / 0% / 101.13% | -0.04% |
| AFLDB Stats Mono (Arial) | Classic's `IBM Plex Mono Fallback`: 76.16% / 20.43% / 0% / 134.59% | own rule `AFLDB Stats Mono Fallback`: 77.95% / 20.91% / 0% / 131.49% | -2.3% |
| AFLDB Stats Sans / Mono Pi calls | | the Latin1 call's rule, reused | as the Latin1 call |
| Libre Caslon Text italic | same rule as the roman | the roman's rule, reused | as the roman |

A fallback face is drawn only until the real face loads (`display: swap`) and only where the local
Arial / Times New Roman exist; the width effect is size-adjust new / old.

```sha256
186d750eb496a4c17a76385f82be6aea2ac1cf2de074a811d63786cf374ea73f  barlow/OFL.txt
7a686e76312866b7d506c103e51a829d4c96a0b4576835128d3b7b53801c095a  barlow/barlow-latin-400-normal.woff2
80e7dc5605dd451bb9b092d7f46704f08bf39d2866cb981aa8caddc016716aed  barlow/barlow-latin-500-normal.woff2
488b58098126c00b8fa77f4d58b0a4bc982e81e4c83323c1a73d9f1a67c15971  barlow/barlow-latin-600-normal.woff2
186d750eb496a4c17a76385f82be6aea2ac1cf2de074a811d63786cf374ea73f  barlow-condensed/OFL.txt
5bc49d41f32810a114765314392332ce2acae2276635eee265a50319a12c1b49  barlow-condensed/barlow-condensed-latin-600-normal.woff2
e3e520cb7468f2efd60bc2ce96694567c3312f4ef414fffbe605e3ad146b24e6  barlow-condensed/barlow-condensed-latin-700-normal.woff2
89eec21b1a1d6fd579d3e3c518901c5a6e3579e0e7a4f8b2f17b1473117bc30d  barlow-condensed/barlow-condensed-latin-800-normal.woff2
9a755af092b494944c99f471be6fddd19b006a448fefdc4717e4ee0aa09a97b0  courier-prime/OFL.txt
21bf7ff8d9e067443a3fe0832ee8e4364faee9ace1fb0ec3e625cd09d231802f  courier-prime/courier-prime-latin-400-normal.woff2
06622415713b4150c18f4489db7c8850300d9f3e55051fc78ed33dca88c5ff08  courier-prime/courier-prime-latin-700-normal.woff2
41201b658a328b9d00368215c2f1102770f80b15952ab82631e4006255e6365d  ibm-plex-mono/IBMPlexMono-Medium-Latin1.woff2
92bd18415e8c43a2569f615e4e84a94b1b1c4e0377ba9d8f4d894bbf6ffcc39d  ibm-plex-mono/IBMPlexMono-Medium-Pi.woff2
e8993d946649b9d01abb1ed06d574b19d8ea3e66b5c3948602db335c44c18e56  ibm-plex-mono/IBMPlexMono-Regular-Latin1.woff2
b8002770aa636f544ba43e124da6a227301769754f295eae26e16475b469c767  ibm-plex-mono/IBMPlexMono-Regular-Pi.woff2
b7acd05041ab65f3b7039e218ddd893065e11a07e85ea85019473152a51b6b7d  ibm-plex-mono/IBMPlexMono-SemiBold-Latin1.woff2
1637166246d386507b1351d59ddda93b732f781d06c0a6574e486104a00897b1  ibm-plex-mono/IBMPlexMono-SemiBold-Pi.woff2
7e6b2818edbd8f6a01ae80641cc8f16a51080d08fb4e532be3a0b6f74adb07da  ibm-plex-mono/LICENSE.txt
098277f28ccff8b6128068edc357d59cb9cb3d4e3d15d77e7757c85ba1162c73  ibm-plex-sans/IBMPlexSans-Bold-Latin1.woff2
bb7bce6ef43e051b949051fd5fc1cb669fdaa78f38452c6e90c0e49182c3332e  ibm-plex-sans/IBMPlexSans-Bold-Pi.woff2
668a0d9eabbfac0925f431988f56222b8b989ad66a0a78e91bc5889f73fe274a  ibm-plex-sans/IBMPlexSans-Medium-Latin1.woff2
61c22214682a80c430458cda6a1b7f8c32fd46bb2bc03b405fb50fa6fdd58a2c  ibm-plex-sans/IBMPlexSans-Medium-Pi.woff2
bdb53f2af84b15e0a742428f5e199dacc3e6fd60776f0aebd9f700e2c97c960f  ibm-plex-sans/IBMPlexSans-Regular-Latin1.woff2
3b52c2fd8715cb8526823a8d425ebc369b716c8232f5092cf38dce305b73676a  ibm-plex-sans/IBMPlexSans-Regular-Pi.woff2
8251b7fc61b580c2f52550fa69b3c49fb94fc333815ad301ca6b1f6d15420f85  ibm-plex-sans/IBMPlexSans-SemiBold-Latin1.woff2
1beaaee0bfa91cf0d77e4f0b43f9bf12a1364f7cc3af05fa14f857297f2552e6  ibm-plex-sans/IBMPlexSans-SemiBold-Pi.woff2
7e6b2818edbd8f6a01ae80641cc8f16a51080d08fb4e532be3a0b6f74adb07da  ibm-plex-sans/LICENSE.txt
a294245c822c5aa9fd9a9f3189418e99415428be5fecadf797793d5d8f6a3ad3  libre-caslon-text/OFL.txt
33a3280b9c3adb725a9e4199a0ed10403eb0378f334cb6aea066dc2d4ba938a2  libre-caslon-text/libre-caslon-text-latin-400-italic.woff2
1471d8a9f22ba5c42c597c2dc582030297027d3e4c3b59a55aec81678f80485b  libre-caslon-text/libre-caslon-text-latin-400-normal.woff2
7dc7dc90fb6e140dcdfbfd85aae2bab1f368a448be129fecb953a8290501cef8  libre-caslon-text/libre-caslon-text-latin-700-normal.woff2
2710268527181a27b8e938617551bae29e714e6525247be6679bf897a9942a60  libre-franklin/OFL.txt
d21d1545591ddfa2ce9c208879298e9086b1a8dba7c81d50b686c70a259e91e8  libre-franklin/libre-franklin-latin-wght-normal.woff2
75784a295293a8992f5a8d99210566e0064a012e6dab6731305e3787f15896c7  source-serif-4/LICENSE.md
7319c123b0fff47c066dbdc4691b29cfc46899779634332bd79e5afe3afa8e1c  source-serif-4/SourceSerif4SmText-Regular.ttf.woff2
208788afae313d15cc9a1ce4b66e8931585d3fcffbac136eb0b926d603b56b15  source-serif-4/SourceSerif4SmText-Semibold.ttf.woff2
```
