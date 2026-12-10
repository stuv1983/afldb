# 10 Dec 2026 integration run: merges and DEV deploy of `main` `0878299f` (pre-ISSUE-392 gate)

Owner-authorised completion run (10 Dec 2026: repository edits, focused testing, disposable DEV rehearsals, tracking,
commits, pushes, PRs, "merge when green", "Complete all authorised DEV deployment and acceptance steps"). Production
untouched. Launch plan review (afldb-reviewer): PASS-WITH-MED, every MED applied (merge:ready per branch worktree with
`main` merged in; a read-only resolver check before the deploy; parameters re-derived; no output redirection; #52
held until DEV acceptance; ISSUE-393 scoped to the resolver).

## Merges (merge commits, each after its tests and `npm run merge:ready` READY from its own worktree)

| PR | Branch | Merge commit |
|---|---|---|
| #50 ISSUE-384 A-01 | `claude/issue-384-a01` | `1e2b30a2` |
| #51 ISSUE-389 `/privacy` table | `claude/issue-389-privacy-table` | `1ce8ceea` |
| #53 records 384/387/388/389/391 | `claude/records-391-389-384-387-20261210` | `f5fd13b6` |
| #54 ISSUE-393 resolver | `claude/issue-393-resolver-jsonb` | `136cfae0` |
| #55 ISSUE-391 Classic fonts (owner F-101 = A) | `claude/issue-391-classic-fonts` | `0878299f` |
| #52 ISSUE-392 + 390 (after the DEV deploy) | `claude/issue-392-dev-release-route` | `4f77b94d` |

## DEV deploy (`deploy/sync-dev.ps1` as on `0878299f`, i.e. the pre-ISSUE-392 script)

Run from the `main` worktree, plain console output (ISSUE-390), parameters: `-RemoteRef dev-v2-main -ExpectedBranch
dev-v2-main -ExpectedUpstream origin/main -ExpectedRevision 0878299f1f9fc7878d4852b5e53c9dc8384bed94
-ExpectedLedgerBefore 119 -ExpectedLedgerAfter 119 -BackupDir <W>/backup-20261210T070054Z -ArtifactArchive
<W>/dev-app-pyExLe7aJwhDWwXhTn2e4.tar -ApprovalWindowStart 2026-12-10T18:00:00+11:00 -ApprovalWindowEnd
2026-12-10T21:00:00+11:00 -SiteDesignPlayer david-mcmahon-3538`. Workspace
`W=/mnt/ssd/afldb/workspaces/integration-dev-deploy-20261210T064809Z`; host driver `integration-dev-deploy-host.sh.txt`
(adapted from the ISSUE-388 return-main driver; runtime-path stop removed because this deploy carries code).

| Step | Result |
|---|---|
| Before | `dev-v2-main` at `f9fe2837`, BUILD_ID `pyExLe7aJwhDWwXhTn2e4`, MainPID 3712524, health ok, porcelain 11 |
| Read-only resolver check (review F-002) | candidate resolver on `afldb_dev` `{"design":"classic","source":"db"}`; serving resolver refused the same double-encoded row (ISSUE-393 evidence) |
| Rollback archive | `dev-app-pyExLe7aJwhDWwXhTn2e4.tar`, 18,241 entries, 843,253,760 bytes, sha256 `d23db722…e94e`, 0 `.env` members; `archive-check` PASS |
| Backup | `backup-20261210T070054Z`: `pg_dump` as `afldb_backup` exit 0 in 12 s, ledger 119; isolated restore on 55491: migrate nothing to apply, privileges rc 0, **BACKUP-VERIFIED**; cluster stopped, 0 listeners |
| Assess | exit 0 **READY** (record `20261210T070145Z-…-assess-345532.txt`) |
| Execute | exit 0: fast-forward to the pin, `npm ci`, migrate nothing (119/119), site design gate **`site design unchanged: DEV serves classic; the build bakes classic (db)`** (the stored double-encoded design now resolves: ISSUE-393), build, BUILD_ID **`j4b8alNTzPzBIgtNwxeeP`**, respawn 3712524 → 358641, health ready after 1 s, in-script `site-design-check` PASS Classic on workers 1-4 (record `20261210T070206Z-…-execute-348900.txt`) |
| `state` | `dev-v2-main` at `0878299f`, upstream `origin/main`; BUILD_ID top = standalone = `j4b8alNTzPzBIgtNwxeeP`; 8 requests, workers 1-4 all on the new build; one static chunk 200; health ok; porcelain 11 |
| `sdcheck` (second player) | `site-design-check --expect classic --player alan-ruthven-174 --workers 4 --expect-build j4b8alNTzPzBIgtNwxeeP`: 7 paths PASS, **SITE DESIGN CHECK PASS classic** |
| `accept` (Playwright, loopback only, `accept.json`) | ISSUE-389: `/privacy` scrollWidth = clientWidth at 1440x900, 834x1112 and 390x844, light and dark (6/6), cookie table inside `.table-wrap`; ISSUE-391: on `/`, `/privacy`, `/seasons/1964` 4 font preloads each, all 200 from `/_next/static/media`, no Google Fonts URL in the HTML or in any of the 4 stylesheets (74 `@font-face`); 0 non-loopback requests; **ACCEPT PASS** |
| `listeners` | only `afldb` on `127.0.0.1:3100`; 0 postgres processes under `W` |

Captures (6 full-page `/privacy`) are in the gitignored `reports/ui-evidence/2026-12-10-integration-dev/` on the
workstation; SHA-256 in `SHA256SUMS.images`. Host record and backup hashes: `hashes-host.txt`.

The deployed build itself was not network-traced. "No Google Fonts fetch" rests on: the source has no
`next/font/google` import (`tests/site-design.test.ts` asserts it), the cold traced build of the same code on the DEV
host made no non-loopback connection with the Google-font mock set to fail
(`docs/v2/evidence/app-issues-20261210/i391/merged-92fce354.txt`), and the served pages name no Google host.

## After

- DEV stays on this build. PR #52 was merged after acceptance; its `sync-dev.ps1` refuses every DEV gate until the
  ISSUE-392 runbook §6 L1-L2 (owner `sudo`) are done, so DEV is not deployed again until then.
- No admin sign-in, no preview, no design save; temporary admin id 21 untouched.
- Left on the host for the owner: `W` (verified backup and its stopped cluster with the verify database
  `afldb_v2_devbk20261210070054_test`, the rollback tar, `co`, `kit`, `out`).
