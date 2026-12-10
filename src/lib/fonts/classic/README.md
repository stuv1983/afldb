// lib | Source, checksums, licences and verification of the self-hosted Classic font files
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

# Classic fonts (AFLDB-ISSUE-391)

`src/lib/classic-fonts.ts` declares these files with `next/font/local`, so no build downloads a
font (ISSUE-391: `next/font/google` failed intermittently when Google Fonts answered with an
extensionless URL). Until ISSUE-391 the same three calls lived in `src/app/layout.tsx` on
`next/font/google`, which downloaded exactly these files at build time and served them from our
own origin. Nothing a visitor receives changes: the files, `@font-face` rules, preloads, fallback
faces and `--font-*` values are the ones the `next/font/google` build produced (verified by
comparing a build of `804da834` with the change, ISSUE-391 evidence).

Every file is **byte-identical** to the file the public Google Fonts CSS API served for these
calls on 2026-12-10, fetched without credentials with the User-Agent `next/font/google` sends
(`node_modules/next/dist/compiled/@next/font/dist/google/fetch-resource.js`), and to the file
the `804da834` build wrote to `.next/static/media`. No file was edited, re-subset, converted or
renamed internally; only the on-disk name is new. `tests/site-design.test.ts` checks every file
against the `sha256` list at the end of this file.

## Calls (one per family and Google subset)

| Family (CSS requests) | Subsets kept | Weights | Preloaded |
|---|---|---|---|
| Newsreader (`family=Newsreader:wght@200..800&display=swap`) | vietnamese, latin-ext, latin | `200 800` (variable) | latin |
| IBM Plex Sans (`family=IBM+Plex+Sans:wght@400;500;600&display=swap`) | cyrillic-ext, cyrillic, greek, vietnamese, latin-ext, latin | 400, 500, 600 from one variable file per subset; `font-stretch: 100%` as Google declares | latin |
| IBM Plex Mono (`family=IBM+Plex+Mono:wght@400;500&display=swap`) | cyrillic-ext, cyrillic, symbols2, vietnamese, latin-ext, latin | 400, 500 (one file each) | latin |

Each call carries its subset's `unicode-range` exactly as Google's CSS gives it, `display: 'swap'`,
`adjustFontFallback: false` and `fallback: ["'<family> Fallback'"]`. The three fallback faces
(`src/styles/classic-font-fallbacks.css`) repeat next/font/google's metrics for these families.

## Files

| File | Family, subset, weight | Bytes | Google source (`https://fonts.gstatic.com…`) |
|---|---|---|---|
| `newsreader/newsreader-vietnamese-wght-normal.woff2` | Newsreader, vietnamese, 200-800 (variable) | 11852 | `/s/newsreader/v26/cY9VfjOCX1hbuyalUrK49dLac06G1ZGsZBtoBAbCJYQ5ayZCzn4.woff2` |
| `newsreader/newsreader-latin-ext-wght-normal.woff2` | Newsreader, latin-ext, 200-800 (variable) | 36328 | `/s/newsreader/v26/cY9VfjOCX1hbuyalUrK49dLac06G1ZGsZBtoBAbDJYQ5ayZCzn4.woff2` |
| `newsreader/newsreader-latin-wght-normal.woff2` | Newsreader, latin, 200-800 (variable) | 58152 | `/s/newsreader/v26/cY9VfjOCX1hbuyalUrK49dLac06G1ZGsZBtoBAbNJYQ5ayZC.woff2` |
| `ibm-plex-sans/ibm-plex-sans-cyrillic-ext-wght-normal.woff2` | IBM Plex Sans, cyrillic-ext, 400, 500, 600 (variable) | 19684 | `/s/ibmplexsans/v23/zYXzKVElMYYaJe8bpLHnCwDKr932-G7dytD-Dmu1syxTKYbSB4ZhRNU.woff2` |
| `ibm-plex-sans/ibm-plex-sans-cyrillic-wght-normal.woff2` | IBM Plex Sans, cyrillic, 400, 500, 600 (variable) | 25408 | `/s/ibmplexsans/v23/zYXzKVElMYYaJe8bpLHnCwDKr932-G7dytD-Dmu1syxaKYbSB4ZhRNU.woff2` |
| `ibm-plex-sans/ibm-plex-sans-greek-wght-normal.woff2` | IBM Plex Sans, greek, 400, 500, 600 (variable) | 16296 | `/s/ibmplexsans/v23/zYXzKVElMYYaJe8bpLHnCwDKr932-G7dytD-Dmu1syxdKYbSB4ZhRNU.woff2` |
| `ibm-plex-sans/ibm-plex-sans-vietnamese-wght-normal.woff2` | IBM Plex Sans, vietnamese, 400, 500, 600 (variable) | 9612 | `/s/ibmplexsans/v23/zYXzKVElMYYaJe8bpLHnCwDKr932-G7dytD-Dmu1syxRKYbSB4ZhRNU.woff2` |
| `ibm-plex-sans/ibm-plex-sans-latin-ext-wght-normal.woff2` | IBM Plex Sans, latin-ext, 400, 500, 600 (variable) | 25868 | `/s/ibmplexsans/v23/zYXzKVElMYYaJe8bpLHnCwDKr932-G7dytD-Dmu1syxQKYbSB4ZhRNU.woff2` |
| `ibm-plex-sans/ibm-plex-sans-latin-wght-normal.woff2` | IBM Plex Sans, latin, 400, 500, 600 (variable) | 40240 | `/s/ibmplexsans/v23/zYXzKVElMYYaJe8bpLHnCwDKr932-G7dytD-Dmu1syxeKYbSB4Zh.woff2` |
| `ibm-plex-mono/ibm-plex-mono-cyrillic-ext-400-normal.woff2` | IBM Plex Mono, cyrillic-ext, 400 | 4348 | `/s/ibmplexmono/v23/-F63fjptAgt5VM-kVkqdyU8n1iIq131nj-otFQ.woff2` |
| `ibm-plex-mono/ibm-plex-mono-cyrillic-ext-500-normal.woff2` | IBM Plex Mono, cyrillic-ext, 500 | 4336 | `/s/ibmplexmono/v23/-F6qfjptAgt5VM-kVkqdyU8n3twJwl1FgsAXHNlYzg.woff2` |
| `ibm-plex-mono/ibm-plex-mono-cyrillic-400-normal.woff2` | IBM Plex Mono, cyrillic, 400 | 5472 | `/s/ibmplexmono/v23/-F63fjptAgt5VM-kVkqdyU8n1isq131nj-otFQ.woff2` |
| `ibm-plex-mono/ibm-plex-mono-cyrillic-500-normal.woff2` | IBM Plex Mono, cyrillic, 500 | 5464 | `/s/ibmplexmono/v23/-F6qfjptAgt5VM-kVkqdyU8n3twJwlRFgsAXHNlYzg.woff2` |
| `ibm-plex-mono/ibm-plex-mono-symbols2-400-normal.woff2` | IBM Plex Mono, symbols2, 400 | 2956 | `/s/ibmplexmono/v23/-F63fjptAgt5VM-kVkqdyU8n1pUL8lJPheIVLNg.woff2` |
| `ibm-plex-mono/ibm-plex-mono-symbols2-500-normal.woff2` | IBM Plex Mono, symbols2, 500 | 2892 | `/s/ibmplexmono/v23/-F6qfjptAgt5VM-kVkqdyU8n3twJwupkp-8_FtFg95o.woff2` |
| `ibm-plex-mono/ibm-plex-mono-vietnamese-400-normal.woff2` | IBM Plex Mono, vietnamese, 400 | 3972 | `/s/ibmplexmono/v23/-F63fjptAgt5VM-kVkqdyU8n1iAq131nj-otFQ.woff2` |
| `ibm-plex-mono/ibm-plex-mono-vietnamese-500-normal.woff2` | IBM Plex Mono, vietnamese, 500 | 4004 | `/s/ibmplexmono/v23/-F6qfjptAgt5VM-kVkqdyU8n3twJwl9FgsAXHNlYzg.woff2` |
| `ibm-plex-mono/ibm-plex-mono-latin-ext-400-normal.woff2` | IBM Plex Mono, latin-ext, 400 | 8780 | `/s/ibmplexmono/v23/-F63fjptAgt5VM-kVkqdyU8n1iEq131nj-otFQ.woff2` |
| `ibm-plex-mono/ibm-plex-mono-latin-ext-500-normal.woff2` | IBM Plex Mono, latin-ext, 500 | 8872 | `/s/ibmplexmono/v23/-F6qfjptAgt5VM-kVkqdyU8n3twJwl5FgsAXHNlYzg.woff2` |
| `ibm-plex-mono/ibm-plex-mono-latin-400-normal.woff2` | IBM Plex Mono, latin, 400 | 10016 | `/s/ibmplexmono/v23/-F63fjptAgt5VM-kVkqdyU8n1i8q131nj-o.woff2` |
| `ibm-plex-mono/ibm-plex-mono-latin-500-normal.woff2` | IBM Plex Mono, latin, 500 | 10056 | `/s/ibmplexmono/v23/-F6qfjptAgt5VM-kVkqdyU8n3twJwlBFgsAXHNk.woff2` |

## Licences and Reserved Font Names

All three families are SIL Open Font License 1.1. Each folder carries the licence text Google Fonts
publishes with the family (`ofl/<family>/OFL.txt` from `https://raw.githubusercontent.com/google/fonts/`
at `1179807583d55291a13604e30b6affd988d08bb4`, fetched 2026-12-10).

| Folder | Copyright line | Reserved Font Name |
|---|---|---|
| `newsreader/` | Copyright 2020 The Newsreader Project Authors | none |
| `ibm-plex-sans/`, `ibm-plex-mono/` | Copyright © 2017 IBM Corp. (same text as IBM's `LICENSE.txt` in `../site-design/`) | **"Plex"** |

**Owner decision F-101 = A (ISSUE-391, 10 Dec 2026; owner, verbatim: "F-101: option A, publish
Google's bytes as-is"):** the IBM Plex Sans and IBM Plex Mono files here are Google Fonts' subsets of
IBM Plex, published as-is (byte-identical to what Google serves; nothing edited, re-subset or
converted). `../site-design/README.md` records the project's reading that Google's subsets of IBM
Plex are Modified Versions, which the OFL does not allow to be distributed under the Reserved Font
Name; that is why Stats Desk uses IBM's own release files. For Classic the owner accepted publishing
Google's subsets as they are (the only way to keep Classic identical; IBM's files render differently,
ISSUE-388 F-002); the site has served these exact bytes from its own origin since it began using
`next/font/google`. The OFL text and copyright line of each family are in its folder (above), which is
the attribution the licence requires.

`.gitattributes` marks every file in the family folders `-text`, so the licence texts keep their
exact bytes (and hashes) on every checkout.

## Verification

```sha256
7e6b2818edbd8f6a01ae80641cc8f16a51080d08fb4e532be3a0b6f74adb07da  ibm-plex-mono/OFL.txt
77eabc24c693d98b54dff97ca5052da0f7a24e69b797193a0b6a1ea094c56c92  ibm-plex-mono/ibm-plex-mono-cyrillic-400-normal.woff2
c9507256e987c507ba0f36631978e3d898933ecfabc893560fa4473d9ce19b97  ibm-plex-mono/ibm-plex-mono-cyrillic-500-normal.woff2
c6f09ee0e0a24b7c85ecb2a601eb99332f65b1f6b37c31e0bbe73fb307625eca  ibm-plex-mono/ibm-plex-mono-cyrillic-ext-400-normal.woff2
311098be73eac339128f0b5a6e33d72645b6f87488541fdf467c402152d297fd  ibm-plex-mono/ibm-plex-mono-cyrillic-ext-500-normal.woff2
52de70091213c9eab340e2a7ac59e7b6b2b94e089bf69ef38479b22cfde4274c  ibm-plex-mono/ibm-plex-mono-latin-400-normal.woff2
f17f51948d10b67d907393ccbac551912f2c2bd2c5af19be3aabe2f456f8fe54  ibm-plex-mono/ibm-plex-mono-latin-500-normal.woff2
e2318e4993a9cd4a2aad0eb1798c41d8bddec6ee7850f627e44653c15712a2b6  ibm-plex-mono/ibm-plex-mono-latin-ext-400-normal.woff2
ded8ac6ac2369f6cdc3b8f55b172e02bfcd3ab6b92744e40b477e2a978db03c2  ibm-plex-mono/ibm-plex-mono-latin-ext-500-normal.woff2
5dfe096c2fc37fc780e3a061c753d1ad4aacf4749fee104d08713f4a167913a1  ibm-plex-mono/ibm-plex-mono-symbols2-400-normal.woff2
ca434d24cfdf35f0ee4c1fd8c7f7d77ac3e7ac8656423b14ba0bd4a80f9acd90  ibm-plex-mono/ibm-plex-mono-symbols2-500-normal.woff2
7aa405510f9da1e3b14fe24425d2b0f4123fbece19596bd9e50a76f5c85a7054  ibm-plex-mono/ibm-plex-mono-vietnamese-400-normal.woff2
4010f58bc2759100ae409dbcb1b6490ab3ae8bf040d5787be29dd9cf7f10ea32  ibm-plex-mono/ibm-plex-mono-vietnamese-500-normal.woff2
7e6b2818edbd8f6a01ae80641cc8f16a51080d08fb4e532be3a0b6f74adb07da  ibm-plex-sans/OFL.txt
c01b3de8c8058462caadd044a6b874a9f4d7098d7d71d6c70e6a278096b8640e  ibm-plex-sans/ibm-plex-sans-cyrillic-ext-wght-normal.woff2
5bac72520e0a9a5669e08b15fa1e15be6f4da74aa0b2d4315a97c11e1465120a  ibm-plex-sans/ibm-plex-sans-cyrillic-wght-normal.woff2
a29d4e6345cdb7e2b6daabf4961a6dcafcbc7ed1eac26186ca4a004cd32d64d8  ibm-plex-sans/ibm-plex-sans-greek-wght-normal.woff2
ae1d854fefa1167a79071f1afe01d4d51b60c5840c1be36dd74bd5fe7375b405  ibm-plex-sans/ibm-plex-sans-latin-ext-wght-normal.woff2
056e4e2459f57a0033c8c9c844ff19d6e42ac8602027803d4345823bcc939818  ibm-plex-sans/ibm-plex-sans-latin-wght-normal.woff2
526a4dd36c3af41f73a623e852302d8947d7fd4c00ee3026d82ef1f24a412fcd  ibm-plex-sans/ibm-plex-sans-vietnamese-wght-normal.woff2
fdfad38143ec470553cae82a1e45320bdd1b9ec70415d37bd0171051d8a4ded8  newsreader/OFL.txt
fe52554ab1cd7dd9704db81572f45ef0eb122679c35bbbbc728baf701033b727  newsreader/newsreader-latin-ext-wght-normal.woff2
2a69ec1c0fb79a464de0e19957cdb3a65b5f626d85fffd164f9de557d3a64878  newsreader/newsreader-latin-wght-normal.woff2
a61f9c4ae3b99795bd673ff0204b8f4e9adad39931e1da9470f216099771db34  newsreader/newsreader-vietnamese-wght-normal.woff2
```
