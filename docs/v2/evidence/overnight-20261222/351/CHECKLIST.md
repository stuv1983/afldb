# CAND-M production release checklist (ISSUE-351), Stream A, 22–23 Dec 2026

Classes: **DONE** completed and verified (evidence linked) · **IMPL** implementable overnight (status given) · **OWNER** waiting on
an owner decision · **PROD** waiting on production access (owner; this stream has none) · **SCHED** waiting on scheduled evidence ·
**BLOCKER** genuine release blocker (no window is GO until met). An item can carry two classes. Paths are relative to
`docs/v2/evidence/`. "Tonight" = verified by this stream on 22–23 Dec (RELEASE-PACK §1) or by the coordinator's read-only production
read (`docs/v2/evidence/overnight-20261222/coord/PROD-LEDGER.md`, 22 Dec 22:27 AEDT).

## A. Candidate and packet

| # | Item | Class | Evidence / next action |
|---|---|---|---|
| A1 | CAND-M `3439bb3f`, tree `2a75e8b5`, `release.mjs` `06d79995…`, lock `b00efd0c…`, migration 119 `506dc73e…`, ledger digests `e8692e64…`/`e3ffb49e…` | DONE (tonight) | RELEASE-PACK §1 |
| A2 | Profile ledger contract equals the tree | DONE (tonight; also tests 223/0 on 22 Dec) | `issue351-candm-repin-20261222/README.md` §1, §3 |
| A3 | CAND-M qualification: typecheck 0, lint gate 0, ledger suites 223/0; DB-free unit 14,464 passed with 119 environmental failures (20 snapshot tests unrun) | DONE, qualified by that statement | repin README §3:36-46 (G-015) |
| A4 | Lifecycle on the 22 Dec production dump: 48/49 rows as wanted; Classic baked from db; rollback on 119 | DONE | repin README §4 |
| A5 | Packet re-pin `SREV4` `bb6bcb24`, manifest `f8a32c8b…`, present unchanged on `main` `4c39faa9` | DONE (tonight) | RELEASE-PACK §1 |
| A6 | Independent review 2 of the re-pin: PASS-WITH-MED, MED fixed | DONE | repin README §10 |
| A7 | `TC_EVIDENCE` names CAND-M | DONE (tonight) | `r1-p3-build.sh`:129 |
| A8 | Verify packet `P_VERIFY` `f0b2da80…` = OWNER-PROCEDURE's pin | DONE (tonight) | RELEASE-PACK §1 |
| A9 | Independent release review of `a21eeb05..3439bb3f` (RUNBOOK §5 item 8a) | DONE (23 Dec) | Satisfied by the consolidated independent CAND-M review `docs/v2/evidence/overnight-20261222/coord/CANDM-REVIEW-CONSOLIDATED.md` (three Fable reviewers, B1/B2/B3): **READY-WITH-CONDITIONS, 0 CRIT, 0 HIGH, 0 MED, 11 LOW, 21 INFO**. It covered the larger, true release delta `7d92042f..3439bb3f` (8,191 files; 724 code-side by the "692" rule; "692" reconciled: 697 code-side files in `a21eeb05..3439bb3f` less five root tracking files). Its five sitting conditions are A16–A20. Astra's 8b review (A10) is separate and still owed |
| A16 | Review condition 1 (Classic proof chain): `resolve-site-design.ts --check` prints classic before the build; build log `site design baked: classic (source db)`; `release.json` records classic; no `AFLDB_SITE_DESIGN` in production `.env`; promote logs `site design unchanged: classic`; `--accept-site-design` NOT passed | SCHED (sitting) | already enforced by P1 (count), P3 (resolver STOP), P3b (`siteDesign` classic/db) and row 8 (no row passes the flag); the sitting record copies the promote line (RELEASE-PACK §7) |
| A17 | Review condition 2 (B1-005): read free disk on the production release root before the build (the `git archive` build tree grows 423 MB → 638 MB) | SCHED · PROD (sitting; owner reading on a day before) | not a packet row today: read-only `df -h /home/arm/afldb-releases /home/arm/backups /tmp; free -m` **before P1** (SCHEDULE §4, 19:20); below the OD-14 floor (proposed 10 GB free, 2,400 MB MemAvailable: CAND-M's build itself refuses below 6 GB and 2,100 MB, after row 5a) STOP before P2; a second read before row 6 for the record; an owner read-only reading on a day before the sitting; all in the sitting record |
| A18 | Review condition 3 (B1-003): owner acceptance of migration 119's production `afldb_app` SELECT on `player_link_resolutions` and `data_overrides` | BLOCKER · OWNER | OWNER-DECISIONS OD-12; the §6 statement names the migration but does not record this acceptance |
| A19 | Review condition 4 (B1-004): Stream V's clean run closes the lifecycle `q-unit` row with a per-test report | BLOCKER until Stream V reports · SCHED | code-identical `7b129a54` passed 14,624/0/22 (review); Stream V's result is the closure evidence (its return was empty when review RA ran) |
| A20 | Review condition 5 (B1-006): watch the first scheduled settle after the release (stale comment at `deploy/afldb-settle-afltables.sh`:112 after the `AFLDB_SKIP_DOTENV=1` change; no functional effect found) | SCHED (D+1 04:30/05:00) | RELEASE-PACK §12 |
| A21 | Optional B2-001: build production with `AFLDB_SITE_DESIGN=classic` (source `env`) | OWNER (optional) | OWNER-DECISIONS OD-13; recommendation: **do not change the packet this late** (needs a new `SREV4`: P1 STOPs on any `AFLDB_SITE_DESIGN` line, P3 and P3b require source `db`) |
| A10 | Astra's review of the re-pin `bb6bcb24` (item 8b), the dated revision (both commits: Wed 30 and the stacked Thu 31 variant), and the qualification pin | BLOCKER | external; **8b to start Wed 23 Dec on `bb6bcb24`**, the dated diff and pin on the SCHEDULE §3.1 "Astra" day (OWNER-DECISIONS OD-6); not replaced by the consolidated review (A9) |
| A11 | Dated revision (seven literals, wrapper release rule, `P_VERIFY`, `SREV4`, harness reruns) | BLOCKER · OWNER (D-R3) | SCHEDULE §5 checklist; prepared after the date is chosen |
| A12 | `APPROVAL-<D>.md`, merge commit, tag move (tag peels to `0ace82f6` today, `main` is `4c39faa9`: §0a STOPs) | BLOCKER · OWNER | RUNBOOK §5 item 5, §6 |
| A12a | `main` frozen from the tag move until row N closes on D+1 (the overnight merges and other pending PRs land before the tag move; the coordinator holds every other PR) | OWNER (OD-15) | SCHEDULE C11; any commit on `main` makes `ws-accept` answer `failed=authority` |
| A13 | Stale PINS.md lines (`:176` TC_EVIDENCE names CAND5; `:177` dated-core text) | IMPL (not done: packet bytes are not changed by this stream) | fix in the dated revision (RELEASE-PACK §14) |
| A14 | Mechanical D-R5 guard (wrapper reads `current/release.json` `migrationHead`) | OWNER (optional; new candidate) | repin README §6:118-119; recommendation: not before 1 Jan |
| A15 | `TREE_APP_DEV` re-pin from DEV vs `TREE_APP_CAND` self-pin | OWNER (with the dated revision) | repin README §11 |
| A15a | RUNBOOK §5 item 10 (DEV Classic evidence) met by the owner's recorded decision; items 10 and 12 texts stale | OWNER | OWNER-DECISIONS OD-7a; RELEASE-PACK §14 |

## B. Production state and production work

| # | Item | Class | Evidence / next action |
|---|---|---|---|
| B1 | Serving `7d92042fd110-XWruOm_9nLCSMY8nGPqYU`; `release.json` `migrationHead` = 118 (item 12 / G-011) | DONE (coordinator, tonight) | PROD-LEDGER.md; P1 re-reads |
| B2 | DB identity (oid 66668, sysid 7674454702926115004, 16/main) and live ledger 118, digest `e3ffb49e…` | DONE (coordinator, tonight) | PROD-LEDGER.md |
| B3 | `previous` link, checkout HEAD/cleanliness, `.env` holds `AFLDB_OWNER_DATABASE_URL` once and no `AFLDB_SITE_DESIGN` | PROD | P1 on the day (not read tonight) |
| B4 | OWNER-PROCEDURE Phase 0 (production root console; UNKNOWN whether it works; root may be locked: :472-480) | BLOCKER · PROD · OWNER | owner; the first schedule risk (SCHEDULE C2). If root is locked, routes (i)/(ii) reboot production: in substance the R6 reboot ISSUE-351 holds NO-GO; no recommendation to reboot (OWNER-DECISIONS OD-4: preconditions for an ungated reboot, or no release before 1 Jan) |
| B5 | Phases 1–3 (admin account, owner checks, sealed backup + verifier `--role prod`, published pull source) | BLOCKER · PROD | owner, attended; complete by the SCHEDULE §3.1 date (Mon 28 evening at the latest) |
| B5a | E1 pull source switched with Phase 3 (streamanator key's forced command → `rrsync -ro /var/lib/afldb-backup/published`, same owner session); first post-switch night verified (END rc=0 and a new dump on streamanator); owner read-only check of what probes backup freshness between Phase 3 and P2 (SCHEDULE C2a) | BLOCKER · PROD | SCHEDULE C2; D-R2-OPTIONS F6, §7.1. Without it production has no nightly off-host copy from the Phase 3 night until M's first night |
| B6 | **Phase 4** (removes production `arm`'s sudo; G0 acceptance requires its PASS: `afldb-gate-accept.sh`:196-205) | BLOCKER · OWNER · PROD | owner approval then 4.0–4.6 by the SCHEDULE §3.1 "Phase 4 by" day; missing from the 22 Dec schedule (D-R2-OPTIONS §1). After it, row 9 and row R restarts are the owner's [ADM-ROOT] steps |
| B7 | Production firewall admits SSH from the new endpoint's address | PROD · OWNER | not readable by this stream |
| B8 | ISSUE-351's own host policy (R1, D-HO-1/4/6) and R6 reboot | out of scope of this release | ISSUE-351 stays open after the release for them |

## C. Off-host endpoint (D-R2)

| # | Item | Class | Evidence / next action |
|---|---|---|---|
| C1 | Read-only streamanator facts (groups, sudo, storage, snapshots, media, timers, installed pull bytes) | DONE (tonight) | `STREAMANATOR-INSPECT-20261222.txt`; D-R2-OPTIONS §2 |
| C2 | Options analysis, residual risks, owner texts | DONE (tonight) | D-R2-OPTIONS.md |
| C3 | D-R2 decision | BLOCKER · OWNER | OWNER-DECISIONS OD-1 |
| C4 | Endpoint provisioned and installed (verifier, r10 pull, pull key on production) | BLOCKER · PROD/OWNER | D-R2-OPTIONS §7.2 |
| C5 | First qualifying 03:10 night; `candidate-version`/`candidate-g0` exit 3 | BLOCKER · SCHED | SCHEDULE C4–C5 |
| C6 | Qualification record, second reader, pin commit | BLOCKER · OWNER | QUALIFY-OFFHOST §4 |
| C7 | streamanator's installed pull is r9 (`2ebac1c0`/`a3775aea`); repository r10 is `fd81ca85`/`d9544e26` | finding; matters only for Options 1/3 | D-R2-OPTIONS F5 |
| C8 | New verifier/receipt tool | IMPL — **not built** | not warranted for this release: the reviewed G0B already binds receipts to production's sha256, a root cron dispatch, a root re-hash and a nonce; the streamanator gaps are privilege facts no script fixes; design kept as control C9 in D-R2-OPTIONS §4 |

## D. Release content acceptance

| # | Item | Class | Evidence / next action |
|---|---|---|---|
| D1 | Classic preservation: production cannot hold a design row (no `frontend_design` at `7d92042f`); P1/P3/P3b/promote refusals | DONE (source, tonight) · SCHED (P3 resolver on the day) | RELEASE-PACK §7 |
| D2 | DEV serves CAND-M's application tree with Classic (`210ebdc6e781-5U-E3z1ZQ8rxgktERSecF`) | DONE | repin README §11 |
| D3 | ISSUE-410 code and DEV | DONE | ISSUE-410 resolved 22 Dec |
| D4 | ISSUE-410 production verification (profiles before and after 11:00 AEDT 1 Jan) | SCHED · PROD | RELEASE-PACK §8; production slugs unverified |
| D5 | ISSUE-367 acceptance rows 4, 11, 14 (`UNACCEPTED_YEARS` from P1; test evidence if `none`) | SCHED (sitting) | RELEASE-PACK §9 |
| D6 | ISSUE-376 acceptance (unchanged season-only fan-out live; Astra's observation for the profile fan-out) | SCHED (sitting) | RELEASE-PACK §9 |
| D7 | ISSUE-383 re-key + `club_bf` reload; ISSUE-384 first-kick-goal reload | OWNER (own approvals, after the release) · PROD | `closeout-20261208/RELEASE-DATA-STEPS-383-384.md`; tools byte-unchanged since `a34e20df`/`6a580aa5` (tonight) |
| D8 | Re-rehearse D7 and ISSUE-408 at CAND-M on a fresh production-dump copy (isolated cluster) | IMPL — **deferred**, not done this stream | off the 1 Jan path; needs the git-ignored 384 extract (`8f234f3b…`); propose for a later stream before those approvals |
| D9 | ISSUE-408 production packets 00/01/02 | OWNER · PROD (after this release; its precondition "PR #83 live" is met by CAND-M) | `issue-404-406-20261220/data-repair/` |
| D10 | ISSUE-417 (design form re-saves stale value) ships in CAND-M | OWNER (advisory) | OWNER-DECISIONS OD-8 |

## E. Sitting, after-care

| # | Item | Class | Evidence / next action |
|---|---|---|---|
| E1 | Sitting D: rows 0–15 | BLOCKER until A10–A12, A12a, A15a, A18, A19, B4–B6 (incl. B5a), C3–C6 | SCHEDULE §4 |
| E2 | Row N on D+1 | SCHED | RUNBOOK row N |
| E3 | D-R4 records commit (release base 118 → 119, pending empty) after acceptance | OWNER (decided) · SCHED | RUNBOOK §5 item 11 |
| E4 | Post-release monitoring incl. `site.frontend_design` | SCHED | RELEASE-PACK §12 |
