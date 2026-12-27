# Requirements for the off-host copy, one by one (ISSUE-351, ISSUE-352)

27 December 2026. Judged architecture: **streamanator plus one or two external disks** ([ARCHITECTURE.md](ARCHITECTURE.md), options A to D). Options E and F1 add a copy outside its control. "F1" is a separate machine the owner already
owns. Quoted text is copied unchanged from its source. Nothing here is a qualification, and no requirement is relaxed.

## 1. Result

| Requirement | Streamanator + disk(s) | F1 (a second owned machine) | Owner decision still needed |
|---|---|---|---|
| Q1 | **not met, by its own wording** | can be met | yes: name the machine (BA-1) or decide BA-2 |
| Q2 | **not met** | can be met | same |
| Q3 | **not met** | can be met | same |
| Q4 | **not met** | can be met | same |
| Q5 | **not met** today | can be met | same |
| Q6, Q7 | not met: they need a qualified machine | can be met after installation and one night | same |
| ISSUE-352: scheduled copy, verification, history | met today; improved by the disk | - | BA-3, BA-5 |
| ISSUE-352: copy not deletable by the host it protects | met towards production | met | none |

**Q1, Q2 and Q4 name streamanator and exclude it.** Q3 excludes credentials its `arm` ever held. A disk, a separate account, encryption or a different mount on streamanator
does not change any of these answers. The verifier also refuses streamanator by name, address and host key.

## 2. Q1 to Q7 (QUALIFY-OFFHOST section 1)

Source: `../../backlog-20261121/r6-20261125/review-fixes-r9-20261128/offhost/QUALIFY-OFFHOST.md`. "An endpoint **M** is qualified only when all of the following hold."

### Q1

> M is **not a VM or container on streamanator**, and does not run on a hypervisor that streamanator or its `arm` administers

How the source says it is established, verbatim:

> M is a physical machine, or a VM on a hypervisor whose admin accounts and API credentials streamanator never held. On M's own console: `systemd-detect-virt`, `cat /sys/class/dmi/id/sys_vendor /sys/class/dmi/id/product_name`, `hostnamectl`. On the hypervisor (if any), from its own admin login: the VM list and the list of admin accounts and API tokens

| | |
|---|---|
| Original purpose | The checker must not run on a machine that the account being checked controls. |
| Status 27 Dec (streamanator + disks) | **Not met.** The proposed host is streamanator itself. |
| Proposed control | F1: a separate physical machine. For the disks: none possible. |
| Evidence required | On M: `systemd-detect-virt`, vendor and product name, `hostnamectl`; a sentence naming who administers it. |
| Remaining risk | M may share the house and network with streamanator; Q1 allows that. |
| Satisfies the original requirement? | No, by its own wording. F1: yes. |
| Owner decision still needed? | Yes: BA-1, otherwise BA-2. |

### Q2

> M's **storage** is not storage streamanator mounts, exports or administers

How the source says it is established, verbatim:

> On M: `findmnt -o SOURCE,TARGET,FSTYPE,OPTIONS` and `lsblk -o NAME,TYPE,SIZE,MODEL,SERIAL` show only local devices (no NFS, SMB, iSCSI, Ceph or other network block or file storage). The copy directory `/mnt/ssd/afldb-offhost-prod` is on one of those local devices

| | |
|---|---|
| Original purpose | One compromise or fault must not reach both the original copy and the checked copy. |
| Status 27 Dec (streamanator + disks) | **Not met.** The disk is mounted and administered by streamanator. Unplugging it between runs does not change who mounts it. |
| Proposed control | F1 with its own internal disk. **Do not move a rotated disk between streamanator and M:** it would then be storage streamanator mounts. |
| Evidence required | On M: `findmnt` and `lsblk` show only local devices; the copy directory is on one. |
| Remaining risk | Failure of M's single disk; streamanator's copies and the archive remain. |
| Satisfies the original requirement? | No. F1: yes. |
| Owner decision still needed? | Yes, as Q1. |

### Q3

> M's **administration** uses credentials streamanator's `arm` never held

How the source says it is established, verbatim:

> Every key in every `authorized_keys` on M (root, the admin account, the pull account, `afldb-verify`) was generated on the owner's workstation or on M itself. Every password was typed at M's console or set over the admin path, never stored on streamanator. M's root and admin keys appear nowhere under streamanator's `/home/arm`. On M as root: `for f in /root/.ssh/authorized_keys /home/*/.ssh/authorized_keys /etc/ssh/afldb-verify/authorized_keys; do ssh-keygen -lf "$f"; done`

| | |
|---|---|
| Original purpose | A thief of streamanator's `arm` must not inherit M. |
| Status 27 Dec (streamanator + disks) | **Not met.** `arm` is in sudo, docker and lxd, so it can become root and use anything there. A new account on the same host does not change that. |
| Proposed control | F1: keys made on the workstation or on M; passwords typed at M's console. |
| Evidence required | Fingerprints of every key accepted on M, each with its origin. |
| Remaining risk | The workstation is the trust root for everything, as it is today. |
| Satisfies the original requirement? | No. F1: yes, by procedure. |
| Owner decision still needed? | Yes, as Q1. |

### Q4

> streamanator has **no administrative route into M**

How the source says it is established, verbatim:

> M's sshd accepts no key whose private half is on streamanator. If M's firewall can restrict SSH sources, it allows the workstation only. streamanator holds no account on M

| | |
|---|---|
| Original purpose | streamanator must not be able to log in to M and change evidence. |
| Status 27 Dec (streamanator + disks) | **Not met.** streamanator is its own administrator. |
| Proposed control | F1: no streamanator key or account on M; M's firewall admits SSH from the workstation only, which matters more on a shared home network. |
| Evidence required | `sshd -T` key lines and the firewall rules of M. |
| Remaining risk | Attacks over the home network on services other than SSH: run none on M. |
| Satisfies the original requirement? | No. F1: yes, by procedure. |
| Owner decision still needed? | Yes, as Q1. |

### Q5

> M's **local pull account is not root-equivalent**

How the source says it is established, verbatim:

> The pull account is a local account named `arm` (§3 says why), with its own password and keys. Run the R8 owner checks on M **as root from M's console or admin path**, with that local `arm` in the role of production's `arm` (R8 OWNER-PROCEDURE Phase 2, the same script, the same `env -i` command line, `--admin <M's admin account> --admin-fp <its fingerprint>`). Expected: every check PASS except group D (PostgreSQL), which reports UNKNOWN (D0 and D4 at least) because M runs no PostgreSQL and its `arm` has no `.env`. The owner records each group-D id as not applicable in writing. Any other FAIL or UNKNOWN, in particular B1/B2/B3 (sudo) or C1 (`docker`, `lxd`, `incus`, `libvirt`, `disk`, `shadow`), blocks qualification

| | |
|---|---|
| Original purpose | The account that writes the pull log must not be able to forge root's evidence. |
| Status 27 Dec (streamanator + disks) | **Not met.** `arm` is root-equivalent (groups read again on 27 Dec). `afldb-archive` is unprivileged, but it is not the pull account. |
| Proposed control | F1: a fresh, unprivileged local `arm`. |
| Evidence required | The R8 owner checks run as root on M, all PASS except group D. |
| Remaining risk | None beyond root on M. |
| Satisfies the original requirement? | No. F1: yes. |
| Owner decision still needed? | Yes, as Q1. Reducing `arm`'s rights on streamanator (control C2) would help here but would not cure Q1, Q2 or Q4. |

### Q6

> The verifier role on M was **installed through M's independent admin path**

How the source says it is established, verbatim:

> §2

| | |
|---|---|
| Original purpose | The verifier must be installed by someone the checked account cannot influence. |
| Status 27 Dec (streamanator + disks) | **Not met.** There is no path to root on streamanator known not to pass through `arm`. |
| Proposed control | F1: install from M's own console, section 2 of the source. |
| Evidence required | Installer and check output, both PASS. |
| Remaining risk | - |
| Satisfies the original requirement? | No. F1: yes, once done. |
| Owner decision still needed? | Yes, as Q1. |

### Q7

> A **scheduled 03:10 pull** has run on M and produced the evidence the wrapper requires

How the source says it is established, verbatim:

> §3, after at least one night

| | |
|---|---|
| Original purpose | Prove that the scheduled transfer itself delivered the file. |
| Status 27 Dec (streamanator + disks) | **Not met.** The pull works every night (33 of 33), but the installed version writes no RECEIVED or RECEIPT record and the host is refused. Copying to the external disk is not a 03:10 pull from production. |
| Proposed control | F1: the reviewed pull, its own key on production, which is an owner action there. |
| Evidence required | `candidate-g0` for the first night: dispatch, END rc=0, RECEIVED, RECEIPT, root re-hash. |
| Remaining risk | M must be on at 03:10 every night; a missed night costs a day. |
| Satisfies the original requirement? | No. F1: after one good night. |
| Owner decision still needed? | Yes: BA-1, and the production steps (OD-3, OD-4). |

## 3. Further ISSUE-351 requirements

| Exact requirement | Purpose | Status 27 Dec | Proposed control | Evidence required | Remaining risk | Met by streamanator + disk? | Owner decision |
|---|---|---|---|---|---|---|---|
| Owner, 5 Dec: "Nominate a specific host once you can attest to Q1–Q5, including independent administration and local storage for every mount." (`../../open-issues-pass-20261205/README.md`) | a named, attested machine | no host nominated | F1, or the VPS | the owner's written nomination | an attestation can be wrong; the second reader is the check | no | yes |
| Same decision: M "is reachable at a root console" and "runs Debian or Ubuntu cron with `/usr/bin/python3.12`, set to the `Australia/Melbourne` time zone" | the verifier and its evidence work as reviewed | met by streamanator's software, but it cannot be M | F1 with Ubuntu 24.04 | console login; versions | none specific | not applicable | yes, with BA-1 |
| "The wrapper therefore **refuses** any pin or fixture whose `host=` or `address=` is `streamanator`, `streamanator.<anything>` or `10.0.40.100`." (QUALIFY-OFFHOST section 0) | a non-independent host can never be pinned by mistake | in force | none; do not remove | - | - | **no, refused** | only for CC-2 |
| "**The record is what establishes independence**, so it needs a second reader (§4.4)." | a person other than the author checks it | no second reader named | the owner names one | the reviewed record | - | no | yes |
| G0 acceptance needs production Phase 4 (`arm`'s sudo removed there); `afldb-gate-accept.sh` lines 196-205 | the release operator cannot forge production's half | open | unchanged | post-Phase-4 checks PASS | - | unaffected by any disk | yes (OD-3) |
| "A copy without the dispatch, the completion or the receipt is reported as **possession only**, and G0 STOPs" (QUALIFY-OFFHOST section 3) | prove receipt, not mere presence | streamanator's installed pull predates receipts | F1 installs the reviewed version | RECEIVED and RECEIPT for the night | - | no: a file on the external disk is possession only | with BA-1 |

## 4. D-R2 controls on streamanator

From `../../overnight-20261222/351/D-R2-OPTIONS.md` section 4, whose verdict is unchanged: none satisfies a Q criterion; C1 to C6, C8 and C9 are "compensating", C7 is "not available".

| Control | With the new disk | Protects against root on streamanator? |
|---|---|---|
| C1 "Dedicated restricted backup ownership" | the archive has its own account; the pull store stays `arm`'s | no |
| C2 "Independent admin credentials" (remove `arm` from sudo, docker, lxd) | not part of this design. Still the most valuable change on the host itself, and a large one | no |
| C3 "Forced-command ingestion" | exists on production's side | no |
| C4 "Separate deploy and backup identities" | partly: archive only | no |
| C5 "Append-only ingestion" | not used; root can clear it, and retention needs deletion | no |
| C6 "Independent retention" | yes, for the archive | no |
| C7 "Filesystem snapshots" | not available on ext4 | no |
| **C8 "Offline/removable media rotation (two USB drives, one always detached and stored away, swapped weekly)"** | option D, the fallback; monthly, or weekly to narrow the gap | yes, until the next swap; longer only if each disk is checked on another computer first |
| C9 "Tamper-evident receipts held off the host" | partly: receipts on the detached disk | detects only |

## 5. ISSUE-352 requirements

| Exact requirement | Purpose | Status 27 Dec | Proposed control | Evidence required | Remaining risk | Satisfied? | Owner decision |
|---|---|---|---|---|---|---|---|
| "The copy must live elsewhere and must not be deletable by the host it protects." (`docs/backup-restore.md` section 4) | survive loss or compromise of production | the 03:10 pull | unchanged; the disk adds a second copy | pull log | streamanator's `arm` can log in to production, so its compromise reaches both | **yes**, towards production | none |
| "RPO: 24 h for the non-derivable data" (section 3), up to about 29 h | limit lost work | nightly dump and pull | unchanged. The archive runs an hour after the pull and does not improve it | dates of dump, pull and archive receipt | a missed night | yes | none |
| "RTO, database only (host intact): target 1 hour" | quick recovery | measured on a DEV-class host: seconds to minutes; loss of the host is unrehearsed | plain copies stay on `/mnt/ssd`, so decryption is not in the usual path | restore receipts | an encrypted copy needs the owner's key first | yes for the plain copies | BA-5 |
| "Retention: 14 local, 30 off-host" | recover from late-found damage | 30 files, about 26 days (Wednesdays have two) | 30 daily, 12 weekly, 12 monthly on the disk | archive status | damage older than a year | yes, extended | none |
| "**A backup is not proven until it has been restored.**" | no false confidence | production weekly; streamanator's copies are not restored on a schedule | weekly restore check by the archive tool | restore receipt with row counts and queries | an encrypted file is proven only by the attended decryption test | **yes once installed; not today** | BA-5 |
| Missing and failed backups raise an alarm (ISSUE-387, `offhost-pull.sh`) | notice silence | pull older than 26 h alarms | archive status twice a day | a received test mail | one mail route; no alarm if the whole host is down | yes, same limit | none |
| D-HO-7: a fresh written disposal decision for five old production databases | not lose data | open | unaffected | - | - | not applicable | yes (R7) |
