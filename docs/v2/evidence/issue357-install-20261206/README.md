# ISSUE-357 Phase A install record: dry-run ISR prune timer and pulled disk alarm (6 Dec 2026)

**State: Phase A INSTALLED and verified on production; disk alarm INSTALLED and delivery verified (owner confirmed
receipt). ISSUE-357 stays OPEN.** Phase B (deletion, the `phase-b-delete.conf` drop-in) and any beta-gate change are
**not** approved and were not touched. ISSUE-348, the production release and R6 stay on hold.

## 1. Authority and scope

Owner approval, 6 Dec 2026 (session prompt, verbatim): "I authorise the ISSUE-357 Phase A dry-run prune timer and disk
alarm under the reviewed INSTALL-KIT.md. This approval covers the kit's installation and verification steps, including
its prescribed rollback if required. Phase B deletion and any beta-gate change require separate approval."

One owner-authorised departure from the kit was made during the install (§6, item 1).

## 2. Source and gates (before anything was written)

| Gate | Result |
|---|---|
| Live `main` | `origin/main` = `f4e6c90905895ba15ff25a55536a180bef0b4680` (tree `7070fb36`), as last reported |
| Kit files vs the reviewed head `7b0f7e92` | `git diff 7b0f7e92 f4e6c909` over the kit, the seven installed files and the test file: **empty** |
| Prune script | `tools/maintenance/prune-not-found.sh` sha256 `f4ebfb73d553dcec93f9ab0d4951e3eb2ae8962159cb28b8258f35d2d31540eb` (the accepted hash) |
| Wrapper pin | `deploy/afldb-isr-prune.sh` default `AFLDB_ISR_PRUNE_SHA256` = `f4ebfb73…540eb`; wrapper sha256 `b86b185b…882618`, status script `c8b4a021…2cdae0` (the reviewed values) |
| Other installed files | service `41a83b9d…d019d`, timer `bc363d79…6372`, Phase B drop-in `7be5bd1c…466e` (staged only, NOT installed), disk-check `e6aa676a…8971` |
| Production preflight (kit §1), 02:15:37Z | systemd 255 (255.4-1ubuntu8.18), Ubuntu 24.04.4; running release `7d92042fd110-XWruOm_9nLCSMY8nGPqYU` (= `current`); serving tree **13,406 files, 875 MiB**; `/` 40,966,760 KiB free (**39.07 GiB**). Well inside the defaults (30,000 files, 2,048 MiB, 20 GiB), so the thresholds were not amended. No prior install: no `afldb-ops-prod`, units `not-found`, no drop-in directory, `no-prune-process`, no key line. `arm` has no non-interactive sudo, so the owner ran every sudo step. ([raw/01](raw/01-prod-preflight.txt)) |

## 3. Production install (kit §2, §3)

1. **Staging.** The seven files were taken from `git archive f4e6c909` and extracted on production into
   `/home/arm/i357-install-20261206/` (mode 700) through one SSH connection.
2. **§2 (as `arm`).** First install, so the kit's `disable --now`/`stop` had no unit to act on. The read-only stop checks
   passed (`is-enabled` = `not-found`; timer and service `inactive`; `no-prune-process`). The staged hashes were checked,
   then `install -d -m 700` and `install -m 644` ran exactly as the kit gives them. Installed hashes:
   `prune-not-found.sh` `f4ebfb73…540eb`, `afldb-isr-prune.sh` `b86b185b…`, `afldb-disk-status.sh` `c8b4a021…`.
   ([raw/02](raw/02-prod-section2-install.txt))
3. **§3 units (owner, sudo).** The owner's first attempt wrapped the `install` line, so `/etc/systemd/system/` was lost
   and `install` copied the staged service file onto the staged timer file. **Nothing reached `/etc/systemd/system`**
   (proved before repair). The staged timer was restored from `f4e6c909` (`bc363d79…`) ([raw/03](raw/03-prod-staging-repair.txt)).
   The step was re-run as one script, `scripts/s3a.sh` (sha256 `65e172f2…`). It is the kit's commands with
   `install -t /etc/systemd/system/`, so the destination cannot be dropped, plus an automatic verdict
   ([raw/04](raw/04-owner-section3-units-wrapped-attempt-and-s3a.txt)):
   `systemd-analyze verify` rc 0; installed service `41a83b9d…`, timer `bc363d79…`, both `root:root 644`.
4. **Mode proof before the first start (kit §3, all three).** `afldb-isr-prune.service.d/` does not exist; `DropInPaths=`
   is empty, `Environment=AFLDB_ISR_PRUNE_MODE=dry-run` only; `systemctl cat` shows one line (`27:`, `dry-run`). The timer
   was `disabled`/`inactive`, and `no-prune-process`. `scripts/s3b.sh` repeated the check immediately before the start.
5. **First manual run (owner, sudo; `scripts/s3b.sh`, sha256 `ad06c0f4…`)**, started 2026-12-06 **13:21:31 AEDT**
   (02:21:31Z) ([raw/05](raw/05-owner-first-manual-run-s3b.txt)):
   - `systemctl start` rc 0; **`Result=success`, `ExecMainStatus=0`**.
   - `isr-prune.last`: `completed=1796523692 rc=0 mode=dry-run elapsed_s=1` (13:21:32 AEDT); no `isr-prune.event`, no
     leftover `isr-prune.started`.
   - Journal: `afldb-isr-prune: mode=dry-run rc=0 elapsed_s=1 target=/home/arm/afldb-releases/releases/7d92042fd110-XWruOm_9nLCSMY8nGPqYU/.next/standalone/.next/server/app | would delete (dry run): entries=3 disk_KiB=160`.
   - **Target path = the running release**: `afldb.service` MainPID 4105253, cwd `/home/arm/afldb-releases/releases/7d92042fd110-XWruOm_9nLCSMY8nGPqYU`.
   - The sandbox (`ProtectSystem=strict`, `ProtectHome=read-only`, `ReadWritePaths=`) let the job read the tree and
     write its state. This proves nothing about Phase B deletion (kit §3).
   - `ExecMainStartTimestamp=` read empty after the oneshot finished. The kit does not use this field, and the status
     script deliberately does not rely on systemd timestamps.
6. **Timer (owner, sudo).** `sudo systemctl enable --now afldb-isr-prune.timer`: `enabled`, next run **13:37:00 AEDT**,
   at `date` = **Sun 6 Dec 2026 13:22:12 AEDT** ([raw/06](raw/06-owner-timer-enable.txt)).

## 4. Disk alarm (kit §4)

1. **streamanator (as `arm`).** `alarm-email.sh` was present (`78bcdb34…`), there was no prior key or disk-check
   script, and no prior disk-check cron. Production's host key was already known. Then the kit's
   `ssh-keygen -t ed25519 -N '' -C afldb-disk-status -f ~/.ssh/afldb_disk_status` (fingerprint
   `SHA256:bm+Kc49yiD1CQODnhwjA+fthE2xP77E7BoREXIujgKw`) and
   `install -m 700 … /home/arm/afldb-ops/afldb-disk-check.sh` (`e6aa676a…`). ([raw/07](raw/07-streamanator-key-and-script.txt))
2. **Production (as `arm`).** Appended exactly one line to `~/.ssh/authorized_keys` (line 5,
   `command="/bin/sh /home/arm/afldb-ops-prod/afldb-disk-status.sh",restrict ssh-ed25519 … afldb-disk-status`).
   `diff` shows that line as the only change; a backup of the previous file is kept as
   `~/.ssh/authorized_keys.bak-i357-20261206`. ([raw/08](raw/08-prod-authorized-keys.txt))
3. **First manual run (kit verbatim): `rc=0`** and `2026-12-06T02:23:13Z rc=0 AFLDB_DISK_STATUS OK free_gib=39.1 app_files=13406 app_mib=875 prune_result=success/0 prune_age_min=1`.
   The session's script was fed through `bash -s`, so the check's own `ssh` read the rest of it from stdin, and nothing
   after the first run executed ([raw/09](raw/09-streamanator-first-check-interrupted.txt)). The re-run by file
   (stdin `/dev/null`) repeated the check: `02:23:26Z rc=0 … OK …` ([raw/10](raw/10-streamanator-check-cron-delivery-test-FAILED.txt)).
4. **Hourly cron.** The kit's :47 line was appended with a comment; the existing :17 settle-check and 03:10 off-host
   lines were kept (28 → 30 lines).
5. **Delivery test, kit form: FAILED** (02:23:27Z): `alarm-email.sh: 6: set: Illegal option -o pipefail`, exit 4. The
   kit's `AFLDB_ALARM_CMD='/bin/sh /home/arm/afldb-ops/alarm-email.sh'` runs a bash script (`#!/usr/bin/env bash`,
   `set -euo pipefail`, process substitution) under `/bin/sh`, which on streamanator is `dash`. The alarm itself was
   raised and logged in `alarms.log`. ([raw/10](raw/10-streamanator-check-cron-delivery-test-FAILED.txt))
6. **Amendment (owner-authorised, see §6) and delivery test PASS.** Only the :47 line's `AFLDB_ALARM_CMD` was changed,
   to the bare path `/home/arm/afldb-ops/alarm-email.sh`. This is the form the :17 settle check already uses, whose
   delivery was proven on 22 Nov; the shebang selects bash. The comment line records the amendment. Delivery test at
   **13:24:33 AEDT** (02:24:33Z): `alarm-email: sent to MAIL_TO via smtp://smtp-relay.brevo.com`, exit 1 (the alarm was
   raised and the email command succeeded) ([raw/11](raw/11-streamanator-cron-amend-delivery-test.txt)).
   **The owner confirmed receipt** ("Email received, go ahead and record it", 6 Dec 2026). **Alarm: VERIFIED.**

Installed cron line (streamanator, `arm`):

```
47 * * * * AFLDB_ALARM_CMD=/home/arm/afldb-ops/alarm-email.sh /bin/sh /home/arm/afldb-ops/afldb-disk-check.sh
```

## 5. Phase A window

- **Phase A start (verified): Sunday 6 Dec 2026, 13:22:12 AEDT** (02:22:12Z): the timer was enabled after the
  first manual dry run passed (13:21:32 AEDT). The first scheduled run is 13:37 AEDT (§7).
- **The 14-day evidence window (kit §5, P6) can be assessed no earlier than Sunday 20 Dec 2026, after the 13:37 AEDT
  run**, which is 14 full days of scheduled runs. Assessment command (kit §5):
  `journalctl -u afldb-isr-prune --since -14d -o cat | grep '^afldb-isr-prune:'`.
- Phase B (P7) after that is a **separate owner decision**. The beta gate stays on.

## 6. Departures from the kit and incidents

1. **Owner-authorised departure: alarm command form.** In the kit text (§4 hourly line and delivery test),
   `AFLDB_ALARM_CMD='/bin/sh /home/arm/afldb-ops/alarm-email.sh'` was replaced by
   `AFLDB_ALARM_CMD=/home/arm/afldb-ops/alarm-email.sh`, because `/bin/sh` (dash) cannot run the bash alarm script. The
   owner chose "amend cron, retest" when the verification failed. **The kit text in `INSTALL-KIT.md` is not yet
   corrected** (follow-up: a reviewed kit amendment; the DEV review could not catch it because the delivery test was
   never run before install).
2. **Procedural, not a departure:** `install -t /etc/systemd/system/` instead of the kit's trailing destination
   operand. It has the same effect and cannot lose the destination when a line wraps.
3. **Incident, no effect on production:** the wrapped owner command overwrote a *staged* file only (§3, step 3).
4. **Incident, no effect:** an extra manual disk check ran because a session script was consumed by `ssh` on stdin (§4,
   step 3). The forced command ignores stdin.

## 7. Post-install observation

Read-only check at 13:48:26 AEDT ([raw/12](raw/12-post-install-observation.txt)):

- **First scheduled run: 13:37:01 AEDT, PASS.** Timer `enabled`, last trigger 13:37:01, next 13:52:00. `Result=success`,
  `isr-prune.last` `completed=1796524621 rc=0 mode=dry-run elapsed_s=0`. Journal:
  `afldb-isr-prune: mode=dry-run rc=0 elapsed_s=0 target=/home/arm/afldb-releases/releases/7d92042fd110-XWruOm_9nLCSMY8nGPqYU/.next/standalone/.next/server/app | would delete (dry run): entries=3 disk_KiB=160`.
  No event file.
- **First hourly pull: 13:47:01 AEDT (02:47:01Z), PASS.** `rc=0 AFLDB_DISK_STATUS OK free_gib=39.0 app_files=14106 app_mib=903 prune_result=success/0 prune_age_min=10`.
  No new alarm. The serving tree grew 13,406 → 14,106 files and 875 → 903 MiB in about 30 minutes of normal traffic,
  well inside the thresholds.

## 8. Left on the hosts

- Production: `/home/arm/i357-install-20261206/` (staged kit files plus `s3a.sh`, `s3b.sh`; mode 700) and
  `~/.ssh/authorized_keys.bak-i357-20261206`. They are harmless and can be removed later on the owner's word. The
  Phase B drop-in is staged there **only**; it is not installed.
- Rollback (kit §6): disable and stop the timer and service, remove any drop-in, `daemon-reload`, then remove the
  streamanator :47 cron line (and its comment) and the `afldb-disk-status` line from production's
  `~/.ssh/authorized_keys`. Keep the beta gate.
