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
