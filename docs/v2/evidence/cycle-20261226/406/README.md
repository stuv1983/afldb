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
| **G3b** three texts with a fixed fallback colour (`crimson`, `#b91c1c`, `#666`) take the theme's `--loss` or `--text-muted` | The upload error on `/admin/content`, the fixture lifecycle warning, and a small label on `/admin/player-links` follow light and dark | 390, 1440 | Those texts, light and dark | Other `--loss` and `.muted` text |

Not rendered, so no visual declaration is needed: `role="alert"` / `role="status"` on form results that lack them, `scope="col"` on
header cells that lack it.
