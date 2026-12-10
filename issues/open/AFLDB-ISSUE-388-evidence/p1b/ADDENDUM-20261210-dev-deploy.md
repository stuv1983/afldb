# AFLDB-ISSUE-388 P1b: DEV deploy of PR #45 through the gate, E6 and E8 on the DEV cluster (10 Dec 2026)

Run `issue388-p1b-dev-deploy-20261209`, resumed 10 Dec 2026 (AEDT; host clock 2026-12-09T22:16Z onwards).
Contract: `documentation/plans/PLAN-issue388-p1b-dev-deploy.md`, sections 1-8, with the owner's 10 Dec decisions in
section 7b (option 1 on review finding F-001), which override sections 3 to 5 and 8.

**Owner instruction (10 Dec 2026, verbatim essentials):** "Proceed with option 1 for PR #45, ISSUE-388 P1b, on DEV.
Update §3.5 to make E8 an observation, then resume through the existing review and deployment gates. Before starting
the in-place build, verify that the rollback archive exists and matches the current DEV deployment at 33b05485.
Capture the preview key hash before and after the build. Keep the raw key out of logs and evidence. Record whether an
existing, unexpired preview session survives if you can verify that within the approved sign-in scope. If you can
only verify the hashes, record that limit. If the hashes match, record a P1b finding against §3.5 and leave
production key reuse as an open follow-up. F-003 is approved. Count temporary admin 21's E6 sign-in the same way as
the P1a sign-ins. The preview start, preview end and logout audit rows are expected. End preview, sign out and
preserve those rows. Staff-only access, uncached preview responses and accurate banner state remain required. [...]
Keep the deployment scoped to DEV."

## Result

**Deployed:** DEV serves `82572c61e73ea6bf871d8d872967dcefcb5d0017` on `dev-issue-388-p1b` (tracking
`origin/claude/issue-388-p1b`), BUILD_ID **`zwje8pHoft6oiSNPo04k6`**, MainPID 3436253 → 3588288 (systemd respawn,
09:24:06 AEDT), ledger 119 → 119, design Classic (`site-design.build.json` `{"design":"classic","source":"env"}`).
C1, C2, C3 PASS; E6 PASS on the DEV cluster; E8 observed: **Draft Mode survived the in-place redeploy** (verified,
not only hashes); new finding **P1b-F6** against issue plan 3.5. Nothing pushed; production untouched.

## Reviews

- Launch plan review, 9 Dec: BLOCKED by HIGH F-001 (`.phaneslight/returns/issue388-p1b-dev-deploy-20261209/01-reviewer-plan-review.md`).
- Amendment review, 10 Dec (afldb-reviewer; scope: 7b, S7/E8 flow, issue plan 3.5 edit, host tools):
  **PASS-WITH-MED**, no CRIT/HIGH (`.../02-reviewer-amendment-review.md`). A-001 to A-011 applied before S1: the
  workspace guard accepted only `20261209T*Z` stamps (A-001); `dev-e8.cjs` replay judged PASS/FAIL and exited 1 on
  the expected outcome (A-002), now classifies `survived` / `inert` / `mixed` / `hashes-only`, records the banner
  value and the jar's bypass id hash prefix, exit 0 (3 only for a non-200 or build mismatch, never a STOP); new
  read-only phases `keys` (A-003) and `archive-check` (A-004); `failstate` adds a `/_next/static` status and the
  archive details (A-007); the production citation `deploy/release.mjs:2339` was wrong and is replaced (A-005);
  plan section 8 amended (A-006); R-388-18 row marked superseded (A-008); mint exits 0 and reports usability
  (A-009); expected audit rows stated (A-010); jar parse errors never quote the jar (A-011); A-012 clauses in 3.5.

## Steps (DEV host `streamanator`, workspace `W=/mnt/ssd/afldb/workspaces/i388-p1b-dev-deploy-20261209T221654Z`)

| Step | Result |
|---|---|
| Identity | live `dev-v2-main` at `33b05485`, BUILD_ID `UvYubSGaeyAmWIKwJlR0I` (top and standalone), MainPID 3436253 (since 10 Dec 07:04:21 AEDT, not the 9 Dec value), porcelain 11 (known operational files) |
| S1 | `git fetch origin` (`origin/main` 4f6750a7..f76904ad, `origin/claude/issue-388-p1b` new at the pin); `dev-issue-388-p1b` created tracking it; HEAD stayed `dev-v2-main` |
| S2 | `W/co` = `git archive` of the pin (tar sha256 `506c17df…7f69`), Playwright 1.62.1, kit hashes in `results/dev-host.log` |
| S3 | `backup-20261209T221721Z`: read-only `pg_dump` as `afldb_backup` exit 0 in 12 s, `afldb_dev-20261209T221721Z.dump` sha256 `40c0aa84…3cf2`, ledger 119, `SHA256SUMS` sha256 `53486c6f…961d`. Isolated cluster on 55471: restore exit 0 / 0 stderr lines, 18 counts and ledger equal, migrate nothing to apply, privileges rc 0, **BACKUP-VERIFIED**; stopped, 0 listeners; then the 0600 `.env` copy |
| S4 | `W/dev-app-UvYubSGaeyAmWIKwJlR0I.tar`: 18,210 entries, 836,106,240 bytes, sha256 `bc6c4614fb0c9ad7e201948f295e5cc90d1d7775e853974d66f1f85cd0c8ef6d`, 0 `.env` members, archived BUILD_ID = serving |
| Keys before | see E8 |
| S5 | writer timers idle (`afldb-settle-afl-api` last 05:04 AEDT; afltables and email-intake inactive); brownlow 5-minute timer INFO |
| S6 | resolver `--check` `{"design":"classic","source":"db"}`, pinned `{"design":"classic","source":"env"}`, gate `classic unchanged`; stored `site.frontend_design` **absent**, theme `"modern"`, layout `"sidebar"` (admin 4, 9 Dec 04:59Z) |
| S7 | admin id 21 confirmed; census 68 sessions, 0 active; password and TOTP reset (`ready lines: 1`), secrets only in 0600 files; E8 mint (below) |
| S8 | window 2026-12-10T09:19:00+11:00 to 12:19:00+11:00 |
| Archive check (7b item 4) | **PASS**: tar present, `SHA256SUMS-app` OK, archived `.next/BUILD_ID` and `.next/standalone/.next/BUILD_ID` = both live files = `UvYubSGaeyAmWIKwJlR0I`, live `dev-v2-main` at `33b05485dd5b42bc8753e10efbd2d270142fd0c3` |
| S9 assess | exit 0 **READY**, every check PASS; record `20261209T221936Z-streamanator-33b05485dd5b-assess-3574217.txt` sha256 `643d09aa…c8460` |
| S10 execute | exit 0 (background PowerShell task, plain console output, no redirection): switch, fast-forward to the pin, `npm ci` (427 packages), migrate nothing to apply, parity 119/119, design gate `classic unchanged`, build, BUILD_ID `zwje8pHoft6oiSNPo04k6`, respawn 3436253 → 3588288, health ready after 3 s, in-script `SITE DESIGN CHECK PASS classic` (7 paths, workers 1-4), preserved state PASS; record `20261209T221954Z-streamanator-33b05485dd5b-execute-3577604.txt` sha256 `911fb1d5…cf7d`; workstation output `results/dev-execute-workstation.log` |

## Checks

| Check | Result | Evidence |
|---|---|---|
| C1 | branch `dev-issue-388-p1b` at the pin; BUILD_ID `zwje8pHoft6oiSNPo04k6` (top = standalone); service active, MainPID 3588288; `/api/health` ok; 8 requests: workers 1-4 x2, all the new build; porcelain 11 | `results/dev-host.log` |
| C2 | `site-design-check --expect classic --player alan-ruthven-174 --workers 4 --expect-build zwje8pHoft6oiSNPo04k6`: 7 paths PASS, HIT on workers 1-4, `SITE DESIGN CHECK PASS classic` | `results/dev-host.log` |
| C3 | `/`, `/about` (beta claim), `/beta`, `/admin/login` (no claim): 200, new BUILD_ID, Classic markers, no `data-site-design`, no banner; pass true. INFO: all four normalised hashes equal to the P1b candidate's | `results/dev-host.log` |
| E6 | `--project=site-design-preview` **8 passed** (setup + 7); `preview-evidence` buildId `zwje8pHoft6oiSNPo04k6`, design `stats-desk`, `__prerender_bypass` HttpOnly Secure SameSite=None, `afldb_design_preview` stored, start document `private, no-cache, no-store`, banner `active` on `/admin` and `/admin/settings` while Draft Mode is on, Exit clears both cookies, forged valid claim `active` / expired `ended`, soft navigation after Exit no witness, cross-origin Server Action replay refused (no cookie set), staff screens 200 / catch-alls 404; guard 0 aborted. `--project=setup` + `--project=site-design-signout --no-deps` **1 passed** (lands on `/admin/login`, cookies cleared, no witness, 0 aborted). Staff-only: preview starts only from the signed-in `/admin/settings` action, the cross-origin replay is refused, and C3's ordinary sessions carry no banner or design. Stored design read after: identical (row absent; theme/layout unchanged). No spec submitted the save form | `results/dev-preview-evidence.json`, `results/dev-preview-signout-evidence.json` |
| C4 | Classic, banner pass on: 13 passed, 6 skipped (nav parity and preset runs need designs), 48 images; Stats Desk preview `--grep "routes, stored"`: 7 passed, 12 images. Computed styles of the 24 Classic capture keys **24/24 equal** to the P1b candidate's Classic captures (the other 54 candidate keys are routes not captured here); both differ from P1.0 in all keys as the candidate already did (theme `modern` / layout `sidebar`). Looked at: `home__1440x900__light.png` (Classic home), `preview/stats-desk/home__390x844__light.png` (Stats Desk with the "Preview: Stats Desk ... Exit preview" banner; the fixed tab bar over a full-page 390 capture is the known capture artefact). 0 aborted | `results/dev-compare-styles-classic.json`; images `reports/ui-evidence/2026-12-10-issue388-p1b-dev/` (gitignored) |

## E8 (observation, plan 7b items 2-3; R-388-18 / R2-388-10 superseded by issue plan rev 14)

Preview key hashes (sha256 of the id string, first 12 hex; the raw key was never printed, logged or recorded;
`.next/cache/.previewinfo` was read only, never modified):

| When | archived manifest | live manifest | `.previewinfo` id | `.previewinfo` expireAt (mtime) |
|---|---|---|---|---|
| Before S10 (22:18:19Z) | `f056146e57c4` | `f056146e57c4` | `f056146e57c4` | 2026-12-20T05:54:51.830Z (written 2026-12-06T05:54:51Z) |
| After C1 (22:24:26Z) | `f056146e57c4` | `f056146e57c4` | `f056146e57c4` | unchanged, file not rewritten |

- **Mint** (old build `UvYubSGa…`, 22:18:36-22:19:08Z): sign-in through `http://localhost:3100/admin/login`, Start
  Stats Desk at 22:19:03.618Z (the effect navigation did not run; a full load of `/` followed, as P1b-F2 predicts for
  the old build); on `/` banner `active`, `data-site-design="stats-desk"`, 200, `private, no-cache, no-store`, build
  `UvYubSGa…`; jar usable (Secure `__prerender_bypass`, bypass id hash `f056146e57c4`); claim `afldb_design_preview`
  expires 2026-12-10T00:19:03Z (2 h). 0 aborted. `results/dev-e8-mint.json`.
- **Replay** (22:24:24-22:24:26Z, right after C1, before any other sign-in; 5 min 21 s after Start, well inside the
  2 h claim): the whole jar as one `Cookie` header to `/` on the new build, 4 fresh connections: workers 1-4, every
  answer 200, build `zwje8pHoft6oiSNPo04k6`, banner **`active`**, `data-site-design="stats-desk"`, `Cache-Control:
  private, no-cache, no-store, max-age=0, must-revalidate`, `x-nextjs-cache: HIT`, no `Set-Cookie`.
  **Outcome `survived`: verified, not only hashes.** `results/dev-e8-replay.json`.
- INFO: draft responses carry `x-nextjs-cache: HIT` alongside `private, no-store` on both builds (mint and replay);
  the body is the preview design, not the public Classic page, and E6's no-store assertions hold. Recorded, no work.

**New finding P1b-F6 (MED, open follow-up) against issue plan 3.5:** an in-place rebuild before `.previewinfo`'s
`expireAt` reuses the `previewModeId` (`next/dist/build/preview-key-utils.js:50-88`), so an existing, unexpired staff
preview survives the redeploy with Draft Mode on, the banner accurate (`active`) and responses uncached. 3.5 now
describes this (rev 14). **Production key reuse is an open follow-up, not decided here:** `release.mjs build` builds
from a fresh `git archive` workspace (`deploy/release.mjs:1432-1437, 1485-1525`), not verified on the host.

## Temporary DEV admin (id 21) and `nl_search_log`

- Census before: 68 sessions, 0 active. Sign-ins: **5**, all through `http://localhost:3100`: the E8 mint, the E6
  preview setup, the E6 sign-out setup, the Classic capture setup, the preview capture setup. One ended by the sign-out
  test; the rest by revoke.
- End: `admin-sessions.cjs --revoke`: 4 revoked, then **73 sessions, 0 active, 0 not revoked**. Secret directory
  deleted; saved browser state absent; address kept 0600 in `W/out`.
- **Kept, deleted nothing (F-003, approved):** audit rows before → after: `admin.login` 68 → 73, `admin.logout`
  4 → 5, `settings.design_preview_started` 125 → 137, `settings.design_preview_ended` 12 → 15.
  `results/dev-admin-sessions-revoke.json`.
- `nl_search_log`: 0 rows tagged `afldb-issue388-p1b-dev`, 0 rows of any kind since 2026-12-09T22:19:00Z (read only).

## No request left loopback

Every check ran on the host against `127.0.0.1:3100` / `localhost:3100`; Chromium ran behind the black-hole proxy with
a route guard, 0 aborted in every run. The gate's own acceptance GET of `http://10.0.40.100:8090/beta` (200) is the
only exception, as in P1a.

## Left on the host

- Live checkout on `dev-issue-388-p1b` at the pin (DEV serving P1b); `dev-v2-main` kept at `33b05485`.
- `W` (2.2 GB): backup and its isolated cluster data (stopped, verify database inside), the rollback tar, `co` with its
  0600 `.env` copy, `kit`, `out` (no secrets; the kept address). For the owner to delete.
- Gate records in `/mnt/ssd/afldb/records/deploy-preflight/` (two above).

## Hashes

Appended to `p1b/SHA256SUMS`.
