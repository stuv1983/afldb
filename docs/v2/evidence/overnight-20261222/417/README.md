<!-- DOC: AFLDB-ISSUE-417 evidence (overnight 22-23 Dec 2026, stream C): site design and settings save fixes -->

# AFLDB-ISSUE-417: site design form re-saves the stale selection

Branch `claude/on-417` from origin/main `4c39faa9`. Code at `6d241ce4` (fix and tests) and `851be64f` (the opt-in
browser spec). Linux host streamanator, Node v22.23.2.

## Root cause

React 19 resets a form's uncontrolled fields after every form action. The design radios used `defaultChecked` from
the server render (`selectedDesign`), and `saveSiteDesign` correctly revalidates nothing (repository rule S-6). So after
a successful save the radios went back to the previously stored design, the success notice stayed, and a second click
saved the old design again. That is the 22 Dec DEV sequence.

## Fix

- `saveSiteDesign` returns `selected`. Its read, write and audit row run in one transaction with the row locked.
- Saving the design that is already stored is a no-op: no write and no audit.
- A form whose `expected` value no longer matches the stored selection (another tab or another administrator) is
  refused with nothing written, and the stored selection is shown.
- These are unchanged: the readiness gate, the capability check (which runs first), no revalidation, and no activation.
- `SiteDesignSettings` takes its radios, its "Selected for the next release" line and the hidden `expected` value from
  `state.selected ?? selectedDesign`.
- `saveSiteSettings` writes and audits only the keys whose decoded value changed. An unchanged save writes, audits and
  revalidates nothing.

## Results

| Run | Result |
|---|---|
| `vitest run tests/admin-settings-actions.test.ts tests/auth.test.ts tests/site-design.test.ts` | 3 files, 750 passed, 0 failed, 0 skipped, exit 0 (`output/focused.txt`) |
| `npm run typecheck` | exit 0 (`output/typecheck.txt`) |
| `npm run lint:gate` | exit 0; ratchet holds at 338 errors in 43 files, existing debt only (`output/lint-gate.txt`) |
| `npm run build` (heavy.sh), production mode, design record classic | exit 0 |
| Playwright `site-design-save` (`tests/admin-nav/site-design-save.spec.ts`) | 4 passed (setup plus 3), exit 0 (`output/e2e.txt`) |

Workstation mutation checks: each of the following was applied on its own, run against the 37-test suite, then
restored, after which 37 of 37 pass.

| Mutation | Tests failed |
|---|---|
| The component default goes back to the server prop (the original bug) | 3 |
| The no-op is removed | 4 |
| The stale-tab guard is removed | 2 |
| The changed-keys filter is removed | 5 |

## Browser check (isolated production-mode build)

Setup:

- A disposable private cluster on 127.0.0.1:55650 with database `afldb_v2_c417e2e_test`, schema-only, 119 migrations,
  privileges applied.
- A synthetic super admin `e2e-417-super@example.invalid`, created there with `tools/admin/create-admin.ts`. Its
  password and TOTP secret are kept in 0600 files and never printed.
- The standalone server on 127.0.0.1:3650.

Safety: the spec refuses anything but a loopback URL and an isolated `afldb_v2_*_test` database. Its project exists only
with `AFLDB_E2E_ALLOW_DESIGN_SAVE=1`. Script: `scripts/e2e-417.sh`. Database-side results are in
`browser/site-design-save-evidence.json`.

1. **Design save.** Classic to Footy Record: the notice, the checked radio, the Selected line and `expected` all show
   Footy Record. The stored value is footy-record and one audit row was added. An unchanged second click shows
   "Footy Record is already the design selected for the next release. Nothing was changed.", the value stays
   footy-record, and no audit row is added (screenshot `02`). A double click back to Classic results in one change and
   one audit row. After a reload, Classic shows. The page recorded no errors.
2. **Stale tab.** Tab A saves Footy Record. Tab B, loaded earlier, picks Stats Desk and is refused with "The selection
   changed to Footy Record after this page was loaded ... Nothing was saved.". There is no success notice, tab B now
   shows Footy Record, the stored value is unchanged and no audit row is added (screenshot `03`).
3. **Settings save.**
   - After the rows are created, an unchanged save shows "Nothing changed. No settings were written.". All 15 rows keep
     the same value and `updated_at`, and no audit row is added.
   - Changing the theme alone shows "Saved. 1 setting was updated.". Only `site.frontend_theme` changes, the audit
     `detail.changed` is `["site.frontend_theme"]`, and the stored design is untouched.

Visual check (each screenshot in `browser/` was viewed):

| Check | Result |
|---|---|
| The Selected line matches the checked radio after a save (01) | PASS |
| The same after an unchanged second save (02) | PASS |
| After a stale-tab refusal, the error is shown and no success notice (03) | PASS |

Viewport: Desktop Chrome 1280x720. Element: the Site design section.

## Not covered here

- Every design is marked ready in this tree, so the "unready design is refused" case is covered by the unit and
  component tests only.
- The full DB-free suite was not run on this branch.
- The main settings form has no stale-tab guard. A stale tab can still re-save values another tab changed, but it no
  longer rewrites keys whose values match storage.

## Review fixes (stream RC review, 23 Dec 2026), commit `68208d21`

Each finding below was fixed. All results are from Linux, run on streamanator under Node v22.23.2 at rev `68208d21`.
The run outputs are in `output/review-fixes/`.

- **A-L1.** `saveSiteDesign` takes `pg_advisory_xact_lock` on a fixed key before it reads. Two concurrent first saves
  (no row yet) are therefore serialised, and the second is judged against the first one's row.
  - Tests: the lock comes first, then the read, then the write, all in one transaction. A first-ever save audits
    `previous: null`. A simulated concurrent first save is refused with nothing written.
- **A-L3.** The 15-key `FOR UPDATE` select now has `ORDER BY key`.
- **A-L2.**
  - The page keys `SiteDesignSettings` by the stored design.
  - The three refusals that read nothing now echo the earlier answer's `selected`, but only if it names a design.
  - Test: the earlier `selected` is kept through each refusal, and an invalid one is never echoed.
- **A-L5 (part).** `site-design-signout` now also depends on `site-design-save` when the opt-in flag is set.

Mutation checks on the workstation:

| Mutation | Tests failed |
|---|---|
| Lock removed | 3 |
| `ORDER BY` removed | 1 |
| Earlier `selected` no longer echoed | 1 |

Each mutation was restored afterwards, and all 41 tests passed again.

| Run | Result |
|---|---|
| `vitest run tests/admin-settings-actions.test.ts tests/auth.test.ts tests/site-design.test.ts` (heavy.sh) | 3 files, 754 passed, 0 failed, 0 skipped, exit 0 |
| `npm run typecheck` (heavy.sh) | exit 0 |
| `npm run lint:gate` (heavy.sh) | exit 0, ratchet 338 in 43 unchanged |

The browser check was not re-run at `68208d21`, because it needs another production build. The new checks are covered
by the unit tests above.
