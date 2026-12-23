# Runbook B: the alternative qualifying endpoint M (Akamai Cloud / Linode `g6-nanode-1`, Melbourne `au-mel`) (c24, stream K, 24 Dec 2026)

**Status: PREPARED, NOT EXECUTED.** It is an alternative to [runbook A](RUNBOOK-A-PREFERRED.md), for when the owner does not
choose Vultr or a Vultr account cannot be opened. **It can qualify only after a written "yes" to W1** (the plan's disk is in
the host that runs the VM and is never network block storage). Akamai's published text does not say that outright
([PROVIDER-RECHECK](PROVIDER-RECHECK.md) §0 item 4). The owner runs every step. Claude holds no credential of M. QUALIFY-OFFHOST
§1–§4 is the authority.

**Structure.** Runbook A §2–§13 applies **unchanged** to this endpoint: package versions, disk sizing, identities, credentials,
SSH, acquisition, retention, integrity, restore testing, the L-6 alerts, receipts and recovery, built on the c23b
[ENDPOINT-RUNBOOK](../../cycle-20261223b/dr2/ENDPOINT-RUNBOOK.md) M-steps. This file gives only what differs at Akamai. §12
gives BinaryLane's differences, the third choice.

## 1. Target

| Item | Value | Source |
|---|---|---|
| Provider | Akamai Cloud (Linode), a new account | not DigitalOcean (X1) |
| Plan | Shared CPU **Nanode 1 GB, `g6-nanode-1`**: 1 vCPU, 1 GB, 25,600 MB local disk, US$5.00 a month (AUD 8.48 incl. GST) | [L1] public API, re-read 24 Dec; byte-identical to 23 Dec |
| Region | Melbourne, **`au-mel`** (status ok; Cloud Firewall and Disk Encryption listed) | [L2] |
| Image | Ubuntu 24.04 LTS | runbook A §2 |
| Extras | **Backups add-on off**, no Block Storage volume, no VLAN or VPC interface, Disk Encryption **on** (the default [L10]) | Q2; X4 |

## 2. Storage evidence and the W1 gate (Q2)

Published wording, all read on 24 Dec:
- "This local storage is built entirely on enterprise-grade SSDs" and Block Storage volumes "are separate from a Linode's local
  disks" [L4].
- "During migration, a new disk is created on the destination host … The new disk is encrypted if the destination host has
  disk encryption enabled" [L10].

That points to per-host disks but does not exclude network storage. **Hence W1 is required before the plan is chosen.**
Send the PROVIDER-ENQUIRY Linode variant (questions 1–9), add a citation of [L10] to question 1, and record the reply
verbatim. **No reply, no plan choice.** Unlike Vultr, there is no published statement for an owner decision to rest on.

**In-guest record (M-4).** Linode deploys **two disks** from the plan's local storage: "a large primary disk … There's also a
much smaller swap disk" [L4]. `lsblk` therefore shows `sda` (the root filesystem) and `sdb` (swap, about 512 MB). Both are
expected and both are part of the plan. Record both. The M-4 STOP rule becomes "anything other than `sda`, `sdb`, their
partitions and a cloud-init seed". Any extra `sdc` or larger means a Block Storage volume is attached: **STOP**.

## 3. Account and access ([PC], replaces ENDPOINT-RUNBOOK M-2)

1. Create a new account with the owner's email.
   - Set up TOTP two-factor authentication. Akamai requires security questions first [L7]; record that they exist, not the
     answers.
   - Add no users.
   - Create **no personal access token** and no OAuth app.
   - Note that a lost second factor is recovered through support using the security questions [L7]. Keep the answers offline,
     as the recovery path is a provider path (W5).
2. Add `afldb_m_admin.pub` as an SSH key (strip CR first).
3. Create a **Cloud Firewall** `afldb-m`:
   - inbound: accept TCP 22 from `<workstation IPv4>/32` (and IPv6 only if it is stable), default policy DROP;
   - outbound: ACCEPT.

   The host nftables of ENDPOINT-RUNBOOK M-7 stays, so there are two layers.
4. **Host maintenance policy** (Linode settings, per account or per Linode [L3]): keep **"Migrate"**, which is live migration.
   It falls back to power off/on when it cannot migrate, and power off/on gives 7 days' notice.
   - Record the policy.
   - Any maintenance email goes to the owner; check the next morning's `RECEIPT-CHECK` line (runbook A §11).
   - A failed migration night is caught by the receipt check.
5. Record the account creation date, the 2FA state, no tokens, no other users, and the firewall rules.

## 4. Deploy ([PC], replaces ENDPOINT-RUNBOOK M-3)

Choose:
- region Melbourne (`au-mel`), image Ubuntu 24.04 LTS, plan Shared CPU Nanode 1 GB;
- label `afldb-offhost-1`;
- **root password typed by the owner in the deploy form** (it is the console password; Q3: typed, never shown by the provider);
- SSH key `afldb-m-admin`;
- firewall `afldb-m`;
- Backups off; Disk Encryption on; no VLAN, VPC or Block Storage.

Write down `M_ADDR` (public IPv4).

## 5. Console ([CON] = web Lish)

M's console is **Lish in Cloud Manager**. For accounts on the new IAM service, SSH Lish is disabled and only web Lish remains
[L5, L6]. Every [CON] step of ENDPOINT-RUNBOOK uses it.
- M-4 starts with `passwd root` only if the deploy-form password should be changed. It was typed by the owner, so this is
  optional, unlike Vultr.
- The rest of M-4 (paper host key, `systemd-detect-virt`, DMI, `findmnt`, `lsblk`) is unchanged. Apply §2's two-disk rule.

## 6. Network and mail (W7)

- **Outbound SSH to production** is not documented as blocked. The first night proves it.
- **Outbound mail:** new accounts are reported to restrict 25, 465 and 587 [L9] (unofficial). If ENDPOINT-RUNBOOK M-11 step 4
  (the alarm test email) fails on 587 and 465:
  - try the relay's 2525 if it offers one (`AFLDB_SMTP_PORT=2525` with STARTTLS; the sender requires TLS);
  - otherwise the owner asks Akamai support to lift the restriction (provider contact: an owner action).

  **Without a working alarm route M cannot be adopted.** The alarm hook is part of the reviewed design (QUALIFY-OFFHOST §3).

## 7. What does not change

Runbook A §2 (packages), §3 (sizing: 25 GB disk, including the 512 MB swap disk, and 1 GB RAM; the phase-C measurement
applies), and §4–§13 apply verbatim. That covers the identities, credentials, M-7 sshd drop-in and nftables, M-8 admin, M-9
copy directory, M-10 pull key, M-11 bytes from `MREV`, M-12 production key line and B7, M-13 crontab, the revised M-14 root
crontab with the receipt check, M-15 qualification, and recovery.

## 8. Qualification receipts (in addition to runbook A §12)

| Q | Receipt |
|---|---|
| Q1 | `systemd-detect-virt` (`kvm`); "M is a VM on Akamai's hypervisor; the account <id> was created on <date> from the workstation; its only user is the owner; it has no personal access token or OAuth app"; screenshots of Linodes (M only), Users and Tokens |
| Q2 | the W1 reply verbatim (required); [L4] and [L10] with URLs and read dates; `lsblk` showing `sda` and `sdb` only; no volume in the Volumes list |
| Q6 | the Lish session used for M-4/M-15 (date and time) |

## 9. Recovery

Runbook A §13 and ENDPOINT-RUNBOOK §7 apply. Akamai-specific points:
- **Account lost or taken over:** a lost second factor goes through support with the security questions [L7]. Treat any
  takeover as a compromise of M: revoke the pin and remove M's key line on production.
- **Rescue mode** [L10, Rescue] is a provider route into the disks. It is Q1's accepted provider access, as at Vultr.

## 10. Exact remaining owner actions, in order

1. OD-1 / D-R2: choose this endpoint instead of runbook A (a purchase decision; nothing is bought until then).
2. **Send the Linode enquiry** (PROVIDER-ENQUIRY, Linode variant, questions 1–9, with the [L10] citation). Wait for a written
   reply. **W1 "yes" is required.** A "no", or no reply, ends this path.
3. Adopt or decline the kit, merge, and fix `MREV` (runbook A §15 step 3).
4. Create M's new relay credential, ideally one that offers port 2525 (§6).
5. Build M: §3–§5, then ENDPOINT-RUNBOOK M-4 to M-11, with runbook A §2–§11.
6. The production sitting: OWNER-PROCEDURE Phases 0–3, M-12 and B7.
7. M-13 and the revised M-14. The first 03:10 night, then M-15 and runbook A §15 steps 8–10.

## 11. Sources

[L1]–[L10] as in PROVIDER-RECHECK §2 and c23b PROVIDER-COMPARISON §6.

## 12. Third choice: BinaryLane Standard 1 GB, Melbourne (NextDC M2): its differences

Use it only if the owner prefers an Australian-owned provider (X5), and only after **both** gates below have cleared.

1. **W1 blocks the plan choice.** Nothing in BinaryLane's current official pages says where the disk is (re-read 24 Dec:
   "NVME Storage", "Redundant storage" [S1]; migration time "depends mostly on the size of the server's storage" [S16]). The
   2016 forum email [S15] is not evidence. Send PROVIDER-ENQUIRY's BinaryLane text first.
2. **Port Blocking.** Outbound TCP 22, 25 and 3389 stay blocked "until the account review is complete, typically completed
   within 24–48 hours on business days" [S8, S12]. M's 03:10 pull is outbound 22, so **no qualifying night is possible before
   the review completes.** Business days after 24 Dec 2026 are Tue 29, Wed 30 and Thu 31 Dec, then Mon 4 Jan. 25 Dec and
   Mon 28 Dec (the Boxing Day substitute) are holidays.
3. **sshd:** BinaryLane's `/etc/ssh/sshd_config.d/10-binarylane.conf` sets `PermitRootLogin without-password` and
   `PasswordAuthentication yes`. ENDPOINT-RUNBOOK M-7's `01-afldb.conf` wins because it is read first; check it with
   `sshd -T` [S7].
4. **Firewall:** the Cloud Firewall is IPv4-only [S11], so host nftables alone closes IPv6 (M-7 as written does).
5. **Second factor:** TOTP (Google Authenticator) only [S2]. No API token is created [S12].
6. **Console:** the mPanel Rescue Console (noVNC) and Finnix recovery [S12].
7. **Backups:** leave automated backups off. A server backup can be restored into another account from a 48-hour download
   link [S14]. BinaryLane says it keeps no other platform copies [S3]; W2 asks it to confirm.
8. **Mail:** Port Blocking also blocks 25. Whether 587, 465 and 2525 are open is W7; test them at M-11 step 4.
9. Cost AUD 5.39 a month incl. GST; disk 20 GB NVMe. Runbook A §3 needs at least 20 GB: it fits, with less headroom (watch the
   80 % alarm).
