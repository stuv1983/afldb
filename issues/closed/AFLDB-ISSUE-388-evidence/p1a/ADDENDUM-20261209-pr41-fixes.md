# AFLDB-ISSUE-388 P1a addendum: PR #41 review fixes (9 December 2026)

Outside the frozen P1a `SHA256SUMS`, which is unchanged. Plan rev 8, dispositions 7e. Fix commits on
`claude/issue-388-p1a` (local): `16baddc7` (the three fixes, tests, `docs/deployment.md` 3b) and `13d6f26c` (the
sync-dev e2e fixture ignores `site-design.build.json`, as the repository does).

## Environment

DEV host `streamanator`, ONE new disposable workspace `/mnt/ssd/afldb-i388-p1a-fix-20261208T2213Z` (clone plus the
fix commits as a git bundle, detached at `13d6f26c`; `npm ci --include=dev`; 0600 copy of the live checkout's `.env`,
read only). Node v22.23.2, Next.js 16.3.1, Chromium 151.0.7922.34 (`@playwright/test` 1.62.1). Production build
`BUILD_ID` `vf-apb8d5Sn0h03utlRh0`, design record `{design: classic, source: db}`. Served on loopback only
(`127.0.0.1:3893`); the kept P1a candidate build (`pLVrj6p44mta7HW1dDrjc`, `/mnt/ssd/afldb-i388-p1a-cand-20261208T1044Z`)
was served read-only on `127.0.0.1:3894` as the "before" side of the DOM comparison (its logs written to the new
workspace). Both stopped afterwards (0 listeners). The live checkout, `afldb.service`, `:3100` and `:8090` were not used.

## Results

| Check | Result |
|---|---|
| `tests/deploy-release.test.ts` (Linux) | 80/80 (79 before, plus the adopt case; the spawn block gained 3 adopt cases) |
| `tests/sync-dev-remote.test.sh` (Linux, payloads exported by `sync-dev-static.test.ps1 -ExportDir`) | 98/98 (95 before, plus 3 e2e 388 cases: build pinned to the gated design; record naming another design, or none, stops with 50 before the restart) |
| Workstation | focused vitest 372 passed (25 Linux-only skipped); `npm run typecheck` exit 0; `npm run lint:gate` PASSED (343 in 48 files, at the baseline); `tests/sync-dev-static.test.ps1` PASS |
| SSH payload (base64 characters, limit 24,000) | default 23,472 → 23,576; accepted + player 23,496 → 23,596; pinned + ISSUE-107 gate 23,668 → 23,768; pinned + ISSUE-107 gate + respawn 23,608 → 23,708; pinned + ISSUE-107 gate + accepted + player (largest) 23,692 → 23,792 |
| Insecure origin (`http://dev-insecure.invalid:3893`, mapped to 127.0.0.1 by `--host-resolver-rules`) | `[data-preview-insecure]` note present with the reason; 4 of 4 Preview buttons disabled, at 1440x900 and 390x844 |
| Forced start on the insecure origin (button re-enabled in the page, then submitted) | the action refused with the same reason (`role="alert"`); no `__prerender_bypass` or `afldb_design_preview` cookie; no banner; no `settings.design_preview_started` row (13 before and after) |
| Localhost (`http://localhost:3893`, a secure context) | no note; 4 Preview buttons enabled |
| `/admin/settings` DOM through localhost, fix build vs P1a build, same session | byte-equal after the frozen normaliser: SHA-256 `dd8ea253d8334ee684557fc34a458a64fc35ed1ad87db05a629b51bcda018dc9` both, 45,960 bytes, 7 `$ACTION_KEY` tokens each (staff HTML kept on the host only, 0600) |
| Requests | 0 aborted by the route guard; the only console errors are the CSP-blocked `/beta` gate prefetches towards `AFLDB_BASE_URL`, blocked by the browser before any request, as in P1.0 and P1a |

## Visual evidence (declared before apply: `/admin/settings` Site design section, insecure-origin state, 1440x900 and 390x844, light; plus one localhost capture)

Element captures of `[data-site-design-settings]`, images under the gitignored `reports/ui-evidence/2026-12-09-issue388-p1a-fix/`
(paths relative to the repository root):

```text
acdceb3afa21a58f4afc86c164670133326557fc162bf4f40ee2326aef75bc9f  reports/ui-evidence/2026-12-09-issue388-p1a-fix/admin-settings-site-design__insecure__1440x900__light.png
11296c45057d5ae7ea14f3a035b26373a663e166aaca19bb513cb5642d2d9793  reports/ui-evidence/2026-12-09-issue388-p1a-fix/admin-settings-site-design__insecure__390x844__light.png
a9b0e5d4853a3f56e36cd9a292e48f16523667fa6f9b1a19ab8abd2ee07fa630  reports/ui-evidence/2026-12-09-issue388-p1a-fix/admin-settings-site-design__localhost__1440x900__light.png
297bf761eecfcf3633b0f7483acfc8749e08dc7d0ed0a2fc4ae2726c1fef5fd7  reports/ui-evidence/2026-12-09-issue388-p1a-fix/capture-result.json
```

Observations: the 390x844 element capture is overlaid by the sticky header and the fixed tab bar (Playwright element
captures keep fixed elements), which hide the note's last line; the DOM facts above record the full note text. Disabled
`.btn` buttons look the same as enabled ones: the stylesheet has no disabled rule for any `.btn` (pre-existing; the
Save button's saving state is the same), so the note carries the explanation.

## Temporary DEV admin (owner-approved 9 Dec 2026)

`auth_users.id` 21 (local part `afldb-i388-p1a-20261208t1029z`, domain `example.invalid`): census before the reset 11
sessions, 0 active. Password and TOTP reset with `tools/admin/create-admin.ts` (the tool's own reset, which also revokes
live sessions); secrets only in 0600 files in the workspace, never printed. 2 sign-ins, both to the loopback build
(`dev-insecure.invalid` and `localhost`). Afterwards both sessions were revoked through
`tools/admin-sessions.cjs --revoke` (13 sessions, 0 active) and the secret directory was deleted. The account and every
audit row are kept (`admin.login` 13, `admin.logout` 2, `settings.design_preview_started` 13,
`settings.design_preview_ended` 3). No other database write; the build's resolver only reads `site_settings`.

What ran: `tools/pr41-fix-host.sh` (phases setup, tests, build, admin-check, admin-reset, serve, capture, stop, revoke,
shred) and `tools/pr41-capture.cjs`, copied from `<workspace>/kit/` (the driver as it ran, pinned to `13d6f26c`).
Workspace size 3.5 GB; kept for the owner to delete.

## Re-review follow-up (9 December 2026, PR41-R1)

The main session's re-review found that the first finding-2 fix checked `site-design.build.json` only after `next build`
had replaced `.next/standalone` in place, and that its exit-50 text ("the old build keeps serving") was false:
`deploy/server-cluster.mjs` loads every worker, including one re-forked after a crash (`:90`, `:226`), from that tree.
Commit `5f79719a`: the pinned resolution is proven first with `--check` (exactly `{"design":"<gated>","source":"env"}`,
else exit 50 with the tree, `BUILD_ID` and record untouched); the post-build record check is now exit 51 with a message
that DEV is in a mixed state and must be rebuilt or restored. Exit meanings and `docs/deployment.md` 3b corrected.

| Check | Result |
|---|---|
| SSH payload (base64 characters, limit 24,000) | default 23,724; accepted + player 23,748; pinned + ISSUE-107 gate 23,924; pinned + gate + respawn 23,856; largest (pinned + gate + accepted + player) 23,944 (headroom 56) |
| `tests/sync-dev-static.test.ps1` (workstation) | PASS |
| `tests/sync-dev-remote.test.sh` (DEV host, same workspace, checkout at `5f79719a`, payloads re-exported) | 101/101 (15 ISSUE-388 cases: 3 new pre-build refusals, each with no `npm run build`, `BUILD_ID` still OLDBUILD, no record and no restart; the 2 post-build cases now 51) |

No application code changed in this follow-up, so the build, captures and the other suites above stand. No database
access, no admin sign-in and no server was started for it.

## Second re-review follow-up (9 December 2026, PR41-R2)

The pre-build proof had left 56 characters of the 24,000 SSH argument limit, measured with short test inputs only. With
worst-case inputs (pinned, ISSUE-107 gate, `-AcceptSiteDesign club-archive`, `-SiteDesignClub greater-western-sydney`,
`-SiteDesignPlayer christian-petracca-anderson-123456`, season 2026, 16 workers) the payload was 23,968. Commit `fc097961`
drops the remote helper's comment-only lines from the payload; no command or check is removed, and the remote suite proves
the shipped copy defines the same functions and variables as `deploy/sync-dev-remote.sh`.

| Check | Result |
|---|---|
| SSH payload (base64 characters, limit 24,000) | default 20,100; pinned + ISSUE-107 gate 20,300; worst case 20,348 (was 23,968; 3,620 reclaimed; headroom 3,652, test requires ≥ 300) |
| `tests/sync-dev-static.test.ps1` (workstation) | PASS |
| `tests/sync-dev-remote.test.sh` (DEV host, same workspace, checkout at `fc097961`, payloads re-exported to `kit/gen3`) | 102/102: the 101 earlier cases unchanged plus the shipped-helper equivalence case (16 ISSUE-388 cases) |

No application code changed; no database access, admin sign-in or server for this follow-up.

## Third re-review follow-up (9 December 2026, PR41-R3)

The worst case now includes the inputs every execute run supplies: `-BackupDir /mnt/ssd/afldb/workspaces/i388-p1a-dev-deploy-20261209T000000Z/backup-20261209T000000Z`,
`-ArtifactArchive <same workspace>/dev-app-vf-apb8d5Sn0h03utlRh0.tar`, window `2026-12-09T08:00:00+11:00` to `2026-12-09T20:00:00+11:00`,
ledger 119/119, default `RequiredConfig` and `ConflictTimers`, with the R2 design, club, player, season and workers.
The strip proof now always runs in the static test (bash `declare -f`/`declare -p` equality, two mutation controls, top-level coverage rule).

| Check | Result |
|---|---|
| SSH payload, true worst case (limit 24,000) | 20,468, headroom 3,532 (test requires ≥ 300); the same inputs at `be718bad` give 24,088 (over the limit) |
| `tests/sync-dev-static.test.ps1` (workstation, commit `397e5ace`) | PASS |
| `tests/sync-dev-remote.test.sh` | not re-run: `sync-dev.ps1` and the generated script are unchanged since `fc097961` (102/102) |
