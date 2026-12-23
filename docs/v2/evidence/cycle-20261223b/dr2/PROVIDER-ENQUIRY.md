# D-R2: provider enquiry for the owner to send (c23b, stream B, 23 Dec 2026)

**For the owner to send, if they choose to. Claude has sent nothing and contacted no provider.** Each text asks exactly the
questions that `PROVIDER-COMPARISON.md` §5 (W1–W9) lists as needing written confirmation, and nothing else. Send it as a
**pre-sales question** from the owner's own email address, through the provider's public pre-sales or contact route. It names no
project, host, address or customer data. Keep the reply, with its date and the sender, for the qualification record
(QUALIFY-OFFHOST §4 step 1; the second reader checks it under §4.4).

How to read the answers:
- **Q2 is met only by an explicit "yes" to question 1** ("the disk is in the host; never network block storage"). A reply that
  says only "NVMe", "SSD", "local NVMe" or "redundant", or that does not answer, leaves Q2 **open**. Record it as a gap. Do not
  treat it as met.
- **For Vultr, if no explicit "yes" arrives,** Q2 rests on Vultr's published wording and API label alone. Whether Vultr's published wording and API label are enough for Q2 without a written "yes" is a backup-independence judgement for the owner, **not made here**. If the
  owner accepts that wording, the decision is recorded in the qualification record as a gap, for the second reader. Without that
  decision, Q2 stays open and M is not qualified.
- A "no" to question 1 means that provider fails Q2 for that plan. Choose another provider or plan.
- Questions 2–9 do not decide Q2. They go into the record as the provider's statements, and question 4 decides the schedule.

---

## A. Preferred: Vultr (send this one first)

Subject: Pre-sales: storage, maintenance and account questions for a Cloud Compute instance in Melbourne

> Hello,
>
> I am planning to deploy one small Cloud Compute instance, plan vc2-1c-1gb (1 vCPU, 1 GB, 25 GB SSD), in your Melbourne
> location, as a backup server. Before I order, I need written answers to the following, because I must record them:
>
> 1. Is this plan's 25 GB disk physically located in the hypervisor host that runs the instance (direct-attached, or RAID inside
>    that host), and never network-attached or distributed block storage (for example Ceph, iSCSI, a SAN or NFS)? Your
>    documentation says local storage is "directly attached to the instance" and "not replicated across a highly available
>    cluster". Please confirm that this applies to vc2-1c-1gb in Melbourne.
> 2. With automatic backups and snapshots turned off, do you keep any other copy of the instance's disk (replicas, platform
>    backups, or copies left after a migration)? If so, where, and for how long?
> 3. How is host maintenance carried out for this plan? Is the local disk live-migrated? How much notice is given before any
>    maintenance that needs a reboot? What happens if a live migration cannot complete?
> 4. If I open a new account on 24 December, how long does any account verification or review usually take over the
>    Christmas–New Year period? Until it completes, is any outbound port blocked other than TCP 25, in particular outbound TCP 22
>    (SSH)?
> 5. Can WebAuthn/FIDO2 security keys and TOTP both be used as second factors on the account, and can a second factor be made
>    mandatory for every login? If the second factor is lost, what is the recovery process, and can support remove it without it?
> 6. Can your staff, or any control-panel feature (password reset, console, rescue boot), read or change the instance's disk or
>    its credentials? Is any agent installed in the standard Ubuntu 24.04 image? After I change the default root password shown in
>    the portal, is the original password kept anywhere?
> 7. Are outbound TCP ports 587, 465 and 2525 open for authenticated mail submission to an external mail relay?
> 8. Do the instance's disk, and any copy under question 2, stay in Melbourne and in Australia?
> 9. Does the instance's public IPv4 address stay the same for the life of the instance, including across live migration,
>    host maintenance, stop/start, reinstall and resize?
>
> Thank you.

## B. Runner-up: BinaryLane (send if Vultr's answer to question 1 is not an explicit yes, or if the owner prefers an Australian provider)

Subject: Pre-sales: storage and new-account questions for a Standard VPS in Melbourne

> Hello,
>
> I am planning to deploy one Standard VPS (1 vCPU, 1 GB, 20 GB NVMe) in your Melbourne (NextDC M2) location, as a backup
> server. Before I order, I need written answers to the following, because I must record them:
>
> 1. Is the Standard plan's 20 GB NVMe disk physically located in the hypervisor host that runs the VPS (direct-attached, or
>    RAID inside that host), and never network-attached or distributed block storage (for example Ceph, iSCSI, a SAN or NFS)? Your
>    VPS page says "Redundant storage": what does that mean for this plan?
> 2. Your Automated Backups article says "There are no other platform-level copies" and that you do not take snapshots of servers.
>    Does that still apply when automated backups are off, including copies left after a migration?
> 3. How is host maintenance carried out for this plan? Is the disk live-migrated? How much notice is given before any maintenance
>    that needs a reboot? What happens if a live migration cannot complete?
> 4. Port Blocking blocks outbound TCP 22, 25 and 3389 until a new account's review completes. If I open an account on 24 December,
>    how long will the review take over the Christmas–New Year period? Is there any way to have outbound TCP 22 allowed for one
>    server before the review completes?
> 5. Is Google Authenticator (TOTP) the only second factor, or can a WebAuthn/FIDO2 security key be used? Can a second factor be
>    made mandatory? If it is lost, what is the recovery process, and can support remove it without it?
> 6. Can your staff, or any mPanel feature (password reset, rescue console, recovery boot), read or change the server's disk or its
>    credentials? Is any agent installed in the standard Ubuntu 24.04 image?
> 7. After Port Blocking is turned off, are outbound TCP 587, 465 and 2525 open for authenticated mail submission to an external
>    mail relay?
> 8. Does the server's disk, and any copy under question 2, stay in Melbourne?
> 9. Does the server's public IPv4 address stay the same for the life of the server, including across migration, host
>    maintenance, power off/on, reinstall and resize?
>
> Thank you.

## C. Alternate: Akamai Cloud (Linode), only if neither A nor B gives an explicit yes to question 1

Use text A. Replace the first paragraph with "one Shared CPU Nanode 1 GB (1 vCPU, 1 GB, 25 GB) in your Melbourne (au-mel)
region". Replace question 1's quotation with: Your documentation calls the plan disk "local storage built entirely on
enterprise-grade SSDs", separate from Block Storage: is it physically in the host that runs the Linode? Keep questions 2–9 as
written. Question 3 is already answered by the published maintenance policy, so it can ask only what happens after a failed live
migration.

## What not to send

No host name, IP address, account identifier, production detail, dump content or credential. No question about production's
provider. The runbook's first step (`ENDPOINT-RUNBOOK.md` §2 M-0) records whatever has arrived by the time of qualification,
and any gap stays visible in the record. The timing still matters for Q2: if no "yes" to question 1 has arrived by 30/31 Dec,
qualifying M on Vultr needs the owner decision described above, which is not made here. For BinaryLane or Linode, there is no
qualification without that "yes".
