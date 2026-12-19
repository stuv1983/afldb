# ISSUE-388 P2: DEV deploy of the PR #59 merge, E7 and E8 on the DEV cluster (11 Dec 2026)

Owner approval of 11 Dec 2026, items 3, 4 and 6: commit, push, open the PR, review it and merge after validation; deploy the
merged revision to DEV through the existing gate with a verified backup no older than 12 h; complete E7 and E8 against the DEV
cluster. Production was not touched.

## Merge

- PR #59 `claude/issue-388-p2` (`bb89d97c`) → `main`. Review by `afldb-reviewer`: PASS-WITH-MED, 0 CRIT/HIGH. P2PR-01 and P2PR-02
  were fixed in `bb89d97c`.
- Closure re-check of `aac05a94..bb89d97c`: no drift, vitest 359/359, typecheck clean, lint gate 338/43.
- Merged through the GitHub API with a head-SHA guard. Merge commit `ae697d89dfcec5cce2ee5b4e46821410dfb04af3` (parents
  `0fcf7e91` and `bb89d97c`; tree `92fe4f75`, equal to the tree of `bb89d97c`). `origin/main` = `ae697d89`, verified through the
  API and by fetch.

## Verified backup (DEV host, workspace `/mnt/ssd/afldb-i388-p2-dev-20261210T2050Z`)

- `backup-20261210T205058Z`: read-only `pg_dump` as `afldb_backup` (12 s; dump sha256 `1d405b277944ec69…`).
- Restored into an isolated PostgreSQL 16 cluster on port 55491. Restore exit 0, migrate and privileges rc 0, ledger
  119/`119_draftguru_gate_app_read.sql`, `BACKUP-VERIFIED`; `SHA256SUMS` strict check OK. The cluster was stopped afterwards (0
  listeners on 55491).
- The gate read it at 20:51:10Z, the same day and newer than the last start of every conflict timer (`afldb-settle-afl-api`
  05:13 AEDT).
- Driver: `tools/dev-deploy-host.sh`, phases `ws`, `dump`, `pg-up`, `verify`, `pg-down` and `envcopy`. Its fresh-workspace check
  first refused because `out/` is created before the check; fixed (the check now ignores `out/`).

## Gate run (workstation, `deploy/sync-dev.ps1`, output neither redirected nor piped)

Parameters: `-ExpectedRevision ae697d89dfcec5cce2ee5b4e46821410dfb04af3 -ExpectedBranch dev-v2-main -RemoteRef dev-v2-main
-ApprovalWindowStart 2026-12-11T07:45:00+11:00 -ApprovalWindowEnd 2026-12-11T11:00:00+11:00 -BackupDir
/mnt/ssd/afldb-i388-p2-dev-20261210T2050Z/backup-20261210T205058Z -SiteDesignPlayer alan-ruthven-174` (restart `auto`).

- **Assess** READY, exit 0. Host evidence `/mnt/ssd/afldb/records/deploy-preflight/20261210T205150Z-streamanator-4bd63b473852-assess-271862.txt`.
  - Every gate passed, including working tree, upstream, migration identity 119 → 119, verified backup, release route state
    and verify, host gate and route tripwire.
  - The no-prune fetch did not hang.
- **Execute** exit 0. Host evidence `/mnt/ssd/afldb/records/deploy-preflight/20261210T205227Z-streamanator-4bd63b473852-execute-275473.txt`.
  1. `dev-v2-main` fast-forwarded `4bd63b47` → `ae697d89`.
  2. No migrations; post-migration parity 119/119.
  3. Design gate: DEV serves Classic and the build bakes Classic.
  4. npm ci 14 s, build 333 s (peak RSS 1,789 MB); release `ae697d89dfce-quBzYmYJ1tc3uAegbuIYV`, 13,048 files.
  5. `VERIFY PASS`, `RELEASE READY`, `PROMOTED` (host-gate warning: needrestart hold missing).
  6. Respawn restart, MainPID 1862 → 286690; health ready after 3 s.
  7. `STATUS PASS ae697d89dfce-quBzYmYJ1tc3uAegbuIYV`; the previous build's manifest returns 404 as expected.
  8. `SITE DESIGN CHECK PASS classic`: 7 paths, workers 1-4, all HIT.
  9. Preserved state unchanged (local `main`, stashes, untracked files, `.env` digest).
- **After, from the driver:**
  - checkout `dev-v2-main` `ae697d89`;
  - `current` → the new release;
  - `release.json` shows design classic (env) and migration head 119;
  - 8 `/api/health` requests show workers 1-4 twice each, all on BUILD_ID `quBzYmYJ1tc3uAegbuIYV`.
  - A separate `site-design-check --expect classic --player alan-ruthven-174 --workers 4 --expect-build quBzYmYJ1tc3uAegbuIYV`
    passed: 7 paths, workers 1-4; the player answer was STALE, every other path HIT.
- **Stored design:** unchanged (Classic). No design was saved.

## E7 on the DEV cluster (5.6 items 1-5)

| Item | Result |
|---|---|
| 1 route table | The release build's route table (171 lines, from its `build.log`) is IDENTICAL to the r4 base `0fcf7e91` and the r4 candidate |
| 2 `site-design-check` | PASS Classic, 7 paths x 4 workers, once in the gate and once separately (above) |
| 3 anonymous captures | The design captures stay the loopback r4/r5 runs, because DEV serves Classic and no design is selectable live. On the cluster, the SD preview renders `/` and `/players/martin-leslie-9175` with the design and page-body witnesses (E8). Classic answers for every P2 route are checked in item 5 |
| 4 unmatched URL | `/afldb-design-check-404` is 404 and Classic on workers 1-4 (design check), and its status, title and `h1` equal the candidate's (item 5) |
| 5 metadata | `seo-compare`: the 9 P2 routes on DEV (`http://127.0.0.1:3100`) against the r4 Classic candidate (`ece10923`, Classic identical to `ae697d89`, served briefly on loopback port 3891 and stopped afterwards). 9 of 9 EQUAL on status, title, canonical, robots, a single `h1` and JSON-LD |

## E8 on the DEV cluster (5.4 items 1-5 and 5.5, Stats Desk, `http://localhost:3100`)

- **Admin 21 census before the reset** (21:01:26Z): enabled, sessions 79 total / 0 not revoked / 0 active; audit `admin.login`
  79, `admin.logout` 6, `design_preview_started` 144, `design_preview_ended` 18.
- **Guarded reset** with `tools/admin/create-admin.ts`, on the existing id 21; the census guard passed. Secrets were written to
  0600 files and never printed.
- **5.4** (`isr-proof.cjs`, started 21:02:04Z):
  - item 2: `/seasons/1964` and `/clubs/fitzroy` HIT on workers 1-4;
  - item 3: preview, then an anonymous request on the same worker, for `/seasons/1964`, `/` and `/players/martin-leslie-9175`.
    PASS: the SD witness, banner and page-body witness appear on the preview answer only;
  - item 4: cold slug `maurie-sheahan-9360` PASS, with no witness on disk;
  - cookies: `afldb_design_preview` HttpOnly Lax; `__prerender_bypass` HttpOnly Secure SameSite=None (stored through
    localhost).
- **5.5:** the preview spec with `stats-desk` passed 8/8 (14.9 s), and the sign-out test passed 1/1.
- **After the 3600 s window:** item 3 repeated at 22:03:30Z, PASS on `/seasons/1964`, `/` and `/players/martin-leslie-9175`
  (blocked 0).
- **Revocation and census:**
  - Revocation (22:04Z) found 83 sessions, 3 active, and revoked those 3.
  - The after-revoke census (22:04:45Z) is PASS: 83 total / 0 not revoked / 0 active. Audit kept: `admin.login` 83 (+4),
    `admin.logout` 7 (+1), `design_preview_started` 151 (+7), `design_preview_ended` 21 (+3).
  - Admin 21 is **still enabled**. Owner item 1 asked for deactivation through `/admin/admins`, but that page refuses an
    account's own deactivation (`src/app/admin/admins/LifecycleControls.tsx:303`). No CLI exists, scripting under the owner's
    account is forbidden, and SQL deactivation is not allowed. **The owner deactivates it** (issue plan 7g P2-A21).
- **Shred:** the secret directory, the browser state and every trace, video, HAR, state or `admin.*` file under `out/` were
  removed and proven absent at 22:04:45Z (exit 0).

## Tagged search rows (owner item 6)

| Point | Rows tagged `afldb-issue388-p2` on `afldb_dev` | Note |
|---|---|---|
| End of run 2 (10 Dec 13:01Z) | 50 | named by the owner |
| After r4 (20:08Z) | 76 | this run's authorised loopback verification |
| After r5 (20:41Z) | 92 | same |
| Before the deploy (20:56:51Z) and after E8 (22:04:50Z) | 92 | 0 rows of any tag since 20:45Z: the DEV deploy and E8 wrote none |
| Delete (22:04:54Z) | 92 → 0 | one transaction: asserted `current_database() = 'afldb_dev'`, counted 92 = expected, deleted 92 = expected (`results/dev/search-log-delete.json`) |
| Recount (22:04:55Z) | 0 | the P1a and P1b tags were also 0 |

## Workspaces

| When | What | Before deletion |
|---|---|---|
| 21:05:59Z | r4/r5 build workspaces deleted after their servers were down (no listener on 3890-3899): base, cand, fr, sd and ca `20261210T1906Z` (3.5/3.8/4.1/4.1/4.3 G); fr and sd `20261210T2015Z` (4.1/4.1 G); kits `20261210T1906Z` and `20261210T1925Z` | The P2-F11 probe was kept as `tools/p2f11-fr.cjs` |
| 22:05:14Z | Deploy workspace `/mnt/ssd/afldb-i388-p2-dev-20261210T2050Z` deleted (2.4 G: checkout, `.env` copy, backup, isolated cluster) | Listeners: only the service on 3100; no browser processes |

No `/mnt/ssd/afldb-i388-*` path remains. The shared `/tmp/playwright-transform-cache-1000` is kept. DEV health is ok after
cleanup. Evidence copied to `results/dev/`: driver outputs and the workstation execute console; the isolated cluster's role
listing is excluded.

## Admin 21 deactivation (owner, after E8)

The owner deactivated admin 21 through `/admin/admins`: audit row `admin.deactivated` at 22:11:59.767Z, actor the owner's
account, target id 21, reason recorded. Read-only census afterwards (`results/dev/admin21-census-after-deactivation.json`,
`--expect after-deactivation`): PASS; disabled, 83 sessions, 0 not revoked, 0 active; audit rows kept.

## Not done here

Production; the D-R1b CAND6 re-pin; ISSUE-332 G0b; ISSUE-351; any readiness flip or design save.
