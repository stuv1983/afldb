# Off-host backup endpoint M: the owner's exact checklist (owner instruction of 24 Dec 2026, section 12)

**Vultr Melbourne is retained as the preferred option, pending qualification.** Owner, verbatim: "No purchase, provisioning or provider
contact is authorised." Nothing below has been done, bought or asked. Every step is the owner's.

QUALIFY-OFFHOST §1–§4 defines "qualified" and Q1–Q7 are unchanged; if this file differs, that document wins. Commands:
**RA** = [RUNBOOK-A](../../cycle-20261224/dr2/RUNBOOK-A-PREFERRED.md), **ER** = [ENDPOINT-RUNBOOK](../../cycle-20261223b/dr2/ENDPOINT-RUNBOOK.md)
(M- steps), **QO** = [QUALIFY-OFFHOST](../../backlog-20261121/r6-20261125/review-fixes-r9-20261128/offhost/QUALIFY-OFFHOST.md). STOP at the first
box that cannot be ticked.

## A. Before anything is bought

- [ ] **A1. Purchase authorised in writing** (OD-1 / D-R2), naming provider, plan, region and monthly cost. **This day is X** in the schedule.
- [ ] **A2. Q2 basis settled**, one of: (a) the provider's written answer that `vc2-1c-1gb` in Melbourne uses storage on the instance's physical
  host (needs permission to contact them; text in RA §15 step 2); or (b) the owner's own written decision that Vultr's published wording and its API label
  are enough. Published wording alone is generic and does not name this plan. A "no" ends this option.
- [ ] **A3. Kit adopted or declined in writing** (RA §15 step 3): restore check, alarm sender, receipt check, heartbeat and disk lines.

## B. VPS plan and storage

- [ ] **B1. Plan** Cloud Compute, Regular Performance, **`vc2-1c-1gb`**: 1 vCPU, 1 GB RAM, 25 GB SSD, 1 TB transfer, US$5.00 a month before GST.
  Region Melbourne (`mel`). Re-read from Vultr's public API on 24 Dec 2026: `storage_type` `local_storage`, one disk, offered in `mel`.
- [ ] **B2. Not chosen:** any plan whose API `storage_type` is not `local_storage`; Block Storage; provider backups; snapshots; a private network.
- [ ] **B3. Size:** at least 20 GB of disk (about 8.6 GB used today, 11.8 GB at the planning ceiling) and 1 GB RAM (restore check passed under a 700 MiB cap).
- [ ] **B4. On M:** `findmnt` and `lsblk` show one local virtual disk and no network filesystem or extra disk (ER M-4). In-guest output cannot prove
  host-local storage by itself; that is why A2 exists.

## C. Operating system

- [ ] **C1.** Ubuntu 24.04 LTS x64, fully upgraded; host name `afldb-offhost-1`; time zone `Australia/Melbourne` set **before** cron's first run (ER M-5).
- [ ] **C2.** PostgreSQL **16** client and server binaries, and **no** cluster (`pg_lsclusters` lists none).
- [ ] **C3.** Security updates on, automatic reboot **off**, apt timers moved out of 02:30–04:00 (ER M-6). Persistent journal, 500 MB cap.

## D. Account and credential separation

- [ ] **D1.** New provider account, owner only: WebAuthn and TOTP, printed recovery codes, **no API key**, no other user (ER M-2). Not DigitalOcean.
- [ ] **D2.** `root`: password typed at the console, replacing the provider's; no SSH login; no key left in its `authorized_keys`.
- [ ] **D3.** `afldb-admin`: its own passphrase-protected key made on the workstation, its own console-typed sudo password. Never in an automated session.
- [ ] **D4.** `afldb-restore`: system account, no shell, password or key.
- [ ] **D5.** New mail-relay credentials for M (two recommended: `arm`'s route and root's), never streamanator's.
- [ ] **D6.** No key, password or token for M has ever been on streamanator, on production or in an automated session. If one was, start again with new ones.

## E. Network restrictions

- [ ] **E1.** Provider firewall and nftables both admit inbound TCP 22 from the workstation's address **only**, IPv4 and IPv6 (ER M-2, M-7). Nothing else inbound.
- [ ] **E2.** sshd: `PermitRootLogin no`, `PasswordAuthentication no`, `KbdInteractiveAuthentication no`.
- [ ] **E3.** Host keys compared with paper fingerprints read at each machine's own console, both ways.
- [ ] **E4.** Production's firewall admits M's address on 22 (CHECKLIST B7; a production change, with its own approval).

## F. Backup pull identity

- [ ] **F1.** Local account `arm` on M, in no other group, with no `authorized_keys`. The name is fixed by the reviewed design.
- [ ] **F2.** Key `afldb_backup_pull` **generated on M**. Only its public half leaves M.
- [ ] **F3.** Production, after OWNER-PROCEDURE Phases 0–3: one line in `arm`'s `authorized_keys`,
  `restrict,from="<M_ADDR>",command="/usr/bin/rrsync -ro /var/lib/afldb-backup/published"` (ER M-12).
- [ ] **F4.** From M, listing the published directory works and any other command is refused.
- [ ] **F5.** Installed scripts come from one reviewed `main` revision, `MREV`, and hash to these values (read at `main` `5ef8bff7`):

| File | SHA-256 |
|---|---|
| `tools/maintenance/offhost-pull.sh` | `bdd734a044c6e25e1552d3554565aa72b9c04901efe4b6b8a176d78a7021359b` |
| `docs/v2/evidence/backlog-20261121/kits/afldb-offhost-pull-daily.sh` | `fd81ca851561b977f0d580ba1a2bfdc75a1cb7612958e215f32fec5e1e746792` |
| `tools/maintenance/offhost-receipt-check.sh` | `eca1f6bbe0ad94f0a1a843444fc0ba3955ec68c6ea1caeaa3013503258f68e37` |
| `docs/v2/evidence/cycle-20261224/dr2/kit/alarm-email.sh` | `2a89b4281fc0d11dbad44d8eb0b3a7ffe39e694629a1cbc695ccaac041e6b819` |
| `docs/v2/evidence/cycle-20261223b/dr2/kit/endpoint-restore-verify.sh` | `d80ea6f28683fb007304b89ced7d4e206834ab3a555a67859f7495c6cc9f4260` |
- [ ] **F6. Verifier role installed on M** (QO §2 steps 4–6): in M's admin root session, from a tar of the reviewed revision carried over the admin path and
  re-hashed there, `bash <staging>/install-verify.sh --role offhost --key <staging>/afldb_verify.pub`, then
  `bash <staging>/verify-verify-install.sh --role offhost`. Both PASS.
- [ ] **F7. Owner checks run as root on M** (QO §2 step 7), once now and **again after the pull schedule is in place**: all PASS except the group-D
  UNKNOWNs, each of which you accept in writing or stop on. Keep both outputs for the record.

## G. Retention

- [ ] **G1.** M keeps **30** verified copies, production 14. M must always keep more than production.
- [ ] **G2.** Copies in `/mnt/ssd/afldb-offhost-prod`, `arm:arm` 0700. `.retention-hold` stops all deletion until the owner has looked at an unexpected batch.

## H. Monitoring

- [ ] **H1.** A test alarm from `arm`'s route **and** from root's route arrived in the owner's mailbox (ER M-11, RA §11).
- [ ] **H2.** Root's crontab: receipt check daily 06:30 (alarms if the newest receipt is over 26 h old), disk check 06:15 (80 %), restore check Sunday 05:40, heartbeat
  Monday 07:30. The 06:30 line goes in with the pull crontab, not earlier.
- [ ] **H3.** The owner reads the Monday heartbeat every week. **Its absence is the only sign of a dead host or a failed mail relay.**

## I. Restore testing

- [ ] **I1.** After the first night, one manual `afldb-endpoint-restore-verify` run ends `RESTORE-VERIFY PASS` with exit 0.
- [ ] **I2.** Its ledger head equals the serving release's (118 today, 119 after CAND-M).
- [ ] **I3.** The weekly run is in root's crontab. (Rehearsed on DEV-shaped data only, never on M or with a production dump.)

## J. First night and qualification receipts

- [ ] **J1. The first 03:10 night is genuine:** started by cron. **Never run the pull by hand before it**; that spoils the night.
- [ ] **J2.** That morning, before midnight: CRON's `(arm) CMD` line; the pull log's BEGIN, RECEIVED, HELD, `END … rc=0`, RECEIPT; the 06:30 `RECEIPT-CHECK OK`.
- [ ] **J3.** `candidate-version` and `candidate-g0 <date>` both exit **3** with `CANDIDATE EVIDENCE … COMPLETE` (QO §3a).
- [ ] **J4.** Record `records/QUALIFICATION-<host>-<date>.md`, without secrets, with one receipt for each requirement:

| Q | Receipt |
|---|---|
| Q1 not on streamanator or its hypervisor | `systemd-detect-virt`, DMI vendor and product, `hostnamectl`, and who administers the hypervisor |
| Q2 storage independent | B1's API values on the deploy day; A2's reply or written decision, verbatim; `findmnt`, `lsblk`, and the device holding the copy directory |
| Q3 credentials independent | every `authorized_keys` fingerprint on M with where it was generated |
| Q4 no route in from streamanator | `sshd -T` key lines, nftables rules, provider firewall rules |
| Q5 pull account not root-equivalent | the R8 owner checks run as root on M: all PASS except group D UNKNOWN, each group-D item accepted in writing as not applicable |
| Q6 verifier installed by M's own admin path | `install-verify.sh --role offhost` and `verify-verify-install.sh --role offhost`, both PASS |
| Q7 a scheduled 03:10 pull | J2 and J3 |

- [ ] **J5.** A **second reader** checks the record against Q1–Q7. The owner then commits the record and the `QUALIFIED-ENDPOINT` pin, and nothing else (that commit is
  `QREV`).
- [ ] **J6.** That commit is reviewed and pushed to `main`, and **the owner then moves the tag `afldb-gate-reviewed` to the reviewed head**. Without the tag move `ws-v7` cannot see
  the pin.
- [ ] **J7.** `ws-v7` with `PINREV` = the commit the tag names, then `ws-3.13`: the off-host line must read `qualification=pinned`.

## K. Recovery procedure

- [ ] **K1. Read and understood:** ER §7 and RA §13. To restore production from M: newest dump with a RECEIPT and a restore PASS; re-hash on M; copy to the
  workstation and re-hash; `pg_restore --no-owner` into a **new** database; reconcile grants; verify; swap; re-authorise M's key.
- [ ] **K2.** Endpoint lost, rebuilt, or given new storage or a new host key: delete the pin and qualify again. G0 stops until then, by design.
- [ ] **K3.** Pull key or M compromised: remove the production key line at once, treat the dumps as exposed (they hold authentication data), rebuild M.

## L. Owner attestations (signed and dated in the record; a script cannot check them)

1. I own the provider account alone. It has WebAuthn and TOTP, no API key and no other user, and it is separate from production's provider account.
2. Every password for M was typed by me at M's console or over its admin path. No credential for M has ever been on streamanator, production or in an automated session.
3. No key accepted by M has its private half on streamanator, and streamanator has no account on M.
4. Q2: [the provider's written reply is quoted in the record] **or** [I accept Vultr's published wording and API label as sufficient without a reply, knowing they do not name this plan].
5. I accept each listed group-D check as not applicable, because M runs no PostgreSQL service.
6. The pull was not run by hand before the first qualifying night.
7. I received the test alarms from both routes and will read the weekly heartbeat.
8. I will delete the pin when any of Q1–Q5 stops being true.

## State today

Prepared and rehearsed on disposable infrastructure: pull, retention, integrity, alarm and restore components (cycle c24, 73/0 and 15/0). **Not done:** everything above.
Phase 4 of OWNER-PROCEDURE (OD-3) is also needed before G0 can pass, on any endpoint.

**K-1 (the wrong `--no-owner` sentences):** `docs/backup-restore.md` is corrected. The comment at `tools/maintenance/backup.sh`:112 is **deliberately left**: the
sealed-backup bundle the owner installs in Phase 3 pins that file's SHA-256 (`df609046…`, in `review-fixes-r7-20261128/backup/SHA256SUMS`:7 and `sealed-origin.sh`:117, under
`P_BACKUP`), so changing one comment would make a bundle staged from a later `main` fail its check. Correct it after the release, or with the next reviewed bundle re-pin.
