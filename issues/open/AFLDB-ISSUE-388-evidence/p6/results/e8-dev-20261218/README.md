<!-- DOC: ISSUE-388 P6 E8 signed-in test window on DEV, 18 Dec 2026 -->
<!-- UPDATED: 2026-12-18 -->
# E8 on DEV, 18 December 2026 (owner approval of 18 Dec; release 3208d9297130-xT7plZUB6SQmhSgDQYl_E, Classic live)

Workspace `/mnt/ssd/afldb-i388-p6-dev-20261217T1610Z`, kit `p6/tools/dev-deploy-host.sh` (hash equal to the repository before the run). Every
cluster phase was wrapped in `around`; every delta was 0 (`nl_search_log` 2,294, `app_health_events` 72, tagged rows 0 throughout).

| Order | Phase | UTC | Result | File |
|---|---|---|---|---|
| 1 | selftest, run-tag-check | 01:10 | KIT-SELFCHECK PASS; 4 workers, accepting 0 | `kit-selfcheck.txt`, `run-tag-check.txt` |
| 2 | census after-reactivation, before-reset | 01:10:21 | PASS: id 21 enabled, super_admin, must-change false, 0 active, 5 accounts | `admin21-census-*-011021.json` |
| 3 | reset | 01:10:31 | rc 0; role, enabled, account count unchanged | (census in the shredded secret dir) |
| 4 | isr run 1 (player matthew-young-9329, match 10469) | 01:10:37 | FAIL on 3 AFLW dynamic routes: TOOL defect, see below; every other check PASS | `isr-proof-run1.txt`, `isr/isr-proof-run1.json` |
| 4 | isr run 2 (spares david-okeeffe-3553, 10470), fixed tool | 01:12:53 | ALL PASS: item 2 (4 workers), item 3 x5 incl. /aflw page body, item 4 player + match, 8 dynamic routes | `isr-proof.txt`, `isr/isr-proof.json` |
| 5 | pw-preview; pw-signout | 01:13:55; 01:14:22 | 8/8 passed; 1/1 passed | `pw-suite.log`, `pw-signout.log`, `pw-suite/` |
| 6 | after-window (3,600 s after 01:14:43) | 02:16:03 | PASS: /seasons/1964, /brownlow/2003, /matches/16726, /aflw repeated (STALE, clean); /clubs/fitzroy on disk clean | `isr-after-window.txt`, `isr/isr-proof-after-window.json` |
| 7 | revoke; census after-revoke | 02:17:12 | 4 revoked; 0 active, 0 not revoked; PASS | `admin-sessions-revoke.json`, `admin21-census-after-revoke-021712.json` |
| 8 | shred | 02:17 | secret dir, browser state, test-results absent; 0 trace/video/HAR/state files | (console) |

Logins in the window: 5 (99 to 104): isr x2, setup x2, after-window. Sign-outs 1 (the sign-out test). 5 - 1 = 4 revoked.

**Run 1 failure, tool defect (fixed):** `isr-proof.cjs` `expectedPageId()` held the P2-P5 page ids only, so each AFLW dynamic route failed on
`expectedPageId: null` although the site answered correctly (preview: right `data-ds-page`, `private, no-store`; anonymous: no witness; no ISR entry).
The same gap let the `/aflw` item-3 check skip its page-body comparison. The ten AFLW ids plus `about` and `privacy` were added (tool sha256
`aca4698b…`); run 2 checked `/aflw` against `aflw-home`. Run 1 output is kept unedited.

Order 9: the owner confirmed and deactivated admin 21 in `/admin/admins` (`disabledAt` 2026-12-18T06:14:01.633Z). Verified 06:16:38Z:
census after-deactivation PASS (disabled, super_admin unchanged, 5 accounts, sessions 104 total / 0 not revoked / 0 active, no sign-in since
02:17); search-check tagged 0 and no references (nothing to delete, `search-delete` not run); totals `nl_search_log` 2,294, `app_health_events` 72,
unchanged from the start of the window. Files `*-061638.json`. No production host or database was contacted at any point.
