# D-R2: installation and qualification runbook for the independent off-host endpoint M (c23b, stream B, 23 Dec 2026)

**Status: PREPARED, NOT EXECUTED.** No account, VM, key, cron entry or production change exists for it. **The owner runs every
step.** Claude does not qualify M, does not create the pin, holds none of M's credentials, and must not be given M's admin key:
sessions holding `~/.ssh/afldb_dev` are root-equivalent on streamanator (overnight D-R2-OPTIONS F1). This runbook is how to build M.
**QUALIFY-OFFHOST §1–§4 remains the authority for what "qualified" means.** Where this text and QUALIFY-OFFHOST differ,
QUALIFY-OFFHOST wins, and the difference is a defect in this file.

- **Preferred endpoint:** Vultr, Melbourne, plan `vc2-1c-1gb`, Ubuntu 24.04 LTS (`PROVIDER-COMPARISON.md` §0). Where BinaryLane
  (runner-up) or Linode (alternate) differ, the step says so in a **[BL]** or **[LN]** note.
- **Interfaces fixed by the reviewed design, never changed here:**
  - the copy directory `/mnt/ssd/afldb-offhost-prod`;
  - the pull account `arm`;
  - `/home/arm/afldb-ops/{afldb-offhost-pull-daily.sh,offhost-pull.sh,alarm-email.sh}`;
  - the r3 crontab pair;
  - the pull key `~arm/.ssh/afldb_backup_pull`;
  - the production forced command `rrsync -ro /var/lib/afldb-backup/published`;
  - the verifier role from `install-verify.sh --role offhost` (QUALIFY-OFFHOST §2–§3).
- **What is new here** (proposals, for review with this runbook):
  - `kit/endpoint-restore-verify.sh`, a restore of M's own copy on M (§5);
  - `kit/alarm-email.sh`, M's own alarm sender (§6), because streamanator's sender is not in the repository, and bytes from
    streamanator are not acceptable on M;
  - a weekly heartbeat and a disk check (§6).
- **Generic components tested on disposable infrastructure:** `tests/t-dr2-components.sh`, results in §9.

Tags: **[WS]** owner workstation (Git Bash), **[PC]** provider control panel (owner's browser, MFA), **[CON]** M's provider console
as root, **[M-ADM]** an SSH session as `afldb-admin` from [WS], **[M-ROOT]** a root shell opened from [M-ADM] with `sudo -k; sudo
/usr/bin/bash --noprofile --norc` and the admin's password, **[P-ADM]** production's admin path (OWNER-PROCEDURE Phase 1).

## 0. Order and dependencies

1. **Before M can do a qualifying night:** production OWNER-PROCEDURE Phases 0–3. Phase 3 creates
   `/var/lib/afldb-backup/published` and the read path production's `arm` uses (`afldb-backup-read`). Phase 4 comes before G0
   acceptance (overnight D-R2-OPTIONS §1, §7.1). M's own steps M-1 to M-11 do not depend on production and can start today.
2. **The account review is on the critical path.** **[BL]** Outbound TCP 22 stays blocked until BinaryLane's review completes
   (PROVIDER-COMPARISON W4).
3. **The provider's written answer to W1 (host-local storage) must be in hand before M-3 (plan choice)** for BinaryLane or
   Linode. For Vultr, a written "yes" to W1 is needed for an unconditional Q2. Without it, Q2 rests on Vultr's published wording
   and API label only. Whether that is enough is a backup-independence judgement for the owner, **not made here**. **M-3 for
   Vultr without a W1 "yes" needs that owner decision first.** The decision, and the absent reply, go into the qualification
   record for the second reader.
4. **The first qualifying 03:10 night** needs M-12 (production authorises M's key, and production's firewall admits M's address:
   CHECKLIST B7). After it come QUALIFY-OFFHOST §3a (candidate evidence), §4 (record, second reader, pin) and the R8 §A blocks.

## 1. Identities and credentials (account separation)

| Identity | Where it exists | Credential, and who generates it | Where the private half lives | Never |
|---|---|---|---|---|
| Provider account | Vultr | password plus **WebAuthn key** (preferred) and TOTP, created by the owner in [PC]; emergency backup codes printed on paper | owner only | no team members or sub-users; **no API key** (API access left off); not linked to any other account; streamanator, production and every automated session never see it |
| M `root` | M | password typed at [CON] only (M-4) | owner's memory or password manager | no SSH login for root after M-8 (`PermitRootLogin no`); console only |
| `afldb-admin` | M | ed25519 key `~/.ssh/afldb_m_admin`, generated on [WS] with a passphrase (M-1); its own sudo password typed at [CON] | [WS] only | not production's `~/.ssh/afldb_admin`; never loaded in an automated session |
| `arm` (pull account) | M | its own password typed at [CON], known to nobody else; ed25519 key `afldb_backup_pull` **generated on M** (M-10), with no passphrase because cron uses it | M only; its public half on production under the forced command | in no privileged group (`sudo admin wheel docker lxd incus libvirt disk shadow adm`); no `authorized_keys`, because nothing logs in as `arm` |
| `afldb-verify` | M (created by `install-verify.sh --role offhost`) | the workstation's existing `~/.ssh/afldb_verify` public key, carried over the admin path (QUALIFY-OFFHOST §2.6) | [WS] | keys only in `/etc/ssh/afldb-verify/authorized_keys`, under the verifier's forced command |
| `afldb-restore` (new) | M | none: a system account with no login shell, password or key | — | in no group but its own; never `arm`, never `postgres` |
| M's alarm relay credential (new) | the SMTP relay | a **new** SMTP key the owner creates at the relay for M only | M: `~arm/afldb-ops/alarm-smtp.env` and `/etc/afldb/alarm-smtp.env` (root), both 0600 | **not** the credential in streamanator's `alarm-smtp.env` (Q3) |

The provider's own access to the hypervisor is accepted in Q1's wording (D-R2-ASSESSMENT §3.2 residual risks). Ask about the rest
in PROVIDER-ENQUIRY W5 and W6, and record the answers. **[BL]** A server's backup can be restored into another account from a
48-hour download link (PROVIDER-COMPARISON [S14]). Leave backups off and keep the account to yourself.

## 2. Build M (owner; every command NOT EXECUTED)

### M-0. Record the provider facts first [WS]

Start the qualification record now, from `docs/v2/evidence/open-issues-pass-20261205/QUALIFICATION-RECORD-TEMPLATE.md`. Paste in:

- the provider and plan name;
- the documented storage wording with its URL and read date (PROVIDER-COMPARISON §2, §6);
- every written answer to W1–W9, verbatim, with date and sender;
- every unanswered question, marked "open".

### M-1. Keys [WS]

```bash
ssh-keygen -t ed25519 -f ~/.ssh/afldb_m_admin -C afldb-m-admin      # set a passphrase; NOT EXECUTED
ssh-keygen -lf ~/.ssh/afldb_m_admin.pub                               # write the fingerprint on paper
ssh-keygen -lf ~/.ssh/afldb_verify.pub                                # the existing verify key: on paper too (QUALIFY §2.6)
curl -s https://api.ipify.org; echo                                   # the workstation's public IPv4 for the firewall (or read it from the router)
```

### M-2. Provider account [PC]

1. Create a **new** account with the owner's own email, and an alias if wanted. Turn on WebAuthn and TOTP. Print the
   emergency backup codes.
2. Add no users and create no API key. If the panel offers to restrict API access by IP, leave the API disabled.
3. Add `afldb_m_admin.pub` as the account's SSH key. Strip the CR first (`tr -d '\r' < ~/.ssh/afldb_m_admin.pub`).
4. Create a firewall group `afldb-m`:
   - inbound TCP 22 from `<workstation IPv4>/32`, and from the workstation's IPv6 only if it has a stable one;
   - nothing else inbound.

   **[BL]** The Cloud Firewall is IPv4-only, so IPv6 is closed by the host firewall alone (M-7).
5. Record: the account creation date, the 2FA methods on, no API keys, no other users, the firewall rules. Screenshots, with no
   secrets.

### M-3. Deploy [PC]

Choose:

- Cloud Compute, Regular Performance, **`vc2-1c-1gb`** (25 GB SSD). Choose **this plan**: the API lists other families as
  `block_storage`;
- Melbourne, Ubuntu 24.04 LTS x64;
- SSH key `afldb-m-admin`, firewall group `afldb-m`;
- host name `afldb-offhost-1`;
- **automatic backups off**, no Block Storage, no private network.

**[BL]** Standard 1 GB / 20 GB in Melbourne; backups off; the key at deploy. **[LN]** Nanode 1 GB in `au-mel`; backups off; the root
password typed at deploy. Write down M's public IPv4 address `M_ADDR`.

### M-4. First console session [CON], root

```bash
passwd root                       # replaces the provider-generated password (Vultr shows it in the portal): typed here, nowhere else
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub     # ON PAPER: the pin's hostkey= (QUALIFY §2.1)
systemd-detect-virt; cat /sys/class/dmi/id/sys_vendor /sys/class/dmi/id/product_name; hostnamectl      # Q1 record
findmnt -o SOURCE,TARGET,FSTYPE,OPTIONS; lsblk -o NAME,TYPE,SIZE,MODEL,SERIAL                           # Q2 record (every mount)
findmnt -n -o SOURCE,FSTYPE -T /mnt                   # the future copy directory's device; must be a local disk in the list above
```

**STOP** if `findmnt` shows any network filesystem, or `lsblk` shows anything other than the one virtual disk, its partitions and
perhaps a cloud-init seed: NFS, CIFS/SMB, iSCSI, Ceph/RBD, or a second disk the plan does not include. In-guest output cannot
distinguish host-local from network block storage (D-R2-ASSESSMENT §0). That is why M-0's provider wording is part of the Q2
record.

### M-5. Base system [CON], root

```bash
timedatectl set-timezone Australia/Melbourne && systemctl restart cron && date
systemctl show cron -p ActiveEnterTimestamp           # restarted after the zone change (else 03:10 fires at 03:10 UTC)
apt-get update && apt-get -y full-upgrade
apt-get -y install rsync python3 nftables             # python3 is 3.12 on 24.04: ls -l /usr/bin/python3.12
mkdir -p /var/log/journal /etc/systemd/journald.conf.d && printf '[Journal]\nStorage=persistent\nSystemMaxUse=500M\n' > /etc/systemd/journald.conf.d/afldb.conf
systemctl restart systemd-journald                    # persistent journal: QUALIFY §3 needs the night's CRON lines at check time
getent group systemd-journal                          # QUALIFY §2.4 prerequisite
head -n 5 /etc/ssh/sshd_config                        # "Include /etc/ssh/sshd_config.d/*.conf" must be the FIRST directive (QUALIFY §2.4)
```

**PostgreSQL 16 tools without a server.** `offhost-pull.sh` runs `pg_restore --list`, and §5 needs `initdb`/`pg_ctl`. M must run
**no** cluster outside a restore check, so that the R8 owner checks' group D stays UNKNOWN, as Q5 expects ("M runs no PostgreSQL";
check D0 reads "not reachable as OS user postgres by peer").

```bash
apt-get -y install postgresql-common
sed -i 's/^#\?\s*create_main_cluster\s*=.*/create_main_cluster = false/' /etc/postgresql-common/createcluster.conf
grep -n '^create_main_cluster' /etc/postgresql-common/createcluster.conf      # must print: create_main_cluster = false
apt-get -y install postgresql-16 postgresql-client-16
pg_lsclusters                                         # must list NO cluster
systemctl disable --now postgresql                    # nothing to start; keeps it off after reboots
ls -l /usr/lib/postgresql/16/bin/pg_restore /usr/lib/postgresql/16/bin/initdb
```

### M-6. Updates without losing a night [CON], root

Unattended security upgrades stay **on**, because this is an internet-facing host holding production secrets. Automatic reboots
are **off**, and the apt timers are moved away from the pull window 02:30–04:00 (overnight D-R2-OPTIONS F7):

```bash
apt-get -y install unattended-upgrades
printf 'Unattended-Upgrade::Automatic-Reboot "false";\n' > /etc/apt/apt.conf.d/52afldb-no-reboot
mkdir -p /etc/systemd/system/apt-daily.timer.d /etc/systemd/system/apt-daily-upgrade.timer.d
printf '[Timer]\nOnCalendar=\nOnCalendar=*-*-* 07:00,19:00\nRandomizedDelaySec=30m\n' > /etc/systemd/system/apt-daily.timer.d/afldb.conf
printf '[Timer]\nOnCalendar=\nOnCalendar=*-*-* 07:45\nRandomizedDelaySec=30m\n' > /etc/systemd/system/apt-daily-upgrade.timer.d/afldb.conf
systemctl daemon-reload && systemctl list-timers 'apt-*'      # next runs outside 02:30-04:00
```

Kernel updates then wait for a manual reboot. The owner reboots in daylight, outside 02:00–05:30, after checking that the last
night's RECEIPT exists (§6). A reboot breaks none of Q1–Q7. Persistent journald keeps the CRON evidence across it.

### M-7. Host firewall and sshd [CON], root

```bash
WS4=<workstation IPv4>                                # from M-1
cat > /etc/nftables.conf <<EOF
#!/usr/sbin/nft -f
flush ruleset
table inet afldb {
  chain input {
    type filter hook input priority 0; policy drop;
    iif lo accept
    ct state established,related accept
    ip saddr $WS4 tcp dport 22 accept
    icmp type { echo-request, destination-unreachable, time-exceeded } accept
    icmpv6 type { nd-neighbor-solicit, nd-neighbor-advert, nd-router-advert, destination-unreachable, packet-too-big, time-exceeded } accept
  }
  chain forward { type filter hook forward priority 0; policy drop; }
  chain output  { type filter hook output priority 0; policy accept; }
}
EOF
nft -c -f /etc/nftables.conf && systemctl enable --now nftables && nft list ruleset
```

The output stays open: the pull needs production:22, the alarm needs the relay's 587, and apt and NTP need theirs. Inbound IPv6 is
dropped except neighbour discovery. **Keep the console open** until M-8 has shown that the workstation still reaches M.

```bash
cat > /etc/ssh/sshd_config.d/01-afldb.conf <<'EOF'
# AFLDB endpoint M (ENDPOINT-RUNBOOK M-7). A lower number than any provider drop-in, because the first value sshd reads wins
# ([BL] 10-binarylane.conf sets PermitRootLogin without-password and PasswordAuthentication yes). No Match block here: the
# verifier's own 60-afldb-verify.conf Match block must stay effective.
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
PermitUserEnvironment no
X11Forwarding no
EOF
sshd -t && systemctl reload ssh
sshd -T | grep -E '^(permitrootlogin|passwordauthentication|kbdinteractiveauthentication|pubkeyauthentication) '
```

`PermitRootLogin no` takes effect at the `systemctl reload ssh` above. Root's key stays in `/root/.ssh/authorized_keys` until
M-8 step 6 empties it, but root can no longer log in over SSH, so M-8 uses the console. Keep the console open throughout. The
firewall admits one workstation IPv4: if that address changes, SSH is locked out until the rule is edited at the console ([CON])
and in the provider firewall ([PC]).

### M-8. Admin account `afldb-admin`: OWNER-PROCEDURE Phase 1, steps 1.4–1.13, with M in place of production

1. The key to carry is the one already in `/root/.ssh/authorized_keys`, put there at deploy from [WS]. There is no `arm` to carry
   it on M. In [CON]: `K=/root/afldb-keyin/afldb_m_admin.pub; install -d -m 0700 /root/afldb-keyin; awk '{print $1, $2}'
   /root/.ssh/authorized_keys > $K.line`.
2. Then run 1.5a, the shape test on `$K.line`.
3. Then run 1.5b, comparing the fingerprint with **the paper fingerprint of M-1**. STOP on a mismatch.
4. Then run 1.6–1.10 unchanged (`useradd -m -U -s /bin/bash afldb-admin`, `passwd afldb-admin` typed at [CON], `usermod -a -G
   sudo afldb-admin`, `install` of `$K.line` as the only line of its `authorized_keys`, and the checks).
5. 1.11–1.13 from [WS], twice, with a dedicated known_hosts file:

   ```bash
   KHM=~/.ssh/afldb_m_known_hosts; : > "$KHM"
   ssh-keyscan -t ed25519 <M_ADDR> 2>/dev/null > /tmp/m.kh && ssh-keygen -lf /tmp/m.kh     # compare with the M-4 paper fingerprint
   cat /tmp/m.kh >> "$KHM"                                                                  # only if it matched
   MADM() { ssh -F none -o IdentitiesOnly=yes -o IdentityAgent=none -o IdentityFile=~/.ssh/afldb_m_admin -o StrictHostKeyChecking=yes \
     -o UserKnownHostsFile="$KHM" -o PasswordAuthentication=no -o KbdInteractiveAuthentication=no afldb-admin@<M_ADDR> "$@"; }
   MADM 'id; sudo -k; sudo -v; sudo -l'
   ```

6. Only after two good [M-ADM] sessions, in [CON]: `: > /root/.ssh/authorized_keys` (root loses its SSH key; the console stays the
   root path), then `sshd -T | grep permitrootlogin` must print `no`.

### M-9. Pull account and copy directory [M-ROOT]

```bash
useradd -m -s /bin/bash arm && passwd arm            # typed here; nobody else knows it (QUALIFY §2.3)
id arm                                                # groups: arm only
install -d -o arm -g arm -m 0700 /mnt/ssd /mnt/ssd/afldb-offhost-prod     # on / (the local disk recorded in M-4)
install -d -o arm -g arm -m 0700 /home/arm/afldb-ops /home/arm/afldb-ops/state /home/arm/.ssh
findmnt -n -o SOURCE,FSTYPE -T /mnt/ssd/afldb-offhost-prod                # Q2: the same local device as M-4
```

**F-B1 (found by this cycle's tests, §9).** QUALIFY-OFFHOST §3 requires the copy directory to be `arm` 0700. The `offhost-pull.sh`
at `main` `79c755ae` and CAND-M (`d9544e26…`) sets 0700 **before** rsync. `rsync -a <src>/ <dest>/` then copies the mode of
production's published directory (0750, `install-backup.sh`:121) onto it, so after the first pull the copy directory would be
`arm:arm 0750`.

- **The fix is on branch `claude/c23b-dr2`:** one `chmod 700 "$DEST"` straight after the rsync, before any exit, so failed runs
  are covered too, with a regression case in `tests/deploy-web-unit.test.ts`. **It must be merged to `main` before M-11, and M
  installs the fixed script (hash in M-11).**
- Qualifying M with the old script, and so with a 0750 copy directory, would be a deviation from QUALIFY §3. It needs an explicit
  owner decision, which is **not made here**, recorded in the qualification record for the second reader.
- **Never** "fix" the mode by hand or with a cron `chmod`: that is an unreviewed change to M's evidence path.
- After the first night, record `stat -c '%U:%G %a' /mnt/ssd/afldb-offhost-prod` (expected `arm:arm 700`), and check that the
  group `arm` has no member: `getent group arm` ends in `:`.

### M-10. Pull key, generated on M [M-ROOT]

```bash
runuser -u arm -- ssh-keygen -t ed25519 -N '' -C afldb-offhost-1-pull -f /home/arm/.ssh/afldb_backup_pull
ssh-keygen -lf /home/arm/.ssh/afldb_backup_pull.pub   # ON PAPER, and into the record (Q3: generated on M)
cat /home/arm/.ssh/afldb_backup_pull.pub              # public half only; carried to the workstation over [M-ADM]
```

Production's host key for `arm`, enrolled against the paper fingerprint from OWNER-PROCEDURE 0.4, and never by trusting the first
connection:

```bash
runuser -u arm -- sh -c 'ssh-keyscan -t ed25519 209.38.87.252 2>/dev/null > ~/.ssh/known_hosts.new'
ssh-keygen -lf /home/arm/.ssh/known_hosts.new         # must equal production's 0.4 paper fingerprint
runuser -u arm -- mv /home/arm/.ssh/known_hosts.new /home/arm/.ssh/known_hosts      # only if it matched
```

### M-11. The reviewed scripts and the alarm sender [WS] → [M-ROOT]

1. On [WS], make **one** `git archive` of **one** reviewed `main` revision, called `MREV` here. It is **not** OWNER-PROCEDURE's `REV`
   (`c911a53e…`, OWNER-PROCEDURE:113), which predates `kit/` and the F-B1 fix. `MREV` must:
   - contain `$R7/verify`, `$R9/offhost`, the F-B1-fixed `tools/maintenance/offhost-pull.sh`,
     `docs/v2/evidence/backlog-20261121/kits/afldb-offhost-pull-daily.sh` and, if the owner adopts them, this directory's `kit/`;
   - have a `$R7/verify/SHA256SUMS` whose sha256 still equals `P_VERIFY` (QUALIFY §2.5). If it does not, stop.

   Record `MREV` in the qualification record. Then `sha256sum` the tar and carry it over [M-ADM]
   (`MADM 'umask 077; set -C; cat > ~/stage.tar' < stage.tar`). In [M-ROOT], re-hash it and extract it to `/root/afldb-stage`.
2. Install:
   - `install -o arm -g arm -m 0755` the two pull scripts into `/home/arm/afldb-ops/`;
   - compare each installed file with `git show <MREV>:<path> | sha256sum`, and record the hashes. With the F-B1 fix
     (`claude/c23b-dr2`), `offhost-pull.sh` is `bdd734a0…359b` (`bdd734a044c6e25e1552d3554565aa72b9c04901efe4b6b8a176d78a7021359b`).
     `afldb-offhost-pull-daily.sh` is unchanged, `fd81ca85…6792`. The pre-fix `d9544e26…49f8` (`main` `79c755ae`, CAND-M) is
     **not** to be installed on M without the owner deviation in M-9. **Never** use the historical `a2-cron-install.sh` pins
     (QUALIFY §3).
3. Alarm sender for `arm`: `install -o arm -g arm -m 0755 kit/alarm-email.sh /home/arm/afldb-ops/alarm-email.sh`. Its first line is
   `#!/usr/bin/env bash`, and the crontab runs it by path (the dash lesson: CHANGELOG, ISSUE-357).
4. Write `/home/arm/afldb-ops/alarm-smtp.env` (owner `arm`, mode 0600): six `KEY=VALUE` lines (`kit/alarm-email.sh` header). Use
   M's **new** relay credential and port 587. Check it with
   `runuser -u arm -- sh -c 'echo "M alarm test" | /home/arm/afldb-ops/alarm-email.sh'`. **Pass = the owner confirms the email
   arrived.**
5. The root copy for §5 and §6:
   - `install -o root -g root -m 0755 kit/alarm-email.sh /usr/local/sbin/afldb-alarm-email`;
   - `install -d -m 0700 /etc/afldb`;
   - `install -m 0600` the same env file as `/etc/afldb/alarm-smtp.env`, owned by root.

   Root never executes a file in `arm`'s home.

### M-12. Production authorises M's pull key [P-ADM] (production change; owner; out of this cycle's scope to execute)

In the same owner session pattern as OWNER-PROCEDURE:899 (an unprivileged edit of production `arm`'s `~/.ssh/authorized_keys`, made
over the admin path), add **one** line. Use the public key from M-10 and the address from M-3:

```text
restrict,from="<M_ADDR>",command="/usr/bin/rrsync -ro /var/lib/afldb-backup/published" ssh-ed25519 <M's afldb_backup_pull key> afldb-offhost-1-pull
```

- `rrsync -ro` is the reviewed forced command.
- `restrict` disables PTY, forwarding, agent forwarding and `~/.ssh/rc`.
- `from=` confines the key to M's static address. It is **least-privilege beyond the reviewed line**, rehearsed in §9 (T04–T12),
  for the owner to adopt or drop.
- Production's provider firewall must also admit SSH from `M_ADDR` (CHECKLIST B7).
- Verify from [M-ROOT]:
  `runuser -u arm -- env RSYNC_RSH="ssh -o BatchMode=yes -o IdentitiesOnly=yes -i /home/arm/.ssh/afldb_backup_pull" rsync --list-only arm@209.38.87.252:/`
  It must list the published dumps. `runuser -u arm -- ssh -o BatchMode=yes -i /home/arm/.ssh/afldb_backup_pull
  arm@209.38.87.252 id` must be refused by rrsync.

### M-13. Crontab and the first-copy check [M-ROOT]

`arm`'s crontab is exactly the r3 pair (QUALIFY §3):

```text
# AFLDB-A2-r3: off-host pull from production's published backups, 03:10 Australia/Melbourne (QUALIFY-OFFHOST §3)
10 3 * * * AFLDB_ALARM_CMD=/home/arm/afldb-ops/alarm-email.sh /bin/sh /home/arm/afldb-ops/afldb-offhost-pull-daily.sh
```

Install it with `crontab -u arm <file>` and check it with `crontab -u arm -l`. **Never** run the wrapper by hand before the first
qualifying night: a manual run would pre-place that night's dump, and the night would then be "possession only" (QUALIFY §3; tested
in §9 T19–T20).

### M-14. Restore verification and checks owned by root [M-ROOT]

```bash
useradd --system --user-group --home-dir /var/lib/afldb-restore --create-home --shell /usr/sbin/nologin afldb-restore
chmod 0700 /var/lib/afldb-restore && install -d -o afldb-restore -g afldb-restore -m 0700 /var/lib/afldb-restore/work
id afldb-restore                                      # groups: afldb-restore only
install -o root -g root -m 0755 /root/afldb-stage/<dir>/kit/endpoint-restore-verify.sh /usr/local/sbin/afldb-endpoint-restore-verify
touch /var/log/afldb-restore-verify.log && chmod 0600 /var/log/afldb-restore-verify.log
crontab -u root -l 2>/dev/null      # must print nothing on a new M; otherwise merge, never overwrite
cat > /root/afldb-root.cron <<'EOF'
# AFLDB endpoint M, root (ENDPOINT-RUNBOOK §5-§6): weekly restore of M's own newest verified copy; daily disk check; weekly heartbeat
40 5 * * 0 AFLDB_ALARM_ENV=/etc/afldb/alarm-smtp.env AFLDB_ALARM_CMD=/usr/local/sbin/afldb-alarm-email /usr/local/sbin/afldb-endpoint-restore-verify /mnt/ssd/afldb-offhost-prod
15 6 * * * p=$(df --output=pcent /mnt/ssd/afldb-offhost-prod | tail -n 1 | tr -dc 0-9); [ "$p" -lt 80 ] || echo "AFLDB endpoint disk ${p} percent used" | AFLDB_ALARM_ENV=/etc/afldb/alarm-smtp.env /usr/local/sbin/afldb-alarm-email
30 7 * * 1 { echo "AFLDB endpoint heartbeat (weekly, not an alarm)."; echo "Last RECEIPT lines:"; grep -a ' RECEIPT ' /home/arm/afldb-ops/state/offhost-pull.log | tail -n 3 | cut -c1-200; tail -n 1 /var/log/afldb-restore-verify.log | cut -c1-300; } | AFLDB_ALARM_ENV=/etc/afldb/alarm-smtp.env /usr/local/sbin/afldb-alarm-email
EOF
crontab -u root /root/afldb-root.cron && crontab -u root -l
/usr/local/sbin/afldb-endpoint-restore-verify /mnt/ssd/afldb-offhost-prod; echo "rc=$?"      # once, after the first night
```

No line of a crontab may contain `%` (cron turns it into a newline), so the disk alarm says "percent". Install M-14 **before** the owner checks of M-15, so that the record describes M as it will run. No PostgreSQL runs between the
weekly checks (Sun 05:40, a few minutes), so the owner checks see none. Do not run them in that window. The heartbeat reads
`arm`'s log as data, cut to 200 characters a line, and sends it to the owner. Root executes nothing of `arm`'s.

### M-15. Verifier role, owner checks, first night, candidate evidence, record, pin

Exactly QUALIFY-OFFHOST, with nothing changed:

1. §2.5–§2.6: `bash <staging>/install-verify.sh --role offhost --key <staging>/afldb_verify.pub`, then `bash
   <staging>/verify-verify-install.sh --role offhost`. Both PASS. Compare `afldb_verify.pub`'s fingerprint with the M-1 paper.
2. §2.7, Q5: the R8 owner checks as root from [M-ROOT] or [CON]:
   `env -i PATH=/usr/sbin:/usr/bin LC_ALL=C /usr/bin/bash --noprofile --norc /root/afldb-r8-owner-checks/afldb-owner-checks.sh --admin afldb-admin --admin-fp SHA256:<M-1 paper>`.
   - Expected: every check PASS except group D UNKNOWN (D0 and D4 at least). The owner accepts each group-D id in writing as not
     applicable.
   - Any other FAIL or UNKNOWN blocks qualification, in particular B1/B2/B3 or C1. Run the checks again after the first night.
3. §3: the first scheduled 03:10 night. On the next morning, in [M-ROOT]:
   - `journalctl -t CRON --since '03:09' --until '03:12'` shows `(arm) CMD`;
   - `tail -n 20 /home/arm/afldb-ops/state/offhost-pull.log` shows BEGIN, RECEIVED, HELD, `END … rc=0` and RECEIPT;
   - record `stat -c '%U:%G %a' /mnt/ssd/afldb-offhost-prod`: `arm:arm 700` with the fixed script (F-B1, M-9).
4. §3a: `ws-vars`, `ws-kh`, `q-vc`, `q-enrol` (with `M_HOST=afldb-offhost-1`, `M_ADDR`, `M_FP` from the paper), then `q-candidate`.
   Both calls must exit **3** with `CANDIDATE EVIDENCE … COMPLETE`.
5. §4: the record (§8 below lists its contents), the second reader, and the pin commit `QREV`. Then the R8 §A `ws-v7` and
   `ws-3.13` blocks with `PINREV`.

## 3. Retention

- **M keeps 30** verified dumps: `afldb-offhost-pull-daily.sh` passes `--keep 30`, and pruning goes by **this machine's**
  verification time, never by name. **Production keeps 14** (`AFLDB_BACKUP_KEEP`). The endpoint must always keep more than the
  source: a dump M has pruned and production still offers would be pulled again as "new". The tests found this, and it cannot
  happen with 30 ≥ 14 (§9 T31–T32).
- **Flood guard:** a run that verifies more than 3 new dumps (`AFLDB_OFFHOST_MAX_NEW`) after the first one writes
  `.retention-hold`. While that file exists nothing is deleted, and every run exits 1 and alarms. The operator decides what the
  listed batch is, quarantines unwanted dumps by hand, and then removes the file (§9 T33–T35).
- Capacity: 0.9 GB today, 1.8 GB at the planning ceiling, plus a 60-day hold margin, in about 10 GB of the 25 GB disk
  (D-R2-ASSESSMENT §2). The daily disk check alarms at 80% (M-14).
- Provider backups stay **off**. They would be a provider-held copy of production's authentication data, and they are not part of
  the design.

## 4. Integrity checks (all already in the reviewed design except where marked)

| Check | Who and when | Proves |
|---|---|---|
| The sidecar is exactly one line naming this dump, and the dump's own sha256 equals it; `pg_restore --list` reads the archive | `offhost-pull.sh`, every new dump, as `arm` | the bytes M received are the bytes production published, and the archive is readable; otherwise quarantine, exit 1 and alarm (§9 T21–T28) |
| RECEIVED only for a dump this run transferred whole, absent before (no resume, `--whole-file`), read from fd 3 only | `offhost-pull.sh` and the wrapper | receipt, not possession (T13–T20) |
| HELD: every copy re-hashed against its sidecar after the run | the wrapper, nightly | no copy changed silently; a mismatch fails the run |
| Root re-hash equal to production's G0a sha256, under the nonce | the verifier (`g0b-core.sh`), at each G0 | the copy at check time is production's dump |
| Re-hash of the copy that is restored, then a restore (§5) | `afldb-endpoint-restore-verify`, weekly, as root then `afldb-restore` | M's copy restores (**new**) |
| A hash-chained ledger on the workstation (overnight D-R2-OPTIONS C9) | owner, optional | history; detects later deletion |

Signatures are **not** in the reviewed design, and this runbook does not add them. Production's sha256 travels with each dump, and G0
binds the copy to production's G0a hash under a nonce. A signature would add a key to keep offline, for no Q1–Q7 gain.

## 5. Restore verification on M (new: `kit/endpoint-restore-verify.sh`)

Weekly, Sunday 05:40, as root. Default target: the newest dump with a `.verified-` marker.

1. Root copies the dump and its sidecar into `/var/lib/afldb-restore/work/rv.*` **without following links** (`cp -P`), and
   refuses anything that is not a regular file. `arm` owns the copy directory and root does not trust `arm` (Q5).
2. Root re-checks the sidecar against the **copy**.
3. As `afldb-restore`, through `runuser`, it creates a throwaway PostgreSQL 16 cluster:
   - `listen_addresses=''`: no TCP at all;
   - a 0700 socket directory;
   - peer authentication.
4. It restores with `pg_restore --exit-on-error --no-owner --no-acl`. Production's roles do not exist here and are not the
   subject.
5. It counts the user tables and the **exact** rows (`count(*)` over every table), and reads the ledger
   `afldb_meta.schema_migrations` (row count and head).
6. It stops the cluster and deletes the work directory on every exit path.

Output: `RESTORE-VERIFY PASS dump=… sha256=… ledger_rows=… ledger_head=… tables=… rows=… seconds=…` in
`/var/log/afldb-restore-verify.log`. A FAIL is alarmed. Exit codes: 0 PASS, 1 FAIL, 2 usage, 4 alarm failed.

- **What it adds:** proof that M's own copy restores, on M. Today's design proves a restore only on production
  (`scheduled-backup.sh verify`).
- **What it does not prove:** parity with production's live data. Production's `restore-test.sh` checks that. The comparison
  that matters, M's sha256 against production's, is G0's.
- Compare the weekly ledger head with the release record: at CAND-M it is migration 119.

Tested in §9: T38–T44, T47, T55.

## 6. Monitoring and failure notifications

| Event | Detected by | Route |
|---|---|---|
| Pull failed (rsync, verification, quarantine, retention hold, flood) | the wrapper's non-zero `rc` | `AFLDB_ALARM_CMD=/home/arm/afldb-ops/alarm-email.sh`; also `state/alarms.log`; exit 4 if the sender fails (T21–T29, T45–T46, T54) |
| Restore verification failed | `afldb-endpoint-restore-verify` | root's copy of the sender (T40, T47, T55) |
| Disk at 80% | root's daily check | root's copy of the sender |
| **M silent or dead** (destroyed, suspended, network loss, cron stopped) | M cannot report its own death. (1) The **Monday heartbeat** email: its absence is the signal. (2) The owner's weekly `candidate-version`/`version` call from [WS] (QUALIFY §3a) proves the verifier answers. (3) Optionally, read-only in [P-ADM]: `journalctl -u ssh --since -2d \| grep '<M_ADDR>'` shows the nightly pull connection | the owner |
| **Open (review RB L-6): a silently missed night** (cron did not fire, or `arm`'s sender failed: wrapper exit 4) | Nothing alarms today: only a person who reads the Monday heartbeat finds it, and the heartbeat's subject is the generic "AFLDB alarm from …". Proposed, **not implemented**: a daily root line that alarms when the newest RECEIPT is older than about 26 h, on the model of `deploy/afldb-settle-check.sh` (`AFLDB_PULL_STALE_MAX_S`, default 93600), and a distinct heartbeat subject | open item, to resolve before the kit is adopted |
| Provider maintenance | Vultr live-migrates without notice [V4]; **[LN]** 7 days' notice by ticket and email [L3]; **[BL]** undocumented | the account email; check the next morning's RECEIPT |

The relay credential is M's own, and Q3 forbids reusing streamanator's. The relay must accept submission on 587 or 465. Vultr
blocks only port 25 [V10]. **[BL]** Port Blocking also blocks 25, and 587/465 are undocumented (W7). **[LN]** Mail ports may be
restricted on new accounts (W7).

## 7. Recovery procedures

1. **Restoring production from M.** D-R2-ASSESSMENT §6 and `docs/backup-restore.md` §6.
   1. Choose the newest dump with a RECEIPT and a sidecar.
   2. Re-hash it as root on M.
   3. Copy it to the workstation over [M-ADM] and re-hash it there.
   4. Restore into a new candidate database, reconcile grants, verify, swap.
   5. Re-authorise M's pull key on the restored production (M-12).
2. **Endpoint lost** (VM destroyed, provider outage, account suspended).
   - G0 STOPs, which is the intended default. Production still holds 14 days, and E1 on streamanator keeps pulling if it is still
     configured (that is recovery, not a G0 input).
   - Rebuild M from §2 in the same or a new account. **A new host key or new storage is a revocation trigger**
     (QUALIFY-OFFHOST:266-268): delete the pin in a reviewed commit, move the review tag, and qualify again with a new record.
   - Remove the old M's line from production `arm`'s `authorized_keys` ([P-ADM]).
3. **Pull key compromised** (M's root compromised, or the key copied).
   - In [P-ADM], remove the line at once. The key is read-only through `rrsync -ro`, so production's data and service are not
     altered. **The published dumps are exposed:** they hold `auth_users` e-mail addresses, scrypt password hashes and TOTP
     secrets (`023_auth_submissions.sql`:22-34). Follow the existing guidance: rotate admin TOTP and passwords.
   - Treat M as compromised: destroy it, rebuild with new keys, and qualify again (revocation).
4. **M admin key compromised or lost.**
   - In [CON], empty `afldb-admin`'s `authorized_keys`, generate a new key on [WS] (M-1), and repeat M-8 steps 1–5.
   - If streamanator, or any automated session, could have touched the key, that is a revocation trigger ("a key or password that
     streamanator touched"): delete the pin and qualify again.
5. **Verify key `afldb_verify` compromised.** It is shared with production's verifier role. Follow the R8/QUALIFY revocation:
   replace the key in both roles through each admin path, then re-run `verify-verify-install.sh` on both.
6. **Provider account lost or taken over** (MFA lost, takeover, suspension).
   - Use the provider's recovery (W5).
   - **A takeover is a compromise of M:** revoke the pin, remove M's key from production, and rebuild in a new account with new
     credentials.
   - Keep the emergency backup codes offline (M-2).
7. **Workstation lost.** It is the trust root for production and M alike, as today, and outside Q1–Q5. The keys have
   passphrases, and the paper fingerprints are the reference for rebuilding the trust.

## 8. Independence evidence: what the qualification record holds

From QUALIFY-OFFHOST §4.1, in the template's order. Every item comes **from M's console or admin path, never from streamanator**.

| Q | Evidence | From step |
|---|---|---|
| Q1 | `systemd-detect-virt`, DMI vendor and product, `hostnamectl`; a sentence: "M is a VM on <provider>'s hypervisor; the hypervisor is administered by <provider>; the account <id> was created on <date> from the workstation; its only users are the owner; it has no API key; streamanator never held its credentials"; a screenshot of the account's instance list (M only) and its users and API pages | M-2, M-4 |
| Q2 | `findmnt` and `lsblk` (every mount); `findmnt -T /mnt/ssd/afldb-offhost-prod`; **the provider's storage wording and its W1 answer, verbatim, or "W1 open"**; the observed copy-directory mode (F-B1) | M-0, M-4, M-9, M-15.3 |
| Q3 | `for f in /root/.ssh/authorized_keys /home/*/.ssh/authorized_keys /etc/ssh/afldb-verify/authorized_keys; do ssh-keygen -lf "$f"; done`, each fingerprint with its origin (`afldb-admin`: [WS] M-1; `afldb-verify`: [WS]; root: empty after M-8; `arm`: none); the pull key generated on M (M-10); every password typed at [CON]; the provider default password replaced (M-4) | M-1, M-4, M-8, M-10 |
| Q4 | `sshd -T` key lines; `nft list ruleset`; the provider firewall rules; "streamanator holds no account on M" | M-2, M-7 |
| Q5 | the full R8 owner-check output and `OWNER CHECKS RESULT` line, with group D accepted in writing | M-15.2 |
| Q6 | the `install-verify.sh` and `verify-verify-install.sh` output | M-15.1 |
| Q7 | the §3a `candidate-version` and `candidate-g0` outputs with their exit lines (3, COMPLETE) for the first night | M-15.4 |
| Extras (advice, not Q) | provider ≠ DigitalOcean; Melbourne; MFA methods; backups off; the provider's W2–W9 answers; the restore-verify PASS line; the alarm test the owner confirmed | M-0, M-2, M-11, M-14 |

The second reader checks the record against Q1–Q7 and the diff (record and pin only), as QUALIFY §4.4 requires.

## 9. What was tested on disposable infrastructure, and what was not

`tests/t-dr2-components.sh` ran on streamanator as an unprivileged user, under `/mnt/ssd/afldb-cycle-20261223b/B` only, with
synthetic data only: a private PostgreSQL 16 cluster with three tables, 1,004 rows and the `pg_trgm` extension. It used:

- a user-space sshd on 127.0.0.1:2275 with its own host key, standing in for production's sshd;
- the reviewed `offhost-pull.sh` (`d9544e26…`) and `afldb-offhost-pull-daily.sh` (`fd81ca85…`), byte-identical to `main` and
  CAND-M;
- this directory's `kit/` scripts;
- a fake relay on 127.0.0.1:2276.

Results, exact counts and exit codes: `tests/evidence/` and RETURN.md §4. Cases: sshd and host-key pinning (T01–T03); the
restricted key (T04–T12: no shell, no forwarding, no push, no escape from the rrsync root, `from=` refusal logged, unlisted key and
wrong host key refused); the wrapper end to end (T13–T20, including F-B1 at T16 and pre-placed possession); integrity negatives
(T21–T30); retention and the flood hold (T30–T35); the F-B1 proposal (T36–T37); restore verification and its negatives
(T38–T44); notification and alarm-hook failures (T45–T47); the proposed sender (T48–T55).

**Not tested here** (each needs root, the real provider or production, so it belongs to the owner's qualification):

- root cron dispatch and the CRON journal entry;
- the verifier role and `candidate-g0`;
- the R8 owner checks;
- `runuser` as `afldb-restore` (only the test mode `AFLDB_RV_SELF=1` ran);
- TLS to a real relay (the test relay is plaintext on 127.0.0.1; TLS is required by default, T50);
- **open (review RB L-7):** a production-shaped dump (extensions, role references, the full schema) through
  `pg_restore --exit-on-error --no-owner --no-acl` on a bare cluster. Only the three-table synthetic dump was restored. Rehearse
  once on a DEV-shaped dump in a disposable workspace before `endpoint-restore-verify.sh` is adopted;
- the F-B1 fix itself in this harness. The harness ran the pre-fix bytes `d9544e26…`, where T16 records the finding. The fix is
  proven by the regression case in `tests/deploy-web-unit.test.ts`. On Linux and Node 22 the case passes, and it fails against
  the pre-fix bytes (`validation/README.md`). The DB-free suite gave 14,794 / 0 / 24, exit 0. T36–T37 also prove the fix on a
  scratch copy;
- the provider's console, firewall and storage;
- production's forced command on production itself.
