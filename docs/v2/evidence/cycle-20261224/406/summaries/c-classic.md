## b0-classic-chromium (chromium 151.0.7922.34, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### classic, light (26 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 7 | #61594f on #ded8cc (text-faint, text-faint) | 4.85 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #765913 on #e8e3d8 (accent, focus) | 5.11 | 4.5 | pass | / @390: `div.container>div.masthead>span.span` "1897 — Present" |
| control | 6 | #5e584f on #ded8cc (text-muted, text-muted) | 4.96 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 13 | #765913 on #ded8cc (accent, focus) | 4.61 | 4.5 | pass | /clubs/footscray @390: `p.notice>span>a` "Western Bulldogs" |
| note/meta | 2 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | / @390: `div.ledger-row>span>span.ledger-note` "38" |
| row-hover:link | 2 | #765913 on #d8d1c4 (accent, focus) | 4.31 | 4.5 | **FAIL** | /players/scott-pendlebury-11797 @390: `tr>td>a` "2025" |
| row-hover:note/meta | 1 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.muted` "Sale/​Gippsland U18" |
| row-hover:table-cell | 2 | #61594f on #d8d1c4 (text-faint, text-faint) | 4.54 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.not-recorded` "Not recorded" |
| row-hover:table-header | 2 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.muted` "—" |
| secondary-label | 3 | #5e584f on #ded8cc (text-muted, text-muted) | 4.96 | 4.5 | pass | /players @390: `div.filter-grid>div>label` "Name" |
| table-cell | 1 | #765913 on #ddd2b5 (accent, focus) | 4.35 | 4.5 | **FAIL** | /players/scott-pendlebury-11797 @390: `tr>td>span.badge` "P" |
| table-header | 2 | #cdc7bd on #e8e3d8 (text-faint, text-faint) alpha 0.2 | 1.31 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #cdc7bd (rgb(97, 89, 79), alpha 0.2) on #e8e3d8, 1.31 < 4.5, sizes 10; /players@390, /players/scott-pendlebury-11797@390, /seasons/2026@390, /clubs/footscray@390, /matches/16623@390, /records/most-games@390; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`
- row-hover:link: #765913 (rgb(118, 89, 19)) on #d8d1c4, 4.31 < 4.5, sizes 14; /players/scott-pendlebury-11797@390, /players@1440, /players/scott-pendlebury-11797@1440, /clubs/footscray@1440, /matches/16623@1440, /records/most-games@1440; `tr>td>a "2025"`
- table-cell: #765913 (rgb(118, 89, 19)) on #ddd2b5, 4.35 < 4.5, sizes 10.4; /players/scott-pendlebury-11797@390, /seasons/2026@390, /players/scott-pendlebury-11797@1440, /seasons/2026@1440; `tr>td>span.badge "P"`; `tr>td>span.badge "P"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #8e8b83 on #e8e3d8 2.66 `details.table-details>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.table-wrap.players-pin, div.table-wrap): ratio over the solid colours under it, worst 3.83.
- below required over the solid colours (check the image by eye): table-cell: #8a6d1f on #e8e3d8 3.83 < 4.5 (image on `div.table-wrap`); /players/scott-pendlebury-11797@390, /clubs/footscray@390, /players/scott-pendlebury-11797@1440, /clubs/footscray@1440; `tbody>tr>td.result-D` "D"

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (70 fields) | #757575 on #f1ede4 `div>form.search-form.search-box-form>input` /@390 | 3.94 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (80) | border #a99f90 / fill #f1ede4 on #ded8cc `div.filter-grid>div>input` /players@390 | 1.84 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 78 | - | - |
| Outline vs adjacent background, worst | #765913 2px solid on #e8e3d8 `div.container>div.masthead>a.brand` /@390: 5.11 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 94 (by route@width); focusable itself 1; reachable only through focusable content 93; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.almanac-hero>div.hero-search>div.try-chips` /@390 (4 focusable), `div.container>details.table-details>div.table-wrap.players-pin` /players@390 (57 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (8 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (53 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (100 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (18 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (15 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (27 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 26.

Text spacing (1.4.12 override): pages with new clipping: 0 of 26.

Link hover (132 distinct links): worst #765913 on #e8e3d8 5.11 (needs 4.5) `div.container>div.masthead>a.brand` /@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, dark (26 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 7 | #8a8780 on #111315 (text-faint, text-faint) | 5.19 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | / @390: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 7 | #8a8780 on #090b0c (text-faint, text-faint) | 5.51 | 4.5 | pass | / @390: `nav.tab-bar>button.tab-more` "More" |
| link | 16 | #8a8780 on #090b0c (text-faint, text-faint) | 5.51 | 4.5 | pass | / @390: `nav.tab-bar>a` "Players" |
| note/meta | 2 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | / @390: `div.ledger-row>span>span.ledger-note` "38" |
| row-hover:link | 2 | #d1ad55 on #1d2023 (accent, focus) | 7.65 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>td>a` "2025" |
| row-hover:note/meta | 1 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.muted` "Sale/​Gippsland U18" |
| row-hover:table-cell | 2 | #8a8780 on #1d2023 (text-faint, text-faint) | 4.57 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.not-recorded` "Not recorded" |
| row-hover:table-header | 2 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.muted` "—" |
| secondary-label | 3 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | / @390: `div.hero-search>div.try-chips>span.try-label` "Try" |
| table-cell | 1 | #d1ad55 on #272314 (accent, focus) | 7.35 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>td>span.badge` "P" |
| table-header | 2 | #232322 on #090a0b (text-faint, text-faint) alpha 0.2 | 1.26 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #232322 (rgb(138, 135, 128), alpha 0.2) on #090a0b, 1.26 < 4.5, sizes 10; /players@390, /players/scott-pendlebury-11797@390, /seasons/2026@390, /clubs/footscray@390, /matches/16623@390, /records/most-games@390; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #6d6d6a on #090a0b 3.80 `details.table-details>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.table-wrap.players-pin, div.table-wrap): ratio over the solid colours under it, worst 5.53.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (70 fields) | #757575 on #3b3b3b `form>label>input` /admin/login@390 | 2.43 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (80) | border #42484c / fill #151719 on #111315 `div.filter-grid>div>input` /players@390 | 2.01 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 78 | - | - |
| Outline vs adjacent background, worst | #d1ad55 2px solid on #090a0b `div>form.search-form.search-box-form>input` /@390: 9.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 94 (by route@width); focusable itself 1; reachable only through focusable content 93; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.almanac-hero>div.hero-search>div.try-chips` /@390 (4 focusable), `div.container>details.table-details>div.table-wrap.players-pin` /players@390 (57 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (8 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (53 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (100 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (18 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (15 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (27 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 26.

Text spacing (1.4.12 override): pages with new clipping: 0 of 26.

Link hover (132 distinct links): worst #8a8780 on #090a0b 5.53 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

## b0-classic-firefox (firefox 153.0, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### classic, light (26 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 7 | #61594f on #ded8cc (text-faint, text-faint) | 4.85 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #765913 on #e7e3d7 (accent, focus) | 5.10 | 4.5 | pass | / @390: `div.container>div.masthead>span.span` "1897 — Present" |
| control | 7 | #5e584f on #ded8cc (text-muted, text-muted) | 4.96 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 15 | #765913 on #ded8cc (accent, focus) | 4.61 | 4.5 | pass | /clubs/footscray @390: `p.notice>span>a` "Western Bulldogs" |
| note/meta | 2 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | / @390: `div.ledger-row>span>span.ledger-note` "38" |
| row-hover:link | 2 | #765913 on #d8d1c4 (accent, focus) | 4.31 | 4.5 | **FAIL** | /players/scott-pendlebury-11797 @390: `tr>td>a` "2025" |
| row-hover:note/meta | 1 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.muted` "Sale/​Gippsland U18" |
| row-hover:table-cell | 2 | #61594f on #d8d1c4 (text-faint, text-faint) | 4.54 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.not-recorded` "Not recorded" |
| row-hover:table-header | 2 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.muted` "—" |
| secondary-label | 3 | #5e584f on #ded8cc (text-muted, text-muted) | 4.96 | 4.5 | pass | /players @390: `div.filter-grid>div>label` "Name" |
| table-cell | 1 | #765913 on #ddd2b5 (accent, focus) | 4.35 | 4.5 | **FAIL** | /players/scott-pendlebury-11797 @390: `tr>td>span.badge` "P" |
| table-header | 2 | #cdc7bd on #e8e3d8 (text-faint, text-faint) alpha 0.2 | 1.31 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #cdc7bd (rgb(97, 89, 79), alpha 0.2) on #e8e3d8, 1.31 < 4.5, sizes 10; /players@390, /players/scott-pendlebury-11797@390, /seasons/2026@390, /clubs/footscray@390, /matches/16623@390, /records/most-games@390; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`
- row-hover:link: #765913 (rgb(118, 89, 19)) on #d8d1c4, 4.31 < 4.5, sizes 14; /players/scott-pendlebury-11797@390, /players@1440, /players/scott-pendlebury-11797@1440, /clubs/footscray@1440, /matches/16623@1440, /records/most-games@1440; `tr>td>a "2025"`
- table-cell: #765913 (rgb(118, 89, 19)) on #ddd2b5, 4.35 < 4.5, sizes 10.4; /players/scott-pendlebury-11797@390, /seasons/2026@390, /players/scott-pendlebury-11797@1440, /seasons/2026@1440; `tr>td>span.badge "P"`; `tr>td>span.badge "P"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #8e8b83 on #e8e3d8 2.66 `details.table-details>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.table-wrap.players-pin, div.table-wrap): ratio over the solid colours under it, worst 3.83.
- below required over the solid colours (check the image by eye): table-cell: #8a6d1f on #e8e3d8 3.83 < 4.5 (image on `div.table-wrap`); /players/scott-pendlebury-11797@390, /clubs/footscray@390, /players/scott-pendlebury-11797@1440, /clubs/footscray@1440; `tbody>tr>td.result-D` "D"

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (70 fields) | #807e77 on #f1ede4 `div>form.search-form.search-box-form>input` /@390 | 3.49 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (80) | border #a99f90 / fill #f1ede4 on #ded8cc `div.filter-grid>div>input` /players@390 | 1.84 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 103 | - | - |
| Outline vs adjacent background, worst | #765913 2px solid on #e7e3d7 `div.container>div.masthead>a.brand` /players@390: 5.10 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 94 (by route@width); focusable itself 1; reachable only through focusable content 93; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.almanac-hero>div.hero-search>div.try-chips` /@390 (4 focusable), `div.container>details.table-details>div.table-wrap.players-pin` /players@390 (57 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (8 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (53 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (100 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (18 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (15 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (27 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 26.

Text spacing (1.4.12 override): pages with new clipping: 0 of 26.

Link hover (132 distinct links): worst #765913 on #e8e2d8 5.08 (needs 4.5) `nav.tab-bar>a` /@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, dark (26 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 7 | #8a8780 on #111315 (text-faint, text-faint) | 5.19 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | / @390: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 7 | #8a8780 on #090b0c (text-faint, text-faint) | 5.51 | 4.5 | pass | / @390: `nav.tab-bar>button.tab-more` "More" |
| link | 14 | #8a8780 on #090b0c (text-faint, text-faint) | 5.51 | 4.5 | pass | / @390: `nav.tab-bar>a` "Players" |
| note/meta | 2 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | / @390: `div.ledger-row>span>span.ledger-note` "38" |
| row-hover:link | 2 | #d1ad55 on #1d2023 (accent, focus) | 7.65 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>td>a` "2025" |
| row-hover:note/meta | 1 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.muted` "Sale/​Gippsland U18" |
| row-hover:table-cell | 2 | #8a8780 on #1d2023 (text-faint, text-faint) | 4.57 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.not-recorded` "Not recorded" |
| row-hover:table-header | 2 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.muted` "—" |
| secondary-label | 3 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | / @390: `div.hero-search>div.try-chips>span.try-label` "Try" |
| table-cell | 1 | #d1ad55 on #272314 (accent, focus) | 7.35 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>td>span.badge` "P" |
| table-header | 2 | #232322 on #090a0b (text-faint, text-faint) alpha 0.2 | 1.26 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #232322 (rgb(138, 135, 128), alpha 0.2) on #090a0b, 1.26 < 4.5, sizes 10; /players@390, /players/scott-pendlebury-11797@390, /seasons/2026@390, /clubs/footscray@390, /matches/16623@390, /records/most-games@390; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #6d6d6a on #090a0b 3.80 `details.table-details>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.table-wrap.players-pin, div.table-wrap): ratio over the solid colours under it, worst 5.53.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (70 fields) | #878683 on #151719 `div>form.search-form.search-box-form>input` /@390 | 4.96 | 4.5 | pass |
| Field boundary or fill vs surroundings (80) | border #42484c / fill #151719 on #111315 `div.filter-grid>div>input` /players@390 | 2.01 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 103 | - | - |
| Outline vs adjacent background, worst | #d1ad55 2px solid on #090a0b `div>form.search-form.search-box-form>button.btn` /@390: 9.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 94 (by route@width); focusable itself 1; reachable only through focusable content 93; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.almanac-hero>div.hero-search>div.try-chips` /@390 (4 focusable), `div.container>details.table-details>div.table-wrap.players-pin` /players@390 (57 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (8 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (53 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (100 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (18 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (15 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (27 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 26.

Text spacing (1.4.12 override): pages with new clipping: 0 of 26.

Link hover (132 distinct links): worst #8a8780 on #090a0b 5.53 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

## b0-classic-webkit (webkit 26.5, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### classic, light (26 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 7 | #61594f on #ded8cc (text-faint, text-faint) | 4.85 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #765913 on #e8e3d8 (accent, focus) | 5.11 | 4.5 | pass | / @390: `div.container>div.masthead>span.span` "1897 — Present" |
| control | 6 | #5e584f on #ded8cc (text-muted, text-muted) | 4.96 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 13 | #765913 on #ded8cc (accent, focus) | 4.61 | 4.5 | pass | /clubs/footscray @390: `p.notice>span>a` "Western Bulldogs" |
| note/meta | 2 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | / @390: `div.ledger-row>span>span.ledger-note` "38" |
| row-hover:link | 2 | #765913 on #d8d1c4 (accent, focus) | 4.31 | 4.5 | **FAIL** | /players/scott-pendlebury-11797 @390: `tr>td>a` "2025" |
| row-hover:note/meta | 1 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.muted` "Sale/​Gippsland U18" |
| row-hover:table-cell | 2 | #61594f on #d8d1c4 (text-faint, text-faint) | 4.54 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.not-recorded` "Not recorded" |
| row-hover:table-header | 2 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.muted` "—" |
| secondary-label | 3 | #5e584f on #ded8cc (text-muted, text-muted) | 4.96 | 4.5 | pass | /players @390: `div.filter-grid>div>label` "Name" |
| table-cell | 1 | #765913 on #ddd2b5 (accent, focus) | 4.35 | 4.5 | **FAIL** | /players/scott-pendlebury-11797 @390: `tr>td>span.badge` "P" |
| table-header | 2 | #cdc7bd on #e8e3d8 (text-faint, text-faint) alpha 0.2 | 1.31 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #cdc7bd (rgb(97, 89, 79), alpha 0.2) on #e8e3d8, 1.31 < 4.5, sizes 10; /players@390, /players/scott-pendlebury-11797@390, /seasons/2026@390, /clubs/footscray@390, /matches/16623@390, /records/most-games@390; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`
- row-hover:link: #765913 (rgb(118, 89, 19)) on #d8d1c4, 4.31 < 4.5, sizes 14; /players/scott-pendlebury-11797@390, /players@1440, /players/scott-pendlebury-11797@1440, /clubs/footscray@1440, /matches/16623@1440, /records/most-games@1440; `tr>td>a "2025"`
- table-cell: #765913 (rgb(118, 89, 19)) on #ddd2b5, 4.35 < 4.5, sizes 10.4; /players/scott-pendlebury-11797@390, /seasons/2026@390, /players/scott-pendlebury-11797@1440, /seasons/2026@1440; `tr>td>span.badge "P"`; `tr>td>span.badge "P"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #8e8b83 on #e8e3d8 2.66 `details.table-details>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.table-wrap.players-pin, div.table-wrap): ratio over the solid colours under it, worst 3.83.
- below required over the solid colours (check the image by eye): table-cell: #8a6d1f on #e8e3d8 3.83 < 4.5 (image on `div.table-wrap`); /players/scott-pendlebury-11797@390, /clubs/footscray@390, /players/scott-pendlebury-11797@1440, /clubs/footscray@1440; `tbody>tr>td.result-D` "D"

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (70 fields) | #a9a9a9 on #f1ede4 `div>form.search-form.search-box-form>input` /@390 | 2.01 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (80) | border #a99f90 / fill #f1ede4 on #ded8cc `div.filter-grid>div>input` /players@390 | 1.84 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 81 | - | - |
| Outline vs adjacent background, worst | #765913 2px solid on #e8e3d8 `header.site-header>div.container>button.theme-toggle` /@390: 5.11 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 94 (by route@width); focusable itself 1; reachable only through focusable content 93; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.almanac-hero>div.hero-search>div.try-chips` /@390 (4 focusable), `div.container>details.table-details>div.table-wrap.players-pin` /players@390 (57 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (8 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (53 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (100 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (18 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (15 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (27 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 26.

Text spacing (1.4.12 override): pages with new clipping: 0 of 26.

Link hover (132 distinct links): worst #765913 on #e8e3d8 5.11 (needs 4.5) `div.container>div.masthead>a.brand` /@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, dark (26 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 7 | #8a8780 on #111315 (text-faint, text-faint) | 5.19 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | / @390: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 7 | #8a8780 on #090b0c (text-faint, text-faint) | 5.51 | 4.5 | pass | / @390: `nav.tab-bar>button.tab-more` "More" |
| link | 16 | #8a8780 on #090b0c (text-faint, text-faint) | 5.51 | 4.5 | pass | / @390: `nav.tab-bar>a` "Players" |
| note/meta | 2 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | / @390: `div.ledger-row>span>span.ledger-note` "38" |
| row-hover:link | 2 | #d1ad55 on #1d2023 (accent, focus) | 7.65 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>td>a` "2025" |
| row-hover:note/meta | 1 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.muted` "Sale/​Gippsland U18" |
| row-hover:table-cell | 2 | #8a8780 on #1d2023 (text-faint, text-faint) | 4.57 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.not-recorded` "Not recorded" |
| row-hover:table-header | 2 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.muted` "—" |
| secondary-label | 3 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | / @390: `div.hero-search>div.try-chips>span.try-label` "Try" |
| table-cell | 1 | #d1ad55 on #272314 (accent, focus) | 7.35 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>td>span.badge` "P" |
| table-header | 2 | #232322 on #090a0b (text-faint, text-faint) alpha 0.2 | 1.26 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #232322 (rgb(138, 135, 128), alpha 0.2) on #090a0b, 1.26 < 4.5, sizes 10; /players@390, /players/scott-pendlebury-11797@390, /seasons/2026@390, /clubs/footscray@390, /matches/16623@390, /records/most-games@390; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #6d6d6a on #090a0b 3.80 `details.table-details>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.table-wrap.players-pin, div.table-wrap): ratio over the solid colours under it, worst 5.53.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (70 fields) | #a9a9a9 on #1e1e1e `form>label>input` /admin/login@390 | 7.09 | 4.5 | pass |
| Field boundary or fill vs surroundings (80) | border #42484c / fill #151719 on #111315 `div.filter-grid>div>input` /players@390 | 2.01 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 81 | - | - |
| Outline vs adjacent background, worst | #d1ad55 2px solid on #151719 `nav.tab-bar>button.tab-more` /draft@390: 8.40 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 94 (by route@width); focusable itself 1; reachable only through focusable content 93; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.almanac-hero>div.hero-search>div.try-chips` /@390 (4 focusable), `div.container>details.table-details>div.table-wrap.players-pin` /players@390 (57 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (8 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (53 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (100 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (18 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (15 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (27 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 26.

Text spacing (1.4.12 override): pages with new clipping: 0 of 26.

Link hover (132 distinct links): worst #8a8780 on #090a0b 5.53 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

## f1-classic-chromium (chromium 151.0.7922.34, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### classic, light (26 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 7 | #61594f on #ded8cc (text-faint, text-faint) | 4.85 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | / @390: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 6 | #5e584f on #ded8cc (text-muted, text-muted) | 4.96 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 13 | #715511 on #ded8cc (accent, focus) | 4.92 | 4.5 | pass | /clubs/footscray @390: `p.notice>span>a` "Western Bulldogs" |
| note/meta | 2 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | / @390: `div.ledger-row>span>span.ledger-note` "38" |
| row-hover:link | 2 | #715511 on #d8d1c4 (accent, focus) | 4.60 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>td>a` "2025" |
| row-hover:note/meta | 1 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.muted` "Sale/​Gippsland U18" |
| row-hover:table-cell | 2 | #61594f on #d8d1c4 (text-faint, text-faint) | 4.54 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.not-recorded` "Not recorded" |
| row-hover:table-header | 2 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.muted` "—" |
| secondary-label | 3 | #5e584f on #ded8cc (text-muted, text-muted) | 4.96 | 4.5 | pass | /players @390: `div.filter-grid>div>label` "Name" |
| table-cell | 1 | #715511 on #ddd2b5 (accent, focus) | 4.64 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>td>span.badge` "P" |
| table-header | 2 | #cdc7bd on #e8e3d8 (text-faint, text-faint) alpha 0.2 | 1.31 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #cdc7bd (rgb(97, 89, 79), alpha 0.2) on #e8e3d8, 1.31 < 4.5, sizes 10; /players@390, /players/scott-pendlebury-11797@390, /seasons/2026@390, /clubs/footscray@390, /matches/16623@390, /records/most-games@390; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #8e8b83 on #e8e3d8 2.66 `details.table-details>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.table-wrap.players-pin, div.table-wrap): ratio over the solid colours under it, worst 5.38.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (70 fields) | #61594f on #f1ede4 `div>form.search-form.search-box-form>input` /@390 | 5.89 | 4.5 | pass |
| Field boundary or fill vs surroundings (80) | border #797267 / fill #f1ede4 on #ded8cc `div.filter-grid>div>input` /players@390 | 3.35 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 78 | - | - |
| Outline vs adjacent background, worst | #715511 2px solid on #e8e3d8 `div.container>div.masthead>a.brand` /@390: 5.45 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 94 (by route@width); focusable itself 1; reachable only through focusable content 93; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.almanac-hero>div.hero-search>div.try-chips` /@390 (4 focusable), `div.container>details.table-details>div.table-wrap.players-pin` /players@390 (57 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (8 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (53 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (100 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (18 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (15 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (27 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 26.

Text spacing (1.4.12 override): pages with new clipping: 0 of 26.

Link hover (132 distinct links): worst #61594f on #e8e3d8 5.38 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, dark (26 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 7 | #8a8780 on #111315 (text-faint, text-faint) | 5.19 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | / @390: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 7 | #8a8780 on #090b0c (text-faint, text-faint) | 5.51 | 4.5 | pass | / @390: `nav.tab-bar>button.tab-more` "More" |
| link | 16 | #8a8780 on #090b0c (text-faint, text-faint) | 5.51 | 4.5 | pass | / @390: `nav.tab-bar>a` "Players" |
| note/meta | 2 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | / @390: `div.ledger-row>span>span.ledger-note` "38" |
| row-hover:link | 2 | #d1ad55 on #1d2023 (accent, focus) | 7.65 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>td>a` "2025" |
| row-hover:note/meta | 1 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.muted` "Sale/​Gippsland U18" |
| row-hover:table-cell | 2 | #8a8780 on #1d2023 (text-faint, text-faint) | 4.57 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.not-recorded` "Not recorded" |
| row-hover:table-header | 2 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.muted` "—" |
| secondary-label | 3 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | / @390: `div.hero-search>div.try-chips>span.try-label` "Try" |
| table-cell | 1 | #d1ad55 on #272314 (accent, focus) | 7.35 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>td>span.badge` "P" |
| table-header | 2 | #232322 on #090a0b (text-faint, text-faint) alpha 0.2 | 1.26 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #232322 (rgb(138, 135, 128), alpha 0.2) on #090a0b, 1.26 < 4.5, sizes 10; /players@390, /players/scott-pendlebury-11797@390, /seasons/2026@390, /clubs/footscray@390, /matches/16623@390, /records/most-games@390; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #6d6d6a on #090a0b 3.80 `details.table-details>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.table-wrap.players-pin, div.table-wrap): ratio over the solid colours under it, worst 5.53.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (70 fields) | #8a8780 on #151719 `div>form.search-form.search-box-form>input` /@390 | 5.01 | 4.5 | pass |
| Field boundary or fill vs surroundings (80) | border #7c7f7f / fill #151719 on #111315 `div.filter-grid>div>input` /players@390 | 4.61 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 78 | - | - |
| Outline vs adjacent background, worst | #d1ad55 2px solid on #090a0b `div>form.search-form.search-box-form>input` /@390: 9.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 94 (by route@width); focusable itself 1; reachable only through focusable content 93; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.almanac-hero>div.hero-search>div.try-chips` /@390 (4 focusable), `div.container>details.table-details>div.table-wrap.players-pin` /players@390 (57 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (8 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (53 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (100 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (18 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (15 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (27 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 26.

Text spacing (1.4.12 override): pages with new clipping: 0 of 26.

Link hover (132 distinct links): worst #8a8780 on #090a0b 5.53 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

## f1-classic-firefox (firefox 153.0, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### classic, light (26 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 7 | #61594f on #ded8cc (text-faint, text-faint) | 4.85 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | / @390: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 7 | #5e584f on #ded8cc (text-muted, text-muted) | 4.96 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 15 | #715511 on #ded8cc (accent, focus) | 4.92 | 4.5 | pass | /clubs/footscray @390: `p.notice>span>a` "Western Bulldogs" |
| note/meta | 2 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | / @390: `div.ledger-row>span>span.ledger-note` "38" |
| row-hover:link | 2 | #715511 on #d8d1c4 (accent, focus) | 4.60 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>td>a` "2025" |
| row-hover:note/meta | 1 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.muted` "Sale/​Gippsland U18" |
| row-hover:table-cell | 2 | #61594f on #d8d1c4 (text-faint, text-faint) | 4.54 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.not-recorded` "Not recorded" |
| row-hover:table-header | 2 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.muted` "—" |
| secondary-label | 3 | #5e584f on #ded8cc (text-muted, text-muted) | 4.96 | 4.5 | pass | /players @390: `div.filter-grid>div>label` "Name" |
| table-cell | 1 | #715511 on #ddd2b5 (accent, focus) | 4.64 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>td>span.badge` "P" |
| table-header | 2 | #cdc7bd on #e8e3d8 (text-faint, text-faint) alpha 0.2 | 1.31 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #cdc7bd (rgb(97, 89, 79), alpha 0.2) on #e8e3d8, 1.31 < 4.5, sizes 10; /players@390, /players/scott-pendlebury-11797@390, /seasons/2026@390, /clubs/footscray@390, /matches/16623@390, /records/most-games@390; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #8e8b83 on #e8e3d8 2.66 `details.table-details>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.table-wrap.players-pin, div.table-wrap): ratio over the solid colours under it, worst 5.35.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (70 fields) | #61594f on #f1ede4 `div>form.search-form.search-box-form>input` /@390 | 5.89 | 4.5 | pass |
| Field boundary or fill vs surroundings (80) | border #797267 / fill #f1ede4 on #ded8cc `div.filter-grid>div>input` /players@390 | 3.35 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 103 | - | - |
| Outline vs adjacent background, worst | #715511 2px solid on #e7e3d7 `div.container>div.masthead>a.brand` /players@390: 5.44 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 94 (by route@width); focusable itself 1; reachable only through focusable content 93; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.almanac-hero>div.hero-search>div.try-chips` /@390 (4 focusable), `div.container>details.table-details>div.table-wrap.players-pin` /players@390 (57 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (8 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (53 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (100 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (18 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (15 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (27 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 26.

Text spacing (1.4.12 override): pages with new clipping: 0 of 26.

Link hover (132 distinct links): worst #61594f on #e8e3d8 5.38 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, dark (26 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 7 | #8a8780 on #111315 (text-faint, text-faint) | 5.19 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | / @390: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 7 | #8a8780 on #090b0c (text-faint, text-faint) | 5.51 | 4.5 | pass | / @390: `nav.tab-bar>button.tab-more` "More" |
| link | 14 | #8a8780 on #090b0c (text-faint, text-faint) | 5.51 | 4.5 | pass | / @390: `nav.tab-bar>a` "Players" |
| note/meta | 2 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | / @390: `div.ledger-row>span>span.ledger-note` "38" |
| row-hover:link | 2 | #d1ad55 on #1d2023 (accent, focus) | 7.65 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>td>a` "2025" |
| row-hover:note/meta | 1 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.muted` "Sale/​Gippsland U18" |
| row-hover:table-cell | 2 | #8a8780 on #1d2023 (text-faint, text-faint) | 4.57 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.not-recorded` "Not recorded" |
| row-hover:table-header | 2 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.muted` "—" |
| secondary-label | 3 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | / @390: `div.hero-search>div.try-chips>span.try-label` "Try" |
| table-cell | 1 | #d1ad55 on #272314 (accent, focus) | 7.35 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>td>span.badge` "P" |
| table-header | 2 | #232322 on #090a0b (text-faint, text-faint) alpha 0.2 | 1.26 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #232322 (rgb(138, 135, 128), alpha 0.2) on #090a0b, 1.26 < 4.5, sizes 10; /players@390, /players/scott-pendlebury-11797@390, /seasons/2026@390, /clubs/footscray@390, /matches/16623@390, /records/most-games@390; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #6d6d6a on #090a0b 3.80 `details.table-details>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.table-wrap.players-pin, div.table-wrap): ratio over the solid colours under it, worst 5.53.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (70 fields) | #8a8780 on #151719 `div>form.search-form.search-box-form>input` /@390 | 5.01 | 4.5 | pass |
| Field boundary or fill vs surroundings (80) | border #7c7f7f / fill #151719 on #111315 `div.filter-grid>div>input` /players@390 | 4.61 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 103 | - | - |
| Outline vs adjacent background, worst | #d1ad55 2px solid on #090a0b `div>form.search-form.search-box-form>button.btn` /@390: 9.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 94 (by route@width); focusable itself 1; reachable only through focusable content 93; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.almanac-hero>div.hero-search>div.try-chips` /@390 (4 focusable), `div.container>details.table-details>div.table-wrap.players-pin` /players@390 (57 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (8 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (53 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (100 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (18 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (15 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (27 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 26.

Text spacing (1.4.12 override): pages with new clipping: 0 of 26.

Link hover (132 distinct links): worst #8a8780 on #090a0b 5.53 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

## f1-classic-webkit (webkit 26.5, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### classic, light (26 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 7 | #61594f on #ded8cc (text-faint, text-faint) | 4.85 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | / @390: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 6 | #5e584f on #ded8cc (text-muted, text-muted) | 4.96 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 13 | #715511 on #ded8cc (accent, focus) | 4.92 | 4.5 | pass | /clubs/footscray @390: `p.notice>span>a` "Western Bulldogs" |
| note/meta | 2 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | / @390: `div.ledger-row>span>span.ledger-note` "38" |
| row-hover:link | 2 | #715511 on #d8d1c4 (accent, focus) | 4.60 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>td>a` "2025" |
| row-hover:note/meta | 1 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.muted` "Sale/​Gippsland U18" |
| row-hover:table-cell | 2 | #61594f on #d8d1c4 (text-faint, text-faint) | 4.54 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.not-recorded` "Not recorded" |
| row-hover:table-header | 2 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.muted` "—" |
| secondary-label | 3 | #5e584f on #ded8cc (text-muted, text-muted) | 4.96 | 4.5 | pass | /players @390: `div.filter-grid>div>label` "Name" |
| table-cell | 1 | #715511 on #ddd2b5 (accent, focus) | 4.64 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>td>span.badge` "P" |
| table-header | 2 | #cdc7bd on #e8e3d8 (text-faint, text-faint) alpha 0.2 | 1.31 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #cdc7bd (rgb(97, 89, 79), alpha 0.2) on #e8e3d8, 1.31 < 4.5, sizes 10; /players@390, /players/scott-pendlebury-11797@390, /seasons/2026@390, /clubs/footscray@390, /matches/16623@390, /records/most-games@390; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #8e8b83 on #e8e3d8 2.66 `details.table-details>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.table-wrap.players-pin, div.table-wrap): ratio over the solid colours under it, worst 5.38.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (70 fields) | #61594f on #f1ede4 `div>form.search-form.search-box-form>input` /@390 | 5.89 | 4.5 | pass |
| Field boundary or fill vs surroundings (80) | border #797267 / fill #f1ede4 on #ded8cc `div.filter-grid>div>input` /players@390 | 3.35 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 81 | - | - |
| Outline vs adjacent background, worst | #715511 2px solid on #e8e3d8 `header.site-header>div.container>button.theme-toggle` /@390: 5.45 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 94 (by route@width); focusable itself 1; reachable only through focusable content 93; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.almanac-hero>div.hero-search>div.try-chips` /@390 (4 focusable), `div.container>details.table-details>div.table-wrap.players-pin` /players@390 (57 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (8 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (53 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (100 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (18 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (15 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (27 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 26.

Text spacing (1.4.12 override): pages with new clipping: 0 of 26.

Link hover (132 distinct links): worst #61594f on #e8e3d8 5.38 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, dark (26 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 7 | #8a8780 on #111315 (text-faint, text-faint) | 5.19 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | / @390: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 7 | #8a8780 on #090b0c (text-faint, text-faint) | 5.51 | 4.5 | pass | / @390: `nav.tab-bar>button.tab-more` "More" |
| link | 16 | #8a8780 on #090b0c (text-faint, text-faint) | 5.51 | 4.5 | pass | / @390: `nav.tab-bar>a` "Players" |
| note/meta | 2 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | / @390: `div.ledger-row>span>span.ledger-note` "38" |
| row-hover:link | 2 | #d1ad55 on #1d2023 (accent, focus) | 7.65 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>td>a` "2025" |
| row-hover:note/meta | 1 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.muted` "Sale/​Gippsland U18" |
| row-hover:table-cell | 2 | #8a8780 on #1d2023 (text-faint, text-faint) | 4.57 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.not-recorded` "Not recorded" |
| row-hover:table-header | 2 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.muted` "—" |
| secondary-label | 3 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | / @390: `div.hero-search>div.try-chips>span.try-label` "Try" |
| table-cell | 1 | #d1ad55 on #272314 (accent, focus) | 7.35 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>td>span.badge` "P" |
| table-header | 2 | #232322 on #090a0b (text-faint, text-faint) alpha 0.2 | 1.26 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #232322 (rgb(138, 135, 128), alpha 0.2) on #090a0b, 1.26 < 4.5, sizes 10; /players@390, /players/scott-pendlebury-11797@390, /seasons/2026@390, /clubs/footscray@390, /matches/16623@390, /records/most-games@390; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #6d6d6a on #090a0b 3.80 `details.table-details>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.table-wrap.players-pin, div.table-wrap): ratio over the solid colours under it, worst 5.53.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (70 fields) | #8a8780 on #151719 `div>form.search-form.search-box-form>input` /@390 | 5.01 | 4.5 | pass |
| Field boundary or fill vs surroundings (80) | border #7c7f7f / fill #151719 on #111315 `div.filter-grid>div>input` /players@390 | 4.61 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 81 | - | - |
| Outline vs adjacent background, worst | #d1ad55 2px solid on #151719 `nav.tab-bar>button.tab-more` /draft@390: 8.40 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 94 (by route@width); focusable itself 1; reachable only through focusable content 93; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.almanac-hero>div.hero-search>div.try-chips` /@390 (4 focusable), `div.container>details.table-details>div.table-wrap.players-pin` /players@390 (57 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (8 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (53 focusable), `section.section>details.table-details>div.table-wrap` /players/scott-pendlebury-11797@390 (100 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (18 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (15 focusable), `div.anchor>details.table-details>div.table-wrap` /seasons/2026@390 (27 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 26.

Text spacing (1.4.12 override): pages with new clipping: 0 of 26.

Link hover (132 distinct links): worst #8a8780 on #090a0b 5.53 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

