<!-- DOC: AFLDB-ISSUE-417 round 2 browser re-run (RC R2-I1, R2-I2): real advisory lock path and key remount -->

# AFLDB-ISSUE-417 round 2: browser re-run at the reviewed code

This is a re-run of the opt-in browser check. It runs against the review-fixed code (`68208d21`), which is unchanged at
`5ff1de99`, plus one added spec case. It covers two items from the RC round 2 review:

- **R2-I1:** the advisory lock had only been exercised against a mock. Here it runs against real PostgreSQL.
- **R2-I2:** the `key` remount had no automated test. The added spec case covers it.

## Setup

- **Code under test:** rev `0ba694cf`. That is `5ff1de99` plus the new spec case in `tests/admin-nav/site-design-save.spec.ts`.
- **Host:** streamanator, Node v22.23.2.
- **Build:** a production build via heavy.sh (`C:417-build`), exit 0.
- **Database:** a new disposable database, `afldb_v2_c417r2_test`, on the private cluster at 127.0.0.1:55650. It is
  schema-only, with 119 migrations and privileges applied.
- **Admin:** a fresh synthetic super admin, created in that database only.
- **Server:** the standalone server on 127.0.0.1:3650.
- **Script:** [`e2e-417-r2.sh`](e2e-417-r2.sh). Outputs are in `output/`; screenshots and JSON are in `browser/`.

## Results

| Check | Result |
|---|---|
| Database before the run | `{"designRows":0,"audit":[]}`: no `site.frontend_design` row, so the first save is a true first-ever save |
| `vitest run tests/admin-settings-actions.test.ts tests/auth.test.ts tests/site-design.test.ts` | 3 files, 754 passed, 0 failed, 0 skipped, exit 0 |
| `playwright test -c playwright.admin-nav.config.ts --project site-design-save` | 5 passed, 0 failed, 0 skipped (setup plus 4), exit 0 |
| Database after the run | 1 design row. `settings.design_selected` audit rows: 7. `settings.saved` audit rows: 4 |
| First `settings.design_selected` audit row | `{"previous":null,"selected":"footy-record","liveBuilt":"classic"}` |

The audit counts match the spec, case by case:

| Case | `settings.design_selected` | `settings.saved` |
|---|---|---|
| Save and double click | 2 | 0 |
| Stale tab | 2 | 0 |
| Key remount | 3 | 2 |
| Settings save (its first save was unchanged) | 0 | 2 |
| **Total** | **7** | **4** |

## What each case proved

1. **First-ever save, then a second save, then a double click.**
   - With no row stored (`startStored: null`), saving Footy Record goes through the advisory lock on real
     PostgreSQL. It writes the row and audits `previous: null`.
   - An unchanged second save writes nothing and adds no audit row ("…already the design selected…").
   - A double click back to Classic gives one change and one audit row.
   - After a reload, Classic shows. The page recorded no errors.
2. **Stale tab.**
   - Tab B, loaded before tab A saved, is refused with nothing written.
   - Tab B then switches to the stored design.
3. **Key remount (new case, R2-I2).**
   - Tab A saves Footy Record and shows it.
   - Tab B, loaded later, saves Stats Desk.
   - Tab A still shows its own answer, Footy Record.
   - Tab A then saves a settings change (the theme), which revalidates the page.
   - The design section then shows Stats Desk in all three places: the Selected line, the checked radio and
     `expected`.
   - The starting design and theme are then restored.
4. **Settings save.** An unchanged save writes nothing and adds no audit row. Changing only the theme writes one key
   and records `changed: ["site.frontend_theme"]`.

## Visual check (Desktop Chrome 1280x720, the Site design section; each screenshot viewed)

| Screenshot | Check | Result |
|---|---|---|
| `01` | After the first-ever save: Selected line and checked radio are both Footy Record; success notice shown | PASS |
| `02` | After the unchanged second save: "already the design selected" notice; Footy Record still checked | PASS |
| `03` | Stale tab: refusal shown, no success notice; Footy Record checked and selected | PASS |
| `04` | After the settings save in tab A: Selected line and checked radio are both Stats Desk (the design stored by tab B); the earlier notice is gone because the section was remounted; the page is in the temporarily switched theme | PASS |

## Cleanup

- The server was stopped; nothing is listening on 3650.
- The cluster was stopped; nothing is listening on 55650. Its data directory remains in stream C's workspace.
- The Linux clone's `git status` was empty.
