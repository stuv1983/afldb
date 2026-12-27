# AFLDB-ISSUE-441: fields in dark mode, every site theme and design

Cause: a site theme's light block ties in specificity with the dark block of `globals.css` and comes later, so a colour it sets for
light and does not set again for dark stays light. Fix: tokens in `src/styles/themes.css` only. Classic and the three designs are
unchanged.

## How it was measured (27 December 2026)
- Linux, Node 22.23.2, Chromium, production builds on loopback, an isolated migrated database with **no data**. Suggestions are
  answered by the test. Before: `b5fcd051`, Classic build. After: app code `adad6728`, one build per design; later commits
  change tests only. Spec revision for both: `0c38d388`.
- `tests/a11y/search-fields.spec.ts`: 7 pages, 390, 834 and 1440 px, light and dark, five site themes set in the page. Colours are
  computed over the composited background; typed, selected and one of the two autofill readings come from screenshot pixels. The
  other three designs were not measured before the fix; their styles did not change.
- Minimums: caret, edge, focus ring and chosen-suggestion ring 3:1, everything else 4.5:1.
- Autofill is forced through the browser's developer protocol, not a real saved entry. Hover is Chromium's; Firefox and Safari were
  not run. Staff-page fields were measured as the same markup on the sign-in page, not signed in.
- Club Archive hides its header placeholder on a phone because a visible label says the same words; there the label is measured.

## Results
| Run | Tests | Exit |
|---|---|---|
| Before, Classic | 0 passed, 16 failed | 1 |
| After, Classic / Stats Desk / Footy Record / Club Archive | 16 passed each, 0 failed, 0 skipped | 0 each |
| Token test on `b5fcd051`'s `themes.css` (Windows) | 5 passed, 8 failed | 1 |
| DB-free suite, `0c38d388`, sources staged | 15,258 passed, 0 failed, 26 skipped | 0 |
| Typecheck; lint gate (338 existing errors, limit 338), `0c38d388` | passed | 0; 0 |

Two of the 16 tests run axe's text contrast rule over the pages and the phone menu in each site theme: before, it failed in all but Classic,
Editorial and Data Dense light; after, no violation. An earlier after-run failed 2 Classic tests (a resting pointer chose a suggestion) and 12 Club Archive
tests (the hidden placeholder above); both were corrected in the test, and all runs above were repeated.

Each cell is the worst reading over pages, widths and field kinds; bold is below the minimum.

### Before
6454 readings, 1107 below the minimum.

| design | site theme | mode | text | placeholder | typed text | selected text | caret | edge | hover text | focus ring | focused text | autofilled text | disabled text | disabled placeholder | suggestion | chosen ring |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| classic | classic | light | 14.08 | 5.89 | 14.08 | 5.5 | 14.08 | 3.35 | 14.08 | 4.92 | 14.08 | 18.33 | 4.64 | 4.54 | 4.64 | 4.6 |
| classic | modern | light | 17.85 | 4.76 | 17.85 | 5.25 | 17.85 | **2.84** | 17.85 | 3.36 | 17.85 | 18.33 | 4.99 | **3.14** | **3.44** | **2.42** |
| classic | editorial | light | 12.9 | 6.06 | 12.9 | 5.49 | 12.9 | 3.2 | 12.9 | 5.54 | 12.9 | 18.33 | 4.69 | 4.54 | 4.69 | 5.18 |
| classic | data-dense | light | 18.88 | 6.88 | 18.88 | 5.25 | 18.88 | 3.24 | 18.88 | 6.63 | 18.88 | 18.33 | **3.78** | 4.54 | **3.78** | 4.6 |
| classic | minimal | light | 17.4 | 6.88 | 17.4 | 5.25 | 17.4 | **2.48** | 17.4 | 6.69 | 17.4 | 18.33 | **2.6** | 4.54 | **2.6** | 4.6 |
| classic | classic | dark | 14.29 | 5.01 | 14.29 | 10 | 14.29 | 4.45 | 14.29 | 8.4 | 14.29 | 13.4 | 6.74 | 4.57 | 6.74 | 7.65 |
| classic | modern | dark | 13.98 | **3.07** | 13.98 | 9.43 | 13.98 | 4.46 | 13.98 | 3.98 | 13.98 | 11.01 | 11.02 | **3.44** | **4.27** | 4.45 |
| classic | editorial | dark | 12.59 | 4.51 | 12.59 | 9.8 | 12.59 | 3.96 | 12.59 | **2.06** | 12.59 | 12.9 | 6.81 | 4.57 | 4.54 | **2.08** |
| classic | data-dense | dark | **1.16** | **3.58** | **1.16** | 5.25 | **1.16** | 3.95 | **1.16** | **2.14** | **1.16** | 13.61 | 4.62 | 4.57 | **1.16** | 7.65 |
| classic | minimal | dark | **1.09** | **3.58** | **1.09** | 5.25 | **1.09** | 4.48 | **1.09** | **2.14** | **1.09** | 12.6 | 4.62 | 4.57 | **1.09** | 7.65 |

### After
23004 readings, 0 below the minimum.

| design | site theme | mode | text | placeholder | typed text | selected text | caret | edge | hover text | focus ring | focused text | autofilled text | disabled text | disabled placeholder | suggestion | chosen ring |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| classic | classic | light | 14.08 | 5.89 | 14.08 | 5.5 | 14.08 | 3.35 | 14.08 | 4.92 | 14.08 | 18.33 | 4.64 | 4.54 | 4.64 | 4.6 |
| classic | modern | light | 17.85 | 5.43 | 17.85 | 5.25 | 17.85 | 3.23 | 17.85 | 3.36 | 17.85 | 18.33 | 6.63 | 4.75 | 4.6 | 3.22 |
| classic | editorial | light | 12.9 | 6.06 | 12.9 | 5.49 | 12.9 | 3.3 | 12.9 | 5.54 | 12.9 | 18.33 | 4.69 | 4.54 | 4.69 | 5.18 |
| classic | data-dense | light | 18.88 | 6.88 | 18.88 | 5.25 | 18.88 | 3.24 | 18.88 | 6.63 | 18.88 | 18.33 | 5.04 | 6.04 | 5.04 | 6.12 |
| classic | minimal | light | 17.4 | 6.88 | 17.4 | 5.25 | 17.4 | 3.4 | 17.4 | 6.69 | 17.4 | 18.33 | 4.75 | 6.04 | 4.75 | 6.12 |
| classic | classic | dark | 14.29 | 5.01 | 14.29 | 10 | 14.29 | 4.45 | 14.29 | 8.4 | 14.29 | 13.4 | 6.74 | 4.57 | 6.74 | 7.65 |
| classic | modern | dark | 13.98 | 5.71 | 13.98 | 9.43 | 13.98 | 4.46 | 13.98 | 5.75 | 13.98 | 11.01 | 9.2 | 5.33 | 5.3 | 5.37 |
| classic | editorial | dark | 12.59 | 4.51 | 12.59 | 9.8 | 12.59 | 3.98 | 12.59 | 4.68 | 12.59 | 12.9 | 6.81 | 4.57 | 4.54 | 4.73 |
| classic | data-dense | dark | 15.6 | 5.05 | 15.6 | 10.04 | 15.6 | 4.58 | 15.6 | 8.46 | 15.6 | 13.61 | 4.7 | 4.65 | 4.7 | 7.8 |
| classic | minimal | dark | 15.63 | 4.75 | 15.63 | 9.9 | 15.63 | 3.81 | 15.63 | 7.97 | 15.63 | 12.6 | 4.6 | 4.55 | 4.6 | 7.62 |
| club-archive | all five, same readings | light | 14.15 | 6.26 | 14.15 | 5.35 | 14.15 | 12.08 | 14.15 | 5.37 | 14.15 | 18.33 | 14.15 | 6.26 | 6.28 | 4.62 |
| club-archive | all five, same readings | dark | 13.55 | 6.19 | 13.55 | 9.93 | 13.55 | 4.09 | 13.55 | 8.27 | 13.55 | 11.8 | 13.55 | 6.19 | 6.49 | 7.45 |
| footy-record | all five, same readings | light | 17.12 | 7.37 | 17.12 | 5.26 | 17.12 | 14.27 | 17.12 | 5.47 | 17.12 | 18.33 | 17.12 | 7.37 | 5.51 | 5.13 |
| footy-record | all five, same readings | dark | 13.72 | 5.96 | 13.72 | 9.8 | 13.72 | 13.72 | 13.72 | 11.52 | 13.72 | 12.15 | 13.72 | 5.96 | 4.83 | 10.44 |
| stats-desk | all five, same readings | light | 15.88 | 5.9 | 15.88 | 5.25 | 15.88 | 3.4 | 15.88 | 6.13 | 15.88 | 18.33 | 15.88 | 5.9 | 6.51 | 5.68 |
| stats-desk | all five, same readings | dark | 13.83 | 6.17 | 13.83 | 9.82 | 13.83 | 5.17 | 13.83 | 6.57 | 13.83 | 11.14 | 13.83 | 6.17 | 6.19 | 5.9 |

Screenshots (home, 834 px, dark, Classic): `before-*.png`, `after-classic-*.png`.
