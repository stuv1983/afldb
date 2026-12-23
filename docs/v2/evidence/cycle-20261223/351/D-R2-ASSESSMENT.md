# D-R2: independent assessment of the off-host endpoint options (ISSUE-351), 23 Dec 2026

Stream R, cycle 23 Dec 2026. **Analysis only.** No host was contacted for this document (not production, not streamanator, not
HomePi). Nothing was provisioned, purchased, registered or configured. No verifier, bundle, pin or packet byte changed. Prices are
public prices read on **23 Dec 2026** (BinaryLane and DigitalOcean from the providers' pages; Vultr and the AWS S3 rate from third-party listings, §5); they are estimates for the owner, not quotes.

Builds on (does not repeat): `../../overnight-20261222/351/D-R2-OPTIONS.md` (streamanator facts F1–F8, controls C1–C9, Options 1,
2 and 3A, owner-operated steps §7), `SCHEDULE.md` §3.1 (the one cut-off table) and review RA (ACCEPT). Option numbers in this file
are the five the cycle brief names (§3); they are not the overnight pack's numbering. Owner planning targets (not approvals):
release **Wed 30 Dec 2026 19:30 AEDT**, fallback **Thu 31 Dec 2026**, subject to all gates.

## 0. Answer

1. **Only a host that the owner administers, with root, can be the G0 endpoint.** QUALIFY-OFFHOST makes the endpoint M a machine
   that runs the off-host verifier as root, takes a root-cron 03:10 pull into a local directory, keeps a persistent root journal
   and passes the R8 owner checks (Q5–Q7, §3). Of the five kinds assessed, **only a new VPS (assessed options 1 and 2)** can meet
   Q1–Q5 as written. Immutable object storage (option 3) and a restricted storage endpoint (option 4) **fail as the endpoint by
   construction**: they have no root, no cron, no journal and no place for the verifier, so Q5–Q7 cannot be established. They are
   not alternatives to M. They are possible *additions* to M. No existing separate physical host (option 5) can be attested
   from the records.
2. **Recommendation: confirm the overnight Option 2, made more precise.** Use a new VPS in a **new account at a provider other than
   production's (DigitalOcean)**, in an Australian region (Melbourne preferred, §4). Give it local disk only, attach no volume,
   protect the account with MFA held only by the owner, and qualify it unchanged by QUALIFY-OFFHOST §2–§4. **It passes subject to the
   Q2 condition:** the provider must document the plan's disk as host-local storage, not network block storage. In-guest `findmnt`
   and `lsblk` cannot tell the two apart, and this is **unverified for BinaryLane and Vultr** (§9). Estimated cost: **about AUD
   5.39 to 8.53 a month including GST** at BinaryLane or Vultr (§5; DigitalOcean, production's provider, would be about AUD 10.23
   including GST). **Do not add** an immutable object-storage copy to the 30/31 Dec path. Add it **after row N closes**
   (D+1), as an ISSUE-352 recovery improvement outside Q1–Q5: S3 Object Lock in compliance mode, in Sydney or Melbourne, written
   from M with put-only credentials, for under AUD 0.20 a month at today's sizes (§5). I do not recommend option 4 or option 5.
3. **Timeline.** Nothing in the endpoint choice makes Wed 30 more achievable than the overnight pack said. Wed 30 is achievable
   **only with zero slips**. The owner opens the provider account today (Wed 23), installs M's verifier role by Sat 26, and
   completes production Phases 0–3 (with the E1 switch) and M's pull install by **Sat 26 evening**. The last date for Thu 31 is
   **Mon 28 evening** (§7). New account activation is the one new external risk this option adds. It is unverified for every
   provider named here, so the account should be opened today.

## 1. The requirements, quoted exactly

### 1.1 QUALIFY-OFFHOST §1 (authoritative)

Source: `docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r9-20261128/offhost/QUALIFY-OFFHOST.md`:51-64 (identical at
`main` `8aaf8be0` and CAND-M `3439bb3f`: the r9 directory is tree `7ec9997f` at both), verbatim:

> ## 1. What "qualified" means
>
> An endpoint **M** is qualified only when all of the following hold. The owner writes the evidence for each into one qualification
> record (§4).
>
> | # | Requirement | How to establish it | Record |
> |---|---|---|---|
> | Q1 | M is **not a VM or container on streamanator**, and does not run on a hypervisor that streamanator or its `arm` administers | M is a physical machine, or a VM on a hypervisor whose admin accounts and API credentials streamanator never held. On M's own console: `systemd-detect-virt`, `cat /sys/class/dmi/id/sys_vendor /sys/class/dmi/id/product_name`, `hostnamectl`. On the hypervisor (if any), from its own admin login: the VM list and the list of admin accounts and API tokens | output, and a sentence naming who administers the hypervisor |
> | Q2 | M's **storage** is not storage streamanator mounts, exports or administers | On M: `findmnt -o SOURCE,TARGET,FSTYPE,OPTIONS` and `lsblk -o NAME,TYPE,SIZE,MODEL,SERIAL` show only local devices (no NFS, SMB, iSCSI, Ceph or other network block or file storage). The copy directory `/mnt/ssd/afldb-offhost-prod` is on one of those local devices | output |
> | Q3 | M's **administration** uses credentials streamanator's `arm` never held | Every key in every `authorized_keys` on M (root, the admin account, the pull account, `afldb-verify`) was generated on the owner's workstation or on M itself. Every password was typed at M's console or set over the admin path, never stored on streamanator. M's root and admin keys appear nowhere under streamanator's `/home/arm`. On M as root: `for f in /root/.ssh/authorized_keys /home/*/.ssh/authorized_keys /etc/ssh/afldb-verify/authorized_keys; do ssh-keygen -lf "$f"; done` | each fingerprint with its origin |
> | Q4 | streamanator has **no administrative route into M** | M's sshd accepts no key whose private half is on streamanator. If M's firewall can restrict SSH sources, it allows the workstation only. streamanator holds no account on M | M's `sshd -T` key lines and firewall rules |
> | Q5 | M's **local pull account is not root-equivalent** | The pull account is a local account named `arm` (§3 says why), with its own password and keys. Run the R8 owner checks on M **as root from M's console or admin path**, with that local `arm` in the role of production's `arm` (R8 OWNER-PROCEDURE Phase 2, the same script, the same `env -i` command line, `--admin <M's admin account> --admin-fp <its fingerprint>`). Expected: every check PASS except group D (PostgreSQL), which reports UNKNOWN (D0 and D4 at least) because M runs no PostgreSQL and its `arm` has no `.env`. The owner records each group-D id as not applicable in writing. Any other FAIL or UNKNOWN, in particular B1/B2/B3 (sudo) or C1 (`docker`, `lxd`, `incus`, `libvirt`, `disk`, `shadow`), blocks qualification | the full output and the `OWNER CHECKS RESULT` line |
> | Q6 | The verifier role on M was **installed through M's independent admin path** | §2 | the install and check output |
> | Q7 | A **scheduled 03:10 pull** has run on M and produced the evidence the wrapper requires | §3, after at least one night | the `g0` output for that night |

QUALIFY-OFFHOST:86-88, verbatim:

> Q1 to Q5 are what makes M independent of streamanator's `arm`. The wrapper cannot check them. It checks only that the pin exists,
> is well formed, is not streamanator, carries a host key the owner's `known_hosts` holds, and points at a record whose sha256 it
> re-computes. **The record is what establishes independence**, so it needs a second reader (§4.4).

The fixed copy directory (QUALIFY-OFFHOST:122, §3), verbatim:

> | copy directory | `/mnt/ssd/afldb-offhost-prod`, owner `arm`, mode 0700, on M's local storage (Q2) |

Revocation (QUALIFY-OFFHOST:266-268), verbatim:

> **Revocation.** Delete the pin (and commit) when any of Q1–Q5 stops holding: a new hypervisor or storage, a new admin, a key or
> password that streamanator touched, the pull account gaining a privileged group, or a changed host key. G0 then STOPs again. To
> re-qualify, follow §1–§4 again with a new record.

### 1.2 The owner's 5 Dec 2026 decision (binding; it adds "for any mount")

Source: `docs/v2/evidence/open-issues-pass-20261205/README.md`:34 and :61-71, verbatim:

> | 351 endpoint | Defer nomination. The record identifies no eligible machine. Nominate a specific host once you can attest to Q1–Q5, including independent administration and local storage for every mount. |

> **Decision for the owner.** Nominate one machine M, by host name and address, as ISSUE-351's off-host endpoint, attesting that M:
>
> - **Q1:** is physical, or a VM on a hypervisor whose admin accounts and API credentials streamanator never held;
> - **Q2:** uses no storage that streamanator mounts, exports or administers: `findmnt` and `lsblk` on M show only local devices
>   (no NFS, SMB, iSCSI, Ceph or other network block or file storage, for any mount, not just the copy directory), and
>   `/mnt/ssd/afldb-offhost-prod` is on one of those local devices (QUALIFY-OFFHOST §1 Q2);
> - **Q3:** is administered only with keys and passwords created on the owner's workstation or on M, none ever held by streamanator's `arm`;
> - **Q4:** gives streamanator no administrative route in and no account;
> - **Q5:** can host a non-privileged local pull account `arm` that passes the R8 owner checks (group D accepted as not applicable);
> - is reachable at a root console;
> - runs Debian or Ubuntu cron with `/usr/bin/python3.12`, set to the `Australia/Melbourne` time zone.

The owner packet adds the kinds that can qualify (`docs/v2/evidence/owner-packet-20261208/README.md`:52-54): "(a) a small physical
machine on the owner's network, administered only from the workstation, which is not HomePi and uses no storage that streamanator
mounts; (b) a VPS in a cloud account whose credentials streamanator never held, with local disk only."

### 1.3 How this file reads them (no weakening)

- Q1–Q5 are tested **on M** and for **every mount** (5 Dec). Q6 and Q7 are part of "qualified" too. An option that cannot host
  Q5–Q7 is not an endpoint, however strong its storage is.
- "Local devices" in Q2 is what `findmnt`/`lsblk` show on M. The owner's own kind (b) treats a VPS's virtual disk as "local disk
  only". This file keeps that reading and does not widen it. A provider **block volume** attached to M (network block storage),
  or any object store **mounted** on M (s3fs, rclone mount), fails Q2. M therefore gets no attached volume, and no network mount
  of any kind.
- "Separate provider account" and "different provider" are **not** Q1–Q5 criteria. They are recommended extra conditions (as in
  overnight D-R2-OPTIONS §5.2). The matrix grades them separately, so a reader can see what is required and what is advice.

## 2. Storage required (derived from the recorded evidence)

**Dump sizes recorded** (production custom-format `pg_dump`):

| Date | Dump | Bytes | Source |
|---|---|---|---|
| 14 Sep 2026 | `afldb_prod-20260914-152441.dump` | 23,903,094 | `docs/v2/evidence/host-prerequisites/inspect-20261029T001446Z.log`:172 |
| 31 Oct 2026 | `afldb_prod-20261031-082655.dump` | 29,781,936 | `docs/v2/production-execution-record-2026-10-31.md`:46 |
| 22 Nov 2026 | `afldb_prod-20261122-025248.dump` | 30,023,963 | `docs/v2/evidence/backlog-20261121/R0-SITTING-20261122.md`:18 |
| 22 Dec 2026 | `afldb_prod-20261222-022645.dump` | 30,049,047 | `docs/v2/evidence/release-18a018d6-successor-20261201/evidence/m119/candm-m119-2-run.txt`:8 |

**Growth:**
- 14 Sep to 22 Dec: 30,049,047 − 23,903,094 = 6,145,953 B over 99 days = **62,080 B/day**, which is ≈ 22.7 MB a year. This is the
  highest rate observed. It includes the V2 data work in Sep–Oct.
- 31 Oct to 22 Dec: 267,111 B / 52 days = 5,137 B/day. 22 Nov to 22 Dec: 25,084 B / 30 days = 836 B/day (off-season).
- **Planning ceiling: 60 MB per dump for the next 12 months.** That is 2.0 × today's size. It is above the 52.7 MB that the highest
  observed rate gives for 12 months, and it leaves room for one AFL and AFLW season of new rows. No in-season dump size is
  recorded, so the season's real growth is unmeasured. The ceiling is a deliberate margin, not a forecast.

**Retention policy recorded:** endpoint `KEEP=30` (`tools/maintenance/offhost-pull.sh`:27, prune :155). Production keeps the
newest 14 (`AFLDB_BACKUP_KEEP`, overnight repin README §7 E3). Production's off-host side keeps 30 (`AFLDB_OFFHOST_KEEP`). A
`.retention-hold` stops all pruning.

**Per option:**
- **M (options 1 and 2), KEEP=30.** Today: 30 × 30,049,047 B = 901,471,410 B ≈ **0.90 GB**, plus 30 sidecars of 98 B. This
  matches streamanator's measured store for the same policy: `du` 917 MiB, including block overhead and the rsync partial
  directory (overnight `STREAMANATOR-INSPECT-20261222.txt`:113). At the ceiling: 30 × 60 MB = **1.80 GB**. A retention hold
  keeps dumps that would otherwise be pruned: 60 days of hold adds 60 × 60 MB = 3.6 GB. **Disk to provision:** Ubuntu 24.04
  minimal (≈ 4 GB) + journald capped at 500 MB + 1.8 GB store + 3.6 GB hold margin ≈ 10 GB. **20 GB or more is the recommended
  plan size**, which every entry plan listed in §5 offers (DigitalOcean's US$4 plan has 10 GiB, which is too tight). Transfer:
  one dump a night is ≈ 30 × 31 = 0.93 GB a month inbound, far below every plan's allowance.
- **Immutable object store (option 3, as an addition).** Proposed retention: 35 daily objects, each locked for 35 days in
  compliance mode, plus 13 month-end objects, each locked for 400 days. Storage = 48 objects × 30.05 MB = **1.44 GB** today and
  48 × 60 MB = **2.88 GB** at the ceiling. Versioning is required by Object Lock. An object that is still locked cannot be
  deleted early, so storage never drops below the locked set.
- **Restricted endpoint (option 4, as an addition).** Same order as option 3: about 1.5 to 3 GB, depending on deduplication.
  A compressed `pg_dump -Fc` deduplicates poorly between nights, so no dedup saving is assumed.

## 3. The five options

### 3.1 Option 1: a new independent VPS (any provider account, including production's existing DigitalOcean account)

- **Security properties.** A fresh OS installed by the provider. Root and admin credentials are created at M's console and on
  the owner's workstation. streamanator holds no key to it. If it sits in **production's own DigitalOcean account**, one
  compromise of that account (console, API token, billing) reaches production *and* M. It could destroy both, or power-cycle
  and console-log into both. That is exactly the single-compromise loss an off-host copy exists to prevent (overnight F2, on
  the streamanator side).
- **Q1 in production's account is not established by any record.** The overnight inspection inventoried `arm`'s SSH keys (F2)
  but did not look for a provider API token or console credential on streamanator. So "whose admin accounts and API credentials
  streamanator never held" would rest on an attestation the records cannot support. For a new account it holds by construction:
  the credentials are created now, on the workstation.
- Q2–Q5, Q6 and Q7: as option 2.

### 3.2 Option 2: a new VPS in a separate provider account (the overnight Option 2, refined)

- **Security properties.** Everything in option 1, plus independence of the **hosting account**. A compromise of production's
  DigitalOcean account (or a DigitalOcean account suspension, billing failure or regional incident) does not reach M. Using a
  **different provider** also removes the provider-wide correlated failure. A second DigitalOcean account removes only the
  account-level one. Recommended conditions:
  - account MFA held only by the owner;
  - no API token created;
  - provider cloud firewall plus host firewall admitting SSH from the owner's workstation address only. M needs no inbound
    connection from production, because the pull is outbound from M;
  - unattended upgrades on, automatic reboots off (or moved outside 02:30–04:00);
  - persistent journald capped at 500 MB;
  - time zone `Australia/Melbourne`, with cron restarted after the change;
  - M's admin key never loaded into an automated session (overnight D-R2-OPTIONS §5.2 and §7.2; review RA M-7, I-6).
- **Residual risks.** M's own root, mitigated by independent administration and minimal services. A provider-side compromise
  of M's hypervisor (accepted in Q1's wording). The owner's workstation is the trust root for both production's and M's admin
  paths: a workstation compromise reaches both. That is unchanged from today and outside Q1–Q5. One missed 03:10 night (provider
  maintenance) costs a day. A single copy location, until option 3 is added. **Confidentiality:** each dump holds `auth_users`,
  with e-mail addresses, password hashes and TOTP secrets (`023_auth_submissions.sql`:22-34), unencrypted at the file level. A
  compromise of M's root exposes them. That is the same property streamanator's E1 store has today, so M does not make it worse.
  The mitigations are encryption of the bucket copy in option 3 (server-side encryption by default, or client-side), and the
  owner's existing ability to rotate admin TOTP and passwords.

### 3.3 Option 3: independent backup storage with immutable retention (S3-compatible Object Lock / WORM)

- **Security properties.** In compliance mode no principal, the account root included, can delete or overwrite a locked object
  version before its retain-until date. This is the only option here that survives **both** a compromise of M's root and a
  compromise of production's root, for the data. It gives no receipt, dispatch record or root re-hash.
- **As the G0 endpoint: FAIL by construction.**
  - There is no machine whose console can run Q1's checks.
  - There is no local copy directory on M's own storage. Mounting the bucket as `/mnt/ssd/afldb-offhost-prod` is "network file
    storage", which fails Q2 for any mount (5 Dec).
  - There is no local pull account (Q5), no verifier role (Q6), and no root cron dispatch, END/RECEIVED/RECEIPT records or root
    re-hash (Q7, §3).
  - Making it an endpoint would need a new evidence model (provider-side retention metadata in place of a root receipt). That is
    a new, reviewed qualification design, and it is not Q1–Q7. Per the brief, an option that passes only under a changed reading
    fails.
- **As an addition to M: recommended after the release.** M pushes each newly RECEIVED dump and its sidecar with a key that
  can only `PutObject` (no `DeleteObjectVersion`, no `BypassGovernanceRetention`, no lifecycle or bucket-policy rights). The
  bucket's account credentials stay on the owner's workstation with MFA. It adds a credential and a cron job to M, so it belongs
  after row N closes. The qualification record describes M as it is at qualification. Adding an outbound write credential is
  not one of the revocation triggers (QUALIFY-OFFHOST:266-268), but changing M between the record and the sitting adds review
  burden for no 30/31 Dec benefit.
- **Region and residency.** AWS has Sydney (ap-southeast-2) and Melbourne (ap-southeast-4). Wasabi has Sydney (ap-southeast-2),
  but whether Object Lock is offered in that region was not confirmed by the pages read. Backblaze B2 has no Australian region.
  The dumps contain `auth_users`: e-mail addresses, scrypt password hashes and TOTP secrets
  (`src/db/migrations/023_auth_submissions.sql`:22-34). An offshore bucket is therefore a cross-border copy of personal
  information. That question is for the owner, and this is not legal advice. An Australian region avoids it. The same content
  is why every copy, on M or in a bucket, is sensitive (§3.2 residual risks).

### 3.4 Option 4: a restricted storage endpoint with separate administrative credentials

Examples: append-only or restricted-shell SFTP, borg or restic append-only, rsync.net-style accounts.

- **Security properties.**
  - The writer's credential cannot delete history: borg/restic append-only, or rsync.net's provider-held ZFS snapshots.
  - The administrative credential is separate, held by the owner.
  - Client-side encryption (borg/restic) protects confidentiality off-site. It also adds a key that must be kept offline: lose
    it and every copy is lost.
  - BorgBase's own side calls its "append-only" mode, more accurately, "delayed deletion" (an operator comment on LowEndTalk found by search; §9).
- **As the G0 endpoint: FAIL by construction.** A hosted restricted account has no root for the owner, so the R8 owner checks
  (Q5) cannot run. The verifier cannot be installed (Q6). There is no root cron or root journal to give the dispatch, completion
  and receipt evidence, and nothing can re-hash the copy as root (Q7, §3). If the "restricted endpoint" is instead a VPS that
  the owner administers, it *is* option 2, with extra restrictions.
- **As an addition to M:** workable, but weaker than option 3 for this need, and none of the services found has an Australian
  location: rsync.net lists Fremont, Denver, Zurich and Hong Kong; BorgBase lists EU and US. **Not recommended.**

### 3.5 Option 5: an existing separate physical host

Reasoned from the records only. No host was contacted.

| Host in the records | Recorded facts | Verdict |
|---|---|---|
| HomePi | "outside this project" (`blockers.md`:13; closeout 4 Dec §6; 5 Dec decision table; owner packet kinds: "not HomePi"). No record of its administration, storage, keys, or whether streamanator (same household network) has a route in | **FAIL on the records.** Q1–Q5 cannot be attested from any recorded fact, and the owner excluded it. Using it would need the owner to reverse that ruling and gather Q1–Q5 evidence first. Not assessable before 1 Jan |
| the owner's workstation | Windows; the GAP-029 runner (overnight repin README §7) | **FAIL.** It is not Debian/Ubuntu cron with `/usr/bin/python3.12` (5 Dec host conditions), and it is the `[WS]` trust root that makes every candidate and gate call. Making it the endpoint as well would collapse the separation G0 relies on |
| the USB SSD `/mnt/backup` | permanently mounted on streamanator (F4) | **FAIL.** It is not a host, it is online media of streamanator, and it is refused with streamanator |
| streamanator | refused by the wrapper (`DENY_RE` matches streamanator and 10.0.40.100 only, `afldb-verify-call.sh`:94, :169 at `main`) | **FAIL** (unchanged) |
| production | it is the host being backed up, so it is not off-host; the wrapper also refuses it, by its production rule (`afldb-verify-call.sh`:170-171 at `main`), not by `DENY_RE` | **FAIL** (unchanged) |

A **new** small physical machine (owner-packet kind (a)) could meet Q1–Q5. But it means a holiday purchase (a decision this
stream cannot make), it sits on the same premises and LAN as streamanator, and Q4 needs LAN-level filtering to prove
"no administrative route". The fire, theft and power risk to the copy would be shared with streamanator. It cannot plausibly be
qualified by Sat 26 or Mon 28, so it is not assessed further.

## 4. Pass/fail/conditional matrix against the quoted text

PASS = satisfiable as written. COND = satisfiable only with the stated condition, which the owner attests in the qualification
record. FAIL = cannot be satisfied as written.

| Criterion | 1. New VPS, production's DO account | 1/2. New VPS, separate account at DigitalOcean | 2. New VPS, separate account at another provider | 3. Immutable object store as M | 4. Restricted endpoint as M | 5. HomePi | 5. Workstation |
|---|---|---|---|---|---|---|---|
| Q1 not on streamanator; hypervisor credentials never held by streamanator | **COND**: needs an attestation no record supports (F2 covers SSH keys only) | PASS (credentials created now on the workstation) | PASS | FAIL (no machine M to examine) | COND (provider host; but see Q5–Q7) | FAIL (no recorded facts) | FAIL (host conditions) |
| Q2 only local devices for every mount; copy directory on one | COND: no attached volume, no network mount, and the provider documents the plan's disk as host-local (not network block storage); unverified for every provider named (§9) | COND: same | COND: same | FAIL (no local copy directory; a mount is network storage) | COND (provider storage); FAIL as the fixed copy directory | FAIL (no facts) | FAIL |
| Q3 every key and password created on the workstation or M | PASS (procedure) | PASS | PASS | COND (bucket credentials) | COND | FAIL (no facts) | FAIL |
| Q4 no administrative route from streamanator; firewall allows the workstation only | COND: firewall plus no streamanator key; account-level route not excluded | PASS (procedure) | PASS | PASS (no host) | COND (the writer must not be streamanator) | FAIL (same LAN; nothing recorded) | FAIL |
| Q5 local pull account `arm` not root-equivalent; R8 owner checks PASS | PASS (procedure) | PASS | PASS | **FAIL** (no account; checks cannot run) | **FAIL** (no root; checks cannot run) | FAIL | FAIL |
| Q6 verifier role installed through M's admin path | PASS | PASS | PASS | FAIL | FAIL | FAIL | FAIL |
| Q7 scheduled 03:10 pull evidence (root cron dispatch, END rc=0, RECEIVED, RECEIPT, root re-hash) | PASS after the first night | PASS | PASS | FAIL | FAIL | FAIL | FAIL |
| *Extra (not Q): production-account compromise cannot reach the copy* | no | yes | yes | yes | yes | — | — |
| *Extra: provider-wide failure independent of production* | no | no | yes | depends on provider | yes | — | — |
| **Verdict as the G0 endpoint** | **COND, not recommended** | **PASS subject to the Q2 condition** | **PASS subject to the Q2 condition (recommended)** | **FAIL** | **FAIL** | **FAIL** | **FAIL** |
| **As an addition to M** | — | — | — | **recommended after row N** | not recommended | — | — |

Region note for option 2: DigitalOcean's only Australian datacentre is Sydney (SYD1). The records do not say which region
production is in. **Melbourne** for M therefore guarantees a different city if production is in SYD1, and costs nothing extra.
M's time zone is `Australia/Melbourne` in any case.

## 5. Estimated monthly operating cost (public prices read 23 Dec 2026; Vultr and the S3 rate from third-party listings)

Conversion: **1 USD = 1.55 AUD** (exchangerate.guru reference rate dated 16 Dec 2026, read 23 Dec; AUD/USD traded about 0.64–0.65
in mid-December). AUD figures from USD are this conversion, rounded, and exclude GST unless stated.

| Option | Provider / plan | List price | AUD / month | AU region | Source (read 23 Dec 2026) |
|---|---|---|---|---|---|
| 2 | BinaryLane standard VPS, 1 vCPU, 1 GB, 20 GB NVMe, 1,000 GB transfer | AUD 4.90 ex GST | **AUD 5.39 incl. GST** | Sydney (NextDC S1), Melbourne (M2), Brisbane, Perth, Adelaide | https://www.binarylane.com.au/vps-hosting |
| 2 | Vultr Cloud Compute (regular), 1 vCPU, 1 GB, 25 GB SSD, 1 TB | US$5.00 | **AUD 7.75 ex GST; about AUD 8.53 incl. GST** | Sydney, Melbourne | third-party listing checked 3 Nov 2026 (https://valebyte.com/en/vps/australia/?page=3) and June 2026 (https://frontdeskreview.com/software/vps-hosting/vultr.md). Vultr's own https://www.vultr.com/pricing/ returned HTTP 403 to the fetch, and Vultr says regional prices can differ: **confirm in the console** |
| 1 or 2 | DigitalOcean Basic Droplet, 1 vCPU, 1 GiB, 25 GiB SSD, 1,000 GiB | US$6.00 | **AUD 9.30 ex GST; about AUD 10.23 incl. GST** | Sydney (SYD1) only | https://www.digitalocean.com/pricing/droplets ; https://docs.digitalocean.com/products/droplets/details/availability/ |
| 3 (addition) | AWS S3 Standard, Sydney, 2.88 GB at the ceiling × US$0.025/GB-month + ≈ 40 PUTs | ≈ US$0.07 | **< AUD 0.20** | Sydney, Melbourne | rate from https://costgoat.com/pricing/amazon-s3 (a third-party page that uses AWS price-list data); AWS's own https://aws.amazon.com/s3/pricing/ did not show regional rates in the fetched text: **confirm in the AWS calculator**. Egress for one 30 MB restore costs cents |
| 3 (addition) | Wasabi pay-as-you-go: US$7.99/TB-month, **1 TB minimum**, 90-day minimum storage duration | US$7.99 | **AUD 12.38** | Sydney | https://wasabi.com/pricing ; region https://wasabi.com/industry/anz-cloud-storage (Object Lock availability in Sydney not confirmed by the pages read) |
| 3 (addition) | Backblaze B2: US$6.95/TB-month, first 10 GB free | US$0 at this size | **AUD 0** | **none** (data offshore) | https://www.backblaze.com/cloud-storage/pricing |
| 4 (addition) | rsync.net: US$0.015/GB-month, **800 GB minimum order** | US$12.00 | **AUD 18.60** | **none** (Fremont, Denver, Zurich, Hong Kong) | https://www.rsync.net/pricing.html ; https://rsync.net/products/locations.html |
| 4 (addition) | BorgBase: "from US$2.50/month", 10 GB free; append-only mode | from US$2.50 | **from AUD 3.88** | **none** (EU, US) | https://www.borgbase.com/ (homepage; the pricing page returned 404; aggregator figures disagree) |

Recommended combination: **about AUD 5.39–8.53 a month for M, including GST** (AUD 4.90–7.75 ex GST; BinaryLane or Vultr; the Vultr regional price to be confirmed in the console), plus under AUD 0.20 a month for an S3 Object Lock copy added after the
release. Every price is a list price that can change, and none was confirmed in a provider console.

## 6. Recovery process and who holds which credentials

**Option 2 (M), restoring production:**
1. The owner, from the workstation, reaches M over M's admin path (`afldb-admin` key from the workstation plus the password typed
   at M's console). The provider web console, behind the owner's MFA, is the fallback.
2. Choose the dump: the newest one that has a RECEIPT line in M's pull log and a `.sha256` sidecar. Re-hash it as root on M and
   compare it with the sidecar, and with the workstation's saved G0a/ledger record if one exists.
3. Copy it to the workstation over the admin path. Re-hash it there.
4. Restore by `docs/backup-restore.md` §6 (Full disaster recovery, V2: lines 182-216):
   - stop every writer;
   - restore into a new candidate database;
   - reconcile grants with `tools/maintenance/privileges.sql`;
   - verify the ledger head, the row counts, and that `afldb_app` cannot read `auth_users`;
   - swap, start and gate;
   - re-enable the settle timer.
   A replacement production host is provisioned by the owner on production's provider. That host is out of M's scope.
5. Re-authorise M's pull key on the restored production, under the same `rrsync -ro /var/lib/afldb-backup/published` forced
   command. Then confirm the next 03:10 night.

| Credential | Held by | Never held by |
|---|---|---|
| M provider account (password plus MFA) | owner only | streamanator, production, any automated session |
| M root / `afldb-admin` (key generated on the workstation, password typed at M's console) | owner workstation | streamanator, Claude sessions (`~/.ssh/afldb_dev` sessions are root-equivalent on streamanator, F1) |
| M pull account `arm` key (generated **on M**) | M only; its public half on production under `rrsync -ro` | streamanator |
| workstation verify key `afldb_verify` (public half on M under the verifier's forced command) | owner workstation | streamanator |
| Option 3 bucket account root | owner (MFA, workstation) | M, production, streamanator |
| Option 3 writer key (put-only) | M | production, streamanator |
| Option 3 reader key (restore) | owner workstation, created only when needed | M |

**Option 3 restore:** the owner downloads the wanted object version with a read credential, checks the sidecar, then follows steps
3–5 above. **Option 4 restore:** the owner extracts the archive with the repository key (borg/restic) or copies it from the
provider snapshot (rsync.net), then follows steps 3–5.

## 7. Implementation complexity and earliest qualification against 30/31 Dec

The chain (overnight SCHEDULE §2) is unchanged. The endpoint choice changes only C3, and options 3–5 cannot enter it at all.

| Option | Complexity | Earliest pin `QREV` (C6) | Wed 30 19:30 | Thu 31 13:30 |
|---|---|---|---|---|
| 2 (recommended) | **Medium.** QUALIFY-OFFHOST §2–§4 exactly, no byte change; owner console work plus one night; second reader | **Mon 28**, if the account is open Wed 23 or Thu 24, M's §2 install is done by Sat 26, C2 (production Phases 0–3 plus the E1 switch) and C3 (pull install: needs C2's published source and M's key on production) complete **Sat 26 evening**, and the first night is **Sun 27 03:10** | possible **only with zero slips**, plus Astra's first-pass PASS on Tue 29 | latest: C2 + C3 complete **Mon 28 evening**, first night Tue 29, pin Tue 29, Astra Wed 30 |
| 1 in production's account | Medium, plus an attestation (Q1) the records cannot support | as option 2, but Q1 needs evidence first | not recommended | not recommended |
| 3 as M / 4 as M | **High.** A new qualification design, verifier and bundle changes, harness reruns, Astra's review of a changed security model | **not before 1 Jan** | no | no |
| 3 / 4 as additions | Low to medium (one bucket or repo, one put-only key, one cron job on M) | not on the path | not needed | not needed |
| 5 (HomePi) | Unknown; excluded by the owner | not assessable | no | no |

**New external risks, all unverified:**
- provider account activation or identity verification may not be same-day;
- production's provider firewall must admit SSH from M's address (CHECKLIST B7). It does not today, and that is not readable
  from here;
- the 25–28 Dec public holidays apply to provider support as well as to Astra.

**Risks unchanged from the overnight pack:**
- C2's Phase 0 production root console (OD-4) is the first risk on every row;
- G0 acceptance needs production Phase 4 (OD-3).

## 8. Recommendation

**Confirm Option 2, refined (assessed option 2).**
- **Where:** a new VPS in a **new account at a provider other than DigitalOcean**. BinaryLane (Australian, AUD billing, Melbourne)
  and Vultr (Melbourne) both fit. Choose a **Melbourne** region.
- **Plan:** at least 1 GB RAM and 20 GB disk. No attached volume, no network mount, no API token. **Q2 condition:** the provider
  documents the plan's disk as host-local storage (not network block storage). This is unverified for BinaryLane and Vultr (§9) and
  must be confirmed before choosing the plan. If the provider does not document it, record the gap in the qualification record
  for the owner and the second reader; do not treat Q2 as met.
- **Account and access:** owner-only MFA. SSH admitted from the workstation address only.
- **Qualification:** unchanged by QUALIFY-OFFHOST §2–§4, with the provider's own description of the VM's storage recorded in the
  qualification record for the second reader.
- **Start:** open the account **today (Wed 23)** so that activation delay is absorbed before Sat 26.

**Why:**
- It is the only kind that meets Q1–Q7 as written without any reviewed byte change.
- The separate account and the different provider remove the production-account compromise that option 1 in production's
  account leaves open, and Q1 needs no unsupported attestation.
- It costs under AUD 10 a month.
- It is not slower than any alternative: every route waits on the same production Phases 0–4 and a 03:10 night.

**Combination, after row N (D+1) closes:** add an S3 Object Lock copy (compliance mode, Sydney or Melbourne, put-only key on M,
35-day daily and 400-day month-end retention) for ISSUE-352 resilience against a compromise of M's root or production's root.
It is outside Q1–Q5 and never a G0 input. **Not recommended:** option 1 in production's account; options 3 or 4 as the endpoint
(they fail Q5–Q7); option 4 as the addition (no Australian location among the services found, plus extra key management);
option 5 (no host can be attested from the records).

**If C2 + C3 cannot be complete by Mon 28 evening**, no option delivers a release before 11:00 AEDT 1 Jan. The overnight advice
stands: accept ISSUE-410's display change (OD-11) rather than weaken Q1–Q5.

This is a recommendation, not a nomination. The owner decides D-R2 (OD-1), and the decision texts in overnight D-R2-OPTIONS §8
are unchanged. If the owner wants the refinement recorded, the Option 2 text can name "a provider other than production's and an
Australian region". That is an addition the owner may make, not a change to Q1–Q5.

## 9. Sources and limits

Web pages read 23 Dec 2026, by fetch or search:
- https://www.binarylane.com.au/vps-hosting
- https://www.digitalocean.com/pricing/droplets
- https://docs.digitalocean.com/products/droplets/details/availability/
- https://docs.digitalocean.com/products/spaces/details/features/ (no Object Lock statement found)
- https://wasabi.com/pricing
- https://wasabi.com/industry/anz-cloud-storage
- https://www.backblaze.com/cloud-storage/pricing
- https://aws.amazon.com/s3/pricing/ (regional table not in the fetched text)
- https://costgoat.com/pricing/amazon-s3
- https://www.rsync.net/pricing.html
- https://rsync.net/products/locations.html
- https://www.borgbase.com/ (and a LowEndTalk operator comment returned by a web search for "BorgBase pricing append-only"; the exact comment URL was not pinned, so treat the "delayed deletion" wording as unverified)
- https://valebyte.com/en/vps/australia/?page=3
- https://frontdeskreview.com/software/vps-hosting/vultr.md
- https://exchangerate.guru/usd/aud/

Vultr's pricing page (403) and BorgBase's pricing page (404) refused the fetch; BinaryLane's `vps-hosting` page was read. Third-party figures are marked
as such in §5. Nothing here was confirmed in a provider console. Activation time, the storage implementation behind each
provider's virtual disk, and Object Lock availability in Wasabi Sydney are **unverified**.
