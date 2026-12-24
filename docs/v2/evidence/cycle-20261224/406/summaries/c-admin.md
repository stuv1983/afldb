## b0-adm-chromium (chromium 151.0.7922.34, probe c24-c1, consent declined)

Routes: /admin, /admin/settings, /admin/player-links, /admin/audit, /admin/data-editor, /admin/fixtures, /admin/nl-search, /admin/admins. Errors: 0.

### classic, light (24 pages; widths 320/390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 6 | #765913 on #ddd2b5 (accent, focus) | 4.35 | 4.5 | **FAIL** | /admin/admins @320: `details.table-details>p>span.badge` "Super admin" |
| chrome | 7 | #765913 on #e7e2d6 (accent, focus) | 5.07 | 4.5 | pass | /admin/player-links @390: `div.container>div.masthead>span.span` "1897 — Present" |
| control | 11 | #61594f on #ded8cc (text-faint, text-faint) | 4.85 | 4.5 | pass | /admin/settings @320: `ul>li>span` "⠿⠿" |
| link | 16 | #765913 on #ded8cc (accent, focus) | 4.61 | 4.5 | pass | /admin @320: `div.admin-main>p.notice>a` "1887" |
| note/meta | 4 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /admin/settings @320: `div.grid>label>span.muted` "Types out and backspaces sample queries " |
| row-hover:control | 1 | #211f1b on #d8d1c4 (text, text) | 10.84 | 4.5 | pass | /admin/player-links @1440: `tr>td.nowrap>button.btn.btn-secondary` "Resolve…" |
| row-hover:link | 4 | #765913 on #d8d1c4 (accent, focus) | 4.31 | 4.5 | **FAIL** | /admin/nl-search @1440: `tr>td.wide>a` "Unrecognised" |
| row-hover:note/meta | 1 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /admin @1440: `tbody>tr>td.nowrap.muted` "2026-12-23 21:48" |
| row-hover:table-cell | 4 | #8a6d1f on #d8d1c4 | 3.23 | 4.5 | **FAIL** | /admin/nl-search @1440: `tr>td.num>span.badge.badge-warn` "79" |
| secondary-label | 4 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /admin/settings @320: `div.grid>label>strong` "Typewriter" |
| table-cell | 2 | #765913 on #ddd2b5 (accent, focus) | 4.35 | 4.5 | **FAIL** | /admin/player-links @320: `td.wide>div>span.badge` "Award winner" |
| table-header | 2 | #cdc7bd on #e8e3d8 (text-faint, text-faint) alpha 0.2 | 1.31 | 4.5 | **FAIL** | /admin/nl-search @320: `button.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #cdc7bd (rgb(97, 89, 79), alpha 0.2) on #e8e3d8, 1.31 < 4.5, sizes 10; /admin/nl-search@320, /admin/nl-search@390, /admin/nl-search@1440; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`
- row-hover:table-cell: #8a6d1f (rgb(138, 109, 31)) on #d8d1c4, 3.23 < 4.5, sizes 10.4; /admin/nl-search@1440; `tr>td.num>span.badge.badge-warn "79"`
- row-hover:link: #765913 (rgb(118, 89, 19)) on #d8d1c4, 4.31 < 4.5, sizes 14; /admin/nl-search@1440; `tr>td.wide>a "Unrecognised"`
- table-cell: #765913 (rgb(118, 89, 19)) on #ddd2b5, 4.35 < 4.5, sizes 10.4; /admin/player-links@320, /admin/data-editor@320, /admin/fixtures@320, /admin/player-links@390, /admin/data-editor@390, /admin/fixtures@390; `td.wide>div>span.badge "Award winner"`; `td.wide>div>span.badge "Award winner"`; `td.wide>div>span.badge "Award winner"`
- row-hover:table-cell: #765913 (rgb(118, 89, 19)) on #ddd2b5, 4.35 < 4.5, sizes 10.4; /admin/player-links@320, /admin/data-editor@320, /admin/fixtures@320, /admin/player-links@390, /admin/data-editor@390, /admin/fixtures@390; `td.wide>div>span.badge "Award winner"`
- body: #765913 (rgb(118, 89, 19)) on #ddd2b5, 4.35 < 4.5, sizes 10.4; /admin/admins@320, /admin/admins@390, /admin/admins@1440; `details.table-details>p>span.badge "Super admin"`; `details.table-details>p>span.badge "Active"`; `details.table-details>p>span.badge "You"`

Text with a background image or gradient in its paint stack (div.table-wrap): ratio over the solid colours under it, worst 3.83.
- below required over the solid colours (check the image by eye): table-cell: #8a6d1f on #e8e3d8 3.83 < 4.5 (image on `div.table-wrap`); /admin/nl-search@320, /admin/nl-search@390, /admin/nl-search@1440; `tr>td.num>span.badge.badge-warn` "79"
- below required over the solid colours (check the image by eye): row-hover:table-cell: #8a6d1f on #e8e3d8 3.83 < 4.5 (image on `div.table-wrap`); /admin/nl-search@320, /admin/nl-search@390; `tr>td.num>span.badge.badge-warn` "79"

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (30 fields) | #757575 on #f1ede4 `div>div>input` /admin/settings@320 | 3.94 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (78) | border #ccc4b6 / fill #f1ede4 on #e8e3d8 `div.admin-main>form>input` /admin/player-links@320 | 1.35 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 140 | - | - |
| Outline vs adjacent background, worst | #765913 2px solid on #ded8cc `div.admin-main>p.notice>a` /admin@320: 4.61 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 16 (by route@width); focusable itself 0; reachable only through focusable content 12; neither 4: `section.section>details.table-details>div.table-wrap` /admin@320, `div.admin-main>section.section>div.table-wrap` /admin/audit@320, `section.section>details.table-details>div.table-wrap` /admin@390, `div.admin-main>section.section>div.table-wrap` /admin/audit@390.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.admin-main>section.section>div.table-wrap` /admin/player-links@320 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@320 (105 focusable), `div.admin-main>section.section>div.table-wrap` /admin/fixtures@320 (2 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (1 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (84 focusable), `div.admin-main>details.table-details>div.table-wrap` /admin/admins@320 (6 focusable), `div.admin-main>section.section>div.table-wrap` /admin/player-links@390 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@390 (105 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, dark (24 pages; widths 320/390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 6 | #d1ad55 on #272314 (accent, focus) | 7.35 | 4.5 | pass | /admin/admins @320: `details.table-details>p>span.badge` "Super admin" |
| chrome | 7 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin @320: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 12 | #8a8780 on #111315 (text-faint, text-faint) | 5.19 | 4.5 | pass | /admin/settings @320: `ul>li>span` "⠿⠿" |
| link | 19 | #8a8780 on #121313 (text-faint, text-faint) | 5.21 | 4.5 | pass | /admin/settings @320: `nav.tab-bar>a` "Home" |
| note/meta | 4 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/nl-search @320: `div.stat-strip>div.stat>div.note` "0" |
| row-hover:control | 1 | #e8e5de on #1d2023 (text, text) | 13.01 | 4.5 | pass | /admin/player-links @1440: `tr>td.nowrap>button.btn.btn-secondary` "Resolve…" |
| row-hover:link | 4 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /admin/data-editor @1440: `td.nowrap>div>a.muted` "↗" |
| row-hover:note/meta | 1 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /admin @1440: `tbody>tr>td.nowrap.muted` "2026-12-23 21:48" |
| row-hover:table-cell | 4 | #c9a447 on #1d2023 | 6.92 | 4.5 | pass | /admin/nl-search @1440: `tr>td.num>span.badge.badge-warn` "80" |
| secondary-label | 4 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/nl-search @320: `div.stat-strip>div.stat>div.label` "Searches" |
| table-cell | 2 | #d1ad55 on #272314 (accent, focus) | 7.35 | 4.5 | pass | /admin/player-links @320: `td.wide>div>span.badge` "Award winner" |
| table-header | 2 | #232322 on #090a0b (text-faint, text-faint) alpha 0.2 | 1.26 | 4.5 | **FAIL** | /admin/nl-search @320: `button.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #232322 (rgb(138, 135, 128), alpha 0.2) on #090a0b, 1.26 < 4.5, sizes 10; /admin/nl-search@320, /admin/nl-search@390, /admin/nl-search@1440; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`

Text with a background image or gradient in its paint stack (div.table-wrap): ratio over the solid colours under it, worst 5.53.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (30 fields) | #757575 on #3b3b3b `li>div>input` /admin/settings@320 | 2.43 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (78) | border #292d30 / fill #151719 on #090a0b `div.admin-main>form>input` /admin/player-links@320 | 1.43 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 140 | - | - |
| Outline vs adjacent background, worst | #d1ad55 2px solid on #111315 `div.admin-main>p.notice>a` /admin@320: 8.71 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 16 (by route@width); focusable itself 0; reachable only through focusable content 12; neither 4: `section.section>details.table-details>div.table-wrap` /admin@320, `div.admin-main>section.section>div.table-wrap` /admin/audit@320, `section.section>details.table-details>div.table-wrap` /admin@390, `div.admin-main>section.section>div.table-wrap` /admin/audit@390.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.admin-main>section.section>div.table-wrap` /admin/player-links@320 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@320 (105 focusable), `div.admin-main>section.section>div.table-wrap` /admin/fixtures@320 (2 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (1 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (84 focusable), `div.admin-main>details.table-details>div.table-wrap` /admin/admins@320 (6 focusable), `div.admin-main>section.section>div.table-wrap` /admin/player-links@390 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@390 (105 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

## b0-adm-firefox (firefox 153.0, probe c24-c1, consent declined)

Routes: /admin, /admin/settings, /admin/player-links, /admin/audit, /admin/data-editor, /admin/fixtures, /admin/nl-search, /admin/admins. Errors: 0.

### classic, light (24 pages; widths 320/390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 6 | #765913 on #ddd2b5 (accent, focus) | 4.35 | 4.5 | **FAIL** | /admin/admins @320: `details.table-details>p>span.badge` "Super admin" |
| chrome | 6 | #765913 on #e6e2d6 (accent, focus) | 5.07 | 4.5 | pass | /admin/settings @390: `div.container>div.masthead>span.span` "1897 — Present" |
| control | 10 | #61594f on #ded8cc (text-faint, text-faint) | 4.85 | 4.5 | pass | /admin/settings @320: `ul>li>span` "⠿⠿" |
| link | 16 | #765913 on #ded8cc (accent, focus) | 4.61 | 4.5 | pass | /admin @320: `div.admin-main>p.notice>a` "1887" |
| note/meta | 4 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /admin/settings @320: `div.grid>label>span.muted` "Types out and backspaces sample queries " |
| row-hover:control | 1 | #211f1b on #d8d1c4 (text, text) | 10.84 | 4.5 | pass | /admin/player-links @1440: `tr>td.nowrap>button.btn.btn-secondary` "Resolve…" |
| row-hover:link | 4 | #765913 on #d8d1c4 (accent, focus) | 4.31 | 4.5 | **FAIL** | /admin/nl-search @1440: `tr>td.wide>a` "Unrecognised" |
| row-hover:note/meta | 1 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /admin @1440: `tbody>tr>td.nowrap.muted` "2026-12-23 21:53" |
| row-hover:table-cell | 4 | #8a6d1f on #d8d1c4 | 3.23 | 4.5 | **FAIL** | /admin/nl-search @1440: `tr>td.num>span.badge.badge-warn` "81" |
| secondary-label | 4 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /admin/settings @320: `div.grid>label>strong` "Typewriter" |
| table-cell | 2 | #765913 on #ddd2b5 (accent, focus) | 4.35 | 4.5 | **FAIL** | /admin/player-links @320: `td.wide>div>span.badge` "Award winner" |
| table-header | 2 | #cdc7bd on #e8e3d8 (text-faint, text-faint) alpha 0.2 | 1.31 | 4.5 | **FAIL** | /admin/nl-search @320: `button.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #cdc7bd (rgb(97, 89, 79), alpha 0.2) on #e8e3d8, 1.31 < 4.5, sizes 10; /admin/nl-search@320, /admin/nl-search@390, /admin/nl-search@1440; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`
- row-hover:table-cell: #8a6d1f (rgb(138, 109, 31)) on #d8d1c4, 3.23 < 4.5, sizes 10.4; /admin/nl-search@1440; `tr>td.num>span.badge.badge-warn "81"`
- row-hover:link: #765913 (rgb(118, 89, 19)) on #d8d1c4, 4.31 < 4.5, sizes 14; /admin/nl-search@1440; `tr>td.wide>a "Unrecognised"`
- table-cell: #765913 (rgb(118, 89, 19)) on #ddd2b5, 4.35 < 4.5, sizes 10.4; /admin/player-links@320, /admin/data-editor@320, /admin/fixtures@320, /admin/player-links@390, /admin/data-editor@390, /admin/fixtures@390; `td.wide>div>span.badge "Award winner"`; `td.wide>div>span.badge "Award winner"`; `td.wide>div>span.badge "Award winner"`
- row-hover:table-cell: #765913 (rgb(118, 89, 19)) on #ddd2b5, 4.35 < 4.5, sizes 10.4; /admin/player-links@320, /admin/data-editor@320, /admin/fixtures@320, /admin/player-links@390, /admin/data-editor@390, /admin/fixtures@390; `td.wide>div>span.badge "Award winner"`
- body: #765913 (rgb(118, 89, 19)) on #ddd2b5, 4.35 < 4.5, sizes 10.4; /admin/admins@320, /admin/admins@390, /admin/admins@1440; `details.table-details>p>span.badge "Super admin"`; `details.table-details>p>span.badge "Active"`; `details.table-details>p>span.badge "You"`

Text with a background image or gradient in its paint stack (div.table-wrap): ratio over the solid colours under it, worst 3.83.
- below required over the solid colours (check the image by eye): table-cell: #8a6d1f on #e8e3d8 3.83 < 4.5 (image on `div.table-wrap`); /admin/nl-search@320, /admin/nl-search@390, /admin/nl-search@1440; `tr>td.num>span.badge.badge-warn` "81"
- below required over the solid colours (check the image by eye): row-hover:table-cell: #8a6d1f on #e8e3d8 3.83 < 4.5 (image on `div.table-wrap`); /admin/nl-search@320, /admin/nl-search@390; `tr>td.num>span.badge.badge-warn` "81"

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (30 fields) | #807e77 on #f1ede4 `div>div>input` /admin/settings@320 | 3.49 | 4.5 | **FAIL** |
| Field boundary or fill vs surroundings (78) | border #ccc4b6 / fill #f1ede4 on #e8e3d8 `div.admin-main>form>input` /admin/player-links@320 | 1.35 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 134 | - | - |
| Outline vs adjacent background, worst | #765913 2px solid on #ded8cc `div.admin-main>p.notice>a` /admin@320: 4.61 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 16 (by route@width); focusable itself 0; reachable only through focusable content 12; neither 4: `section.section>details.table-details>div.table-wrap` /admin@320, `div.admin-main>section.section>div.table-wrap` /admin/audit@320, `section.section>details.table-details>div.table-wrap` /admin@390, `div.admin-main>section.section>div.table-wrap` /admin/audit@390.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.admin-main>section.section>div.table-wrap` /admin/player-links@320 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@320 (105 focusable), `div.admin-main>section.section>div.table-wrap` /admin/fixtures@320 (2 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (1 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (86 focusable), `div.admin-main>details.table-details>div.table-wrap` /admin/admins@320 (18 focusable), `div.admin-main>section.section>div.table-wrap` /admin/player-links@390 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@390 (105 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, dark (24 pages; widths 320/390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 6 | #d1ad55 on #272314 (accent, focus) | 7.35 | 4.5 | pass | /admin/admins @320: `details.table-details>p>span.badge` "Super admin" |
| chrome | 6 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin @320: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 9 | #8a8780 on #111315 (text-faint, text-faint) | 5.19 | 4.5 | pass | /admin/settings @320: `ul>li>span` "⠿⠿" |
| link | 15 | #8a8780 on #0a0b0d (text-faint, text-faint) | 5.49 | 4.5 | pass | /admin/settings @390: `nav.tab-bar>a` "Home" |
| note/meta | 4 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/nl-search @320: `div.stat-strip>div.stat>div.note` "0" |
| row-hover:control | 1 | #e8e5de on #1d2023 (text, text) | 13.01 | 4.5 | pass | /admin/player-links @1440: `tr>td.nowrap>button.btn.btn-secondary` "Resolve…" |
| row-hover:link | 4 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /admin/data-editor @1440: `td.nowrap>div>a.muted` "↗" |
| row-hover:note/meta | 1 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /admin @1440: `tbody>tr>td.nowrap.muted` "2026-12-23 21:53" |
| row-hover:table-cell | 4 | #c9a447 on #1d2023 | 6.92 | 4.5 | pass | /admin/nl-search @1440: `tr>td.num>span.badge.badge-warn` "81" |
| secondary-label | 4 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/nl-search @320: `div.stat-strip>div.stat>div.label` "Searches" |
| table-cell | 2 | #d1ad55 on #272314 (accent, focus) | 7.35 | 4.5 | pass | /admin/player-links @320: `td.wide>div>span.badge` "Award winner" |
| table-header | 2 | #232322 on #090a0b (text-faint, text-faint) alpha 0.2 | 1.26 | 4.5 | **FAIL** | /admin/nl-search @320: `button.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #232322 (rgb(138, 135, 128), alpha 0.2) on #090a0b, 1.26 < 4.5, sizes 10; /admin/nl-search@320, /admin/nl-search@390, /admin/nl-search@1440; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`

Text with a background image or gradient in its paint stack (div.table-wrap): ratio over the solid colours under it, worst 5.53.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (30 fields) | #878683 on #151719 `div>div>input` /admin/settings@320 | 4.96 | 4.5 | pass |
| Field boundary or fill vs surroundings (78) | border #292d30 / fill #151719 on #090a0b `div.admin-main>form>input` /admin/player-links@320 | 1.43 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 134 | - | - |
| Outline vs adjacent background, worst | #d1ad55 2px solid on #111315 `div.admin-main>p.notice>a` /admin@320: 8.71 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 16 (by route@width); focusable itself 0; reachable only through focusable content 12; neither 4: `section.section>details.table-details>div.table-wrap` /admin@320, `div.admin-main>section.section>div.table-wrap` /admin/audit@320, `section.section>details.table-details>div.table-wrap` /admin@390, `div.admin-main>section.section>div.table-wrap` /admin/audit@390.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.admin-main>section.section>div.table-wrap` /admin/player-links@320 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@320 (105 focusable), `div.admin-main>section.section>div.table-wrap` /admin/fixtures@320 (2 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (1 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (86 focusable), `div.admin-main>details.table-details>div.table-wrap` /admin/admins@320 (18 focusable), `div.admin-main>section.section>div.table-wrap` /admin/player-links@390 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@390 (105 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

## f2-adm-chromium (chromium 151.0.7922.34, probe c24-c1, consent declined)

Routes: /admin, /admin/settings, /admin/player-links, /admin/audit, /admin/data-editor, /admin/fixtures, /admin/nl-search, /admin/admins. Errors: 0.

### classic, light (24 pages; widths 320/390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 6 | #715511 on #ddd2b5 (accent, focus) | 4.64 | 4.5 | pass | /admin/admins @320: `details.table-details>p>span.badge` "Super admin" |
| chrome | 7 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | /admin @320: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 10 | #61594f on #ded8cc (text-faint, text-faint) | 4.85 | 4.5 | pass | /admin/settings @320: `ul>li>span` "⠿⠿" |
| link | 15 | #715511 on #ded8cc (accent, focus) | 4.92 | 4.5 | pass | /admin @320: `div.admin-main>p.notice>a` "1887" |
| note/meta | 4 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /admin/settings @320: `div.grid>label>span.muted` "Types out and backspaces sample queries " |
| row-hover:control | 1 | #211f1b on #d8d1c4 (text, text) | 10.84 | 4.5 | pass | /admin/player-links @1440: `tr>td.nowrap>button.btn.btn-secondary` "Resolve…" |
| row-hover:link | 4 | #715511 on #d8d1c4 (accent, focus) | 4.60 | 4.5 | pass | /admin/nl-search @1440: `tr>td.wide>a` "Unrecognised" |
| row-hover:note/meta | 1 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /admin @1440: `tbody>tr>td.nowrap.muted` "2026-12-23 23:56" |
| row-hover:table-cell | 4 | #6e5616 on #d8d1c4 | 4.60 | 4.5 | pass | /admin/nl-search @1440: `tr>td.num>span.badge.badge-warn` "221" |
| secondary-label | 4 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /admin/settings @320: `div.grid>label>strong` "Typewriter" |
| table-cell | 2 | #715511 on #ddd2b5 (accent, focus) | 4.64 | 4.5 | pass | /admin/player-links @320: `td.wide>div>span.badge` "Award winner" |
| table-header | 2 | #cdc7bd on #e8e3d8 (text-faint, text-faint) alpha 0.2 | 1.31 | 4.5 | **FAIL** | /admin/nl-search @320: `button.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #cdc7bd (rgb(97, 89, 79), alpha 0.2) on #e8e3d8, 1.31 < 4.5, sizes 10; /admin/nl-search@320, /admin/nl-search@390, /admin/nl-search@1440; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`

Text with a background image or gradient in its paint stack (div.table-wrap): ratio over the solid colours under it, worst 5.38.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (30 fields) | #61594f on #f1ede4 `div>div>input` /admin/settings@320 | 5.89 | 4.5 | pass |
| Field boundary or fill vs surroundings (78) | border #a99f90 / fill #f1ede4 on #ded8cc `div>div>input` /admin/settings@320 | 1.84 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 130 | - | - |
| Outline vs adjacent background, worst | #715511 2px solid on #ded8cc `div.admin-main>p.notice>a` /admin@320: 4.92 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 16 (by route@width); focusable itself 0; reachable only through focusable content 12; neither 4: `section.section>details.table-details>div.table-wrap` /admin@320, `div.admin-main>section.section>div.table-wrap` /admin/audit@320, `section.section>details.table-details>div.table-wrap` /admin@390, `div.admin-main>section.section>div.table-wrap` /admin/audit@390.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.admin-main>section.section>div.table-wrap` /admin/player-links@320 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@320 (105 focusable), `div.admin-main>section.section>div.table-wrap` /admin/fixtures@320 (2 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (1 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (105 focusable), `div.admin-main>details.table-details>div.table-wrap` /admin/admins@320 (102 focusable), `div.admin-main>section.section>div.table-wrap` /admin/player-links@390 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@390 (105 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, dark (24 pages; widths 320/390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 6 | #d1ad55 on #272314 (accent, focus) | 7.35 | 4.5 | pass | /admin/admins @320: `details.table-details>p>span.badge` "Super admin" |
| chrome | 6 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin @320: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 11 | #8a8780 on #111315 (text-faint, text-faint) | 5.19 | 4.5 | pass | /admin/settings @320: `ul>li>span` "⠿⠿" |
| link | 17 | #8a8780 on #121313 (text-faint, text-faint) | 5.21 | 4.5 | pass | /admin/settings @320: `nav.tab-bar>a` "Home" |
| note/meta | 4 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/nl-search @320: `div.stat-strip>div.stat>div.note` "0" |
| row-hover:control | 1 | #e8e5de on #1d2023 (text, text) | 13.01 | 4.5 | pass | /admin/player-links @1440: `tr>td.nowrap>button.btn.btn-secondary` "Resolve…" |
| row-hover:link | 4 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /admin/data-editor @1440: `td.nowrap>div>a.muted` "↗" |
| row-hover:note/meta | 1 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /admin @1440: `tbody>tr>td.nowrap.muted` "2026-12-23 23:56" |
| row-hover:table-cell | 4 | #c9a447 on #1d2023 | 6.92 | 4.5 | pass | /admin/nl-search @1440: `tr>td.num>span.badge.badge-warn` "221" |
| secondary-label | 4 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/nl-search @320: `div.stat-strip>div.stat>div.label` "Searches" |
| table-cell | 2 | #d1ad55 on #272314 (accent, focus) | 7.35 | 4.5 | pass | /admin/player-links @320: `td.wide>div>span.badge` "Award winner" |
| table-header | 2 | #232322 on #090a0b (text-faint, text-faint) alpha 0.2 | 1.26 | 4.5 | **FAIL** | /admin/nl-search @320: `button.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #232322 (rgb(138, 135, 128), alpha 0.2) on #090a0b, 1.26 < 4.5, sizes 10; /admin/nl-search@320, /admin/nl-search@390, /admin/nl-search@1440; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`

Text with a background image or gradient in its paint stack (div.table-wrap): ratio over the solid colours under it, worst 5.53.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (30 fields) | #8a8780 on #151719 `div>div>input` /admin/settings@320 | 5.01 | 4.5 | pass |
| Field boundary or fill vs surroundings (78) | border #42484c / fill #151719 on #111315 `div>div>input` /admin/settings@320 | 2.01 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 130 | - | - |
| Outline vs adjacent background, worst | #d1ad55 2px solid on #111315 `div.admin-main>p.notice>a` /admin@320: 8.71 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 16 (by route@width); focusable itself 0; reachable only through focusable content 12; neither 4: `section.section>details.table-details>div.table-wrap` /admin@320, `div.admin-main>section.section>div.table-wrap` /admin/audit@320, `section.section>details.table-details>div.table-wrap` /admin@390, `div.admin-main>section.section>div.table-wrap` /admin/audit@390.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.admin-main>section.section>div.table-wrap` /admin/player-links@320 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@320 (105 focusable), `div.admin-main>section.section>div.table-wrap` /admin/fixtures@320 (2 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (1 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (105 focusable), `div.admin-main>details.table-details>div.table-wrap` /admin/admins@320 (102 focusable), `div.admin-main>section.section>div.table-wrap` /admin/player-links@390 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@390 (105 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

## f2-adm-firefox (firefox 153.0, probe c24-c1, consent declined)

Routes: /admin, /admin/settings, /admin/player-links, /admin/audit, /admin/data-editor, /admin/fixtures, /admin/nl-search, /admin/admins. Errors: 0.

### classic, light (24 pages; widths 320/390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 6 | #715511 on #ddd2b5 (accent, focus) | 4.64 | 4.5 | pass | /admin/admins @320: `details.table-details>p>span.badge` "Super admin" |
| chrome | 6 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | /admin @320: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 9 | #61594f on #ded8cc (text-faint, text-faint) | 4.85 | 4.5 | pass | /admin/settings @320: `ul>li>span` "⠿⠿" |
| link | 15 | #5e584f on #dbd7cc (text-muted, text-muted) | 4.91 | 4.5 | pass | /admin/data-editor @1440: `div.container>nav.site-nav>a` "AFLW" |
| note/meta | 4 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /admin/settings @320: `div.grid>label>span.muted` "Types out and backspaces sample queries " |
| row-hover:control | 1 | #211f1b on #d8d1c4 (text, text) | 10.84 | 4.5 | pass | /admin/player-links @1440: `tr>td.nowrap>button.btn.btn-secondary` "Resolve…" |
| row-hover:link | 4 | #715511 on #d8d1c4 (accent, focus) | 4.60 | 4.5 | pass | /admin/nl-search @1440: `tr>td.wide>a` "Unrecognised" |
| row-hover:note/meta | 1 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /admin @1440: `tbody>tr>td.nowrap.muted` "2026-12-24 00:01" |
| row-hover:table-cell | 4 | #6e5616 on #d8d1c4 | 4.60 | 4.5 | pass | /admin/nl-search @1440: `tr>td.num>span.badge.badge-warn` "221" |
| secondary-label | 4 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /admin/settings @320: `div.grid>label>strong` "Typewriter" |
| table-cell | 2 | #715511 on #ddd2b5 (accent, focus) | 4.64 | 4.5 | pass | /admin/player-links @320: `td.wide>div>span.badge` "Award winner" |
| table-header | 2 | #cdc7bd on #e8e3d8 (text-faint, text-faint) alpha 0.2 | 1.31 | 4.5 | **FAIL** | /admin/nl-search @320: `button.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #cdc7bd (rgb(97, 89, 79), alpha 0.2) on #e8e3d8, 1.31 < 4.5, sizes 10; /admin/nl-search@320, /admin/nl-search@390, /admin/nl-search@1440; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`

Text with a background image or gradient in its paint stack (div.table-wrap): ratio over the solid colours under it, worst 5.35.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (30 fields) | #61594f on #f1ede4 `div>div>input` /admin/settings@320 | 5.89 | 4.5 | pass |
| Field boundary or fill vs surroundings (78) | border #a99f90 / fill #f1ede4 on #ded8cc `div>div>input` /admin/settings@320 | 1.84 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 134 | - | - |
| Outline vs adjacent background, worst | #715511 2px solid on #ded8cc `div.admin-main>p.notice>a` /admin@320: 4.92 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 16 (by route@width); focusable itself 0; reachable only through focusable content 12; neither 4: `section.section>details.table-details>div.table-wrap` /admin@320, `div.admin-main>section.section>div.table-wrap` /admin/audit@320, `section.section>details.table-details>div.table-wrap` /admin@390, `div.admin-main>section.section>div.table-wrap` /admin/audit@390.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.admin-main>section.section>div.table-wrap` /admin/player-links@320 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@320 (105 focusable), `div.admin-main>section.section>div.table-wrap` /admin/fixtures@320 (2 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (1 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (105 focusable), `div.admin-main>details.table-details>div.table-wrap` /admin/admins@320 (114 focusable), `div.admin-main>section.section>div.table-wrap` /admin/player-links@390 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@390 (105 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, dark (24 pages; widths 320/390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 6 | #d1ad55 on #272314 (accent, focus) | 7.35 | 4.5 | pass | /admin/admins @320: `details.table-details>p>span.badge` "Super admin" |
| chrome | 5 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin @320: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 10 | #8a8780 on #111315 (text-faint, text-faint) | 5.19 | 4.5 | pass | /admin/settings @320: `ul>li>span` "⠿⠿" |
| link | 13 | #8a8780 on #0a0b0b (text-faint, text-faint) | 5.50 | 4.5 | pass | /admin/player-links @320: `nav.tab-bar>a` "Players" |
| note/meta | 4 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/nl-search @320: `div.stat-strip>div.stat>div.note` "0" |
| row-hover:control | 1 | #e8e5de on #1d2023 (text, text) | 13.01 | 4.5 | pass | /admin/player-links @1440: `tr>td.nowrap>button.btn.btn-secondary` "Resolve…" |
| row-hover:link | 4 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /admin/data-editor @1440: `td.nowrap>div>a.muted` "↗" |
| row-hover:note/meta | 1 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /admin @1440: `tbody>tr>td.nowrap.muted` "2026-12-24 00:01" |
| row-hover:table-cell | 4 | #c9a447 on #1d2023 | 6.92 | 4.5 | pass | /admin/nl-search @1440: `tr>td.num>span.badge.badge-warn` "221" |
| secondary-label | 4 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/nl-search @320: `div.stat-strip>div.stat>div.label` "Searches" |
| table-cell | 2 | #d1ad55 on #272314 (accent, focus) | 7.35 | 4.5 | pass | /admin/player-links @320: `td.wide>div>span.badge` "Award winner" |
| table-header | 2 | #232322 on #090a0b (text-faint, text-faint) alpha 0.2 | 1.26 | 4.5 | **FAIL** | /admin/nl-search @320: `button.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #232322 (rgb(138, 135, 128), alpha 0.2) on #090a0b, 1.26 < 4.5, sizes 10; /admin/nl-search@320, /admin/nl-search@390, /admin/nl-search@1440; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`

Text with a background image or gradient in its paint stack (div.table-wrap): ratio over the solid colours under it, worst 5.53.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (30 fields) | #8a8780 on #151719 `div>div>input` /admin/settings@320 | 5.01 | 4.5 | pass |
| Field boundary or fill vs surroundings (78) | border #42484c / fill #151719 on #111315 `div>div>input` /admin/settings@320 | 2.01 | 3 | **FAIL** |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 134 | - | - |
| Outline vs adjacent background, worst | #d1ad55 2px solid on #111315 `div.admin-main>p.notice>a` /admin@320: 8.71 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 16 (by route@width); focusable itself 0; reachable only through focusable content 12; neither 4: `section.section>details.table-details>div.table-wrap` /admin@320, `div.admin-main>section.section>div.table-wrap` /admin/audit@320, `section.section>details.table-details>div.table-wrap` /admin@390, `div.admin-main>section.section>div.table-wrap` /admin/audit@390.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.admin-main>section.section>div.table-wrap` /admin/player-links@320 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@320 (105 focusable), `div.admin-main>section.section>div.table-wrap` /admin/fixtures@320 (2 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (1 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (105 focusable), `div.admin-main>details.table-details>div.table-wrap` /admin/admins@320 (114 focusable), `div.admin-main>section.section>div.table-wrap` /admin/player-links@390 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@390 (105 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

## f3-adm-chromium (chromium 151.0.7922.34, probe c24-c1, consent declined)

Routes: /admin, /admin/settings, /admin/player-links, /admin/audit, /admin/data-editor, /admin/fixtures, /admin/nl-search, /admin/admins. Errors: 0.

### classic, light (24 pages; widths 320/390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 6 | #715511 on #ddd2b5 (accent, focus) | 4.64 | 4.5 | pass | /admin/admins @320: `details.table-details>p>span.badge` "Super admin" |
| chrome | 7 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | /admin @320: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 10 | #61594f on #ded8cc (text-faint, text-faint) | 4.85 | 4.5 | pass | /admin/settings @320: `ul>li>span` "⠿⠿" |
| link | 15 | #715511 on #ded8cc (accent, focus) | 4.92 | 4.5 | pass | /admin @320: `div.admin-main>p.notice>a` "1887" |
| note/meta | 4 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /admin/settings @320: `div.grid>label>span.muted` "Types out and backspaces sample queries " |
| row-hover:control | 1 | #211f1b on #d8d1c4 (text, text) | 10.84 | 4.5 | pass | /admin/player-links @1440: `tr>td.nowrap>button.btn.btn-secondary` "Resolve…" |
| row-hover:link | 4 | #715511 on #d8d1c4 (accent, focus) | 4.60 | 4.5 | pass | /admin/nl-search @1440: `tr>td.wide>a` "Unrecognised" |
| row-hover:note/meta | 1 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /admin @1440: `tbody>tr>td.nowrap.muted` "2026-12-24 01:11" |
| row-hover:table-cell | 4 | #6e5616 on #d8d1c4 | 4.60 | 4.5 | pass | /admin/nl-search @1440: `tr>td.num>span.badge.badge-warn` "285" |
| secondary-label | 4 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /admin/settings @320: `div.grid>label>strong` "Typewriter" |
| table-cell | 2 | #715511 on #ddd2b5 (accent, focus) | 4.64 | 4.5 | pass | /admin/player-links @320: `td.wide>div>span.badge` "Award winner" |
| table-header | 2 | #cdc7bd on #e8e3d8 (text-faint, text-faint) alpha 0.2 | 1.31 | 4.5 | **FAIL** | /admin/nl-search @320: `button.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #cdc7bd (rgb(97, 89, 79), alpha 0.2) on #e8e3d8, 1.31 < 4.5, sizes 10; /admin/nl-search@320, /admin/nl-search@390, /admin/nl-search@1440; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`

Text with a background image or gradient in its paint stack (div.table-wrap): ratio over the solid colours under it, worst 5.38.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (30 fields) | #61594f on #f1ede4 `div>div>input` /admin/settings@320 | 5.89 | 4.5 | pass |
| Field boundary or fill vs surroundings (78) | border #797267 / fill #f1ede4 on #ded8cc `div>div>input` /admin/settings@320 | 3.35 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 130 | - | - |
| Outline vs adjacent background, worst | #715511 2px solid on #ded8cc `div.admin-main>p.notice>a` /admin@320: 4.92 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 16 (by route@width); focusable itself 4; reachable only through focusable content 12; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.admin-main>section.section>div.table-wrap` /admin/player-links@320 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@320 (105 focusable), `div.admin-main>section.section>div.table-wrap` /admin/fixtures@320 (2 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (1 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (105 focusable), `div.admin-main>details.table-details>div.table-wrap` /admin/admins@320 (198 focusable), `div.admin-main>section.section>div.table-wrap` /admin/player-links@390 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@390 (105 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, dark (24 pages; widths 320/390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 6 | #d1ad55 on #272314 (accent, focus) | 7.35 | 4.5 | pass | /admin/admins @320: `details.table-details>p>span.badge` "Super admin" |
| chrome | 6 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin @320: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 11 | #8a8780 on #111315 (text-faint, text-faint) | 5.19 | 4.5 | pass | /admin/settings @320: `ul>li>span` "⠿⠿" |
| link | 17 | #8a8780 on #121313 (text-faint, text-faint) | 5.21 | 4.5 | pass | /admin/settings @320: `nav.tab-bar>a` "Home" |
| note/meta | 4 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/nl-search @320: `div.stat-strip>div.stat>div.note` "0" |
| row-hover:control | 1 | #e8e5de on #1d2023 (text, text) | 13.01 | 4.5 | pass | /admin/player-links @1440: `tr>td.nowrap>button.btn.btn-secondary` "Resolve…" |
| row-hover:link | 4 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /admin/data-editor @1440: `td.nowrap>div>a.muted` "↗" |
| row-hover:note/meta | 1 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /admin @1440: `tbody>tr>td.nowrap.muted` "2026-12-24 01:11" |
| row-hover:table-cell | 4 | #c9a447 on #1d2023 | 6.92 | 4.5 | pass | /admin/nl-search @1440: `tr>td.num>span.badge.badge-warn` "285" |
| secondary-label | 4 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/nl-search @320: `div.stat-strip>div.stat>div.label` "Searches" |
| table-cell | 2 | #d1ad55 on #272314 (accent, focus) | 7.35 | 4.5 | pass | /admin/player-links @320: `td.wide>div>span.badge` "Award winner" |
| table-header | 2 | #232322 on #090a0b (text-faint, text-faint) alpha 0.2 | 1.26 | 4.5 | **FAIL** | /admin/nl-search @320: `button.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #232322 (rgb(138, 135, 128), alpha 0.2) on #090a0b, 1.26 < 4.5, sizes 10; /admin/nl-search@320, /admin/nl-search@390, /admin/nl-search@1440; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`

Text with a background image or gradient in its paint stack (div.table-wrap): ratio over the solid colours under it, worst 5.53.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (30 fields) | #8a8780 on #151719 `div>div>input` /admin/settings@320 | 5.01 | 4.5 | pass |
| Field boundary or fill vs surroundings (78) | border #7c7f7f / fill #151719 on #111315 `div>div>input` /admin/settings@320 | 4.61 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 130 | - | - |
| Outline vs adjacent background, worst | #d1ad55 2px solid on #111315 `div.admin-main>p.notice>a` /admin@320: 8.71 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 16 (by route@width); focusable itself 4; reachable only through focusable content 12; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.admin-main>section.section>div.table-wrap` /admin/player-links@320 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@320 (105 focusable), `div.admin-main>section.section>div.table-wrap` /admin/fixtures@320 (2 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (1 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (105 focusable), `div.admin-main>details.table-details>div.table-wrap` /admin/admins@320 (198 focusable), `div.admin-main>section.section>div.table-wrap` /admin/player-links@390 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@390 (105 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

## f3-adm-firefox (firefox 153.0, probe c24-c1, consent declined)

Routes: /admin, /admin/settings, /admin/player-links, /admin/audit, /admin/data-editor, /admin/fixtures, /admin/nl-search, /admin/admins. Errors: 0.

### classic, light (24 pages; widths 320/390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 6 | #715511 on #ddd2b5 (accent, focus) | 4.64 | 4.5 | pass | /admin/admins @320: `details.table-details>p>span.badge` "Super admin" |
| chrome | 6 | #61594f on #e8e3d8 (text-faint, text-faint) | 5.38 | 4.5 | pass | /admin @320: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 9 | #61594f on #ded8cc (text-faint, text-faint) | 4.85 | 4.5 | pass | /admin/settings @320: `ul>li>span` "⠿⠿" |
| link | 15 | #5e584f on #dbd7cc (text-muted, text-muted) | 4.91 | 4.5 | pass | /admin/data-editor @1440: `div.container>nav.site-nav>a` "AFLW" |
| note/meta | 4 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /admin/settings @320: `div.grid>label>span.muted` "Types out and backspaces sample queries " |
| row-hover:control | 1 | #211f1b on #d8d1c4 (text, text) | 10.84 | 4.5 | pass | /admin/player-links @1440: `tr>td.nowrap>button.btn.btn-secondary` "Resolve…" |
| row-hover:link | 4 | #715511 on #d8d1c4 (accent, focus) | 4.60 | 4.5 | pass | /admin/nl-search @1440: `tr>td.wide>a` "Unrecognised" |
| row-hover:note/meta | 1 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /admin @1440: `tbody>tr>td.nowrap.muted` "2026-12-24 01:04" |
| row-hover:table-cell | 4 | #6e5616 on #d8d1c4 | 4.60 | 4.5 | pass | /admin/nl-search @1440: `tr>td.num>span.badge.badge-warn` "285" |
| secondary-label | 4 | #5e584f on #d8d1c4 (text-muted, text-muted) | 4.64 | 4.5 | pass | /admin/settings @320: `div.grid>label>strong` "Typewriter" |
| table-cell | 2 | #715511 on #ddd2b5 (accent, focus) | 4.64 | 4.5 | pass | /admin/player-links @320: `td.wide>div>span.badge` "Award winner" |
| table-header | 2 | #cdc7bd on #e8e3d8 (text-faint, text-faint) alpha 0.2 | 1.31 | 4.5 | **FAIL** | /admin/nl-search @320: `button.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #cdc7bd (rgb(97, 89, 79), alpha 0.2) on #e8e3d8, 1.31 < 4.5, sizes 10; /admin/nl-search@320, /admin/nl-search@390, /admin/nl-search@1440; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`

Text with a background image or gradient in its paint stack (div.table-wrap): ratio over the solid colours under it, worst 5.35.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (30 fields) | #61594f on #f1ede4 `div>div>input` /admin/settings@320 | 5.89 | 4.5 | pass |
| Field boundary or fill vs surroundings (78) | border #797267 / fill #f1ede4 on #ded8cc `div>div>input` /admin/settings@320 | 3.35 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 134 | - | - |
| Outline vs adjacent background, worst | #715511 2px solid on #ded8cc `div.admin-main>p.notice>a` /admin@320: 4.92 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 16 (by route@width); focusable itself 4; reachable only through focusable content 12; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.admin-main>section.section>div.table-wrap` /admin/player-links@320 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@320 (105 focusable), `div.admin-main>section.section>div.table-wrap` /admin/fixtures@320 (2 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (1 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (105 focusable), `div.admin-main>details.table-details>div.table-wrap` /admin/admins@320 (180 focusable), `div.admin-main>section.section>div.table-wrap` /admin/player-links@390 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@390 (105 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

### classic, dark (24 pages; widths 320/390/1440)

| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |
|---|---|---|---|---|---|---|
| body | 6 | #d1ad55 on #272314 (accent, focus) | 7.35 | 4.5 | pass | /admin/admins @320: `details.table-details>p>span.badge` "Super admin" |
| chrome | 5 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin @320: `div.container>div.colophon>p` "AFLDB — Australian Football statistics, " |
| control | 10 | #8a8780 on #111315 (text-faint, text-faint) | 5.19 | 4.5 | pass | /admin/settings @320: `ul>li>span` "⠿⠿" |
| link | 13 | #8a8780 on #0a0b0b (text-faint, text-faint) | 5.50 | 4.5 | pass | /admin/player-links @320: `nav.tab-bar>a` "Players" |
| note/meta | 4 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/nl-search @320: `div.stat-strip>div.stat>div.note` "0" |
| row-hover:control | 1 | #e8e5de on #1d2023 (text, text) | 13.01 | 4.5 | pass | /admin/player-links @1440: `tr>td.nowrap>button.btn.btn-secondary` "Resolve…" |
| row-hover:link | 4 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /admin/data-editor @1440: `td.nowrap>div>a.muted` "↗" |
| row-hover:note/meta | 1 | #aaa69d on #1d2023 (text-muted, text-muted) | 6.74 | 4.5 | pass | /admin @1440: `tbody>tr>td.nowrap.muted` "2026-12-24 01:04" |
| row-hover:table-cell | 4 | #c9a447 on #1d2023 | 6.92 | 4.5 | pass | /admin/nl-search @1440: `tr>td.num>span.badge.badge-warn` "285" |
| secondary-label | 4 | #8a8780 on #090a0b (text-faint, text-faint) | 5.53 | 4.5 | pass | /admin/nl-search @320: `div.stat-strip>div.stat>div.label` "Searches" |
| table-cell | 2 | #d1ad55 on #272314 (accent, focus) | 7.35 | 4.5 | pass | /admin/player-links @320: `td.wide>div>span.badge` "Award winner" |
| table-header | 2 | #232322 on #090a0b (text-faint, text-faint) alpha 0.2 | 1.26 | 4.5 | **FAIL** | /admin/nl-search @320: `button.sort-control>span.sort-content>span.sort-indicator` "↕" |

Failing text pairs:

- table-header: #232322 (rgb(138, 135, 128), alpha 0.2) on #090a0b, 1.26 < 4.5, sizes 10; /admin/nl-search@320, /admin/nl-search@390, /admin/nl-search@1440; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`; `button.sort-control>span.sort-content>span.sort-indicator "↕"`

Text with a background image or gradient in its paint stack (div.table-wrap): ratio over the solid colours under it, worst 5.53.

| Fields | Worst | Ratio | Required | Result |
|---|---|---|---|---|
| Placeholder text (30 fields) | #8a8780 on #151719 `div>div>input` /admin/settings@320 | 5.01 | 4.5 | pass |
| Field boundary or fill vs surroundings (78) | border #7c7f7f / fill #151719 on #111315 `div>div>input` /admin/settings@320 | 4.61 | 3 | pass |

| Focus indicator | Value | Required | Result |
|---|---|---|---|
| Controls sampled (one per signature) | 134 | - | - |
| Outline vs adjacent background, worst | #d1ad55 2px solid on #111315 `div.admin-main>p.notice>a` /admin@320: 8.71 | 3 (SC 1.4.11) | pass |
| Outlines below 3:1 | 0 | 0 | pass |
| No outline (indicator by other means) | 0 | visible (SC 2.4.7) | see list |
| Outline width min / max | 2 / 2 px | 2.4.13 (AAA, note only): 2 px perimeter | note |

Horizontal scroll regions: 16 (by route@width); focusable itself 4; reachable only through focusable content 12; neither 0.
  Through content only (keyboard scroll depends on Tab reaching the far columns): `div.admin-main>section.section>div.table-wrap` /admin/player-links@320 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@320 (105 focusable), `div.admin-main>section.section>div.table-wrap` /admin/fixtures@320 (2 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (1 focusable), `div.admin-main>section.section>div.table-wrap` /admin/nl-search@320 (105 focusable), `div.admin-main>details.table-details>div.table-wrap` /admin/admins@320 (180 focusable), `div.admin-main>section.section>div.table-wrap` /admin/player-links@390 (101 focusable), `div.admin-main>section.section>div.table-wrap` /admin/data-editor@390 (105 focusable)

Reflow: pages with page-level horizontal scroll: 0 of 24.

Text spacing (1.4.12 override): pages with new clipping: 0 of 24.

:visited rules in the stylesheets: 0 (visited links keep the link colour; nothing to measure).

