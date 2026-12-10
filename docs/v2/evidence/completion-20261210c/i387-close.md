# ISSUE-387 close-out (10 Dec 2026)

Closure rule (`docs/v2/evidence/closeout-20261208b/I387-LIVE-INSTALL-HANDOFF.md` §4): resolve only when all hold: exit 0;
installed hash `8e3afb35…`; the deliberate test exited 1 with the gap finding; the owner confirmed the email; the next :17 run
logged `rc=0` with no catch-up finding.

| Condition | Evidence | Holds |
|---|---|---|
| Install gate GO, installer exit 0 | `docs/v2/evidence/closeout-20261208b/i387/live/install.log` (sha256 `a32b6198…cde7b6d3`): G1–G6 PASS, `VERDICT GO` at 07:24:13Z; `INSTALLER_EXIT=0` | yes |
| Installed `8e3afb35…`, backup of the old kit kept | install.log `INSTALLED NOW` / `BACKUP`; re-read 19:17:49 AEDT: `afldb-settle-check.sh` `8e3afb35…54c56`, `state/afldb-settle-check.sh.pre-387` `c6467ff4…224896` | yes |
| Deliberate test exit 1 with the gap finding, alarm command success | install.log step 5: "deliberate test exit 1 (want 1)", temp `settle-catchup.log` "180 min ago (limit 120 min): hourly runs were missed", `alarm-email: sent` | yes |
| Owner confirmed the email | Owner confirmed receipt of "AFLDB monitor gap detected at 2026-12-10T07:24:13Z (from streamanator)" on 10 Dec 2026 in the completion run 2 session; that session's verbatim wording was not carried into the repository records | yes (wording not retained) |
| Next :17 run `rc=0`, no catch-up finding | `i387-next-17-run.txt`: `2026-12-10T08:17:01Z rc=0 AFLDB_SETTLE_STATUS OK` (19:17 AEDT, the first run of the new script; 07:17:01Z ran the old kit); no `settle-catchup.log`, no `settle-catchup-pull.alarmed` in the live state; crontab line unchanged | yes |
| `alarms.log` not written by the install | `330f4691…efd3e1` before, after the install, and at 19:17:49 AEDT; last live entry is still the 6 Dec disk-check test | yes |

Also recorded (handoff §3): the 9 Dec and 10 Dec pull lines (`docs/v2/evidence/closeout-20261208b/i387/live/pull-lines.txt`,
both `END rc=0`) and the ISSUE-352 INFO line "8 Dec dump backfilled (dump=afldb_prod-20261208-022345.dump)".

**Rig removed** after the receipt, as the procedure allows: `/mnt/ssd/afldb/workspaces/i387-install-test-20261210T072413Z`
(76K; its temp `settle-catchup.log` `7ee2187d…3523` and `alarms.log` `b71404dc…495a`, whose contents install.log prints in full).
`W` `/mnt/ssd/afldb/workspaces/i387-live-20261209` kept until this record is merged.

**Open after closure (not conditions of it):** A-02 (the catch-up marker is never cleared and is written without an alarm
command; reproduced 8 Dec), R-01 to R-03 (installer and harness, LOW), and option A (an outside liveness check, which needs
ISSUE-351's endpoint).
