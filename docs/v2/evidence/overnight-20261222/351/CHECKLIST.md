# CAND-M production release checklist (ISSUE-351), Stream A, 22–23 Dec 2026

Classes: **DONE** completed and verified (evidence linked) · **IMPL** implementable overnight (status given) · **OWNER** waiting on
an owner decision · **PROD** waiting on production access (owner; this stream has none) · **SCHED** waiting on scheduled evidence ·
**BLOCKER** genuine release blocker (no window is GO until met). An item can carry two classes. Paths are relative to
`docs/v2/evidence/`. "Tonight" = verified by this stream on 22–23 Dec (RELEASE-PACK §1) or by the coordinator's read-only production
read (`D:\tmp\overnight-20261222\coord\PROD-LEDGER.md`, 22 Dec 22:27 AEDT).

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
| A9 | Independent release review of `a21eeb05..3439bb3f` (RUNBOOK §5 item 8a) | BLOCKER · OWNER | Stream B is reviewing tonight (coordinator holds the result); the owner decides whether it is the 8a review or credits the per-issue reviews in writing |
| A10 | Astra's review of the re-pin `bb6bcb24` (item 8b), the dated revision, and the qualification pin | BLOCKER | external; one combined head recommended (SCHEDULE C10) |
| A11 | Dated revision (seven literals, wrapper release rule, `P_VERIFY`, `SREV4`, harness reruns) | BLOCKER · OWNER (D-R3) | SCHEDULE §5 checklist; prepared after the date is chosen |
| A12 | `APPROVAL-<D>.md`, merge commit, tag move (tag peels to `0ace82f6` today, `main` is `4c39faa9`: §0a STOPs) | BLOCKER · OWNER | RUNBOOK §5 item 5, §6 |
| A13 | Stale PINS.md lines (`:176` TC_EVIDENCE names CAND5; `:177` dated-core text) | IMPL (not done: packet bytes are not changed by this stream) | fix in the dated revision (RELEASE-PACK §14) |
| A14 | Mechanical D-R5 guard (wrapper reads `current/release.json` `migrationHead`) | OWNER (optional; new candidate) | repin README §6:118-119; recommendation: not before 1 Jan |
| A15 | `TREE_APP_DEV` re-pin from DEV vs `TREE_APP_CAND` self-pin | OWNER (with the dated revision) | repin README §11 |

## B. Production state and production work

| # | Item | Class | Evidence / next action |
|---|---|---|---|
| B1 | Serving `7d92042fd110-XWruOm_9nLCSMY8nGPqYU`; `release.json` `migrationHead` = 118 (item 12 / G-011) | DONE (coordinator, tonight) | PROD-LEDGER.md; P1 re-reads |
| B2 | DB identity (oid 66668, sysid 7674454702926115004, 16/main) and live ledger 118, digest `e3ffb49e…` | DONE (coordinator, tonight) | PROD-LEDGER.md |
| B3 | `previous` link, checkout HEAD/cleanliness, `.env` holds `AFLDB_OWNER_DATABASE_URL` once and no `AFLDB_SITE_DESIGN` | PROD | P1 on the day (not read tonight) |
| B4 | OWNER-PROCEDURE Phase 0 (production root console; root may be locked: :472-480) | BLOCKER · PROD | owner; any outage choice is the owner's |
| B5 | Phases 1–3 (admin account, owner checks, sealed backup + verifier `--role prod`, published pull source) | BLOCKER · PROD | owner, attended |
| B6 | **Phase 4** (removes production `arm`'s sudo; G0 acceptance requires its PASS: `afldb-gate-accept.sh`:196-205) | BLOCKER · OWNER · PROD | owner approval then 4.0–4.6; missing from the 22 Dec schedule (D-R2-OPTIONS §1) |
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
| E1 | Sitting D: rows 0–15 | BLOCKER until A9–A12, B4–B6, C3–C6 | SCHEDULE §4 |
| E2 | Row N on D+1 | SCHED | RUNBOOK row N |
| E3 | D-R4 records commit (release base 118 → 119, pending empty) after acceptance | OWNER (decided) · SCHED | RUNBOOK §5 item 11 |
| E4 | Post-release monitoring incl. `site.frontend_design` | SCHED | RELEASE-PACK §12 |
