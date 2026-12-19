<!-- DOC: ISSUE-388 P6 S6c prepared signed-in test window (E8) -->
<!-- UPDATED: 2026-12-18 -->
# S6c: the signed-in test window (E8), prepared. Nothing in it has run

The owner chose A1: admin 21 is switched on for one window at a time. No sign-in, reset or change was made in this preparation.

**Last verified state (read-only census, 2026-12-17T16:43:54Z): admin 21 is ENABLED, `super_admin`, 0 active sessions.** Check it again before the window; do not assume it.

**The run is prepared again for release `3208d9297130-xT7plZUB6SQmhSgDQYl_E` (Classic), deployed on 18 December 03:24 AEDT.** Workspace `/mnt/ssd/afldb-i388-p6-dev-20261217T1610Z` is at that release, its tool self-tests pass, and no run tag is set. Order 1 below is done; repeat `selftest` and `run-tag-check` at the start.

History: found enabled on 17 December, 04:44Z. The owner reactivated it on 16 December at 20:39:27Z (audit row 1536, actor: the owner). It has 0 active sessions and has not signed in since. Earlier records of this run that say "disabled" were wrong from that time on.

## What the owner does

| Step | Action |
|---|---|
| 1 | Open `/admin/admins` on DEV. **Reload the page first:** an old tab from before a deploy fails (health rows 69 to 72 came from that; the last two are from 17 December, 07:05Z, so an action on this page did not go through then) |
| 2 | Reactivate admin 21 (skip this if it is still enabled). Tell the main session |
| 3 | Wait for the message "E8 done, sessions revoked". Expected: about 75 minutes. 65 of them are the wait for the one-hour page cache |
| 4 | Deactivate admin 21. Tell the main session |

## What the run does (on DEV, Classic stays the live design)

| Order | Work | Tool (kit `dev-deploy-host.sh`, phase) | Stops when |
|---|---|---|---|
| 1 | New workspace `/mnt/ssd/afldb-i388-p6-dev-<UTC>` at the live release; tool self-tests; run-tag check | `ws`, `envcopy`, `selftest`, `run-tag-check` | Any tag is set, or a self-test fails |
| 2 | Read-only census: enabled, `super_admin`, no forced password change, 0 active sessions, 5 accounts | `census after-reactivation`, `census before-reset` | Any value differs. Nothing is written |
| 3 | Guarded reset of the existing account 21 (secrets in 0600 files only) | `reset` | Return code is not 0 |
| 4 | Page cache proof with Stats Desk preview: `/aflw` (new), `/seasons/1964`, `/clubs/fitzroy`, `/brownlow/2003`, `/matches/16726`; AFLW dynamic pages; a cold player and a cold match | `isr` | An anonymous reader gets a design, or a preview answer is cached |
| 5 | Preview test 8 of 8; sign-out test 1 of 1 | `pw-preview`, `pw-signout` | Any failure |
| 6 | After 3,600 s: the cache proof again | `after-window` | Any design in an anonymous answer |
| 7 | Sign out every session of admin 21; census 0 active, 0 not revoked | `revoke`, `census after-revoke` | Any session is left |
| 8 | Destroy the secret files and prove that they are gone (each secret checked by itself) | `shred` | Any trace is left |
| 9 | After the owner's step 4: census disabled; tagged search rows deleted; health rows unchanged | `census after-deactivation`, `search-check`, `search-delete` | Any difference |

## Inputs

- Cold player: `matthew-young-9329` (reserved for E8, never requested). Spare: `david-okeeffe-3553`.
- Cold match: `ISR_COLD_MATCHES='["10469"]'`; spare `10470`. Checked on 18 December: both are absent from the release prerender manifest, from its prebuilt pages and from every earlier record. The two players are absent from the manifest too.
- AFLW dynamic pages: `/aflw/players?name=smith`, `/aflw/match-search?search=1`, `/aflw/clubs/mel` are in the tool's default list.
- `/aflw` (an ISR page of 3,600 s) is in the witness lists of the `isr` and `after-window` phases. The tool change was made on 17 December and checked for syntax only; it has not run.
- The `isr` phase now refuses to start until `ISR_COLD_MATCHES` is set.
- Rollback: nothing to roll back. If the run stops, `abort` revokes the sessions and destroys the secrets.

## Limits

No role, permission or audience change. No SQL change of the account. No new admin. No readiness switch, no live switch, no `/beta` change, no production.
