<!-- DOC | Plan for the CAND-M re-pin, qualification and release preparation of ISSUE-351 -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# PLAN: ISSUE-351 CAND-M re-pin, qualification, rehearsal and release records (22 Dec 2026, stream 351, run 2)

Tier **T3** (release packet + tooling evidence + shared ledgers; no candidate code change is intended). Branch
`claude/issue-351-candm-repin` from `origin/main` `210ebdc6`, worktree `D:\dev\afldb-issue-351r`.

## 0. Binding inputs

- Owner decisions 22 Dec: **D-R1b APPROVED** (CAND-M `3439bb3f3c5ebb369deb05b47315a0f8be7c8310` for preparation and
  qualification; NOT execution); **D-R2** = review the EXISTING approved off-host backup infrastructure and RECOMMEND, owner decides;
  **D-R3** = earliest realistic supported window, objective before the ISSUE-410 rollover (2027-01-01T00:00Z = 11:00 AEDT 1 Jan);
  **D-R4 APPROVED** (advance the release-base pin only after a successful production release and acceptance; record, do not do);
  **D-R5 APPROVED** (no GAP-029 stage while the serving release's expected migration head is incompatible with the live DB; verify and
  record enforcement).
- Authorised: shell/Git/GitHub, SSH to streamanator for disposable workspaces/clusters and read-only inspection, builds, tests,
  commits, push, PR (no merge). NOT authorised: any production contact; writes to `afldb_dev`, `~/projects/afldb` or the `afldb`
  service; `wsl`; `.codex/`; ISSUE-411; design activation.
- Contract documents: `docs/v2/evidence/issue351-m119-compat-20261222/SUCCESSOR-RELEASE-DRAFT.md` §3/§4 (re-pin work and harness list);
  `docs/v2/evidence/release-18a018d6-successor-20261201/evidence/repin-cand5-20261208/README.md` (the 8 Dec re-pin as precedent:
  design decisions 1-15, commit/T discipline, runs); `PINS.md`, `RUNBOOK.md` of that packet.

## 1. Facts established before the plan (read-only Git, 22 Dec)

- `origin/main` = `210ebdc6`; CAND-M tree `2a75e8b5` (= tree of `f270a540`, the PR #94 head). `git diff 3439bb3f 210ebdc6 -- src tools
  deploy tests package.json package-lock.json` is empty: `main` is CAND-M plus records.
- `git diff a073cdd9 3439bb3f -- deploy tools/v2/gap029-ops src/db/migrations tools/db` is empty: the 22 Dec lifecycle (run at N =
  `a073cdd9`) exercised byte-identical wrapper, release tool, runner and migrations.
- `git diff 24a21815 3439bb3f -- src/db/migrations` is empty. CAND5, `7d92042f` and `a21eeb05` are ancestors of CAND-M.
- **Class change SERVE `7d92042f`..CAND-M is no longer "exactly A 119"**: it is `M deploy/afldb.service.d/release-route.conf`
  (comment lines only), `M next.config.ts` (ISSUE-388 site-design build input), `M package-lock.json` (+3 lines: root `engines`),
  `M package.json` (`engines.node 22.x`; `build` now runs `tools/build/resolve-site-design.ts` first; three scripts added),
  `A src/db/migrations/119_draftguru_gate_app_read.sql`. P2's class rule must be re-designed to exactly these five, each blob-pinned.
- Bound tools at CAND-M: `deploy/release.mjs` `06d79995…` (changed), `package.json` `a80915f4…` (changed); the other five
  (`env-in-standalone.mjs`, `post-install-check.sh`, `revalidate-season.ts`, `season-revalidation.ts`, `tsconfig.json`) unchanged.
  `LOCK_SHA` `b00efd0c…` (changed). `server-cluster.mjs`, `migrate.ts`, `migration-safety.ts`, `backup.sh` unchanged.
- Non-records delta CAND5..CAND-M: 644 paths (ISSUE-388 site designs dominate; 410, 404, 412, 414, 351 m119 compat). None of it is
  independently reviewed as a release delta; P2 prints it as such (precedent design decision 3).

## 2. Steps

| ID | Step | Output | Verification |
|---|---|---|---|
| S1 | Identity and ledger-contract assertions (draft §3 steps 1-2) from Git objects only: CAND-M, migrations unchanged, the seven profile keys, both names digests recomputed from `git ls-tree` name lists (118 = tree minus 119), `M119_SHA` | `evidence/repin-candm-20261222/S1-identity.txt` | every value equals the draft's; any mismatch STOPs the run |
| S2 | **Packet re-pin** (records only, under `docs/v2/evidence/release-18a018d6-successor-20261201/`): (a) CAND literal → CAND-M and a header history line in every member and every harness naming CAND (`scripts/*`, `rehearsal/rehearse-d4*.sh`, `printed-check.sh`, `phase4/d4p4-*`, `m119/m119-*`); (b) P2 class C pins re-derived: `DELTA`, `DELTA_EXEC`, `NEW_DELTA` (`a21eeb05..CAND-M`, printed NOT independently reviewed), `TREE_APP_DEV` at CAND-M, the five-line class-change set with each blob sha256 pinned, `MIG_SHA`, `SUP_NEW`, `LOCK_SHA`, ancestry chain gains CAND5 ⊂ CAND-M; (c) `R1_TOOLS_REV` and `R1_TOOLS_PINS` (byte-identical block in P5 and rollback); (d) P3 `TC_EVIDENCE` → the S3 typecheck; P3b adds `migrationLedger` (`status ok`, rows 119, last `119_…`, pending `["119_…"]`) next to the site-design assertion (design `classic`); (e) the m119 state block (P4 and `r1-m119-migrate.sh`, byte-identical) adds the names digest (118 `e3ffb49e…`, 119 `e8692e64…`); (f) `r1-rollback.sh` asserts the printed `ledger: the database is 1 migration(s) ahead … accepted` line, fails on `ledger: not-checked`, and prints the D-R5 rule; (g) RUNBOOK rows 0 / 5a / 5b / 5c of draft §5 (wrapper ledger rows, operator-run from the CAND-M pinned GAP-029 checkout); (h) `scripts/SHA256SUMS` (text form), manifest pin, PINS.md new §2c and §5 entry, RUNBOOK header/§1/§4/§5/§6; packet stays UNDATED | commits A (scripts+harnesses = SREV) and B (records naming SREV = T); `evidence/repin-candm-20261222/REPIN.diff` | `git diff 0da4fe66 SREV -- scripts/` reviewed line by line; manifest re-derived from `git show SREV:` bytes |
| S3 | **CAND-M qualification** on streamanator, Node 22.23.2, fresh workspace `/mnt/ssd/afldb-c1222b-351q-<UTC>` (mode 700) from `git archive 3439bb3f`, own `npm ci`: lock sha; `npm run typecheck`; `npm run lint:gate`; `vitest` `tests/gap029-ops.test.ts tests/gap029-assembly.test.ts tests/deploy-release.test.ts`; plus the DB-free suites of the CAND5..CAND-M delta touching release/build (`next.config`/site-design build input, ISSUE-410, ISSUE-414 preflight) chosen by name from the delta. No DB, no service | `evidence/repin-candm-20261222/S3-qual.txt` (+ logs) | exit codes and totals; anything RED that is a CAND-M defect → candidate-tree question to the owner (§4) |
| S4 | **Lifecycle at CAND-M** on a disposable isolated cluster restored from a COPY of the newest verified off-host production dump in `/mnt/ssd/afldb-offhost-prod` (the same source and treatment as the 22 Dec lifecycle; read-only, `.verified-` marker required): rerun `m119-life.sh` with `N=3439bb3f…` (steps 1-10, 9b), which covers `release.mjs build --revision CAND-M --afldb-env production --site-design classic` (printed migration-ledger line, `release.json` `migrationLedger`/`siteDesign`), `ledger base/candidate`, migrate, capture/restore, rollback refusals and acceptance, roll-forward | `evidence/repin-candm-20261222/lifecycle/` | every exit as wanted; workspace deleted after copying non-sensitive logs |
| S5 | **Packet rehearsals at T**: `succ4-block-test.sh` and `printed-check.sh` (workstation Git Bash), `rehearse-d4-run.sh` (streamanator disposable stage), `phase4/d4p4-run.sh` (disposable containers), `m119/m119-run.sh` (isolated cluster from the dump copy). Harness changes only where CAND-M facts require them (fixtures naming 118/`984b4422`, the class rule, P3b ledger, rollback assertion); `m119-host.sh` must not fetch from `~/projects/afldb` (ship a bundle instead) | `evidence/{succ4,printed,rehearsal,phase4,m119}/candm-*-run.txt` | PASS counts recorded against CAND5's (13/13, 72/0, 473/0, 22/22, 29/0) with every delta explained |
| S6 | **Independent review** (`afldb-reviewer`) of the re-pinned packet at T and the S3-S5 evidence; MED+ fixed by me, affected harnesses rerun, new T | `evidence/repin-candm-20261222/REVIEW.md` | no open MED+ |
| S7 | **D-R2**: existing off-host backup infrastructure from the records (ISSUE-351/352 entries, G0b, `scheduled-backup`, `offhost-pull`, ISSUE-387 settle-check/pull, ISSUE-350 final-readiness workstation runner, 5 Dec Q1-Q5 nomination record): table of endpoints with capacity, retention, access, restore-verification evidence, Q1-Q5 status; recommendation; owner decides | README §D-R2 | each cell cited `file:line` or marked unknown |
| S8 | **D-R3**: earliest eligible windows from the actual prerequisites (D-R2 + qualification incl. a genuine scheduled 03:10 transfer, re-dating + verify-bundle reinstall, review, §6 approval, sitting rules/cutoffs, 05:07 AEDT settle, receipt freshness, ISSUE-410 deadline, DST) | README §D-R3 | each constraint cited |
| S9 | **D-R4/D-R5 records and D-R5 verification**: where tooling enforces (R0 wrapper refuses at 119; CAND-M wrapper refuses at 118 before 5a; capture refuses) and where it is procedural only (F-013: CAND-M wrapper after a rollback to `7d92042f`); a mechanical guard would change the candidate tree → owner decision, not done | README §D-R4/§D-R5; RUNBOOK §6 rule text | cited to lifecycle rows |
| S10 | Records: `docs/v2/evidence/issue351-candm-repin-20261222/` README + SHA256SUMS; `issues.md` 351 entry (new top paragraph only), `IssuesIndex.md` 351 row and the Open Issues table row; `CHANGELOG.md` Unreleased only if a retained behaviour change exists (expected: one operations line for the re-pinned packet, or none) | commit C | `git diff --stat` confined to the 351 entry/row and the evidence/packet folders |
| S11 | Push, PR to `main` (no merge); clean up every workspace/cluster I created (no process cwd inside, no `postmaster.pid`); return file `D:\tmp\cycle-20261222b-returns\351.md` | PR URL | `ls` of `/mnt/ssd` shows none of mine left |

## 3. Ordering and safety

- S1 before S2; S3 and S4 may run while S2 is authored (they test CAND-M, not the packet). S5 needs T. S6 after S5. S10 after S6.
- No step contacts production. No step writes `afldb_dev`, `~/projects/afldb`, the service, or the shared `afldb_test`.
  Isolated clusters use their own ports (55520-55523 or a fresh range), own system identifier, own role secrets in the workspace.
- DSNs never on a command line (PG* env or a 0600 file inside the workspace).
- The production-dump copy is production data: workspace mode 700, deleted with its cluster at the end; only non-sensitive logs kept.

## 4. Candidate-tree rule

CAND-M is fixed. Any finding whose fix needs a change under `src/`, `tools/`, `deploy/`, `tests/`, `package*.json` or `next.config.ts`
**stops that part** and becomes an owner decision (a new candidate). Packet scripts, harnesses and records are not the candidate tree.

## 5. Risks the reviewer should weigh

1. P2's class rule widening from one to five pinned changes (next.config.ts and package.json change the production build).
2. `package.json` `build` now runs `resolve-site-design.ts`: the production build's design comes from the readiness rule and the
   stored design; production's stored design must resolve to `classic` (DEV's stored `footy-record` stopped today's DEV deploy).
   The S4 lifecycle on the production dump shows what production resolves to.
3. `TREE_APP_DEV`: DEV's serving revision is not CAND-M today (the DEV deploy of `3439bb3f` stopped); the pin is computed at CAND-M and
   the DEV-equality evidence is the main session's DEV deploy (pending).
4. Whether rerunning `m119-life.sh` on the production-dump copy is within "disposable restore" (the 22 Dec lifecycle set the precedent).
5. Harness fixtures that hard-code `984b4422` (lock) or a one-line class change.

## 6. Amendments from the launch review (PASS-WITH-MED, `PLAN-issue351-candm-repin-REVIEW.md`), adopted before step S1

1. **Wrapper rows (F-001).** No new "row 0". The base check becomes row **5w** (after P2, before 5a): `prod-stage.sh prep <CAND-M> <tar>`
   (a production write: the pinned GAP-029 checkout under the wrapper's own root, recorded as such in RUNBOOK §4a) then
   `prod-stage.sh ledger <CAND-M> base`; row **5b** after 5a: `ledger <CAND-M> candidate`. Row 5c dropped (no stage is named; a stage
   preflight is the stage's own procedure). Lifecycle evidence: `prep` at an R0 checkout exits 3, at CAND-M exits 0.
2. **Site design (F-002).** No `--site-design` on build. P1 requires zero `^AFLDB_SITE_DESIGN` lines in `.env`; P3 runs
   `resolve-site-design.ts --check` before the build and STOPs unless `{"design":"classic","source":"db"}`; P3b asserts `release.json`
   `siteDesign` classic/db, `migrationHead` `119_…` and `migrationLedger` (status ok, rows 119, pending `[119_…]`).
3. **Class rule (F-003).** S1 records the three config diffs, dependency/lock-package deep equality apart from root `engines`, and
   same/CHANGED of the P2 tail files. P2 pins the five entries' blobs and asserts the drop-in's non-comment lines equal SERVE's.
   False "lock unchanged" statements rewritten (bound-tools block stays byte-identical in P5 and rollback). `ROUTE_SHA` decided in S1.
4. **Rollback (F-004).** P1 asserts the serving release's `migrationHead` is `118_fixtures_unconfirmed_participants.sql` (or absent →
   STOP for the owner). `links` prints the link state and the restart instruction whenever the rollback command exits 0, then checks
   the ledger line and prints a distinct result line.
5. **DEV identity (F-005).** The DEV-identity pin is renamed `TREE_APP_CAND` and P2 prints only what it checks. Open owner precondition:
   DEV has not served CAND-M, and a DEV build would bake `footy-record`, not Classic.
6. **Harness literals (F-006).** The review's F-006 table is the checklist; `BASE`/`OPPREP` descend from CAND-M. A mismatch where
   production's `node_modules` (lock `984b4422`) meets CAND-M's lock `b00efd0c` is escalated, not patched.
7. **§3 (F-007).** S3 completes before commit A. Rehearsal side effects outside `/mnt/ssd`: a systemd user unit `afldb-d4-reh`
   (created and removed), docker build/run `--network none` without bind mounts, `~/d4p4-ws.*`; no read of `~/projects/afldb`
   (m119-host fetches from a shipped bundle). LOW F-008 (run suites in a clone with `.git`), F-009 (digest expression), F-010
   (baselines of `0da4fe66`) adopted.

**Scheduling note (17:07 AEDT).** The full re-pin with amendments 1-7 and five harness reruns exceeds one evening. Order of work:
S1, S3, S4 and the D-R2..D-R5 records first (they do not depend on the packet bytes); S2/S5/S6 as far as they can be completed and
verified; anything unfinished is reported by step id, never claimed.
