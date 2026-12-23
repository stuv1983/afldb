# D-R2: provider comparison for the independent off-host endpoint M (ISSUE-351 / ISSUE-352), 23 Dec 2026 (c23b, stream B)

**Research and recommendation only. This is not an owner decision.** Nothing was bought, no account was created, and no provider
was contacted (no form, chat, ticket or email). Sources are the providers' own public pages, and for Vultr and Akamai (Linode)
their public, unauthenticated plan and region APIs. Every source was read on **23 Dec 2026** and is listed in §6 with an id
(`[S1]`, `[V3]`, ...). A claim seen only in a search-engine summary of an official page, because the page itself refused the fetch,
is marked **(search)**. A claim from a non-official page is marked **(unofficial)**. Nothing was confirmed in a provider console.

Starts from `../../cycle-20261223/351/D-R2-ASSESSMENT.md` (accepted): Q1–Q7 are quoted there (§1). The 5 Dec owner decision adds
"local storage **for every mount**". The refinement is Option 2: a new VPS in a new account at a provider other than production's
(DigitalOcean), in an Australian region, Melbourne preferred, local disk only, no attached volume, owner-only MFA, and qualification
unchanged by QUALIFY-OFFHOST §2–§4. That refinement "passes subject to the Q2 condition": the provider must document the plan's disk
as host-local storage, not network block storage. This file tests that condition per provider and does not weaken it.
**"NVMe" or "SSD" is never read as proof of host-local storage** (owner §8). Only an explicit statement about where the disk is,
or that it is not network or replicated storage, counts.

## 0. Answer

1. **Preferred: Vultr, Melbourne (`mel`), Cloud Compute plan `vc2-1c-1gb`.** 1 vCPU, 1 GB RAM, 25 GB SSD, 1 TB transfer, public
   IPv4 assigned at deployment. **US$5.00 a month**, which is **AUD 7.71 ex GST and AUD 8.48 incl. GST** (§4).
   - Vultr is the only provider found whose own documentation **and** own API describe the plan's disk as local. The API gives the
     plan `"storage_type":"local_storage"` and separates it from `block_storage` plans [V1]. The docs say local storage "is directly
     attached to the instance", "is not replicated across a highly available cluster" and cannot be detached [V3].
   - Its documented outbound block is SMTP port 25 only [V10] (search). The pull's outbound SSH to production is not documented
     as blocked.
   - It offers TOTP and WebAuthn (FIDO2) second factors and emergency backup codes [V7] (search for the factor list).
   - Q2 is still **COND**. "Directly attached to the instance" is the strongest wording found, but it does not literally say
     "a disk in the hypervisor host, not network block storage". Written confirmation (§5, W1) is **needed for an unconditional Q2**.
     Without it, Q2 rests on Vultr's published wording and API label only. Whether Vultr's published wording and API label are enough for Q2 without a written "yes" is a backup-independence judgement for the owner, **not made here**. If the owner accepts it, the decision is
     recorded in the qualification record for the second reader. Without that decision, Q2 stays open.
   - Residual points for the owner: Vultr is a US company (residency and CLOUD Act, §3, row X5). It is billed in USD. It
     live-migrates hosts without notice [V4].
2. **Runner-up: BinaryLane, Melbourne (NextDC M2), Standard 1 GB / 20 GB NVMe.** **AUD 4.90 ex GST, AUD 5.39 incl. GST** [S1].
   - It is Australian-owned, keeps data in Australia, says it is not subject to the US CLOUD Act [S6], bills in AUD, and says in
     writing that it holds no platform-level copies and takes no snapshots of servers [S3].
   - But its current official pages say **nothing** about whether the disk is local or network storage. The plan page says only
     "NVME Storage" and "Redundant storage" [S1]. Q2 therefore **needs written confirmation before the plan is chosen** (W1). The
     only explicit statement found is a 2016 customer email reposted on a forum (Ceph moving to direct-attached RAID-10)
     [S15] (unofficial, ten years old); it is not evidence.
   - **New and unreviewed accounts have "Port Blocking", which blocks outbound TCP 22, 25 and 3389.** It cannot be turned off
     until the account review is complete, "typically completed within 24–48 hours on business days" [S8, S12]. M's 03:10 pull is an outbound SSH connection
     to production, so **Q7 cannot even be attempted until the review completes.** With the 24 Dec–4 Jan holidays, that is an
     unbounded schedule risk for 30/31 Dec.
   - Only Google Authenticator (TOTP) is documented as a second factor [S2].
3. **Credible alternate: Akamai Cloud (Linode), Melbourne (`au-mel`), Nanode 1 GB.** US$5.00, which is **AUD 8.48 incl. GST**
   [L1, L8].
   - The docs call the plan disk "local storage built entirely on enterprise-grade SSDs", separate from Block Storage [L4]. They do
     not say it is direct-attached, so this is **COND with written confirmation required** (W1).
   - The maintenance policy is documented best of the three: power-off/on maintenance gets 7 days' notice, and live migration can
     fall back to a reboot [L3].
   - Weaker points: lost-MFA recovery is through support with security questions [L7] (older pages), and new accounts are
     reported to restrict outbound mail ports 25, 465 and 587 [L9] (unofficial). That could affect the alarm relay.
4. **Not recommended:**
   - **AWS Lightsail (Sydney).** Its documentation does not describe the system disk as host-local. It says only that the disk
     "could be impacted" by an instance failure [A2]. No hypervisor or serial console for Lightsail was documented in the pages
     read, so Q2 and the root-console step are not established. It costs AUD 11.87 incl. GST [A1].
   - **OVHcloud (Sydney).** Every official VPS page refused the automated fetch (redirect loop), so it is **not assessable** from
     official text today.
   - **Hetzner** has **no Australian location**. Its six cloud locations are in Germany, Finland, the USA and Singapore [H1].
   - **DigitalOcean** is production's provider, which the refinement excludes (D-R2-ASSESSMENT §3.1, §8).
5. **Which requirements need written provider confirmation:** W1–W9 in §5. **W1 (host-local storage) is the only one that blocks
   Q2.** Its status per provider: BinaryLane required, Linode required, Vultr needed for an unconditional Q2 (without a "yes",
   Q2 for Vultr needs an owner decision on the published wording, not made here). W4 (account review and outbound SSH) is
   the one that blocks the schedule. `PROVIDER-ENQUIRY.md` asks exactly these questions, with a Vultr text and a BinaryLane text.

## 1. Requirements applied (no new requirement, none weakened)

Q1–Q7 are as quoted in D-R2-ASSESSMENT §1.1–§1.3 (QUALIFY-OFFHOST §1 and the 5 Dec decision). The rows marked X are the recommended
extra conditions from the Option 2 refinement. They are graded separately, as D-R2-ASSESSMENT §1.3 requires: they are advice, not Q
criteria. "By procedure" means that the endpoint runbook (`ENDPOINT-RUNBOOK.md`) establishes the requirement on M itself, whatever
the provider, and the provider can neither help nor prevent it.

## 2. Facts per provider (official text read 23 Dec 2026)

| Topic | Vultr | BinaryLane | Akamai (Linode) | AWS Lightsail |
|---|---|---|---|---|
| Australian locations | Melbourne `mel`, Sydney `syd` [V2] | Sydney (NextDC S1), Melbourne (NextDC M2), Brisbane (B2), Perth (P1), Adelaide (A1); also Singapore [S1, S5] | Melbourne `au-mel`, Sydney `ap-southeast`, both `status: ok`, `site_type: core` [L2] | Sydney (ap-southeast-2) [A1] |
| Smallest plan with ≥ 1 GB RAM and ≥ 20 GB disk | `vc2-1c-1gb`: 1 vCPU, 1,024 MB, 25 GB `SSD`, 1,024 GB transfer, available in `mel` and `syd` [V1] | Standard: 1 vCPU, 1 GB, 20 GB "NVME Storage", 1,000 GB transfer, all six locations [S1] | `g6-nanode-1`: 1 vCPU, 1,024 MB, 25,600 MB disk, 1,000 GB transfer [L1] | 1 GB, 2 vCPU, 40 GB SSD, 2 TB transfer (half in Sydney) [A1] |
| List price | US$5.00/month (US$0.007/h). The only regional price override is São Paulo, so Melbourne and Sydney pay list price [V1] | AUD 4.90/month **ex GST**, hourly, post-paid [S1, S10] | US$5.00/month (US$0.0075/h). Overrides only for Jakarta and São Paulo [L1] | US$7/month (IPv4 bundle); no separate Sydney price shown [A1] |
| GST | 10% for customers whose tax location is Australia, since 1 Aug 2018 [V8] (search; the page itself returned 403) | prices are ex GST [S1] | 10% GST for Australia, since 1 Oct 2019 [L8] (search) | 10% GST on Australian accounts (AWS Australia, since 1 Nov 2021) [A3] |
| **Storage: local or network?** | "This storage is directly attached to the instance"; "not replicated across a highly available cluster"; local volumes cannot be detached [V3]; the API classes the plan `local_storage`, and other plans `block_storage` or `local_and_block_storage` [V1] | **Not stated.** "NVME Storage", "Redundant storage" [S1]; the sovereignty page does not describe the storage technology [S6]. (Unofficial, 2016: Ceph moving to direct-attached RAID-10 [S15]) | "local storage is built entirely on enterprise-grade SSDs"; Block Storage volumes "are separate from a Linode's local disks" [L4]; direct attachment not stated | system disk = "your instance's root device … could be impacted" by an instance failure; attached disks "replicated within its Availability Zone" [A2]; the system disk's architecture is not stated |
| IPv4 | a public IPv4 is assigned at deployment unless disabled [V6]; included in the plan price [V1] (the US$2.50 plan family is IPv6-only, per a third-party page; not used) | "IPV4 and IPV6 Connectivity" [S1]; on other families "$2.00 per IPv4 address (1 included)" [S1] | included (standard Linode networking; not separately priced in [L1]) | the US$7 bundle includes a public IPv4 [A1] |
| Account second factor | TOTP apps and FIDO2/WebAuthn keys [V7] (search, from the "What is two-factor authentication" page); add 2FA and emergency backup codes, pages dated 10 Dec 2026 [V7] | Google Authenticator (TOTP) only; enforcement and recovery codes not described [S2]; SMS used at signup and "may also be used at a later date to confirm account ownership" [S13] | TOTP; needs three security questions first; a lost device is recovered through support using those answers [L7] (older Linode pages) | not read today (AWS IAM MFA is outside these pages) |
| Recovery / out-of-band console | "a noVNC terminal in the Vultr Console that provides direct access to an instance" [V5]; boot the SystemRescue ISO from the console [V5 family] (search) | "Rescue Console … NoVNC-based framebuffer stream"; a "Recovery" tab boots the Finnix Recovery CD [S12]; the console needs an mPanel login [S4] | Lish web console in Cloud Manager; for accounts on the new IAM service, SSH Lish is disabled and only web Lish remains [L5, L6] (search) | no hypervisor or serial console in the pages read |
| Provider backups and snapshots | automatic backups +20% of the plan price; snapshots US$0.05/GB-month, manual [V9] (search) | optional automated backups "stored separately from the server in the same data centre", A$0.05/GB per retained backup per month; optional offsite copies in BinaryLane-managed Amazon S3, Sydney; not encrypted at rest; "BinaryLane does not take snapshots of servers"; "There are no other platform-level copies" [S3] | backups add-on US$2/month for this plan [L1] | snapshots US$0.05/GB-month [A1] |
| Maintenance | migrations are "handled automatically using live migration technology", "zero downtime"; no banners or notice in the console [V4] | the SLA excludes "scheduled maintenance" [S6]; live migration and notice are **not documented** | policy "Migrate" or "Power off / power on", per account or per Linode; 7 days' notice for power off/on; 3 hours for live migration; live migration falls back to power off/on when not possible; no email for live migrations; emergency maintenance best-effort [L3] | not read |
| Network restrictions on new accounts | outbound port 25 blocked on all new instances; use 465 or 587 [V10] (search); account limits on instances and spend [V12] (search) | **Port Blocking: outbound TCP 22, 25 and 3389, one switch; cannot be turned off while the account is under review, typically completed within 24–48 hours on business days** [S8, S12] | outbound 25, 465 and 587 restricted on new accounts [L9] (unofficial) | not read |
| Provider firewall | firewall groups with inbound IPv4 **and** IPv6 rules, filtered by source address [V11] (search) | Cloud Firewall, IPv4 only ("It does not provide IPv6 support"), free [S11] | Cloud Firewall listed for both AU regions [L2] | not read |
| Image defaults that touch SSH | the console logs in with a default user password shown in the instance's Overview tab [V5] | `/etc/ssh/sshd_config.d/10-binarylane.conf` sets `PermitRootLogin without-password` and `PasswordAuthentication yes` when deployed with a key; override with a lower-numbered drop-in such as `01-custom.conf` [S7] | not read | not read |
| Ownership and jurisdiction | US company (not stated in the pages read) | "fully Australian-owned and operated"; "hosts services entirely within Australia"; not subject to the US CLOUD Act for that reason (BinaryLane's own claim); the optional offsite backups are in Amazon S3 Sydney, "operated by a U.S. company" [S6] | Akamai, US company | AWS, US company |

**OVHcloud (Sydney)** is not in the table. `https://www.ovhcloud.com/en-au/vps/`, `/en-au/vps/compare/`, `/asia/vps/compare/` and
`docs.ovhcloud.com/.../vps-faq.md` all failed the fetch with "too many redirects". Search summaries say Sydney VPS plans exist,
that additional VPS disks are "triple-replicated on different disks and servers", and that VPS backups are replicated in the same
datacentre [O1] (search). They say nothing about the system disk. **Not assessable**, and not pursued for the 30/31 Dec path.
**Hetzner** lists six cloud locations: Falkenstein, Nuremberg, Helsinki, Ashburn, Hillsboro and Singapore. None is in Australia
(page last changed 2026-12-16) [H1].

## 3. Matrix against Q1–Q7 and the recommended extras

PASS = satisfiable as written. COND = satisfiable only with the stated condition, recorded in the qualification record. FAIL =
not satisfiable. N/A = not assessable from official text. "Proc." = established by the runbook on M, whatever the provider.

| # | Requirement | Vultr `mel` `vc2-1c-1gb` | BinaryLane Melbourne Standard 1 GB | Linode `au-mel` Nanode 1 GB | Lightsail Sydney US$7 | OVHcloud Sydney | Hetzner |
|---|---|---|---|---|---|---|---|
| Q1 | not on streamanator; hypervisor credentials never held by streamanator | PASS, proc.: a new account created from the workstation; record the instance list (M only), the account's users (owner only) and API keys (none, API access off) | PASS, proc.: as Vultr; no API token created (mPanel shows tokens [S12]) | PASS, proc.: no personal access tokens | PASS, proc. | N/A | no AU location |
| Q2 | only local devices for every mount; copy directory on one | **COND**: documented local and not replicated [V1, V3]; no Block Storage attached; W1 needed for an unconditional Q2; without it, Q2 rests on the published wording and needs an owner decision (not made here); `findmnt`/`lsblk` on M plus Vultr's wording in the record | **COND, blocking until W1 is answered**: storage architecture undocumented [S1, S6]; do not choose the plan before written confirmation | **COND, W1 required**: "local storage" [L4] without direct-attach wording | **FAIL as evidenced**: no statement that the system disk is host-local [A2] | N/A | — |
| Q3 | every key and password created on the workstation or on M | PASS, proc., after replacing the provider-shown default password at the console before anything else [V5] (runbook §2 M-4) | PASS, proc.: deploy with the workstation key; override `10-binarylane.conf` with `01-afldb.conf` [S7] | PASS, proc.: the owner types the root password at deploy | PASS, proc. | N/A | — |
| Q4 | no administrative route from streamanator; firewall allows the workstation only | PASS, proc.: firewall group IPv4 and IPv6 [V11] plus host nftables | PASS, proc., **but** the cloud firewall is IPv4-only [S11], so the host firewall must also cover IPv6 (runbook M-7) | PASS, proc.: Cloud Firewall [L2] plus host nftables | PASS, proc. | N/A | — |
| Q5 | local pull account `arm` not root-equivalent; R8 owner checks PASS (group D UNKNOWN) | PASS, proc. (Ubuntu 24.04 image to be confirmed in the deploy screen) | PASS, proc. | PASS, proc. | PASS, proc. | N/A | — |
| Q6 | verifier installed through M's independent admin path (root console first) | PASS: noVNC console [V5] | PASS: Rescue Console (noVNC) and Finnix recovery [S12] | PASS: web Lish [L5] | **not established**: no console documented in the pages read | N/A | — |
| Q7 | scheduled 03:10 pull evidence (root cron dispatch, END rc=0, RECEIVED, RECEIPT, root re-hash) | PASS after the first night; outbound SSH not documented as blocked; production's firewall must admit M (CHECKLIST B7) | **COND**: blocked until the account review completes (outbound 22 is blocked until then [S8]); then PASS after the first night | PASS after the first night | PASS after the first night | N/A | — |
| X1 | provider other than production's (DigitalOcean) | yes | yes | yes | yes | yes | — |
| X2 | Melbourne (a different city from DigitalOcean's only AU region, SYD1) | yes [V2] | yes, NextDC M2 [S1] | yes [L2] | no, Sydney | no, Sydney | — |
| X3 | owner-only MFA on the account | TOTP + WebAuthn + backup codes [V7] | TOTP (Google Authenticator) only [S2]; WebAuthn and the recovery path undocumented (W5) | TOTP; recovery through support with security questions [L7] | (not read) | N/A | — |
| X4 | no provider-held copy unless enabled | backups off by default (an add-on) [V9]; whether any platform copy exists is undocumented (W2) | **documented**: no snapshots, no other platform-level copies [S3] | backups are an add-on [L1]; platform copies undocumented (W2) | (not read) | N/A | — |
| X5 | data stays in Australia, provider under Australian law | data in Melbourne; US company | **Australian-owned**, Australian law [S6] | data in Melbourne; US company | data in Sydney; US company | data in Sydney; French company | — |
| X6 | a maintenance reboot cannot silently cost a 03:10 night | live migration, no notice [V4] (a failed migration's behaviour is undocumented: W3) | undocumented (W3) | 7 days' notice; selectable policy [L3] | (not read) | N/A | — |
| X7 | outbound mail for the alarm relay (port 587, 465 or 2525) | 25 blocked, 465/587 usable [V10] (search) | 25 blocked under Port Blocking; 587/465/2525 not stated [S8] (W7) | 25/465/587 restricted on new accounts [L9] (unofficial) (W7) | (not read) | N/A | — |
| | **Verdict as M** | **preferred; Q2 open until W1 is answered "yes" or the owner decides the published wording suffices (not decided here)** | **PASS subject to W1 (blocking) and the account review; runner-up** | **PASS subject to W1; alternate** | **not recommended** | **not assessable** | **no AU location** |

## 4. Monthly cost (list prices read 23 Dec 2026)

Conversion: **1 USD = AUD 1.5415** (1 / 0.6487 = 1.541545; review RB I-1 corrected an earlier 1.5416, which changes no AUD figure), the inverse of the Reserve Bank of Australia rate of **0.6487 USD per AUD for 23 Dec 2026**
[R1]. GST 10% as each provider states (§2). These figures exclude card foreign-currency fees and exchange movement for the
USD-billed providers. No add-on (backups, snapshots, extra IPv4) is included, because the runbook recommends none.

| Provider and plan | List price | AUD ex GST | **AUD incl. GST** |
|---|---|---|---|
| BinaryLane Standard 1 GB / 20 GB, Melbourne | AUD 4.90 [S1] | 4.90 | **5.39** |
| Vultr `vc2-1c-1gb`, Melbourne | US$5.00 [V1] | 7.71 | **8.48** |
| Akamai (Linode) Nanode 1 GB, Melbourne | US$5.00 [L1] | 7.71 | **8.48** |
| DigitalOcean Basic 1 GB (production's provider; excluded; price from D-R2-ASSESSMENT §5) | US$6.00 | 9.25 | **10.17** |
| AWS Lightsail 1 GB with IPv4, Sydney | US$7.00 [A1] | 10.79 | **11.87** |

Storage need (D-R2-ASSESSMENT §2): about 0.9 GB today at KEEP=30 and 1.8 GB at the planning ceiling, plus the retention-hold
margin, about 10 GB in all. Every plan above has 20 GB or more. Inbound transfer is about 1 GB a month, far below every allowance.

## 5. Requirements that need written provider confirmation

The owner records each answer, verbatim with its date and the sender, in the qualification record for the second reader
(QUALIFY-OFFHOST §4.4). An unanswered question stays an open gap in the record. It is never treated as met.

| # | Question | Q / X | Vultr | BinaryLane | Linode |
|---|---|---|---|---|---|
| W1 | Is the chosen plan's disk physically in the hypervisor host that runs the VM (direct-attached or host RAID), and never network block storage (Ceph, iSCSI, SAN, NFS or similar)? | **Q2** | needed for an unconditional Q2 (published wording only [V3]; without a reply, an owner decision, not made here) | **required: blocks the plan choice** | **required** |
| W2 | With backups and snapshots off, does the provider keep any other copy of the disk (replicas, platform backups, migration leftovers), and where? | X4, confidentiality | ask | documented "no other platform-level copies" [S3]; confirm it still applies | ask |
| W3 | How is maintenance done for this plan: live migration of the local disk, or reboot? With what notice? What happens when a live migration fails? | X6, Q7 risk | ask (live migration documented [V4]) | ask (undocumented) | documented [L3] |
| W4 | For a new account opened on 23–24 Dec: how long does the review or verification take over the holidays, and is any outbound port (in particular TCP 22) blocked until it completes? | Q7, schedule | ask | **ask: Port Blocking blocks outbound 22 until the review [S8]** | ask |
| W5 | Which second factors can protect the account (TOTP, WebAuthn or FIDO2)? Can they be made mandatory? What is the recovery process when the second factor is lost, and can support bypass it? | X3, Q3 in substance | confirm WebAuthn [V7] (search) | ask | ask |
| W6 | Can provider staff, or a panel feature (password reset, console, rescue boot), read or change the VM's disk or credentials? Is any agent installed in the image, and is the initial root password retained anywhere after it is changed? | Q1, Q3 records | ask (the default password is shown in the portal [V5]) | ask | ask |
| W7 | Are outbound TCP 587, 465 and 2525 open for authenticated mail submission to a third-party relay? | X7 (the alarm route) | 465/587 documented [V10] (search) | ask | ask |
| W8 | Do the disk, and any copy under W2, stay in the chosen city and in Australia? | X5 | ask | documented in Australia [S6] | ask |
| W9 | Does the instance's public IPv4 address stay the same for the life of the instance, including across migration, maintenance, stop/start, reinstall and resize? | Q4, Q7 (production's `from=` and firewall rule for M, the pin's `address=`) | ask | ask | ask |

## 6. Sources (all read 23 Dec 2026)

Provider APIs, read by `curl` without credentials at 2026-12-23T06:52Z. The extract committed is
`sources/provider-api-extract-20261223.json`. sha256 of the full responses: Vultr plans `fb6c2238…5d7254`, Vultr regions
`c026b3e5…bfbe1`, Linode types `4d64f91d…faa6`, Linode regions `3b704d96…3730`. The full responses were not committed.

- [V1] https://api.vultr.com/v2/plans?per_page=500 (vc2-1c-1gb: `storage_type` `local_storage`, `disk` 25, `disk_type` `SSD`, `bandwidth` 1024, `monthly_cost` 5, `hourly_cost` 0.007, `locations` include `mel` and `syd`, `location_cost` only `sao`)
- [V2] https://api.vultr.com/v2/regions (`mel` Melbourne AU, `syd` Sydney AU)
- [V3] https://docs.vultr.com/introduction-to-object-block-file-system-and-local-storage (published 2023-02-01, updated 2025-05-02)
- [V4] https://docs.vultr.com/support/products/compute/instances/has-my-vultr-instance-migration-completed (updated 2026-10-26)
- [V5] https://docs.vultr.com/products/compute/instances/cloud-compute/connection/vultr-console (updated 2026-11-04); the SystemRescue ISO route: https://docs.vultr.com/boot-into-single-user-mode-reset-root-password (search)
- [V6] https://docs.vultr.com/products/compute/instances/cloud-compute/networking/ipv4 (updated 2026-11-04)
- [V7] https://docs.vultr.com/platform/general/authentication/two-factor-authentication (articles dated 10 Dec 2026); factor list: https://docs.vultr.com/support/platform/authentication/what-is-two-factor-authentication (search)
- [V8] https://www.vultr.com/resources/faq/taxes/australia/ (HTTP 403 to the fetch; search)
- [V9] https://docs.vultr.com/support/platform/billing/how-much-does-it-cost-to-enable-automatic-backups ; https://docs.vultr.com/support/platform/billing/does-vultr-charge-for-stored-snapshots (search)
- [V10] https://docs.vultr.com/support/products/compute/instances/why-is-smtp-blocked (search)
- [V11] https://docs.vultr.com/products/network/firewall-groups/management/rules (search)
- [V12] https://docs.vultr.com/platform/billing/manage-account-limits (search)
- https://www.vultr.com/pricing/ returned HTTP 403, so prices come from [V1]
- [S1] https://www.binarylane.com.au/vps-hosting
- [S2] https://support.binarylane.com.au/support/solutions/articles/1000199372-two-factor-authentication (modified 27 Oct 2026)
- [S3] https://support.binarylane.com.au/support/solutions/articles/11000033794-automated-backups (modified 27 Oct 2026)
- [S4] https://support.binarylane.com.au/support/solutions/articles/11000050530-why-isn-t-the-rescue-console-working- (modified 19 Nov 2019)
- [S5] https://support.binarylane.com.au/support/solutions/articles/1000015172-what-are-the-main-features-of-binarylane-
- [S6] https://support.binarylane.com.au/support/solutions/articles/11000134539-sovereign-australian-cloud-servers (modified 27 Oct 2026)
- [S7] https://support.binarylane.com.au/support/solutions/articles/11000135607-why-your-ssh-hardening-changes-aren-t-working-on-binarylane (modified 27 Oct 2026)
- [S8] https://support.binarylane.com.au/support/solutions/articles/11000061067-outbound-emails-don-t-work (modified 10 Nov 2026)
- [S9] https://support.binarylane.com.au/support/solutions/articles/1000015173-how-long-does-it-take-to-get-a-vps-after-ordering- (modified 3 Mar 2014: "Only a few minutes")
- [S10] https://support.binarylane.com.au/support/solutions/articles/1000015175-how-will-i-be-billed- (modified 27 Oct 2026)
- [S11] https://support.binarylane.com.au/support/solutions/articles/11000033088 (Cloud Firewall; modified 25 Nov 2026)
- [S12] https://support.binarylane.com.au/support/solutions/articles/11000131168-how-to-use-binarylane-s-mpanel (modified 30 Nov 2026)
- [S13] https://support.binarylane.com.au/support/solutions/articles/1000191825-sms-validation (modified 27 Oct 2026)
- [S14] https://support.binarylane.com.au/support/solutions/articles/11000059784-how-to-clone-or-transfer-a-server-to-another-account (modified 20 Oct 2026). A server's backup can be restored into another account from a download link that is valid for 48 hours, so account separation also depends on who holds the source account (runbook §1 and §7 item 6).
- [S15] (unofficial) https://vpsboard.com/goto/post?id=108400 (a reposted 2016 BinaryLane customer email; historical only)
- [L1] https://api.linode.com/v4/linode/types (g6-nanode-1)
- [L2] https://api.linode.com/v4/regions (`au-mel`, `ap-southeast`)
- [L3] https://techdocs.akamai.com/cloud-computing/docs/host-maintenance-policy (dated 30 Oct 2026)
- [L4] https://techdocs.akamai.com/cloud-computing/docs/manage-disks-on-a-compute-instance (updated 15 Dec 2026)
- [L5] https://techdocs.akamai.com/cloud-computing/docs/access-your-system-console-using-lish (search)
- [L6] https://techdocs.akamai.com/cloud-computing/changelog/mar-31-2026-iam-cm-ga (search)
- [L7] https://www.linode.com/docs/linode-manager-security (search; older Linode pages)
- [L8] https://techdocs.akamai.com/cloud-computing/docs/tax-information (search)
- [L9] (unofficial) https://www.akamai.com/community/questions/19082/i-just-created-my-first-linode-and-i-cant-send-emails-why-mailing-ports-25-465-a (search)
- [A1] https://aws.amazon.com/lightsail/pricing/
- [A2] https://docs.aws.amazon.com/en_us/lightsail/latest/userguide/amazon-lightsail-faq-block-storage.html
- [A3] https://aws.amazon.com/tax-help/australia/
- [O1] https://www.ovhcloud.com/en-au/vps/vps-storage/ (search; every OVHcloud fetch failed with a redirect loop)
- [H1] https://docs.hetzner.com/cloud/general/locations/ (last change 2026-12-16)
- [D1] https://docs.digitalocean.com/platform/billing/taxes/aus/ (last verified 1 May 2024)
- [R1] https://www.rba.gov.au/statistics/frequency/exchange-rates.html (AUD/USD 0.6487 for 23 Dec 2026)

**Limits.**
- Every statement here is the provider's own published claim. None was confirmed in a console or by the provider.
- Search-only items are marked.
- Activation time, the account review over the holidays, and the storage behind each virtual disk are **unverified** for every
  provider.
- The comparison covers only the plans named. A provider's other plan families can differ: Vultr's API lists `block_storage` and
  `local_and_block_storage` plans too [V1]. The plan chosen must be the one named.
