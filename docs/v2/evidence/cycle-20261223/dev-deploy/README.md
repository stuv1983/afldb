# Cycle 23 Dec 2026: the one consolidated DEV deployment (origin/main `a46d8917`)

Owner-authorised (cycle instruction §5: "one consolidated normal DEV deployment" of the latest validated main). Normal
release route (`deploy/sync-dev.ps1` from a detached workstation checkout of the pinned revision). No migration, no
Caddy change, no settings change, no design change, no admin change. Production untouched.

## Identity

| | |
|---|---|
| Deployed revision | `a46d891799eb69085b356267f7af5a4382fc7925` (origin/main after PR #114; PRs #111-#114 of this cycle) |
| Release | **`a46d891799eb-AQCXt31AyXDW5E09JghCr`** (BUILD_ID `AQCXt31AyXDW5E09JghCr`, 13,082 files, manifest `7ac67bf6f86e…`) |
| Rollback (previous) | `210ebdc6e781-5U-E3z1ZQ8rxgktERSecF` (revision `210ebdc6e7813d421fb902a7c4127571bb49e282`; VERIFY PASS at assess) |
| Service | `afldb`, MainPID 1832536 since 2026-12-23 13:50:48 AEDT, Node v22.23.2, 4 workers |
| Migrations | 119 → 119 ("Nothing to apply"; post-migration parity 119/119 names and checksums). Migration 120 (ISSUE-421) is **not** in this revision and is not on `afldb_dev` |
| Site design | stored `site.frontend_design` = classic (updatedAt 2026-12-22T06:12:24Z, unchanged); build baked classic (db); Classic LIVE, Footy Record / Stats Desk / Club Archive READY (`SITE_DESIGN_READINESS` all true) |
| Backup | `afldb_dev-20261222T233336Z.dump` (sha256 `11e6cde3…`, BACKUP-VERIFIED by isolated restore at 23:33Z on 22 Dec) in `/home/arm/backups/afldb-c1223-devdeploy-20261222T2332Z` (kept) |
| Approval window | 2026-12-23T02:40:42Z – 05:40:42Z; assess 02:41Z READY exit 0; execute 02:41–02:51Z exit 0 |

The preflight records are `logs/preflight-*.txt` (host copies under `/mnt/ssd/afldb/records/deploy-preflight/`); the
execute console is `logs/05-sync-dev-execute.console.txt`.

## Before (22 Dec 23:32Z, `logs/01-04*`)

Serving `210ebdc6e781-5U-E3z1ZQ8rxgktERSecF` on workers 1-4, health ok, ledger 119 = tree 119, readiness true, stored
design classic, admins 4/10/13 super_admin + 19 admin active, 21 and 40 disabled, 0 active sessions; telemetry 2,295 /
73; settle timer next Thu 24 Dec 05:06:58 AEDT (outside the window); database fingerprint `out/fp-pre.txt`.
Delta 210ebdc6..a46d8917: no file under `src/db/migrations/`; no Caddyfile change needed on DEV (see
`../411/DEV-CADDY-STEP.md`: the live DEV Caddyfile proxies every path to the app).

## After (23 Dec 02:51Z – 03:08Z)

| Check | Result | Evidence |
|---|---|---|
| Release identity | checkout HEAD and `release.json` name `a46d8917`; `current` → the new release, `previous` → `210ebdc6e781-…` | `logs/06-state.log` |
| Workers | 16 requests: 4 each on workers 1, 2, 3, 4, all `x-afldb-build: AQCXt31AyXDW5E09JghCr` | `logs/06-state.log` |
| Health | `{"status":"ok","database":"ok"}`; release smoke `/` 200 HIT | `logs/06-state.log`, console |
| Design | in-deploy SITE DESIGN CHECK PASS classic (`fred-bamford-4519`, cold); post-deploy cold check `lachlan-keeffe-8368` PASS classic on workers 1-4 | `logs/06-sdcheck.log` |
| Readiness | all four designs READY; stored classic unchanged | `logs/06-readiness.log`, `logs/06-settings.log` |
| Database | fingerprint after == before (byte-identical), so no unexpected DB change | `out/fp-pre.txt`, `out/fp-post.txt`, `out/fp.sql` |
| Admin accounts | census after == before (byte-identical: ids, roles, active flags, session counts) | `out/admins-pre.txt`, `out/admins-post.txt` |
| Settings (ISSUE-417) | stored settings unchanged; no design save made. 417's settings-coverage contract is test coverage on main (V and the streams' DB-free runs) | `out/settings-*.json` |
| Telemetry | 2,295 log / 73 health rows, unchanged | `out/telemetry-*.json` |
| ISSUE-410 careers | 19 PASS / 0 FAIL / 0 n/a, AFLW PASS (last-2025, historical, zero-games, R-005 cold, AFLW) | `logs/07-career.log`, `out/career-post.*` |
| ISSUE-407 Firefox search | Firefox 153 and Chromium 151 at 390 and 1440: `/search` Tab walk forward and back 0 covered / 0 partial / 0 listbox-covered; typed list opens, Escape closes, Enter and click navigate; suggestions list scrollbar press keeps the list open with focus in the field (Chromium; Firefox has 0-px overlay scrollbars, edge press checked instead) | `out/br/search-*.json`, `out/br/scrollbar-*.json` |
| ISSUE-406 / 420 public focus | public search walk above: 0 focus rings covered; trail routes (`/grid-solver`, 404, `/players/compare`, `/search`) status as expected in both engines; Classic has no design menu toggles (menus rows `toggle: null`, expected). Admin focus (406 G-1/G-2) is verified on isolated builds by Stream O and V; no admin sign-in on DEV (no admin enablement authorised) | `out/br/trail-*.json`, `out/br/menus-*.json` |
| ISSUE-411 fixtures route | direct with a beta claim: `/seasons/{2027,2026,1990}/fixtures` 200; through Caddy `:8090` with a beta claim: 2027 200 ("2 fixtures · 2 rounds"), 2026 200 "No fixture recorded", 2099 404 | `logs/08-fx.log`, `logs/10-fx-beta.log`, `out/fx-check.json` |
| Protections | anonymous via Caddy and direct: fixtures routes, `/seasons/2026`, `/clubs/carlton`, `/`, `/seasons` → 307 `/beta?from=…` (same gate as season pages); `/admin`, `/admin/fixtures`, `/admin/player-links/discrepancies` → 307 `/admin/login` (also with a beta claim); POST `/admin/fixtures/revalidate` anonymous → 307 login; `/api/internal/revalidate-season` GET 405, POST without the secret 401; `/api/health` 200 `no-store`; fixtures page headers equal the season page's (nosniff, DENY, strict-origin-when-cross-origin, no Server / X-Powered-By) | `logs/08-fx.log`, `logs/09-caddy-routes.log` |
| Caddy | `/etc/caddy/Caddyfile` sha256 `bff32c85…e702` unchanged, `caddy` active; no validate, no reload (none needed) | `logs/09-caddy-routes.log` |
| Screenshots | Classic `/seasons/2027/fixtures`, `/2026/fixtures`, `/1990/fixtures` at 1280×800 and 390×844, full page | `screens/` |

DEV data limits (not defects): `afldb_dev` holds no 2027 `seasons` row (`/seasons/2027` 404) and 3 fixture rows for 2027
(1 scheduled, 1 cancelled, 1 void; 2 visible), none for 2026, so the season-page link and the club-page upcoming panel
do not appear on DEV. Both, all four designs, and the 32 requirement checks were verified on isolated builds with full
data (`../411/VERIFICATION.md`).

## DB-free run on the deploy revision (pre-deploy safety run)

`npm run test:unit` in the bare deploy-workspace clone at `a46d8917` (no `.venv`, no git-ignored `data/sources`):
14,621 passed / 119 failed / 25 skipped, exit 1 (`out/unit-a46d-summary.json`). Every failure is environmental: 11
files need the Python `.venv` with psycopg, and `brownlow-season-artefact` (16) needs the source snapshot. This is the
known environmental set. The authoritative full DB-free runs with both prerequisites are Stream V's (14,795 / 0 / 22
with root, 14,793 / 0 / 24 without, exit 0, on a superset of this revision).

## Rollback (not needed)

```text
node deploy/release.mjs rollback --to 210ebdc6e781-5U-E3z1ZQ8rxgktERSecF --attended   # on streamanator (nvm Node 22), then restart the service and run `release.mjs status --expect 210ebdc6e781-5U-E3z1ZQ8rxgktERSecF`
```

The database needs no restore (no migration, fingerprint unchanged).

## Kit

`kit/` is a copy of `../../cycle-20261222-dev-deploy-r2/kit/` with the workspace pattern and labels changed, plus
`dev-probe.cjs` (Stream O's focus probe, pinned to loopback 3100, beta claim minted from the DEV `.env`; the secret is
never printed), `fx-check.cjs` and `fx-shots.cjs` (read-only GETs). Nothing in the kit writes to the database.
