## b0-stats-desk-chromium (chromium 151.0.7922.34, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### stats-desk, light (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 11 | #5b6761 on #f3f6f4 (text-faint, text-faint) | 5.42 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #5b6761 on #ffffff (text-faint, text-faint) | 5.90 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 9 | #4b5650 on #f3f6f4 (text-muted, text-muted) | 7.03 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 10 | #0d5a3c on #f3f6f4 (accent, accent) | 7.58 | 4.5 | pass | /clubs/footscray @390: `p.ds-notice>span>a` "Western Bulldogs" |
| note/meta | 2 | #4b5650 on #ffffff (text-muted, text-muted) | 7.65 | 4.5 | pass | / @390: `div.ds-home-row>section.ds-panel>p.ds-section-note` "The clubs that met in the most recent ro" |
| row-hover:link | 2 | #0d5a3c on #e6efe9 (accent, accent) | 7.03 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `td>a>span` "Collingwood" |
| row-hover:table-cell | 5 | #7a5a00 on #e6efe9 | 5.44 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span` "D" |
| row-hover:table-header | 6 | #4b5650 on #e6efe9 (text-muted, text-muted) | 6.51 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.ds-muted` "128-point win" |
| secondary-label | 4 | #4b5650 on #f3f6f4 (text-muted, text-muted) | 7.03 | 4.5 | pass | / @390: `section.ds-home-hero>p.ds-try>span.ds-try-label` "Try" |
| table-cell | 2 | #4b5650 on #ffffff (text-muted, text-muted) | 7.65 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-muted` "·" |
| table-header | 5 | #d1d6d3 on #f3f6f4 (text-muted, text-muted) alpha 0.2 | 1.35 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #d1d6d3 (rgb(75, 86, 80), alpha 0.2) on #f3f6f4, 1.35 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #999c9b on #ffffff 2.76 `div.ds-pagination>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 6.38.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #757575 on #ffffff `div.filter-grid>div>input` /players@390 | 4.61 | 4.5 | pass |
| Field boundary or fill vs surroundings (98) | border #cfd8d3 / fill #ffffff on #f3f6f4 `div.filter-grid>div>input` /players@390 | 1.34 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 98 | - | - |
| Outline vs adjacent background, worst | #1f4fd6 3px solid on #f3f6f4 `section.ds-home-hero>form.ds-home-search>input` /@390: 6.13 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 48 (by route@width); focusable itself 45; reachable only through focusable content 3; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@1440 (9 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (168 distinct links): worst #4b5650 on #f3f6f4 7.03 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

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

### stats-desk, dark (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 13 | #92a39a on #141d19 (text-faint, text-faint) | 6.50 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #92a39a on #0e1512 (text-faint, text-faint) | 6.99 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 9 | #4fbf8b on #18221d (accent, accent) | 7.12 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `header.ds-page-head>div.ds-actions>button.ds-compare-add` "Add to compare" |
| link | 13 | #4fbf8b on #18221d (accent, accent) | 7.12 | 4.5 | pass | /draft @390: `div.ds-year-grid>a.ds-year-card>h3` "2025" |
| note/meta | 3 | #b4c2ba on #18221d (text-muted, text-muted) | 8.84 | 4.5 | pass | /seasons/2026 @390: `div.ds-group-switcher>p.ds-group-captions>span.ds-group-caption` "Showing:" |
| row-hover:link | 2 | #4fbf8b on #1f2b25 (accent, accent) | 6.40 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `td>a>span` "Collingwood" |
| row-hover:table-cell | 5 | #e5806b on #1f2b25 | 5.33 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span` "L" |
| row-hover:table-header | 6 | #4fbf8b on #1f2b25 (accent, accent) | 6.40 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>th>a` "2026" |
| secondary-label | 5 | #0e1512 on #4fbf8b (bg, bg) | 8.07 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `fieldset.ds-groups>label.ds-group-option>span.ds-group-option-label` "Games" |
| table-cell | 2 | #b4c2ba on #0e1512 (text-muted, text-muted) | 10.02 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-muted` "·" |
| table-header | 5 | #343e39 on #141d19 (text-muted, text-muted) alpha 0.2 | 1.55 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #343e39 (rgb(180, 194, 186), alpha 0.2) on #141d19, 1.55 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #6f7773 on #0e1512 4.01 `div.ds-pagination>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 6.73.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #757575 on #18221d `div.filter-grid>div>input` /players@390 | 3.55 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (98) | border #3a4a42 / fill #18221d on #141d19 `div.filter-grid>div>input` /players@390 | 1.84 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 98 | - | - |
| Outline vs adjacent background, worst | #7aa2ff 3px solid on #141d19 `section.ds-home-hero>form.ds-home-search>input` /@390: 6.92 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 48 (by route@width); focusable itself 45; reachable only through focusable content 3; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@1440 (9 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (168 distinct links): worst #4fbf8b on #0e1512 8.07 (needs 4.5) `div.site-design.ds-root>nav.ds-sd-tabs>a.ds-sd-tab` /@390 → pass; below required: 0.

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

## b0-stats-desk-firefox (firefox 153.0, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### stats-desk, light (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 11 | #5b6761 on #f3f6f4 (text-faint, text-faint) | 5.42 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #5b6761 on #ffffff (text-faint, text-faint) | 5.90 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 9 | #4b5650 on #f3f6f4 (text-muted, text-muted) | 7.03 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 10 | #0d5a3c on #f3f6f4 (accent, accent) | 7.58 | 4.5 | pass | /clubs/footscray @390: `p.ds-notice>span>a` "Western Bulldogs" |
| note/meta | 2 | #4b5650 on #ffffff (text-muted, text-muted) | 7.65 | 4.5 | pass | / @390: `div.ds-home-row>section.ds-panel>p.ds-section-note` "The clubs that met in the most recent ro" |
| row-hover:link | 2 | #0d5a3c on #e6efe9 (accent, accent) | 7.03 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `td>a>span` "Collingwood" |
| row-hover:table-cell | 5 | #7a5a00 on #e6efe9 | 5.44 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span` "D" |
| row-hover:table-header | 6 | #4b5650 on #e6efe9 (text-muted, text-muted) | 6.51 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.ds-muted` "128-point win" |
| secondary-label | 4 | #4b5650 on #f3f6f4 (text-muted, text-muted) | 7.03 | 4.5 | pass | / @390: `section.ds-home-hero>p.ds-try>span.ds-try-label` "Try" |
| table-cell | 2 | #4b5650 on #ffffff (text-muted, text-muted) | 7.65 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-muted` "·" |
| table-header | 5 | #d1d6d3 on #f3f6f4 (text-muted, text-muted) alpha 0.2 | 1.35 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #d1d6d3 (rgb(75, 86, 80), alpha 0.2) on #f3f6f4, 1.35 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #999c9b on #ffffff 2.76 `div.ds-pagination>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 6.38.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #848886 on #ffffff `div.filter-grid>div>input` /players@390 | 3.60 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (98) | border #cfd8d3 / fill #ffffff on #f3f6f4 `div.filter-grid>div>input` /players@390 | 1.34 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 122 | - | - |
| Outline vs adjacent background, worst | #1f4fd6 3px solid on #f3f6f4 `section.ds-home-hero>form.ds-home-search>input` /@390: 6.13 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 48 (by route@width); focusable itself 45; reachable only through focusable content 3; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@1440 (9 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (168 distinct links): worst #4b5650 on #f3f6f4 7.03 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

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

### stats-desk, dark (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 13 | #92a39a on #141d19 (text-faint, text-faint) | 6.50 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #92a39a on #0e1512 (text-faint, text-faint) | 6.99 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 9 | #4fbf8b on #18221d (accent, accent) | 7.12 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `header.ds-page-head>div.ds-actions>button.ds-compare-add` "Add to compare" |
| link | 13 | #4fbf8b on #18221d (accent, accent) | 7.12 | 4.5 | pass | /draft @390: `div.ds-year-grid>a.ds-year-card>h3` "2025" |
| note/meta | 3 | #b4c2ba on #18221d (text-muted, text-muted) | 8.84 | 4.5 | pass | /seasons/2026 @390: `div.ds-group-switcher>p.ds-group-captions>span.ds-group-caption` "Showing:" |
| row-hover:link | 2 | #4fbf8b on #1f2b25 (accent, accent) | 6.40 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `td>a>span` "Collingwood" |
| row-hover:table-cell | 5 | #e5806b on #1f2b25 | 5.33 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span` "L" |
| row-hover:table-header | 6 | #4fbf8b on #1f2b25 (accent, accent) | 6.40 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>th>a` "2026" |
| secondary-label | 5 | #0e1512 on #4fbf8b (bg, bg) | 8.07 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `fieldset.ds-groups>label.ds-group-option>span.ds-group-option-label` "Games" |
| table-cell | 2 | #b4c2ba on #0e1512 (text-muted, text-muted) | 10.02 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-muted` "·" |
| table-header | 5 | #343e39 on #141d19 (text-muted, text-muted) alpha 0.2 | 1.55 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #343e39 (rgb(180, 194, 186), alpha 0.2) on #141d19, 1.55 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #6f7773 on #0e1512 4.01 `div.ds-pagination>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 6.73.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #87908b on #18221d `div.filter-grid>div>input` /players@390 | 4.99 | 4.5 | pass |
| Field boundary or fill vs surroundings (98) | border #3a4a42 / fill #18221d on #141d19 `div.filter-grid>div>input` /players@390 | 1.84 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 122 | - | - |
| Outline vs adjacent background, worst | #7aa2ff 3px solid on #141d19 `section.ds-home-hero>form.ds-home-search>input` /@390: 6.92 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 48 (by route@width); focusable itself 45; reachable only through focusable content 3; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@1440 (9 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (168 distinct links): worst #4fbf8b on #0e1512 8.07 (needs 4.5) `div.site-design.ds-root>nav.ds-sd-tabs>a.ds-sd-tab` /@390 → pass; below required: 0.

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

## b0-stats-desk-webkit (webkit 26.5, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### stats-desk, light (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 11 | #5b6761 on #f3f6f4 (text-faint, text-faint) | 5.42 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #5b6761 on #ffffff (text-faint, text-faint) | 5.90 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 9 | #4b5650 on #f3f6f4 (text-muted, text-muted) | 7.03 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 10 | #0d5a3c on #f3f6f4 (accent, accent) | 7.58 | 4.5 | pass | /clubs/footscray @390: `p.ds-notice>span>a` "Western Bulldogs" |
| note/meta | 2 | #4b5650 on #ffffff (text-muted, text-muted) | 7.65 | 4.5 | pass | / @390: `div.ds-home-row>section.ds-panel>p.ds-section-note` "The clubs that met in the most recent ro" |
| row-hover:link | 2 | #0d5a3c on #e6efe9 (accent, accent) | 7.03 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `td>a>span` "Collingwood" |
| row-hover:table-cell | 5 | #7a5a00 on #e6efe9 | 5.44 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span` "D" |
| row-hover:table-header | 6 | #4b5650 on #e6efe9 (text-muted, text-muted) | 6.51 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.ds-muted` "128-point win" |
| secondary-label | 4 | #4b5650 on #f3f6f4 (text-muted, text-muted) | 7.03 | 4.5 | pass | / @390: `section.ds-home-hero>p.ds-try>span.ds-try-label` "Try" |
| table-cell | 2 | #4b5650 on #ffffff (text-muted, text-muted) | 7.65 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-muted` "·" |
| table-header | 5 | #d1d6d3 on #f3f6f4 (text-muted, text-muted) alpha 0.2 | 1.35 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #d1d6d3 (rgb(75, 86, 80), alpha 0.2) on #f3f6f4, 1.35 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #999c9b on #ffffff 2.76 `div.ds-pagination>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 6.38.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #a9a9a9 on #ffffff `div.filter-grid>div>input` /players@390 | 2.35 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (98) | border #cfd8d3 / fill #ffffff on #f3f6f4 `div.filter-grid>div>input` /players@390 | 1.34 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 122 | - | - |
| Outline vs adjacent background, worst | #1f4fd6 3px solid on #f3f6f4 `section.ds-home-hero>form.ds-home-search>input` /@390: 6.13 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 48 (by route@width); focusable itself 45; reachable only through focusable content 3; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@1440 (9 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (168 distinct links): worst #4b5650 on #f3f6f4 7.03 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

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

### stats-desk, dark (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 13 | #92a39a on #141d19 (text-faint, text-faint) | 6.50 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #92a39a on #0e1512 (text-faint, text-faint) | 6.99 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 9 | #4fbf8b on #18221d (accent, accent) | 7.12 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `header.ds-page-head>div.ds-actions>button.ds-compare-add` "Add to compare" |
| link | 13 | #4fbf8b on #18221d (accent, accent) | 7.12 | 4.5 | pass | /draft @390: `div.ds-year-grid>a.ds-year-card>h3` "2025" |
| note/meta | 3 | #b4c2ba on #18221d (text-muted, text-muted) | 8.84 | 4.5 | pass | /seasons/2026 @390: `div.ds-group-switcher>p.ds-group-captions>span.ds-group-caption` "Showing:" |
| row-hover:link | 2 | #4fbf8b on #1f2b25 (accent, accent) | 6.40 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `td>a>span` "Collingwood" |
| row-hover:table-cell | 5 | #e5806b on #1f2b25 | 5.33 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span` "L" |
| row-hover:table-header | 6 | #4fbf8b on #1f2b25 (accent, accent) | 6.40 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>th>a` "2026" |
| secondary-label | 5 | #0e1512 on #4fbf8b (bg, bg) | 8.07 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `fieldset.ds-groups>label.ds-group-option>span.ds-group-option-label` "Games" |
| table-cell | 2 | #b4c2ba on #0e1512 (text-muted, text-muted) | 10.02 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-muted` "·" |
| table-header | 5 | #343e39 on #141d19 (text-muted, text-muted) alpha 0.2 | 1.55 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #343e39 (rgb(180, 194, 186), alpha 0.2) on #141d19, 1.55 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #6f7773 on #0e1512 4.01 `div.ds-pagination>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 6.73.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #a9a9a9 on #18221d `div.filter-grid>div>input` /players@390 | 6.95 | 4.5 | pass |
| Field boundary or fill vs surroundings (98) | border #3a4a42 / fill #18221d on #141d19 `div.filter-grid>div>input` /players@390 | 1.84 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 122 | - | - |
| Outline vs adjacent background, worst | #7aa2ff 3px solid on #18221d `section.ds-section>details.table-details>summary` /seasons/2026@390: 6.57 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 48 (by route@width); focusable itself 45; reachable only through focusable content 3; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@1440 (9 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (168 distinct links): worst #4fbf8b on #0e1512 8.07 (needs 4.5) `div.site-design.ds-root>nav.ds-sd-tabs>a.ds-sd-tab` /@390 → pass; below required: 0.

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

## f2-stats-desk-chromium (chromium 151.0.7922.34, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### stats-desk, light (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 11 | #5b6761 on #f3f6f4 (text-faint, text-faint) | 5.42 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #5b6761 on #ffffff (text-faint, text-faint) | 5.90 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 9 | #4b5650 on #f3f6f4 (text-muted, text-muted) | 7.03 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 10 | #0d5a3c on #f3f6f4 (accent, accent) | 7.58 | 4.5 | pass | /clubs/footscray @390: `p.ds-notice>span>a` "Western Bulldogs" |
| note/meta | 2 | #4b5650 on #ffffff (text-muted, text-muted) | 7.65 | 4.5 | pass | / @390: `div.ds-home-row>section.ds-panel>p.ds-section-note` "The clubs that met in the most recent ro" |
| row-hover:link | 2 | #0d5a3c on #e6efe9 (accent, accent) | 7.03 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `td>a>span` "Collingwood" |
| row-hover:table-cell | 5 | #7a5a00 on #e6efe9 | 5.44 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span` "D" |
| row-hover:table-header | 6 | #4b5650 on #e6efe9 (text-muted, text-muted) | 6.51 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.ds-muted` "128-point win" |
| secondary-label | 4 | #4b5650 on #f3f6f4 (text-muted, text-muted) | 7.03 | 4.5 | pass | / @390: `section.ds-home-hero>p.ds-try>span.ds-try-label` "Try" |
| table-cell | 2 | #4b5650 on #ffffff (text-muted, text-muted) | 7.65 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-muted` "·" |
| table-header | 5 | #d1d6d3 on #f3f6f4 (text-muted, text-muted) alpha 0.2 | 1.35 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #d1d6d3 (rgb(75, 86, 80), alpha 0.2) on #f3f6f4, 1.35 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #999c9b on #ffffff 2.76 `div.ds-pagination>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 6.38.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #5b6761 on #ffffff `div.filter-grid>div>input` /players@390 | 5.90 | 4.5 | pass |
| Field boundary or fill vs surroundings (98) | border #7e8782 / fill #ffffff on #f3f6f4 `div.filter-grid>div>input` /players@390 | 3.40 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 98 | - | - |
| Outline vs adjacent background, worst | #1f4fd6 3px solid on #f3f6f4 `section.ds-home-hero>form.ds-home-search>input` /@390: 6.13 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 48 (by route@width); focusable itself 45; reachable only through focusable content 3; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@1440 (9 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (168 distinct links): worst #4b5650 on #f3f6f4 7.03 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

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

### stats-desk, dark (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 13 | #92a39a on #141d19 (text-faint, text-faint) | 6.50 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #92a39a on #0e1512 (text-faint, text-faint) | 6.99 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 9 | #4fbf8b on #18221d (accent, accent) | 7.12 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `header.ds-page-head>div.ds-actions>button.ds-compare-add` "Add to compare" |
| link | 13 | #4fbf8b on #18221d (accent, accent) | 7.12 | 4.5 | pass | /draft @390: `div.ds-year-grid>a.ds-year-card>h3` "2025" |
| note/meta | 3 | #b4c2ba on #18221d (text-muted, text-muted) | 8.84 | 4.5 | pass | /seasons/2026 @390: `div.ds-group-switcher>p.ds-group-captions>span.ds-group-caption` "Showing:" |
| row-hover:link | 2 | #4fbf8b on #1f2b25 (accent, accent) | 6.40 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `td>a>span` "Collingwood" |
| row-hover:table-cell | 5 | #e5806b on #1f2b25 | 5.33 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span` "L" |
| row-hover:table-header | 6 | #4fbf8b on #1f2b25 (accent, accent) | 6.40 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>th>a` "2026" |
| secondary-label | 5 | #0e1512 on #4fbf8b (bg, bg) | 8.07 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `fieldset.ds-groups>label.ds-group-option>span.ds-group-option-label` "Games" |
| table-cell | 2 | #b4c2ba on #0e1512 (text-muted, text-muted) | 10.02 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-muted` "·" |
| table-header | 5 | #343e39 on #141d19 (text-muted, text-muted) alpha 0.2 | 1.55 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #343e39 (rgb(180, 194, 186), alpha 0.2) on #141d19, 1.55 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #6f7773 on #0e1512 4.01 `div.ds-pagination>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 6.73.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #92a39a on #18221d `div.filter-grid>div>input` /players@390 | 6.17 | 4.5 | pass |
| Field boundary or fill vs surroundings (98) | border #87948d / fill #18221d on #141d19 `div.filter-grid>div>input` /players@390 | 5.45 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 98 | - | - |
| Outline vs adjacent background, worst | #7aa2ff 3px solid on #141d19 `section.ds-home-hero>form.ds-home-search>input` /@390: 6.92 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 48 (by route@width); focusable itself 45; reachable only through focusable content 3; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@1440 (9 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (168 distinct links): worst #4fbf8b on #0e1512 8.07 (needs 4.5) `div.site-design.ds-root>nav.ds-sd-tabs>a.ds-sd-tab` /@390 → pass; below required: 0.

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

## f2-stats-desk-firefox (firefox 153.0, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 1 (/clubs/footscray 390 dark: TimeoutError: page.goto: Timeout 60000ms exceeded.
Call log:
  - navigating to ").

### stats-desk, light (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 11 | #5b6761 on #f3f6f4 (text-faint, text-faint) | 5.42 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #5b6761 on #ffffff (text-faint, text-faint) | 5.90 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 9 | #4b5650 on #f3f6f4 (text-muted, text-muted) | 7.03 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 10 | #0d5a3c on #f3f6f4 (accent, accent) | 7.58 | 4.5 | pass | /clubs/footscray @390: `p.ds-notice>span>a` "Western Bulldogs" |
| note/meta | 2 | #4b5650 on #ffffff (text-muted, text-muted) | 7.65 | 4.5 | pass | / @390: `div.ds-home-row>section.ds-panel>p.ds-section-note` "The clubs that met in the most recent ro" |
| row-hover:link | 2 | #0d5a3c on #e6efe9 (accent, accent) | 7.03 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `td>a>span` "Collingwood" |
| row-hover:table-cell | 5 | #7a5a00 on #e6efe9 | 5.44 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span` "D" |
| row-hover:table-header | 6 | #4b5650 on #e6efe9 (text-muted, text-muted) | 6.51 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.ds-muted` "128-point win" |
| secondary-label | 4 | #4b5650 on #f3f6f4 (text-muted, text-muted) | 7.03 | 4.5 | pass | / @390: `section.ds-home-hero>p.ds-try>span.ds-try-label` "Try" |
| table-cell | 2 | #4b5650 on #ffffff (text-muted, text-muted) | 7.65 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-muted` "·" |
| table-header | 5 | #d1d6d3 on #f3f6f4 (text-muted, text-muted) alpha 0.2 | 1.35 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #d1d6d3 (rgb(75, 86, 80), alpha 0.2) on #f3f6f4, 1.35 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #999c9b on #ffffff 2.76 `div.ds-pagination>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 6.38.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #5b6761 on #ffffff `div.filter-grid>div>input` /players@390 | 5.90 | 4.5 | pass |
| Field boundary or fill vs surroundings (98) | border #7e8782 / fill #ffffff on #f3f6f4 `div.filter-grid>div>input` /players@390 | 3.40 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 122 | - | - |
| Outline vs adjacent background, worst | #1f4fd6 3px solid on #f3f6f4 `section.ds-home-hero>form.ds-home-search>input` /@390: 6.13 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 48 (by route@width); focusable itself 45; reachable only through focusable content 3; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@1440 (9 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (168 distinct links): worst #4b5650 on #f3f6f4 7.03 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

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

### stats-desk, dark (23 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 13 | #92a39a on #141d19 (text-faint, text-faint) | 6.50 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #92a39a on #0e1512 (text-faint, text-faint) | 6.99 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 9 | #4fbf8b on #18221d (accent, accent) | 7.12 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `header.ds-page-head>div.ds-actions>button.ds-compare-add` "Add to compare" |
| link | 13 | #4fbf8b on #18221d (accent, accent) | 7.12 | 4.5 | pass | /draft @390: `div.ds-year-grid>a.ds-year-card>h3` "2025" |
| note/meta | 3 | #b4c2ba on #18221d (text-muted, text-muted) | 8.84 | 4.5 | pass | /seasons/2026 @390: `div.ds-group-switcher>p.ds-group-captions>span.ds-group-caption` "Showing:" |
| row-hover:link | 2 | #4fbf8b on #1f2b25 (accent, accent) | 6.40 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `td>a>span` "Collingwood" |
| row-hover:table-cell | 5 | #e5806b on #1f2b25 | 5.33 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span` "L" |
| row-hover:table-header | 5 | #4fbf8b on #1f2b25 (accent, accent) | 6.40 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>th>a` "2026" |
| secondary-label | 5 | #0e1512 on #4fbf8b (bg, bg) | 8.07 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `fieldset.ds-groups>label.ds-group-option>span.ds-group-option-label` "Games" |
| table-cell | 2 | #b4c2ba on #0e1512 (text-muted, text-muted) | 10.02 | 4.5 | pass | /clubs/footscray @1440: `tr>td>span.ds-muted` "·" |
| table-header | 5 | #343e39 on #141d19 (text-muted, text-muted) alpha 0.2 | 1.55 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #343e39 (rgb(180, 194, 186), alpha 0.2) on #141d19, 1.55 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #6f7773 on #0e1512 4.01 `div.ds-pagination>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 6.73.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (91 fields) | #92a39a on #18221d `div.filter-grid>div>input` /players@390 | 6.17 | 4.5 | pass |
| Field boundary or fill vs surroundings (97) | border #87948d / fill #18221d on #141d19 `div.filter-grid>div>input` /players@390 | 5.45 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 116 | - | - |
| Outline vs adjacent background, worst | #7aa2ff 3px solid on #141d19 `section.ds-home-hero>form.ds-home-search>input` /@390: 6.92 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 40 (by route@width); focusable itself 39; reachable only through focusable content 1; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@1440 (9 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 23.

Text spacing (1.4.12 override): pages with new clipping: 0 of 23.

Link hover (160 distinct links): worst #4fbf8b on #0e1512 8.07 (needs 4.5) `div.site-design.ds-root>nav.ds-sd-tabs>a.ds-sd-tab` /@390 → pass; below required: 0.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### undefined, dark (1 pages; widths 390)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|

Reflow: pages with page-level horizontal scroll: 0 of 0.

Text spacing (1.4.12 override): pages with new clipping: 0 of 0.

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

## f2-stats-desk-webkit (webkit 26.5, probe c24-c1, consent declined)

Routes: /, /players, /players/scott-pendlebury-11797, /seasons/2026, /seasons/2026/fixtures, /clubs/footscray, /matches/16623, /draft, /records/most-games, /search?q=Marcus%20Bontempelli, /coaches, /admin/login, /no-such-page-c24. Errors: 0.

### stats-desk, light (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 11 | #5b6761 on #f3f6f4 (text-faint, text-faint) | 5.42 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #5b6761 on #ffffff (text-faint, text-faint) | 5.90 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 9 | #4b5650 on #f3f6f4 (text-muted, text-muted) | 7.03 | 4.5 | pass | /players @390: `details.filter-details>summary>span.filter-details-note` "All rows" |
| link | 10 | #0d5a3c on #f3f6f4 (accent, accent) | 7.58 | 4.5 | pass | /clubs/footscray @390: `p.ds-notice>span>a` "Western Bulldogs" |
| note/meta | 2 | #4b5650 on #ffffff (text-muted, text-muted) | 7.65 | 4.5 | pass | / @390: `div.ds-home-row>section.ds-panel>p.ds-section-note` "The clubs that met in the most recent ro" |
| row-hover:link | 2 | #0d5a3c on #e6efe9 (accent, accent) | 7.03 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `td>a>span` "Collingwood" |
| row-hover:table-cell | 5 | #7a5a00 on #e6efe9 | 5.44 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span` "D" |
| row-hover:table-header | 6 | #4b5650 on #e6efe9 (text-muted, text-muted) | 6.51 | 4.5 | pass | /clubs/footscray @1440: `tr>th>span.ds-muted` "128-point win" |
| secondary-label | 4 | #4b5650 on #f3f6f4 (text-muted, text-muted) | 7.03 | 4.5 | pass | / @390: `section.ds-home-hero>p.ds-try>span.ds-try-label` "Try" |
| table-cell | 2 | #4b5650 on #ffffff (text-muted, text-muted) | 7.65 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-muted` "·" |
| table-header | 5 | #d1d6d3 on #f3f6f4 (text-muted, text-muted) alpha 0.2 | 1.35 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #d1d6d3 (rgb(75, 86, 80), alpha 0.2) on #f3f6f4, 1.35 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #999c9b on #ffffff 2.76 `div.ds-pagination>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 6.38.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #5b6761 on #ffffff `div.filter-grid>div>input` /players@390 | 5.90 | 4.5 | pass |
| Field boundary or fill vs surroundings (98) | border #7e8782 / fill #ffffff on #f3f6f4 `div.filter-grid>div>input` /players@390 | 3.40 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 122 | - | - |
| Outline vs adjacent background, worst | #1f4fd6 3px solid on #f3f6f4 `section.ds-home-hero>form.ds-home-search>input` /@390: 6.13 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 48 (by route@width); focusable itself 45; reachable only through focusable content 3; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@1440 (9 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (168 distinct links): worst #4b5650 on #f3f6f4 7.03 (needs 4.5) `tr>th>a.sort-control` /players@390 → pass; below required: 0.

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

### stats-desk, dark (24 pages; widths 390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 13 | #92a39a on #141d19 (text-faint, text-faint) | 6.50 | 4.5 | pass | /players @390: `div.filter-grid>div>div.filter-help` "Counts actual clubs: a rename such as Ka" |
| chrome | 4 | #92a39a on #0e1512 (text-faint, text-faint) | 6.99 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `nav.breadcrumbs>span>span` "/" |
| control | 9 | #4fbf8b on #18221d (accent, accent) | 7.12 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `header.ds-page-head>div.ds-actions>button.ds-compare-add` "Add to compare" |
| link | 13 | #4fbf8b on #18221d (accent, accent) | 7.12 | 4.5 | pass | /draft @390: `div.ds-year-grid>a.ds-year-card>h3` "2025" |
| note/meta | 3 | #b4c2ba on #18221d (text-muted, text-muted) | 8.84 | 4.5 | pass | /seasons/2026 @390: `div.ds-group-switcher>p.ds-group-captions>span.ds-group-caption` "Showing:" |
| row-hover:link | 2 | #4fbf8b on #1f2b25 (accent, accent) | 6.40 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `td>a>span` "Collingwood" |
| row-hover:table-cell | 5 | #e5806b on #1f2b25 | 5.33 | 4.5 | pass | /players/scott-pendlebury-11797 @1440: `tr>td>span` "L" |
| row-hover:table-header | 6 | #4fbf8b on #1f2b25 (accent, accent) | 6.40 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `tr>th>a` "2026" |
| secondary-label | 5 | #0e1512 on #4fbf8b (bg, bg) | 8.07 | 4.5 | pass | /players/scott-pendlebury-11797 @390: `fieldset.ds-groups>label.ds-group-option>span.ds-group-option-label` "Games" |
| table-cell | 2 | #b4c2ba on #0e1512 (text-muted, text-muted) | 10.02 | 4.5 | pass | /clubs/footscray @390: `tr>td>span.ds-muted` "·" |
| table-header | 5 | #343e39 on #141d19 (text-muted, text-muted) alpha 0.2 | 1.55 | 4.5 | **FAIL** | /players @390: `a.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #343e39 (rgb(180, 194, 186), alpha 0.2) on #141d19, 1.55 < 4.5, sizes 12; /players@390, /players@1440; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`; `a.sort-control>span.sort-content>span.sort-indicator "↕"`

Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): #6f7773 on #0e1512 4.01 `div.ds-pagination>nav.pagination>span.btn.btn-secondary`

Text with a background image or gradient in its paint stack (span.ds-nr-key-glyph, div.ds-table-scroll, div.table-wrap): ratio over the solid colours under it, worst 6.73.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (92 fields) | #92a39a on #18221d `div.filter-grid>div>input` /players@390 | 6.17 | 4.5 | pass |
| Field boundary or fill vs surroundings (98) | border #87948d / fill #18221d on #141d19 `div.filter-grid>div>input` /players@390 | 5.45 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 122 | - | - |
| Outline vs adjacent background, worst | #7aa2ff 3px solid on #18221d `section.ds-section>details.table-details>summary` /seasons/2026@390: 6.57 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 3 / 3 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 48 (by route@width); focusable itself 45; reachable only through focusable content 3; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (9 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@390 (15 focusable), `section.section>details.table-details>div.table-wrap` /clubs/footscray@1440 (9 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

Link hover (168 distinct links): worst #4fbf8b on #0e1512 8.07 (needs 4.5) `div.site-design.ds-root>nav.ds-sd-tabs>a.ds-sd-tab` /@390 → pass; below required: 0.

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

