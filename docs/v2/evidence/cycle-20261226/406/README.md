# ISSUE-406 accessibility: cycle 26 Dec 2026 (c1226), stream 406

Owner instruction 26 Dec 2026, section 9. Base `95ccc05f`. Isolated production builds on streamanator only (private PostgreSQL 16 on
55950, loopback app ports 3830-3849). The stored design stays Classic; production, shared DEV and `afldb_test` were not contacted.

## 0. Visual Evidence declaration (CLAUDE.md section 15; committed before the code it covers)

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **G1** `/admin/player-links` "Resolve" dialog takes focus when it opens, keeps Tab inside, and gives focus back to its trigger when it closes | Nothing at rest. After a keyboard opening, the existing focus ring shows on the dialog's Close button instead of on the trigger behind it | 390, 1440 | The dialog just opened by keyboard, light and dark (synthetic admin) | The Classic "All sections" sheet (`SiteNav.tsx`), the same behaviour |
| **G2** the highlighted suggestion of the search box and of the admin player picker gets a 2 px inset outline in `--focus` | The option chosen with the arrow keys (or under the pointer) has an outline as well as its fill. Size and position unchanged | 390, 1440 | `/` with suggestions open and one highlighted, light and dark; the player picker on an admin page | The global `:focus-visible` ring (2 px `--focus`) |

**Amendment G3 (declared before any of its code was drafted; the undefined `--color-warn`, `--danger` and `--muted` tokens).**

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **G3a** "Yes, delete match" (`/admin/data-editor`) and "Yes, clear search telemetry" (`/admin/nl-search`) use the existing `btn btn-danger` filled style | Both set white text on `var(--color-warn)`, which no stylesheet defines, so the fill is dropped and white text falls on the page's paper. They become the filled red button `globals.css` already describes for this second click. Font size and padding unchanged | 390, 1440 | The confirmation step open, light and dark (synthetic admin; the final button is never pressed) | `.btn.btn-danger` |
| **G3b** two texts with a fixed fallback colour (`crimson`, `#666`) take the theme's `--loss` or `--text-muted` | The upload error on `/admin/content` and the "Clear" link beside the search on `/admin/player-links` follow light and dark | 390, 1440 | Those texts, light and dark | Other `--loss` and `.muted` text |

**Amendment G4 (declared before any of its code was drafted; found by the wider axe and semantics sweep of 101 pages on the base build).**

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **G4a** the count in the current draft category tab loses its 0.85 opacity | The small number is slightly lighter on the gold tab in light: 4.45:1 becomes 5.38:1 | 390, 1440 | `/draft/2025`, light and dark | The tab's own label, same colour |
| **G4b** `/records/after-the-siren` player names in the two player tables become 24 px high targets | The name line is about 6 px taller; the row grows by the same | 390, 1440 | The "Most attempts" and "Most goals" tables | SC 2.5.8 (24 px) |
| **G4c** the other-ledger link on `/admin/audit` is underlined | An underline under one link | 390, 1440 | The ledger switch, both tabs | `a:hover` |
| **G4d** heading cells of action columns stop being sort buttons | The arrow over a column of buttons, which sorted nothing and had no name, is gone | 390, 1440 | `/admin/access`, `/admin/admins` invites | Other columns that do not sort |
| **G4f** draft category tabs with no selections lose their 0.6 opacity and take `--text-faint` | They are links, and their text measures 2.48:1. It becomes at least 4.5:1; the "0" count still says the category is empty | 390, 1440 | `/draft/1990`, light and dark | The other tabs' counts |
| **G4e** tables in a sideways scroller that hold no control take focus: `/privacy`, `/players/compare`, `/aflw/players/*`, the club comparison by decade, and the admin detail, operations and health pages (amended before their code was drafted: the 390 px admin sweep found 12 pages) | Nothing at rest; a focus ring when reached by Tab. One more Tab stop per table | 390, 1440 | Those tables, focused | ISSUE-406 C5 (owner accepted) |

**Amendment G5 (declared before its code was drafted; found on this branch's own Classic build by the 320 px sweep).** G4d's hidden
"Status" heading made `/brownlow/[year]` scroll sideways as a page below about 441 px (SC 1.4.10): hidden text is absolutely
positioned, and `.table-wrap` did not contain it. `.table-wrap` gets `position: relative`. Target viewports 320, 390 and 1440;
`/brownlow/2025` returns to the base build's width; nothing else is meant to look different. Reference: the base build.

**Amendment G4b-SD (declared before its code was drafted; found by the Stats Desk sweep).** Stats Desk draws its own
after-the-siren tables and has the G4b fault: its player names there become 24 px high targets too. Viewports 390 and 1440; the
same two tables; the name line is about 3 px taller. Reference: G4b.

**Amendment G6 (declared before its code was drafted; found by the retail Firefox colour pass on Stats Desk).** The text boxes and
selects of Stats Desk's own forms (`.ds-p5-form`: `/match-search` and the two pickers of `/players/compare`) keep a 1 px edge
of 1.46:1 in light and 1.74 to 1.97:1 in dark (SC 1.4.11 asks 3:1). They take the edge Stats Desk's other fields already have (D2c): the
line is darker in light and lighter in dark; size and position unchanged. Viewports 390 and 1440, light and dark, those two pages.

**Amendment G7 (declared before its code was drafted; found by the 320 px admin sweep, present on the base build).** On
`/admin/operations/coleman` and `/admin/operations/awards` a long table or workflow name in the "Before you submit" list runs past
the page at 320 px, so the page scrolls sideways (377 and 344 px; SC 1.4.10). Values in `.audit-kv` lists break only where they
would otherwise overflow. Viewports 320 and 390 (one long name wraps); 1440 unchanged. Reference: `td.audit-wrap`, the same rule.

Not rendered, so no visual declaration is needed: `role="alert"` / `role="status"` on form results that lack them, `scope="col"` on
header cells that lack it.

## 1. What was used, and what was not

| Product | Version, where | Used for |
|---|---|---|
| **Retail Firefox (Mozilla's own release)** | 162.0.2, Windows 11, `Windows NT 10.0; Win64; rv:162.0`. Unpacked, not installed (this workstation has no installed Firefox): `firefox.exe` Authenticode Valid, Mozilla Corporation, SHA-256 `7ed19f3f8f3a35b52e849b16db172f15a2bae0b858cff7511db2143b0bf3122e`. Driven headless over WebDriver BiDi (`tools/retail-firefox-shim.cjs`) through an SSH tunnel to the isolated builds | 390 px and 1440 px: focus walk, colours, field and focus edges, zoom, sticky header, sideways tables, consent banner, menus, dialogs, sort, search suggestions, reduced motion |
| Chromium | 151.0.7922.34, Linux (Playwright) | Accessibility-tree and axe-core sweep of every route found, interaction, 640/320 px reflow, forced colours |
| Playwright Firefox | 153.0, Linux | The lane's `long-page-firefox` project only |
| NVDA, Safari | **Not present** on the workstation or the host; not installed | **Not run.** No result here is a screen-reader, Safari, iPhone or Android result |

**Every check here is automated. This is not a manual certification of WCAG conformance.** The two checks a person still has to do
(NVDA with Firefox; Safari on a real iPhone or Mac) are unchanged: `docs/v2/evidence/cycle-20261224b/406/README.md` section 4.2.

Zoom is the layout that 200 % and 400 % page zoom give a 1280 px window (640 px at ratio 2, 320 px at ratio 4); the browser's zoom
command was not driven. Reduced motion is Firefox's own preference; forced colours is Chromium's emulation, not a Windows contrast
theme.

## 2. Coverage

Routes come from a crawl of the site's own links (`tools/crawl.cjs`), not from guesses: 45 public and 56 admin pages. Last cycle's two
404 addresses were guesses; the pages are `/records/most-games` (not `/records/games`) and `/awards/coleman` (not
`/awards/coleman-medal`), and their sort headings were driven. Admin pages use the Classic shell in every design, so the full admin
sweep ran on Classic.

Not reached, so **not checked**: AFLW player, club, match and season pages (the rebuilt base has no AFLW data), `/beta*` (gate off),
`/search/qualifying-matches`, `/admin/invite/[token]`, `/admin/submissions/[id]`, `/admin/operations/awards/[id]`,
`/admin/fixtures/[season]/[fixtureKey]`.

## 3. Defects found and fixed

| Id | Defect (measured on the base build unless said) | Criterion | After |
|---|---|---|---|
| G1 | `/admin/player-links` "Resolve" dialog (`aria-modal`): focus stayed on the button behind it; 40 of 40 Tab stops and 10 of 10 Shift+Tab stops were outside; focus was not given back | 2.4.3, 4.1.2 | Focus on Close; 0 outside; Escape closes and focus returns (Chromium and retail Firefox, 390 and 1440) |
| G2 | The suggestion chosen with the arrow keys was shown by a fill of about 1.3:1 only | 1.4.11 | 2 px outline: Classic 4.60:1 light, 7.65:1 dark; Stats Desk 5.68 and 5.90:1 |
| G3a | "Yes, delete match" and "Yes, clear search telemetry": white on paper in light, 1.17:1 | 1.4.3 | 5.44:1 light, 6.54:1 dark |
| G3b | "Clear" link on `/admin/player-links` 4.49:1 light, 3.45:1 dark; upload error in a fixed `crimson` | 1.4.3 | Link 5.50 and 8.16:1; the error takes `--loss` (light `#9a3a2d`, dark `#d97a68`) |
| G4a | Count in the current draft tab 4.44:1 light | 1.4.3 | 5.45:1 |
| G4b | After-the-siren player names 18 px high just above linked notes (Classic, Stats Desk) | 2.5.8 | 24 px |
| G4c | The other-ledger link on `/admin/audit` told from its text by colour alone | 1.4.1 | Underlined |
| G4d | Action and status columns were unnamed sort buttons (`/admin/access`, invites, `/brownlow/[year]`) | 4.1.2 | Action columns are plain named headings; the Brownlow status sort has a name |
| G4e | Tables that scroll sideways and hold no control had no name, role or `tabindex` (axe `scrollable-region-focusable`: `/privacy`, 12 admin pages at 390 px). Chromium 151 and retail Firefox make such a scroller a Tab stop themselves, so no keyboard failure was seen in either; other browsers were not tested | 2.1.1 (axe), 4.1.2 | Named, focusable regions in every browser; also a Tab stop at widths where the table does not scroll |
| G4f | Empty draft category tabs 2.49:1 light, 3.54:1 dark (their "0": 2.46, 2.66) | 1.4.3 | 5.38 and 5.53:1 |
| G5 | **Made by this branch's G4d, found before review:** `/brownlow/[year]` 441 px wide at 320 px in Chromium (retail Firefox stayed at 320) | 1.4.10 | 320 px |
| G6 | Stats Desk `/match-search` fields and `/players/compare` pickers: edge 1.46:1 light, 1.74 to 1.97:1 dark | 1.4.11 | 3.70:1 light, 5.17 to 5.86:1 dark |
| G7 | `/admin/operations/coleman` 377 px and `/admin/operations/awards` 344 px wide at 320 px (Chromium; retail Firefox 374 and 336) | 1.4.10 | 320 px in both |
| names | `/admin/content` file inputs unnamed and four fields sharing one id; empty header cells, placeholder-only search fields, header cells without `scope` in admin | 4.1.2, 1.3.1, 3.3.2 | Named, unique, scoped |
| status | Admin form results (saved, failed) had no status or alert role | 4.1.3 | `role="status"` or `role="alert"`; the one-time password text itself is not announced. Not covered: the success message after clearing the search telemetry (`ClearTelemetryForm.tsx`), found by the review and left for a follow-up |

## 4. Checked, not defects

- Retail Firefox walks counted some stops as "covered". Regions taller than the screen show their top edge and ring. Linked names under
  the pinned column of the three designs were read before the page's own scroll had run: 100 ms after each key none is covered, and
  each one caught with no wait was clear when read again after 1.2 s (`tools/pin-settle.cjs`; four pages, both directions).
  After the walk ran past the end of the page, headless Firefox came back in without `:focus-visible`, so ring and reveal were both
  off (seen on `/coaches/[slug]`). That is likely an effect of having no browser toolbar, not proven; the walk now stops there.
- Recorded only, no WCAG A/AA failure: a heading level skipped (h1 to h3) on `/draft`, `/records` and two admin pages; tables named by the heading or
  region around them rather than a caption; some tables without row headers; two pagination landmarks with one name in admin; the
  draft table marks no column as sorted by default. Browser-drawn checkboxes, radios and file buttons were not measured.
- With the text spacing of SC 1.4.12 applied, the club list box on `/match-search` (a browser-drawn multiple select) becomes narrower than its
  longest names on three designs. Recorded, not changed: whether a name is cut there was not looked at by a person.
- Stats Desk, Footy Record and Club Archive have client-side sort headings only on some tables; the rest are not sortable by design.

## 5. Results on the final code (`2d8011e1`; later commits on the branch are records only)

All on streamanator unless said, four isolated production builds, each `rc=0`. Text output in `results/`.

| Check | Result | Exit |
|---|---|---|
| Full DB-free suite (`npm run test:unit`, Node 22) | 15,190 passed, 0 failed, 25 skipped; 220 files passed, 1 skipped | 0 |
| `npm run typecheck`; `npm run lint:gate` | clean; clean | 0; 0 |
| axe and accessibility-tree sweep, Chromium: 45 public pages in four designs, 56 admin pages (Classic), 390 and 1440 px, light and dark (20 sweeps, 944 page checks) | 0 WCAG A/AA violations. Base build: the violations in section 3 | 0 |
| Axe lane (`playwright.a11y.config.ts`, now with four more routes and a 320 px page-width check), one run per design | Classic 57, Stats Desk 57, Footy Record 57, Club Archive 57 passed; 0 failed, 0 skipped | 0 each |
| Page width at 640 and 320 px, every page above | 0 pages scroll sideways | 0 |
| Forced colours (emulated), 390 px | 2,390 Tab stops, all with an outline | 0 |
| Interaction, Chromium | Sort headings 107 of 107 (Classic), 9 of 9 in each other design; menus and disclosures all open, close on Escape and give focus back; dialogs 3 of 3 public, 5 of 5 with admin | 0 |
| Retail Firefox 162.0.2, Windows, first fix build (`05dba7ff`): 15 public pages per design and 9 admin pages | Zoom layouts 24 of 24 without sideways scroll; tables 5 of 5 scroll by keyboard; consent 4 of 4; sort 42 of 42 (Classic), 12 of 12 each other design; reduced motion: Classic dialogs 3 of 3. The only colour failure was G6 | 0 |
| Retail Firefox 162.0.2, final code: 7 public pages per design at 320, 390, 1440 px, and the declared states | No text, edge, focus or width failure; declared states as in section 3 | 0 |

**First run of the suite, on `6f66eb8b`: exit 1, 22 failed.** 20 failed because the checkout lacked the git-ignored source snapshots
(then staged; `test:preflight` READY). One was a 30 s timeout under load (`db-test-rebuild`); it passed in the full rerun, and a run
of that file alone was stopped before it finished. One was caused by this branch: the parity spec found the
season Brownlow table by its empty third heading, now named "Status"; the spec was updated and still requires the same values.

**Superseded expectations (recorded in the tests):** that heading; the `/admin/content` field id; two source contracts that now allow the
added attributes. The 11 new unit cases, and the one updated `/admin/content` case, fail on the base code (12 failed, 531 passed).

The upload error was seen in a browser with `role="alert"`. The other status and alert roles are checked in source only.

## 6. Captures (`shots/`, retail Firefox except G5, which is Chromium; before on the left of each pair)

`G1-G3-classic-390-*`, `G4-classic-390-*` (before and after), `G1-G4-classic-1440-*-after`, `G5-G7-320-before-after`,
`G6-G4b-stats-desk-390-` and `-1440-before-after`. Each image was looked at. They show public player names and a synthetic
administrator only. The 1440 px G4c state was measured, not kept as an image. `G3b-G4d-G4e-admin-390-` and
`-1440-before-after` (Chromium, `tools/pairs-admin.cjs`): the upload error made by choosing an invalid file, the access table's action
column, and a focused `/admin/db-health` table. At 1440 px in the "before" of G4e focus went to the next heading, as the table does not scroll there.
