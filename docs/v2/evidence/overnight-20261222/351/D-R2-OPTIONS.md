# D-R2: off-host backup endpoint options for the CAND-M release (ISSUE-351)

Stream A, overnight 22–23 Dec 2026. **Analysis and owner-operated procedures only.** Nothing here was executed on any host
except the read-only streamanator inspection in §2 (`STREAMANATOR-INSPECT-20261222.txt` in this directory). No infrastructure,
verifier byte, pin, key, account or cron entry was changed. HomePi was not accessed. Production was not contacted by this stream.

## 0. Bottom line

1. **No option built on streamanator satisfies Q1–Q5.** Q1, Q2 and Q4 ask for independence *from streamanator*: no permission,
   account or filesystem control on streamanator can make streamanator independent of itself. And **permissions on a host cannot
   protect backups from someone with unrestricted root on that host.** The controls in §4 are compensating controls only.
2. **The fully independent option (Option 2: a newly provisioned machine meeting Q1–Q5) is not slower than any streamanator
   route.** Every route, including a risk-accepted streamanator one, waits on the same items: the owner's production Phases 0–4,
   a root-console install on the endpoint, a pull upgraded to the reviewed r10 scripts, one genuine 03:10 night, a qualification
   record and pin, and Astra's review. A streamanator route adds a reviewed verify-packet change (and, as §5.3 shows, a bundle
   change too). The 22 Dec record's statement that a new host "cannot complete before 1 Jan on any realistic schedule"
   (`../../issue351-candm-repin-20261222/README.md`:145-146, 192-193) does not follow from its own dependency table; the binding
   constraint is the owner's attended production work over 23–28 Dec, which every path shares. This is reasoning, not a
   demonstration of either route: unverified externals are that a new provider account may not activate the same day, that
   production's provider firewall must admit M (CHECKLIST B7), and that "provisioned in under an hour" (§5.3) is an estimate.
3. **Two facts found tonight change the earlier assessment** (§2): the pull installed on streamanator is the r9 version
   (no RECEIVED/RECEIPT records), so even with `DENY_RE` removed G0 would STOP there as "possession only"; and G0 acceptance needs
   **production Phase 4** (arm's sudo removed on production), not only Phases 0–3.
4. **Recommendation:** Option 2, started 23 Dec. If the owner's production Phases 0–3 (with the E1 pull switch, §7.1) and the
   endpoint install are not complete by **Mon 28 Dec evening** (Phase 4 by Wed 30; the one cut-off table is SCHEDULE.md §3.1), no
   option delivers a release before 11:00 AEDT 1 Jan; then accept ISSUE-410's display flip (Low) and release in January rather
   than adopt Option 3 under deadline pressure. Option 3 is documented (§5.3) for an owner who decides otherwise.

## 1. What the gate needs (unchanged; nothing here weakens it)

- G0 PASS needs a **qualified** endpoint M: a committed pin `QUALIFIED-ENDPOINT` naming a record that attests Q1–Q7
  (`../../backlog-20261121/r6-20261125/review-fixes-r9-20261128/offhost/QUALIFY-OFFHOST.md`:51-73, §4 :202-278), and an
  authenticated scheduled-transfer receipt for the sitting night: root cron's 03:10 dispatch, the linked invocation's END rc=0, its
  RECEIVED and RECEIPT records, and a root re-hash equal to production's G0a sha256 (QUALIFY-OFFHOST §3 :115-154).
- The wrapper refuses streamanator by name, address and known host key: `DENY_RE='^(streamanator(\..*)?|10\.0\.40\.100)$'`
  (`../../backlog-20261121/r6-20261125/review-fixes-r7-20261128/verify/afldb-verify-call.sh`:94, refusal :169).
- The 5 Dec owner decision keeps Q1–Q5, "including independent administration and only local storage for every mount"
  (`../../open-issues-pass-20261205/README.md`:34, 42, 61-71).
- **G0 acceptance also needs production Phase 4.** `afldb-gate-accept.sh` refuses owner checks that are `BLOCKED` ("a Phase 3.12
  output is pre-Phase-4 evidence") and accepts only a post-Phase-4 PASS with B1, B2, B3 PASS
  (`../../backlog-20261121/r6-20261125/review-fixes-r9-20261128/accept/afldb-gate-accept.sh`:196-205); OWNER-PROCEDURE Phase 3 ends in
  STOP (`../../backlog-20261121/r6-20261125/review-fixes-r8-20261128/OWNER-PROCEDURE.md`:675-680). RUNBOOK §5 item 4 names Phases
  0–4 (`../../release-18a018d6-successor-20261201/RUNBOOK.md`:334); the 22 Dec schedule listed only 0–3 (`issue351-candm-repin` README:177).

## 2. Facts read tonight (read-only, streamanator, 22 Dec 22:26 AEDT; `STREAMANATOR-INSPECT-20261222.txt`)

| # | Fact | Consequence |
|---|---|---|
| F1 | `arm`: groups `adm`, `sudo`, `lxd`, `docker`; `sudo -n -l` lists `(ALL : ALL) ALL` (password) plus NOPASSWD service grants | root without a password through `docker`/`lxd`; with the password through sudo. Every automated session holding `~/.ssh/afldb_dev` (this one included) is root-equivalent there |
| F2 | `arm`'s keys include `afldb_prod_ed25519` / `dev-to-afldb-prod` (Host `afldb-prod`), the GitHub deploy key, the settle-status, disk-status and backup-pull keys | one compromise of streamanator `arm` reaches production's `arm` (which holds production's own backups and DB DSNs) **and** every off-host copy: the single-compromise loss that an off-host copy exists to prevent |
| F3 | The store `/mnt/ssd/afldb-offhost-prod` (owner `arm`, 0700, 917M, 30 dumps) is on `/dev/sdf1`, ext4 on a raw partition of one SATA SSD (`BIWIN M100 1TB`); no LVM, no RAID | no snapshot capability on that filesystem; LVM exists only for `/` (`ubuntu-vg`; free extents unreadable without root); the `btrfs` module is loaded but no btrfs filesystem exists; no ZFS |
| F4 | The portable USB SSD `sdg1` is permanently mounted at `/mnt/backup` (root-owned `nightly`, `bootstrap` household backup trees; `afldbBackup(4-12)` from 4 Dec) | it is online media of streamanator, not offline media; it protects against nothing in scenario (b) while attached |
| F5 | Installed pull scripts: `afldb-offhost-pull-daily.sh` `2ebac1c0…`, `offhost-pull.sh` `a3775aea…` (the 24 Nov r9 bytes); the reviewed repository versions at CAND-M and `main` are `fd81ca85…` and `d9544e26…`; the installed scripts contain no RECEIVED/RECEIPT text, and the pull log has no RECEIVED or RECEIPT lines (r9 VERIFIED lines only: 28 BEGIN, 28 END, 547 VERIFIED; hashes, counts and the last BEGIN/END pair in the inspection file's addendum) | G0B on E1 as installed can at best be "possession only" (QUALIFY-OFFHOST:141-147): **E1 cannot give a G0 PASS even if `DENY_RE` were removed** until the pull is upgraded to the reviewed r10 bytes and the source moved to `/var/lib/afldb-backup/published` (production Phase 3; OWNER-PROCEDURE:877-900) |
| F6 | The pull is healthy as a copy: BEGIN/END rc=0 at 03:10 on 20, 21 and 22 Dec (16:10Z); 30 `.verified-` markers | E1 is good **recovery** evidence (ISSUE-352) today. **It stops receiving nightly dumps the night production Phase 3 is installed** (the sealed unit publishes only to `/var/lib/afldb-backup/published`; `../../backlog-20261121/r6-20261125/review-fixes-r7-20261128/backup/README.md` §5 step 5; the old directory then receives only the weekly verify dump) unless its source is switched in the same owner session (§7.1; SCHEDULE C2). Between that night and the switch being verified, production has no nightly off-host copy |
| F7 | streamanator timers: `apt-auto-reboot-if-required` daily 03:00, `apt-auto-upgrade` 03:16, household `backup-nightly` 02:00 and `backup_min` 02:04 | an unattended reboot at 03:00 can collide with the 03:10 dispatch; a missed night costs a release day (any endpoint must avoid this) |
| F8 | Login-shell accounts: `root`, `arm`, `postgres`; `rrsync`, `gpg`, `openssl`, `rclone`, `b2sum` installed; no `restic`/`borg`/`age`/`minisign` | tools for signed manifests exist; no dedicated backup account exists |

## 3. Threat scenarios

- **(a) An application/operator account is compromised** (streamanator `arm`, or the automation that uses its key). Today this is
  (b), by F1. After de-privileging `arm` (Option 1), `arm` still owns the store and the pull log under the reviewed bundle's fixed
  paths (QUALIFY-OFFHOST:115-128: the pull account must be `arm`, the store `arm`-owned 0700), so it could delete or replace copies
  and write pull-log lines; it could not forge root's cron journal or root's re-hash.
- **(b) Unrestricted root on the same host is compromised.** Root can rewrite the verifier, its journal, the copies, any
  permission, `chattr` flag, snapshot or retention job, and answer any challenge it holds the bytes for. **No control on that host
  survives (b).** Only data held where that root cannot reach (another administratively independent host, or media physically
  detached) survives, and only evidence verified from outside (production's own sha256, the owner's workstation) stays trustworthy.

## 4. Controls on the existing host, evaluated

"Genuine" = satisfies a Q criterion as written. "Compensating" = reduces risk but satisfies none.

| Control (on streamanator) | Protects (a)? | Protects (b)? | Q1–Q5 effect | Class |
|---|---|---|---|---|
| C1 Dedicated restricted backup ownership (store owned by a non-`arm` account) | yes, if the operator is not that account | no | none; and the reviewed bundle fixes the pull account as `arm` (QUALIFY-OFFHOST:117-119), so this needs a bundle change (new `P_BUNDLE`, production reinstall) or moving the operator off `arm` | compensating |
| C2 Independent admin credentials (new admin account, key and password only on the owner workstation; remove `arm` from `sudo`, `docker`, `lxd`, `adm`) | yes (removes the F1 escalation) | no | Q5-like for `arm` could then PASS the owner checks; Q3 holds only going forward, and only if the host was not altered while `arm` was root-equivalent, which cannot be shown; Q1/Q2/Q4 still fail | compensating (necessary for anything else to mean something) |
| C3 Forced-command ingestion (`restrict,command=` on every key that can write to the store or call the verifier) | partly (limits what a stolen key can do) | no | none. Already designed for the verifier key (`install-verify.sh`, forced command) and on production for the pull (`rrsync -ro`); the pull is outbound, so there is no inbound ingestion key to restrict on streamanator | compensating |
| C4 Separate deploy and backup identities | yes, if complete | no | none | compensating; complete separation means moving DEV deploys, the DEV app and all automation off `arm` (large, not before 1 Jan) |
| C5 Append-only ingestion (`chattr +a` on the store directory, set by root) | yes (non-root cannot unlink/rename) | no (root clears it) | none; and rsync's temp-file rename and `KEEP=30` pruning (`tools/maintenance/offhost-pull.sh`:27, 54) fail in an append-only directory, so the pull needs a staging directory and a root mover: script change | compensating |
| C6 Independent retention (pruning by a root-owned timer, not the pull account) | yes | no | none | compensating |
| C7 Filesystem snapshots | — | no | none. Not available for `/mnt/ssd` (F3); and a snapshot is administered by root | not available |
| C8 Offline/removable media rotation (two USB drives, one always detached and stored away, swapped weekly) | yes | **yes for data survival while detached**; no for receipts | none; not a G0 receipt (G0 needs a scheduled, authenticated 03:10 transfer) | compensating, but the only control here that survives (b) |
| C9 Tamper-evident receipts held off the host (production writes `<dump>.sha256` at dump time; the owner's workstation keeps a hash-chained ledger of each night's name, size, production sha256 and endpoint re-hash; optional `gpg` detached signature by an owner key that never touches streamanator) | detects later substitution | detects, never prevents | none. G0B already compares the copy with production's G0a sha256 under a nonce (QUALIFY-OFFHOST:130-154), so C9 adds history and detection of later deletion, not a new trust root | compensating |

Mapping streamanator against Q1–Q5 after **every** control above: Q1 fails (the endpoint is streamanator), Q2 fails (its storage is
streamanator's), Q4 fails (streamanator is its own admin route), Q3 holds only for credentials created after C2, and only going
forward, if the host was not altered while `arm` was root-equivalent (which cannot be shown short of a reinstall), Q5 can PASS for a
de-privileged `arm` (owner checks, R8 Phase 2). **Three of five fail by construction.**

## 5. Options

### 5.1 Option 1: strongest existing-infrastructure option ("hardened E1")

C2 (de-privilege `arm`, new owner admin account), C8 (offline rotation), C9 (workstation receipt ledger), F7 fix (move
`apt-auto-reboot-if-required` away from 02:30–04:00), and the r10 pull upgrade with the Phase-3 published source.
**It does not make G0 pass**: `DENY_RE` still refuses streamanator, correctly. It improves ISSUE-352 recovery resilience against
(a) and, through C8, against (b) for the detached copy. Release use needs Option 3 in addition.
Cost and disruption: removing `arm` from `docker`/`lxd`/`sudo` affects household and DEV operations that use those groups today
(containers, the NOPASSWD service restarts); each retained NOPASSWD grant must be checked that its unit and `ExecStart` files are not
`arm`-writable, or it is still root-equivalent. Not recommended as a pre-1-Jan change on a shared media host without an owner
review of those dependencies.

### 5.2 Option 2 (recommended): a new, fully independent endpoint (P-new)

A machine M that meets Q1–Q5 as written, qualified exactly by QUALIFY-OFFHOST §2–§4 with **no verifier or bundle change**. Kinds
the owner packet already lists (`../../owner-packet-20261208/README.md`:52-54): (a) a small physical machine administered only from
the workstation, not HomePi, using no storage streamanator mounts; (b) a VPS in a cloud account whose credentials streamanator never
held, local disk only. For speed over the holidays (b) is the practical choice. Additional conditions recommended here (not in
Q1–Q5, for the owner to adopt or not): a **different provider account** from production's (a compromise of production's hosting
account must not reach the copy), MFA on that account held only by the owner, Ubuntu 24.04 (ships `/usr/bin/python3.12`),
persistent journald, unattended reboots disabled or scheduled outside 02:30–04:00, time zone `Australia/Melbourne`.
Open owner check: whether production's provider firewall admits SSH from M's address (not readable by this stream).
Until M's first qualifying night the only nightly off-host copy is E1 on streamanator, so the Option 2 steps keep it working across
Phase 3 (§7.1: the forced-command switch in the same session, verified the next morning). Keep M's admin key out of every automated
session: sessions holding `~/.ssh/afldb_dev` are root-equivalent on streamanator (F1), and using M's key from one would undercut Q3/Q4
in substance though not in wording.

### 5.3 Option 3: explicitly documented temporary risk acceptance (streamanator, time-boxed)

The owner accepts in writing, for one release, that the G0 receipt comes from a host that is **not independent**. Honest
mechanics: nothing in the reviewed packet can express this today. Every form needs reviewed byte changes and Astra's review:
- **3A (the only form this record would support): a separately labelled class.** A new pin format
  `afldb-offhost-risk-acceptance-v1` with `independent=no`, `expires=<date>`, `acceptance-record=`/`-sha256=`; the wrapper prints
  `qualification=risk-accepted independent=no` on every verdict and never `pinned`; `afldb-gate-accept.sh` accepts that class
  **only** for `release-g0`, only before `expires`, and never for R6 NG-OFFHOST/NG-DATA; `r1-ready.sh` reports it. New
  `P_VERIFY`, `P_ACCEPT`, `SREV4`; reviews. Not implemented (pinned-packet bytes; out of this stream's remit). **3A sets aside, for
  that use only, the owner's 5 Dec decision to keep Q1–Q5 and the wrapper's refusal of streamanator (Astra's r9 merge blocker 1)**,
  exactly as 3B does for every use; the decision text in §8 says so.
- **3B (not recommended): delete `streamanator` from `DENY_RE` and pin it as if qualified.** It records a non-independent host as
  `qualification=pinned`, reverses Astra's r9 merge blocker 1 and would make every later reader believe Q1–Q5 hold. This stream
  will not prepare it.
- **Further changes either form needs on streamanator** (§2): a root console that does not descend from `arm` (the installers refuse
  `arm`-descended root, OWNER-PROCEDURE:651-657; "how the owner reaches root on streamanator is UNKNOWN", :881); the r10 pull upgrade
  and the Phase-3 source (F5); and, because the bundle fixes the pull account as `arm`, the release operator's `arm` would itself be
  the pull account: its pull-log lines carry no independence at all (QUALIFY-OFFHOST §5 :280-285).
- **Expiry and conditions (proposed):** expires at the earlier of a qualified Option 2 pin or **2027-01-31**; **exactly two gate
  uses: G0 on sitting day D and row N's G0 on D+1** (RUNBOOK row N step 4 makes the second `release-g0` call); a re-sit needs a new
  acceptance; C2
  and C8 done first (one offline copy of the sitting day's dump detached before the sitting); no R6 or other gate may use it; the
  sitting record names it on its first line.

**Speed comparison (why Option 3 is not faster).** Option 3 needs everything Option 2 needs except provisioning M and the Q1–Q5
attestations, plus a verify-packet (and accept-checker) change, its harness reruns and an Astra review of a security reversal. A VPS
is typically provisioned in under an hour (an estimate, not evidence: a new provider account may not activate the same day); the
packet change is a day of work plus review. Both wait for production Phases 0–4 and a 03:10 night.

## 6. Residual risks per option

| Risk | Option 1 alone | Option 2 | Option 3 |
|---|---|---|---|
| Single compromise of streamanator `arm` destroys production and every off-host copy (F2) | reduced: copies survive only on the detached C8 drive; `arm` still owns the online store | **removed** for M's copies (Q3/Q4) | as Option 1 |
| Forged G0 receipt by the release operator | n/a (no G0) | removed (Q5 + independent root) | **present**: `arm` is the pull account; root-level forgery stays unexcluded (next row) |
| Earlier root-equivalence of `arm` (F1, since installation) | C2 removes future escalation only; persistence from before C2 cannot be excluded short of a reinstall, so root-level forgery and tampering stay unexcluded | n/a for M (new host, never administered from streamanator) | as Option 1: root-level forgery stays unexcluded |
| No nightly off-host copy between production Phase 3 and M's first night (H-1) | present until the r10 upgrade with the published source, unless the E1 switch is done with Phase 3 | **present unless the E1 forced-command switch is done in the Phase 3 session** (§7.1) and verified the next morning | as Option 1 |
| Root compromise of the endpoint | — | present (M's own root; mitigated by independent administration, MFA, minimal services) | present and shared with DEV, media services and the release operator |
| Missed 03:10 night (reboot, outage) | F7 | provider maintenance; configure reboots outside 02:30–04:00 | F7 |
| Production hosting-account compromise reaching the copy | n/a | removed if a different provider account is used | n/a |
| Procedure/review burden before 1 Jan | low | provisioning + attestation + second reader | packet change + Astra review of a reversal |

## 7. Implementation and verification steps (owner-operated; **every command NOT EXECUTED**)

### 7.1 Common to every option: production Phases 0–4 (owner, root console, production)

OWNER-PROCEDURE §10 checklist (`…/review-fixes-r8-20261128/OWNER-PROCEDURE.md`:995-1023), in order: Phase 0 (DigitalOcean Recovery
Console root login, :472-480; UNKNOWN whether it works), Phase 1 (`afldb-admin`), Phase 2 (owner checks), Phase 3 (sealed backup
install, then verifier `--role prod`), then **Phase 4** (owner approval; removes `arm`'s sudo on production; 4.0–4.6). Before Phase 4
the owner should list what on production still uses `arm`'s sudo (for example any operator `sudo systemctl …` routine) because it
stops working.

**Phase 0 if root is locked.** Routes (i) reset-root-password and (ii) Recovery ISO reboot production (OWNER-PROCEDURE:476-478).
**That is in substance the R6 reboot, which ISSUE-351 holds NO-GO, and its backup gates cannot be met before an endpoint is
qualified. This pack makes no recommendation to reboot.** The owner chooses between (A) an ungated reboot, only after reading
`/var/run/reboot-required` and the pending kernel (read-only), with that day's dump copied off-host and its sha256 compared with
production's, the console open, an attended daytime window outside 02:00–05:30, and a decision in advance on what to do if the
service does not return; or (B) no reboot, no release before 1 Jan, and ISSUE-410's display change accepted (Low). Route (iii), the
Droplet Console, qualifies only if it logs in as root directly (OWNER-PROCEDURE:482-483). OWNER-DECISIONS OD-4 has the full text.

**Phase 3 keeps the existing nightly off-host copy (H-1; NOT EXECUTED).** In the same owner session as the sealed backup install, an
unprivileged edit of production `arm`'s `~/.ssh/authorized_keys` (OWNER-PROCEDURE:899): change the streamanator pull key's forced
command from `rrsync -ro /home/arm/backups/afldb-scheduled` to `rrsync -ro /var/lib/afldb-backup/published` (production `arm` reads it
through `afldb-backup-read`, which Phase 3 grants; streamanator's installed wrapper pulls `"$PROD:/"` relative to that root, so nothing
changes on streamanator), and add `AFLDB_BACKUP_SEALED_STATE_DIR=/var/lib/afldb-backup/state` to the status probes. Next morning
confirm streamanator's pull log shows END rc=0 and a new `afldb_prod-<that date>-*.dump`; **STOP the schedule if it does not.** Between
Phase 3 and P2, the owner checks read-only what probes backup freshness on production (SCHEDULE C2a): the serving checkout
`7d92042f`'s `scheduled-backup.sh status` has no sealed-state setting and would report a stale backup.

### 7.2 Option 2 (new VPS M) — NOT EXECUTED

```text
# [WS] owner workstation, Git Bash. New keys, created on the workstation only:
ssh-keygen -t ed25519 -f ~/.ssh/afldb_m_admin -C afldb-m-admin            # NOT EXECUTED
# Provider console (new account, MFA on): create Ubuntu 24.04 VM "afldb-offhost-1", local disk only, inject ~/.ssh/afldb_m_admin.pub
# [M console as root] (provider web console, not SSH):
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub        # write on paper: the pin's hostkey=      NOT EXECUTED
timedatectl set-timezone Australia/Melbourne && systemctl restart cron && date && systemctl show cron -p ActiveEnterTimestamp   # NOT EXECUTED
# cron keeps the zone it started with until restarted: without the restart the 10 3 * * * job fires at 03:10 UTC (14:10 AEDT) and
# the night is "possession only". On the first morning: journalctl -t CRON --since 03:09 --until 03:12 shows the dispatch.
ls -l /usr/bin/python3.12; systemctl is-active cron                                                 # NOT EXECUTED
mkdir -p /var/log/journal && systemctl restart systemd-journald                                     # persistent journal; NOT EXECUTED
# keep unattended upgrades (an internet-facing backup host must stay patched); stop automatic reboots instead: in
# /etc/apt/apt.conf.d/50unattended-upgrades set  Unattended-Upgrade::Automatic-Reboot "false";
# (or Unattended-Upgrade::Automatic-Reboot-Time "05:30";)                                           # NOT EXECUTED
useradd -m -s /bin/bash arm && passwd arm         # pull account; never in sudo/docker/lxd/adm; NOT EXECUTED
# then QUALIFY-OFFHOST §2 steps 2-7 (admin account afldb-admin with sudo+password, bytes from git archive of the reviewed revision,
# install-verify.sh --role offhost, verify-verify-install.sh --role offhost, owner checks Q5), §3 (pull install: the reviewed
# offhost-pull.sh and afldb-offhost-pull-daily.sh, compared by `git show <rev>:<path> | sha256sum`; pull key generated ON M; its
# public key added on production under `rrsync -ro /var/lib/afldb-backup/published` by the owner over production's admin path;
# crontab exactly the r3 pair), then after the first 03:10 night §3a (q-vc, q-enrol, q-candidate: candidate-version and
# candidate-g0 each exit 3 COMPLETE), §4 (record from QUALIFICATION-RECORD-TEMPLATE.md, second reader, pin commit QREV).
```

Verification: `candidate-g0 <that date>` exit 3 with `CANDIDATE EVIDENCE G0 COMPLETE` (QUALIFY-OFFHOST:191-199); after the pin and
tag, `ws-v7` + `ws-3.13` print `qualification=pinned qual-sha256=<committed pin sha256>` (QUALIFY-OFFHOST §4 step 5).

### 7.3 Option 1 (hardened E1) — NOT EXECUTED

```text
# [streamanator physical console, root login at the login: prompt; NOT sudo from an arm session]
adduser stuadmin && usermod -aG sudo stuadmin        # key from the workstation only; password typed here   NOT EXECUTED
# verify twice from the workstation: ssh -i ~/.ssh/<new key> stuadmin@10.0.40.100 'sudo -k; sudo -v; id'      NOT EXECUTED
gpasswd -d arm docker; gpasswd -d arm lxd; gpasswd -d arm adm; gpasswd -d arm sudo   # after the dependency review; NOT EXECUTED
# review every remaining /etc/sudoers.d grant naming arm: the target unit and its ExecStart files must not be arm-writable      NOT EXECUTED
systemctl edit apt-auto-reboot-if-required.timer     # OnCalendar outside 02:30-04:00 (owner)                                   NOT EXECUTED
# C8: two USB drives A/B; weekly: mount B, copy the newest .verified dump + .sha256, sha256sum -c, umount, detach, store off-site  NOT EXECUTED
# r10 pull upgrade (needs production Phase 3 first): install the reviewed scripts, source <prod>:/var/lib/afldb-backup/published/   NOT EXECUTED
```

Verification: `id arm` shows none of `sudo docker lxd adm`; R8 owner checks on streamanator (Phase 2 script, `--admin stuadmin`)
PASS for B1/B2/B3/C1; the next 03:10 pull log shows RECEIVED and RECEIPT lines.

### 7.4 Option 3A — design only

Not executable without new reviewed bytes (§5.3). Its first step is an owner instruction to prepare the change; then its tests,
the harness reruns (verify-harness scenarios for the new class, the gate checker), and Astra's review.

## 8. Owner decision texts (copy one; each is complete as written)

- **D-R2 = Option 2:** "D-R2: I keep Q1–Q5 unchanged. I will provision a new off-host endpoint, a VPS in a cloud account separate
  from production's whose credentials streamanator has never held, and qualify it by QUALIFY-OFFHOST.md. I will run production
  OWNER-PROCEDURE Phases 0–4 first. If the release cannot be made before 11:00 AEDT 1 Jan 2027 on this path, I accept the ISSUE-410
  display change at the rollover until the release."
- **D-R2 = Option 3A (with Option 1 prerequisites):** "D-R2: I accept, for one release sitting only and until the earlier of a
  qualified independent endpoint or 2027-01-31, that the G0 off-host receipt comes from streamanator, which is not independent of the
  release operator (its arm is the pull account; recorded root-equivalence; Q1, Q2 and Q4 fail). This sets aside, for that use only,
  my 5 Dec decision to keep Q1–Q5 and the wrapper's refusal of streamanator (Astra's r9 merge blocker 1). It covers exactly two gate
  uses: G0 on sitting day D and row N's G0 on D+1; a re-sit needs a new acceptance. I instruct preparation of a
  separately labelled risk-accepted endpoint class (never 'qualified'), its review including Astra's, and I will first remove arm
  from sudo, docker, lxd and adm on streamanator and detach an offline copy of the sitting day's dump. No R6 gate may use it."
- **D-R2 = defer:** "D-R2: I keep Q1–Q5 and will not accept streamanator. The CAND-M release waits for a qualified endpoint; I accept
  the ISSUE-410 display change from 11:00 AEDT 1 Jan 2027 until then."

## 9. What each decision means for the release date

Every path shares the same critical chain (SCHEDULE.md): production Phases 0–4 → endpoint install + reviewed pull → the first
qualifying 03:10 night → candidate evidence → record/pin (+ for 3A the packet change) → dated revision → Astra → approval →
sitting D with D's own 03:10 receipt → row N on D+1.
- **Option 2** (dates from SCHEDULE.md §3.1, the one cut-off table): Tue 29 Dec needs Phases 0–3 and M complete by Fri 25 evening
  (first night Sat 26); Wed 30 Dec, the earliest achievable with zero slips, needs them by Sat 26 evening (first night Sun 27);
  Thu 31 Dec 13:30 needs them by Mon 28 evening (first night Tue 29). Phase 4 by the day before D. Each row also needs Astra's 8b
  started on Wed 23 and a first-pass PASS on the dated diff.
- **Option 3A:** no earlier than Option 2; likely one day later (packet change and its review).
- **Defer:** January 2027; ISSUE-410 profiles show the closed span "2018–2026" from 11:00 AEDT 1 Jan (Low, display only), and the
  ISSUE-350/332 season operations continue on `7d92042f` as decided (D-350-R option b).
