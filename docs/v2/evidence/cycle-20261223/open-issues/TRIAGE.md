# Open-issue triage at `main` `8aaf8be0` (cycle 23 Dec 2026, Stream O)

Scope: AFLDB-ISSUE-332, 352, 357, 362, 367, 376, 383, 384, 405, 408, 409, and 406 beyond the G-1/G-2 work (that work is
in [`../406/README.md`](../406/README.md)). Authorised scope for this stream: no production contact, no shared database
writes, no design activation, no admin enablement, no owner decision pre-empted. Each row was checked against the
repository at `8aaf8be0` and, where it matters for the release, against CAND-M `3439bb3f`
(`git merge-base --is-ancestor <commit> 3439bb3f`), not only against the ledger text. Nothing was closed or reopened;
no issue ID was allocated.

## Summary

| Issue | Sev | State at `8aaf8be0` | Independently actionable now (in scope) | Blocked by |
|---|---|---|---|---|
| 332 AFL API 2027 operations | Medium | G0, G0b, G0c MET (21-22 Dec); G1–G7 outstanding | Nothing | Date: G1–G7 are seasonal gates from the first 2027 match (Round 1, Wed 17 Mar 2027; 2027 declares no Opening Round) |
| 352 backup / off-host recovery | Medium | Scheduled backup, weekly verification, off-host pull verified; D-HO-7 open | Nothing for this stream: **owned by Stream R this cycle** (351/352 release and backup analysis) | Owner: D-HO-7 at R7, on or after Thu 7 Jan 2027; endpoint qualification is ISSUE-351's (Stream R) |
| 357 ISR cache limits | Medium | Phase A (dry-run prune timer, disk alarm) installed on production 6 Dec; beta gate ON; the 14-day assessment has been due since Sun 20 Dec 13:37 AEDT | Done here: the assessment helper re-run on its own fixtures on streamanator (gawk 5.2.1) reproduces its recorded output; nothing else | Production access: the assessment needs the production prune journal (`journalctl -u afldb-isr-prune …`), read by the owner or under a production-read authorisation; then Phase B deletion and any beta-gate change are separate owner decisions |
| 362 auth / log hygiene | Low | R4 live; R5 retained logs; disposal approved (Option 1) for the first attended sitting on or after Thu 7 Jan 2027 | Done here: the review helper `r5-retained-paths.sh` still matches its pin `ba5ccc17…` at `8aaf8be0` | Date + production `sudo`: the disposal sitting (owner) on or after 7 Jan 2027 |
| 367 Brownlow unaccepted votes | High | Fix `17822b29` in `main` and in CAND-M; correction met by test evidence | Done here: the two 367 integration suites on a fresh seeded base (see Tests) | Production release (ISSUE-351, CAND-M) and its §5 acceptance |
| 376 award fan-out | Medium | Fix `805c55fd` (in `17822b29`) in `main` and CAND-M | Done here: `settle-season-revalidation` runs in the full DB-free suite (see Tests) | Production release (ISSUE-351) and §5 |
| 383 Bears B&F label | Low | `a34e20df` in `main` and CAND-M; DEV done; production steps written and rehearsed | Done here: `awards-reload-links` integration on a fresh seeded base | Production release, then the re-key step and club_bf reload under their own approval (OD-9); the `AFLDB_OWNER_DATABASE_URL` presence check on production before the window |
| 384 FKG round labels | Low | Display and link derivation in CAND-M; A-01 residual / B2-006 fix `bcc49760` (PR #107) in `main`, **not in CAND-M** | Nothing to implement (B-1 is an owner choice). Observation below | Production first-kick-goal reload after the release (OD-9); owner choice B-1 |
| 405 design activation | Low | Classic the only LIVE design on DEV and production; A–E untouched | Nothing (every A step needs an owner authorisation and writes shared DEV) | Owner: whether and when to authorise A1 on DEV |
| 408 ISSUE-404 production data | Low | Packets 00/01/02 written and rehearsed; precondition `3d3b89fb` is in CAND-M | Nothing | Production release containing `3d3b89fb` live first; owner approval, window, fresh restore-verified backup |
| 409 DEV 2026 coach rows | Low | Proposal only | Nothing (each option is an owner choice; writing a DEV variant of the reviewed O1 writer would pre-empt it) | Owner: DEV variant, refresh, or accept the divergence |
| 406 (beyond G-1/G-2) | Low | Admin rail fix merged (PR #109); Firefox root approach and WebKit open | See [`../406/README.md`](../406/README.md) for what this stream measured | Owner: Firefox approach on public Classic pages; Safari on real hardware |

## Per issue

### AFLDB-ISSUE-332 — AFL API 2027 season operations
- **Current state:** G0 (2027 opened on production through ISSUE-350, 21 Dec), G0b (automated liveness route, signed by
  the owner 21 Dec) and G0c (first nightly after the opening, 22 Dec, batch 136 `completed`) are MET
  (`docs/v2/evidence/issue350-g0c-20261222/README.md`). The hourly settle check and its alarm route are live.
- **Actionable now:** nothing. Every remaining gate observes a real 2027 round.
- **Blocked by:** date. G1–G7 run from the first 2027 match (Round 1, Wed 17 Mar 2027; 2027 declares no Opening Round).

### AFLDB-ISSUE-352 — Scheduled backup, restore verification, off-host copy
- **Current state:** the scheduled backup, the weekly restore verification and the daily off-host pull are verified
  (no gap since the 9 Dec backfill). D-HO-7 at R7 remains.
- **This cycle:** Stream R owns 351/352 release and backup analysis; this stream did no 352 work.
- **Blocked by:** owner D-HO-7 at R7, on or after Thu 7 Jan 2027; the off-host endpoint question belongs to ISSUE-351.

### AFLDB-ISSUE-357 — ISR persists a page per non-canonical id and per 404 path
- **Current state:** Phase A installed on production 6 Dec (dry-run prune timer every 15 min, disk alarm, delivery
  confirmed by the owner). The beta gate is ON, which is the condition under which the residual was accepted (Q6, 22 Nov).
  The 14-day dry-run assessment has been due since Sun 20 Dec 2026 after 13:37 AEDT; the overnight cycle did not run it
  because it needs a production journal read.
- **Checked here (no production contact):** `docs/v2/evidence/closeout-20261208/i357/assess-phase-a.sh` and
  `fixtures-test.sh` match their `SHA256SUMS` (`7e295e10…`, `a12cba4d…`). Re-run on streamanator (GNU Awk 5.2.1) with
  only the script path changed: rc 0, output identical to the recorded `fixtures-test.out` except the recorded file's
  first line, which is a `sha256sum` of the old `/tmp` copy. So the assessment is ready to run on the journal text as
  soon as someone authorised reads it.
- **Exact next action (owner, or a production-read authorisation):** on production,
  `journalctl -u afldb-isr-prune --since '2026-12-06 13:22:12' -o short-iso | grep 'afldb-isr-prune: '` and pipe it to
  `sh assess-phase-a.sh` (with `EXPECT_TARGET` set to the serving release's app directory); if production's awk lacks
  `mktime`, copy the journal text to streamanator and run it there. Then the owner decides Phase B and the gate.
- **Not changed:** the comment in `deploy/afldb-disk-check.sh:11` still names the old `/bin/sh …alarm-email.sh` form; it
  was left at its reviewed, installed bytes on purpose (7 Dec record), and changing it now would make the installed
  script differ from the repository. No action.

### AFLDB-ISSUE-362 — Auth and log hygiene
- **Current state:** R4 (Caddy log filter) live since 22 Nov; the pre-fix logs are retained root-only in
  `/var/log/afldb-r5-prefix-retained-20261124`; the owner approved Option 1 (8 Dec): dispose at the first attended
  sitting on or after Thu 7 Jan 2027. Trace masking (`2bec8060`) is in CAND-M and stays inert while tracing is off.
- **Checked here:** `docs/v2/evidence/backlog-20261121/r5-20270107/r5-retained-paths.sh` sha256 is
  `ba5ccc178387849a846063040952dbccf922aeddae3b435b23218949da7398ed`, equal to the pin the disposal method names.
- **Blocked by:** date and production `sudo` (owner). Resolves when the disposal is recorded.

### AFLDB-ISSUE-367 — Brownlow year page publishes unaccepted votes (High)
- **Current state:** fix `2ebfb2da` / `295c55c4`, published in `17822b29`, is in `main` and in CAND-M; the correction
  criterion is met by test evidence (17/17 vs 6/17 on the base).
- **Checked here:** see Tests (the two integration suites that carry the 367 cases, on a fresh seeded base of `8aaf8be0`).
- **Blocked by:** the production release of CAND-M (ISSUE-351, owner decisions OD-1..OD-15) and its runbook §5
  acceptance (2026 pages unchanged, genuine 404 controls; P1 printed `UNACCEPTED_YEARS none`, so the live control falls
  back to the test evidence).

### AFLDB-ISSUE-376 — Award correction fan-out omits cached player profiles
- **Current state:** fix `805c55fd` (in `17822b29`) in `main` and CAND-M: `revalidate-season` accepts up to
  `MAX_REVALIDATE_PLAYER_PATHS` canonical player paths (`src/app/api/internal/revalidate-season/route.ts:40`, `:197-209`).
- **Checked here:** `tests/settle-season-revalidation.test.ts` (the 376 cases) runs in the full DB-free suite of this
  branch (see Tests).
- **Blocked by:** the same production release and §5. LOW carried: unseasoned corrections stay acting-worker-only.

### AFLDB-ISSUE-383 — 1990 Brisbane Bears best and fairest label
- **Current state:** `a34e20df` (split `bf-brisbane-bears`) and `tools/migration/rekey_brisbane_bears_bf.py` are in
  `main` and CAND-M; DEV done 7 Dec; the production step and reload are written
  (`docs/v2/evidence/closeout-20261208/RELEASE-DATA-STEPS-383-384.md`) and rehearsed on the 7 Dec production dump.
- **Checked here:** see Tests (`tests/integration/awards-reload-links.test.ts` on a fresh seeded base).
- **Blocked by:** the release, then the step under its own approval (OD-9). Open precondition, unchanged: whether
  production's `.env` holds `AFLDB_OWNER_DATABASE_URL` (presence only) must be checked before the window.

### AFLDB-ISSUE-384 — 2026 first-kick-goal round labels
- **Current state:** the display and Player Links derivation (`6a580aa5`, `d4ed3c6d`) and A-01 (`1e2b30a2`) are in
  CAND-M. The A-01 residual / B2-006 fix (`bcc49760`, PR #107: declared Opening Round from 2024) is in `main` but **not
  in CAND-M** (verified with `git merge-base --is-ancestor`).
- **Observation (for the coordinator / owner; no new issue proposed):** the production first-kick-goal reload only needs
  CAND-M (it re-derives completed 2026 rows). But a production build without `bcc49760` keeps B2-006: during 2027 rounds
  1–2 (from 17 Mar 2027), a first-kick-goal row linked in `/admin/player-links` gets `match_id` NULL until a later import.
  So a release carrying `bcc49760` should be live before the first 2027 match (Round 1, 17 Mar 2027), or the owner accepts B2-006 for that window.
  This is already implied by the CAND-M review (B2-006) but is not stated as a date in the ledger.
- **Owner choice still open:** B-1 (a postponed 2027 round-1 game makes the loaded shape contradict the declaration, so
  the season derives NULL): let the declaration decide outright, or keep NULL and surface the contradiction. Either way
  a resolver case for 2027 `{ round1: 8, round2: 9, later: 9 }` follows the choice; not written here because its expected
  value is the decision.
- **Blocked by:** the release, then the reload under its own approval (OD-9).

### AFLDB-ISSUE-406 — residuals beyond G-1/G-2
- **G-1 / G-2:** confirmed and fixed on `claude/c23-406` (admin-only focus reveal); measurements in
  [`../406/README.md`](../406/README.md).
- **Residual 1 (WebKit/Safari):** measured with Playwright WebKit 26.5 on the workstation against an isolated build
  (README §3b). With links reached by a scripted focus walk, public Classic shows 0 covered steps at 360, 390 and 1440;
  removing the root `scroll-padding` makes 84 steps covered, so WebKit honours it. Real Safari (macOS and iOS, its Tab
  settings, touch) is still unverified and needs hardware the owner holds.
- **Residual 2 (Firefox, public pages):** still open as an owner decision. This cycle added the widths never probed
  (README §3a): 0 wholly covered anywhere; partly covered 19/17/10/9 steps at 320/430/720/1024 (tab bar forward on
  narrow widths, sticky header on Shift+Tab at every width). `revealEdgesPastFixedBars` (added for the admin shell) is
  available if the owner approves the same treatment for public Classic pages; that would be a Classic change and is
  not made here.
- **Residual 3 (admin pages):** measured with a synthetic admin on an isolated build: G-1 and G-2 are the admin
  defects found, both fixed (README §1-§2). Firefox's own tab stops on tall admin table regions (for example `/admin`
  "Last 15 events" left at top 683 px with a 64 px strip above the tab bar) are left to the browser, unchanged from the
  base build (README §2 sandwich). The minor Firefox items from the rail fix (the bounded `.admin-nav` is its
  own tab stop; its 18-23 px overhang at page scroll 0, review R2-D2) are unchanged and remain LOW, recorded; the DEV
  smoke at 1440 in Windows Chrome and Firefox (R2-D4) needs the owner's admin sign-in and is not done here.
- **Unprobed widths (320, 430, 720, 1024):** now probed by Tab, public Classic, both engines (README §3a): 0 wholly
  covered and 0 pinned-cell cover anywhere. Chromium leaves a few controls partly scrolled out of sideways tables on
  public pages (7/7/4/0 steps), the G-2 mechanism; not changed here (a Classic change needs the owner's approval).
  Real touch hardware and assistive technology remain uncovered.
- **Blocked by:** owner: whether public Classic pages get the Firefox and sideways-table treatment; Safari on real
  hardware.

### AFLDB-ISSUE-405 — Site-design activation and release validation
- **Current state:** Classic is the only LIVE design on DEV (`210ebdc6…`, owner decision A, 22 Dec) and in production;
  sections A–E untouched; F done 20 Dec. Prerequisites 417 and 420 are resolved in `main`.
- **Actionable now:** nothing in scope. A1–A8 each save or activate a design on shared DEV, or need an admin sign-in
  window; both are prohibited this cycle and are owner decisions in any case. B2-001's optional
  `AFLDB_SITE_DESIGN=classic` pin is ISSUE-351 OD-13 (Stream R).
- **Blocked by:** owner: whether and when to authorise A1 on DEV.

### AFLDB-ISSUE-408 — ISSUE-404 historical data corrections pending on production
- **Current state:** packets `00-actor`, `01-hof`, `02-coach` (apply, verify, rollback) in
  `docs/v2/evidence/issue-404-406-20261220/data-repair/`, rehearsed on stand-ins. The precondition commit `3d3b89fb`
  (PR #83: corrected Hall of Fame CSV, "not recorded" coach presentation) **is in CAND-M**, so the CAND-M release
  satisfies the code precondition.
- **Blocked by:** the CAND-M release live first; a fresh restore-verified production backup; owner approval and window;
  then 00, 01, 02 in order; ISR refresh of `/coaches`, `/hall-of-fame` and the affected player pages.

### AFLDB-ISSUE-409 — DEV lacks the ISSUE-333 O1 2026 coach assignments
- **Current state:** proposal only. The reviewed O1 writer pins the production target (`tools/v2/issue333_o2_common.py`
  `rehearsal_target_ok`), so there is no DEV mode.
- **Actionable now:** nothing. A DEV-capable variant is one of the owner's three options, and it would write the shared
  DEV database, which is prohibited this cycle.
- **Blocked by:** owner: (a) a reviewed DEV variant (436 rows, 1 `import_batches` row) after a restore-verified DEV
  backup outside the settle window, (b) a DEV refresh from a production backup, or (c) accept the divergence.

## Tests run for this triage

All on streamanator, Node v22.23.2, unless stated.

| What | Revision | Result | Exit |
|---|---|---|---|
| Integration: `awards-reload-links`, `brownlow-pending-projection`, `brownlow-season-attachment` (`AFLDB_TEST_PER_FILE_DB=all`, private PG16 cluster, fresh seeded base `afldb_v2_otriage_test`, final validation 91 checks PASSED) | `8aaf8be0` | 132 passed, 0 failed, 0 skipped (110 + 17 + 5) | 0 |
| ISSUE-357 `assess-phase-a.sh` fixtures (`fixtures-test.sh`, GNU Awk 5.2.1); both scripts match `SHA256SUMS` | issue-357 kit at `8aaf8be0` | output identical to the recorded `fixtures-test.out` except line 1 (a sha256 of the temporary path) | 0 |
| ISSUE-362 `r5-retained-paths.sh` pin | `8aaf8be0` | sha256 `ba5ccc178387849a846063040952dbccf922aeddae3b435b23218949da7398ed` = pin | n/a |
| Full DB-free suite `npm run test:unit` (includes 376 `settle-season-revalidation`; `git archive` of `eea1ca11` with the later `src`/`tests` commits applied as patches, own `npm ci`; changed files sha256-checked against the branch) | `claude/c23-406` sources at `490849db` (also at `9a392f6a`: same counts) | 220 files passed, 1 skipped; 14,770 tests passed, 0 failed, 24 skipped | 0 |
| `npm run typecheck`; `npm run lint:gate` (ratchet 338/338); `npm run test:preflight` (READY, 1 warning: no test database URL, DB-free run) | `490849db` | pass | 0 / 0 / 0 |
| Ancestry (`git merge-base --is-ancestor`, workstation) | `8aaf8be0`, `3439bb3f` | in both: 3d3b89fb, a34e20df, 6a580aa5, d4ed3c6d, 1e2b30a2, 17822b29, 2bec8060, c0696402, 174588d5, 805c55fd, 2ebfb2da, 295c55c4; in `main` only: bcc49760, 32b5dbbd | 0 / 1 as stated |
