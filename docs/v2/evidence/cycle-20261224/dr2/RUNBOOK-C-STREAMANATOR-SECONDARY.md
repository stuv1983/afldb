# Runbook C: streamanator as a SECONDARY recovery copy (never the independent endpoint) (c24, stream K, 24 Dec 2026)

**Status:** the copy exists and runs. It is ISSUE-352 E1, owner decision D-HO-3 option A of 22 Nov 2026: a daily pull at 03:10,
and the cron approved on 22 Nov. This runbook documents it **as a secondary recovery copy**. It proposes three host changes for
owner approval (§13) and **installs nothing**. Every fact in §1 was read on 24 Dec 2026 07:15–07:20 AEDT, read-only, as `arm`.

## 0. What this copy is, and what it is not

- **It is** a second, time-diverse copy of production's nightly dumps on other hardware in another place. It is useful when
  production's own 14 dumps and M's copy are both unavailable, and as a cross-check of M's copy.
- **It is never the independent endpoint M, and it is never a G0 input:**
  - QUALIFY-OFFHOST Q1–Q4 fail by construction. Sessions holding `~/.ssh/afldb_dev` are root-equivalent on streamanator
    (its `arm` is in sudo, docker and lxd: R8 OWNER-PROCEDURE §8, 28 Nov), its `arm` holds automation credentials, and it shares the household network and power.
  - The G0 wrapper refuses it: `DENY_RE` matches `streamanator` and `10.0.40.100` (`docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128/verify/afldb-verify-call.sh`:94, :169).
  - **Nothing in this runbook changes that, and no step here may be cited as Q1–Q7 evidence for M.**
- **Rule for M (Q3/Q4):** no key, password, relay credential or admin path of M is ever placed on, generated on or typed into
  streamanator, now or later. M's pull key and streamanator's pull key are different keys with different production key lines.

## 1. Current state (read-only, 24 Dec)

| Item | Value |
|---|---|
| OS | Ubuntu 24.04.5 LTS, kernel 6.8.0-163-generic, time zone `Australia/Melbourne` |
| Packages | openssh 1:9.6p1-3ubuntu13.20; rsync 3.2.8-0ubuntu0.24.04.2; postgresql-16 and postgresql-client-16 16.16-0ubuntu0.24.04.1; python3.12 3.12.3-1ubuntu0.19; cron 3.0pl1-184ubuntu2 |
| Copy directory | `/mnt/ssd/afldb-offhost-prod`, `arm:arm 700`, on `/dev/sdf1` (ext4, 938 GB, 50 % used): 30 dumps, 917 MiB. The newest is `afldb_prod-20261224-022545.dump` (30,049,122 B) |
| Pull key | `~arm/.ssh/afldb_backup_pull` (`SHA256:fNuQ1pLE…`). Production's line confines it to `rrsync -ro /home/arm/backups/afldb-scheduled` (KITS-20261122 §R3) |
| Installed bytes (`/home/arm/afldb-ops`) | `offhost-pull.sh` `a3775aea…` (the 22 Nov Melbourne-stamp fix; **pre-r10, pre-F-B1**); `afldb-offhost-pull-daily.sh` `2ebac1c0…` (**pre-r10**: logs VERIFIED, no RECEIVED/RECEIPT); `afldb-settle-check.sh` `8e3afb35…` (ISSUE-387 catch-up); `afldb-disk-check.sh` `e6aa676a…`; `alarm-email.sh` `78bcdb34…` (streamanator's own sender, not in the repository) with `alarm-smtp.env` 0600 (not read) |
| `arm`'s crontab | `17 * * * *` settle check; `10 3 * * *` off-host pull; `47 * * * *` disk check, each with `AFLDB_ALARM_CMD=/home/arm/afldb-ops/alarm-email.sh` |
| Recent nights | 30 `END` lines in the pull log; the last three are `rc=0` (21, 22 and 23 Dec at 16:10Z) |

The copy directory is 0700 today with the pre-F-B1 script because its current source root is 0700 and `rsync -a` copies that
mode. **That changes at the production sitting:** CHECKLIST B5a (overnight-20261222/351) switches streamanator's forced command
to `rrsync -ro /var/lib/afldb-backup/published` (0750) in the same Phase 3 session. From that night the pre-F-B1 script would
leave the copy directory 0750, which is F-B1 (c23b). See P-C1.

## 2. Operating system and package versions

Keep the host as it is (§1). It is the authoritative Linux test host for this project, and the pull uses only `rsync`, `ssh`,
`pg_restore --list` and coreutils. PostgreSQL 16 binaries are present. The host must stay on the same PostgreSQL major as
production's `pg_dump` (16).

## 3. Disk capacity

917 MiB today at `KEEP=30`, and 1.8 GB at the 60 MB-a-dump ceiling, plus a 3.6 GB hold margin. That is under 6 GB of 450 GB
free. The hourly disk check alarms (existing).

## 4. Restricted backup identity

`arm` is the pull account. **It is not restricted on streamanator** (it is the host's main user). The restriction that matters is
on production's side: a read-only rrsync forced command over the scheduled-backup directory only. That is why this copy can never
be independent, and why it stays secondary.

## 5. Credential separation

| Credential | Lives | Scope |
|---|---|---|
| `afldb_backup_pull` (streamanator) | streamanator only | read-only fetch of `/home/arm/backups/afldb-scheduled` |
| streamanator's relay credential | `~arm/afldb-ops/alarm-smtp.env` 0600 | streamanator alarms only. **M must have a different one** (runbook A §5) |
| M's pull key, M's admin key, M's relay credential, the M provider account | **never here** | — |

## 6. SSH configuration

Production side: the existing key line with `rrsync -ro /home/arm/backups/afldb-scheduled` (KITS-20261122 §R3). Adding
`restrict` and `from="<streamanator's public egress IPv4>"` would be least-privilege beyond the reviewed line. It is a
production change (owner) and is listed in §13 as optional. Streamanator side: `known_hosts` pinned to production's host key
(existing).

## 7. Backup acquisition

Unchanged: `10 3 * * *` as `arm`, `afldb-offhost-pull-daily.sh` → `offhost-pull.sh "$PROD:/" "$DEST/" --keep 30`.

**Note on the host's automatic reboots.** Unattended upgrades rebooted the host at 03:00 AEDT on 23 Dec, and can again on
25 Dec. A reboot that is not finished by 03:10 loses that night's pull. The next night's `--ignore-existing` pull backfills it,
as on 8–9 Dec (ISSUE-387), and the catch-up check alarms (§11).

## 8. Retention

`KEEP=30` against production's 14 (30 ≥ 14, so a pruned dump is never re-offered as new). The flood hold is `.retention-hold`
(offhost-pull.sh), unchanged.

## 9. Integrity checks

- **Every new dump:** sidecar names the dump, the sha256 equals it, and `pg_restore --list` reads it; otherwise quarantine, exit 1
  and alarm (pre-r10 `offhost-pull.sh`).
- **Every copy after each run:** the wrapper re-hashes it against its sidecar (pre-r10 wording: VERIFIED).
- **Evidence tie-in:** `scheduled-pull-evidence.sh` reads those VERIFIED lines (it awks `$2=="VERIFIED"`). This is why §13 does
  **not** propose replacing the installed bytes with r10's (which writes HELD/RECEIPT) without first replacing that reader.

## 10. Restore testing

The last restore of a streamanator copy was the attended A2 first-copy restore (ATTENDED-PLAN-A1-A2-20261124 step 12,
`docs/v2/evidence/backlog-20261121/a1a2-20261124/a2-r3-firstcopy-restore.sh`), which gated the 22 Nov cron approval. Nothing
restores these copies routinely. Production's `scheduled-backup.sh verify` proves restores on
**production**. §13 P-C2 proposes a weekly restore of the newest streamanator copy, using the same check this cycle rehearsed on a
DEV-shaped dump ([runbook A §10](RUNBOOK-A-PREFERRED.md)).

## 11. Failure alerts

| Event | Detected by | Route |
|---|---|---|
| A pull failed | the wrapper's non-zero rc | `arm`'s sender (existing) |
| **A missed night** (host down at 03:10, cron not firing, lock refused) | **already covered**: `afldb-settle-check.sh` (hourly) alarms once when the newest `END … rc=0` in the pull log is older than 26 h (ISSUE-387 option B) | `arm`'s sender |
| `arm`'s sender broken | **not covered**: both the wrapper and the settle check use it, and the host has no second route (no root). Detected only by a person noticing missing mail | accepted for a secondary copy; M has the separate root route (runbook A §11) |
| Disk filling | `afldb-disk-check.sh` (hourly) | `arm`'s sender |

L-6 for streamanator is therefore already met in substance by ISSUE-387. `offhost-receipt-check.sh` would alarm NONE here
today, because the pre-r10 wrapper writes no RECEIPT. It belongs on M, not here.

## 12. Recovery procedure (using this copy)

Use streamanator's copy **only** when production's own dumps and M's copy are unavailable or disagree. Because the store is not
independent, verify the bytes before trusting them:
1. Choose the newest dump with a `VERIFIED` line from an `END … rc=0` run.
2. Compare its sha256 with an independent record: M's copy of the same name, production's sidecar if production survives, or
   the G0a/RECEIPT hash in the release records. **EQUAL is required.** If nothing independent exists, record that the source
   was the non-independent store.
3. Copy it to the workstation and re-hash it there.
4. Restore with `pg_restore --no-owner` into a new candidate database (`docs/backup-restore.md` §6; the dump carries ownership
   regardless: K-1, runbook A §10). Reconcile grants, verify, swap.
5. If streamanator may be compromised, do not use its copy at all.

## 13. Proposed host changes (for owner approval; NOT installed; no cron or systemd change was made)

- **P-C1 (recommended before the Phase 3 night, B5a; owner decision):** install `main`'s F-B1 `offhost-pull.sh`
  (`bdd734a0…`) on streamanator, because after B5a its source root is the 0750 published directory. Install it with
  `install -m 0700 <MREV checkout>/tools/maintenance/offhost-pull.sh /home/arm/afldb-ops/offhost-pull.sh` and compare
  `sha256sum` with `git show MREV:tools/maintenance/offhost-pull.sh`.
  - Check compatibility first. The installed wrapper (`2ebac1c0…`) calls `offhost-pull.sh "$PROD:/" "$DEST/" --keep 30`, as
    r10 does. `main`'s script writes its fd-3 receipt only when the caller opened fd 3, and that write is guarded
    (`tools/maintenance/offhost-pull.sh`:127, `2> /dev/null || true`). The pre-r10 wrapper should therefore be unaffected.
    **This combination was not run this cycle**: run it on disposable infrastructure with the installed wrapper bytes before
    installing.
  - The wrapper's header says it uses the `offhost-pull.sh` pin in `a2-cron-install.sh`, so record the new pin there.
  - Alternatively, keep both installed scripts and add `chmod 700 /mnt/ssd/afldb-offhost-prod` after the pull in the cron line.
  - **Do not** replace the wrapper with r10's (`fd81ca85…`, HELD/RECEIPT lines) unless `scheduled-pull-evidence.sh` (which
    reads VERIFIED lines) is replaced too. A secondary copy gains nothing from RECEIPT semantics.
- **P-C2 (recommended):** a weekly restore check of the newest copy, as `arm`, in a throwaway socket-only cluster under
  `/mnt/ssd`.
  - It uses `endpoint-restore-verify.sh` (c23b kit, `d80ea6f2…`) in `AFLDB_RV_SELF=1` mode. There is no root here, so there
    is no separate restore user; for a secondary copy that is acceptable, but it is the owner's decision.
  - The script's header calls that mode "test mode (disposable infrastructure only)". **If adopted, amend that header in a
    reviewed commit first** to name this second use.
  - The copies hold production authentication data. The cluster exists only while the check runs (about a minute), with no
    TCP listener and a 0700 socket directory.
  - Exact crontab line to add with `crontab -e` as `arm` (merge, never overwrite; no `%`):

    ```text
    40 5 * * 0 AFLDB_RV_SELF=1 AFLDB_RV_WORK=/mnt/ssd/afldb-offhost-restore-work AFLDB_RV_PORT=55880 AFLDB_RV_LOG=/home/arm/afldb-ops/state/restore-verify.log AFLDB_ALARM_CMD=/home/arm/afldb-ops/alarm-email.sh /bin/bash /home/arm/afldb-ops/endpoint-restore-verify.sh /mnt/ssd/afldb-offhost-prod
    ```

    Before that, once:

    ```bash
    install -d -m 0700 /mnt/ssd/afldb-offhost-restore-work
    install -m 0700 <MREV checkout>/docs/v2/evidence/cycle-20261223b/dr2/kit/endpoint-restore-verify.sh /home/arm/afldb-ops/endpoint-restore-verify.sh
    ```

    Then compare `sha256sum` with `git show MREV:<path>`. The port only names the socket file inside its private directory;
    no TCP port is opened.
  - **Avoid the host's 03:00 reboot window and the 03:10 pull.** Sunday 05:40 does both.
- **P-C3 (optional):** a weekly heartbeat for streamanator's copy, through `arm`'s sender, so silence becomes visible
  (`30 7 * * 1 { echo "AFLDB streamanator secondary copy heartbeat (weekly, not an alarm)"; grep -a -E '^[0-9TZ:-]+ END run=' /home/arm/afldb-ops/state/offhost-pull.log | tail -n 3; tail -n 1 /home/arm/afldb-ops/state/restore-verify.log; } | /home/arm/afldb-ops/alarm-email.sh`).
  - streamanator's sender is not in the repository, so whether it honours `AFLDB_ALARM_SUBJECT` is unknown. The body says what
    it is.
- **P-C4 (optional; production change):** add `restrict` and `from=` to production's streamanator key line, after confirming
  streamanator's public egress address is static.

## 14. Exact remaining owner actions, in order

1. Confirm that streamanator's copy stays **secondary only** (consistent with D-HO-3 and the 5 Dec decision: it is not M).
2. Decide P-C1 (needed by the Phase 3 night, B5a), P-C2 (and therefore the header amendment), P-C3 and P-C4. Nothing is
   installed until then.
3. When M is built: keep both production key lines (M's and streamanator's). Never let M's credentials touch streamanator.
   After M qualifies, compare one night's sha256 on both copies (EQUAL expected) as a one-off cross-check. Record it host-only,
   or as EQUAL/DIFFER in the record.
