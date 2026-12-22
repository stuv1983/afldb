# CAND-M release pack (ISSUE-351), refreshed 22–23 Dec 2026 (Stream A)

**Status: PREPARED; UNDATED; NOT APPROVED; NOT RUN.** This pack is a reader's guide over the authoritative packet
`docs/v2/evidence/release-18a018d6-successor-20261201/` (RUNBOOK, PINS, `scripts/`), which it does not change. Where they differ,
the packet governs; every difference found is listed in §14 as a finding. "Verified tonight" means re-derived by this stream from
Git objects (commands in §1) or read from the coordinator's read-only production record
`docs/v2/evidence/overnight-20261222/coord/PROD-LEDGER.md` (22 Dec 22:27 AEDT, copied into the coordinator's records).

## 1. Candidate identity and fingerprints (verified tonight)

| Item | Value | How verified |
|---|---|---|
| CAND-M commit | `3439bb3f3c5ebb369deb05b47315a0f8be7c8310` (PR #94 merge) | `git cat-file -t` = commit |
| Tree | `2a75e8b5ef998239149ddfbec254c8faa2b287b6` | `git rev-parse 3439bb3f^{tree}` |
| `deploy/release.mjs` | sha256 `06d79995eb289f40bd62bd9e88ecf37fdc48afbdf1279d473c34e0e201e06228` (blob `f5518391`) | `git show 3439bb3f:deploy/release.mjs \| sha256sum` |
| `package.json` / `package-lock.json` | `a80915f4…d365d4` / `b00efd0c…d702d` | same method; equal to RUNBOOK §1:140-143 |
| Migration 119 | `src/db/migrations/119_draftguru_gate_app_read.sql` sha256 `506dc73e61362ec575c3deff3c77d8c23438295a89bdec8d52fa9cb5820c939a` | same method |
| Ledger in tree | 119 names, last `119_draftguru_gate_app_read.sql`, names digest `e8692e64e5224fef1d191fd6a4551b303f0387cbf05627f53fd1cd72816003cf` | `git ls-tree --name-only 3439bb3f src/db/migrations/` → `*.sql` basenames, `LC_ALL=C sort`, each followed by `\n`, sha256 (the rule of `deploy/release.mjs`:386-389) |
| Release base | first 118 names, last `118_fixtures_unconfirmed_participants.sql`, digest `e3ffb49ed6c57416d7d8773be318c0087edd4a0777a9efccf865e700363d8a0b` | same, `head -118` |
| Profile at CAND-M | `tools/v2/gap029-ops/profile.production.env`: `EXPECT_LEDGER_*` 119/`119_…`/`e8692e64…`, `RELEASE_BASE_LEDGER_*` 118/`118_…`/`e3ffb49e…`, `RELEASE_PENDING_MIGRATIONS="119_draftguru_gate_app_read.sql"` | read at CAND-M; both digests equal the recomputed ones |
| Ancestry | `7d92042f`, `a21eeb05`, `24a21815`, `3d3b89fb` (PR #83, ISSUE-404/406), `d1731dd6` (PR #23, ISSUE-383/384), `c0696402` (ISSUE-388 P6) are ancestors of CAND-M; `210ebdc6` (DEV) and `4c39faa9` (`main`) are descendants (records only, plus ISSUE-416 at `main`) | `git merge-base --is-ancestor` |
| Packet scripts | `SREV4` `bb6bcb24807651aef1110429f5283f6c87b593a4`; `scripts/SHA256SUMS` sha256 `f8a32c8b741904637df9d97d6716adeecc571c3ab0ccbc4b6709360f87bd2f36` at `SREV4` **and** at `main` `4c39faa9`; `SREV4` is an ancestor of `main` | `git show <rev>:…/SHA256SUMS \| sha256sum` |
| Verify packet | `review-fixes-r7-20261128/verify/SHA256SUMS` sha256 `f0b2da80…34f2` at `main` = the one `P_VERIFY=` in `review-fixes-r8-20261128/OWNER-PROCEDURE.md`:115, 188; `REV` `c911a53e…`, `P_BUNDLE` `a3682630…` (:113, :116) | `sha256sum` and `grep` |
| Review tag | `afldb-gate-reviewed` object `96f19c3f…` peels to `0ace82f6…` (4 Dec); `main` is `4c39faa9`. **§0a would print `PREP STOP` today** (it requires tag = `main`): expected until Astra's review and the owner's tag move (RUNBOOK §5 item 5) | `git ls-remote origin` |

## 2. Production state (coordinator read, 22 Dec 22:27 AEDT; read-only; P1 re-reads on the day)

Serving `7d92042fd110-XWruOm_9nLCSMY8nGPqYU` (revision `7d92042fd11010eaa20966e2f49ae7a93e286568`), `release.mjs status` PASS,
health 200; its `release.json` `migrationHead` = `118_fixtures_unconfirmed_participants.sql` (**RUNBOOK §5 item 12 / review G-011
satisfied as of that reading**); `migrationLedger` and `siteDesign` absent (fields postdate `7d92042f`; a missing `siteDesign` is read
as Classic by promote, `deploy/release.mjs`:2159). Database `afldb_prod`, oid `66668`, system id `7674454702926115004`, cluster
`16/main`, PostgreSQL 16.15; live ledger 118 rows, last `118_…`, names digest `e3ffb49e…` = `RELEASE_BASE_LEDGER_NAMES_DIGEST`.
Not read: `previous` link (`c8d4202a4cb3-…` per the 24 Nov record), the checkout HEAD, `.env` key presence. Observed in passing:
the app service has restarted since the promote and 64 unattended-upgrade apt runs since 1 Dec (ISSUE-351's own defect, which this
release does not fix; P1 checks `ActiveState=active` and `NRestarts=0` of the current invocation on the day, and an unattended
restart during the window is what the access hold and P4's host gate exist to catch).

## 3. Migration 118 → 119

- **What it does** (34 lines): two calls, `afldb_meta.grant_app_read('player_link_resolutions')` and
  `afldb_meta.grant_app_read('data_overrides')` (`119_draftguru_gate_app_read.sql`:33-34): registers both tables as app-readable
  (`app_readable_tables` 55 → 57) and grants `SELECT` to `afldb_app`. No data change, no write privilege, no other role (:24-26).
- **How it is applied:** RUNBOOK row 5a, after P2 and before P3 inside the access hold: A1 a fresh backup under
  `/home/arm/backups/afldb-r1-m119-pre-<UTC>`, A2 within 60 minutes the repository runner as `afldb_owner` (`r1-m119-migrate.sh`);
  `tools/db/privileges.ts` is not run. Rows 5w (wrapper base ledger after P2) and 5b (candidate ledger after 5a) prove the live
  ledger before and after.
- **Reversibility:** none provided, by design: additive, no down path. `7d92042f` reads neither table, so an application rollback
  runs on 119 (lifecycle-proven: `../../issue351-candm-repin-20261222/README.md`:72-75). A manual reversal (revoke + delete the
  two registry rows + delete the ledger row) is not prepared and not recommended.
- **Owner acceptance needed (review B1-003, condition 3):** the grant gives **production** `afldb_app` read access to curator
  decisions (`player_link_resolutions`) and overrides (`data_overrides`), although only the DEV bridge gate needs it (migration
  header :5-18). The review finds it additive, idempotent, lock-free and rehearsed on a production dump. What it exposes (header
  :22-25): `admin_user_id` is an integer id (no name or e-mail column); `note` is curator free text and `data_overrides` holds
  curator-entered values, so the public application's role can then read whatever curators typed there. The production admin reads
  both tables through its own roles (`afldb_import`, `afldb_auth`: `src/db/authClient.ts`:15-21), which 119 does not change; `afldb_app` cannot read them on production today,
  so no working public path depends on them (every CAND-M caller was not traced). The §6 approval names the migration but does not
  record this acceptance, so the owner records it separately (OWNER-DECISIONS OD-12).

## 4. Rollback (row R) and schema-ahead conditions

- `r1-rollback.sh links` runs CAND-M's bound `release.mjs rollback --attended --to 7d92042fd110-XWruOm_9nLCSMY8nGPqYU --ledger-head
  119_draftguru_gate_app_read.sql --accept-schema-ahead 119_draftguru_gate_app_read.sql` (RUNBOOK row R:279).
- `checkRollbackLedger` (`deploy/release.mjs`:347-366 at CAND-M): same number, other name → `name-mismatch`, refused whatever the
  acknowledgement; target ahead of the database → `schema-behind`, refused; database ahead → refused unless `--accept-schema-ahead`
  names exactly the ledger head; no `--ledger-head` → `not-checked` (proceeds with a warning; `r1-rollback.sh` always passes it and
  treats any verdict other than the accepted 1-ahead line as a distinct non-zero result for the owner).
- **D-R5 (owner, 22 Dec):** after a rollback, or after row 5a when rows 6–8 refuse, production is 119 with `7d92042f` serving: no
  GAP-029 production stage runs from any revision until a roll-forward, a new reviewed release or a recorded owner decision. The
  serving revision's wrapper refuses at 119 mechanically; CAND-M's would pass, so that half is a printed rule
  (`../../issue351-candm-repin-20261222/README.md` §6:112-119).
- The production checkout stays at CAND-M after a rollback; the nightly backup units run the checkout's `scheduled-backup.sh`, so
  row N is required (RUNBOOK §4a:294).
- Latest rollback start: window end − 15 min (procedure, not enforced). Row R's restart ("after the owner's bare restart", RUNBOOK row R)
  is the **owner's** [ADM-ROOT] step (`systemctl restart afldb`): after Phase 4 production `arm` has no sudo, so the owner keeps an admin
  root session open until the window ends (SCHEDULE §4).

## 5. Backup and recovery

- **Before the sitting:** the nightly 02:20 backup and the 03:10 off-host pull of the sitting day; G0 requires D's own qualifying
  receipt at a qualified endpoint (D-R2-OPTIONS.md). **From the night production Phase 3 is installed, the 02:20 unit publishes only
  to `/var/lib/afldb-backup/published`** (`../../backlog-20261121/r6-20261125/review-fixes-r7-20261128/DESIGN.md` §2, `backup/README.md` §5 step 5); streamanator's existing E1 pull keeps a nightly copy
  only if its forced command is switched to that directory in the same owner session (SCHEDULE C2; CHECKLIST B5a). Without the switch
  `/home/arm/backups/afldb-scheduled` receives only the weekly verify dump.
- **Wed 03:30 weekly restore verification:** a failure leaves a FAILED marker in `/home/arm/backups/afldb-scheduled/.state` that G0
  reads (`../../backlog-20261121/r6-20261125/review-fixes-r7-20261128/verify/bundle/g0-core.sh`:42-45); the owner checks it read-only on the sitting morning when D is a Wednesday or later in
  that week (SCHEDULE §4).
- **In the sitting:** row 5a's A1 backup (about 30 MB) directly under `/home/arm/backups`, verified (checksum, `pg_restore --list`)
  and at most 60 minutes old when A2 runs.
- **Recovery of the database (only if 119 or later steps damaged data; not expected, 119 is grants only):** restore the A1 dump
  into a new database and switch per the V2 disaster-recovery procedure (ISSUE-352 states that procedure is stale for V2;
  recovery would be an owner-led incident, not a packet row). For the application, row R.
- **After:** row N on D+1 (backup acceptance through the gate). The weekly restore verification runs Wednesdays 03:30.

## 6. Release acceptance checks (RUNBOOK rows 10–15 and N; historical RUNBOOK §5:497-523 still describes the content)

P5 checks 1–5 (identity, post-install, serving identity with both workers, `revalidate-season` 2/2, service active `NRestarts=0`),
raw-head check (8 fresh connections each to `/brownlow/2026` and `/seasons/2026`, genuine-404 controls, ISSUE-367 controls), P6
four ticks, S9 public smoke, the owner's browser verdict, the owner's journal check, then row N. Rollback triggers and non-triggers:
historical RUNBOOK §6:527-541 (P5 check 4 and an ISSUE-367 live-control failure are not triggers by themselves).

### 6a. Independent release review (RUNBOOK §5 item 8a): satisfied, with five sitting conditions

`docs/v2/evidence/overnight-20261222/coord/CANDM-REVIEW-CONSOLIDATED.md` (coordinator, 23 Dec; three Fable reviewers B1 tooling/deploy/
migrations/tests, B2 application, B3 site designs; read-only): **READY-WITH-CONDITIONS, 0 CRIT, 0 HIGH, 0 MED, 11 LOW, 21 INFO; no
release blocker; no finding needs a replacement candidate.** It reviewed the full release delta from production's serving
`7d92042f` (8,191 files; 724 code-side), which contains the `a21eeb05..3439bb3f` delta that item 8a names ("692" reconciled: 697
code-side files less five root tracking files), so item 8a is satisfied. Astra's review of the re-pin (item 8b) is separate and
still owed. Conditions, each carried into the sitting:
1. Classic proof chain, no `--accept-site-design` (§7);
2. **free disk on the production release root read before the build** (B1-005: the build tree grows 423 MB → 638 MB): not a packet
   row; read-only step **before P1** (SCHEDULE §4, 19:20): `$S 'df -h /home/arm/afldb-releases /home/arm/backups /tmp; free -m'`,
   STOP before P2 below the OD-14 floor (proposed 10 GB free on the release root's filesystem and 2,400 MB MemAvailable, because
   CAND-M's `release.mjs build` itself refuses below 6 GB free and 2,100 MB MemAvailable, `deploy/release.mjs`:77-78, :1628-1638,
   and that refusal would come after row 5a); a second read before row 6 for the record only; an owner read-only reading on a day
   before the sitting so the floor is not first tested on the night; results in the sitting record;
3. owner acceptance of the 119 `afldb_app` grant (§3; OD-12);
4. Stream V's clean run closes the lifecycle `q-unit` row (B1-004) with a per-test report;
5. watch the first scheduled settle after the release (§12).
Records-only LOWs (B1-001, B1-002), the not-applicable B2-002, and design-only B3-001/B3-002 (ISSUE-420, only if a non-Classic
design goes live) do not affect this release. B2-006 (Player Links first-kick-goal `match_id` NULL) is to be fixed on `main` with
384 A-01, outside CAND-M. Note: the review's scope line gives CAND-M's tree as `f270a540`; `f270a540` is the PR #94 head commit whose
tree CAND-M shares, and the tree object is `2a75e8b5` (§1).

## 7. Classic preservation (how it is kept, and what stops a non-Classic bake)

- The serving `7d92042f` has no site-design code: `git grep frontend_design 7d92042f -- src tools` finds nothing, so the production
  app cannot have written a `site.frontend_design` row (only direct SQL could). The 22 Dec production dump had none
  (`../../issue351-candm-repin-20261222/README.md`:43).
- At CAND-M `tools/build/resolve-site-design.ts` resolves `AFLDB_SITE_DESIGN` if set (source `env`), else the stored row, else Classic
  (source `db`) (:120-134). `release.mjs build` reads the resolver's `site-design.build.json` and logs
  `site design baked: <design> (source <source>)` (`deploy/release.mjs`:1692-1693); the lifecycle printed `classic (source db)`.
- What stops a non-Classic bake or promote: P1 STOPs on any `^AFLDB_SITE_DESIGN` line in `.env`; P3 STOPs unless
  `resolve-site-design.ts --check` prints exactly `{"design":"classic","source":"db"}` (before building); P3b requires `release.json`
  `siteDesign` classic/db; `release.mjs promote` refuses any design change without `--accept-site-design`
  (`evaluatePromoteDesign`, :1048-1062), which no row passes; an unready design is refused outright (:1070-1072).
- **Independent review condition 1** (`docs/v2/evidence/overnight-20261222/coord/CANDM-REVIEW-CONSOLIDATED.md`, "Conditions for the sitting"):
  the sitting record must show the whole chain: resolver `classic` before the build, `site design baked: classic (source db)`,
  `release.json` classic, no `AFLDB_SITE_DESIGN` in `.env` (P1's count), promote's `site design unchanged: classic`, and
  `--accept-site-design` not passed. The review notes all three non-Classic designs are READY at CAND-M, so readiness does not keep
  the release Classic; the promote gate, the stored selection and the absent env variable do.
- **Optional B2-001** (the review's LOW): build with `AFLDB_SITE_DESIGN=classic` (source `env`) to remove the database and shell as
  inputs. It conflicts with the packet as reviewed: P1 STOPs on any `AFLDB_SITE_DESIGN` line, and P3/P3b require source `db`, so it
  needs a new `SREV4` and Astra's review. Recommendation (coordinator and this stream): **do not change the packet this late**;
  condition 1 already proves Classic (OWNER-DECISIONS OD-13).
- After the release the production admin can **select** a design (ISSUE-405 point 1); the selection takes effect only at a later
  build, and ISSUE-417 (the form re-saves a stale selection) is in CAND-M. Post-release monitoring (§12) checks the stored value.

## 8. ISSUE-410 production verification

CAND-M carries the clock-free `playerCareerStatus` rule (`src/lib/player-career-status.ts`). Expected on production after the
release, before and after 11:00 AEDT 1 Jan, in Classic (the only live design): a 2026 player reads "<from>–2026 · 2027 status not
recorded" (or "Listed with <club> for 2027" if production holds 2027 list memberships, which nobody has read); never an open span
"<from>–", never "retired"/"delisted"/"currently listed or drafted"
(`../../issue410-career-rollover-20261222/README.md` §4:101-112, §8:195-218). Checks (owner browser, signed in to the beta gate):
`/players/scott-pendlebury-11724`, `/players/jagga-smith-13290`, `/players/travis-boak-12808`, `/players/kevin-bartlett-8193`,
`/players/fred-rodriguez-13364` (slugs as on DEV; production slugs are expected to be the same stable ids, **unverified**), plus
one `/aflw/players/<slug>` unchanged. Before the release, the same pages read "<from>–" until 11:00 AEDT 1 Jan. Re-check once after
11:00 AEDT 1 Jan (after the 3600 s ISR window). Note: production opened 2027 on 21 Dec (ISSUE-350); R stays 2026 while 2027 has no
matches, by the rule.

## 9. ISSUE-367 and ISSUE-376 acceptance rows

Both fixes are ancestors of CAND-M (unchanged since CAND5; IssuesIndex rows 367/376). Acceptance: P1 prints `UNACCEPTED_YEARS`;
rows 4 (baseline), 11 (check) and 14 (browser) take it; with `none`, the controls fall back to the test evidence (historical
RUNBOOK §5.1:512-519: 17/17 vs 6/17 for 367; Astra's two-worker observation for 376). No Brownlow or award data change is in the
release, so 376's live check exercises only the unchanged season-only fan-out.

## 10. ISSUE-383/384 and ISSUE-404/408: what is in and out of this release

| Item | In CAND-M code | Production data step | In this release's approval? |
|---|---|---|---|
| 383 (Brisbane Bears award) | yes (`a34e20df` via `d1731dd6`) | re-key + `club_bf` reload (`../../closeout-20261208/RELEASE-DATA-STEPS-383-384.md` §1–§2) | **No** (§6 statement: "the 383/384 data steps are not approved") |
| 384 (first-kick-goal rounds) | yes (`6a580aa5`, `d4ed3c6d`) | first-kick-goal reload (same file §3); needs the git-ignored extract `data/records/first-kick-goal.csv` sha256 `8f234f3b…` | **No** |
| 404 (HoF/coach presentation) | yes (`3d3b89fb`, PR #83) | ISSUE-408 packets 00/01/02 (`../../issue-404-406-20261220/data-repair/`) | **No**; 408's precondition "a production release containing PR #83 is live" is met by this release |

The 383/384 tools are byte-unchanged at CAND-M since their rehearsed commits (`rekey_brisbane_bears_bf.py`, `import_awards.py`:
last change `a34e20df`; `import-first-kick-goal.ts`: `6a580aa5`), but the 8 Dec rehearsal ran on the 7 Dec dump at an earlier
revision and their transitive imports were not compared; re-rehearse at CAND-M on a fresh dump before their own approval. The 408
packets were rehearsed on DEV stand-ins only (ISSUE-408 entry), never on a production-dump copy. Each follows the release under its
own approval, backup and window; none is on the 1 Jan critical path.

## 11. Abort and recovery

Before row 5 (P2): abort freely; only the hold (row 2) and row 4's baseline remain (RUNBOOK §4a:283-293). After P2, before 5a: the
checkout is CAND-M; row N is owed. After 5a: 119 stays; D-R5 applies; row N is owed. After P4 promote: rollback (row R) on any
trigger. A refusal never undoes an earlier row (§4a). Never improvise on the night: any state not in §4a is an owner STOP.

## 12. Post-release monitoring (first 48 h)

`release.mjs status` (current = `3439bb3f3c5e-…`, `NRestarts`), `/api/health`, the 02:20 backup and 03:10 pull on D+1 (row N), the
settle runs (04:30 AFL Tables, 05:00 AFL API) and ISR prune completing, the weekly restore verification (Wed 03:30), journal error
count, and `SELECT value FROM site_settings WHERE key = 'site.frontend_design'` (expected no row or `classic`; a non-Classic value
would make the next release's P3 STOP). **Review condition 5 (B1-006):** watch the first scheduled settle after the release
(04:30 AFL Tables and 05:00 AFL API on D+1): `systemctl status` / journal of `afldb-settle-afltables.service` and
`afldb-settle-afl-api.service` exit 0 and the settle status OK (the comment at `deploy/afldb-settle-afltables.sh`:112 is stale after the
`AFLDB_SKIP_DOTENV=1` change; no functional effect found). Note D-R4: the profile's release base moves to 119 only by a records commit
after acceptance (RUNBOOK §5 item 11).

## 13. Day-after acceptance (D+1)

Row N in full (preserve, owner 4.4/4.5/4.5a afresh, `check`, G0 for D+1, `classify`, `close`), then: the ISSUE-410 pages again after
11:00 AEDT 1 Jan if the sitting preceded it; the D-R4 records commit; ISSUE-367/376 acceptance recorded; ISSUE-410 production
obligation discharged; ISSUE-351 stays open for its host policy (R1/R6, D-HO-1/4/6), which this release does not install.

## 14. Unresolved placeholders and stale text (review of the packet)

| Placeholder / text | Where | Verified value or who supplies it |
|---|---|---|
| `SITTING_DATE='PENDING'` ×5 | P1, P2, P3, `r1-rawhead.sh`, `r1-m119-migrate.sh` (e.g. `r1-p1-precheck.sh`:134, `r1-p2-ff.sh`:204, `r1-p3-build.sh`:121, `r1-rawhead.sh`:187, `r1-m119-migrate.sh`:278) | owner D-R3, then a dated revision (new `SREV4`, manifest) |
| `CUTOFF_LOCAL`, `RESTART_BY_LOCAL` = `'PENDING'` | `r1-p4-gate-promote.sh`:81-82 | owner D-R3 (restart 1–30 min after the cutoff) |
| Wrapper release rule `^(2026-12-02\|2026-12-03)$` | `afldb-verify-call.sh`:394 | the dated revision re-dates it to D and D+1; new `P_VERIFY`, OWNER-PROCEDURE pin sites (`:115`, `:188`) |
| `QUALIFIED-ENDPOINT` absent | `review-fixes-r9-20261128/offhost/` | owner qualification (D-R2) |
| `APPROVAL-<SITTING_DATE>.md` absent | packet dir | owner, exact §6 statement |
| `TC_EVIDENCE` | `r1-p3-build.sh`:129 | **verified**: names CAND-M `3439bb3f…` and the 22 Dec lifecycle (not PENDING) |
| `migrationHead` of the serving release | RUNBOOK §5 item 12 | **verified** `118_fixtures_unconfirmed_participants.sql` (coordinator, 22 Dec 22:27); P1 re-reads |
| `<UNACCEPTED_YEARS>` | rows 4, 11, 14 | P1 output on the day |
| `<HOLD_ID>`, `<NEW_ID>`, `<NEW_BUILD>`, `<INV>`, `<LOG>`, `<BACKUP_DIR>`, `<NEW_DIR>`, `<TARBALL>`, `<H>`, `<WANT>`, `<TS>`, `<UTC>` | rows 2–14, 5w, 5a, R | printed by earlier rows on the day |
| `<PREP>` | §0a | read on the day from the remote (never typed) |
| `G0DATE=` | OWNER-PROCEDURE `ws-gate-g0` | the sitting date (owner) |
| PINS §4 `TC_EVIDENCE` row names CAND5 `24a21815` | `PINS.md`:176 | **stale text** (LOW): the script names CAND-M; correct in the dated revision |
| PINS §4 "`g0-core.sh`:18 … accepts 2026-12-02 and 2026-12-03; Astra's review and the owner's reinstall pending" | `PINS.md`:177 | **stale text** (LOW): since 4 Dec the core is date-independent and only the wrapper rule (:394) is dated (RUNBOOK §5 item 2) |
| PINS §1 row 5 "endpoint PENDING" | `PINS.md`:66 | owner D-R2 |
| `previous` = `c8d4202a4cb3-…` | RUNBOOK header, PINS §4 | recorded 24 Nov; **not** re-read tonight; P1 re-reads |
| Pull scripts installed on any endpoint = reviewed r10 bytes | QUALIFY-OFFHOST §3 table | streamanator today runs r9 `2ebac1c0`/`a3775aea` (D-R2-OPTIONS F5); a new endpoint installs `fd81ca85`/`d9544e26` (CAND-M and `main`) |
| RUNBOOK §5 item 10 "DEV has not served CAND-M … an owner decision; no row checks it" (and :390: item 10 met "by the owner's recorded decision either way") | `RUNBOOK.md`:356-359, :390 | **stale text** (LOW): DEV serves CAND-M's application tree as Classic (`210ebdc6e781-5U-E3z1ZQ8rxgktERSecF`, repin README §11); the owner records it (OWNER-DECISIONS OD-7a); correct in the dated revision |
| RUNBOOK §5 item 12 "nobody has read it on production" | `RUNBOOK.md`:368-375 | **stale text** (LOW): read 22 Dec 22:27 AEDT by the coordinator (`migrationHead` = `118_…`, §2); correct in the dated revision |
