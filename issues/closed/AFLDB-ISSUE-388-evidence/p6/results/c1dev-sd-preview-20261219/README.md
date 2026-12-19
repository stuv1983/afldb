<!-- DOC: ISSUE-388 P6 C1 signed-in Stats Desk preview on DEV, 19 Dec 2026 -->
<!-- UPDATED: 2026-12-19 -->
# C1 signed-in Stats Desk preview on DEV, 19 December 2026

Owner window of 19 Dec (admin 21 enabled by the owner; guarded credential reset allowed by the owner at 01:07Z after it was asked). Release
`8cac2953a4a6-lGt3nUklaZtsbW2xsln5s` (Classic live, stored `site.frontend_design` = "classic", last set 14 Dec by id 4). Workspace
`/mnt/ssd/afldb-i388-p6-dev-20261218T2005Z` (kept), kit `p6/tools/dev-deploy-host.sh`. DEV only; no production host or database contacted.
No setting, readiness or live switch was changed. Nothing was deleted.

| Order | Phase | UTC | Result | File |
|---|---|---|---|---|
| 0 | census (owner said enabled) | 01:03:24 | id 21 still DISABLED (disabledAt 2026-12-18T06:14:01Z): STOPPED and reported; health 73 (row 73: PAGE_CRASH /admin/admins 18 Dec 22:19:12Z, build lGt3nUkl, before the window) | `admin21-census-other-010324.json`, `search-count-010324.json` |
| 1 | census after-reactivation | 01:07:32 | PASS: enabled, super_admin, must-change false, 0 active, 5 accounts | `admin21-census-after-reactivation-010732.json` |
| 2 | selftest, run-tag-check | 01:09 | KIT-SELFCHECK PASS; 4 workers, accepting 0 | `kit-selfcheck.txt`, `run-tag-check.txt` (appended to the deploy-time lines) |
| 3 | census before-reset; reset | 01:11:21; 01:11:22 | PASS; rc 0, role, enabled, account count unchanged | `admin21-census-before-reset-011121.json` |
| 4 | isr (cold player syd-hall-12162, cold match 10472; spares tom-grimshaw-12548, 10473: manifest 0, ISR files 0, exist in DB; 10471 rejected, prebuilt) | 01:11:29 | ALL PASS: item 2 x2 (4 workers), item 3 x5 incl. /aflw, item 4 player + match, 8 dynamic routes; delta 0/0 | `isr-proof.txt`, `isr/` |
| 5 | signed-in edge-shade probe `p6/results/c1dev-sd-cue.cjs` (sha256 `0b52e46a…`) | 01:12:24-01:18:12 | 62 loads, every one 200 + preview banner + `data-site-design="stats-desk"` + no-store; 222 rows = C1 loopback `c1-probe-after.json` 222/222 within tolerance (shade ±2, cut ±0.5 px); text cut under weak shade 0; fit painted 0; left at start 0; right at max 0; logging 0; delta 0/0 | `c1dev-sd-cue.txt`, `c1dev-sd-cue/*.json`, around-c1dev-cue-* |
| 6 | pw-preview; pw-signout | 01:18:24; 01:18:50 | 8/8; 1/1; deltas 0/0 | `pw-suite.log`, `pw-signout.log`, `pw-suite/` |
| 7 | revoke; census after-revoke | 01:19:18 | 3 revoked; 0 active, 0 not revoked; PASS (logins 104 -> 108: isr, probe, 2 setups; sign-outs 12 -> 13) | `admin-sessions-revoke.json`, `admin21-census-after-revoke-011918.json` |
| 8 | shred; listeners; search-check | 01:19 | secret dir, browser state, test-results absent, 0 trace/state files; no chromium/playwright left; tagged 0, no references | `search-log-check-011918.json` |
| 9 | stored design (read only) | 01:19:37 | `site.frontend_design` "classic", updated 2026-12-14 by id 4 | `design-settings-after-window.json` |

Totals throughout: `nl_search_log` 2,294, `app_health_events` 73, tagged 0.

The weak-shade rows (r0 < 40) are the five C1 already recorded as padding only: /seasons/2010 Elimination Final (3 px, 25/23),
/matches/16491 periods (2 px, 8/8), season leaders dark (4 px, 39). One request was aborted by the cluster guard in both the isr and probe runs:
the Next prefetch of the home page link `/search?q=Michael+Tuck` (never sent; logging 0).

Screenshots (26, gitignored): `reports/ui-evidence/2026-12-19-issue388-p6-c1-dev/sd-preview/`.

Not run: the `after-window` phase (3,600 s wait). C1 changed one stylesheet only; route table identical to the previous release; the E8
after-window proof (18 Dec) passed on the same routing.

Admin 21 at the end: ENABLED, super_admin, 0 active sessions. Deactivation is the owner's step.

Order 10: the owner deactivated admin 21 (`disabledAt` 2026-12-19T01:22:02.381Z). Verified 01:22:25Z: census after-deactivation PASS (disabled,
super_admin unchanged, must-change false, 5 accounts, sessions 108 total / 0 not revoked / 0 active); tagged 0, no references (nothing to delete);
totals `nl_search_log` 2,294, `app_health_events` 73, unchanged since the window opened; no browser process left. Files `*-012225.json`.
