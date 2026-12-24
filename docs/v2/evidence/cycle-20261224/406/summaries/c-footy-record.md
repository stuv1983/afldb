## b0-footy-record-chromium (chromium 151.0.7922.34, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### footy-record, light (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 11 | #5a544a on #efe8da (text-faint, text-faint) | 6.15 | 4.5 | pass | /records/most-games @390: `div.filter-grid>div>div.filter-help` "Any club the player appeared for, at any" |
| chrome | 4 | #5a544a on #f6f1e7 (text-faint, text-faint) | 6.66 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 7 | #4a453c on #efe8da (text-muted, ds-fr-bar-rule) | 7.80 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 9 | #a3221b on #f6f1e7 (accent, accent) | 6.66 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `span>a>span` "Collingwood" |
| note/meta | 2 | #4a453c on #f6f1e7 (text-muted, ds-fr-bar-rule) | 8.45 | 4.5 | pass | / @390: `li>span.ds-fr-ledger-main>span.ds-fr-ledger-note` "38" |
| row-hover:link | 3 | #1b1a17 on #e9e1d0 (text, ds-fr-bar-bg) | 13.38 | 4.5 | pass | /clubs/footscray @1440: `tr>td.wide>a` "Collingwood" |
| row-hover:table-cell | 8 | #8a6410 on #efe8da | 4.40 | 4.5 | **FAIL** | /players/scott-pendlebury-11797 @1440: `tr>td>span.ds-fr-result` "D" |
| row-hover:table-header | 6 | #a3221b on #efe8da (accent, accent) | 6.15 | 4.5 | pass | /records/most-games @1440: `tr>th.ds-fr-pin-next>a` "Scott Pendlebury" |
| secondary-label | 6 | #a3221b on #f6f1e7 (accent, accent) | 6.66 | 4.5 | pass | / @390: `div.ds-page.ds-fr-home>header.ds-fr-hero>p.ds-fr-kicker` "131" |
| table-cell | 3 | #5a544a on #f6f1e7 (text-faint, text-faint) | 6.66 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-fr-muted` "·" |
| table-header | 4 | #cac6bd on #f6f1e7 (text, ds-fr-bar-bg) alpha 0.2 | 1.51 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #cac6bd (rgb(27, 26, 23), alpha 0.2) on #f6f1e7, 1.51 < 4.5, sizes 15; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`
- row-hover:table-cell: #8a6410 (rgb(138, 100, 16)) on #efe8da, 4.40 < 4.5, sizes 17; /players/scott-pendlebury-11797@1440; `tr>td>span.ds-fr-result "D"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #939089 on #f6f1e7 2.82 `section.ds-fr-section>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll.ds-pinned-scroll, span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 1.51.
- below required over the solid colours (check the image by eye): table-header: #cac6bd on #f6f1e7 1.51 < 4.5 (image on `div.ds-table-scroll.ds-pinned-scroll`); /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator` "↕"

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #757575 on #fffdf8 `div.filter-grid>div>input` /players@390 | 4.53 | 4.5 | pass |
| Field boundary or fill vs surroundings (98) | border #1b1a17 / fill #fffdf8 on #efe8da `form.ds-fr-search>div.ds-fr-search-row>input` /@390 | 14.27 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 95 | - | - |
| Outline vs adjacent background, worst | #1f4fd6 3px solid on #efe8da `form.ds-fr-search>div.ds-fr-search-row>input` /@390: 5.47 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 76 (by route@width); focusable itself 74; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (132 distinct links): worst #a3221b on #efe8da 6.15 (needs 4.5) `tr>th>a` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, light (2 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 2 | #5e584f on #e8e3d8 (text-muted, text-muted) | 5.50 | 4.5 | pass | /admin/login @390: `div>div.page-header>p.subtitle` "Password and authenticator code required" |
| chrome | 2 | #765913 on #e8e3d8 (accent, focus) | 5.11 | 4.5 | pass | /admin/login @390: `div.container>div.masthead>span.span` "1897 — Present" |
| control | 2 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | /admin/login @390: `nav.tab-bar>button.tab-more` "More" |
| link | 5 | #765913 on #e8e3d8 (accent, focus) | 5.11 | 4.5 | pass | /admin/login @390: `div.colophon>p>a` "About this data →" |
| secondary-label | 1 | #5e584f on #e8e3d8 (text-muted, text-muted) | 5.50 | 4.5 | pass | /admin/login @390: `div>form>label` "Email" |

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (2 fields) | #757575 on #ffffff `form>label>input` /admin/login@390 | 4.61 | 4.5 | pass |
| Field boundary or fill vs surroundings (6) | border #767676 / fill #ffffff on #e8e3d8 `form>label>input` /admin/login@390 | 3.55 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 5 | - | - |
| Outline vs adjacent background, worst | #765913 2px solid on #e8e3d8 `div.container>div.masthead>a.brand` /admin/login@390: 5.11 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Reflow: pages with page-level horizontal scroll: 0 of 2.

Text spacing (1.4.12 override): pages with new clipping: 0 of 2.

Link hover (6 distinct links): worst #765913 on #e8e3d8 5.11 (needs 4.5) `div.container>div.masthead>a.brand` /admin/login@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### footy-record, dark (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 11 | #e8695f on #14120f (accent, accent) | 5.89 | 4.5 | pass | / @390: `div.meter>div.meter-head>span.meter-value` "1,360 Goals" |
| chrome | 4 | #a39a88 on #14120f (text-faint, text-faint) | 6.71 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 7 | #c3baa8 on #1b1814 (text-muted, ds-fr-bar-muted) | 9.19 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 9 | #e8695f on #14120f (accent, accent) | 5.89 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `span>a>span` "Collingwood" |
| note/meta | 2 | #c3baa8 on #14120f (text-muted, ds-fr-bar-muted) | 9.71 | 4.5 | pass | / @390: `li>span.ds-fr-ledger-main>span.ds-fr-ledger-note` "38" |
| row-hover:link | 3 | #efe9db on #2a261f (text, ds-fr-bar-fg) | 12.43 | 4.5 | pass | /clubs/footscray @1440: `tr>td.wide>a` "Collingwood" |
| row-hover:table-cell | 8 | #e8695f on #1b1814 (accent, accent) | 5.57 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.ds-fr-result` "L" |
| row-hover:table-header | 6 | #e8695f on #1b1814 (accent, accent) | 5.57 | 4.5 | pass | /records/most-games @1440: `tr>th.ds-fr-pin-next>a` "Scott Pendlebury" |
| secondary-label | 6 | #e8695f on #14120f (accent, accent) | 5.89 | 4.5 | pass | / @390: `div.ds-page.ds-fr-home>header.ds-fr-hero>p.ds-fr-kicker` "131" |
| table-cell | 3 | #a39a88 on #14120f (text-faint, text-faint) | 6.71 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-fr-muted` "·" |
| table-header | 4 | #403d38 on #14120f (text, ds-fr-bar-fg) alpha 0.2 | 1.73 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #403d38 (rgb(239, 233, 219), alpha 0.2) on #14120f, 1.73 < 4.5, sizes 15; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #77736b on #14120f 3.94 `section.ds-fr-section>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll.ds-pinned-scroll, span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 1.73.
- below required over the solid colours (check the image by eye): table-header: #403d38 on #14120f 1.73 < 4.5 (image on `div.ds-table-scroll.ds-pinned-scroll`); /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator` "↕"

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #757575 on #211e19 `div.filter-grid>div>input` /players@390 | 3.60 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (98) | border #efe9db / fill #211e19 on #211e19 `div.filter-grid>div>input` /players@390 | 13.72 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 95 | - | - |
| Outline vs adjacent background, worst | #ffd24a 3px solid on #1b1814 `form.ds-fr-search>div.ds-fr-search-row>input` /@390: 12.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 76 (by route@width); focusable itself 74; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (132 distinct links): worst #e8695f on #1b1814 5.57 (needs 4.5) `tr>th>a` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, dark (2 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 2 | #aaa69d on #090a0b (text-muted, text-muted) | 8.16 | 4.5 | pass | /admin/login @390: `div>div.page-header>p.subtitle` "Password and authenticator code required" |
| chrome | 2 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/login @390: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 2 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/login @390: `nav.tab-bar>button.tab-more` "More" |
| link | 5 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/login @390: `nav.tab-bar>a` "Home" |
| secondary-label | 1 | #aaa69d on #090a0b (text-muted, text-muted) | 8.16 | 4.5 | pass | /admin/login @390: `div>form>label` "Email" |

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (2 fields) | #757575 on #3b3b3b `form>label>input` /admin/login@390 | 2.43 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (6) | border #858585 / fill #3b3b3b on #090a0b `form>label>input` /admin/login@390 | 5.37 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 5 | - | - |
| Outline vs adjacent background, worst | #d1ad55 2px solid on #090a0b `form>label>input` /admin/login@390: 9.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Reflow: pages with page-level horizontal scroll: 0 of 2.

Text spacing (1.4.12 override): pages with new clipping: 0 of 2.

Link hover (6 distinct links): worst #d1ad55 on #080a0b 9.28 (needs 4.5) `div.container>div.masthead>a.brand` /admin/login@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

## b0-footy-record-firefox (firefox 153.0, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### footy-record, light (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 11 | #5a544a on #efe8da (text-faint, text-faint) | 6.15 | 4.5 | pass | /records/most-games @390: `div.filter-grid>div>div.filter-help` "Any club the player appeared for, at any" |
| chrome | 4 | #5a544a on #f6f1e7 (text-faint, text-faint) | 6.66 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 7 | #4a453c on #efe8da (text-muted, ds-fr-bar-rule) | 7.80 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 9 | #a3221b on #f6f1e7 (accent, accent) | 6.66 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `span>a>span` "Collingwood" |
| note/meta | 2 | #4a453c on #f6f1e7 (text-muted, ds-fr-bar-rule) | 8.45 | 4.5 | pass | / @390: `li>span.ds-fr-ledger-main>span.ds-fr-ledger-note` "38" |
| row-hover:link | 3 | #1b1a17 on #e9e1d0 (text, ds-fr-bar-bg) | 13.38 | 4.5 | pass | /clubs/footscray @1440: `tr>td.wide>a` "Collingwood" |
| row-hover:table-cell | 8 | #8a6410 on #efe8da | 4.40 | 4.5 | **FAIL** | /players/scott-pendlebury-11797 @1440: `tr>td>span.ds-fr-result` "D" |
| row-hover:table-header | 6 | #a3221b on #efe8da (accent, accent) | 6.15 | 4.5 | pass | /records/most-games @1440: `tr>th.ds-fr-pin-next>a` "Scott Pendlebury" |
| secondary-label | 6 | #a3221b on #f6f1e7 (accent, accent) | 6.66 | 4.5 | pass | / @390: `div.ds-page.ds-fr-home>header.ds-fr-hero>p.ds-fr-kicker` "131" |
| table-cell | 3 | #5a544a on #f6f1e7 (text-faint, text-faint) | 6.66 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-fr-muted` "·" |
| table-header | 4 | #cac6bd on #f6f1e7 (text, ds-fr-bar-bg) alpha 0.2 | 1.51 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #cac6bd (rgb(27, 26, 23), alpha 0.2) on #f6f1e7, 1.51 < 4.5, sizes 15; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`
- row-hover:table-cell: #8a6410 (rgb(138, 100, 16)) on #efe8da, 4.40 < 4.5, sizes 17; /players/scott-pendlebury-11797@1440; `tr>td>span.ds-fr-result "D"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #939089 on #f6f1e7 2.82 `section.ds-fr-section>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll.ds-pinned-scroll, span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 1.51.
- below required over the solid colours (check the image by eye): table-header: #cac6bd on #f6f1e7 1.51 < 4.5 (image on `div.ds-table-scroll.ds-pinned-scroll`); /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator` "↕"

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #84827e on #fffdf8 `div.filter-grid>div>input` /players@390 | 3.79 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (98) | border #1b1a17 / fill #fffdf8 on #efe8da `form.ds-fr-search>div.ds-fr-search-row>input` /@390 | 14.27 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 119 | - | - |
| Outline vs adjacent background, worst | #1f4fd6 3px solid on #efe8da `form.ds-fr-search>div.ds-fr-search-row>input` /@390: 5.47 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 75 (by route@width); focusable itself 73; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (132 distinct links): worst #a3221b on #efe8da 6.15 (needs 4.5) `tr>th>a` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, light (2 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 2 | #5e584f on #e8e3d8 (text-muted, text-muted) | 5.50 | 4.5 | pass | /admin/login @390: `div>div.page-header>p.subtitle` "Password and authenticator code required" |
| chrome | 2 | #765913 on #e7e3d7 (accent, focus) | 5.10 | 4.5 | pass | /admin/login @390: `div.container>div.masthead>span.span` "1897 — Present" |
| control | 2 | #61594f on #e8e2d8 (text-faint, text-faint) | 5.35 | 4.5 | pass | /admin/login @390: `nav.tab-bar>button.tab-more` "More" |
| link | 5 | #765913 on #e8e3d8 (accent, focus) | 5.11 | 4.5 | pass | /admin/login @390: `div.colophon>p>a` "About this data →" |
| secondary-label | 1 | #5e584f on #e8e3d8 (text-muted, text-muted) | 5.50 | 4.5 | pass | /admin/login @390: `div>form>label` "Email" |

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (2 fields) | #757575 on #ffffff `form>label>input` /admin/login@390 | 4.61 | 4.5 | pass |
| Field boundary or fill vs surroundings (6) | border #8f8f9d / fill #ffffff on #e8e3d8 `form>label>input` /admin/login@390 | 2.49 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 7 | - | - |
| Outline vs adjacent background, worst | #765913 2px solid on #e7e3d7 `div.container>div.masthead>a.brand` /admin/login@390: 5.10 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Reflow: pages with page-level horizontal scroll: 0 of 2.

Text spacing (1.4.12 override): pages with new clipping: 0 of 2.

Link hover (6 distinct links): worst #765913 on #e7e3d7 5.10 (needs 4.5) `div.container>div.masthead>a.brand` /admin/login@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### footy-record, dark (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 11 | #e8695f on #14120f (accent, accent) | 5.89 | 4.5 | pass | / @390: `div.meter>div.meter-head>span.meter-value` "1,360 Goals" |
| chrome | 4 | #a39a88 on #14120f (text-faint, text-faint) | 6.71 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 7 | #c3baa8 on #1b1814 (text-muted, ds-fr-bar-muted) | 9.19 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 9 | #e8695f on #14120f (accent, accent) | 5.89 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `span>a>span` "Collingwood" |
| note/meta | 2 | #c3baa8 on #14120f (text-muted, ds-fr-bar-muted) | 9.71 | 4.5 | pass | / @390: `li>span.ds-fr-ledger-main>span.ds-fr-ledger-note` "38" |
| row-hover:link | 3 | #efe9db on #2a261f (text, ds-fr-bar-fg) | 12.43 | 4.5 | pass | /clubs/footscray @1440: `tr>td.wide>a` "Collingwood" |
| row-hover:table-cell | 8 | #e8695f on #1b1814 (accent, accent) | 5.57 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.ds-fr-result` "L" |
| row-hover:table-header | 6 | #e8695f on #1b1814 (accent, accent) | 5.57 | 4.5 | pass | /records/most-games @1440: `tr>th.ds-fr-pin-next>a` "Scott Pendlebury" |
| secondary-label | 6 | #e8695f on #14120f (accent, accent) | 5.89 | 4.5 | pass | / @390: `div.ds-page.ds-fr-home>header.ds-fr-hero>p.ds-fr-kicker` "131" |
| table-cell | 3 | #a39a88 on #14120f (text-faint, text-faint) | 6.71 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-fr-muted` "·" |
| table-header | 4 | #403d38 on #14120f (text, ds-fr-bar-fg) alpha 0.2 | 1.73 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #403d38 (rgb(239, 233, 219), alpha 0.2) on #14120f, 1.73 < 4.5, sizes 15; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #77736b on #14120f 3.94 `section.ds-fr-section>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll.ds-pinned-scroll, span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 1.73.
- below required over the solid colours (check the image by eye): table-header: #403d38 on #14120f 1.73 < 4.5 (image on `div.ds-table-scroll.ds-pinned-scroll`); /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator` "↕"

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #908b82 on #211e19 `div.filter-grid>div>input` /players@390 | 4.92 | 4.5 | pass |
| Field boundary or fill vs surroundings (98) | border #efe9db / fill #211e19 on #211e19 `div.filter-grid>div>input` /players@390 | 13.72 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 119 | - | - |
| Outline vs adjacent background, worst | #ffd24a 3px solid on #1b1814 `form.ds-fr-search>div.ds-fr-search-row>input` /@390: 12.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 75 (by route@width); focusable itself 73; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (132 distinct links): worst #e8695f on #1b1814 5.57 (needs 4.5) `tr>th>a` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, dark (2 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 2 | #aaa69d on #090a0b (text-muted, text-muted) | 8.16 | 4.5 | pass | /admin/login @390: `div>div.page-header>p.subtitle` "Password and authenticator code required" |
| chrome | 2 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/login @390: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 2 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/login @390: `nav.tab-bar>button.tab-more` "More" |
| link | 5 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/login @390: `nav.tab-bar>a` "Home" |
| secondary-label | 1 | #aaa69d on #090a0b (text-muted, text-muted) | 8.16 | 4.5 | pass | /admin/login @390: `div>form>label` "Email" |

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (2 fields) | #9c9ba0 on #2b2a33 `form>label>input` /admin/login@390 | 5.14 | 4.5 | pass |
| Field boundary or fill vs surroundings (6) | border #8f8f9d / fill #2b2a33 on #090a0b `form>label>input` /admin/login@390 | 6.21 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 7 | - | - |
| Outline vs adjacent background, worst | #d1ad55 2px solid on #090a0b `a.skip-link` /admin/login@390: 9.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Reflow: pages with page-level horizontal scroll: 0 of 2.

Text spacing (1.4.12 override): pages with new clipping: 0 of 2.

Link hover (6 distinct links): worst #d1ad55 on #08090a 9.32 (needs 4.5) `div.container>div.masthead>a.brand` /admin/login@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

## b0-footy-record-webkit (webkit 26.5, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### footy-record, light (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 11 | #5a544a on #efe8da (text-faint, text-faint) | 6.15 | 4.5 | pass | /records/most-games @390: `div.filter-grid>div>div.filter-help` "Any club the player appeared for, at any" |
| chrome | 4 | #5a544a on #f6f1e7 (text-faint, text-faint) | 6.66 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 7 | #4a453c on #efe8da (text-muted, ds-fr-bar-rule) | 7.80 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 9 | #a3221b on #f6f1e7 (accent, accent) | 6.66 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `span>a>span` "Collingwood" |
| note/meta | 2 | #4a453c on #f6f1e7 (text-muted, ds-fr-bar-rule) | 8.45 | 4.5 | pass | / @390: `li>span.ds-fr-ledger-main>span.ds-fr-ledger-note` "38" |
| row-hover:link | 3 | #1b1a17 on #e9e1d0 (text, ds-fr-bar-bg) | 13.38 | 4.5 | pass | /clubs/footscray @1440: `tr>td.wide>a` "Collingwood" |
| row-hover:table-cell | 8 | #8a6410 on #efe8da | 4.40 | 4.5 | **FAIL** | /players/scott-pendlebury-11797 @1440: `tr>td>span.ds-fr-result` "D" |
| row-hover:table-header | 6 | #a3221b on #efe8da (accent, accent) | 6.15 | 4.5 | pass | /records/most-games @1440: `tr>th.ds-fr-pin-next>a` "Scott Pendlebury" |
| secondary-label | 6 | #a3221b on #f6f1e7 (accent, accent) | 6.66 | 4.5 | pass | / @390: `div.ds-page.ds-fr-home>header.ds-fr-hero>p.ds-fr-kicker` "131" |
| table-cell | 3 | #5a544a on #f6f1e7 (text-faint, text-faint) | 6.66 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-fr-muted` "·" |
| table-header | 4 | #cac6bd on #f6f1e7 (text, ds-fr-bar-bg) alpha 0.2 | 1.51 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #cac6bd (rgb(27, 26, 23), alpha 0.2) on #f6f1e7, 1.51 < 4.5, sizes 15; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`
- row-hover:table-cell: #8a6410 (rgb(138, 100, 16)) on #efe8da, 4.40 < 4.5, sizes 17; /players/scott-pendlebury-11797@1440; `tr>td>span.ds-fr-result "D"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #939089 on #f6f1e7 2.82 `section.ds-fr-section>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll.ds-pinned-scroll, span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 1.51.
- below required over the solid colours (check the image by eye): table-header: #cac6bd on #f6f1e7 1.51 < 4.5 (image on `div.ds-table-scroll.ds-pinned-scroll`); /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator` "↕"

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #a9a9a9 on #fffdf8 `div.filter-grid>div>input` /players@390 | 2.31 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (98) | border #1b1a17 / fill #fffdf8 on #efe8da `form.ds-fr-search>div.ds-fr-search-row>input` /@390 | 14.27 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 130 | - | - |
| Outline vs adjacent background, worst | #ffd24a 3px solid on #f6f1e7 `ul>li.ds-fr-more>button.ds-fr-more-button` /@1440: 1.28 | 3 (SC 1.4.11) | **FAIL** |
| Outlines below 3:1 | 12: #ffd24a on #f6f1e7 1.28 `ul>li.ds-fr-more>button.ds-fr-more-button` | 0 | **FAIL** |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 75 (by route@width); focusable itself 73; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (132 distinct links): worst #a3221b on #efe8da 6.15 (needs 4.5) `tr>th>a` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, light (2 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 2 | #5e584f on #e8e3d8 (text-muted, text-muted) | 5.50 | 4.5 | pass | /admin/login @390: `div>div.page-header>p.subtitle` "Password and authenticator code required" |
| chrome | 2 | #765913 on #e8e3d8 (accent, focus) | 5.11 | 4.5 | pass | /admin/login @390: `div.container>div.masthead>span.span` "1897 — Present" |
| control | 2 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | /admin/login @390: `nav.tab-bar>button.tab-more` "More" |
| link | 5 | #765913 on #e8e3d8 (accent, focus) | 5.11 | 4.5 | pass | /admin/login @390: `div.colophon>p>a` "About this data →" |
| secondary-label | 1 | #5e584f on #e8e3d8 (text-muted, text-muted) | 5.50 | 4.5 | pass | /admin/login @390: `div>form>label` "Email" |

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (2 fields) | #a9a9a9 on #ffffff `form>label>input` /admin/login@390 | 2.35 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (6) | border #808080 / fill #ffffff on #e8e3d8 `form>label>input` /admin/login@390 | 3.09 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 4 | - | - |
| Outline vs adjacent background, worst | #765913 2px solid on #e8e3d8 `header.site-header>div.container>button.theme-toggle` /admin/login@390: 5.11 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Reflow: pages with page-level horizontal scroll: 0 of 2.

Text spacing (1.4.12 override): pages with new clipping: 0 of 2.

Link hover (6 distinct links): worst #765913 on #e8e3d8 5.11 (needs 4.5) `div.container>div.masthead>a.brand` /admin/login@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### footy-record, dark (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 11 | #e8695f on #14120f (accent, accent) | 5.89 | 4.5 | pass | / @390: `div.meter>div.meter-head>span.meter-value` "1,360 Goals" |
| chrome | 4 | #a39a88 on #14120f (text-faint, text-faint) | 6.71 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 7 | #c3baa8 on #1b1814 (text-muted, ds-fr-bar-muted) | 9.19 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 9 | #e8695f on #14120f (accent, accent) | 5.89 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `span>a>span` "Collingwood" |
| note/meta | 2 | #c3baa8 on #14120f (text-muted, ds-fr-bar-muted) | 9.71 | 4.5 | pass | / @390: `li>span.ds-fr-ledger-main>span.ds-fr-ledger-note` "38" |
| row-hover:link | 3 | #efe9db on #2a261f (text, ds-fr-bar-fg) | 12.43 | 4.5 | pass | /clubs/footscray @1440: `tr>td.wide>a` "Collingwood" |
| row-hover:table-cell | 8 | #e8695f on #1b1814 (accent, accent) | 5.57 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.ds-fr-result` "L" |
| row-hover:table-header | 6 | #e8695f on #1b1814 (accent, accent) | 5.57 | 4.5 | pass | /records/most-games @1440: `tr>th.ds-fr-pin-next>a` "Scott Pendlebury" |
| secondary-label | 6 | #e8695f on #14120f (accent, accent) | 5.89 | 4.5 | pass | / @390: `div.ds-page.ds-fr-home>header.ds-fr-hero>p.ds-fr-kicker` "131" |
| table-cell | 3 | #a39a88 on #14120f (text-faint, text-faint) | 6.71 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-fr-muted` "·" |
| table-header | 4 | #403d38 on #14120f (text, ds-fr-bar-fg) alpha 0.2 | 1.73 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #403d38 (rgb(239, 233, 219), alpha 0.2) on #14120f, 1.73 < 4.5, sizes 15; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #77736b on #14120f 3.94 `section.ds-fr-section>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll.ds-pinned-scroll, span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 1.73.
- below required over the solid colours (check the image by eye): table-header: #403d38 on #14120f 1.73 < 4.5 (image on `div.ds-table-scroll.ds-pinned-scroll`); /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator` "↕"

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #a39a88 on #211e19 `form.ds-fr-search>div.ds-fr-search-row>input` /@390 | 5.96 | 4.5 | pass |
| Field boundary or fill vs surroundings (98) | border #efe9db / fill #211e19 on #211e19 `div.filter-grid>div>input` /players@390 | 13.72 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 130 | - | - |
| Outline vs adjacent background, worst | #ffd24a 3px solid on #1b1814 `form.ds-fr-search>div.ds-fr-search-row>input` /@390: 12.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 75 (by route@width); focusable itself 73; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (132 distinct links): worst #e8695f on #1b1814 5.57 (needs 4.5) `tr>th>a` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, dark (2 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 2 | #aaa69d on #090a0b (text-muted, text-muted) | 8.16 | 4.5 | pass | /admin/login @390: `div>div.page-header>p.subtitle` "Password and authenticator code required" |
| chrome | 2 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/login @390: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 2 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/login @390: `nav.tab-bar>button.tab-more` "More" |
| link | 5 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/login @390: `nav.tab-bar>a` "Home" |
| secondary-label | 1 | #aaa69d on #090a0b (text-muted, text-muted) | 8.16 | 4.5 | pass | /admin/login @390: `div>form>label` "Email" |

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (2 fields) | #a9a9a9 on #1e1e1e `form>label>input` /admin/login@390 | 7.09 | 4.5 | pass |
| Field boundary or fill vs surroundings (6) | border #808080 / fill #1e1e1e on #090a0b `form>label>input` /admin/login@390 | 5.02 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 4 | - | - |
| Outline vs adjacent background, worst | #d1ad55 2px solid on #090a0b `form>label>input` /admin/login@390: 9.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Reflow: pages with page-level horizontal scroll: 0 of 2.

Text spacing (1.4.12 override): pages with new clipping: 0 of 2.

Link hover (6 distinct links): worst #d1ad55 on #080a0b 9.28 (needs 4.5) `div.container>div.masthead>a.brand` /admin/login@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

## f1-footy-record-chromium (chromium 151.0.7922.34, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### footy-record, light (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 11 | #5a544a on #efe8da (text-faint, text-faint) | 6.15 | 4.5 | pass | /records/most-games @390: `div.filter-grid>div>div.filter-help` "Any club the player appeared for, at any" |
| chrome | 4 | #5a544a on #f6f1e7 (text-faint, text-faint) | 6.66 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 7 | #4a453c on #efe8da (text-muted, ds-fr-bar-rule) | 7.80 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 9 | #a3221b on #f6f1e7 (accent, accent) | 6.66 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `span>a>span` "Collingwood" |
| note/meta | 2 | #4a453c on #f6f1e7 (text-muted, ds-fr-bar-rule) | 8.45 | 4.5 | pass | / @390: `li>span.ds-fr-ledger-main>span.ds-fr-ledger-note` "38" |
| row-hover:link | 3 | #1b1a17 on #e9e1d0 (text, ds-fr-bar-bg) | 13.38 | 4.5 | pass | /clubs/footscray @1440: `tr>td.wide>a` "Collingwood" |
| row-hover:table-cell | 8 | #805e0f on #efe8da | 4.89 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.ds-fr-result` "D" |
| row-hover:table-header | 6 | #a3221b on #efe8da (accent, accent) | 6.15 | 4.5 | pass | /records/most-games @1440: `tr>th.ds-fr-pin-next>a` "Scott Pendlebury" |
| secondary-label | 6 | #a3221b on #f6f1e7 (accent, accent) | 6.66 | 4.5 | pass | / @390: `div.ds-page.ds-fr-home>header.ds-fr-hero>p.ds-fr-kicker` "131" |
| table-cell | 3 | #5a544a on #f6f1e7 (text-faint, text-faint) | 6.66 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-fr-muted` "·" |
| table-header | 4 | #cac6bd on #f6f1e7 (text, ds-fr-bar-bg) alpha 0.2 | 1.51 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #cac6bd (rgb(27, 26, 23), alpha 0.2) on #f6f1e7, 1.51 < 4.5, sizes 15; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #939089 on #f6f1e7 2.82 `section.ds-fr-section>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll.ds-pinned-scroll, span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 1.51.
- below required over the solid colours (check the image by eye): table-header: #cac6bd on #f6f1e7 1.51 < 4.5 (image on `div.ds-table-scroll.ds-pinned-scroll`); /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator` "↕"

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #5a544a on #fffdf8 `form.ds-fr-search>div.ds-fr-search-row>input` /@390 | 7.37 | 4.5 | pass |
| Field boundary or fill vs surroundings (98) | border #1b1a17 / fill #fffdf8 on #efe8da `form.ds-fr-search>div.ds-fr-search-row>input` /@390 | 14.27 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 95 | - | - |
| Outline vs adjacent background, worst | #1f4fd6 3px solid on #efe8da `form.ds-fr-search>div.ds-fr-search-row>input` /@390: 5.47 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 76 (by route@width); focusable itself 74; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (132 distinct links): worst #a3221b on #efe8da 6.15 (needs 4.5) `tr>th>a` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, light (2 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 2 | #5e584f on #e8e3d8 (text-muted, text-muted) | 5.50 | 4.5 | pass | /admin/login @390: `div>div.page-header>p.subtitle` "Password and authenticator code required" |
| chrome | 2 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | /admin/login @390: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 2 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | /admin/login @390: `nav.tab-bar>button.tab-more` "More" |
| link | 5 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | /admin/login @390: `nav.tab-bar>a` "Home" |
| secondary-label | 1 | #5e584f on #e8e3d8 (text-muted, text-muted) | 5.50 | 4.5 | pass | /admin/login @390: `div>form>label` "Email" |

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (2 fields) | #61594f on #f1ede4 `form>label>input` /admin/login@390 | 5.89 | 4.5 | pass |
| Field boundary or fill vs surroundings (6) | border #797267 / fill #f1ede4 on #e8e3d8 `form>label>input` /admin/login@390 | 3.72 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 5 | - | - |
| Outline vs adjacent background, worst | #715511 2px solid on #e8e3d8 `div.container>div.masthead>a.brand` /admin/login@390: 5.45 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Reflow: pages with page-level horizontal scroll: 0 of 2.

Text spacing (1.4.12 override): pages with new clipping: 0 of 2.

Link hover (6 distinct links): worst #715511 on #e8e3d8 5.45 (needs 4.5) `div.container>div.masthead>a.brand` /admin/login@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### footy-record, dark (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 11 | #e8695f on #14120f (accent, accent) | 5.89 | 4.5 | pass | / @390: `div.meter>div.meter-head>span.meter-value` "1,360 Goals" |
| chrome | 4 | #a39a88 on #14120f (text-faint, text-faint) | 6.71 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 7 | #c3baa8 on #1b1814 (text-muted, ds-fr-bar-muted) | 9.19 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 9 | #e8695f on #14120f (accent, accent) | 5.89 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `span>a>span` "Collingwood" |
| note/meta | 2 | #c3baa8 on #14120f (text-muted, ds-fr-bar-muted) | 9.71 | 4.5 | pass | / @390: `li>span.ds-fr-ledger-main>span.ds-fr-ledger-note` "38" |
| row-hover:link | 3 | #efe9db on #2a261f (text, ds-fr-bar-fg) | 12.43 | 4.5 | pass | /clubs/footscray @1440: `tr>td.wide>a` "Collingwood" |
| row-hover:table-cell | 8 | #e8695f on #1b1814 (accent, accent) | 5.57 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.ds-fr-result` "L" |
| row-hover:table-header | 6 | #e8695f on #1b1814 (accent, accent) | 5.57 | 4.5 | pass | /records/most-games @1440: `tr>th.ds-fr-pin-next>a` "Scott Pendlebury" |
| secondary-label | 6 | #e8695f on #14120f (accent, accent) | 5.89 | 4.5 | pass | / @390: `div.ds-page.ds-fr-home>header.ds-fr-hero>p.ds-fr-kicker` "131" |
| table-cell | 3 | #a39a88 on #14120f (text-faint, text-faint) | 6.71 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-fr-muted` "·" |
| table-header | 4 | #403d38 on #14120f (text, ds-fr-bar-fg) alpha 0.2 | 1.73 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #403d38 (rgb(239, 233, 219), alpha 0.2) on #14120f, 1.73 < 4.5, sizes 15; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #77736b on #14120f 3.94 `section.ds-fr-section>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll.ds-pinned-scroll, span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 1.73.
- below required over the solid colours (check the image by eye): table-header: #403d38 on #14120f 1.73 < 4.5 (image on `div.ds-table-scroll.ds-pinned-scroll`); /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator` "↕"

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #a39a88 on #211e19 `form.ds-fr-search>div.ds-fr-search-row>input` /@390 | 5.96 | 4.5 | pass |
| Field boundary or fill vs surroundings (98) | border #efe9db / fill #211e19 on #211e19 `div.filter-grid>div>input` /players@390 | 13.72 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 95 | - | - |
| Outline vs adjacent background, worst | #ffd24a 3px solid on #1b1814 `form.ds-fr-search>div.ds-fr-search-row>input` /@390: 12.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 76 (by route@width); focusable itself 74; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (132 distinct links): worst #e8695f on #1b1814 5.57 (needs 4.5) `tr>th>a` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, dark (2 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 2 | #aaa69d on #090a0b (text-muted, text-muted) | 8.16 | 4.5 | pass | /admin/login @390: `div>div.page-header>p.subtitle` "Password and authenticator code required" |
| chrome | 2 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/login @390: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 2 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/login @390: `nav.tab-bar>button.tab-more` "More" |
| link | 5 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/login @390: `nav.tab-bar>a` "Home" |
| secondary-label | 1 | #aaa69d on #090a0b (text-muted, text-muted) | 8.16 | 4.5 | pass | /admin/login @390: `div>form>label` "Email" |

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (2 fields) | #8a8780 on #151719 `form>label>input` /admin/login@390 | 5.01 | 4.5 | pass |
| Field boundary or fill vs surroundings (6) | border #7c7f7f / fill #151719 on #090a0b `form>label>input` /admin/login@390 | 4.91 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 5 | - | - |
| Outline vs adjacent background, worst | #d1ad55 2px solid on #090a0b `form>label>input` /admin/login@390: 9.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Reflow: pages with page-level horizontal scroll: 0 of 2.

Text spacing (1.4.12 override): pages with new clipping: 0 of 2.

Link hover (6 distinct links): worst #d1ad55 on #080a0b 9.28 (needs 4.5) `div.container>div.masthead>a.brand` /admin/login@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

## f1-footy-record-firefox (firefox 153.0, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### footy-record, light (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 11 | #5a544a on #efe8da (text-faint, text-faint) | 6.15 | 4.5 | pass | /records/most-games @390: `div.filter-grid>div>div.filter-help` "Any club the player appeared for, at any" |
| chrome | 4 | #5a544a on #f6f1e7 (text-faint, text-faint) | 6.66 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 7 | #4a453c on #efe8da (text-muted, ds-fr-bar-rule) | 7.80 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 9 | #a3221b on #f6f1e7 (accent, accent) | 6.66 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `span>a>span` "Collingwood" |
| note/meta | 2 | #4a453c on #f6f1e7 (text-muted, ds-fr-bar-rule) | 8.45 | 4.5 | pass | / @390: `li>span.ds-fr-ledger-main>span.ds-fr-ledger-note` "38" |
| row-hover:link | 3 | #1b1a17 on #e9e1d0 (text, ds-fr-bar-bg) | 13.38 | 4.5 | pass | /clubs/footscray @1440: `tr>td.wide>a` "Collingwood" |
| row-hover:table-cell | 8 | #805e0f on #efe8da | 4.89 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.ds-fr-result` "D" |
| row-hover:table-header | 6 | #a3221b on #efe8da (accent, accent) | 6.15 | 4.5 | pass | /records/most-games @1440: `tr>th.ds-fr-pin-next>a` "Scott Pendlebury" |
| secondary-label | 6 | #a3221b on #f6f1e7 (accent, accent) | 6.66 | 4.5 | pass | / @390: `div.ds-page.ds-fr-home>header.ds-fr-hero>p.ds-fr-kicker` "131" |
| table-cell | 3 | #5a544a on #f6f1e7 (text-faint, text-faint) | 6.66 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-fr-muted` "·" |
| table-header | 4 | #cac6bd on #f6f1e7 (text, ds-fr-bar-bg) alpha 0.2 | 1.51 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #cac6bd (rgb(27, 26, 23), alpha 0.2) on #f6f1e7, 1.51 < 4.5, sizes 15; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #939089 on #f6f1e7 2.82 `section.ds-fr-section>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll.ds-pinned-scroll, span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 1.51.
- below required over the solid colours (check the image by eye): table-header: #cac6bd on #f6f1e7 1.51 < 4.5 (image on `div.ds-table-scroll.ds-pinned-scroll`); /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator` "↕"

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #5a544a on #fffdf8 `form.ds-fr-search>div.ds-fr-search-row>input` /@390 | 7.37 | 4.5 | pass |
| Field boundary or fill vs surroundings (98) | border #1b1a17 / fill #fffdf8 on #efe8da `form.ds-fr-search>div.ds-fr-search-row>input` /@390 | 14.27 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 119 | - | - |
| Outline vs adjacent background, worst | #1f4fd6 3px solid on #efe8da `form.ds-fr-search>div.ds-fr-search-row>input` /@390: 5.47 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 75 (by route@width); focusable itself 73; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (132 distinct links): worst #a3221b on #efe8da 6.15 (needs 4.5) `tr>th>a` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, light (2 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 2 | #5e584f on #e8e3d8 (text-muted, text-muted) | 5.50 | 4.5 | pass | /admin/login @390: `div>div.page-header>p.subtitle` "Password and authenticator code required" |
| chrome | 2 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | /admin/login @390: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 2 | #61594f on #e8e2d8 (text-faint, text-faint) | 5.35 | 4.5 | pass | /admin/login @390: `nav.tab-bar>button.tab-more` "More" |
| link | 5 | #61594f on #e8e2d8 (text-faint, text-faint) | 5.35 | 4.5 | pass | /admin/login @390: `nav.tab-bar>a` "Home" |
| secondary-label | 1 | #5e584f on #e8e3d8 (text-muted, text-muted) | 5.50 | 4.5 | pass | /admin/login @390: `div>form>label` "Email" |

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (2 fields) | #61594f on #f1ede4 `form>label>input` /admin/login@390 | 5.89 | 4.5 | pass |
| Field boundary or fill vs surroundings (6) | border #797267 / fill #f1ede4 on #e8e3d8 `form>label>input` /admin/login@390 | 3.72 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 7 | - | - |
| Outline vs adjacent background, worst | #715511 2px solid on #e7e3d7 `div.container>div.masthead>a.brand` /admin/login@390: 5.44 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Reflow: pages with page-level horizontal scroll: 0 of 2.

Text spacing (1.4.12 override): pages with new clipping: 0 of 2.

Link hover (6 distinct links): worst #715511 on #e7e3d7 5.44 (needs 4.5) `div.container>div.masthead>a.brand` /admin/login@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### footy-record, dark (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 11 | #e8695f on #14120f (accent, accent) | 5.89 | 4.5 | pass | / @390: `div.meter>div.meter-head>span.meter-value` "1,360 Goals" |
| chrome | 4 | #a39a88 on #14120f (text-faint, text-faint) | 6.71 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 7 | #c3baa8 on #1b1814 (text-muted, ds-fr-bar-muted) | 9.19 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 9 | #e8695f on #14120f (accent, accent) | 5.89 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `span>a>span` "Collingwood" |
| note/meta | 2 | #c3baa8 on #14120f (text-muted, ds-fr-bar-muted) | 9.71 | 4.5 | pass | / @390: `li>span.ds-fr-ledger-main>span.ds-fr-ledger-note` "38" |
| row-hover:link | 3 | #efe9db on #2a261f (text, ds-fr-bar-fg) | 12.43 | 4.5 | pass | /clubs/footscray @1440: `tr>td.wide>a` "Collingwood" |
| row-hover:table-cell | 8 | #e8695f on #1b1814 (accent, accent) | 5.57 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.ds-fr-result` "L" |
| row-hover:table-header | 6 | #e8695f on #1b1814 (accent, accent) | 5.57 | 4.5 | pass | /records/most-games @1440: `tr>th.ds-fr-pin-next>a` "Scott Pendlebury" |
| secondary-label | 6 | #e8695f on #14120f (accent, accent) | 5.89 | 4.5 | pass | / @390: `div.ds-page.ds-fr-home>header.ds-fr-hero>p.ds-fr-kicker` "131" |
| table-cell | 3 | #a39a88 on #14120f (text-faint, text-faint) | 6.71 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-fr-muted` "·" |
| table-header | 4 | #403d38 on #14120f (text, ds-fr-bar-fg) alpha 0.2 | 1.73 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #403d38 (rgb(239, 233, 219), alpha 0.2) on #14120f, 1.73 < 4.5, sizes 15; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #77736b on #14120f 3.94 `section.ds-fr-section>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll.ds-pinned-scroll, span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 1.73.
- below required over the solid colours (check the image by eye): table-header: #403d38 on #14120f 1.73 < 4.5 (image on `div.ds-table-scroll.ds-pinned-scroll`); /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator` "↕"

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #a39a88 on #211e19 `form.ds-fr-search>div.ds-fr-search-row>input` /@390 | 5.96 | 4.5 | pass |
| Field boundary or fill vs surroundings (98) | border #efe9db / fill #211e19 on #211e19 `div.filter-grid>div>input` /players@390 | 13.72 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 119 | - | - |
| Outline vs adjacent background, worst | #ffd24a 3px solid on #1b1814 `form.ds-fr-search>div.ds-fr-search-row>input` /@390: 12.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 75 (by route@width); focusable itself 73; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (132 distinct links): worst #e8695f on #1b1814 5.57 (needs 4.5) `tr>th>a` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, dark (2 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 2 | #aaa69d on #090a0b (text-muted, text-muted) | 8.16 | 4.5 | pass | /admin/login @390: `div>div.page-header>p.subtitle` "Password and authenticator code required" |
| chrome | 2 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/login @390: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 2 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/login @390: `nav.tab-bar>button.tab-more` "More" |
| link | 5 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/login @390: `nav.tab-bar>a` "Home" |
| secondary-label | 1 | #aaa69d on #090a0b (text-muted, text-muted) | 8.16 | 4.5 | pass | /admin/login @390: `div>form>label` "Email" |

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (2 fields) | #8a8780 on #151719 `form>label>input` /admin/login@390 | 5.01 | 4.5 | pass |
| Field boundary or fill vs surroundings (6) | border #7c7f7f / fill #151719 on #090a0b `form>label>input` /admin/login@390 | 4.91 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 7 | - | - |
| Outline vs adjacent background, worst | #d1ad55 2px solid on #090a0b `a.skip-link` /admin/login@390: 9.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Reflow: pages with page-level horizontal scroll: 0 of 2.

Text spacing (1.4.12 override): pages with new clipping: 0 of 2.

Link hover (6 distinct links): worst #d1ad55 on #08090a 9.32 (needs 4.5) `div.container>div.masthead>a.brand` /admin/login@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

## f1-footy-record-webkit (webkit 26.5, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### footy-record, light (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 11 | #5a544a on #efe8da (text-faint, text-faint) | 6.15 | 4.5 | pass | /records/most-games @390: `div.filter-grid>div>div.filter-help` "Any club the player appeared for, at any" |
| chrome | 4 | #5a544a on #f6f1e7 (text-faint, text-faint) | 6.66 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 7 | #4a453c on #efe8da (text-muted, ds-fr-bar-rule) | 7.80 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 9 | #a3221b on #f6f1e7 (accent, accent) | 6.66 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `span>a>span` "Collingwood" |
| note/meta | 2 | #4a453c on #f6f1e7 (text-muted, ds-fr-bar-rule) | 8.45 | 4.5 | pass | / @390: `li>span.ds-fr-ledger-main>span.ds-fr-ledger-note` "38" |
| row-hover:link | 3 | #1b1a17 on #e9e1d0 (text, ds-fr-bar-bg) | 13.38 | 4.5 | pass | /clubs/footscray @1440: `tr>td.wide>a` "Collingwood" |
| row-hover:table-cell | 8 | #805e0f on #efe8da | 4.89 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.ds-fr-result` "D" |
| row-hover:table-header | 6 | #a3221b on #efe8da (accent, accent) | 6.15 | 4.5 | pass | /records/most-games @1440: `tr>th.ds-fr-pin-next>a` "Scott Pendlebury" |
| secondary-label | 6 | #a3221b on #f6f1e7 (accent, accent) | 6.66 | 4.5 | pass | / @390: `div.ds-page.ds-fr-home>header.ds-fr-hero>p.ds-fr-kicker` "131" |
| table-cell | 3 | #5a544a on #f6f1e7 (text-faint, text-faint) | 6.66 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-fr-muted` "·" |
| table-header | 4 | #cac6bd on #f6f1e7 (text, ds-fr-bar-bg) alpha 0.2 | 1.51 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #cac6bd (rgb(27, 26, 23), alpha 0.2) on #f6f1e7, 1.51 < 4.5, sizes 15; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #939089 on #f6f1e7 2.82 `section.ds-fr-section>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll.ds-pinned-scroll, span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 1.51.
- below required over the solid colours (check the image by eye): table-header: #cac6bd on #f6f1e7 1.51 < 4.5 (image on `div.ds-table-scroll.ds-pinned-scroll`); /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator` "↕"

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #5a544a on #fffdf8 `form.ds-fr-search>div.ds-fr-search-row>input` /@390 | 7.37 | 4.5 | pass |
| Field boundary or fill vs surroundings (98) | border #1b1a17 / fill #fffdf8 on #efe8da `form.ds-fr-search>div.ds-fr-search-row>input` /@390 | 14.27 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 130 | - | - |
| Outline vs adjacent background, worst | #ffd24a 3px solid on #f6f1e7 `ul>li.ds-fr-more>button.ds-fr-more-button` /@1440: 1.28 | 3 (SC 1.4.11) | **FAIL** |
| Outlines below 3:1 | 12: #ffd24a on #f6f1e7 1.28 `ul>li.ds-fr-more>button.ds-fr-more-button` | 0 | **FAIL** |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 75 (by route@width); focusable itself 73; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (131 distinct links): worst #a3221b on #efe8da 6.15 (needs 4.5) `tr>th>a` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, light (2 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 2 | #5e584f on #e8e3d8 (text-muted, text-muted) | 5.50 | 4.5 | pass | /admin/login @390: `div>div.page-header>p.subtitle` "Password and authenticator code required" |
| chrome | 2 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | /admin/login @390: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 2 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | /admin/login @390: `nav.tab-bar>button.tab-more` "More" |
| link | 5 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | /admin/login @390: `nav.tab-bar>a` "Home" |
| secondary-label | 1 | #5e584f on #e8e3d8 (text-muted, text-muted) | 5.50 | 4.5 | pass | /admin/login @390: `div>form>label` "Email" |

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (2 fields) | #61594f on #f1ede4 `form>label>input` /admin/login@390 | 5.89 | 4.5 | pass |
| Field boundary or fill vs surroundings (6) | border #797267 / fill #f1ede4 on #e8e3d8 `form>label>input` /admin/login@390 | 3.72 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 4 | - | - |
| Outline vs adjacent background, worst | #715511 2px solid on #e8e3d8 `header.site-header>div.container>button.theme-toggle` /admin/login@390: 5.45 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Reflow: pages with page-level horizontal scroll: 0 of 2.

Text spacing (1.4.12 override): pages with new clipping: 0 of 2.

Link hover (6 distinct links): worst #715511 on #e8e3d8 5.45 (needs 4.5) `div.container>div.masthead>a.brand` /admin/login@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### footy-record, dark (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 11 | #e8695f on #14120f (accent, accent) | 5.89 | 4.5 | pass | / @390: `div.meter>div.meter-head>span.meter-value` "1,360 Goals" |
| chrome | 4 | #a39a88 on #14120f (text-faint, text-faint) | 6.71 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 7 | #c3baa8 on #1b1814 (text-muted, ds-fr-bar-muted) | 9.19 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 9 | #e8695f on #14120f (accent, accent) | 5.89 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `span>a>span` "Collingwood" |
| note/meta | 2 | #c3baa8 on #14120f (text-muted, ds-fr-bar-muted) | 9.71 | 4.5 | pass | / @390: `li>span.ds-fr-ledger-main>span.ds-fr-ledger-note` "38" |
| row-hover:link | 3 | #efe9db on #2a261f (text, ds-fr-bar-fg) | 12.43 | 4.5 | pass | /clubs/footscray @1440: `tr>td.wide>a` "Collingwood" |
| row-hover:table-cell | 8 | #e8695f on #1b1814 (accent, accent) | 5.57 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span.ds-fr-result` "L" |
| row-hover:table-header | 6 | #e8695f on #1b1814 (accent, accent) | 5.57 | 4.5 | pass | /records/most-games @1440: `tr>th.ds-fr-pin-next>a` "Scott Pendlebury" |
| secondary-label | 6 | #e8695f on #14120f (accent, accent) | 5.89 | 4.5 | pass | / @390: `div.ds-page.ds-fr-home>header.ds-fr-hero>p.ds-fr-kicker` "131" |
| table-cell | 3 | #a39a88 on #14120f (text-faint, text-faint) | 6.71 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-fr-muted` "·" |
| table-header | 4 | #403d38 on #14120f (text, ds-fr-bar-fg) alpha 0.2 | 1.73 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #403d38 (rgb(239, 233, 219), alpha 0.2) on #14120f, 1.73 < 4.5, sizes 15; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #77736b on #14120f 3.94 `section.ds-fr-section>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll.ds-pinned-scroll, span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 1.73.
- below required over the solid colours (check the image by eye): table-header: #403d38 on #14120f 1.73 < 4.5 (image on `div.ds-table-scroll.ds-pinned-scroll`); /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator` "↕"

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #a39a88 on #211e19 `form.ds-fr-search>div.ds-fr-search-row>input` /@390 | 5.96 | 4.5 | pass |
| Field boundary or fill vs surroundings (98) | border #efe9db / fill #211e19 on #211e19 `div.filter-grid>div>input` /players@390 | 13.72 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 130 | - | - |
| Outline vs adjacent background, worst | #ffd24a 3px solid on #1b1814 `form.ds-fr-search>div.ds-fr-search-row>input` /@390: 12.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 75 (by route@width); focusable itself 73; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (132 distinct links): worst #e8695f on #1b1814 5.57 (needs 4.5) `tr>th>a` /players@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, dark (2 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 2 | #aaa69d on #090a0b (text-muted, text-muted) | 8.16 | 4.5 | pass | /admin/login @390: `div>div.page-header>p.subtitle` "Password and authenticator code required" |
| chrome | 2 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/login @390: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 2 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/login @390: `nav.tab-bar>button.tab-more` "More" |
| link | 5 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/login @390: `nav.tab-bar>a` "Home" |
| secondary-label | 1 | #aaa69d on #090a0b (text-muted, text-muted) | 8.16 | 4.5 | pass | /admin/login @390: `div>form>label` "Email" |

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (2 fields) | #8a8780 on #151719 `form>label>input` /admin/login@390 | 5.01 | 4.5 | pass |
| Field boundary or fill vs surroundings (6) | border #7c7f7f / fill #151719 on #090a0b `form>label>input` /admin/login@390 | 4.91 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 4 | - | - |
| Outline vs adjacent background, worst | #d1ad55 2px solid on #090a0b `form>label>input` /admin/login@390: 9.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Reflow: pages with page-level horizontal scroll: 0 of 2.

Text spacing (1.4.12 override): pages with new clipping: 0 of 2.

Link hover (6 distinct links): worst #d1ad55 on #080a0b 9.28 (needs 4.5) `div.container>div.masthead>a.brand` /admin/login@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

