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

### 15.13 Owner's conditional acceptance of PR #69: O-1, O-6, F-V5b-02, merge and DEV deploy (13 Dec 2026)

**The owner's words (13 Dec 2026, verbatim):** quoted in full in issue plan 7j, row "Owner: conditional acceptance (13 Dec
2026)". In short: O-1 APPROVED for implementation before merge (Stats Desk pinned row identification at 760 px and narrower,
painted edge in both schemes, long board questions wrap without hiding answers, no C-012 regression); O-2, O-3, O-5, O-7
DEFERRED to tracked follow-ups (O-7 kept UNCONFIRMED); O-4 DECLINED (captions and Leader values stay); O-6 APPROVED (360 px is
the minimum supported mobile viewport; standards, docs and regression coverage updated; P5 verified at 360; no claim for
P1-P4 at 360 without evidence); F-V5b-02 resolved by a wrapped Footy Record square link proven visible, clickable and
navigating at maximum scroll; O-1 validated at 360, 390, 760, 761, 834, 1440, light and dark; then push, one guarded merge,
DEV deploy, post-deploy smoke; stop after DEV verification for the admin 21 deactivation. P6 not begun; production excluded.

**Readings (main session, 13 Dec 2026; readings, not owner wording).** (1) Commands: the section 13 list as approved 12 Dec
governs, plus the owner's merge, DEV deploy (section 9 route: fresh verified backup no older than 12 h, `deploy/sync-dev.ps1`
assess then execute with `-ExpectedRevision <merged main>`, output never piped, rollback by the established procedure) and
post-deploy smoke; excluded: production, `lxc`, `wsl`, untagged DB writes, any stored-setting change, creating an admin, P6.
(2) Exactly one head-SHA-guarded API merge call; any second attempt is the fallback and NOT authorised. (3) Admin 21 stays
enabled and the owner's; this run plans **no** signed-in step (DEV serves Classic; design evidence is loopback); if one became
necessary it runs under decision 2 with the census guard first. (4) Post-deploy records are a LOCAL commit on this branch, not
pushed (they go into the exit-records PR after the deactivation). (5) Deferrals: new or existing issues after a narrow search;
O-4 recorded DECLINED; P1-P4 at 360 recorded as not verified, a follow-up on ISSUE-388.

**Scope (binding).** O-1 is Stats Desk-scoped: CSS under the `<SD>` root inside `@media (max-width: 760px)`, every selector
P5-page-scoped (`.ds-page:is(<the eight P5 data-ds-page ids>)`), as the `:2669` rule; no markup change unless CSS cannot
reach a table, and then only design-only markup read by the Stats Desk presentation. **Stop and report** (scope expansion) if
O-1 needs a shared component, Classic output or chunk bytes (beyond the accepted P5-E1-LAYOUT), `src/search/`, `src/db/`,
`src/app/` or `src/lib/`. The reused Classic NL answer tables (`NlAnswerSection`, `.table-wrap`) keep their markup; if the
probe shows one loses identity at 760 or narrower, a CSS-only pin under the `<SD>` root and `[data-ds-page="search"]
.ds-p5-nl` is in scope; any other treatment is an owner item.

**Design rules for O-1.** (a) Pinned: the first cell of every row (head corner included) of each P5 `.ds-table` in a
`[data-ds-scroll]` region (`P5Table`, `SdTable` on the eight pages: search legacy questions and results, qualifying matches,
match-search results, players, compare career / statistics / match-by-match, match periods and squads, venue matches, board,
drill-down); in every one the row identity is the first column (`th scope="row"`, `sd-p5-*.tsx`, `PlayersIndex.tsx`,
`QualifyingMatches.tsx`). `position: sticky; left: 0; z-index: 1`; an opaque background equal to the row's own (hover and
head states included). (b) Edge: `box-shadow: inset -1px 0 0 var(--text-faint)` (the FIX-3b form; an outer shadow does not
paint in a collapsed table, review 12.2). (c) Board: the row question wraps (`white-space: normal; overflow-wrap: anywhere`)
at a bounded width so that at 360 and 390 the window beside it is at least 120 px and at least the widest square, and every
last-column square lies inside it at maximum scroll; checked with the catalogue's longest question (`GRID_LONG_ROW`) at 360,
390 and 834 (C-012 lesson). (d) Every other pinned column leaves a window of 120 px or more at 360. (e) 761 px and wider:
no rule changes, so no sticky cell exists there.

**O-6 coverage.** The P5 capture spec gains a 360 step inside the 390 project (no new Playwright project, so P2-P4 specs and
frame counts are untouched): per theme, every P5 route instance at 360x780 with the frame saved, page overflow 0, the
`readPinGeometry`/`pinProblems` checks on every wide region at maximum scroll, and `longRowCheck` at 360 as well as 390 and
834. The static suite gains the Stats Desk O-1 cases. Docs: issue plan 5.3 and P5 plan section 6 name 360 as the minimum
supported mobile viewport from P5 on, and say P1-P4 have no 360 evidence beyond the 13 Dec P2 builder probe.

**Steps.** M0 plan review (`afldb-reviewer`). M1 implementation on disjoint files: worker A `stats-desk.css` and
`tests/site-design.test.ts` (O-1 rules and static cases, red before green); worker B capture spec 360 step and kit
`vr-probe.cjs` additions (P8 wrapped link, P9 O-1 matrix, (e-paint) on Stats Desk, `edgeOf` reads an inset negative-x shadow,
F-V5d-01); orchestrator the O-6 docs. Workstation gates: typecheck, focused vitest (section 4 list plus `site-design.test.ts`),
`lint:gate`, `src/search/` guard empty, 0 deleted Classic lines; local fix commit X. M2 host builds at X, one at a time: base
(`0c75e90b`), cand, sd, fr, ca (each BUILD_ID new). M3 Classic E1 (as V5a: routes, html all, masked layout/error gate, css-bytes
delta traced to `stats-desk.css` and declared, styles 798/798, font, overflow). M4 Stats Desk full re-capture (sdcheck, body,
seo, pw-live with the 360 step, overflow, E3/E4/E6/E9) and probes: P3, P4 with (e-paint), P1a-P1c, P7, P9 at 360, 390, 760,
761, 834, 1440, light and dark; desktop-unchanged proof at 761, 834, 1440 (no sticky cell; frames against the sd1 frames of
`2026-12-13-issue388-p5-r4`, differences listed and explained). M5 Footy Record and Club Archive at X: sdcheck, the capture
spec's 390 project (360 step and e5-scroll), probes P1a-P1c, P3, P4 (e-paint) at 360 light and dark; P8 (F-V5b-02) on fr at
390 and 360, light and dark. M6 crops, SD contact sheets (rows 1440, 834, 390, 360 in both schemes), hashes; telemetry ledger
= DB, the 10.2 delete, recount 0; servers stopped; every loopback workspace and the kit deleted. M7 reviewer verdict on the
after-evidence (grades recorded unchanged; new artifact `PLAN-issue388-site-designs-REVIEW-p5-o1.md`). M8 `afldb-closure`.
M9 records (7j, resume point, p5 README, `p5/EYEBALL-20261214.md` or dated, `SHA256SUMS`, issues.md, Open Issues table,
IssuesIndex.md, CHANGELOG, deferral issues, `doc-index`, `doc-check`). M10 end-gate review of the new commits. M11 push,
verify head/base/checks/mergeability, one guarded merge, verify main. M12 DEV deploy (section 9), checks, smoke. M13 local
post-deploy records commit; stop.

**Acceptance (O-1, per width and scheme).** At 360 and 390 (and 760 where a region scrolls): on every scrolling P5 region at
`scrollLeft` 0, `max/2` and `max`: pinned background alpha 1; first, a middle and the last column each wholly visible at some
scroll position and hit-testable; window >= 120 px; on the board every last-column square inside the window with the long
question too; (e-paint) PASS (>= 3:1 on >= 90% of pinned rows) in both schemes; page `scrollWidth <= innerWidth`. At 761, 834,
1440: 0 sticky cells, layout as sd1. Classic: E1 equal (only the declared css-bytes delta). Search: guard empty, NL suites
pass, NL subtree equal (E4). F-V5b-02: both line boxes of a wrapped square link inside the window and right of the pin;
`elementFromPoint` at each line centre returns the link; a pointer click on each line navigates to the link's own `href` and
the drill-down loads. Any FAIL that is not a probe artefact stops the run (report); a new defect at 360 in FR or CA is a
material new defect (stop).

**Stop path (R13-388-06) on every exit.** Servers stopped, ledger = DB, 10.2 delete, recount 0, workspaces deleted.

#### 15.13a M0 plan review (R15-388-01..11; verdict PASS-WITH-MED; binding over 15.13)

Returns `92` (brief) and `93` (review): 0 CRIT, 0 HIGH, 8 MED, 2 LOW, 1 INFO. Every MED accepted as written in `93`; LOW
R15-388-09 and -10 taken; R15-388-11 INFO (M7 looks at the row rules under the pin). In short:

- **R15-388-01 (NL tables).** In O-1, decided now: under `<SD> .ds-page[data-ds-page="search"] .ds-p5-nl .table-wrap`, inside
  the same `(max-width: 760px)` block, pin `tbody td.wide:first-child` and the head corner of a table that has one
  (`table:has(tbody td.wide:first-child) thead th:first-child`), overriding Classic's `td.wide { min-width: 12rem }` there.
  The Season-first table (`NlAnswerSection.tsx:529-566`, player third) is not pinned: an **owner exception**, recorded.
  Regions in the spec's SD 360/390 checks and probe P9 include `.ds-p5-nl .table-wrap`. No markup change; E4 stays green.
- **R15-388-02 (width mechanism).** Replaces design rules (c) and (d): every pinned cell at 760 and narrower is
  `white-space: normal; overflow-wrap: anywhere` with an explicit `min-width` and equal `width`, never `max-width`. The board's
  column head cells wrap too, so a square column is its 9rem floor plus padding (W_s); W_q + W_s <= region clientWidth at 360
  with window >= max(120, W_s); other tables W_q <= clientWidth at 360 less 120. The arithmetic goes in the CSS comment. P9
  asserts each pinned column's measured width equals the declared one (0.5 px) at 360 and 390; the long question runs as row 1
  and as column 3 (`GRID_LONG_COL` or a labelled synthetic head); a labelled synthetic 30-character identity in row 1 of the
  players, squad and compare tables keeps window >= 120 at 360.
- **R15-388-03 (360 step).** Hard SD expectations keyed on the real viewport width: at 760 or less every wide region has a pinned
  head corner and a pinned first cell in every body row; at 761 or more none. The 360 step asserts `innerWidth === 360`, names
  files `360x780`, uses its own record keys (`e5-scroll-360`, `long-row` `360`); 390 records and frame counts unchanged against
  r4. Pin checks and scrolled shots at 360 and 390 in light and dark. Skips (shell geometry: no 360 reference) recorded per
  route. More than 12 wide regions fails. Same-build CSSOM negative control (O-1 rules disabled: P9 and (e-paint) FAIL on sd at
  360, then PASS). Static cases as listed in `93`, each red before green.
- **R15-388-04 (placeholder at 360).** The 360 step measures `readConfiguredPlaceholders`/`measurePlaceholders` on all three
  designs. By the stylesheet's arithmetic the longest configured placeholder is cut in Stats Desk below about 381 px (and by
  the 12 Dec E9 margins, fr 3.0 px and ca 2.0 px at 390, probably in Footy Record and Club Archive too). **Owner question
  before M2**: accept as a recorded exception to the 360 claim, or name a change (no font under 12 px, no string change under
  this approval). Without an answer the records say "P5 verified at 360 except E9 placeholder fit" and step 8 is not satisfied.
- **R15-388-05 (P8).** As written in `93`: a wrapped link (`getClientRects().length >= 2`) visible at `scrollLeft = max` is a
  precondition (another solved instance, else a labelled synthetic name; zero wrapped links is NOT RUN, never PASS); each
  client rect inside pinRight..regionRight; `elementFromPoint` at each rect's centre; a `page.mouse.click` at each line's centre
  on a fresh, re-scrolled page; destination = the link's own `href` (`?g=<token>&cell=r-c`), the drill-down heading
  `<row> × <column>`, the square marked open with `aria-current="true"`, the list holding the link's text. The destination is
  the square's drill-down, not a player profile; the owner file says so.
- **R15-388-06 (FR/CA).** Admissibility gate: `git diff --name-only e8ce9d75 X -- src/` lists only `stats-desk.css` and every
  added selector starts at `<SD>`; else FR and CA are re-captured in full. Existing FR/CA sheets keep their own labels (fr1
  `01d8677a`, ca2 `e8ce9d75`). One 360 supplement sheet per design for FR and CA, hashed; M7 reads them at native
  resolution, else FR/CA at 360 are `VISUAL: UNVERIFIED`.
- **R15-388-07 (merge and DEV).** Before the merge call `git diff --name-only X <PR head> -- src/` empty; after it the merge
  tree equals the PR head tree, beside `ls-remote` and the API. M12 as written in `93` (section 9 items 1-3 in full; BUILD_ID
  and worker health; anonymous Classic smoke of the eight P5 routes at 390 and 1440 with frames, overflow 0, `h1` equal; a
  per-worker count witness that the served design stylesheet holds the O-1 selector; no `/search?q=` load unless tagged and
  ledgered; cluster count deltas 0). The report says the O-1 behaviour was not viewed on DEV (`VISUAL: UNVERIFIED` there);
  the owner action offers an admin-preview look at `/players` and `/grid-solver` in Stats Desk at phone width before the
  deactivation. Step 8 is recorded satisfied only if no exception stands.
- **R15-388-08 (docs wording).** Every record that mentions 360 says: "Phases P1-P4 have no 360 px evidence of any kind and are
  not claimed at 360 (a tracked follow-up on ISSUE-388). Before this run the only 360 measurement was probe P2 of the 13 Dec
  visual review, an observation on the P5 grid-solver builder."
- **R15-388-09/-10 (LOW, taken).** P9 compares the pinned cell's colour with the effective background of the next unpinned
  cell (body, head, hover, both schemes). `/players` is `SdDataTable`. `edgeOf` reads "an inset shadow with a negative x
  offset on a sticky cell" and still skips the open-square marker. Focus from the right on the sd board: observation.

**Order change.** M1 runs now. The run stops after M1 (fix commit X local, workstation gates green) and returns to the main
session with the R15-388-04 owner question; M2 starts only after the answer.
