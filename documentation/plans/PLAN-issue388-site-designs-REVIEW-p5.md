<!-- DOC | Plan review at launch of AFLDB-ISSUE-388 phase P5 execution plan: interpretations P5-I-1 to P5-I-18, owner decisions and P5 readiness -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->
<!-- DOC-DATE: 2026-12-12 -->
# REVIEW p5: AFLDB-ISSUE-388 site designs, phase P5 launch (afldb-reviewer, 12 Dec 2026)

Scope: (a) the execution plan `documentation/plans/PLAN-issue388-p5-execution.md` (359 lines, DRAFT rev 32, read in full,
HEAD `269ecf4b`) and its launch brief, against the contract `issues/open/AFLDB-ISSUE-388.md` (section 4 row P5, 5.4, 5.6,
7i), the P4 launch and code reviews, and the owner's three launch decisions of 12 Dec 2026 (verbatim in the S0 brief);
(b) whether P5 can be built and proven as planned, against the code on disk. The design, D-388-1 to D-388-9 and the
launch decisions were not reopened. Read-only: no command run, no agent spawned, no code and no plan edited. This file is
the only file written. "Plan `:N`" is the P5 execution plan; "brief `:N`" its launch brief; "issue `:N`" the contract.

## 1. Verdict

**PASS-WITH-MED.** 0 CRIT, 0 HIGH, 11 MED, 6 LOW, 3 INFO. P5 may start once the MED items are folded into plan section 15.

When each binds:

- **Before S1** (S1a and the parity table S1b writes): R11-388-09, R11-388-14, R11-388-15, the P5-I-4 and P5-I-9 rulings.
- **Before S2:** R11-388-11 (the token list is part of the parity table the three workers build from).
- **Before the first host command.** This precedes S1 for any *logging* instance lookup (R11-388-04 moves those to after
  the kit exists): R11-388-03, -04, -05, -08, -10, -12, -16, -17, and the first run of the R11-388-07 check.
- **Before S4b:** R11-388-02, R11-388-13.
- **Before S6:** R11-388-01, R11-388-06, the binding re-run of R11-388-07 after the deploy restart, and R11-388-02 again
  for the DEV-cluster E8.

The items closest to HIGH, and why they are MED:

- **R11-388-02** (the admin reset tool). `tools/admin/create-admin.ts` writes whatever role it is passed, clears
  `disabled_at`, and creates an account for an unknown address. The owner forbade a permission change and a new admin.
  It is MED because the tool only writes the role it is given, the P2-P4 wrapper passes the role the account was
  created with, the enabled-state and address guards already exist in that wrapper, and one added precondition
  (refuse unless the census reads role `super_admin`) makes a role change impossible. Nothing needs an owner decision
  at launch. If the read-only census shows any other role, that is a stop to the owner with nothing written, not a fix.
- **R11-388-05 and R11-388-07** (writes the run may not delete). An `app_health_events` row from a kit browser, or a
  `/search` row on a DEV worker that does not accept the tag, is an untagged write outside decision 1. Both are closed
  by controls inside the plan's scope (a beacon sink in every kit browser context; reading the workers' own environment
  after the deploy restart), so neither needs the owner.

Rulings on the eighteen points:

| Point | Ruling | Amendment |
|---|---|---|
| P5-I-1 | Accept with amendment | `NlAnswerSection` reused unchanged. The compared subtree is the `<section class="section">` it emits (`NlAnswerSection.tsx:32`, `:43`); a design adds nothing inside it. The switch has **fifteen** cases: fourteen answer kinds plus `unanswerable` (`:77-105`), which has two headlines (`nl/answer.ts:111`, `:152`). The parity table names all of them (R11-388-15). Token mapping per R11-388-11 |
| **P5-I-2** | **Accept: redirect-only counts as covered** | There is no body to present, so "Classic presentation inside the design frame" (`site-design-coverage.ts:7-8`) cannot occur. Representation in R11-388-14 |
| P5-I-3 | Accept with amendment | R11-388-09: the pinned `cookies(`/`headers(` counts for `/search` are 1 and 1 (`search/page.tsx:62`, `:69`; confirmed); `requireAudience\(` joins the guard regex; add the per-page "branch follows" tokens and the resolver position |
| **P5-I-4** | **(b), with amendment** | Three branches, one resolver call. Detail 3.3 |
| P5-I-5 | Accept with amendment | Comparison rule and the `'public'` case in detail 3.2; E5 declaration in R11-388-13 |
| P5-I-6 | Accept | The `/match-search` form fixture pins every field name, `id` and the hidden `search=1` (`match-search/page.tsx:103-104`) |
| P5-I-7 | Accept | E1-early cannot see S2's imports (R9-388-05 carried as E1-mid); correct as written |
| P5-I-8 | Accept | |
| P5-I-9 | Accept with amendment | `/players` games, goals, finals and premierships are `stat`, **non-nullable**: the query coerces them (`src/db/queries/players.ts:153-156`), so `0` prints `0` and the glyph never appears; fixture row with `goals: 0`. The three Brownlow cells are `brownlow` (Classic text, `0` included; R11-388-18). Match `BV` with null votes prints Classic's `formatStat` text with kind `brownlow` and no not-recorded hook (`matches/[id]/page.tsx:219`). Legacy club question `ladderRank ?? '—'` is text (`search/page.tsx:280`) |
| P5-I-10 | Accept with amendment | R11-388-16: witness and cold ids are proven against each build's own prerender manifest; the cold match id is ruled **in** and reserved |
| **P5-I-11** | **Strike the live rate-limited state: parity and unit only** | Pacing accepted with R11-388-03. Reasons in R11-388-12 |
| P5-I-12 | Accept with amendment | Wait for the autocomplete *response*, not for a listbox: a 429 or an empty result opens none (`SearchBox.tsx:133`, `:136`). One declared open-listbox frame per design (R11-388-11) |
| **P5-I-13** | **Accept with amendment** | R11-388-10: replace every occurrence of the captured UUID, and prove the rule by a base-against-base self-compare first |
| P5-I-14 | Accept | Cite not opened |
| **P5-I-15** | **Accept: no split in P5** | The P4-I-11 rule carries: decided at S1 from the measured projection; no split after S2 is dispatched; a file passing ~4,000 during S2 is LOW. Line counts not re-measured here |
| P5-I-16 | Accept with amendment | R11-388-04 to -07 |
| P5-I-17 | Accept | A `nav.ts` or shell edit goes to the owner with bytes before acceptance. Cite not opened |
| **P5-I-18** | **Answered by the owner: option (a)** | S4b runs; E8 runs on loopback and again on the DEV cluster. Detail 3.1 |

Evidence check. Every cite this review opened in plan sections 1, 2 and 4 is correct: `search/rate-limit.ts:6`;
`api/search/autocomplete/route.ts:14`; `nl-run-tag.ts:11-43`; `auth/audience.ts:31-38`; `site-settings.ts:267-292`;
`advanced-search/page.tsx:23-55`; `search/page.tsx:62`, `:69`, `:72-76`, `:85`; `qualifying-matches/page.tsx:23-25`, `:31`,
`:33-40`; `match-search/page.tsx:78-83`, `:90`, `:103`; `players/page.tsx:94-100`, `:102`, `:222`; `compare/page.tsx:113-121`,
`:123-131`, `:133-140`, `:163`, `:168`; `matches/[id]/page.tsx:32-42`, `:83`, `:86`, `:110`, `:148`, `:219`;
`venues/[slug]/matches/page.tsx:66-71`, `:81`; `grid-solver/page.tsx:57`, `:152`; `site-design.test.ts:1783-1833`;
`site-design-coverage.ts:27`; `nl/answer.ts:89`; `NlAnswerFeedback.tsx:11-34`, `:25`; `SearchBox.tsx:116-144`, `:177`, `:204`;
`seo.test.ts:342-381`; `unit/qualifying-matches-gate.test.ts:4`. Assumption A-4 holds (`vitest.config.mts:8`).
Statements that are wrong or incomplete: plan `:233`, `:259` and brief `:34` (R11-388-01); plan `:271-273` (R11-388-05);
plan `:289-292` (R11-388-06); plan `:199-201` (R11-388-08); plan `:329` (R11-388-07); plan `:38` "14 payload kinds".

## 2. Findings

| ID | Grade | Evidence | Statement | Recommended disposition |
|---|---|---|---|---|
| R11-388-01 | MED | Plan `:233`, `:259`, `:318`; brief `:34`; owner decision 1 | The plan calls the API-merge fallback "owner-approved at launch". The owner's words withhold it: "The GitHub API merge fallback requires separate explicit approval before use." Left as written, a merge that does not register is retried on an authority that was not given. | **The main session's reading is upheld.** Decision 1 approves the section 13 list, which names "merge through the GitHub API"; decision 3 authorises the run "through ... merge". So each PR gets **one** head-SHA-guarded API merge call. Any second attempt by any route is the fallback: stop and ask. Detail 3.1 |
| R11-388-02 | MED | `tools/admin/create-admin.ts:124`, `:161-181`, `:183-187`, `:197-202`; `p4/tools/admin21-reset.sh:24`, `:27`, `:30-35`, `:42-43`, `:50-51`; `p4/tools/admin21-census.cjs:52`, `:75` | The reset sets `role` to its argument (default `admin`), clears `disabled_at`, `must_change_password` and `totp_last_step`, and inserts a new account for an unknown address. The P4 wrapper guards enabled state and address-to-id, and passes `super_admin` unconditionally: it never compares the stored role. P5 also signs in on three design workspaces the wrapper's path guard does not admit. | Detail 3.2: refuse unless the census reads role `super_admin` and `must_change_password` false; assert role, enabled state and the `auth_users` row count unchanged after; extend the shred and absence proof to every workspace that held a session state |
| R11-388-03 | MED | `src/lib/auth/rate-limit.ts:34-52`; `search/rate-limit.ts:16-19`; `auth/session.ts:61-68`, `:79-84`; `api/internal/revalidate-season/route.ts:57-61`; `p4/tools/serve.sh:21-27`; plan `:48`, `:210` | The limiter is in memory, per process, keyed on the last `x-forwarded-for` hop, and a fixed window from the first hit. Every kit request to one server shares one bucket. The plan asserts state "before capturing"; the HTML, body and SEO readers assert nothing. **If two kit tools run against one port at 25 per minute each, both base and candidate render "Too many searches" and E1 reports EQUAL: a pass that proves nothing about the answer.** | One pacer per server port, shared by every kit process (or tools against a port run serially). It counts every browser load of `/search` with a 2+ character `q` in any scope, which also keeps autocomplete under 60. Every reader, the compare tools included, asserts the instance's expected state (detail 3.4) and reports a wrong state as FAIL, never EQUAL. Per port is the right unit; a multi-worker port is only more lenient |
| R11-388-04 | MED | Plan `:150`, `:186`, `:284-288`; `p4/tools/classic-font-check.cjs:38`, `fr-fit.cjs:87`, `probe-overflow.cjs:29`, `search-log-cleanup.cjs:21`; `nl/log.ts:166`, `:173-175`, `:179`; `search/page.tsx:68-70` | (a) The ledger stops only on "a DB count **above** the ledger". The leak direction is the opposite: a request whose header was missing, or which carried the copied literal `afldb-issue388-p4`, logs a row the P5 count never sees, and a wrong-tag row is not `NULL` either, so the untagged census misses it too. (b) The "Instances" step sends logging requests before S3 has written the pacer and ledger. | (a) Reconcile to equality after idle: tagged rows = ledger minus frames asserted rate-limited minus `failed to write nl_search_log row` lines in the server logs. The windowed census counts `run_tag IS DISTINCT FROM 'afldb-issue388-p5'` grouped by tag. A static check finds no `afldb-issue388-p4` in `p5/tools/`. (b) Split the lookup: SQL-only instances before S1; NL phrasings and the qualifying-matches token after the kit exists, on the base build |
| R11-388-05 | MED | `src/lib/health-init-script.ts:47-61`, `:73-85`; `api/health-event/route.ts:95-116`; `db/queries/app-health.ts:67-95`; `tests/admin-nav/site-design-capture.spec.ts:313-326`; `p4/tools/html-compare.cjs:66`, `isr-proof.cjs:119`, `:181`; plan `:271-273`, `:332` | Every page carries a beacon that posts a client or hydration error to `/api/health-event`, which inserts an `app_health_events` row and resolves `related_search_id` from the page's `clientRef`. The capture spec answers the beacon inside the browser; the five other browser tools in the kit do not. A single client error in one of them on an NL frame is an untagged write (excluded by decision 1) **and** a reference that makes the cleanup abort. | Every kit browser context installs the same sink and records what it swallowed as a finding. The per-pass census adds a windowed `app_health_events` count, expected unchanged by the run |
| R11-388-06 | MED | `migrations/047_nl_search_log_observability.sql:66`, `:105`; `049_nl_search_feedback.sql:63`; `052_app_health_events.sql:49`; `081_nl_search_telemetry_clear.sql:55-57`, `:115-118`, `:161-162`; `p4/tools/search-log-cleanup.cjs:47-55`; plan `:289-293` | The plan's reference checks omit the self-reference `nl_search_log.parent_search_id` (NO ACTION). The P4 tool the kit is copied from has none of the checks. No scheduled purge exists, but the Super Admin "clear telemetry" action deletes tagged rows as disposable; admin 21 is a super admin. | Detail 3.5: four reference counts, the same locks as migration 081, a no-delete `--check` mode run after every pass, and no kit step ever opens the clear action |
| R11-388-07 | MED | `deploy/afldb.service:29`, `:33`, `:64-67`; `deploy/afldb.service.d/release-route.conf:13-17`; `deploy/server-cluster.mjs:69-70`; `nl-run-tag.ts:33-35`; `PLAN-issue388-p1a-dev-deploy.md:121`; plan `:329` | The DEV workers take their environment from the unit's `EnvironmentFile` (the checkout's `.env`) through the supervisor's fork. A count over `.env` shows what the *next* start would load. A line added after the last start reads 1 while the workers reject the tag: the unsafe direction, every row untagged. The deploy restarts the service, so a launch-time answer does not hold for E7/E8. | Detail 3.6. The binding check reads each worker's own process environment, count only, **after** the deploy restart. Expected today: not accepted (P1a record), so DEV runs non-logging instances only |
| R11-388-08 | MED | `deploy/afldb.service:82-88`; `src/db/authClient.ts:47`; `src/db/client.ts:34`; plan `:199-201`; issue `:1024` | The slot check reads the *current* `pg_stat_activity` count. Pools fill lazily, so three idle servers pass the check and exhaust the slots under load. Each worker can hold `AFLDB_POOL_MAX + 3`; P5 uses the auth pool on every logged search. Three 4-worker servers at pool 3 are 72 connections beside the DEV service's 52. | Budget on the worst case: sum over running kit servers of workers x (pool + 3), plus the DEV service's workers x (pool + 3), plus the build, must leave 20 below `max_connections` minus the reserved slots. At most one 4-worker server at a time unless the numbers allow more |
| R11-388-09 | MED | `tests/site-design.test.ts:1796-1826`; `search/page.tsx:72-76`; `db/queries/search.ts:750`; `grid-solver/page.tsx:56-57`; `qualifying-matches/page.tsx:33` | The invariant pins the branch only against guards and the Classic return. `/search` has no guard, so a branch above `:72` with the search called from the design would pass the test and log twice, or not at all, or without the tag. Nothing pins the resolver call behind the Grid Solver gate. Option (b) needs three branches where the test demands one. | Detail 3.3 |
| R11-388-10 | MED | `nl/answer.ts:89`, `:117`; `NlAnswerFeedback.tsx:25`; plan `:50` | The pre-step replaces `name="clientRef" value="<uuid>"`. If the compared document keeps the inlined flight data, the same UUID appears there in JSON form and every NL instance differs. This review could not confirm what the frozen normaliser keeps. | Capture the UUID from the attribute and replace every occurrence of that string, on both sides; exactly one distinct value per answer panel. **Acceptance before any cross-build compare:** two loads of one NL instance per payload kind on the base build normalise EQUAL |
| R11-388-11 | MED | `SearchBox.tsx:204-220`; `NlAnswerSection.tsx:61`; `NlAnswerFeedback.tsx:18`; plan `:49`, `:172`; no `SearchBox` and no `--bg-raised`/`--text-muted`/`--border-strong` under `src/components/site-design/` or `src/styles/designs/` | P5 is the first phase in which a design reuses components whose **inline** styles name Classic custom properties. The suggestions list is "never captured open", so its rendering in a design frame is in no evidence. Inline styles cannot be restyled by a selector, only through the property. | The parity table lists every Classic custom property the reused components read inline; each design maps them inside its page scope. One declared open-list frame per design at 1440 and 390, light and dark, for `SearchBox` and for `PlayerPicker`, produced by typing (no page render, no log row) |
| R11-388-12 | LOW | `search/rate-limit.ts:17-19`; `search/page.tsx:169-173`, `:178-182`; `p4/tools/serve.sh:21-27` | **P5-I-11 ruling.** A rate-limited render logs nothing, but reaching it costs 30 logged searches per build, a poisoned window on that server, and a single-process server (a clustered one needs 31 hits on one worker). The state is not owed by 5.3. Its markup is the `div.empty` panel of the no-results state, which is captured live. | Strike from plan sections 5, 6 and 10.2. Parity renders it in each design and asserts Classic's two strings and the same panel element as no-results. Section 6 declares it `VISUAL: UNVERIFIED (not produced live)` |
| R11-388-13 | LOW | `auth/audience.ts:32-36`; `auth/session.ts:148-152`, `:350-354` | **E5 limit.** With no account below the audience, E5 proves the signed-out redirect, the beta-cookie-only redirect and the qualifying session. It cannot prove the 404 for a lower role, the temporary-password redirect, or any other stored audience. | Declare those three "no instance: no account may be created and no setting changed". They rest on the empty `src/lib/auth` diff, the branch-after-gate test and `tests/auth.test.ts` |
| R11-388-14 | LOW | `site-design-coverage.ts:5-24`, `:27`, `:78-86` | **P5-I-2 representation.** The manifest type has no place for "redirect only". | Keep the type. `/advanced-search` lists all three designs, added once at S1a (it waits on no design), with the header comment amended. The test holds a redirect-only list and asserts for each: source byte-identical to base, no resolver, no JSX, a redirect call; and every other covered route has a dispatcher |
| R11-388-15 | LOW | `db/queries/search.ts:757-758`; `search/page.tsx:48-56`, `:232-239` | Two listed `/search` states may have no anonymous live instance. The legacy player and club tables render only when the NL engine declines the same question. `refineHref` appears only for a visitor the gate admits, which under a `super_admin` audience means a signed-in session. | The lookup proves the legacy state on the base build or declares "parity only". The with-`refineHref` frame is an S4b signed-in frame |
| R11-388-16 | LOW | `matches/[id]/page.tsx:39-42`; issue `:605-606`; plan `:160-161` | The prebuilt 500 are computed at each build. A witness id taken from a database lookup is not proof it was prebuilt in that build. Victoria Park's null crowds are unlikely to be on page 1 (newest first). | Witness: a grand final of a completed season, present in each build's prerender manifest. Cold id: absent from every manifest and excluded from every other pass. The venue lookup returns the page number that shows a null crowd |
| R11-388-17 | LOW | Plan `:154`, `:280-283` | The estimate assumes about 12 logging instances. Section 5 lists up to 20 (fourteen kinds, one unanswerable, `zzqxv`, a surname, two legacy questions, a matchup). At 40 loads each that is about 800 a pass, 2,400 over three. | Detail 3.7: recompute at S3 from the real instance count; four reductions; a per-pass ceiling |
| R11-388-18 | INFO | `db/queries/players.ts:157`, `:292`; `players/page.tsx:222`; `compare/page.tsx:163` | Classic prints `0` Brownlow votes for a player who predates the award: the query coerces NULL to 0. P5 reproduces Classic's text and may not change the query (3.10). Whether it merits its own issue is the owner's. | None in P5 |
| R11-388-19 | INFO | Plan `:223`, `:303-310`; `admin/app-health/page.tsx:135` | Implied work: issue 7j and the section 4 P5 row; invariant title and length (29 to 37); manifest comment; `CHANGELOG.md`; `doc-index` after this artefact. The deploy backup is taken before the cleanup and holds the tagged rows. DEV's admin search and health views count tagged rows until cleanup. | Records; one line in the evidence README for the backup |
| R11-388-20 | INFO | `src/app/page.tsx:203`; three design `Home.tsx` files; issue `:1022`, `:1027` | `/` carries a link to `/search?q=Michael+Tuck` in Classic and every design. P4 loaded `/` in real browsers hundreds of times and ended with 4 tagged rows, all header submits, so a viewport link does not render `/search`. That rests on the P4 record, not on Next documentation. | The ledger reconciliation catches a change. Until the AFLW-scope canary in section 4 passes, an AFLW frame with a 2+ character query is treated as logging |

## 3. Detail

### 3.1 R11-388-01 and consistency with the owner's launch decisions

1. **Merge.** One API merge call per PR, guarded by the head SHA, after every gate. Verification is read-only and may be
   repeated: `git ls-remote origin refs/heads/main` and the API's merged state and SHA. A non-success or ambiguous
   answer (a 5xx included) is **not** retried: verify by the reads; if the merge is not there, stop and ask. This
   applies to the code PR and the records PR alike.
2. **Text to change.** Plan `:11-12` (state line); `:42` and `:55` (P5-I-5, P5-I-18: option (a) is fixed, the "or DEV
   preview" and "if neither" branches go); `:195` (S4b runs); `:215` (E8 on loopback and on DEV); `:233` and `:259`
   (fallback not approved); `:312-341` (section 13 quotes the three decisions verbatim, as R9-388-07 required, and maps
   each host step to them); brief `:34`.
3. **Admin 21, option (a).** Two stops: before S4b and before the DEV-cluster E8. Each starts with the read-only census
   guard and writes nothing if it reads disabled. The second stop does not assume the first reactivation still holds.
4. **End gate, S6 order.** Commit, push, PR; end-gate review of the full diff; closure re-check; the one merge call and
   its verification; backup; assess and execute; E7 on the cluster; admin 21 stop; E8; revoke, census, shred; telemetry
   cleanup; records PR with its one merge call and verification; workspaces deleted; stop for the contact sheets and
   the deactivation. Production is never touched. ISSUE-388 stays open.
5. **5.6 item 3** asks for anonymous captures. The signed-in `/grid-solver` frames are a declared departure resting on
   decision 2.

A consequence the owner has accepted: the DEV-cluster E8 follows the merge and the deploy, so a failure there is found
after both. The loopback E8 at S4b is what reduces that risk in P5.

### 3.2 R11-388-02: admin 21, the reset and the comparison rule

What the reset writes on an existing address (`create-admin.ts:164-180`): `role`, `password_hash`, `totp_secret`,
`totp_last_step = NULL`, `must_change_password = false`, `password_changed_at = now()`, `disabled_at = NULL`. It then
revokes every live session (`:183-187`). It writes no audit row and touches no other column. On an unknown address it
inserts a new account.

Controls, all in the wrapper copied to `p5/tools/`:

1. **Before the reset, in the same invocation:** census by id 21 shows `afldb_dev`, the throwaway address, enabled,
   0 active sessions, **role exactly `super_admin`** and **`must_change_password` false**; the assembled address
   resolves to id 21. Any other reading refuses with nothing written. The role test is new; the census already reads
   the role (`admin21-census.cjs:52`) and needs one more column.
2. **After the reset:** role and enabled state equal the before-census; `count(*)` of `auth_users` unchanged.
3. **Never** run the tool without the explicit `super_admin` argument: its default is `admin` (`:124`), a demotion.
4. **Workspaces.** The path guard admits the loopback candidate and each design workspace by name. One sign-in state
   can serve the loopback servers (cookies are not scoped by port, and the servers share one secret). Every workspace
   that held a state file, a trace or a report is covered by the shred and the absence proof.
5. **Evidence.** The tool prints the TOTP secret and URI (`:197-202`); its output stays a 0600 file and is shredded.
   No signed-in frame is committed until the closure checklist confirms no account identifier is visible in it.

**Comparison rule for A-2.** Effective audience = the stored value if it is one of `super_admin`, `admin`,
`contributor`, `public`, otherwise `super_admin` (`site-settings.ts:292-297`). Admin 21 qualifies when the effective
audience is not `public` and `ROLE_RANK[role] >= ROLE_RANK[audience]` (`session.ts:148-152`). If the effective audience
is `public`, the gate admits everyone: E5's signed-out expectation becomes 200, the design nav shows the entry, and no
session is needed for the captures. The run does not change the setting in either case.

### 3.3 R11-388-09 and P5-I-4: the invariant for the eight pages

- **One resolver call per page, after the last guard.** For `/grid-solver` that means after `requireAudience(` (`:57`).
- **Branch follows the page's last data call**, asserted by token:

| Page | The branch must follow | And precede |
|---|---|---|
| `/search` | `runNlSearchWithRateLimit(` (`:73`) and `aflwOnlySearch(` (`:39`) | the return at `:85` |
| `/search/qualifying-matches` | `answerTeamAggregateDrilldown(` (`:29`) | `rows.length === 0` (`:33`) |
| `/match-search` | `describeMatchQuery(` (`:90`) | the return at `:92` |
| `/players` | `describeFilters(` (`:102`) | `const sortHref` (`:104`) |
| `/matches/[id]` | `getMatchPlayers(` (`:90`) | `const sections` (`:112`) |
| `/venues/[slug]/matches` | `getVenueMatches(` (`:74`) | the return at `:83` |
| `/grid-solver` | `requireAudience(` (`:57`) and `solveCellRows(` (`:142`) | `const sections` (`:157`) |

- **`/players/compare`, option (b).** The resolver is awaited once, before `:113`. Exactly three branches: the first
  statement inside the pick block (`:113`), the first inside the same-player block (`:123`), and one after `:168`. One
  dispatcher takes a `state` of `pick`, `same` or `comparison`. The "components only inside the conditional return"
  test accepts the union of the three ranges. Zero deleted lines. Parity asserts Classic's two messages (`:118`, `:128`).
- **No design module imports the data or request layer.** A static test over `src/components/site-design/**` for the P5
  files: no import of `@/db/`, `@/app/search/rate-limit`, `next/headers` or `@/lib/auth/`. This is what makes a second
  search call, and so a second log row, impossible by construction.
- **Verified here, so it is not rediscovered.** Suites that import a P5 page: `tests/unit/qualifying-matches-gate.test.ts:4`
  (needs the resolver mock) and `tests/seo.test.ts:346`, `:359`, `:378` (every call throws not-found before the branch;
  the canonical-id case at `:377-381` reaches the second `notFound()` at `:86`). No other suite does. Pages with two
  Classic returns: qualifying-matches and compare only.
- **Files no S2 worker edits:** the eight `page.tsx`, `types-p5.ts`, the dispatchers, `harness.ts`, the fixture
  modules, `tests/site-design.test.ts`, the primitives, the manifest, `club-archive/nav.ts`. A need there is an
  escalation, not an edit.

### 3.4 Frame states on `/search`: what each reader asserts before it compares or captures

Classic strings and elements; a design keeps the text (parity) and the reader keys on it inside `main#main`.

| State | Instance | Assert | Cite |
|---|---|---|---|
| No query | `/search` | `p.muted` "Enter at least 2 characters to search."; input empty | `:174-177` |
| Below minimum | `/search?q=a` | the same sentence; input value `a`; no scope link | `:102`, `:174-177` |
| Rate limited | never produced live | `div.empty h2` "Too many searches" must be **absent** on every frame | `:169-173` |
| No results | `q=zzqxv` | `div.empty h2` "No results for “zzqxv”" | `:178-182` |
| Unanswerable | per lookup | `section.section > div.empty h2` beginning "AFLDB can’t answer this"; feedback form present | `NlAnswerSection.tsx:30-38` |
| NL answer | one per kind | `section.section > h2` equal to the recorded headline; `details > summary` "How was this calculated?"; exactly one `input[name="clientRef"]` | `NlAnswerSection.tsx:43-69` |
| Legacy player question | per lookup | table title beginning "Players with "; no `input[name="clientRef"]` | `:194-197` |
| Legacy club question | per lookup | table title beginning "Teams with " | `:248-251` |
| Intent | matchup | `a.search-intent-link` | `:297-303` |
| AFLW, no result | `scope=aflw` | `h1` "Search AFLW"; `div.empty h2` beginning "No AFLW results for" | `:88`, `:117-121` |
| Server error | none expected | the route error shell is a FAIL on any instance | `nl/answer.ts:186-190` (an NL error returns no answer, it does not throw) |

Suggestions: `ul[role="listbox"][aria-label="Search suggestions"]` and `input[role="combobox"]` with `aria-expanded`
(`SearchBox.tsx:191-208`). Dismiss with Escape after the autocomplete response has arrived.

Limiter facts for the kit: 30 hits per key per process per fixed 60 s window, the 31st is limited
(`auth/rate-limit.ts:46-51`); the window does not slide and does not extend. A limited render calls no search and logs
nothing (`search/rate-limit.ts:17-19`). A direct loopback request is keyed on the address Next synthesises into
`x-forwarded-for`, or on `unknown`; either way one bucket per process. Real DEV readers arrive through the proxy with
their own address, so kit traffic on the cluster port cannot rate-limit them.

### 3.5 R11-388-06: the run-tag path and the deletion transaction

Path, confirmed end to end: env `AFLDB_NL_RUN_TAG` must equal the literal `accept` (`nl-run-tag.ts:34`); header
`x-afldb-run-tag`, value matching `^[a-z0-9][a-z0-9._-]{0,63}$` (`:11`, `:21`); read at `search/page.tsx:68-70`; passed
through `globalSearch` (`search.ts:750`) and `answerNlQuestion` (`nl/answer.ts:92-94`) to the insert (`nl/log.ts:166`).
**A server that does not accept the tag still writes the row, with `run_tag` NULL.** The write is deferred with
`after()` and its failure is swallowed (`log.ts:173-175`, `:179`), so counts lag the response and can fall short.
AFLW scope, a query under two characters and a limited render write nothing. Autocomplete reads only. No other P5
route writes `nl_search_log`; the feedback action writes `nl_search_feedback` and is never submitted.

References into `nl_search_log`, complete from `src/db/migrations/`:

| Reference | On delete | Check inside the transaction |
|---|---|---|
| `nl_search_log.parent_search_id` (047 `:66`) | NO ACTION, checked at end of statement | 0 rows whose parent is tagged and whose own tag is not `afldb-issue388-p5`. **Missing from the plan** |
| `nl_search_review.search_log_id` (047 `:105`) | NO ACTION | 0 reviews of tagged rows |
| `nl_search_feedback.client_ref` (049 `:63`) | no foreign key | 0 feedback rows joined by `client_ref` |
| `app_health_events.related_search_id` (052 `:49`) | SET NULL | 0 references to tagged rows |

The transaction: assert the database name; take the four table locks in migration 081's order (`:115-118`) so the zero
counts hold through the delete; count tagged rows and require the reconciled number; the four checks; delete; require
the same number deleted. All kit servers are stopped first. A `--check` mode prints the five counts without deleting
and runs after every pass, so a reference is found when it is made, not at S6. The tool refuses any tag but
`afldb-issue388-p5`. A tagged count **below** the reconciled number (a telemetry clear, a reload of DEV) aborts and
goes to the owner like any other mismatch.

### 3.6 R11-388-07: where DEV takes its environment, and the count-only check

`deploy/afldb.service:33` names one `EnvironmentFile`, `/home/arm/projects/afldb/.env`. The release-route drop-in
changes only the working directory (`release-route.conf:13-17`). `Environment=` sets `NODE_ENV` and `HOSTNAME` only
(`:66-67`). The supervisor forks each worker with its own environment plus a worker id (`server-cluster.mjs:69-70`).
`nlRunTagAccepted()` reads the variable at request time.

- **Binding check (reflects the running workers):** for the unit's main process and each of its direct children, the
  count of lines equal to `AFLDB_NL_RUN_TAG=accept` in that process's own environment (`/proc/<pid>/environ`, NUL
  separated), printing the count only. Process ids from `systemctl show -p MainPID afldb` and `pgrep -P`, never a
  command-line listing. PASS for "accepted" means 1 on **every** worker.
- **Corroborating:** the same count over the unit's `.env` (what a restart would load), and the unit's
  `EnvironmentFiles` and `DropInPaths` properties (paths only; never the `Environment` property).
- **Timing:** once now for planning; again after the `sync-dev.ps1` restart, immediately before the first `/search`
  request on the cluster. Only the second governs.
- **If accepted:** the first logging request is a single canary; the tagged count must rise by exactly one before any
  other is sent. **If not accepted:** the cluster sees `/search` and `/search?q=a` only, and the NL instances are
  declared loopback-only in the E7 and E8 tables. The run does not ask for DEV's configuration to be changed.

### 3.7 R11-388-17: telemetry volume

The estimate is sound in method and low in count. Avoidable volume, none of which weakens a criterion:

1. Body and SEO readers share one fetch per instance per build (10 loads become 5).
2. The overflow probe runs inside the capture's page load instead of loading the instance again (12 become 0).
3. The second HTML-compare run loads only the instances that differed in the first (4 become about 2).
4. A re-run after a fix covers the affected design and instances, not the full pass.

With these, about 25 loads per instance: 20 instances give about 500 a pass, so the plan's 1,500-2,000 stands only if
they are adopted. S3 records the planned count per pass from the real instance list; a pass whose ledger exceeds it by
more than 10% stops. Striking the live rate-limited state (R11-388-12) removes a further 90 or more rows per pass.

### 3.8 The P4 safeguards in plan 10.1, checked for a concrete control

| Safeguard | Control in the plan | Verdict |
|---|---|---|
| P4-F-CONN | Serial builds, three servers, slot check | Control exists but measures the wrong quantity (R11-388-08) |
| P4-S4a-1 | 404 theme skip; page-form selector; header forms outside `main`; state asserted first | Carried; state assertion extended to every reader (R11-388-03) |
| R10-388-01 | Static test (page-scoped or P5-only class); E9 shell geometry | Carried, concrete |
| P4-E1-LAYOUT | `app/layout-*.js` and `app/error-*.js` bytes in E1 | Carried, concrete |
| E1-mid | Rebuild when the first design lands | Carried, concrete |
| 404 error shell (S4a-F-004, R10-388-02) | Readers expect the shell; INFO class | Carried, concrete |
| P4-E8, P4-A21 | Census guard first; stop if disabled | Carried; role precondition added (R11-388-02) |
| Merge verification | `ls-remote` and the API | Carried; the fallback wording corrected (R11-388-01) |

E1 to E10 against section 4's P5 row: "no file under `src/search/` changed" is proven by E4 (the diff guard at four
points, the NL suites, subtree equality); "live-path proof" by E7. E5 is the plan's own addition and is sound with
R11-388-13. On the DEV cluster E7 is a Classic check and E8 a preview check; NL instances there depend on R11-388-07.

## 4. Facts the orchestrator must supply for the re-review

Each is read-only. None prints a secret, a DSN, an address or file content.

| # | Fact | Check | PASS condition |
|---|---|---|---|
| 1 | A-1: code at `0c75e90b` equals `03411d33` | `git diff --stat 03411d33 0c75e90b -- src tests deploy tools` | Empty output |
| 2 | A-3: DEV workers and the run tag | Detail 3.6: per-process environment count, the `.env` count, the unit's file and drop-in paths | Reported per worker. "Accepted" only if every worker reads 1. Re-run after the deploy |
| 3 | A-2: admin 21 | The census by id | Present, throwaway address, role `super_admin`, `must_change_password` false, 0 active sessions. Disabled is expected now and is not a failure |
| 4 | Effective Grid Solver audience | The stored setting, mapped by the rule in 3.2 | A value; `ROLE_RANK` comparison stated; the `public` case called out if it applies |
| 5 | Connection budget | `max_connections`, `superuser_reserved_connections`, the current connection count, and DEV's `AFLDB_WORKERS` and `AFLDB_POOL_MAX` (those two lines only) | The R11-388-08 arithmetic, with the number of 4-worker servers it allows |
| 6 | Telemetry baseline | Counts of rows tagged `afldb-issue388-p5` and `afldb-issue388-p4`; the four reference counts of 3.5 | 0 and 0; references 0 |
| 7 | Compare pair `a=6244&b=3786` | By id: both exist; each has NULL in at least one era-limited statistic; they share at least one match as opponents | All three hold, or a replacement pair |
| 8 | `/matches/4866` | Season before 1965; its player rows have NULL statistics; no Brownlow votes | Holds, or a replacement id |
| 9 | Other match instances | A 1931-1934 match with votes and NULL statistics; one with a period above 4; one with a missing period; a draw; NULL attendance | An id each, or "no instance" |
| 10 | E8 witness and cold match ids | A grand final of a completed season, and an id reserved as cold | Confirmed against each build's prerender manifest once the builds exist: witness present, cold absent |
| 11 | Venue instances | MCG match count and last page; the Victoria Park page that shows a NULL crowd; a venue with no match | Numbers and a page number, or "no instance" |
| 12 | `/players` instances | A row with NULL `clubNames`; the last page number | A filter that shows the row, or "no instance" |
| 13 | NL instances (after the kit exists, base build, tagged, paced, ledgered) | One phrasing per answer kind DEV answers; one per unanswerable headline; the legacy player and club questions with the NL engine declining; a matchup | Kind and headline recorded per phrasing; kinds with no DEV answer declared parity-only |
| 14 | Qualifying-matches tokens | Harvested from one tagged team-aggregate answer | One with rows, one empty, one malformed (404), one wrong grain (404) |
| 15 | AFLW-scope canary (base build) | One browser load of an AFLW-scope frame with a 2+ character query, tagged; wait idle; count | 0 new rows. Otherwise AFLW frames are logging instances everywhere |
| 16 | Normaliser self-compare (base build) | Two loads of one instance per answer kind, after the P5-I-13 pre-step | EQUAL on every kind |

## 5. What this review could not settle from the repository

- Whether Next 16 renders a dynamic page for a viewport link prefetch. The P4 record says it does not (R11-388-20);
  fact 15 confirms it for the one link that matters. It is library behaviour and this review holds no documentation
  tool: the orchestrator confirms it or relies on the canary.
- The exact value Next synthesises into `x-forwarded-for` for a direct loopback request. The repository states that it
  does (`revalidate-season/route.ts:60`); the conclusions in 3.4 hold for either value.
- Whether the frozen normaliser keeps the inlined flight data and how it masks Server Action ids (R11-388-10). Fact 16
  settles it empirically.
- Whether a stub that imports the client components reproduces the chunk partition (P5-I-7). E1-mid stands.
- Whether the public layout prints a signed-in account's identity on `/grid-solver` frames (3.2 item 5).
- Cites not opened: the three header components (P5-I-12), `reference/README.md` and `SPEC.md` (P5-I-14), the
  stylesheet line counts (P5-I-15), `club-archive/nav.ts:66-95` (P5-I-17), the Next documentation cite (P5-I-10), and
  the internals of `PlayerPicker` and `GridSolverForm` beyond their autocomplete call.
- That no P5 query module writes: `src/db/queries/search.ts` was checked; the others run on the read-only application
  role by the unit's own account (`deploy/afldb.service:36`), which was read, not exercised.
- Every live fact in section 4.

## 6. Re-review of the folded plan (12 Dec 2026)

Scope: the changed parts only. Plan `:9-13`, the section 9 merge paragraph, 10.1, 13 and 15 (uncommitted, on top of
`269ecf4b`); brief `:34`; issue rev 33 bullet and row, the section 4 P5 row and 7j; returns 01 and 03. Code re-opened:
`src/lib/site-settings.ts:294-298`, `:711-740`; `src/db/queries/site-settings.ts:31-50`, `:110-116`;
`src/lib/site-nav-model.ts:147-163`; `src/lib/auth/audience.ts:31-38`; `src/app/grid-solver/page.tsx:56-57`;
`src/app/search/page.tsx:34-76`, `:232-235`; `src/db/queries/search.ts:688`; `next.config.ts:84-87`, `:106`;
`src/db/client.ts:33-34`; `src/db/authClient.ts:47`; `deploy/afldb.service:82-88`; `deploy/release.mjs:73`, `:1528`;
`migrations/081:115-118`, `052:32`; `tests/site-design.test.ts:632-645`. Read-only: no command run, no agent spawned.
This section is the only text written.

### 6.1 Verdict

**PASS-WITH-MED.** 0 CRIT, 0 HIGH, 4 MED (R11-388-21 to -24), 3 LOW, 1 INFO. **S1 may start once the four MEDs are
folded into plan section 15; no further review.** None needs the owner: each is closed by a test, a kit control or a
corrected declaration inside the plan's scope and the three launch decisions.

The three questions put to this re-review:

1. **Grid Solver is `'public'` on DEV: is an owner decision needed? No; the orchestrator's judgment is upheld, with two
   corrections.** The restated E5 is what a live run can show. The nav entry under `'public'` is what 3.7 specifies
   (`toolNavFor`, `site-nav-model.ts:159-163`), and `getGridAudienceForNav` reads the same cached row as the gate
   (`queries/site-settings.ts:110-116`), so nav and gate cannot disagree. Anonymous `/grid-solver` captures are
   consistent with decision 2: the approval to use admin 21 for those captures goes unused, and no permission, setting
   or authentication behaviour changes. They also meet 5.6 item 3 as written, which withdraws the departure declared
   in 3.1 item 5. The corrections: one proof of the gate *is* obtainable without touching a stored setting and the
   plan does not take it (R11-388-22); and 15.3 misses a second consequence of `'public'` in `/search` (R11-388-21).
2. **A-3 does not hold: do E7 and E8 on DEV still meet 5.6 and 5.4? Yes; not a material scope change.** 5.6 is by
   definition a loopback proof in a disposable workspace on the DEV host (issue `:626-628`); all five items, NL
   instances included, are met there, where the tag is accepted. The cluster repeat of E7 is the plan's own addition.
   5.4 names ISR routes, a cold slug and soft navigation (issue `:604-612`); none needs a logging `/search`, and the
   P5 dynamic-route check keys on the witness and `private, no-store`, which `/search` and `/search?q=a` carry. The
   loopback-only NL proof is adequate and declared. What is missing is enforcement (R11-388-23).
3. **Slot arithmetic and `AFLDB_BUILD_WORKERS=4`: correct.** 100 - 3 = 97; DEV 4 x (10 + 3) = 52
   (`afldb.service:82-88`, `client.ts:34`, `authClient.ts:47`); 97 - 52 - 15 = 30. Single process at pool 3 = 6;
   four workers = 24; a build = 4 x (2 + 3) = 20 (`next.config.ts:84-87`, `:106`; `client.ts:33-34`). The allowed
   combinations are 26, 18 and 24. The variable sets only `experimental.cpus`, a worker count. Both sides of every E1
   pair are built with the same value, so it cannot by itself produce a Classic difference; the E9 reference (P4
   frames) is geometry, and the cluster build (`release.mjs`, default 1 worker) is never byte-compared with a
   loopback build. The 15-slot margin in place of this review's 20 is accepted: the budget is worst case on both
   sides and the live refuse-under-20 read is kept.

### 6.2 Fold status

| Finding | Status | Note |
|---|---|---|
| R11-388-01 | Folded correctly | Plan `:11-12`, `:231-235`, `:261`, `:316-335`; brief `:34`; 7j. Residue: R11-388-26 |
| R11-388-02 | Folded correctly | 15.9 carries every control of 3.2. Under `'public'` no design workspace needs a sign-in for `/grid-solver` |
| R11-388-03 | **Folded with a gap** | The pacer changed from "rolling minute" to "fixed 60 s window": R11-388-24 |
| R11-388-04 | Folded correctly | 15.6, 15.10. Stricter than 3.5 (plain equality): a swallowed log write stops the pass, which is right |
| R11-388-05 | Folded correctly | LOW gap in R11-388-27 (swallowed beacons counted and reported) |
| R11-388-06 | Folded correctly | Four checks, the four locks of 081 in order, `--check`. LOW gaps in R11-388-27 |
| R11-388-07 | **Folded with a gap** | The reading and its timing are right; the restriction that follows is prose only: R11-388-23 |
| R11-388-08 | Folded correctly | Numbers confirmed (6.1 item 3). Notes: R11-388-25 |
| R11-388-09 | Folded correctly | 15.4: tokens for all eight pages, the import test, the resolver mock |
| R11-388-10 | Folded correctly | 15.8 |
| R11-388-11 | Folded with a LOW gap | The open-list frames carry no viewport or theme (R11-388-27) |
| R11-388-12 | Folded correctly | 15.2 |
| R11-388-13 | **Folded with a gap** | Restated correctly for `'public'`; the substitutes are static only: R11-388-22 |
| R11-388-14 | Folded correctly | 15.2 |
| R11-388-15 | **Folded with a gap** | The `refineHref` statement is reversed under `'public'`: R11-388-21 |
| R11-388-16 | Folded correctly | 15.9, and by reference in 15.2 |
| R11-388-17 | Folded correctly | 15.6 |
| P5-O-01 | **Folded with gaps** | "No owner decision" upheld. 15.3 is incomplete: R11-388-21, R11-388-22 |

Review section 4 facts: 1 to 6 supplied and read (returns 01, 03). 7 to 12 are the DB-only lookups of 15.10; 13 to 16
follow the kit. None blocks S1.

### 6.3 New findings

| ID | Grade | Evidence | Statement | Disposition and when it binds |
|---|---|---|---|---|
| R11-388-21 | MED | `search/page.tsx:48-56`, `:232-235`; `queries/search.ts:688`; `site-settings.ts:714-716`, `:727-740`, `:294-298`; `tests/site-design.test.ts:632-645`; plan 15.3, 15.9 | **15.3 is incomplete.** (a) Under `'public'` `/search` sets `canReachGridSolver` for every visitor without reading a session, so the legacy player-question answer carries the refine link **anonymously**. 15.3 and 15.9 still call it a signed-in S4b frame: that frame would be byte-identical to the anonymous one, and the state with no live instance is the one **without** the link. A spec written from the plan asserts the link absent on anonymous frames, or the evidence records a state as shown live that was not. (b) `'public'` is so far a deduction: `fromStore` parses once and relies on the driver having parsed jsonb first. The repository's test says so; the comment at `:714-716` says the driver returns raw text, under which the stored text decodes to a quoted string and falls back to `super_admin`. This review cannot settle driver behaviour. | (a) Swap the declarations: an anonymous legacy player-question frame asserts the link present; "without the link" is parity only; strike the S4b refine frame. **Before S1b and the S3a spec.** (b) The first request to the base build at E1-early is an anonymous `/grid-solver` plus the Classic nav: expect 200 and the entry, recorded. A redirect voids 15.3 and the P5-I-5 text applies (captures under admin 21 at S4b, already inside decision 2). (c) Each pass that loads `/grid-solver` or `/search` records the stored value (read-only) first; a change stops the pass, and E9's P4 reference frames (taken after the 10 Dec save) are then not comparable. (d) One line in the S4b reactivation request tells the owner the audience on DEV is public and unchanged by the run |
| R11-388-22 | MED | Plan 15.3; `audience.ts:32`; `grid-solver/page.tsx:56-57`; review 3.3 (no suite imports this page) | **The gate has no behavioural proof on the design path.** With the audience public, base, candidate and every design build answer 200 to everyone, so an S1a edit that weakens `:56-57` (the `await` dropped, the argument changed) passes every live P5 check and the token-order test, which sees only that `requireAudience(` precedes the branch. It would surface where the audience is not public, after a design is made live. | A DB-free case in an existing suite (the page-import pattern of `tests/unit/qualifying-matches-gate.test.ts:126-147`, or the P5 block of `tests/site-design.test.ts`): settings mocked to `super_admin`, `admin` and `contributor`; `requireAudience` mocked to reject with a sentinel; assert the page rejects with it, was called with the stored value, and that the resolver, the dispatcher and `solveCellRows` were never called, for Classic and each design. Add to the section 3 guard: `git diff --numstat 0c75e90b -- <the eight pages>` shows 0 deleted lines at S1a, S2 close, S5 and the PR head. Amend the last sentence of the 7j P5-O-01 row. **S1a** |
| R11-388-23 | MED | Plan `:279-281`, 15.6 (`:464-467`); return 01 `:38-40`; `search/page.tsx:34-36`, `:72-76`; `src/app/page.tsx:203`; review 3.5 | **"Non-logging instances only" on the cluster is a rule nothing enforces.** If the S6 cluster passes reuse the loopback instance list with the base URL changed, or a cluster browser submits a header form or follows the home page's `/search?q=` link, each request writes one `nl_search_log` row with `run_tag` NULL: outside decision 1, not deletable by the run, and invisible to a ledger that counts tagged rows. | (1) The kit's request layer has a target class. For the cluster it refuses, before sending, any `/search` URL whose trimmed `q` has 2 or more characters and whose `scope` is not exactly `aflw`; every cluster browser context aborts the same requests at the network layer (navigation, submit, prefetch) and records each abort. A kit self-test (allowed and refused URLs) passes before S6. (2) Around each cluster pass: total `nl_search_log` rows (any tag) and `app_health_events` rows, before and after; expected delta 0; a delta is reported to the owner as a count and nothing is deleted. (3) `scope=aflw` on the cluster rests on the S4a reconciliation having held on the candidate and each design build with AFLW frames outside the ledger; the base canary proves base only. **S3a (kit) and S6** |
| R11-388-24 | MED | Plan 15.5 (`:440-441`); `auth/rate-limit.ts:34-52` (window fixed from the first hit) | **A fixed pacer window does not bound the limiter's window.** 25 loads at the end of one pacer window and 25 at the start of the next are 50 inside one limiter window: the 31st renders "Too many searches". The frame FAILs and logs nothing, so the ledger no longer reconciles and the pass stops. Loud, but it produces live the state the plan struck, and costs a pass. | The pacer is sliding: no more than 25 loads in any trailing 60 s per port (equivalently, at least 2.5 s between logging loads). **S3a** |
| R11-388-25 | LOW | Plan 15.7, `:347`; `p4/tools/serve.sh`; `release.mjs:73` | Notes on the budget. The four-worker server is not "`site-design-check` only": 5.4 item 2 needs two workers, so the S4b E8 uses it too (still 24, alone). The `.env` copy carries DEV's 4 workers and pool 10, so the kit should cost a running server from its real child count and pool, not the intended ones. The build wrapper should record the worker cap per build and E1 refuse a pair that differs. `:347` cites 15.6 for the budget in 15.7. | None required |
| R11-388-26 | LOW | Plan `:359-365`, `:42`, `:195`, `:215` | Residue: the option menus for decisions 2 and 3 and "the orchestrator quotes the owner's words here" still follow the verbatim quote; three body lines are corrected only through section 15's precedence clause. | None required |
| R11-388-27 | LOW | Plan 15.5, 15.6; `052:32`; `081:115-118` | Small omissions against 3.5 and the findings: the beacon sink does not say swallowed beacons are counted and reported; "no kit step opens the Super Admin clear-telemetry action" is not carried; the delete transaction sets no `lock_timeout` (its `SHARE ROW EXCLUSIVE` locks queue ahead of the DEV service's inserts); the open-list frames name no viewport or theme (review: 1440 and 390, light and dark, or declared `VISUAL: UNVERIFIED`). The `app_health_events` time column is `at`; the table is migration 052, not 049 or 081. | None required |
| R11-388-28 | INFO | `next.config.ts:71-87`; `docs/deployment.md:547-550` | That `experimental.cpus` bounds every build-time worker pool is the repository's own statement, not confirmed against Next documentation (no documentation tool here). The live connection read and the margin absorb an error. | The orchestrator may confirm it |
