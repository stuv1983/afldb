## b0-club-archive-chromium (chromium 151.0.7922.34, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### club-archive, light (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 10 | #6b5a40 on #f7f2e6 (text-faint, text-faint) | 5.95 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 7 | #6b5a40 on #ede6d6 (text-faint, text-faint) | 5.34 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 5 | #5a4526 on #f7f2e6 (text-muted, text-muted) | 8.12 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-title` "Advanced search" |
| link | 12 | #5a4526 on #ede6d6 (text-muted, text-muted) | 7.30 | 4.5 | pass | / @390: `div.ds-ca-bar>a.ds-ca-brand>span.ds-ca-tagline` "The Football Archive" |
| note/meta | 3 | #5a4526 on #ede6d6 (text-muted, text-muted) | 7.30 | 4.5 | pass | / @390: `li.ds-ca-ledger-row>span.ds-ca-ledger-main>span.ds-ca-ledger-note` "38" |
| row-hover:link | 2 | #1f3a5f on #e0d6bf (accent, accent) | 7.95 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>a` "2005 National Draft — Pick 5" |
| row-hover:table-cell | 3 | #5a4526 on #e0d6bf (text-muted, text-muted) | 6.28 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.ds-ca-muted` "Sale/​Gippsland U18" |
| row-hover:table-header | 7 | #5a4526 on #e0d6bf (text-muted, text-muted) | 6.28 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.ds-ca-muted` "—" |
| secondary-label | 2 | #5a4526 on #ede6d6 (text-muted, text-muted) | 7.30 | 4.5 | pass | / @390: `div.ds-ca-actions>form.ds-ca-search>label.ds-ca-search-label` "Find a club, person or season" |
| table-cell | 3 | #5a4526 on #f7f2e6 (text-muted, text-muted) | 8.12 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-ca-era` "·" |
| table-header | 6 | #d8cfc0 on #f7f2e6 (text-muted, text-muted) alpha 0.2 | 1.38 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #d8cfc0 (rgb(90, 69, 38), alpha 0.2) on #f7f2e6, 1.38 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #8c867c on #ede6d6 2.91 `div.ds-ca-pager>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll, span.ds-nr-key-glyph, div.table-wrap): ratio over the solid colours under it, worst 7.30.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #fbf8f1 on #fbf8f1 `form.ds-ca-search>div.ds-ca-search-field>input.ds-ca-search-input` /@390 | 1.00 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (98) | border #2a2622 / fill #fbf8f1 on #ede6d6 `form.ds-ca-search>div.ds-ca-search-field>input.ds-ca-search-input` /@390 | 12.08 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 147 | - | - |
| Outline vs adjacent background, worst | #1f4fd6 3px solid on #ede6d6 `div.ds-ca-inner>div.ds-ca-bar>a.ds-ca-brand` /@390: 5.37 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 75 (by route@width); focusable itself 73; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (133 distinct links): worst #5a4526 on #f7f2e6 8.12 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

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

### club-archive, dark (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 10 | #a89a7c on #26211a (text-faint, text-faint) | 5.76 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 7 | #a89a7c on #181510 (text-faint, text-faint) | 6.57 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 6 | #181510 on #8f7f60 (bg, bg) | 4.66 | 4.5 | pass | /search?q=Marcus%20Bontempelli @390: `div>form.search-form.search-box-form>button.btn` "Search" |
| link | 12 | #181510 on #8f7f60 (bg, bg) | 4.66 | 4.5 | pass | /no-such-page-c24 @390: `div.empty>p.empty-actions>a.btn` "Search AFLDB" |
| note/meta | 3 | #c8b898 on #26211a (text-muted, text-muted) | 8.19 | 4.5 | pass | /players @390: `div.ds-table-block>figure.ds-table-figure>figcaption.ds-table-note` "Career totals. Brownlow votes are season" |
| row-hover:link | 2 | #8fb0dc on #2f2920 (accent, accent) | 6.45 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>a` "2005 National Draft — Pick 5" |
| row-hover:table-cell | 3 | #c8b898 on #2f2920 (text-muted, text-muted) | 7.38 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.ds-ca-muted` "Sale/​Gippsland U18" |
| row-hover:table-header | 7 | #8fb0dc on #2f2920 (accent, accent) | 6.45 | 4.5 | pass | /players @1440: `tr>th>a` "Scott Pendlebury" |
| secondary-label | 2 | #c8b898 on #26211a (text-muted, text-muted) | 8.19 | 4.5 | pass | / @390: `dl.ds-ca-figures>div.ds-ca-figure>dt` "Players" |
| table-cell | 3 | #c8b898 on #26211a (text-muted, text-muted) | 8.19 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-ca-era` "·" |
| table-header | 6 | #463f33 on #26211a (text-muted, text-muted) alpha 0.2 | 1.54 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #463f33 (rgb(200, 184, 152), alpha 0.2) on #26211a, 1.54 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #827d71 on #181510 4.42 `div.ds-ca-pager>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll, span.ds-nr-key-glyph, div.table-wrap): ratio over the solid colours under it, worst 7.16.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #1f1b14 on #1f1b14 `form.ds-ca-search>div.ds-ca-search-field>input.ds-ca-search-input` /@390 | 1.00 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (98) | border #8f7f60 / fill #1f1b14 on #26211a `div.filter-grid>div>input` /players@390 | 4.09 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 147 | - | - |
| Outline vs adjacent background, worst | #9bbcf2 3px solid on #26211a `tr>th>a.sort-control` /players@390: 8.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 75 (by route@width); focusable itself 73; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (133 distinct links): worst #181510 on #8f7f60 4.66 (needs 4.5) `div.empty>p.empty-actions>a.btn` /no-such-page-c24@390 → pass; below required: 0.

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

## b0-club-archive-firefox (firefox 153.0, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### club-archive, light (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 10 | #6b5a40 on #f7f2e6 (text-faint, text-faint) | 5.95 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 7 | #6b5a40 on #ede6d6 (text-faint, text-faint) | 5.34 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 5 | #5a4526 on #f7f2e6 (text-muted, text-muted) | 8.12 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-title` "Advanced search" |
| link | 12 | #5a4526 on #ede6d6 (text-muted, text-muted) | 7.30 | 4.5 | pass | / @390: `div.ds-ca-bar>a.ds-ca-brand>span.ds-ca-tagline` "The Football Archive" |
| note/meta | 3 | #5a4526 on #ede6d6 (text-muted, text-muted) | 7.30 | 4.5 | pass | / @390: `li.ds-ca-ledger-row>span.ds-ca-ledger-main>span.ds-ca-ledger-note` "38" |
| row-hover:link | 2 | #1f3a5f on #e0d6bf (accent, accent) | 7.95 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>a` "2005 National Draft — Pick 5" |
| row-hover:table-cell | 3 | #5a4526 on #e0d6bf (text-muted, text-muted) | 6.28 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.ds-ca-muted` "Sale/​Gippsland U18" |
| row-hover:table-header | 7 | #5a4526 on #e0d6bf (text-muted, text-muted) | 6.28 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.ds-ca-muted` "—" |
| secondary-label | 2 | #5a4526 on #ede6d6 (text-muted, text-muted) | 7.30 | 4.5 | pass | / @390: `div.ds-ca-actions>form.ds-ca-search>label.ds-ca-search-label` "Find a club, person or season" |
| table-cell | 3 | #5a4526 on #f7f2e6 (text-muted, text-muted) | 8.12 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-ca-era` "·" |
| table-header | 6 | #d8cfc0 on #f7f2e6 (text-muted, text-muted) alpha 0.2 | 1.38 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #d8cfc0 (rgb(90, 69, 38), alpha 0.2) on #f7f2e6, 1.38 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #8c867c on #ede6d6 2.91 `div.ds-ca-pager>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll, span.ds-nr-key-glyph, div.table-wrap): ratio over the solid colours under it, worst 7.30.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #fbf8f1 on #fbf8f1 `form.ds-ca-search>div.ds-ca-search-field>input.ds-ca-search-input` /@390 | 1.00 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (98) | border #2a2622 / fill #fbf8f1 on #ede6d6 `form.ds-ca-search>div.ds-ca-search-field>input.ds-ca-search-input` /@390 | 12.08 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 171 | - | - |
| Outline vs adjacent background, worst | #1f4fd6 3px solid on #ede6d6 `div.site-design.ds-root>a.skip-link.ds-skip-link` /@390: 5.37 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 75 (by route@width); focusable itself 73; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (133 distinct links): worst #5a4526 on #f7f2e6 8.12 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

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

### club-archive, dark (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 10 | #a89a7c on #26211a (text-faint, text-faint) | 5.76 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 7 | #a89a7c on #181510 (text-faint, text-faint) | 6.57 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 6 | #181510 on #8f7f60 (bg, bg) | 4.66 | 4.5 | pass | /search?q=Marcus%20Bontempelli @390: `div>form.search-form.search-box-form>button.btn` "Search" |
| link | 12 | #181510 on #8f7f60 (bg, bg) | 4.66 | 4.5 | pass | /no-such-page-c24 @390: `div.empty>p.empty-actions>a.btn` "Search AFLDB" |
| note/meta | 3 | #c8b898 on #26211a (text-muted, text-muted) | 8.19 | 4.5 | pass | /players @390: `div.ds-table-block>figure.ds-table-figure>figcaption.ds-table-note` "Career totals. Brownlow votes are season" |
| row-hover:link | 2 | #8fb0dc on #2f2920 (accent, accent) | 6.45 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>a` "2005 National Draft — Pick 5" |
| row-hover:table-cell | 3 | #c8b898 on #2f2920 (text-muted, text-muted) | 7.38 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.ds-ca-muted` "Sale/​Gippsland U18" |
| row-hover:table-header | 7 | #8fb0dc on #2f2920 (accent, accent) | 6.45 | 4.5 | pass | /players @1440: `tr>th>a` "Scott Pendlebury" |
| secondary-label | 2 | #c8b898 on #26211a (text-muted, text-muted) | 8.19 | 4.5 | pass | / @390: `dl.ds-ca-figures>div.ds-ca-figure>dt` "Players" |
| table-cell | 3 | #c8b898 on #26211a (text-muted, text-muted) | 8.19 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-ca-era` "·" |
| table-header | 6 | #463f33 on #26211a (text-muted, text-muted) alpha 0.2 | 1.54 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #463f33 (rgb(200, 184, 152), alpha 0.2) on #26211a, 1.54 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #827d71 on #181510 4.42 `div.ds-ca-pager>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll, span.ds-nr-key-glyph, div.table-wrap): ratio over the solid colours under it, worst 7.16.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #1f1b14 on #1f1b14 `form.ds-ca-search>div.ds-ca-search-field>input.ds-ca-search-input` /@390 | 1.00 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (98) | border #8f7f60 / fill #1f1b14 on #26211a `div.filter-grid>div>input` /players@390 | 4.09 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 171 | - | - |
| Outline vs adjacent background, worst | #9bbcf2 3px solid on #26211a `div.ds-table-block>figure.ds-table-figure>div.ds-table-scroll` /players@390: 8.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 75 (by route@width); focusable itself 73; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (133 distinct links): worst #181510 on #8f7f60 4.66 (needs 4.5) `div.empty>p.empty-actions>a.btn` /no-such-page-c24@390 → pass; below required: 0.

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

## b0-club-archive-webkit (webkit 26.5, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### club-archive, light (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 10 | #6b5a40 on #f7f2e6 (text-faint, text-faint) | 5.95 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 7 | #6b5a40 on #ede6d6 (text-faint, text-faint) | 5.34 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 5 | #5a4526 on #f7f2e6 (text-muted, text-muted) | 8.12 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-title` "Advanced search" |
| link | 12 | #5a4526 on #ede6d6 (text-muted, text-muted) | 7.30 | 4.5 | pass | / @390: `div.ds-ca-bar>a.ds-ca-brand>span.ds-ca-tagline` "The Football Archive" |
| note/meta | 3 | #5a4526 on #ede6d6 (text-muted, text-muted) | 7.30 | 4.5 | pass | / @390: `li.ds-ca-ledger-row>span.ds-ca-ledger-main>span.ds-ca-ledger-note` "38" |
| row-hover:link | 2 | #1f3a5f on #e0d6bf (accent, accent) | 7.95 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>a` "2005 National Draft — Pick 5" |
| row-hover:table-cell | 3 | #5a4526 on #e0d6bf (text-muted, text-muted) | 6.28 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.ds-ca-muted` "Sale/​Gippsland U18" |
| row-hover:table-header | 7 | #5a4526 on #e0d6bf (text-muted, text-muted) | 6.28 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.ds-ca-muted` "—" |
| secondary-label | 2 | #5a4526 on #ede6d6 (text-muted, text-muted) | 7.30 | 4.5 | pass | / @390: `div.ds-ca-actions>form.ds-ca-search>label.ds-ca-search-label` "Find a club, person or season" |
| table-cell | 3 | #5a4526 on #f7f2e6 (text-muted, text-muted) | 8.12 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-ca-era` "·" |
| table-header | 6 | #d8cfc0 on #f7f2e6 (text-muted, text-muted) alpha 0.2 | 1.38 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #d8cfc0 (rgb(90, 69, 38), alpha 0.2) on #f7f2e6, 1.38 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #8c867c on #ede6d6 2.91 `div.ds-ca-pager>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll, span.ds-nr-key-glyph, div.table-wrap): ratio over the solid colours under it, worst 7.30.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #fbf8f1 on #fbf8f1 `form.ds-ca-search>div.ds-ca-search-field>input.ds-ca-search-input` /@390 | 1.00 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (98) | border #2a2622 / fill #fbf8f1 on #ede6d6 `form.ds-ca-search>div.ds-ca-search-field>input.ds-ca-search-input` /@390 | 12.08 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 112 | - | - |
| Outline vs adjacent background, worst | #1f4fd6 3px solid on #ede6d6 `form.ds-ca-search>div.ds-ca-search-field>input.ds-ca-search-input` /@390: 5.37 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 75 (by route@width); focusable itself 73; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (133 distinct links): worst #5a4526 on #f7f2e6 8.12 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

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

### club-archive, dark (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 10 | #a89a7c on #26211a (text-faint, text-faint) | 5.76 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 7 | #a89a7c on #181510 (text-faint, text-faint) | 6.57 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 6 | #181510 on #8f7f60 (bg, bg) | 4.66 | 4.5 | pass | /search?q=Marcus%20Bontempelli @390: `div>form.search-form.search-box-form>button.btn` "Search" |
| link | 12 | #181510 on #8f7f60 (bg, bg) | 4.66 | 4.5 | pass | /no-such-page-c24 @390: `div.empty>p.empty-actions>a.btn` "Search AFLDB" |
| note/meta | 3 | #c8b898 on #26211a (text-muted, text-muted) | 8.19 | 4.5 | pass | /players @390: `div.ds-table-block>figure.ds-table-figure>figcaption.ds-table-note` "Career totals. Brownlow votes are season" |
| row-hover:link | 2 | #8fb0dc on #2f2920 (accent, accent) | 6.45 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>a` "2005 National Draft — Pick 5" |
| row-hover:table-cell | 3 | #c8b898 on #2f2920 (text-muted, text-muted) | 7.38 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.ds-ca-muted` "Sale/​Gippsland U18" |
| row-hover:table-header | 7 | #8fb0dc on #2f2920 (accent, accent) | 6.45 | 4.5 | pass | /players @1440: `tr>th>a` "Scott Pendlebury" |
| secondary-label | 2 | #c8b898 on #26211a (text-muted, text-muted) | 8.19 | 4.5 | pass | / @390: `dl.ds-ca-figures>div.ds-ca-figure>dt` "Players" |
| table-cell | 3 | #c8b898 on #26211a (text-muted, text-muted) | 8.19 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-ca-era` "·" |
| table-header | 6 | #463f33 on #26211a (text-muted, text-muted) alpha 0.2 | 1.54 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #463f33 (rgb(200, 184, 152), alpha 0.2) on #26211a, 1.54 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #827d71 on #181510 4.42 `div.ds-ca-pager>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll, span.ds-nr-key-glyph, div.table-wrap): ratio over the solid colours under it, worst 7.16.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #1f1b14 on #1f1b14 `form.ds-ca-search>div.ds-ca-search-field>input.ds-ca-search-input` /@390 | 1.00 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (98) | border #8f7f60 / fill #1f1b14 on #26211a `div.filter-grid>div>input` /players@390 | 4.09 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 112 | - | - |
| Outline vs adjacent background, worst | #9bbcf2 3px solid on #26211a `div.ds-table-block>figure.ds-table-figure>div.ds-table-scroll` /clubs/footscray@390: 8.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 75 (by route@width); focusable itself 73; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (133 distinct links): worst #181510 on #8f7f60 4.66 (needs 4.5) `div.empty>p.empty-actions>a.btn` /no-such-page-c24@390 → pass; below required: 0.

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

## f1-club-archive-chromium (chromium 151.0.7922.34, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### club-archive, light (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 10 | #6b5a40 on #f7f2e6 (text-faint, text-faint) | 5.95 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 7 | #6b5a40 on #ede6d6 (text-faint, text-faint) | 5.34 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 5 | #5a4526 on #f7f2e6 (text-muted, text-muted) | 8.12 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-title` "Advanced search" |
| link | 12 | #5a4526 on #ede6d6 (text-muted, text-muted) | 7.30 | 4.5 | pass | / @390: `div.ds-ca-bar>a.ds-ca-brand>span.ds-ca-tagline` "The Football Archive" |
| note/meta | 3 | #5a4526 on #ede6d6 (text-muted, text-muted) | 7.30 | 4.5 | pass | / @390: `li.ds-ca-ledger-row>span.ds-ca-ledger-main>span.ds-ca-ledger-note` "38" |
| row-hover:link | 2 | #1f3a5f on #e0d6bf (accent, accent) | 7.95 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>a` "2005 National Draft — Pick 5" |
| row-hover:table-cell | 3 | #5a4526 on #e0d6bf (text-muted, text-muted) | 6.28 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.ds-ca-muted` "Sale/​Gippsland U18" |
| row-hover:table-header | 7 | #5a4526 on #e0d6bf (text-muted, text-muted) | 6.28 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.ds-ca-muted` "—" |
| secondary-label | 2 | #5a4526 on #ede6d6 (text-muted, text-muted) | 7.30 | 4.5 | pass | / @390: `div.ds-ca-actions>form.ds-ca-search>label.ds-ca-search-label` "Find a club, person or season" |
| table-cell | 3 | #5a4526 on #f7f2e6 (text-muted, text-muted) | 8.12 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-ca-era` "·" |
| table-header | 6 | #d8cfc0 on #f7f2e6 (text-muted, text-muted) alpha 0.2 | 1.38 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #d8cfc0 (rgb(90, 69, 38), alpha 0.2) on #f7f2e6, 1.38 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #8c867c on #ede6d6 2.91 `div.ds-ca-pager>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll, span.ds-nr-key-glyph, div.table-wrap): ratio over the solid colours under it, worst 7.30.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #fbf8f1 on #fbf8f1 `form.ds-ca-search>div.ds-ca-search-field>input.ds-ca-search-input` /@390 | 1.00 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (98) | border #2a2622 / fill #fbf8f1 on #ede6d6 `form.ds-ca-search>div.ds-ca-search-field>input.ds-ca-search-input` /@390 | 12.08 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 147 | - | - |
| Outline vs adjacent background, worst | #1f4fd6 3px solid on #ede6d6 `div.ds-ca-inner>div.ds-ca-bar>a.ds-ca-brand` /@390: 5.37 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 75 (by route@width); focusable itself 73; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (133 distinct links): worst #5a4526 on #f7f2e6 8.12 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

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

### club-archive, dark (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 10 | #a89a7c on #26211a (text-faint, text-faint) | 5.76 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 7 | #a89a7c on #181510 (text-faint, text-faint) | 6.57 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 6 | #181510 on #8f7f60 (bg, bg) | 4.66 | 4.5 | pass | /search?q=Marcus%20Bontempelli @390: `div>form.search-form.search-box-form>button.btn` "Search" |
| link | 12 | #181510 on #8f7f60 (bg, bg) | 4.66 | 4.5 | pass | /no-such-page-c24 @390: `div.empty>p.empty-actions>a.btn` "Search AFLDB" |
| note/meta | 3 | #c8b898 on #26211a (text-muted, text-muted) | 8.19 | 4.5 | pass | /players @390: `div.ds-table-block>figure.ds-table-figure>figcaption.ds-table-note` "Career totals. Brownlow votes are season" |
| row-hover:link | 2 | #8fb0dc on #2f2920 (accent, accent) | 6.45 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>a` "2005 National Draft — Pick 5" |
| row-hover:table-cell | 3 | #c8b898 on #2f2920 (text-muted, text-muted) | 7.38 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.ds-ca-muted` "Sale/​Gippsland U18" |
| row-hover:table-header | 7 | #8fb0dc on #2f2920 (accent, accent) | 6.45 | 4.5 | pass | /players @1440: `tr>th>a` "Scott Pendlebury" |
| secondary-label | 2 | #c8b898 on #26211a (text-muted, text-muted) | 8.19 | 4.5 | pass | / @390: `dl.ds-ca-figures>div.ds-ca-figure>dt` "Players" |
| table-cell | 3 | #c8b898 on #26211a (text-muted, text-muted) | 8.19 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-ca-era` "·" |
| table-header | 6 | #463f33 on #26211a (text-muted, text-muted) alpha 0.2 | 1.54 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #463f33 (rgb(200, 184, 152), alpha 0.2) on #26211a, 1.54 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #827d71 on #181510 4.42 `div.ds-ca-pager>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll, span.ds-nr-key-glyph, div.table-wrap): ratio over the solid colours under it, worst 7.16.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #1f1b14 on #1f1b14 `form.ds-ca-search>div.ds-ca-search-field>input.ds-ca-search-input` /@390 | 1.00 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (98) | border #8f7f60 / fill #1f1b14 on #26211a `div.filter-grid>div>input` /players@390 | 4.09 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 147 | - | - |
| Outline vs adjacent background, worst | #9bbcf2 3px solid on #26211a `tr>th>a.sort-control` /players@390: 8.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 75 (by route@width); focusable itself 73; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (133 distinct links): worst #181510 on #8f7f60 4.66 (needs 4.5) `div.empty>p.empty-actions>a.btn` /no-such-page-c24@390 → pass; below required: 0.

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

## f1-club-archive-firefox (firefox 153.0, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### club-archive, light (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 10 | #6b5a40 on #f7f2e6 (text-faint, text-faint) | 5.95 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 7 | #6b5a40 on #ede6d6 (text-faint, text-faint) | 5.34 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 5 | #5a4526 on #f7f2e6 (text-muted, text-muted) | 8.12 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-title` "Advanced search" |
| link | 12 | #5a4526 on #ede6d6 (text-muted, text-muted) | 7.30 | 4.5 | pass | / @390: `div.ds-ca-bar>a.ds-ca-brand>span.ds-ca-tagline` "The Football Archive" |
| note/meta | 3 | #5a4526 on #ede6d6 (text-muted, text-muted) | 7.30 | 4.5 | pass | / @390: `li.ds-ca-ledger-row>span.ds-ca-ledger-main>span.ds-ca-ledger-note` "38" |
| row-hover:link | 2 | #1f3a5f on #e0d6bf (accent, accent) | 7.95 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>a` "2005 National Draft — Pick 5" |
| row-hover:table-cell | 3 | #5a4526 on #e0d6bf (text-muted, text-muted) | 6.28 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.ds-ca-muted` "Sale/​Gippsland U18" |
| row-hover:table-header | 7 | #5a4526 on #e0d6bf (text-muted, text-muted) | 6.28 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.ds-ca-muted` "—" |
| secondary-label | 2 | #5a4526 on #ede6d6 (text-muted, text-muted) | 7.30 | 4.5 | pass | / @390: `div.ds-ca-actions>form.ds-ca-search>label.ds-ca-search-label` "Find a club, person or season" |
| table-cell | 3 | #5a4526 on #f7f2e6 (text-muted, text-muted) | 8.12 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-ca-era` "·" |
| table-header | 6 | #d8cfc0 on #f7f2e6 (text-muted, text-muted) alpha 0.2 | 1.38 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #d8cfc0 (rgb(90, 69, 38), alpha 0.2) on #f7f2e6, 1.38 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #8c867c on #ede6d6 2.91 `div.ds-ca-pager>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll, span.ds-nr-key-glyph, div.table-wrap): ratio over the solid colours under it, worst 7.30.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #fbf8f1 on #fbf8f1 `form.ds-ca-search>div.ds-ca-search-field>input.ds-ca-search-input` /@390 | 1.00 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (98) | border #2a2622 / fill #fbf8f1 on #ede6d6 `form.ds-ca-search>div.ds-ca-search-field>input.ds-ca-search-input` /@390 | 12.08 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 171 | - | - |
| Outline vs adjacent background, worst | #1f4fd6 3px solid on #ede6d6 `div.site-design.ds-root>a.skip-link.ds-skip-link` /@390: 5.37 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 75 (by route@width); focusable itself 73; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (133 distinct links): worst #5a4526 on #f7f2e6 8.12 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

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

### club-archive, dark (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 10 | #a89a7c on #26211a (text-faint, text-faint) | 5.76 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 7 | #a89a7c on #181510 (text-faint, text-faint) | 6.57 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 6 | #181510 on #8f7f60 (bg, bg) | 4.66 | 4.5 | pass | /search?q=Marcus%20Bontempelli @390: `div>form.search-form.search-box-form>button.btn` "Search" |
| link | 12 | #181510 on #8f7f60 (bg, bg) | 4.66 | 4.5 | pass | /no-such-page-c24 @390: `div.empty>p.empty-actions>a.btn` "Search AFLDB" |
| note/meta | 3 | #c8b898 on #26211a (text-muted, text-muted) | 8.19 | 4.5 | pass | /players @390: `div.ds-table-block>figure.ds-table-figure>figcaption.ds-table-note` "Career totals. Brownlow votes are season" |
| row-hover:link | 2 | #8fb0dc on #2f2920 (accent, accent) | 6.45 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>a` "2005 National Draft — Pick 5" |
| row-hover:table-cell | 3 | #c8b898 on #2f2920 (text-muted, text-muted) | 7.38 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.ds-ca-muted` "Sale/​Gippsland U18" |
| row-hover:table-header | 7 | #8fb0dc on #2f2920 (accent, accent) | 6.45 | 4.5 | pass | /players @1440: `tr>th>a` "Scott Pendlebury" |
| secondary-label | 2 | #c8b898 on #26211a (text-muted, text-muted) | 8.19 | 4.5 | pass | / @390: `dl.ds-ca-figures>div.ds-ca-figure>dt` "Players" |
| table-cell | 3 | #c8b898 on #26211a (text-muted, text-muted) | 8.19 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-ca-era` "·" |
| table-header | 6 | #463f33 on #26211a (text-muted, text-muted) alpha 0.2 | 1.54 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #463f33 (rgb(200, 184, 152), alpha 0.2) on #26211a, 1.54 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #827d71 on #181510 4.42 `div.ds-ca-pager>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll, span.ds-nr-key-glyph, div.table-wrap): ratio over the solid colours under it, worst 7.16.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #1f1b14 on #1f1b14 `form.ds-ca-search>div.ds-ca-search-field>input.ds-ca-search-input` /@390 | 1.00 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (98) | border #8f7f60 / fill #1f1b14 on #26211a `div.filter-grid>div>input` /players@390 | 4.09 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 171 | - | - |
| Outline vs adjacent background, worst | #9bbcf2 3px solid on #26211a `div.ds-table-block>figure.ds-table-figure>div.ds-table-scroll` /players@390: 8.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 75 (by route@width); focusable itself 73; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (133 distinct links): worst #181510 on #8f7f60 4.66 (needs 4.5) `div.empty>p.empty-actions>a.btn` /no-such-page-c24@390 → pass; below required: 0.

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

## f1-club-archive-webkit (webkit 26.5, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### club-archive, light (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 10 | #6b5a40 on #f7f2e6 (text-faint, text-faint) | 5.95 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 7 | #6b5a40 on #ede6d6 (text-faint, text-faint) | 5.34 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 5 | #5a4526 on #f7f2e6 (text-muted, text-muted) | 8.12 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-title` "Advanced search" |
| link | 12 | #5a4526 on #ede6d6 (text-muted, text-muted) | 7.30 | 4.5 | pass | / @390: `div.ds-ca-bar>a.ds-ca-brand>span.ds-ca-tagline` "The Football Archive" |
| note/meta | 3 | #5a4526 on #ede6d6 (text-muted, text-muted) | 7.30 | 4.5 | pass | / @390: `li.ds-ca-ledger-row>span.ds-ca-ledger-main>span.ds-ca-ledger-note` "38" |
| row-hover:link | 2 | #1f3a5f on #e0d6bf (accent, accent) | 7.95 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>a` "2005 National Draft — Pick 5" |
| row-hover:table-cell | 3 | #5a4526 on #e0d6bf (text-muted, text-muted) | 6.28 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.ds-ca-muted` "Sale/​Gippsland U18" |
| row-hover:table-header | 7 | #5a4526 on #e0d6bf (text-muted, text-muted) | 6.28 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.ds-ca-muted` "—" |
| secondary-label | 2 | #5a4526 on #ede6d6 (text-muted, text-muted) | 7.30 | 4.5 | pass | / @390: `div.ds-ca-actions>form.ds-ca-search>label.ds-ca-search-label` "Find a club, person or season" |
| table-cell | 3 | #5a4526 on #f7f2e6 (text-muted, text-muted) | 8.12 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-ca-era` "·" |
| table-header | 6 | #d8cfc0 on #f7f2e6 (text-muted, text-muted) alpha 0.2 | 1.38 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #d8cfc0 (rgb(90, 69, 38), alpha 0.2) on #f7f2e6, 1.38 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #8c867c on #ede6d6 2.91 `div.ds-ca-pager>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll, span.ds-nr-key-glyph, div.table-wrap): ratio over the solid colours under it, worst 7.30.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #fbf8f1 on #fbf8f1 `form.ds-ca-search>div.ds-ca-search-field>input.ds-ca-search-input` /@390 | 1.00 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (98) | border #2a2622 / fill #fbf8f1 on #ede6d6 `form.ds-ca-search>div.ds-ca-search-field>input.ds-ca-search-input` /@390 | 12.08 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 112 | - | - |
| Outline vs adjacent background, worst | #1f4fd6 3px solid on #ede6d6 `form.ds-ca-search>div.ds-ca-search-field>input.ds-ca-search-input` /@390: 5.37 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 75 (by route@width); focusable itself 73; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (133 distinct links): worst #5a4526 on #f7f2e6 8.12 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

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

### club-archive, dark (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 10 | #a89a7c on #26211a (text-faint, text-faint) | 5.76 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 7 | #a89a7c on #181510 (text-faint, text-faint) | 6.57 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 6 | #181510 on #8f7f60 (bg, bg) | 4.66 | 4.5 | pass | /search?q=Marcus%20Bontempelli @390: `div>form.search-form.search-box-form>button.btn` "Search" |
| link | 12 | #181510 on #8f7f60 (bg, bg) | 4.66 | 4.5 | pass | /no-such-page-c24 @390: `div.empty>p.empty-actions>a.btn` "Search AFLDB" |
| note/meta | 3 | #c8b898 on #26211a (text-muted, text-muted) | 8.19 | 4.5 | pass | /players @390: `div.ds-table-block>figure.ds-table-figure>figcaption.ds-table-note` "Career totals. Brownlow votes are season" |
| row-hover:link | 2 | #8fb0dc on #2f2920 (accent, accent) | 6.45 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>a` "2005 National Draft — Pick 5" |
| row-hover:table-cell | 3 | #c8b898 on #2f2920 (text-muted, text-muted) | 7.38 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tbody>tr>td.ds-ca-muted` "Sale/​Gippsland U18" |
| row-hover:table-header | 7 | #8fb0dc on #2f2920 (accent, accent) | 6.45 | 4.5 | pass | /players @1440: `tr>th>a` "Scott Pendlebury" |
| secondary-label | 2 | #c8b898 on #26211a (text-muted, text-muted) | 8.19 | 4.5 | pass | / @390: `dl.ds-ca-figures>div.ds-ca-figure>dt` "Players" |
| table-cell | 3 | #c8b898 on #26211a (text-muted, text-muted) | 8.19 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-ca-era` "·" |
| table-header | 6 | #463f33 on #26211a (text-muted, text-muted) alpha 0.2 | 1.54 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #463f33 (rgb(200, 184, 152), alpha 0.2) on #26211a, 1.54 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #827d71 on #181510 4.42 `div.ds-ca-pager>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (div.ds-table-scroll, span.ds-nr-key-glyph, div.table-wrap): ratio over the solid colours under it, worst 7.16.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #1f1b14 on #1f1b14 `form.ds-ca-search>div.ds-ca-search-field>input.ds-ca-search-input` /@390 | 1.00 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (98) | border #8f7f60 / fill #1f1b14 on #26211a `div.filter-grid>div>input` /players@390 | 4.09 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 112 | - | - |
| Outline vs adjacent background, worst | #9bbcf2 3px solid on #26211a `div.ds-table-block>figure.ds-table-figure>div.ds-table-scroll` /clubs/footscray@390: 8.27 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 75 (by route@width); focusable itself 73; reachable only through focusable content 2; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (133 distinct links): worst #181510 on #8f7f60 4.66 (needs 4.5) `div.empty>p.empty-actions>a.btn` /no-such-page-c24@390 → pass; below required: 0.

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

