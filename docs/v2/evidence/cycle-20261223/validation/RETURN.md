# Stream V return: consolidated final validation of `claude/c23-integ` (COMPLETE)

Updated 23 Dec 2026 17:20 AEDT (06:20Z). Candidate `570c90cc23c6686b668acface1d8c20ac2a8e6ac`, tree
`f3f013a9f06a93852e84202f77388ced9fbb4f40` = origin/main `386a89b5` + `claude/c23-406` @`15b6497d` + `claude/c23-421`
@`c68b4591`. No new integration SHA was sent during the run, so every row below is on `570c90cc`.

## 1. Findings

**The candidate passes its full documented validation. No candidate defect was found.** Every failure and skip is
by design, declared, or (for the repo E2E suite) identical on the cycle base build against the same database.

- DB-free: with the source root, 14,795 / 0 / 22; without it, 14,793 / 0 / 24. Both runs have 221 files. The skips
  match testing.md §9 file by file.
- Integration, per-file:
  - tier P copy: 105 files, 3,851 / 0 / 84. Exit 1 comes only from the by-design Coleman refusal.
  - seeded copy: 3,848 / 3 / 84. The 3 failures are G-a, G-b and N7, by design without tier P. Exit 1 also includes
    the Coleman refusal.
  - The seeded passes plus the 3 by-design failures equal the tier P passes exactly. Skip titles are identical in both
    runs, and the per-file counts are the documented 84 (testing.md §6, after ISSUE-416).
- Every dedicated profile is VERIFIED. Phase B passed 11/11. Release-gates alone gave 87 / 0 / 0.
- The `club-comparison` warm-median ceiling passed in both integration runs. The ISSUE-422 JIT-plan gate passed. The
  host load average was 1-4 during the integration runs, except for about one minute at 15 during the E2E run.
- **Migration 120:**
  - The seeded rebuild through the migration runner passed (`AFLDB-FINAL-VALIDATION PASSED: 91 checks`).
  - The ledger has 120 rows, ending at `120_data_issue_adjudications.sql`.
  - `data_issue_adjudications` is present with 0 rows and both triggers.
  - db-promotion-receipts passed 7/7 on a base migrated at head.
- **ISSUE-421 gates**, read-only, on the rebuilt template, the bridged base and the overlay:
  - The replay gate PASSes with 0 pending.
  - The unledgered-resolutions gate PASSes with 0. On the rebuilt template the 3,516 backlog rows are open. On the
    bridged base they are resolved by the writer, so they are correctly not counted.
  - The CLI's `--phase adjudications` and `--phase pre-cutover` refuse isolated database names before any contact,
    which is by design. So the gates were proven through the exported gate functions, over the checker's own
    read-only session (stream P's method).
- Every new negative case exists and passes (section 4.4): 421 no-transfer, fingerprint/changed-evidence and race
  cases, the migration 120 append-only and reopen triggers, the 422 per-row-form gate, 51 ISSUE-414 refusals, and the
  406 sticky/fixed-ancestor case.
- **Production build:** the default design resolves `{"design":"classic","source":"db"}` on a fresh disposable copy
  with 0 stored design rows. Every key route answers as expected (section 4.5). The server log has 0 error lines.
- **Browser:**
  - The ISSUE-407 fix holds in Firefox 153 and Chromium 151 at 390 and 1440 px. The suggestions list is closed on
    load. It stays open only while focus is inside the search component, and never covers the focused control. It
    closes as soon as focus leaves the component.
  - Admin Tab walks (ISSUE-406), signed in as a synthetic admin, over 4 routes × 2 widths × 2 engines × 2 directions
    found 0 covered and 0 partly covered steps.
  - Public Tab walks: 1 partly covered step, Firefox 390 `/seasons/2026` (25% under the public `.tab-bar`). This is
    the known ISSUE-406 residual (2), Firefox on public Classic pages, recorded by stream O. It is not new.
- **The repo E2E suite (`tests/e2e`, desktop + mobile) is not a valid gate on an isolated seeded build.**
  - Candidate: 163 / 24 / 3. Cycle base `8aaf8be0`, same database: 162 / 25 / 3.
  - The candidate's 24 failures are a strict subset of the base's 25, with identical titles. The base's extra failure
    is a 5 s URL timeout in the era explorer, desktop only, under load.
  - Causes: the suite pins production identities and counts, which the rebuild numbers differently (for example
    `scott-pendlebury-4182` is `-11797` here, id 4182 is Eric Watson, and the suite expects "117 players" where there
    are 120). Grid Solver is admin-only in a fresh database (DEV made it public by setting). There are two locator or
    content dependencies (records "Most Games" matches 3 cards; the 2026 provisional notice). The suite is meant for
    "the matching dataset" (issues.md ISSUE-144 Stage 10).
- No axe/accessibility suite exists in the repo: there is no `axe-core` dependency and no axe spec. The accessibility
  checks are the keyboard focus walks and the ISSUE-407/406 probes above. **Accessibility is therefore NOT verified by
  axe**: it was not run, not passed.
- ISSUE-418 probe: `tests/python/ladder_identity_contract.py` gives 132 PASS / 0 FAIL, exit 0. It failed on CAND-M
  overnight; that is now resolved on main.
- INFO:
  - The tier P fingerprint is `c39bd74a…6745`. It differs from earlier cycles because this is an independent
    rebuild; testing.md promises equal digests only for builds from one base. The preflight signature is
    READY (64/8/64).
  - The build prints Next's existing Edge-runtime `process.cwd` warning, the same on the base build.

## 2. Changes made
None to any repository or branch. `D:\dev\afldb-c23-integ` was read-only: one `git bundle create` to
`D:\tmp\cycle-20261223\returns\V\integ.bundle`. All three Linux clones (`src`, `app`, `base`) ended with
`git status --porcelain` = 0.

## 3. Commits
None. The evidence is under `D:\tmp\cycle-20261223\returns\V\evidence\` for the coordinator to commit.

## 4. Tests executed
Every run: host streamanator, Node v22.23.2, npm 10.9.8, Python 3.12.3 + psycopg 3.3.4, PostgreSQL 16.16, revision
`570c90cc`. The one exception is E2E row 4.6b, which ran on `8aaf8be0` as a control. Commands are the candidate's
own, per `docs/testing.md` at the candidate. Heavy jobs went through `heavy.sh V:<label>`.

### 4.1 DB-free gates

| Run | Command | Passed / failed / skipped | Exit | Time |
|---|---|---|---|---|
| Preflight; with the ISSUE-413 root | `npm run test:preflight` | READY (1 WARN: no test DB); READY | 0 / 0 | 2 s |
| Typecheck | `npm run typecheck` | clean | 0 | 148 s |
| Lint gate | `npm run lint:gate` | PASSED; ratchet 338 errors / 43 files = baseline (existing debt) | 0 | 142 s |
| Ledger suites | vitest `gap029-ops` `gap029-assembly` `deploy-release` `migration-checksum` | 235 / 0 / 0 | 0 | 38 s |
| **DB-free, root set** | `vitest run --exclude "tests/integration/**"` + `AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT` | **14,795 / 0 / 22** (221 files) | 0 | 853 s |
| **DB-free, no root** | `npm run test:unit` | **14,793 / 0 / 24** (221 files) | 0 | 821 s |
| Ladder label contract (ISSUE-418 probe) | `.venv/bin/python tests/python/ladder_identity_contract.py` | 132 PASS / 0 FAIL | 0 | <1 s |

**DB-free skips, compared file by file with testing.md §9:**
- `special-records-replay-parity`: 19.
- `fitzroy-core-import` alias: 1.
- `db-test-rebuild` `[requires a non-22 Node …]`: 1.
- `external-grids-import` `[requires AFLDB_LEGACY_SQLITE …]`: 1.
- `v2-brownlow-production-correction` B1, B2 `[blocked: … AFLDB-ISSUE-413]`: 2, counted as BLOCKED and not as passes.
  They ran and passed when the root was set, which is why that run shows 22 skips.

The file count is 221, one more than §6's 220, from a cycle addition. testing.md's §6 figures are older, unmeasured
estimates.

### 4.2 Bases, rebuild, migration 120, ISSUE-421 gates

| Step | Result |
|---|---|
| Cluster | `tools/v2/isolated-pg.ts` init/start/roles on 127.0.0.1:55772 (V/pg); every DSN came from `isolated-pg run` |
| Seeded rebuild | `rebuild-test.ts --target isolated` on `afldb_v2_rb_vc23_test`: rc 0, 876 s, **AFLDB-FINAL-VALIDATION PASSED: 91 checks**; migration ledger 120 rows, last `120_data_issue_adjudications.sql` |
| Bridged base | `export_person_bridge.py`, `import_draftguru.py --label annual-html-20260826`, then ANALYZE: rc 0 (`afldb_v2_vc23base_test`) |
| Tier P overlay | `rebuild-tier-p.ts` dry run, then apply: "64 written and verified", "8 written", fingerprint `c39bd74a…6745`; `--expect-base tier-p` READY (64/8/64) |
| Schema-only | create + `migrate.ts --target test` + `privileges.ts --target test`: rc 0 |
| 421 gates (`scripts/gates421.mts`, read-only session) on rb / base / overlay | replay PASS, pending 0; unledgered PASS, 0; 0 ledger rows; triggers `data_issue_adjudications_append_only` and `data_issue_adjudications_reopen_supersedes_acceptance`; `data_issues`: rb has 3,516 open backlog rows and 2 open `dob_conflict`; base and overlay have 3,516 resolved (writer) and 2 open |
| CLI `--phase adjudications --database afldb_v2_vc23base_test` | rc 1 `REFUSED: Phase 'adjudications' inspects 'afldb_prod' only (--environment prod)` (by design, no DB contact) |
| CLI `--environment dev --phase pre-cutover …` | rc 1 `REFUSED: Phase 'pre-cutover' inspects 'afldb_dev' only (--environment dev)` (by design) |

The first `gates421` attempt returned rc 1 because my script, outside the checkout, could not resolve `postgres`. I
fixed the script and re-ran it (`-r2` logs). This was a script error, not a product problem.

### 4.3 Integration and dedicated suites

| # | Run | Passed / failed / skipped | Exit | Time |
|---|---|---|---|---|
| 1 | Integration list per-file on a copy of the tier P overlay (testing.md §5 command) | **3,851 / 0 / 84** (105 files) | 1: only the by-design `v2-coleman-publication` refusal ("1 Coleman 2001 row(s) already exist") | 3,256 s |
| 2 | Same on a copy of the seeded base (`--expect-base seeded` READY) | **3,848 / 3 / 84**: G-a, G-b, N7 (tier P absent; G-a names `anzac-playedin-1`, …) | 1 (the same + Coleman) | 3,260 s |
| 3 | `release-gates` alone, shared mode, fresh seeded copy | 87 / 0 / 0 | 0 | 7 s |
| 4 | OD-5 `--profile od5` (`afldb_v2_rb_vc23od5_test`) | 74 / 0 / 0, VERIFIED | 0 | 54 s |
| 5 | `brownlow-pending-populated` (`AFLDB_POPULATED_REHEARSAL_STATE=1`) | 4 / 0 / 0, VERIFIED | 0 | 7 s |
| 6 | Gridley `--profile gridley-tierp` | 1,223 / 0 / 0, VERIFIED (G-a, G-b, N7 passed) | 0 | 355 s |
| 7 | Brownlow policy strict `-2025` (root) | 8 / 0 / 0, VERIFIED | 0 | 2,313 s |
| 8 | Brownlow eligibility strict `-2025` (root) | 3 / 0 / 0, VERIFIED | 0 | 165 s |
| 9 | Brownlow policy, no root | 5 / 0 / 3, exactly the declared ISSUE-413 S3, S5, S7, VERIFIED | 0 | 1,171 s |
| 10 | Brownlow eligibility, no root | 1 / 0 / 2, exactly the declared T1, T3, VERIFIED | 0 | 151 s |
| 11 | Coleman on schema-only (`--min-passed 28`) | 28 / 0 / 0, VERIFIED | 0 | 10 s |
| 11n | Coleman on the populated base (negative control) | 0 / 0 / 28, NOT VERIFIED (correct: `beforeAll` refusal) | 1 | 7 s |
| 12 | `import-role-match-lock` (rb copy, import DSN inside the child) | 1 / 0 / 0, VERIFIED | 0 | 2 s |
| 13 | `db-promotion-receipts` (ISSUE-322 recipe, base migrated at head = 120) | 7 / 0 / 0, VERIFIED | 0 | 5 s |
| 14 | `isolated-populated-lifecycle` (fresh migrated rb, `load_reference_data.py` all groups) | 17 / 0 / 0, VERIFIED | 0 | 26 s |
| 15 | ISSUE-265 Phase B `run-issue265-phase-b.sh --port 55773 --checkout V/src --remove` | 11 / 0 / 0; "PASS (11/11, cluster stopped, port free)"; retainedBatches 14/14, residue {}, fingerprintsEqual true, teardownProblems 0 | 0 | 347 s |

**Integration skips (rows 1 and 2, identical titles), with where each runs instead:**

| Skips | Suite | Runs instead |
|---|---|---|
| 28 | Coleman | row 11 |
| 17 | lifecycle | row 14 |
| 7 | receipts | row 13 |
| 1 | match-lock | row 12 |
| 4 | bpop | row 5 |
| 1 | OD-5 | row 4 |
| 11 | Phase B | row 15 |
| 8 + 3 | Brownlow | rows 7 and 8 |
| 1 + 1 | Gridley oracles | opt-in |
| 1 | special-records complement | by construction |
| 1 | data-editor D-257-9 | runtime skip |

That is 84 in total, equal to testing.md §6 after ISSUE-416 and to §9.

**Not run, and why:**
- The release/rollback lifecycle harness on a production dump. It needs a production dump; production contact and data
  are out of scope this cycle.
- `club-comparison-route` and the NL stress/UI corpora. testing.md does not list them as gates, and NL stress uses the
  configured application database.
- `tests/admin-nav` site-design preview/capture/save specs. These are ISSUE-388 capture instruments with their own
  evidence contract. The save spec writes designs, and saving designs was not in my brief. The admin keyboard walk
  below covers ISSUE-406.

### 4.4 Negative regression cases (from the JSON reports, `evidence/reports/negatives.txt`; all PASSED)

- **421 / 419:**
  - DB-free:
    - "refuses a birth-date acceptance for a player with no durable identity, or an ambiguous one, writing nothing" is
      the no-transfer case.
    - "the replay CLI refuses a wrong database and bounds its lock waits; the replay re-reads each head under the
      subject lock".
    - `db-promotion-check`: "refuses at --phase adjudications while an acceptance awaits the replay…", "the
      adjudications phase is live-database only…", "refuses unledgered human resolutions at pre-cutover unless the
      owner's exact count is acknowledged", "the residual SQL counts human resolutions only…".
    - `gap029-ops`: "refuses a stray, renamed, gapped or repeated migration file … at 120" and "a future migration …
      (simulated 121)".
  - Integration (tier P run):
    - `draftguru-import` "keeps an administrator acceptance through an unchanged re-import and reopens on changed
      games (AFLDB-ISSUE-419)" holds the MED-1 race (`superseded`) and `evidence_changed`.
    - `dob-enrichment-issues` "accepts through the admin path, survives an unchanged re-run, refiles a changed
      assertion, never writes the date" covers fingerprint and changed evidence.
    - `privileges` "appends data_issues adjudications and can never rewrite or delete one (migration 120)" and
      "refuses UPDATE and DELETE … even to the owner, and a reopen of a non-acceptance (migration 120)".
    - `release-gates` "admits an acceptance recorded through the admin path, for both writers".
- **422:** `club-comparison` "keeps the accepted Brownlow reader planned below the JIT threshold (load-independent)"
  (per-row-form control inside it). The warm-median ceiling test also passed in both integration runs.
- **414:** 51 `AFLDB-ISSUE-414: …` tests in `db-test-rebuild`, including "the native crypto binding lookup fails
  closed…" (N-1) and the OpenSSL-engine refusals.
- **406:** `site-design` "ISSUE-406 G-1: revealEdgesPastFixedBars clears a fixed bar over the top or bottom edge …;
  not a tall region, a clear box or a box inside the bar" (contains the RO-01 sticky/fixed-ancestor rail and tray
  case), plus the G-2 and G-1/G-2 scope tests.

### 4.5 Production build and route smoke
- `npm run build` in a separate clone (`V/app`, `npm ci` rc 0), under `isolated-pg run afldb_v2_vc23app_test`. That
  database is a fresh copy of the seeded base with 0 `site.frontend_design` rows, and `AFLDB_SITE_DESIGN` was not
  set.
- `resolve-site-design --check` gave `{"design":"classic","source":"db"}`.
- Build: rc 0, 297 s, 1,520 static pages. Record `{"design":"classic","source":"db"}`, BUILD_ID
  `jkeG0dVCCFQNwEcVUKM43`.
- Server: `.next/standalone/server.js` on 127.0.0.1:3672, health 200.
- Smoke (`curl`):

| Route | Result |
|---|---|
| `/` | 200 |
| `/api/health` | 200 |
| `/seasons` | 200 |
| `/seasons/2026` | 200 |
| `/seasons/2027` | 200 |
| `/seasons/2026/fixtures` | 200 |
| `/seasons/2027/fixtures` | 200 |
| `/players/scott-pendlebury-11797` | 200 |
| `/players/haydn-bunton-1466` | 308 → `/players/bill-henderson-1466` (canonical-slug redirect; id 1466 is another player in a rebuild) |
| `/clubs/footscray` | 200 |
| `/clubs/fitzroy` | 200 |
| `/search?q=` | 200 |
| `/search?q=Bontempelli` | 200 |
| `/records` | 200 |
| `/admin` | 307 → `/admin/login` |
| `/admin/login` | 200 |
| unknown path | 404 |

  The server log has 0 error lines.

### 4.6 Browser and accessibility (Playwright 1.62.1; Chromium 151.0.7922.34, Firefox 153.0; consent declined up front)

| Run | Result |
|---|---|
| a. Repo E2E `npx playwright test --config playwright.config.ts`, `AFLDB_E2E_BASE_URL=http://127.0.0.1:3672` | 163 passed / **24 failed** / 3 skipped, exit 1 (59 s) |
| b. Control: same suite on a build of `8aaf8be0` (cycle base), same DB, port 3673 | 162 / 25 / 3, exit 1 (62 s). Candidate failures ⊂ base failures, titles identical; the base's extra failure is the era-explorer URL timeout (desktop, under load) |
| c. ISSUE-407 `/search?q=Smith` probe, both engines, 390 and 1440 (`scripts/v-probe.cjs --mode search`) | list closed on load; typed "Smi" gives 8 options; forward and reverse walks 30 steps each with **0 covered, 0 partly covered, 0 under the listbox**; Escape closes; Enter and click navigate to the option |
| d. ISSUE-407 tab-out (`scripts/tabout407.cjs`), both engines, both widths | input → Search button → list (all inside the component, list open, centre not under the list) → "Search AFLW only" (left the component): **list closed**, in all 4 runs |
| e. Admin keyboard walk, ISSUE-406 (`--mode admin`, synthetic super admin) | `/admin`, `/admin/settings`, `/admin/player-links/discrepancies`, `/admin/audit`, 390 and 1440, Tab and Shift+Tab, both engines: **0 covered and 0 partly covered steps**. Firefox: 1 table-region tab stop with its centre off screen at 390 (discrepancies), and 1 rail focus-ring clip at 1440 (the known Firefox residuals in stream O's return) |
| f. Public keyboard walk (`--mode walk`) | `/`, `/seasons/2026`, `/clubs/footscray`, both widths, both engines: 0 covered. 1 partly covered step: Firefox 390 `/seasons/2026` `summary` "Ladder after Round 4", 25% under `nav.tab-bar(fixed)`, centre visible. This is the known ISSUE-406 residual (2) on public Classic. Some tab stops are horizontally scrolled table cells whose centre is off screen (public scope; G-2 is admin-only by design) |
| Axe | **not run: the repo has no axe suite** |

**E2E failure classification.** The same failures appear on desktop and mobile, and each also fails on the base.

| Failure | Cause |
|---|---|
| Grid Solver | h1 is "Administrator sign-in": the audience is admin-only in a fresh DB |
| home → search → player; stale slug ×2; seo Person data | pinned prod ids (`-4182`, `-3702`) |
| player search ×2 | "117 players" pinned; 120 here |
| records → category | strict-mode: "Most Games" matches 3 cards |
| unfinished season notice | not found on `/seasons/2026` |
| merged club | 1 "University" link where the suite expects 0 |
| a wide table scrolls (responsive-nav) | click timeout on "Goals" |
| Brownlow 180 | pinned id |

## 5. Blockers and owner decisions
- No blocker for the candidate from this validation.
- No owner decision is requested. Optionally, the coordinator may note in the cycle record that `tests/e2e` is valid
  only against the matching dataset (DEV/production identities). On an isolated seeded build it gives about 24
  data-pinned failures on any revision. I am not proposing a new issue: this is known context, ISSUE-144 Stage 10.

## 6. Evidence locations
- Windows: `D:\tmp\cycle-20261223\returns\V\evidence\`:
  - step logs `setup.txt`, `dbchain.txt`, `nodb.txt`, `main.txt`, `ui.txt`, `ui-base.txt`;
  - `reports/*.summary.txt` (totals, failures and every skip title per file) and `reports/negatives.txt`;
  - `probes/*.json`, `probes/tabout407.jsonl`;
  - `e2e/`;
  - `logs/` (gates JSON, CLI refusals, E2E lists, preflights, ladder contract).
- Also in the return dir: `afldb-vc23-phaseb-20261223\phase-b.json` and every host script under `scripts\`.
- Suggested commit path for the coordinator: `docs/v2/evidence/cycle-20261223/validation/`.
- Raw logs, full vitest JSON reports and screenshots are on streamanator under
  `/mnt/ssd/afldb-cycle-20261223/M/V/evidence/` (`logs/`, `reports/*.json`, `shots/`).

## 7. Resources created (all by stream V this cycle)

| Resource | State | Needed? |
|---|---|---|
| `D:\tmp\cycle-20261223\returns\V\` (RETURN, LEDGER-PROPOSAL, `scripts\`, `evidence\`, `afldb-vc23-phaseb-20261223\phase-b.json`, `integ.bundle` 379 MB, sha256 `806e15fd…ac7b`) | files | the bundle can be deleted after the review |
| `/mnt/ssd/afldb-cycle-20261223/M/V/` (14 GB) | kept, nothing running | delete the directory by literal path when the coordinator no longer needs a delta re-run |

Contents of `/mnt/ssd/afldb-cycle-20261223/M/V/`:
- `src`: test checkout, clean at `570c90cc`, with the staged snapshot copies, `.venv` and `node_modules`.
- `app`: build clone at `570c90cc` with `.next`.
- `base`: control build clone at `8aaf8be0`.
- `pg`: cluster data.
- `in/integ.bundle`.
- `bridge/`, `tierp/`, `capture-root/`, `lc-capture/`, `pw-browsers/` (chromium-1234, firefox-1538).
- `admin-cred/` (synthetic admin, mode 0600 files, valid only in the disposable app DB).
- `session.secret` (0600).
- `afldb-vc23-phaseb-20261223/`: the runner removed its cluster; logs and JSON remain.
- `evidence/`, `scripts/`.

| Resource | State | Needed? |
|---|---|---|
| Isolated cluster `V/pg`, 127.0.0.1:55772. Databases: `afldb_v2_rb_vc23_test`, `afldb_v2_vc23base_test`, `afldb_v2_rb_vc23p_overlay_test`, `afldb_v2_vc23schema_test`, `afldb_v2_vc23app_test` (holds the synthetic admin and probe telemetry), `afldb_v2_rb_vc23lc_test` | **STOPPED** (`IR stop`); no listener on 55770-55789 | restart with `IR start` for a delta re-run |
| Phase B cluster, port 55773 | stopped and removed by its runner; port free | no |
| App servers 3672 (candidate) and 3673 (base) | stopped; no listener on 3670-3679 | no |
| Per-file, dedicated and i322 databases | dropped by their tools or scripts | no |
| Processes | none running | no |

Not touched: production, `afldb_dev`, shared `afldb_test`, DEV services, CAND-M, ISSUE-331/350 material, the withheld
2025 inputs, `.codex/`, and `D:\dev\afldb-issue-388` (no Playwright MCP used).

## 8. LEDGER-PROPOSAL.md
Present. It holds a validation evidence paragraph for the cycle record and the ISSUE-421/422/414/406/407 entries.
There is no new issue and no CHANGELOG entry.
