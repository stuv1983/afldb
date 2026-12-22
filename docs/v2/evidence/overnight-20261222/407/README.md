# AFLDB-ISSUE-407: search suggestions list covering keyboard focus — verification evidence (overnight 22-23 Dec 2026, Stream F)

Branch `claude/on-407` from `origin/main` `4c39faa9`; fix commit `1dfa5c60` (`src/components/SearchBox.tsx`,
`tests/site-settings.test.ts`). Host `streamanator`, Node v22.23.2. Nothing touched shared DEV or production.

## How it was measured

- **Builds.** Isolated loopback production builds (`next build --webpack` + `prepare-standalone`, under the cycle's
  `heavy.sh` semaphore) of two trees: **base** = `git archive 4c39faa9`; **cand** = base plus the `claude/on-407` and
  `claude/on-420` diffs (420 touches only the design menus and the Club Archive trail; nothing on `/search`). Each was
  built with `AFLDB_SITE_DESIGN=classic` and served on 127.0.0.1:3630/3631 against a private PostgreSQL 16 cluster
  (127.0.0.1:55690) holding a seeded base built by `tools/db/rebuild-test.ts --target isolated` (91 checks).
- **The other three designs** were rendered through the product's own preview: a synthetic super admin created in the
  private database with `tools/admin/create-admin.ts` (password from a 0600 file, TOTP computed in the probe) signs in and
  presses that design's Preview button on `/admin/settings` (Draft Mode); the probe confirms the preview banner and the
  design root before measuring. Nothing was saved or activated.
- **Probe** (`tools/f-probe.cjs.txt`, Playwright from the workspace's own install; Chromium 151.0.7922.34, Firefox 153.0):
  cookie `afldb_consent=declined` (the ISSUE-406 probe's setting, so the consent banner is not in the way); viewport
  390x800 and 1440x800; page `/search?q=Marcus%20Bontempelli`. Forward (Tab) and reverse (Shift+Tab) walks: at each step a
  6x4 grid of `elementFromPoint` samples over the focus rect plus **`elementFromPoint` at the centre of the focus rect**
  (the brief's check), attributing any cover to the listbox or to fixed/sticky chrome. Walks stop when focus wraps; the
  cap is 30 steps (Firefox does not wrap inside the document, so its walks show 30). Combobox scenarios: type "Bontemp",
  Tab twice (the first Tab lands on the box's own Search button, the second leaves the box), ArrowDown x2, Escape,
  ArrowDown again, Enter; and a pointer click on the first suggestion.

## Result

`search-table.md` (from `tools/search-table.cjs.txt` over `results/*.json`). Columns: steps / wholly covered / partly
covered / centre covered (of which by the listbox).

| Design | Engine | Width | Before (base): list open on load; covered steps fwd | After (cand) |
|---|---|---|---|---|
| Classic | Chromium | 390 | open; 4 wholly, centre 4, all by the listbox | closed; 0 |
| Classic | Chromium | 1440 | open; 2 wholly + 1 partly, centre 3, all listbox | closed; 0 |
| Classic | Firefox | 390 | open; 4 wholly + 1 partly, centre 5, listbox | closed; 0 |
| Classic | Firefox | 1440 | open; 2 + 1, centre 3, listbox | closed; 0 |
| Footy Record | Chromium / Firefox | 390 | open; 3-4 wholly + 0-1 partly, centre 3-4, listbox | closed; 0 |
| Footy Record | Chromium / Firefox | 1440 | open; 2 partly, centre 1, listbox | closed; 0 |
| Stats Desk | Chromium / Firefox | 390 | open; 4 wholly + 2 partly, centre 5, listbox | closed; 0 |
| Stats Desk | Chromium / Firefox | 1440 | open; 2 wholly + 3 partly, centre 5, listbox | closed; 0 |
| Club Archive | Chromium / Firefox | 390 | open; 2-3 wholly + 1-2 partly, centre 3, listbox | closed; 0 |
| Club Archive | Chromium / Firefox | 1440 | open; 1 partly, centre 1, listbox | closed; 0 |

Reverse walks match the forward ones in every row. The covered controls were the ones laid out under the list: "Search
AFLW only →", the "Players" results summary, the results table and its first rows.

Combobox behaviour, every design, both engines, both widths:

| Scenario | Before | After |
|---|---|---|
| Type, then Tab out of the box | list stays open (`aria-expanded=true`), next control under it | list closes, `aria-expanded=false`, next control's centre visible |
| ArrowDown | first option active (`aria-activedescendant` = option id) | same |
| Escape | list closes **and the field is cleared** (`type=search` default), `aria-activedescendant` left pointing at a removed option | list closes, text kept ("Bontemp"), `aria-activedescendant` removed |
| ArrowDown after Escape | nothing (list stays closed) | list reopens, first option active |
| Enter on the active option | submitted the empty field: `/search?q=` | opens the option: `/players/marcus-bontempelli-9073` |
| Click the first suggestion | `/players/marcus-bontempelli-9073` | same (no blur-before-click loss) |

## Files

| Path | What |
|---|---|
| `search-table.md` | Every run and width, full columns. |
| `results/{base,cand}-{classic,fr,sd,ca}-search-{chromium,firefox}.json` | Raw probe output (per step coverage, the scenarios, the preview check). |
| `shots/` | Base and cand, Chromium for all four designs and Firefox for Classic: `*-onload` (list open on load before, closed after), `*-typed-tab2` (after two Tabs), and base `*-fwd-covered` (the first wholly covered step, the focus ring visible under the list). |
| `logs/unit-before-407.txt` | The new tests on the base source: 6 failed, 50 passed (exit 1). |
| `logs/unit-after-407.txt` | `tests/site-settings.test.ts` 56/56 (exit 0). |
| `logs/rel-407.txt` | `tests/site-settings.test.ts` + `tests/site-design.test.ts`: 545 passed, 0 skipped (exit 0). |
| `logs/typecheck-t407.txt`, `logs/lintgate-t407.txt` | `npm run typecheck` exit 0; `npm run lint:gate` PASSED (ratchet baseline 338 in 43), exit 0. |
| `tools/` | The probe, the serve/measure drivers and the summarisers, as run. |
