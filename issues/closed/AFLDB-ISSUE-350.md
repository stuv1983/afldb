# AFLDB-ISSUE-350: readiness packet and opening runbook (revision 5: EXECUTED Mon 21 Dec 2026; G0 OPEN; G0c PASS 22 Dec; RESOLVED)

**Closure, 22 Dec 2026 ([G0c record](../../docs/v2/evidence/issue350-g0c-20261222/README.md)).** G0c PASS: the first scheduled
nightly after the opening (`afldb-settle-afl-api`, Tue 22 Dec 05:06:39 AEDT) ended `Result=success`, `ExecMainStatus=0`; settle batch
**136** `completed`, `season=2027`, `mode=apply`, started 2026-12-21T18:06:42Z (after the opening; 135 is the I350 audit batch), so
no `season_row_missing` HALT; the 2027 row, the 18 club and organisation ids and ledger 118 unchanged; 0 2027 matches; ISSUE-332
hourly check 714/718 OK (only the four 7 Dec outage hours missing). Two read-only commands, run once each. Moved from `issues/open/`
on resolution. Residual: `OWNER-BROWSER-350` (VISUAL: UNVERIFIED). Recovery workspaces stay retained pending a separate owner cleanup
authorisation; §11 reversal stays owner-only and available until a 2027 match loads.

**Revision 5, 21 Dec 2026 (execution; [opening record](../../docs/v2/evidence/issue350-opening-20261221/README.md)).** The owner
amended D-350-1 to permit the opening on Mon 21 Dec 2026 (superseding the Wed 23 Dec schedule; every safeguard kept) and authorised
the sitting. On the workstation runner route at R = `7d92042f`: `prepare` 05:21–05:24Z (capture `f9f3cec3…`, restore evidence
`e9dc147b…`, plan `94b7c325…`, NOT_OPEN, baseline `de1f574b…`); O-11 given 05:40Z; `approve` 05:42:17Z (window to 10:00Z);
**`apply` 05:42:31Z COMMITTED_VERIFIED** (1 seasons row, 18 clubs, 18 organisations, 1 audit batch id 135); `accept` ACCEPTED;
**G0 exit 0 OPEN**, after digest `803bd836…`; step 9 2/2 workers; G0b liveness 694/698 (the four known outage hours). Signed-in
public pages VISUAL: UNVERIFIED (owner browser check requested). **Remaining: G0c** on the first nightly after the opening,
**Tue 22 Dec 05:06 AEDT** (read from ~07:30 AEDT, §14 H). The 23 Dec dates and times in §3, §5 and §14 below are superseded by this
execution; §10–§12 and §14 H–I still apply. Workspaces retained until G0c.

**Revision 4, 21 Dec 2026 (evening; [final readiness record](../../docs/v2/evidence/issue350-final-readiness-20261221/README.md)).
Not an execution approval.** **G0b is signed and MET** through the automated monitoring route: the owner confirmed both alarm receipts
and signed the statement on 21 Dec. The fresh liveness reading at G0 stays required. **The owner selected the workstation runner as the
primary route**, with the production-host route kept as a documented contingency. The runner was then exercised end to end under the
workstation's node 26 in an isolated simulation: prepare, approval with a future `--not-before`, early-apply refusal, apply, accept and
G0, plus the refusal cases. It found no compatibility problem. The serving checkout at `17822b29` against the serving revision `7d92042f`
is explained and mapped step by step (§16). The 7/8 Dec outage dates are one event (UTC against AEDT; §16). O-11 is not given. Revision 4
changes the header, §0, §4 row 2a, §5, §13, §14 part A, §15 and adds §16. The tooling, contract, writes and failure handling are
unchanged.

**Revision 3, 21 Dec 2026 (afternoon; preparation results, [record](../../docs/v2/evidence/issue350-preparation-20261221/README.md)).
Not an execution approval.** Under the owner's 21 Dec authorisation: the streamanator restore workspace is ready at R
(`/mnt/ssd/afldb-i350-20261223/rw`); the R tarball is packed (sha256 `176a6df1…8d3fbc`); one read-only production session confirmed
R = `7d92042f` serving, ledger 118, the recorded identity and 2027 NOT_OPEN with the 18 contract ids. The workstation now has Node,
so the workstation runner route is available again (§4 row 2a; the owner chooses). G0b: the owner approved the statement subject to
confirming the recorded alarm receipts; **not signed yet**. O-11 is not given. Revision 3 changes §0, §4 rows 2a/2b, §5, §13, §14
part A and §15. The tooling, contract, writes and failure handling are unchanged.

**Revision 2, 21 Dec 2026 (branch `claude/issue-350-early-opening`, base `origin/main` `004192e3`). Not an execution approval.**
On 21 Dec the owner chose Option A: an attended opening on **Wed 23 Dec 2026 from 11:00 AEDT**. D-350-1 is amended, the 8 Dec
"do not open 2027 early" direction is superseded for this issue, D-350-R is retained, and O-350-T is acknowledged. O-11 is still
outstanding ([decision record](../../docs/v2/evidence/issue350-early-opening-20261221/README.md)). Revision 2 changes the dates,
the timeline (§3), the preconditions (§4), the drift comparison (§8) and the monitoring (§12). It adds the owner checklist (§14) and
the list of what can stop 23 Dec (§15). The tooling, contract, expected writes and failure handling are unchanged. The February dates
in §2 explain the 24 h rule. They are no longer the schedule.

**Revision 1, prepared 21 Dec 2026 (branch `claude/issue-350`, base `origin/main` `e810acf8`).** It corrects and
extends the approved R8 draft
([R8-OPENING-PLAN-2027-DRAFT.md](../../docs/v2/evidence/backlog-20261121/R8-OPENING-PLAN-2027-DRAFT.md)) and procedure 01
([01-season-opening.md](../../docs/v2/evidence/remediation-20261114/run2/ops/procedures/01-season-opening.md)). Where this page and R8
disagree on timing, this page is right and the reason is in §2. Evidence for every "verified" statement:
[issue350-readiness-20261221/README.md](../../docs/v2/evidence/issue350-readiness-20261221/README.md).

Nothing in this preparation contacted production, opened 2027 on the shared DEV database, changed a schedule or service, or deployed
anything. Every database write below happened on disposable copies of the verified off-host production dump of 21 Dec 2026.

## 0. Verdict

**Revision 5 (21 Dec, executed): OPENED.** COMMITTED_VERIFIED, ACCEPTED, G0 OPEN on production at 2026-12-21T05:42Z. ISSUE-350 stays
open until G0c passes (Tue 22 Dec). Record: [opening record](../../docs/v2/evidence/issue350-opening-20261221/README.md).

**Revision 4 (21 Dec, final): READY. GO to commence the 23 Dec sitting at 07:30 AEDT on the workstation runner route.** Every §14 part
A item is done: G0b is signed, the route is chosen, the tarball, workspace and access are ready, and no release has been promoted (re-check
at 07:30). **The apply stays gated** on the owner's separate O-11 approval of the actual plan digest, revision, backup, database state and
write set at the sitting, and on none of the §4 and §15 STOP conditions being present on the day. Outstanding limitations:
[final readiness record](../../docs/v2/evidence/issue350-final-readiness-20261221/README.md) §6.

**Revision 3 (21 Dec, after preparation): GO to commence the 23 Dec sitting at 07:30 AEDT, subject to the conditions below; the
apply stays gated.** Every preparation-only item in §14 part A is done except two owner acts: confirming the G0b alarm receipts (then
the signature is recorded) and choosing the runner route. The read-only production observation of 21 Dec 02:11Z matched every recorded
assumption that binds the opening ([record](../../docs/v2/evidence/issue350-preparation-20261221/README.md) §2). The one new fact,
the serving checkout at `17822b29` rather than R, does not change G0 or step 9 (record §4). Before the **apply**: G0b signed (or the
written R8 §3 row 1 decision), O-11 given at the sitting on the actual plan, and none of the §4 and §15 STOP conditions present on the
day. Nothing from 21 Dec substitutes for the binding capture, backup, restore verification, plan or approval.

**Revision 2 (21 Dec): READY WITH CONDITIONS for the Wed 23 Dec 2026 sitting.** No technical blocker is known in the repository.
The tooling, the contract, the wrapper ceremony and the nightly behaviour are verified on production-copy rehearsals at the revision
production serves per the records (`7d92042f`). That is readiness, not execution approval. The conditions before **execution**:

1. ~~O-350-T~~ **acknowledged 21 Dec**: the whole binding sequence runs in the one 23 Dec sitting (§2).
2. **G0b (ISSUE-332, R8 §3 row 1):** the refreshed statement (689 of 693, [decision record](../../docs/v2/evidence/issue350-early-opening-20261221/README.md)
   §2) is signed before the apply. Otherwise the owner records in writing the R8 §3 row 1 decision to open with G0b only partly met.
   ISSUE-332 needs G0b before Opening Round (17 Mar) either way.
3. **Execution approval (O-11):** the owner reviews the actual 23 Dec plan digest, revision, database state and write set, then
   approves through `approve`. None of these exists yet.
4. **The sitting's own STOP conditions** (§4, §15): above all, R = `7d92042f` with ledger 118, the production-host route and the
   streamanator restore workspace ready, and live state NOT_OPEN.

No value in this packet is current production evidence. The 21 Dec reference values come from a copy of the 21 Dec off-host dump.

ISSUE-350 stays OPEN until the opening is applied and accepted on production, G0 reads OPEN and G0c passes on the first nightly
after the opening (Thu 24 Dec ~05:00 AEDT if opened on 23 Dec).

Revision 1's verdict (21 Dec, superseded by the above): READY WITH CONDITIONS for the February capture; conditions O-350-T, G0b,
O-11.

## 1. What is verified, what is known, what only February can supply

| Class | Item | Source |
|---|---|---|
| Verified rehearsal | Plan on the 21 Dec production copy: NOT_OPEN, 1 seasons row, clubs and organisations `[1,3,4,5,6,9,10,11,12,13,15,16,17,18,20,21,23,24]` = the R8 expected writes and the `reverse-opening.sql` ids (EQUAL) | evidence C |
| Verified rehearsal | Apply COMMITTED_VERIFIED; verify 0 problems; G0 exit 10 → 0; surface digest `de1f574b…` → `803bd836…` (the R8 "after" value); 26 historical surfaces byte-identical before and after | evidence C |
| Verified rehearsal | Idempotency: re-plan OPEN 0/0, NOTHING_WRITTEN; the consumed plan re-applied is REFUSED_BEFORE_MUTATION | evidence D |
| Verified rehearsal | 12 valid failure cases (wrong or incomplete existing state, identity conflicts, revision mismatch, drift, concurrent change, killed apply, wrong target, wrong writer, in-transaction proof failure): each refused or rolled back with nothing written, or completed exactly | evidence E |
| Verified simulation | First end-to-end run of stage I350 through the real workstation runner and `prod-stage.sh` in production mode: capture, restore-assembly, plan, approval, apply, accept, post-acceptance refusals, G0 | evidence S |
| Verified simulation | The wrapper refuses a 19 Feb plan approved for 23 Feb ("would outlive the plan", "would outlive the backup freshness limit") | evidence S, N3/N4 |
| Verified rehearsal | Nightly: before the opening a 2027 unit HALTs `season_row_missing` with nothing written; after it, an empty feed applies a no-op batch; a simulated Round 1 unit (real 2027 vocabulary) loads 1 match, 2 club-seasons, NULL attendance and Brownlow kept NULL; a repeat changes nothing; no pre-2027 row changes | evidence F |
| Verified rehearsal | Reversal restores the pre-opening digest, works after an empty nightly, and refuses once a 2027 match exists | evidence R |
| Verified rehearsal | Public pages at `7d92042f` and at `3d3b89fb` (DEV/main) render with no error in all three states; differences are only the expected ones (§9) | evidence G |
| Known fact (records) | D-350-1 **amended 21 Dec: Wed 23 Dec 2026 from 11:00 AEDT** (was 15 Feb–3 Mar 2027); G0 still no later than 10 Mar; D-350-R retained: R = serving revision at capture, pins re-derived, ISSUE-348 load a prerequisite, no wait for ISSUE-351 | decision record §1 |
| Superseded (records) | Owner, 8 Dec: "Keep Friday 19 February 2027 for capture. I confirm Tuesday 23 February 2027 at 11:00 AEDT as the planned opening. …"; and the 8 Dec "Do not open 2027 early" | owner packet 8 Dec §5; successor-repin-20261208 README:16-18 |
| Known fact (records) | ISSUE-348 RESOLVED 7 Dec 2026 (production load, batch 119): the prerequisite is met, and the load did not touch the I350 surface (digest still `de1f574b…` on the 21 Dec copy) | issues.md ISSUE-348; evidence A |
| Known fact (records) | R8 precondition 3 (revalidation keys on every worker) met at sitting A1, 22 Nov (`revalidate-season` exit 0, 2/2 workers) | SITTING-A1-A2-20261122.md |
| Known fact (code) | 2027 has no Opening Round: rounds 1–24, then WF/QE/SF/PF/GF (`source-families.json` `afl_api_2027`, from the 1 Nov 2026 feed); the 2027 fixtures start 2027-03-17 | evidence A |
| Sitting only (23 Dec) | R (re-derived at capture), every pin at R, the production identity, ledger head, the backup sha256 and times, the restore evidence, the plan digest and expiry, the live baseline digest | `prep`/`preflight`/`capture`/`plan` |
| Owner decision | O-350-T acknowledged 21 Dec; G0b signature (ISSUE-332) outstanding | decision record |
| Separate approval | O-11 execution approval of the 23 Dec digest (typed in `approve`); nothing else is approved by this page | `approve` |

## 2. Correction to R8 §1: one backup, one plan, one day

R8 §1 says the 19 Feb capture and plan can carry to 23 Feb, and that if the apply gate refuses the plan "as drifted", `plan` runs again
on 23 Feb. Both parts are wrong, and the safeguards that make them wrong must not be weakened:

- **Every plan, approval and backup lives at most 24 h.** `MAX_AGE_MS` = 24 h (`tools/v2/gap029-common.ts:25`). The tool refuses a
  stale plan and a backup older than 24 h at plan and at apply (`tools/v2/issue350-season-open-production.ts:77-100`). The wrapper refuses
  an approval that outlives the plan or the backup's 24 h minus 20 min (`tools/v2/gap029-ops-lib.ts:345-347`), and an apply with 20 min
  or less of backup freshness left (`:370-371`). The plan summary prints both limits.
- **A re-plan needs a new capture.** `prod-stage.sh plan` refuses a run that already has a plan ("a re-plan needs a new capture (never
  overwritten)", `prod-stage.sh:212`), and the 19 Feb backup is stale by 23 Feb anyway.
- **Nightlies do not drift the plan.** The surface digest excludes `import_batches` (`season-opening.ts`, tested in
  `tests/season-rollover.test.ts`; the digest was `de1f574b…` on 14 Nov, 5 Dec and 21 Dec despite daily settles), so R8's reason for a
  re-plan does not arise. On the day, an apply refused for "baseline drift" means the seasons, clubs, organisation or list rows changed
  between plan and apply: a STOP, not a routine re-plan. (The 19 → 23 Feb comparison is different: see §8.)

Verified: simulation N3 (approval to 4 days later: both refusals), N4 (expiry past capture + 23 h 40 min: refused), and the unit test
"a plan, backup or approval from the Friday 19 Feb capture cannot execute the Tuesday 23 Feb opening".

**Consequence (revision 2):** on Wed 23 Dec 2026 the owner runs the full sequence (capture → restore-assemble → plan → approve →
apply → accept) inside one backup's window. There is no preview run. The owner acknowledged this (O-350-T, 21 Dec). The 21 Dec
production-copy values (§7) are the only reference to compare against.

Revision 1 consequence (superseded): Tue 23 Feb binding, Fri 19 Feb preview stopping after `plan`.

## 3. Timeline (revision 2; AEDT; avoid 02:10–02:40, Wed 03:20–03:45, 04:50–05:45 settle, 05:45–07:15 apt, the Tuesday 10:00–10:30 slot)

Wed 23 Dec is not a weekly-slot Tuesday, so 11:00 is clear of every avoided time. 11:00 AEDT = `2026-12-23T00:00:00Z`.

| When | What | Writes production? |
|---|---|---|
| Before Wed 23 Dec (Tue 22 Dec) | Checklist §14 part A: G0b decision, the runner route, the tarball of R, the streamanator restore workspace at R (needs its own authorisation for DEV-host writes), access test (one SSH login; do not burst, see §15). *Revision 3: tarball, workspace and access done 21 Dec; G0b receipts confirmation and the route choice remain* | No |
| Wed 23 Dec 07:30–09:30 | Binding: `prep`, `preflight`, `capture` (one backup into BACKUP_ROOT), copy the capture to streamanator, restore-assemble, `plan` | Backup file only |
| Wed 23 Dec ~09:30–10:50 | Owner reviews the plan summary against §7 and the live state (O-11), then runs `approve` with `NOT_BEFORE` `2026-12-23T00:00:00Z` (11:00 AEDT) and `EXPIRES` the same day, no later than the earlier of the plan expiry and the printed "approvals must expire before". `approve` only writes files under the run directory; it does not touch the database | No |
| Wed 23 Dec from 11:00 (launch at about 11:02, off the 5-minute timer boundary; see §10) | `apply` (one detached run), `report` if the session drops, `accept`, G0 with a fresh ISSUE-332 liveness reading, `revalidate-season --season 2027` | **Yes: the opening** |
| Thu 24 Dec ~05:00 (read from 07:30) | G0c: the first nightly after the opening applies, with no `season_row_missing` HALT; the hourly check OK | Settle as usual |
| Before the apply | G0b signed, or the owner's written R8 §3 row 1 decision (§0) | No |
| 24 Dec – 17 Mar | The empty 2027 season is public to beta users (§9; owner-accepted). Reversal stays possible until a 2027 row depends on the season (§11) | No |
| Wed 17 Mar 2027 | first 2027 match; the first real 2027 load the next morning (§12) | No |

If 23 Dec fails before the apply, nothing is written. What a retry needs depends on where it stopped (§10). A wrapper STOP before the
apply lock is taken can be re-run on the same run, while the approval and backup are still inside their limits. A tool refusal or
rollback needs a new capture, plan and approval, possibly the same day. **Any other day is a new owner decision on D-350-1**, not
a carry-over: no backup, plan or approval from 23 Dec survives 24 h. The latest date for G0 remains 10 Mar 2027.

Revision 1 timeline (superseded): preview Fri 19 Feb, binding Tue 23 Feb 2027, G0c Wed 24 Feb.

## 4. Preconditions (each a STOP)

1. O-350-T acknowledged (done 21 Dec), and the owner is present from `preflight` to `accept` on 23 Dec.
2. R = the revision production serves when the capture starts (`release.mjs status`). If it is not `7d92042f`, re-derive every pin
   (§7); if the I350 surface files differ from §7, STOP for a new review. **No release may be promoted before the 23 Dec apply.** The
   ISSUE-351 successor carries migration 119 (`119_draftguru_gate_app_read.sql`, already on `main`), while
   `profile.production.env:20-21` (identical at R and `main`) expects ledger 118. After such a release, `preflight`
   (`prod-stage.sh:127-128`), the capture, the capture check and restore assembly all refuse. This is now tracked as an ISSUE-351
   release-readiness defect with a remediation plan
   ([record](../../docs/v2/evidence/issue350-early-opening-20261221/ISSUE-351-M119-LEDGER-MISMATCH.md)). Opening at 23 Dec
   does not fix it, and the opening must not wait for it.
2a. **Runner route (revision 4: the owner SELECTED the workstation runner as primary on 21 Dec; production-host route = documented
   contingency):**
   - **Workstation runner (PRIMARY):** `gap029-stage.ts` from `D:\tmp\i350-20261223\runner\cand` (a clean checkout at R
     extracted from the same tarball). This is the route of the genuine S1–S4 (3 Nov) and I336 (12 Nov) production runs: every file
     that crosses a host is hash-verified on both sides and connections are paced. On 21 Dec the workstation had node v26.13.1; the
     runner packed the tarball, loaded the production profile and stage I350, passed its unit tests (125 passed, 27 POSIX-only
     skipped), and Windows OpenSSH with the agent reached both `afldb` and `dev`. *Revision 4:* run end to end under node 26 from this
     very checkout against a simulated production host on streamanator over real Windows OpenSSH: PREPARATION COMPLETE, a future
     `--not-before` approval, the early apply refused, then COMMITTED_VERIFIED, accept and G0 OPEN, and every refusal case as expected
     ([record](../../docs/v2/evidence/issue350-final-readiness-20261221/README.md) §3). No compatibility problem.
   - **Production-host route (CONTINGENCY, owner's decision on the day):** `prod-stage.sh` phases by hand on the production host (procedure 01 §5), with the capture
     directory and `target.json` copied to streamanator and `backup.json`/`restore-evidence.json` back by hand, checking every sha256
     on both sides as the runner does.
   - Revision 2 chose the production-host route because the workstation had no Node; that no longer holds. streamanator still has no
     `afldb` alias, so the runner does not run there.
2b. **Restore workspace (revision 3): READY.** `/mnt/ssd/afldb-i350-20261223/rw` on streamanator, made at R by the unmodified
   `restore-workspace-setup.sh` from the tarball with sha256 `176a6df1ab34dbd308d321060456498e2c1487e5e0f7c314e4dc9c66148d3fbc`
   (`cand/` clean at R, `node_modules` 427 packages matching the lock, `venv` with psycopg, isolated cluster on port 55493, stopped).
   Pins, tooling and 569 unit tests verified at R. A restore of the authorised off-host copy of the 21 Dec production backup passed,
   and DEV services were unchanged ([record](../../docs/v2/evidence/issue350-preparation-20261221/README.md) §3). The same tarball
   goes to production on 23 Dec. If production serves a revision other than `7d92042f` on the day, this workspace does not match:
   STOP (§15).
3. The production checkout's `package.json`/`package-lock.json` equal R's (`prep` refuses otherwise).
4. R8 §3 rows 1, 2, 4 and 5 re-checked on the day: G0b route (ISSUE-332), R3 backups verified, procedure 01 §3 rows 1–8 (settle HALT
   present at R, `.env` key names present, no settle due or running, no release in flight), admin season editor quiet.
5. Revalidation keys present on every worker (A1 22 Nov proved it; re-check the key names, not their values).
6. Live state NOT_OPEN with no 2027 seasons row, or exactly the contract row (§8 case b). Anything else: the plan refuses; STOP.

## 5. Commands

Workstation route (the sequence simulated on 21 Dec, except that the simulated approval started immediately: the future `--not-before`
path is admissible in code (`gap029-ops-lib.ts:342-344`, enforced at apply `:366`) and now covered by a unit test, but was not
simulated). The runner prints copy-ready owner commands after `prepare`:

```
node --import tsx tools/v2/gap029-stage.ts pack    --rev <R> --out-dir <PACK>
node --import tsx tools/v2/gap029-stage.ts prepare --stage I350 --rev <R> --tar <TAR> --tar-sha256 <SHA> --private-root <RUNS> --restore-workspace <RW> --restore-host <streamanator alias>
#   revision 2: no preview; continue on the same day
node --import tsx tools/v2/gap029-stage.ts approve --run-dir <RUN> --digest <PLAN DIGEST> --expires <ISO Z> [--not-before 2026-12-23T00:00:00Z]
node --import tsx tools/v2/gap029-stage.ts apply   --run-dir <RUN>
node --import tsx tools/v2/gap029-stage.ts report  --run-dir <RUN>     # only if the session dropped; never starts another apply
node --import tsx tools/v2/gap029-stage.ts accept  --run-dir <RUN>
```

**Revision 3, the prepared values for 23 Dec (workstation runner; PowerShell, from `D:\tmp\i350-20261223\runner\cand`).** Each line
is one step; run them in order and stop at any failure (§10):

```
# -1. revision 4: a fresh PowerShell window; no simulation variable may be set (the 21 Dec simulation set them only in child processes)
Get-ChildItem Env:GAP029* ; node -v ; cd D:\tmp\i350-20261223\runner\cand ; git rev-parse HEAD ; git status --porcelain
#    expect: no GAP029_* variable except the optional GAP029_SSH_GAP_MS; v26.13.1; 7d92042fd11010eaa20966e2f49ae7a93e286568; no status lines. Anything else: STOP
# 0. ~07:30, one connection: confirm R is still what production serves (no --expect, so status writes nothing)
C:\Windows\System32\OpenSSH\ssh.exe -o BatchMode=yes afldb "cd /home/arm/projects/afldb && env PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:/usr/bin:/bin node deploy/release.mjs status"
#    expect: current 7d92042fd110-XWruOm_9nLCSMY8nGPqYU, revision 7d92042fd11010eaa20966e2f49ae7a93e286568, STATUS PASS. Anything else: STOP (§15)
# 1. prepare: upload + prep, preflight + capture, copy to streamanator, restore-assemble, evidence back, plan (not at :15-:20)
$env:GAP029_SSH_GAP_MS = '10000'   # optional: 10 s between connections instead of the 2.5 s default (home IPS, §15); it changes no gate
node --import tsx tools/v2/gap029-stage.ts prepare --stage I350 --rev 7d92042fd11010eaa20966e2f49ae7a93e286568 --tar D:\tmp\i350-20261223\pack-7d92042f\cand.tar.gz --tar-sha256 176a6df1ab34dbd308d321060456498e2c1487e5e0f7c314e4dc9c66148d3fbc --private-root D:\tmp\i350-20261223\runs --restore-workspace /mnt/ssd/afldb-i350-20261223/rw --restore-host dev
#    expect: PREPARATION COMPLETE stage I350 run I350-<stamp> plan <64 hex> class GENUINE_PRODUCTION, then the copy-ready owner
#    commands. They are labelled "WORKSTATION D:\dev\afldb": run them from D:\tmp\i350-20261223\runner\cand instead
# 2. owner review (§6, §7, §8, §14 D/E), then approve, apply at ~11:02, accept: the runner's printed commands with --not-before 2026-12-23T00:00:00Z
# 3. G0 and step 9: one interactive `ssh afldb` session, the two commands below
```

The tarball upload in step 1 is 351,715,051 bytes over the home uplink: allow for it in the 07:30–09:30 slot.

Production-host route: R8 §4 / procedure 01 §5 verbatim (`prod-stage.sh prep|preflight|capture`, restore-assemble on streamanator with
`STAGE=I350`, `plan|approve|apply|accept`). Then, from the serving checkout, R8 §4's G0 and step 9:

```
( set -a; . /home/arm/projects/afldb/.env; set +a
  node --import tsx tools/v2/season-opening-check.ts --dsn-env AFLDB_BACKUP_DATABASE_URL \
    --expect-database afldb_prod --expect-oid <OID from preflight> --expect-sysid <SYSID from preflight> --json ); echo "exit=$?"
npx tsx tools/maintenance/revalidate-season.ts --season 2027; echo "exit=$?"     # 0 and "2/2 worker(s)"; never restart as a fallback
```

R8 records OID 66668 and system identifier 7674454702926115004. Use the values `preflight` prints on the day. If they differ from R8's,
STOP and find out why.

## 6. What the owner approves (O-11)

`approve` writes the statement itself. The wrapper refuses a statement without the full plan digest, `D-350-1` or the full revision.
The simulated statement read: "I approve D-350-1: apply, once, to afldb_prod (database OID …, system identifier …) the digest-pinned I350
plan <64 hex> …, at execution revision <40 hex>, after this stage's own fresh restore-verified backup <sha256> (restore evidence <sha256>;
evidence class …) … one seasons row with every measured column NULL, last_season set to 2027 on the clubs and organisations named in the
plan, and one audit import_batches row. … before any row depends on the new season, recovery is the owner-run reversal statement.
Nothing else. No retry and no automatic restore. Window: from … until …".

Before typing it, check: digest = the 23 Feb plan's; evidence class `GENUINE_PRODUCTION` (any other class, e.g. `SIMULATION`, is a STOP); writes = §7;
revision = R; window on 23 Feb from 11:00 AEDT; expiry before both printed limits.

## 7. Expected values (re-derive in February; the 21 Dec copy gives the reference)

| Item | 21 Dec reference at `7d92042f` | February rule |
|---|---|---|
| Writes | INSERT 1 `seasons` row (2027, AFL, in_progress, notes "Season in progress at time of import.", measured columns NULL); `clubs.last_season` and `club_organizations.last_season` 2026 → 2027 for ids `[1,3,4,5,6,9,10,11,12,13,15,16,17,18,20,21,23,24]`; 1 audit `import_batches` row | must be EQUAL; any other id or count is a STOP |
| Baseline surface digest | `de1f574beadbd52ce6a1c02f37adc9754a126c859dfd335728c06447c5464a1c` | informational. A different value is not wrong in itself (an admin edit to clubs or lists changes it), but explain it before approving |
| After digest (G0 OPEN) | `803bd8362789dcca4308e53c2e9ff6b617eb9c2064ad904feaccb36e808808fb` | expected the same if the baseline is the same |
| G0 after | exit 0 OPEN, `identityResolvedForYear` 18, lists 18/18, maxYear 2027, problems [] | must match |
| Ledger | 118 rows, head `118_fixtures_unconfirmed_participants.sql` | the production profile pins 118 (§4 row 2: no release before the apply); any other value is a STOP |
| Pins at R (sha256) | `issue350-season-open-production.ts` `26e7c5e6…6aeea`; `season-opening-check.ts` `5ebd2ef8…52bc8`; `season-opening.ts` `a6fe9e42…65d0d`; `gap029-common.ts` `9a42b41b…2fe55`; `seasons.json` `1368e9b1…629b0`; `clubs.json` `9aaa8d46…74f32`; `prod-stage.sh` `f8ff92fe…7fcde8`; `profile.production.env` `9bee98b5…a8170`; `revalidate-season.ts` `79686485…6ca08`; `settle-afl-api.ts` `3f3fe8ee…c984`; `source-families.json` `cb1abece…b2a0`; `afl-api-identities.json` `131541c1…b31d` (full values: evidence `logs/iso/run-setup.log`) | re-hash at R; any I350-surface difference is a STOP |

Main (`e810acf8`) and DEV (`3d3b89fb`) hold the same I350 tool, library, contract, check, wrapper and settle bytes as `7d92042f`. Only
`revalidate-season.ts` (adds `--checkout-env`) and `season-revalidation.ts` differ, and the step 9 command is unchanged.

## 8. Drift and existing-state handling (revision 2: against the 21 Dec reference)

With no preview, compare the 23 Dec plan with §7 (the 21 Dec copy at `7d92042f`) on `changes`, `state`, `baselineDigest`,
`seasonsSha256`/`clubsSha256` and `revision`. Do not compare the plan digest: it always differs, because it binds the run's own
backup and times. Admin edits to clubs or lists between 21 and 23 Dec would change the baseline digest (row (a)).

| What 23 Dec shows | Meaning | Action |
|---|---|---|
| Same changes and baseline digest | Nothing on the I350 surface moved (nightlies never move it) | proceed to approval |
| (a) Different baseline digest, same changes | A clubs, organisations or list row changed (e.g. an admin edit) | find the change; approve only if it is understood and the contract still holds |
| (b) `insertSeason` false, same 18 ids | someone created the exact contract 2027 row | the plan completes only the clubs and organisations (rehearsed E2b/E7b); find out who wrote the row before approving |
| Plan refused: 2027 row differs from the contract | e.g. a row written by the admin match editor (`match-admin.ts` inserts `(year, league, status)` with notes NULL) | STOP. Do not edit the row to fit; owner decision (rehearsed E1/E2) |
| Plan refused: identity problems | a club's `last_season` is not 2026/2027, a slug changed, a historical club marked current | STOP; owner decision (rehearsed E3/E4) |
| Different ids or counts with no refusal | contract or register changed at R | STOP; new review |

If the apply itself refuses with "baseline drift", something changed between plan and apply on the day (rehearsed E6/E7). Nothing was
written. A new plan needs a new capture and a new approval.

## 9. Public and nightly effect (verified on copies)

- **At the opening (no matches yet):** `/seasons/2027` goes from 404 to an empty "Season in progress" page ("— matches", "current only
  as at —", empty ladder, "No votes recorded"); `/seasons` lists 2027 "In progress"; `/seasons/2026` shows "2027 →" instead of "Latest
  season"; home shows 131 seasons, latest 2027; `/clubs` shows 18 ranges ending 2027. Club and player pages, Brownlow (`/brownlow/2027`
  stays 404), records, AFLW, search and other seasons are unchanged. The home page's featured matches change randomly on every render.
  Up to one ISR window per worker until step 9 runs.
- **After the first 2027 round:** the season page shows the round, ladder, leading goalkickers and "as at <date> (round 1)"; club pages
  gain a 2027 row; attendance not supplied shows "—" (NULL, not 0); `brownlow_votes` stays NULL; search answers 2027 questions.
- **Duration (revision 2, owner-accepted):** the empty state lasts from 23 Dec 2026 to the first match on 17 Mar 2027, not about three
  weeks. Separately, ISSUE-410: the player profile closes current players' career spans at 2027-01-01T00:00Z, because it reads the
  wall clock. That happens whether or not 2027 is open; the opening does not change it.
- **Nightly:** before the opening, any 2027 unit HALTs with nothing written (the ISSUE-332 alarm fires). After it, empty feeds apply a
  no-op batch and leave the season row untouched. Units load as above, and re-runs are idempotent.

## 10. Outcomes and failure handling (procedure 01 §7; no retry, no improvisation)

Where it stopped decides what a retry needs.

| Outcome | State | Next |
|---|---|---|
| Wrapper STOP **before** the apply lock (`prod-stage.sh:241-255`): e.g. "the approval window has not opened" (run before 11:00), or a `no_conflicts` STOP 4 because a writer unit or a matching process was active | nothing written, no `apply.lock` | fix the cause and re-run `apply` on the **same** run (gates re-checked; the approval and backup must still be inside their limits). Likely sources at 11:00: any `WRITER_UNITS` timer firing on a 5-minute boundary, if one is installed on production (e.g. the Brownlow poll); the hourly ISSUE-332 check at :17 matches the `settle-` pattern during capture. Launching at about 11:02 avoids the boundary |
| COMMITTED_VERIFIED (exit 0) | opened and independently verified | `accept`, G0, step 9, then G0c the next morning |
| NOTHING_WRITTEN (exit 0) | already open as contracted | `accept`; find out who opened it |
| REFUSED_BEFORE_MUTATION (1) or ROLLED_BACK (2), recorded with an OUTCOME line | nothing written / committed | read the reason (e.g. drift; the in-transaction proof, rehearsed E10). These two outcomes do not block other runs (`stage_run_gate`, `prod-stage.sh:97-104`): a new attempt needs a new capture, plan and approval, which can be the same day |
| **OUTCOME_UNDETERMINED**: the tool printed no OUTCOME line (a tool refusal raised outside the apply transaction, e.g. revision or contract mismatch, wrong target), or was killed, or the state probe contradicts it (`gap029-ops-lib.ts:407-416`) | read `report` and `state`; a refusal outside the transaction wrote nothing, but the wrapper cannot prove it | `report`, then `state`. Never start a second apply. **`stage_run_gate` refuses preflight, capture and apply for every new I350 run until an owner decision** ("one apply per stage: report on it and get an owner decision"). Do not delete or edit the lock or outcome files to get past it |
| Apply process killed while it waited for its lock (tool level: rehearsed E8b) | nothing written, no record; `state` BASELINE | under the wrapper this is OUTCOME_UNDETERMINED (row above). The wrapper launches the apply detached, so a dropped SSH session does not kill it |
| G0 not 0 after COMMITTED_VERIFIED | contradiction | STOP; do not reverse in a hurry; record and escalate |

## 11. Recovery

`docs/v2/evidence/remediation-20261114/rollover/reverse-opening.sql`, as `afldb_owner`, one transaction, owner-run, and only while
nothing depends on 2027. It refuses if the 2027 row is not the untouched opened row, or if any 2027 match, club-season or staging match
exists. First compare its hardcoded id lists with the plan's `changes.clubIds`/`orgIds` (equal on the 21 Dec copy). Rehearsed: it
restores the pre-opening digest, still works after an empty nightly, and refuses once a 2027 match has loaded. After that point the
season is not reversible by script. A problem then is a new incident.

**Case (b) caveat:** if the 23 Feb plan had `insertSeason` false (the contract row existed before the opening, §8), the opening did not
insert the seasons row. The script still deletes it (`reverse-opening.sql:46-48`). Before any reversal in that case the owner decides
whether the row goes (and the DELETE is removed or kept by an explicit decision). The script is not edited here.

## 12. Monitoring after the opening

- G0c (Thu 24 Dec ~05:00 AEDT, if opened 23 Dec): the settle unit `Result=success`, the hourly ISSUE-332 check OK, and a completed
  settle batch for season 2027 with no `season_row_missing`. The nightly takes its season from the repository register
  `data/reference/seasons.json` (`deploy/afldb-settle-afltables.sh:130-136`), not from the database row. So opening the row does not
  change what the nightly fetches. It only removes the HALT that 2027 units would otherwise hit.
- 24 Dec – 17 Mar (revision 2): about twelve weeks of empty-feed nightlies against an open 2027 (rehearsed behaviour: no-op batch,
  season row untouched). The hourly ISSUE-332 check continues. Fixture amendments do not touch the I350 surface.
- First match night (2027-03-17 → morning of 18 Mar): the first real 2027 load; `c7-observe.ts` and the ISSUE-332 hourly check.
- **ISSUE-384 A-01** (Opening Round matching fix, on `main` only) does not affect 2027, which has no Opening Round. The production
  release plan recommends it before 2027 round 2. That is release work (ISSUE-351 path), outside this packet.

## 13. Not covered and not claimed

- No real 2027 nightly has run anywhere. The Round 1 unit is a simulated 2026 grand-final payload with 2027 round fields, used only on
  a disposable copy.
- The production host route (`prod-stage.sh` on the real host, BACKUP_ROOT, the real SSH path) is unexercised. The simulation ran the
  same scripts with local ssh/scp stand-ins on streamanator.
- Production state since the 21 Dec off-host dump is not read. Every February value comes from February. (Revision 3: one
  read-only production session at 2026-12-21T02:11Z read the state in [record](../../docs/v2/evidence/issue350-preparation-20261221/README.md)
  §2. It is an observation, not the binding capture; every value is re-read on 23 Dec.)
- Revision 3: the workstation runner under node 26 has not run `prepare` end to end. The sealed-evidence assembly was not re-run in
  the new restore workspace (it needs a genuine capture directory); only its restore step was tested there. *Revision 4: the first
  point is closed: the runner ran end to end under node 26 against a simulated production host, sealed assembly included, in a separate
  simulation workspace. The prepared 23 Dec workspace was deliberately left untouched, so its own assembly first runs on 23 Dec.*

## 14. Owner execution checklist (revision 2, Wed 23 Dec 2026)

Tick each box at the sitting from what the tools print that day. No value from this packet counts as current production evidence;
the 21 Dec column in §7 is only the reference to compare against. A box that cannot be ticked is a STOP.

**A. Before the sitting (by Tue 22 Dec)** (revision 3: state at 21 Dec, [record](../../docs/v2/evidence/issue350-preparation-20261221/README.md))

- [x] **G0b:** sign the refreshed statement ([decision record](../../docs/v2/evidence/issue350-early-opening-20261221/README.md) §2), or
      record the written R8 §3 row 1 decision to open with G0b only partly met. *21 Dec: the owner approved the statement unaltered,
      subject to confirming the recorded alarm receipts (22 Nov and 10 Dec, record §1). The signature is recorded only after that
      confirmation. OPEN.* *Revision 4: the owner confirmed both receipts and signed on 21 Dec 2026; G0b MET (automated route)
      ([record](../../docs/v2/evidence/issue350-final-readiness-20261221/README.md) §1). DONE; the fresh liveness reading at G0 stays (part G).*
- [x] **Route:** the owner chooses the workstation runner (recommended) or the production-host route (§4 row 2a). *Tarball of R
      ready: `D:\tmp\i350-20261223\pack-7d92042f\cand.tar.gz`, sha256 `176a6df1ab34dbd308d321060456498e2c1487e5e0f7c314e4dc9c66148d3fbc`
      (same bytes on streamanator). Route choice OPEN.* *Revision 4: the workstation runner SELECTED as primary (production-host route
      = contingency); verified end to end under node 26 in simulation (record §3). DONE.*
- [x] **Restore workspace:** *done 21 Dec: `/mnt/ssd/afldb-i350-20261223/rw` at R, port 55493; disk 456 G free; PostgreSQL 16.16;
      restore test passed (record §3).*
- [x] **Access:** *done 21 Dec: one production session (Windows OpenSSH, agent key; host key = known_hosts) and the streamanator
      sessions succeeded. Git Bash's ssh cannot use the agent: use `C:\Windows\System32\OpenSSH\ssh.exe`.* No rapid retries: a burst
      of SSH attempts can trip the home firewall's IPS and reset port 22 (§15).
- [ ] **No release:** nothing promoted on production since `7d92042f`; no release, settle trigger or admin data edit planned before
      the apply. *21 Dec 02:11Z: true (current = `7d92042fd110-XWruOm_9nLCSMY8nGPqYU`, STATUS PASS). Re-check at 07:30 on 23 Dec (§5
      step 0).*

**B. Production host and identity (23 Dec, from 07:30)**

- [ ] `prep R <tar sha256>` passes: checkout equals R, `package.json`/`package-lock.json` equal R's.
- [ ] `preflight R I350` passes: host `afldb-prod`, user `arm`, database `afldb_prod`, OID and system identifier as `preflight` prints
      (R8 recorded 66668 / 7674454702926115004: a difference is a STOP), extensions as the profile, no writer unit active, order gate
      clear, no earlier I350 run blocked by `stage_run_gate`.
- [ ] **Serving revision** = R (`release.mjs status`), and the I350 surface pins at R match §7 (a difference is a STOP for review).
- [ ] **Migration ledger** = 118 rows, last `118_fixtures_unconfirmed_participants.sql` (preflight prints it; any other value is a STOP;
      see ISSUE-351).

**C. Backup and restore verification**

- [ ] `capture R I350`: one fresh backup in BACKUP_ROOT; the capture check passes; the ledger is unchanged across the capture.
- [ ] Copy the capture directory to streamanator; `restore-assemble-host.sh` with `STAGE=I350` restores it on a NEW isolated cluster and
      writes sealed restore evidence (restored ledger 118; production-target identity check passes).
- [ ] Note the backup sha256, the restore-evidence sha256 and the backup time. The apply must start before backup + 24 h − 20 min.

**D. Fresh plan and the exact expected write set**

- [ ] `plan R I350 RUN`: state NOT_OPEN (or exactly case (b), §8), evidence class `GENUINE_PRODUCTION`, revision = R.
- [ ] Write set **exactly**: INSERT 1 `seasons` row (2027, AFL, `in_progress`, notes "Season in progress at time of import.", every
      measured column NULL); `clubs.last_season` and `club_organizations.last_season` 2026 → 2027 for ids
      `[1,3,4,5,6,9,10,11,12,13,15,16,17,18,20,21,23,24]`; 1 audit `import_batches` row. Anything else is a STOP.
- [ ] Baseline digest compared with `de1f574b…` (§7): equal, or the difference explained before approval (§8 row (a)).
- [ ] The plan's `changes.clubIds`/`orgIds` equal the id lists hardcoded in `reverse-opening.sql` (§11).

**E. O-11 approval**

- [ ] The owner reviews the plan summary, the full digest, revision R, the live state and the write set, and is satisfied.
- [ ] `approve R I350 RUN <DIGEST> <STATEMENT_FILE> <EXPIRES> 2026-12-23T00:00:00Z`: the statement names D-350-1, the full digest and the
      full revision; window from 11:00 AEDT 23 Dec; expiry the same day and before both printed limits.

**F. Application and verification**

- [ ] At about 11:02 AEDT: `apply R I350 RUN` (once; detached). If the session drops, `report` only; never a second apply.
- [ ] Outcome COMMITTED_VERIFIED (or NOTHING_WRITTEN with the reason found); `accept R I350 RUN` passes (outcome, state, verify).
- [ ] **G0** (`season-opening-check.ts`, §5): exit 0 OPEN, `identityResolvedForYear` 18, lists 18/18, maxYear 2027, problems [];
      after-digest equals `803bd836…` if the baseline was `de1f574b…`.
- [ ] `revalidate-season.ts --season 2027`: exit 0, "2/2 worker(s)". Never restart as a fallback.
- [ ] Public spot check (beta): `/seasons/2027` shows the empty "Season in progress" page; `/seasons/2026`, `/brownlow/2027` (404) and
      `/clubs` as §9.

**G. G0 acceptance (ISSUE-332)**

- [ ] A fresh hourly-check liveness reading (runs present / expected since 22 Nov, all OK) taken with G0 and recorded
      (revision 3: `docs/v2/evidence/issue350-preparation-20261221/scripts/g0b-liveness.sh`, read-only on streamanator:
      `C:\Windows\System32\OpenSSH\ssh.exe -o BatchMode=yes dev "bash -s" < g0b-liveness.sh`).
- [ ] G0 recorded OPEN in ISSUE-332's register with the date.

**H. G0c (Thu 24 Dec)**

- [ ] The settle unit ended `Result=success`; a completed settle batch for 2027; no `season_row_missing`; the hourly check OK.
      (revision 3: one read-only session, `docs/v2/evidence/issue350-preparation-20261221/scripts/g0c-prod-readonly.sh`, plus
      `g0b-liveness.sh` on streamanator.)

**I. Recovery and reversal conditions**

- [ ] Any STOP before the apply: nothing is written. Follow §10 for what a retry needs. A different day needs a new owner decision.
- [ ] OUTCOME_UNDETERMINED: `report`, then `state`; no second apply; owner decision (`stage_run_gate`). Do not touch lock or outcome files.
- [ ] G0 not 0 after COMMITTED_VERIFIED: STOP and escalate; do not reverse in a hurry.
- [ ] Reversal (`reverse-opening.sql`, owner-run, as `afldb_owner`) is available only while no 2027 match, club-season or staging
      match exists (until 17–18 Mar 2027 at the earliest). Mind the case (b) caveat (§11). After that, a problem is a new incident.
- [ ] Rollback of the application is unrelated to the opening and is not a recovery path for it.

## 15. What could prevent execution on 23 Dec (revision 2)

| Risk | Effect | Mitigation |
|---|---|---|
| G0b neither signed nor replaced by the written R8 §3 row 1 decision | the R8 precondition fails: no apply | sign the statement or record the decision before the sitting. *Revision 4: CLEARED, signed 21 Dec* |
| No runner route chosen (revision 3: the workstation has node 26 again; streamanator still has no `afldb` alias) | cannot start | the owner chooses the workstation runner or the production-host route before the sitting (§4 row 2a). *Revision 4: CLEARED, workstation runner selected; node 26 verified end to end in simulation* |
| Workstation runner fails under node 26 mid-`prepare` | that run stops; the runner says what it left behind and retries nothing | not improvised: a STOP before the apply lock writes nothing to the database; a new attempt needs a new capture (§10), on the production-host route if the owner so decides |
| Restore workspace at R missing on streamanator | `plan` refuses without sealed restore evidence | revision 3: ready at `/mnt/ssd/afldb-i350-20261223/rw` (retained until G0c); a different R on the day needs a new workspace and review: STOP |
| A release promoted, or ledger ≠ 118 | `preflight` / capture refuse (ISSUE-351 mismatch) | no release before the apply; a different ledger is a STOP |
| Production serves a revision other than `7d92042f` | pins re-derived; an I350 surface difference needs a review | STOP for review; it cannot be absorbed on the day |
| A 2027 `seasons` row exists that is not the contract row, or club identity problems | plan refuses | STOP, owner decision (§8) |
| SSH resets after repeated attempts (home firewall IPS, Aug 2026 record) | access lost mid-sitting | few, spaced SSH sessions; if it trips, the owner clears it in the firewall app; HTTP still works |
| A writer unit or `settle-` process active at capture or apply (the :17 hourly check; 5-minute timers) | wrapper STOP before the lock | avoid :15–:20 for capture; launch apply at ~11:02 |
| Backup freshness runs out (approval limit capture + 23 h 40 min; apply needs > 20 min left) | apply refuses | the whole sequence in one morning |
| Owner unavailable for the full sitting or for G0c on 24 Dec | cannot approve / G0c unread | the owner confirms availability; G0c can be read later on 24 Dec from the logs |
| Live production state unread since 21 Dec | unknown drift | the plan shows it; §8 decides |

## 16. Revision map and outage dates (revision 4)

**Why the checkout and the serving revision differ.** At the 24 Nov release sitting, P2 fast-forwarded the production checkout
`/home/arm/projects/afldb` to `17822b29`. P4 then refused at the 11:30 cutoff, before any gate or link change, so the release was DEFERRED
and `current` stayed `7d92042fd110-XWruOm_9nLCSMY8nGPqYU`
([SITTING-20261124.md](../../docs/v2/evidence/release-17822b29-20261124/SITTING-20261124.md) :192-204). The service runs the release tree, not the
checkout. `7d92042f` is an ancestor of `17822b29` (57 commits behind).

| Sitting step | Bytes run | Relation to R = `7d92042f` |
|---|---|---|
| §5 step 0 `deploy/release.mjs status` | serving checkout (`17822b29`) | file byte-identical to R |
| Runner, `check-capture`, `check-target` | `D:\tmp\i350-20261223\runner\cand` | R |
| `prep` … `accept` (every wrapper phase and stage tool) | `/home/arm/ops/gap029-stages/7d92042f/cand` from tarball `176a6df1…` | R; uses only `.env`, `node_modules` (package files must equal R's, `prep` checks) and `.venv` from the checkout; the capture's `deployed_checkout_revision` will read `17822b29` and is informational only (no consumer) |
| Restore assembly | streamanator `rw/cand` | R |
| G0 `season-opening-check.ts` | serving checkout | import closure byte-identical to R |
| Step 9 `revalidate-season.ts` | serving checkout | differs: opt-in `--checkout-env` (not passed); optional `playerPaths` (not sent, body stays `{"season":2027}`); a reply without a worker id from a multi-worker cluster now counts as a failure, which R's route never sends (R's `server-cluster.mjs` sets `AFLDB_WORKER_ID`). Expected unchanged: exit 0, "2/2 worker(s)" |
| Recovery `reverse-opening.sql` | either copy | byte-identical at both |
| G0c nightly (settle shell, CLI and library) | serving checkout | byte-identical to R (its post-load revalidation is the `17822b29` client above, as on every nightly since 25 Nov) |
| Application | release tree `7d92042fd110-…` | R |

No other difference between the revisions is run by the sitting. Conclusion: every step uses its intended revision, and no unreviewed
difference affects the opening, verification, refresh or recovery. Details:
[final readiness record](../../docs/v2/evidence/issue350-final-readiness-20261221/README.md) §4.

**Outage dates.** The "7 Dec" and "8 Dec" references are one streamanator outage: 7 Dec 15:38Z–19:48Z = 8 Dec 02:38–06:48 AEDT
(UTC+11). The four missing hourly runs are 7 Dec 16:17Z–19:17Z = 8 Dec 03:17–06:17 AEDT. Every count since (375/379, 689/693, 691/695) shows
those four and no other gap (record §5).
