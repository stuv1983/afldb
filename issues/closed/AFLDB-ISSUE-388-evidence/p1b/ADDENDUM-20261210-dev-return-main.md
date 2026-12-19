# AFLDB-ISSUE-388: DEV moved back to `dev-v2-main` at `f9fe2837` through the gate (10 Dec 2026)

Run `issue388-dev-return-main-20261210`. Owner instruction (10 Dec 2026, verbatim): "Move DEV back to dev-v2-main
through the gate". DEV only. Plan `documentation/plans/PLAN-issue388-dev-return-main-20261210.md`; launch review
(afldb-reviewer) **PASS-WITH-MED**, return `.phaneslight/returns/issue388-dev-return-main-20261210/01-reviewer-plan-review.md`
(F-001 MED applied before any DEV change: the driver's 8x header loop no longer aborts under `pipefail`; F-003 C2 uses a
second player; F-006 R2 refuses runtime changes; F-002/F-004/F-005/F-007 dispositions in plan section 7).
Driver: `tools/dev-return-host.sh` (sha256 `c7abfd44…700d`, scp'd unchanged into the workspace kit).

## Result

DEV serves **`f9fe28374208924283008b5eed6315b16af9cb55`** (`origin/main`, the PR #45 merge) on **`dev-v2-main`**
(upstream `origin/main`), BUILD_ID **`pyExLe7aJwhDWwXhTn2e4`** (top = standalone), MainPID 3588288 → 3712524 (systemd
respawn, 11:12:34 AEDT), ledger 119 → 119, Classic (`site-design.build.json` `{"design":"classic","source":"env"}`).
`82572c61..f9fe2837` is records only (0 runtime paths, checked on the workstation and on DEV). Nothing pushed;
production untouched.

## Steps (DEV host, `W=/mnt/ssd/afldb/workspaces/i388-dev-return-main-20261210T000832Z`)

| Step | Result |
|---|---|
| Identity (00:02Z) | live `dev-issue-388-p1b` at `82572c61`, BUILD_ID `zwje8pHoft6oiSNPo04k6`, MainPID 3588288, health ok, porcelain 11; `dev-v2-main` at `33b05485`; DEV `origin/main` `f76904ad` |
| R2 fetch | `git fetch origin` (no prune): `origin/main` f76904ad..f9fe2837, `origin/claude/issue-388-p1b` 82572c61..b148005f; pin descends from `dev-v2-main` and `dev-issue-388-p1b`; runtime paths changed 0; HEAD unchanged; porcelain 11 |
| R3 ws | `W/co` = `git archive` of the pin (tar sha256 `d79efec6…c701`), no `.env` copy |
| R4 backup | `backup-20261210T000849Z`: read-only `pg_dump` as `afldb_backup` exit 0 in 10 s, `afldb_dev-20261210T000849Z.dump` sha256 `0076e23a…6c00c`, ledger 119, `SHA256SUMS` sha256 `27a6adb3…c97e`. Isolated cluster on 55473: restore exit 0 / 0 stderr lines, 18 counts and ledger equal, migrate nothing to apply, privileges rc 0, **BACKUP-VERIFIED**; stopped, 0 listeners |
| R5 rollback archive | `W/dev-app-zwje8pHoft6oiSNPo04k6.tar`: 18,201 entries, **842,311,680 bytes**, sha256 **`06c3f991b0e8e69a016db514901edf8105c20a48aaa4f8b4fb47d238a4b678cc`**, 0 `.env` members. `archive-check` **PASS**: `SHA256SUMS-app` OK, archived top and standalone BUILD_ID = both live files = `zwje8pHoft6oiSNPo04k6`, live `dev-issue-388-p1b` at `82572c61` |
| R6 timers | no `afldb-*` service active; `afldb-settle-afl-api` last 05:04 AEDT, next 11 Dec 05:11; brownlow 5-minute poll INFO |
| R7 window | 2026-12-10T11:07:00+11:00 to 14:07:00+11:00 |
| R8 assess | exit 0 **READY**, every check PASS; record `20261210T000951Z-streamanator-82572c61e73e-assess-3700204.txt` sha256 `4b9f7999…a57b` |
| R9 execute | exit 0 (background PowerShell task, plain console output, no redirection): prune fetch, switch to `dev-v2-main`, fast-forward to the pin, revalidation PASS, `npm ci` (427 packages), migrate nothing to apply, parity 119/119, design gate `classic unchanged`, build, BUILD_ID `pyExLe7aJwhDWwXhTn2e4`, pre-restart revalidation PASS, respawn 3588288 → 3712524, health ready after 2 s, in-script `SITE DESIGN CHECK PASS classic` (7 paths, workers 1-4, player `david-mcmahon-3538`), preserved state PASS; record `20261210T001008Z-streamanator-82572c61e73e-execute-3703634.txt` sha256 `d3e455be…d367` |

Both records are in `/mnt/ssd/afldb/records/deploy-preflight/`; full sha256 in the hashes section.

## Checks (on the host, `127.0.0.1:3100` only)

| Check | Result |
|---|---|
| C1 `state` | `dev-v2-main` at `f9fe2837`, upstream `origin/main`; BUILD_ID top = standalone = `pyExLe7aJwhDWwXhTn2e4`; `afldb` active, MainPID 3712524; `/api/health` ok; 8 requests: workers 1-4 x2, all `pyExLe7aJwhDWwXhTn2e4`; `/_next/static/chunks/1777-7e657dc243897fea.js` 200; porcelain 11; `dev-issue-388-p1b` kept at `82572c61` |
| C2 `sdcheck` | `release.mjs site-design-check --expect classic --player alan-ruthven-174 --workers 4 --expect-build pyExLe7aJwhDWwXhTn2e4`: 7 paths PASS, HIT on workers 1-4, `SITE DESIGN CHECK PASS classic` |
| C3 `listeners` | only `afldb` (`127.0.0.1:3100`); 0 postgres processes under `W` |

- The prune fetch removed nothing relevant: `origin/claude/issue-388-p1b` still exists (GitHub moved it to `b148005f`),
  so `dev-issue-388-p1b` keeps its upstream (now 1 behind). Review F-002 did not materialise.
- No browser, no admin sign-in (temporary admin id 21 untouched), no preview, no design save; `.next/cache/.previewinfo`
  not touched. The only request off loopback was the gate's own acceptance GET of `http://10.0.40.100:8090/beta` (200).

## Left on the host

- Live checkout on `dev-v2-main` at `f9fe2837`, serving `pyExLe7aJwhDWwXhTn2e4`. DEV branch `dev-issue-388-p1b` kept.
- `W` (2.2 GB): verified backup and its stopped isolated cluster (verify database `afldb_v2_devbk20261210000849_test`
  inside), the rollback tar of `zwje8pHoft6oiSNPo04k6`, `co`, `kit`, `out`. No secrets created. For the owner to delete.
- The 10 Dec P1b workspace `/mnt/ssd/afldb/workspaces/i388-p1b-dev-deploy-20261209T221654Z` (2.2 GB) untouched.

## Hashes

- assess record `4b9f79990f988a5edc2514a89fb733fe089dd0193ccb618c74ac077ae7d2a57b`
- execute record `d3e455be970fcd6887600945a5710b7bdef1e18aeac964e08fcf6d4a1e05d367`
- backup dump `0076e23a3c73879008e24d4a5adcfeabdeb4ab395d58103a32c7c52ef4f6c00c`; backup `SHA256SUMS`
  `27a6adb3f195dbdce7b58228aaae4f9a433bf8915d4c63059ed41233c532c97e`
- rollback tar `06c3f991b0e8e69a016db514901edf8105c20a48aaa4f8b4fb47d238a4b678cc`
- this addendum and the driver: `p1b/SHA256SUMS`
