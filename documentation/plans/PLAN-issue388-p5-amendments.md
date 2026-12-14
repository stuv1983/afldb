<!-- DOC | Binding launch review amendments for AFLDB-ISSUE-388 phase P5 execution plan section 15 -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->
# AFLDB-ISSUE-388 P5 execution plan, section 15: launch review amendments (S0, 12 Dec 2026)

Section 15 of `PLAN-issue388-p5-execution.md`, split out under the 500-line ceiling. **Binding over any earlier section of the
execution plan it contradicts.** Subsection numbers (15.1-15.11) are kept so every reference to "plan 15.x" resolves here.

Review `documentation/plans/PLAN-issue388-site-designs-REVIEW-p5.md`: **PASS-WITH-MED, 0 CRIT, 0 HIGH, 11 MED, 6 LOW, 3
INFO**. Returns `.phaneslight/returns/issue388-p5-20261212/` (02 review; 01 and 03 the orchestrator's read-only live facts).

### 15.1 Live facts (read-only, 12 Dec 2026; owner decision 1)

- **A-1 holds:** `git diff --stat 03411d33 0c75e90b -- src tests deploy tools` empty. Guard over `src/search src/db
  src/lib/auth src/middleware.ts` at `269ecf4b` empty.
- **A-2:** admin 21 role `super_admin`, `must_change_password` false, **disabled**, 91 sessions, 0 active; `auth_users` 5.
- **Stored `grid_solver.audience` on DEV is `'public'`** (double-encoded `"\"public\""`, decoded by `fromStore` +
  `parseGridAudience`; `updated_at` 2026-12-10T04:56:41Z). See 15.3.
- **A-3 does NOT hold:** the DEV service does not accept the run tag. Count of `AFLDB_NL_RUN_TAG=accept` = 0 in
  `/home/arm/projects/afldb/.env`, in `systemctl cat afldb`, and in `/proc/<pid>/environ` of MainPID and all 4 workers;
  `EnvironmentFiles=/home/arm/projects/afldb/.env`, `DropInPaths=.../afldb.service.d/release-route.conf`; the release dir
  holds no `.env*`. Re-run after the deploy restart (R11-388-07); only that reading governs the cluster passes.
- Connections: `max_connections` 100, 3 superuser-reserved, 7 in use; DEV workers 4 x `AFLDB_POOL_MAX=10` (worst 52).
- `nl_search_log` 2,294 rows; 0 tagged `-p4` or `-p5`. References into it: `parent_search_id` (self, NO ACTION),
  `nl_search_review.search_log_id` (NO ACTION), `app_health_events.related_search_id` (SET NULL); `nl_search_feedback` by
  `client_ref` (no FK).

### 15.2 Rulings on P5-I-1..18 (review section 1 table, adopted)

P5-I-6, -7, -8, -14, -17 accepted. **P5-I-1** accepted: the compared subtree is the `<section class="section">` emitted by
`NlAnswerSection` (15 cases: 14 kinds and `unanswerable` with two headlines). **P5-I-2** accepted: redirect-only counts as
covered; `/advanced-search` joins the manifest for all three designs at S1a, the test holds an explicit redirect-only list
(R11-388-14). **P5-I-3** with 15.4. **P5-I-4 option (b)** with 15.4. **P5-I-5** per 15.3. **P5-I-9**: `/players` games,
goals, finals, premierships are `stat` (never NULL; query coerces, `players.ts:153-156`); the three Brownlow cells are
`brownlow`. **P5-I-10** per R11-388-16. **P5-I-11 struck: the rate-limited state is parity and unit only**, declared
`VISUAL: UNVERIFIED (not produced live)`; every frame asserts "Too many searches" absent (R11-388-12). **P5-I-12** per
15.5. **P5-I-13** per 15.8. **P5-I-15** no split. **P5-I-16** per 15.6. **P5-I-18** answered: owner decision 2 (a).

### 15.3 Grid Solver on DEV is public (P5-O-01, MED, orchestrator; supersedes the P5-I-5 premise)

The effective audience on `afldb_dev`, which every loopback build and the cluster read, is `'public'`: `requireAudience`
returns without reading a session, anonymous requests get 200, and the design shells show the Grid Solver nav entry (3.7).
The setting is never changed. Consequences: **E5** = on base, cand and each design build, anonymous and beta-cookie
requests return the same status (200) as base; design builds carry `data-ds-page="grid-solver"`, cand none; the design nav
**shows** the entry (3.7 under `'public'`). **Declared "no instance" (R11-388-13):** the signed-out login redirect, the
temporary-password redirect, the below-audience 404 and every non-public audience; covered by the unchanged
`src/lib/auth/audience.ts` (E4-style diff guard), the branch position after `requireAudience(` (15.4) and
`tests/auth.test.ts`. `/grid-solver` design bodies are captured **anonymously** in S4a (no admin 21 needed); admin 21 is
still used at S4b for E8 on loopback and for the signed-in `refineHref` frame (R11-388-15), and on DEV for E8.

### 15.4 Page-branch invariant (R11-388-09, P5-I-3, P5-I-4)

One resolver call per page after the last guard (`/grid-solver`: after `requireAudience(`); the branch follows the page's
last data call and precedes the Classic render, asserted by token: `/search` after `runNlSearchWithRateLimit(` and
`aflwOnlySearch(`, before the return; qualifying-matches after `answerTeamAggregateDrilldown(`, before
`rows.length === 0`; `/match-search` after `describeMatchQuery(`; `/players` after `describeFilters(`, before
`const sortHref`; `/matches/[id]` after `getMatchPlayers(`, before `const sections`; venue matches after
`getVenueMatches(`; `/grid-solver` after `requireAudience(` and `solveCellRows(`, before `const sections`.
`/players/compare` (b): resolver awaited once before the pick block; exactly three branches (first statement in the pick
block, first in the same-player block, one after the comparison data); one dispatcher with `state: 'pick' | 'same' |
'comparison'`; the components-inside-conditional test accepts the union of the three ranges; zero deleted lines. A static
test: no P5 design module imports `@/db/`, `@/app/search/rate-limit`, `next/headers` or `@/lib/auth/`. S1a re-pins line
numbers at `0c75e90b`. `tests/unit/qualifying-matches-gate.test.ts` gains the resolver mock; `tests/seo.test.ts` unchanged.

### 15.5 `/search` frames, pacing and the suggestions list (R11-388-03, -11, P5-I-12)

- **Pacing:** one pacer per server port shared by every kit process (a lock/ledger file per port), at most 25 logging
  `/search` loads per fixed 60 s window per port; a browser frame's autocomplete request counts within the same pacing.
- **State assertions, every reader (HTML compare, body/SEO, overflow, captures):** the review section 3.4 table is binding
  (no query, below minimum, no results, unanswerable, NL answer with exactly one `clientRef` input, legacy, intent, AFLW,
  "Too many searches" absent, no error shell). A wrong state is a FAIL, never an EQUAL.
- Captures wait for the autocomplete **response** (not a listbox), then Escape; no open listbox except **one declared
  open-list frame per design** for `SearchBox` (typed) and one for `PlayerPicker` (R11-388-11). S1b lists the Classic
  custom properties the reused components name inline (parity table); each design defines them on its page scope.
- Page form only under `main#main [data-ds-page="search"]`; every `[data-ds-search]` form asserted outside `main#main`.

### 15.6 Telemetry (R11-388-04, -05, -06, -07, -17)

- **Instances split:** DB-only lookups before S1 (no HTTP). Logging lookups (NL phrasings per kind, qualifying-matches
  plan tokens, legacy and matchup questions) only after the S3 kit exists, on the base build, through the pacer and ledger.
- **Ledger reconciled to equality** after each pass (after idle); a DB count **below** the ledger (missing header, stale
  tag) or above it stops further passes. Untagged census by `run_tag IS DISTINCT FROM 'afldb-issue388-p5'` in the pass
  window; a static check that no `afldb-issue388-p4` literal survives in `p5/tools`.
- **Health beacon sink in every kit browser tool** (route `/api/health-event` answered locally), plus a windowed
  `app_health_events` count after each pass (column read from the migration, not guessed): must be 0 new.
- **Cleanup tool** (`p5/tools/search-log-cleanup.cjs`): refuses any tag but `afldb-issue388-p5`; `--check` mode (five
  counts, no delete) after every pass; delete mode in one transaction: assert `afldb_dev`; take migration 081's four table
  locks in its order; tagged count must equal the reconciled number (below or above aborts to the owner); 0 untagged
  children by `parent_search_id`, 0 `nl_search_review`, 0 `nl_search_feedback` by `client_ref`, 0
  `app_health_events.related_search_id`; delete; deleted count equal. All kit servers stopped first.
- **DEV cluster:** A-3 does not hold, so E7 and E8 on DEV use only `/search` and `/search?q=a` (and `scope=aflw`, zero
  logging, after the base canary of 15.9); NL instances are declared loopback-only in the E7/E8 tables. The binding
  re-read of the workers' environment runs after the deploy restart; if it ever reads 1 on every worker, the first logging
  request is a single canary that must raise the tagged count by exactly one. DEV configuration is never changed.
- **Volume:** the four reductions of review 3.7 adopted (shared body/SEO fetch, overflow inside the capture load, second
  HTML run on differing instances only, re-runs scoped to the fix). S3 records the planned count per pass; a ledger above
  it by more than 10% stops the pass.

### 15.7 Host concurrency budget (R11-388-08; replaces the section 7 slot rule)

Worst-case, not current, count: usable 97 (100 - 3 reserved) minus DEV 52 (4 x (10 + 3)) minus a 15-slot margin = **30**
for P5. A loopback server costs workers x (`AFLDB_POOL_MAX` + 3): single process at pool 3 = 6; four workers = 24
(`site-design-check` only, alone). Builds run with `AFLDB_BUILD_WORKERS=4` (prerender pool 2 per worker, so <= 20) on
every build, base and candidate alike. Allowed at once: a build plus at most one single-process server; or up to three
single-process servers; or one four-worker server alone. Before each start the kit sums the running P5 servers' worst
case and refuses above 30, and still reads `pg_stat_activity` (refuse under 20 free). A `53300` stops this run's servers.

### 15.8 `clientRef` normaliser pre-step (R11-388-10)

The pre-step captures the UUID from `input[name="clientRef"]` and replaces **every** occurrence of that string (attribute
and inlined flight data) with one fixed token on both sides; acceptance first by a base-against-base self-compare (two
loads per NL kind, all EQUAL) before any base-versus-candidate comparison. Recorded in the evidence README as a harness
rule. The frozen normaliser itself is unchanged.

### 15.9 Admin 21 (R11-388-02) and the remaining LOWs

- Reset wrapper (copied from P4): in the same invocation, refuse unless the census reads `afldb_dev`, the throwaway
  address, enabled, 0 active sessions, **role exactly `super_admin`**, **`must_change_password` false**, and the address
  resolves to id 21; always pass `super_admin` explicitly; after the reset assert role and enabled state unchanged and
  `auth_users` count unchanged (5). Tool output stays in a 0600 file; shred and absence proof cover every workspace that
  held a state file, trace or report. No signed-in frame is committed until closure confirms no account identifier.
- R11-388-15: legacy tables render only when the NL engine declines; if no anonymous instance exists it is declared; the
  `refineHref` frame is S4b. R11-388-16: E8 witness and cold match ids proven against each build's prerender manifest; a
  cold id is reserved (never loaded before E8). AFLW canary: one `scope=aflw` browser load on base, 0 new rows, before
  any AFLW instance runs elsewhere. R11-388-18..20 INFO, no work.

### 15.11 Re-review amendments (R11-388-21..27; review section 6; binding over 15.1-15.9)

- **R11-388-21 (Grid Solver `'public'` consequences).** (a) Under `'public'` `/search` gives every visitor the legacy
  player-question `refineHref` link: an **anonymous** legacy frame asserts the link present; "without the link" is parity
  only; the S4b refine frame of 15.3/15.9 is struck. (b) `'public'` is a decode deduction until observed: the first
  requests to the base build at E1-early are an anonymous `/grid-solver` (expect 200) and a Classic page whose nav carries
  the Grid Solver entry, recorded; a login redirect voids 15.3 and the P5-I-5 text applies (captures under admin 21 at
  S4b, inside decision 2). (c) Each pass that loads `/grid-solver` or `/search` first reads the stored value read-only; a
  change stops the pass. (d) The S4b reactivation request tells the owner the DEV audience is `public` and unchanged.
- **R11-388-22 (gate proof on the design path).** S1a adds a DB-free case (page-import pattern of
  `tests/unit/qualifying-matches-gate.test.ts`): settings mocked to `super_admin`, `admin`, `contributor`;
  `requireAudience` mocked to reject with a sentinel; the page rejects with it, was called with the stored value, and the
  resolver, the dispatcher and `solveCellRows` are never called, for Classic and each design. The section 3 guard gains
  `git diff --numstat 0c75e90b -- <the eight pages>`: 0 deleted lines at S1a, S2 close, S5 and the PR head. E5 = the live
  public-path equality plus this case plus the unchanged `audience.ts`.
- **R11-388-23 (cluster enforcement).** The kit's request layer has a target class; for the DEV cluster it refuses before
  sending any `/search` URL whose trimmed `q` has 2+ characters and whose `scope` is not exactly `aflw`, and every cluster
  browser context aborts the same requests at the network layer (navigation, submit, prefetch), recording each abort; a
  kit self-test passes before S6. Around each cluster pass, total `nl_search_log` rows (any tag) and `app_health_events`
  rows are counted before and after: delta must be 0; a delta is reported to the owner as a count and nothing is deleted.
  `scope=aflw` on the cluster only after the S4a reconciliation held with AFLW frames on cand and each design build.
- **R11-388-24 (pacer).** Sliding pacer: at most 25 logging loads in any trailing 60 s per port and at least 2.5 s between
  logging loads; replaces "fixed 60 s window" in 15.5.
- **LOWs taken (no review):** the four-worker server also serves E8 (alone, 24); the kit costs a running server from its
  real child count and pool; the build wrapper records `AFLDB_BUILD_WORKERS` per build and E1 refuses a pair that differs;
  swallowed beacons counted and reported; no kit step opens the Super Admin clear-telemetry action; the delete transaction
  sets `lock_timeout` (5 s) and aborts rather than queue; open-list frames at 1440 and 390, light and dark;
  `app_health_events` time column `at` (migration 052). Section 13's option menus are superseded by the quoted decisions.

### 15.10 Order

S0 (done) -> in parallel: S1a (worker A1), DB-only instances (worker), S3a kit with 15.5-15.9 controls (worker) -> S1b ->
E1-early (base and cand, with the 15.8 self-compare and the logging lookups through the kit) -> S2 (three workers) ->
E1-mid -> S3b capture passes -> S4a -> **stop for admin 21 reactivation** -> S4b -> S5 -> S6 (stop again before DEV E8).

### 15.12 Targeted visual review after the owner withheld E10 (13 Dec 2026)

Trigger: the owner did not accept `p5/EYEBALL-20261212.md` and ordered a targeted independent review of V-FR-07, V-FR-08,
V-CA-02, V-CA-04, V-CA-09, V-SD-06 and C-012 (verbatim in the issue plan 7j). Execution plan and its review: returns `62`, `63`
(verdict PASS-WITH-MED, R13-388-01..10) and `64` (dispositions) in `.phaneslight/returns/issue388-p5-20261212/`. Steps: V0 plan
review; V1a host builds at 357d3acd and V1b independent frame review (parallel); V2 browser probes through the kit
(`p5/tools/vr-probe.cjs`); V3 final verdicts and fix plan (`PLAN-issue388-site-designs-REVIEW-p5-visual.md`); V4 design-scoped
fixes and coverage, local commit; V5 after builds, Classic E1, full design re-capture, corrected probes, after crops, contact
sheets, telemetry delete, workspace deletion; V6 closure; V7 records (`p5/EYEBALL-20261213.md`); V8 push, new PR, end-gate
review; then stop (no merge, no DEV redeploy).

Binding rules added by R13-388-01..07: every after frame, crop and sheet is bound to the fix commit and a BUILD_ID that
differs from the V1a build of that design, and any later `src/` change reopens V5; probes run only through the kit browser
context; grades are set on user impact in the design as rendered, with "exists in Classic", "reused component", "parity",
"declared" and earlier rulings inadmissible as grade reasons, and the orchestrator records the reviewer's grades unchanged;
a mandatory probe matrix (Q1-Q6, stored dark at 390 and 834, the four real 834 states); parity rows and the P5 scoping guard
are never loosened, and a Leader text change is an owner item; a stop path (servers stopped, ledger = DB, 10.2 delete, recount 0,
workspaces deleted) on every exit; a css-bytes delta traced to `src/styles/designs/*.css` is declared (R13-388-08).

Recorded readings (R13-388-07), not owner wording: (a) push of `claude/issue-388-p5` and a new PR to `main` through the API
come from the main session's 13 Dec launch brief; (b) the owner's request for "the seven current contact sheets and
supplementary full-resolution crops" requires an image script; the 12 Dec method is used unchanged (a workstation Node script
in the session scratchpad using the repository's installed image libraries, reading and writing only gitignored
`reports/ui-evidence/` folders), or the same work inside a DEV-host workspace. Admin 21 is not used in this run.

Outcome (13 Dec 2026, recorded by the orchestrator; not an owner acceptance): V0-V7 done. Fix commits `01d8677a` (FIX-1..FIX-5)
and `e8ce9d75` (FIX-3b, the Club Archive pinned edge drawn inset after a pixel check showed the outer shadow did not paint).
After builds: fr1, sd1, cand1 at `01d8677a`; ca2 and cand2 at `e8ce9d75`. Classic E1 PASS at both commits; pw-live 0 failed on
all three designs; every confirmed finding passes its probe (V-CA-02 by the pixel rule (e-paint), 34 of 34 regions). The
(e-paint) gate was read as the P4 set of FIX-3b's acceptance; `/seasons/1964` (P4x) is owner item O-2 and stays failing.
868 tagged rows deleted (recount 0); every DEV-host workspace and the kit deleted. Owner items O-1..O-7 not implemented.
Owner review file: `issues/open/AFLDB-ISSUE-388-evidence/p5/EYEBALL-20261213.md`. E10 stays open until the owner approves.

**Split (13 Dec 2026, run 15.13 successor):** subsections 15.13 to 15.13f (O-1, the 360 placeholder fit, the after-siren table, merge and
DEV deploy) moved to `documentation/plans/PLAN-issue388-p5-amendments-o1.md` under the 500-line ceiling; "plan 15.13x" refers there.
