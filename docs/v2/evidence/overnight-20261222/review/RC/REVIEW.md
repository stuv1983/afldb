# Stream RC review: ISSUE-417 (`claude/on-417`) and ISSUE-418 (`claude/on-418`)

Reviewer: independent, read-only. Base for both: origin/main `4c39faa9`.

| Change | Head reviewed | Verdict | CRIT | HIGH | MED | LOW | INFO |
|---|---|---|---|---|---|---|---|
| A. ISSUE-417 | `6b58275bc17d68b88b9af3deae05b23570a85266` | **MERGE** | 0 | 0 | 0 | 5 | 4 |
| B. ISSUE-418 | `bb64c991e3adffd6d5ce4660ca522a8442e16253` | **MERGE-WITH-FIXES** | 0 | 0 | 1 | 2 | 3 |

Method: I read the full source diffs, the helpers they call, the test diffs and the committed evidence. I ran no
tests and made no DEV or production contact; the test results quoted are the author's. I did not read the Next.js 16
docs: no finding below turns on Next behaviour. The form-reset reasoning rests on React 19 resetting uncontrolled
fields after a form action, which the author's real-browser evidence (`site-design-save-evidence.json`) confirms.

---

## A. ISSUE-417: verdict MERGE

All paths are in `D:\dev\afldb-on-417`.

### What I checked and found sound

- **Authorisation.** `requireCapability('site.settings')` is still the first statement of `saveSiteSettings`
  (`src/app/admin/settings/actions.ts:55`) and `saveSiteDesign` (`:229`), before any parse, read or write. Tests at
  `tests/admin-settings-actions.test.ts:332`, `:452` and `:470` assert a rejection reads, writes and audits nothing.
- **Stale guard on an existing row is race-safe.** The read is `SELECT … FOR UPDATE` (`actions.ts:245`) inside
  `authSql.begin`, with the compare, upsert and audit in the same transaction. A second transaction blocks on the row
  lock and re-reads the committed value under READ COMMITTED, so two tabs cannot both pass the guard. A double click
  lands on the no-op branch (`:253`).
- **Failed saves never show success.** Every refusal returns `error` only. A failed commit or a lock timeout (the
  pool's 5 s `statement_timeout`) rejects `begin`, so no state is returned.
- **Encoding (ISSUE-393).** The comparison is on `fromStore`-decoded values, the same decode the read path and
  `tools/build/resolve-site-design.ts` use. I looked for a way to skip a real change and found none: a skip needs
  the decoded stored value to equal, canonically, the value that would be written. Differently encoded but equal
  values (single-encoded rows, other key order) are judged unchanged; the unit test at `:293` covers this. The
  opposite error (a rewrite of an equal value) is possible only for a hand-seeded single-encoded string that parses
  as JSON, and is harmless. The real-PostgreSQL browser run shows "Nothing changed" on an unchanged second save, so
  the decode matches the real driver.
- **Audit.** No audit row for a no-op or a refusal. A real change is audited in the same transaction
  (`auditInTransaction`), so the write and its audit row commit together or not at all. This is stricter than the base.
- **Readiness, activation, revalidation.** The `SITE_DESIGN_READINESS` refusal is unchanged and still precedes the
  read. `saveSiteDesign` calls no `revalidatePath`. The written value format
  (`JSON.stringify(design)::jsonb`) is unchanged, so the resolver and deploy gate read what they read before.
  `saveSiteSettings` still never writes `site.frontend_design` (test at `:216`).
- **Tests discriminate.** The removed assertions were re-expressed against the in-memory store, none dropped. The new
  cases at `:484`–`:564` and `:636`–`:683` cannot pass on the base code (no `selected`, no `expected`, no no-op). The
  author's four mutation runs are consistent with that.

### Findings

**A-L1 (LOW) `src/app/admin/settings/actions.ts:245` — the stale guard does not hold when the row does not exist yet.**
- Scenario: `site.frontend_design` has no row (no migration seeds it; the evidence shows `startStored: null`, and
  production is likely in this state until its first save). Two admins post different designs at the same instant,
  both with `expected=classic`. `FOR UPDATE` on zero rows locks nothing, so both pass the guard. The second upsert
  waits on the unique key, then overwrites. Both audit rows say `previous: null`; the second should say the first's
  design and should have been refused.
- Fix: take a transaction-scoped advisory lock before the read, for example
  `await tx\`SELECT pg_advisory_xact_lock(hashtext(${'site_settings:' + SETTING_KEYS.frontendDesign}))\``.

**A-L2 (LOW) `src/app/admin/settings/SiteDesignSettings.tsx:86` — `state.selected ?? selectedDesign` can show a
selection that is not the stored one.**
- Scenario 1 (author-disclosed): tab 1 saves Footy Record; tab 2 saves Stats Desk; tab 1 then saves the main settings
  form, which revalidates. The fresh prop says Stats Desk but the older action state masks it, so the page reads
  "Selected for the next release: Footy Record".
- Scenario 2: after a successful save, a later answer without `selected` (the three validation refusals at
  `actions.ts:232`–`:241`) makes the form fall back to the stale first-render prop. This is reachable from the UI
  only if the stored design becomes unready, because then no radio is checked.
- In both cases the server guard refuses the next conflicting save, so nothing wrong is written. The risk is an
  operator reading the line before a release.
- Fix: in `src/app/admin/settings/page.tsx:55` render `<SiteDesignSettings key={settings.frontendDesign} …>` so a
  changed server prop discards old action state. For scenario 2, return
  `selected: isSiteDesign(_previous.selected) ? _previous.selected : undefined` with the validation errors.

**A-L3 (LOW) `src/app/admin/settings/actions.ts:133` — row locks are taken in no defined order.**
- Scenario: two concurrent `saveSiteSettings` calls lock up to 15 rows with `WHERE key = ANY(…) FOR UPDATE`. If the
  scan order differs between them, PostgreSQL can report a deadlock and one save fails with an unhandled error. The
  base code upserted in a fixed key order and could not deadlock. No wrong data results.
- Fix: add `ORDER BY key` to the locking select.

**A-L4 (LOW, largely pre-existing) `src/app/admin/settings/actions.ts:149` — `settings.saved` names the changed keys
but not their old values, and for some keys not the new value either.**
- Scenario: only `early_access.intro`, the question list or a placeholder list changes. The audit row is
  `changed: [that key]` plus a snapshot that never contained those values, so the trail says that it changed but not
  from what or to what.
- Fix (optional, could be its own Low issue): add `previous: Object.fromEntries(changedKeys.map(k => [k, stored.get(k) ?? null]))`
  to the detail.

**A-L5 (LOW, test only) `playwright.admin-nav.config.ts:129` and `tests/admin-nav/site-design-save.spec.ts:103`.**
- `site-design-signout` ends the shared admin session but does not list `site-design-save` in its `dependencies`, so
  a run of all projects with the opt-in flag can sign out mid-spec.
- The spec's isolation guard checks `AFLDB_TEST_DATABASE_URL`, which is the spec's own read connection. It does not
  prove the loopback server writes to that database. A loopback server pointed at a shared database would be written
  before the read-back assertion fails.
- Fix: add `'site-design-save'` to the signout dependencies when the flag is set. In `beforeAll`, compare a marker
  that only the isolated database holds (for example the synthetic admin's email shown on the page) before the first
  save.

**A-I1 (INFO)** The main settings form still has no stale-tab guard; a stale tab overwrites keys another tab
changed. Disclosed by the author; the audit row now at least names those keys.

**A-I2 (INFO)** An unchanged settings save no longer revalidates. Anyone who used "Save" to force a revalidation
loses that; this is the stated design.

**A-I3 (INFO) `actions.ts:247`** With an unknown stored value, the audit's `previous` records the parser fallback
(`classic`), not the stored bytes. Pre-existing.

**A-I4 (INFO)** A page loaded before this deploys posts no `expected` and is told to reload. Acceptable.

---

## B. ISSUE-418: verdict MERGE-WITH-FIXES

All paths are in `D:\dev\afldb-on-418`.

### What I checked and found sound

- **Not "change 1,622 to the observed number".** 1,622 stays pinned, now explicitly as the 1897–2025 measurement
  (`tests/python/ladder_identity_contract.py:112`–`:116`). The 1,640 total is not pinned in the script: it is derived
  and compared with the tracked contract coverage and the hash-bound manifest.
- **No assertion weakened.** The old exact two-way comparison survives unchanged over 1897–2025. The old
  "no pair outside 1897-2025" check is now "outside the declared span", with the span itself pinned to 1897–2025.
  Added: duplicate pairs, empty seasons, absences outside a label's span.
- **Derivation is from tracked inputs.** Expected clubs per season are `clubs.json` spans, with nested eras
  displacing their container, minus the label contract's reviewed absences. The independent oracle for 2026 onward
  is `clubs.json`; the manifest and coverage are cross-checks, not the source of the expectation. Over 1897–2025 the
  derivation must reproduce the label contract exactly, which validates the lineage logic against 129 measured seasons.
- **2026 and later are covered specifically.** A later season must hold exactly the lineage's identities, each under
  the label that identity carried in 2025, each resolving inside its era through the real `ClubResolver`, with no two
  labels on one identity. Missing season, extra season, duplicate row and total are separate checks.
- **Corruption controls are meaningful.** `corrupt418.py` re-hashes the manifest and re-binds the contract after
  each byte edit, so the hash check passes and the contract's own checks must catch the change. Eight of the 22 cases
  target 2026 or later (missing club, duplicate, missing season, new label, wrong relationship, silent rename,
  nested-era label, extra season). The committed output shows each failing on the intended check; B07 and B08 fail
  only on the new check.
- **Fail-closed for the future.** A new club in `clubs.json` (Tasmania) fails "every identity … has a reviewed label".

### Findings

**B-M1 (MED) `tests/fitzroy-acquisition.test.ts:392`–`:419` — with the witness bytes absent, the skipped
acquired-witness section is reported by vitest as a pass.**
- Scenario: on an ordinary checkout (bytes are git-ignored) the single case "passes … with or without the acquired
  witness bytes" goes green, and the run reports 24 passed, 0 skipped. That is the author's own bytes-absent result.
  Section 8, the only part that reads the real witness and the part ISSUE-418 is about, did not run, and nothing in
  the counts says so. The cycle rule and `docs/testing.md` (ISSUE-413 wording: "counted as blocked, never as passed")
  require the opposite. This is the same blind spot that hid the original failure.
- Fix: split the case in two.
  1. `it("bytes-free sections pass (1-7, 5b)")` keeps the status, no-FAIL and five `PASS  …` assertions.
  2. `it.skipIf(!bytesPresent)("[blocked: witness bytes not staged] acquired-witness section passes")` holds the four
     section 8 assertions and the "no SKIP line" assertion. Run the script once in a `beforeAll` or a module constant
     and share the result.
  With that, a bare checkout reports 24 passed and 1 skipped, and a staged checkout 25 passed.

**B-L1 (LOW) `tools/rebuild/fitzroy/ladder-source-labels.json:3` and `ladder_identity_contract.py:112` — the
`$scope` note contradicts itself and no forward path exists for a new label.**
- The note says the file "is never extended by hand" and also that a new club "needs a reviewed change here". The
  script pins the span to 1897–2025, 129 seasons, 1,622 pairs and 20 labels, so no edit to this file can admit a
  post-2025 label. When Tasmania enters, the contract fails (correctly) and the reviewer has no documented way through.
- Fix: reword `$scope` to say what the reviewed change is: re-measure the source to a new `last_season`, and update
  the span, pair-count and label-count pins in the same reviewed commit.

**B-L2 (LOW) `tests/fitzroy-acquisition.test.ts:408`–`:415` — the four bytes-present scenario strings are matched
without the `PASS  ` prefix.**
- The five bytes-free strings are matched as `PASS  <name>`; these four are bare `toContain`. The exit-status and
  no-FAIL assertions make this safe today. Fix: use the `PASS  ` prefix for consistency (three of the four are full
  check names; the "holds exactly" one needs the full generated name).

**B-I1 (INFO)** The DB-free suite now needs a Python interpreter for this case (via `resolveTestPython`). No extra
packages are needed: the script and `import_fitzroy_core` import only the standard library at module level.

**B-I2 (INFO) `ladder_identity_contract.py:253`** The boundary check ties contract coverage to `seasons.json`. When
2027 leaves `in_progress_seasons` before the ladder witness is re-acquired, the DB-free suite goes red until the
rollover completes. Existing cases at `tests/fitzroy-acquisition.test.ts:239`–`:241` already couple the same
documents, so this is not a new kind of coupling.

**B-I3 (INFO)** The full DB-free suite was not run on either branch (author-disclosed). Run it in merge validation;
for 418 run it both with and without the bytes staged.

---

## Not verified

- I executed nothing. Linux results, mutation results and the 22 corruption outcomes are taken from the committed
  evidence under `docs/v2/evidence/overnight-20261222/{417,418}/`.
- A-L3 is reasoned from PostgreSQL lock ordering, not reproduced.
