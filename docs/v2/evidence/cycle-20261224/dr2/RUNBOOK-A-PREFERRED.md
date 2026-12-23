# Runbook A: the preferred independent endpoint M (Vultr Cloud Compute `vc2-1c-1gb`, Melbourne) (c24, stream K, 24 Dec 2026)

**Status: PREPARED, NOT EXECUTED.** No account, VM, key, cron entry or production change exists for it.
- **The owner runs every step.** Claude does not qualify M, holds none of M's credentials, and must never be given M's admin key.
  Sessions holding `~/.ssh/afldb_dev` are root-equivalent on streamanator.
- **QUALIFY-OFFHOST §1–§4 is the authority for "qualified".** Where this text differs from it, QUALIFY-OFFHOST wins and the
  difference is a defect in this file.
- **This runbook reuses the reviewed c23b [ENDPOINT-RUNBOOK](../../cycle-20261223b/dr2/ENDPOINT-RUNBOOK.md) step by step.** It
  repeats a step only where this cycle changes it. Each section below names the ENDPOINT-RUNBOOK steps it relies on and gives
  only the differences.
- **What is new since c23b:**
  - Vultr's published host-local statement ([PROVIDER-RECHECK](PROVIDER-RECHECK.md) §0, [V13]);
  - L-6 closed by `tools/maintenance/offhost-receipt-check.sh` and a distinct heartbeat subject (§11);
  - L-7 closed by a rehearsal on a DEV-shaped dump and through production's own dump tool (§10);
  - measured disk and memory figures (§3);
  - one documentation finding, K-1 (§10).

Tags as in ENDPOINT-RUNBOOK:

| Tag | Where |
|---|---|
| **[WS]** | the owner's workstation |
| **[PC]** | the provider's control panel |
| **[CON]** | M's provider console, as root |
| **[M-ADM]** | an SSH session as `afldb-admin` |
| **[M-ROOT]** | a root shell opened from [M-ADM] |
| **[P-ADM]** | production's admin path |

## 1. Target

| Item | Value | Why |
|---|---|---|
| Provider | Vultr (a new account; not DigitalOcean, production's provider) | the only provider whose own docs say local instance storage "resides on the same physical host" [V13], with the plan labelled `local_storage` by its API [V1] |
| Plan | Cloud Compute, Regular Performance, **`vc2-1c-1gb`**: 1 vCPU, 1 GB RAM, 25 GB SSD, 1 TB transfer, US$5.00 a month (AUD 8.48 incl. GST) | the smallest plan that fits §3. **Never** a VX1 plan without the `-###s` suffix, which boots from network block storage [V16] |
| Region | Melbourne (`mel`) | a different city from DigitalOcean's only Australian region (X2) |
| Image | Ubuntu 24.04 LTS x64 | Debian/Ubuntu cron and `/usr/bin/python3.12`, as the 5 Dec host conditions require |
| Extras | **automatic backups off**, no Block Storage, no private network, no snapshots | Q2 ("every mount local"), and no provider-held copy of production's authentication data |

## 2. Operating system and package versions

Install everything from the Ubuntu 24.04 (noble) archive, `noble-updates` and `noble-security` (ENDPOINT-RUNBOOK M-5, M-6). Pin
no versions by hand, because security updates must keep landing (M-6). Record the versions in the qualification record:

```bash
lsb_release -ds; uname -r                                   # [M-ROOT]
dpkg-query -W -f='${Package} ${Version}\n' openssh-server openssh-client rsync postgresql-16 postgresql-client-16 \
  postgresql-common python3.12 cron nftables unattended-upgrades util-linux coreutils
```

| Package | Minimum | Version the generic scripts were tested with (streamanator, Ubuntu 24.04.5 LTS, 24 Dec) | What uses it |
|---|---|---|---|
| `openssh-server`, `openssh-client` | 1:9.6p1-3ubuntu13 | 1:9.6p1-3ubuntu13.20 | admin path, verifier role, the pull (client) |
| `rsync` | 3.2.7 (noble) | 3.2.8-0ubuntu0.24.04.2 | `offhost-pull.sh`. `--out-format` `%i %l %b %n` and `--whole-file` are in every 3.2.x |
| `postgresql-16`, `postgresql-client-16` | **16.x, the same major as production's `pg_dump` (16)** | 16.16-0ubuntu0.24.04.1 | `pg_restore --list` (pull) and `initdb`, `pg_ctl`, `pg_restore`, `psql` (restore check). It ships `pg_trgm` and `unaccent`, the two extensions production uses (§10). No contrib package is needed |
| `postgresql-common` | as shipped | — | `create_main_cluster = false` **before** `postgresql-16` is installed (M-5) |
| `python3.12` | 3.12.3 | 3.12.3-1ubuntu0.19 | `alarm-email.sh` (`/usr/bin/python3 -I`); the 5 Dec condition |
| `cron` | 3.0pl1 | 3.0pl1-184ubuntu2 | the 03:10 pull, root's checks |
| `util-linux` | as shipped | — | `flock` (the wrapper's lock), `runuser` (restore check) |
| `nftables`, `unattended-upgrades` | as shipped | — | M-7, M-6 |

The time zone must be `Australia/Melbourne`, set before cron's first run (M-5), or 03:10 fires at 03:10 UTC.

## 3. Minimum disk capacity, memory and transfer (from actual sizes)

Measured inputs:
- **Production dumps:** `afldb_prod-20261224-022545.dump` is 30,049,122 B, and `afldb_prod-20261223-022301.dump` is
  30,049,084 B. Both are listed in streamanator's copy directory on 24 Dec. The 14 Sep dump was 23,903,094 B
  (D-R2-ASSESSMENT §2).
- **Streamanator's store of the same policy:** 30 dumps take 917 MiB (`du`, 24 Dec).
- **DEV-shaped dump (L-7):** 39,250,947 B. Production's `backup.sh` re-dumps it at 39,251,764 B. Restored as a database it is
  443,603,991 B, and as a whole cluster directory 853,075,568 B (`L7-C-DISK`, §10).

| Use | Today | At the planning ceiling (60 MB a dump, D-R2-ASSESSMENT §2) |
|---|---|---|
| Copies, `KEEP=30` | 0.90 GB (917 MiB measured) | 1.80 GB |
| Retention-hold margin (60 days with nothing pruned) | 1.80 GB | 3.60 GB |
| Restore check while it runs: the dump copy plus a throwaway cluster (deleted afterwards) | 0.85 GB (cluster measured on the 39 MB DEV-shaped dump; production's 30 MB dump is smaller) | 1.4 GB (scaled to 60 MB) |
| Ubuntu 24.04 with PostgreSQL 16 binaries, apt cache, journald capped at 500 MB | ≈ 5 GB | ≈ 5 GB |
| **Total** | **≈ 8.6 GB** | **≈ 11.8 GB** |

- **Minimum disk: 20 GB.** `vc2-1c-1gb` has 25 GB, which leaves more than 10 GB of headroom at the ceiling. Root's daily
  check alarms at 80 % (§11).
- **Memory.** The restore check passed on the DEV-shaped dump inside a scope capped at **one CPU, 700 MiB of memory and no
  swap** (§10 phase C: `memory.peak` reached the cap, 734,003,200 B, because the cgroup counts page cache, which the kernel reclaimed; no OOM kill, totals equal, 237 s on a loaded host against 28 s unconstrained). That is a 1 GB VPS less its own services, so 1 GB RAM is enough and no swap file is
  needed. If a later dump grows past this, the check FAILs and alarms; it does not degrade silently.
- **Transfer.** One dump a night is ≈ 0.9 GB a month inbound, against 1 TB included.

## 4. Restricted backup identity

ENDPOINT-RUNBOOK §1 and M-9 are unchanged.

| Account | Kind | Groups | Notes |
|---|---|---|---|
| `arm` | the only pull account | `arm` only | none of `sudo admin wheel docker lxd incus libvirt disk shadow adm`; no `authorized_keys`; its own console-typed password |
| `afldb-restore` | system account | `afldb-restore` only | no login shell, no password, no key. It runs PostgreSQL only inside the weekly check |
| root | — | — | runs three things of its own, none from `arm`'s home: the restore check, the receipt check (§11) and the disk and heartbeat lines |

`arm`'s only capability on production is **read-only** fetching of the published directory, through the forced command of §6.

## 5. Credential separation

The ENDPOINT-RUNBOOK §1 table applies unchanged, with one addition. The receipt check uses **root's** sender copy and
`/etc/afldb/alarm-smtp.env` (root, 0600), never `arm`'s. A broken or tampered `arm` copy of the sender or of its env file
therefore cannot silence it.
- **Limit (review RK M-2):** both routes still use the same relay. With one relay credential they also share the login, and
  they share the network path and the mailbox. A relay outage, an expired or revoked credential, a blocked submission port or
  a network loss silences both routes. Only the missing Monday heartbeat (§11) then shows it.
- **Recommended:** create **two relay credentials** for M (§15 step 4), one in `arm`'s env file and one in root's. That
  removes the shared-credential case (including a compromised `arm` getting its credential suspended). A relay outage still
  needs the heartbeat.

Every key is generated on [WS] or on M (Q3):
- `afldb_m_admin`, with a passphrase, on [WS];
- the pull key `afldb_backup_pull`, on M (M-10);
- `afldb_verify`, the workstation's existing key.

Every password is typed at [CON]:
- root replaces Vultr's portal-shown password **first** (M-4);
- `afldb-admin`;
- `arm`.

The relay credential is **new**, for M only. The provider account is the owner's, with WebAuthn and TOTP, no API key and
no other users (M-2). Nothing for M is ever stored on streamanator, production or any automated session.

## 6. SSH configuration

On M:
- ENDPOINT-RUNBOOK **M-7** applies unchanged: `01-afldb.conf` with `PermitRootLogin no`, `PasswordAuthentication no`,
  `KbdInteractiveAuthentication no` and `PermitUserEnvironment no`, and nftables admitting TCP 22 from the workstation IPv4
  only. The Vultr firewall group carries the same rule for IPv4 and IPv6.
- Production's host key goes into `arm`'s `known_hosts` only against the paper fingerprint (M-10).

On production (M-12, an owner production change, out of this cycle's scope), one line in production `arm`'s `authorized_keys`:

```text
restrict,from="<M_ADDR>",command="/usr/bin/rrsync -ro /var/lib/afldb-backup/published" ssh-ed25519 <M's afldb_backup_pull> afldb-offhost-1-pull
```

- The production firewall must admit `M_ADDR` on 22 (CHECKLIST B7).
- The restricted-key behaviour was re-tested this cycle (`tests/t-c24-components.sh` T04–T12): no shell, no forwarding, no push, no escape
  from the rrsync root, `from=` refusal logged, unlisted key and wrong host key refused.
- `from=` needs M's address to stay fixed: W9 asks for that.

## 7. Backup acquisition

ENDPOINT-RUNBOOK M-11 and M-13 apply unchanged: `arm`'s crontab is exactly the r3 pair (03:10 Australia/Melbourne,
`afldb-offhost-pull-daily.sh` → `offhost-pull.sh --keep 30`).

**Bytes.** Take them from one reviewed `main` revision, `MREV`:
- **F-B1 is on `main`** (`398fad96`, merged in PR #118), so `offhost-pull.sh` is `bdd734a0…359b`;
- `afldb-offhost-pull-daily.sh` is `fd81ca85…6792`;
- `MREV` must also contain this branch's `tools/maintenance/offhost-receipt-check.sh` and the c24 kit, once merged.

**Never** run the wrapper by hand before the first qualifying night. A hand run would pre-place that night's dump as possession
only (re-tested this cycle, T19–T20).

## 8. Retention

ENDPOINT-RUNBOOK §3 is unchanged:
- M keeps 30 verified copies, pruned by this machine's verification time; production keeps 14. The endpoint must always keep
  more than the source.
- The flood guard is `.retention-hold`. Re-tested this cycle: T30–T35.
- Provider backups stay off.

## 9. Integrity checks

The ENDPOINT-RUNBOOK §4 table is unchanged:
- sidecar plus `pg_restore --list` on every new dump;
- RECEIVED only for a whole transfer, read from fd 3;
- HELD re-hash nightly;
- the G0 root re-hash under the nonce;
- the weekly restore-check re-hash.

**Added:** the daily receipt check (§11) proves that a RECEIPT, not just possession, was produced within the last 26 h.

## 10. Restore testing (L-7 resolved on disposable infrastructure)

The weekly restore check is ENDPOINT-RUNBOOK §5, unchanged: `kit/endpoint-restore-verify.sh` (`d80ea6f2…`). This cycle
rehearsed it three ways with [`tests/t-c24-l7-restore.sh`](tests/t-c24-l7-restore.sh). The run was on streamanator, as `arm`, in
`/mnt/ssd/afldb-cycle-20261224/K` only, with private socket-only PostgreSQL 16.16 clusters and nothing shared.

**Input:** a byte-equal copy of the newest verified DEV backup (`afldb_dev-20261223T155409Z.dump`). It has 1,672 TOC entries:
- 106 tables and 211 ACLs;
- owners (`afldb_owner`);
- the `pg_trgm` and `unaccent` extensions.

The copy was compared EQUAL to the backup's `SHA256SUMS`, and the hash is kept host-only because the dump holds DEV
authentication data.

- **Phase A, the dump as DEV wrote it:** `RESTORE-VERIFY PASS … ledger_rows=120 ledger_head=120_data_issue_adjudications.sql
  tables=106 rows=1699850` (run 2: wall 249 s on a heavily loaded host; run 1: 81 s).
  - **Control:** the same restore WITHOUT `--no-owner --no-acl` on a bare cluster fails with `role "afldb_owner" does not
    exist`. The flags are what make the check possible on M, where production's roles do not exist.
- **Phase B, production's own chain:**
  1. The DEV dump is restored WITH owners and ACLs into a source that has the application roles (548 table grants).
  2. The **repository `backup.sh`** dumps it as a read-only role (`pg_read_all_data`) under production's name
     `afldb_prod-<Melbourne stamp>.dump`.
  3. It is published with its one-line sidecar in a 0750 directory.
  4. `offhost-pull.sh` (main, F-B1 fixed) RECEIVES it: one fd-3 receipt, copy 0600, directory 0700.
  5. The restore check PASSes (run 2: wall 28 s; run 1: 44 s).

  The restored tables (106), exact row total (1,699,850) and ledger (120 rows, head `120_data_issue_adjudications.sql`) equal
  the source's. The hash the check proved equals the published sidecar (compared host-only).
- **Phase C, on 1 GB-class resources:** the same check inside `systemd-run --user --scope -p MemoryMax=700M -p MemorySwapMax=0
  -p CPUQuota=100%` gave `RESTORE-VERIFY PASS … tables=106 rows=1699850 ledger_rows=120` in 237 s (`SCOPE-PEAK-BYTES 734003200`, i.e. the 700 MiB cap, page cache included and reclaimed; no OOM kill). Run 2 summary: **15 PASS / 0 FAIL** ([validation](validation/README.md)). The disk a restored copy needs is in §3.
- **Finding K-1 (LOW, documentation only; no behaviour change).** `backup.sh`:112 says "--no-owner keeps the dump restorable
  under a different role name", and `docs/backup-restore.md`:27 says the same.
  - For custom format, **pg_dump ignores `--no-owner`**. PostgreSQL 16 `pg_dump -O`, verbatim: "This option is ignored when
    emitting an archive (non-text) output file. For the archive formats, you can specify the option when you call pg_restore."
  - Production's dumps therefore carry ownership: the phase-B dump has 156 `OWNER TO` statements and 211 ACLs.
  - Every repository restore path already passes `--no-owner` to `pg_restore`, so nothing is broken: `restore-test.sh`:218-225,
    `docs/backup-restore.md`:206, and this check. Only the two sentences are wrong. The ledger text proposes the correction.
- **What it still does not prove:** parity with production's LIVE data (production's `restore-test.sh` does that), or anything
  about production's own roles. The weekly ledger head should equal the release record: 119 at CAND-M, while DEV is at 120.

`AFLDB_RV_SELF=1` (the calling user instead of `afldb-restore`) is the only mode exercised. The `runuser` path needs root and is
proved at M-14 by the owner's first manual run.

## 11. Failure alerts (L-6 resolved)

ENDPOINT-RUNBOOK §6 stays, with its open L-6 row replaced by the following. **Root's crontab on M** replaces the M-14 block
(merge, never overwrite; no `%` anywhere):

```text
# AFLDB endpoint M, root (RUNBOOK-A §10-§11): weekly restore check; daily disk check; daily RECEIPT check (L-6); weekly heartbeat
40 5 * * 0 AFLDB_ALARM_ENV=/etc/afldb/alarm-smtp.env AFLDB_ALARM_CMD=/usr/local/sbin/afldb-alarm-email /usr/local/sbin/afldb-endpoint-restore-verify /mnt/ssd/afldb-offhost-prod
15 6 * * * p=$(df --output=pcent /mnt/ssd/afldb-offhost-prod | tail -n 1 | tr -dc 0-9); [ "$p" -lt 80 ] || echo "AFLDB endpoint disk ${p} percent used" | AFLDB_ALARM_SUBJECT="AFLDB endpoint disk ${p} percent used" AFLDB_ALARM_ENV=/etc/afldb/alarm-smtp.env /usr/local/sbin/afldb-alarm-email
30 6 * * * AFLDB_ALARM_ENV=/etc/afldb/alarm-smtp.env AFLDB_ALARM_CMD=/usr/local/sbin/afldb-alarm-email AFLDB_RECEIPT_CHECK_LOG=/var/log/afldb-receipt-check.log /usr/local/sbin/afldb-offhost-receipt-check /home/arm/afldb-ops/state/offhost-pull.log
30 7 * * 1 { echo "AFLDB endpoint heartbeat (weekly, not an alarm)."; echo "Last 7 receipt checks (root's own log):"; tail -n 7 /var/log/afldb-receipt-check.log | cut -c1-300; tail -n 1 /var/log/afldb-restore-verify.log | cut -c1-300; } | AFLDB_ALARM_SUBJECT="AFLDB endpoint heartbeat (weekly, not an alarm)" AFLDB_ALARM_ENV=/etc/afldb/alarm-smtp.env /usr/local/sbin/afldb-alarm-email
```

Install, in [M-ROOT], from `MREV`'s staging:

```bash
install -o root -g root -m 0755 /root/afldb-stage/<dir>/tools/maintenance/offhost-receipt-check.sh /usr/local/sbin/afldb-offhost-receipt-check
install -o root -g root -m 0755 /root/afldb-stage/<dir>/docs/v2/evidence/cycle-20261224/dr2/kit/alarm-email.sh /usr/local/sbin/afldb-alarm-email
install -o arm -g arm -m 0755 /root/afldb-stage/<dir>/docs/v2/evidence/cycle-20261224/dr2/kit/alarm-email.sh /home/arm/afldb-ops/alarm-email.sh
touch /var/log/afldb-receipt-check.log && chmod 0600 /var/log/afldb-receipt-check.log
sha256sum /usr/local/sbin/afldb-offhost-receipt-check /usr/local/sbin/afldb-alarm-email /home/arm/afldb-ops/alarm-email.sh   # equal to git show MREV:<path>
```

Install-time notes (review RK L-4, L-5):
- **The heartbeat reads only root's own logs.** It no longer greps `arm`'s pull log: an unanchored grep there would show
  `OUTPUT run=` text copied from the source side as "RECEIPT lines", and it would follow a symlink. The receipt check already
  reads that log safely, and its last seven daily lines are the summary.
- **Install the 06:30 line with M-13, not before** (§15 step 7). Until the first RECEIPT exists, the check alarms NONE or
  UNREADABLE every morning. If M is built days before the production sitting, leave the line out until then, rather than
  teaching the owner to ignore a daily alarm.
- **Prove root's route once at install.** Run the cron line's command by hand as root, with the same environment, before the
  first night. Expect exit 1, a `RECEIPT-CHECK NONE` (or `UNREADABLE`) line in `/var/log/afldb-receipt-check.log`, and the
  alarm email with the subject `AFLDB off-host copy NONE on <host>`. Record the owner's confirmation that it arrived.
- **A usage error raises no alarm.** A mistyped path or option in the cron line makes the check exit 2 without alarming.
  The sign of a check that is not running, or not running correctly, is a Monday heartbeat whose receipt-check lines are
  missing or more than a day old. Read them each week.

| Event | Detected by | When the owner hears |
|---|---|---|
| A pull failed (rsync, verification, quarantine, retention hold, flood) | the wrapper, through `arm`'s sender | 03:10–03:40 the same night |
| **A missed or silent night**: cron did not fire, the host was down, the wrapper was refused by its lock (no BEGIN and no alarm, proved by harness T61–T62), a fault in `arm`'s own copy of the sender or its env file, or production made no new dump | **the receipt check**, root's cron at 06:30, root's sender. The subject is `AFLDB off-host copy STALE on <host>` (or NONE, FUTURE, UNREADABLE) | **06:30 the same morning**: the newest RECEIPT is then about 27 h old, beyond the 26 h limit |
| **The relay or its credential failed** (outage, expired or revoked credential, blocked submission port, network loss): this breaks `arm`'s **and** root's routes alike while they share the relay, and both exit 4 into cron (review RK M-2) | **nobody, until** the Monday heartbeat fails to arrive. Separate credentials for the two routes (§5) remove only the shared-credential case | Monday 07:30, by its absence |
| The restore check failed | the weekly check, root's sender | Sunday 05:40 |
| The disk is at 80 % | the daily check, which has its own subject | 06:15 |
| **M is silent or dead** (destroyed, suspended, cron stopped altogether, the network lost) | the **absence** of the Monday heartbeat, which now has its own subject, `AFLDB endpoint heartbeat (weekly, not an alarm)`; the owner's weekly `candidate-version` call (QUALIFY §3a); optionally production's ssh log for `M_ADDR` | Monday 07:30 |

**Limit:** the receipt check reads `arm`'s own log, so it detects failure and silence, not a compromised `arm` writing false
RECEIPT lines. Forged possession is caught where it matters: by G0's root re-hash under the nonce and by the weekly restore
check (§9). The check refuses a symlinked or non-regular log and never follows one.

What was tested (`tests/t-c24-components.sh` §J, T66–T73):
- the receipt check on the REAL wrapper log: OK; STALE 27 h later, through the sender to the relay with the distinct subject;
  exit 4 when the relay is down; a symlinked log refused;
- the heartbeat subject;
- a CR/LF header injection through `AFLDB_ALARM_SUBJECT` stopped;
- the default subject unchanged.

The repository tests (`tests/deploy-web-unit.test.ts`, eight L-6 cases) cover:
- every state: OK, STALE, NONE, FUTURE and UNREADABLE;
- that possession lines and text copied from the source side never count;
- exits 3 and 4;
- usage errors.

## 12. Qualification receipts

The record follows QUALIFY-OFFHOST §4.1 and ENDPOINT-RUNBOOK §8 (every item from M's console or admin path, never from
streamanator). This cycle adds:

| Q | Receipt | Step |
|---|---|---|
| Q2 | the [V13] text verbatim with its URL, `publish_date` and read date; the API `storage_type` for `vc2-1c-1gb` read on the deploy day; **the W1 reply verbatim, or "W1 not asked / unanswered" together with the owner's written decision on Q2's basis**; `findmnt`/`lsblk` (every mount); `findmnt -T /mnt/ssd/afldb-offhost-prod`; `stat` of the copy directory `arm:arm 700` | M-0, M-4, M-9, M-15.3 |
| Q7 | `journalctl -t CRON` `(arm) CMD` at 03:10; the wrapper's BEGIN, RECEIVED, HELD, `END … rc=0` and RECEIPT lines; `candidate-version` and `candidate-g0` exit 3 `CANDIDATE EVIDENCE … COMPLETE` | M-15.3–4 |
| Extras | the first `RECEIPT-CHECK OK` line (06:30 after the first night); the first `RESTORE-VERIFY PASS` line (manual run after the first night); the owner's confirmation that the `arm` and root alarm test emails arrived; installed sha256 of every script, equal to `git show MREV:<path>` | §10, §11, M-11, M-14 |

## 13. Recovery procedure

ENDPOINT-RUNBOOK §7 applies unchanged: restoring production from M; endpoint lost; pull key compromised; M admin key lost;
verify key compromised; provider account lost; workstation lost.

For a restore from M, use the newest dump that has a RECEIPT and a `RESTORE-VERIFY PASS` (or `RECEIPT-CHECK OK`) the same
week. Then:
1. Re-hash it as root.
2. Copy it to [WS] over [M-ADM] and re-hash it there.
3. Restore with `pg_restore --no-owner` into a new candidate database (`docs/backup-restore.md` §6; ownership is in the dump
   regardless, K-1), reconcile the grants, verify, and swap.
4. Re-authorise M's key on the restored production (M-12).

## 14. Variant: Vultr Bare Metal `vbm-6c-32gb`, Melbourne (the strongest Q1/Q2 form; not required)

Owner choice only (≈ AUD 313.70 a month incl. GST). Everything above applies except:
- **M-3:** Bare Metal, `vbm-6c-32gb`, `mel`, Ubuntu 24.04. Choose the RAID 1 storage layout across the two SSDs if the deploy
  screen offers it, and record the choice (Vultr "Advanced Storage Configuration for Bare Metal Servers").
- **M-4:**
  - `systemd-detect-virt` must print `none`. That is the Q1 record for a physical machine.
  - `lsblk -o NAME,TYPE,SIZE,MODEL,SERIAL` shows the two physical drives with their models and serials. Copy them into the
    record; they are Q2's in-guest proof.
  - The STOP rule becomes "anything but the two local drives, their partitions or md RAID devices".
- **Console:** Vultr's noVNC console for Bare Metal [V15] replaces [CON]. The default password is shown in the Overview tab, as
  for Cloud Compute, so M-4's `passwd root` is still first.
- **Q2 needs no written provider answer:** the disks are in the machine. W9 (static IPv4) is still asked.
- Sizing: §3 has ample headroom (2 × 960 GB). The memory phase C is moot (32 GB).

## 15. Exact remaining owner actions, in order (none is done; none is recorded as decided)

1. **OD-1 / D-R2:** choose the endpoint: this runbook (Vultr `vc2-1c-1gb`, Melbourne), its §14 Bare Metal variant, or runbook B.
   This is a purchase decision; nothing is bought until the owner says so.
2. **Q2 basis for Vultr Cloud Compute:** either
   - (a) send PROVIDER-ENQUIRY text A (questions 1–9), adding one sentence to question 1: *"Your support article 'What Is the
     Latency Profile of Vultr Block Storage Compared to Local Instance Storage?' says local instance storage resides on the same
     physical host as the instance; please confirm in writing that this applies to `vc2-1c-1gb` in Melbourne."* Then wait for
     the reply and record it verbatim; or
   - (b) decide in writing that [V13] plus the API label suffice without a W1 reply, and record that decision for the second
     reader.

   Option (b) is the owner's backup-independence judgement and is not made here. Not needed for §14.
3. **Adopt or decline** the kit in writing:
   - `endpoint-restore-verify.sh` (c23b);
   - `alarm-email.sh` rev 2;
   - `tools/maintenance/offhost-receipt-check.sh`;
   - the heartbeat and disk lines.

   If adopted, the coordinator merges this branch to `main`. Then fix `MREV`, the first `main` revision with everything in §7.
4. **Create M's new relay credentials** at the SMTP relay (never streamanator's): recommended two, one for `arm`'s route and
   one for root's (§5, review RK M-2). With only one, a credential fault silences both routes until the Monday heartbeat is missed.
5. Build M: ENDPOINT-RUNBOOK M-0 to M-11, with §2, §5, §6 and §11 of this runbook. That is about 2–3 attended hours, and
   needs no production contact.
6. **The production sitting** (out of this cycle; production change): OWNER-PROCEDURE Phases 0–3 (Phase 3 creates
   `/var/lib/afldb-backup/published`), then M-12, the key line plus CHECKLIST B7 on production's firewall.
7. M-13 (`arm`'s crontab) and the revised M-14 (§11) on M, **at the same sitting**: the 06:30 receipt-check line goes in with
   M-13, not before (§11 install note). **Do not run the wrapper by hand.**
8. **The first 03:10 night.** The next morning:
   - M-15.1–M-15.4: the verifier role, the R8 owner checks (group D accepted in writing), the CRON line and log lines, and
     `q-candidate` exit 3 twice;
   - check that the 06:30 `RECEIPT-CHECK OK` is present;
   - one manual `afldb-endpoint-restore-verify` run (`rc=0`).
9. The qualification record (§12), the **second reader**, the pin commit `QREV`, then the R8 §A `ws-v7` and `ws-3.13` blocks.
10. OWNER-PROCEDURE Phase 4 before G0 acceptance, as ENDPOINT-RUNBOOK §0 says.
