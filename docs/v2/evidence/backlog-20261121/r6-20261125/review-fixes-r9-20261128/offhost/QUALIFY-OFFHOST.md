# QUALIFY-OFFHOST: qualifying an independent off-host verifier endpoint (R6 r9, 28 Nov 2026; amended r10, 28 Nov 2026, and r11, 29 Nov 2026)

**r11 (Astra case 2, 29 Nov 2026): runnable from a fresh workstation, and revocable at acceptance.** §3a now starts from an empty
dedicated known_hosts file and enrols each exact address only after its key matches the fingerprint read at that host's independent
console; every candidate call runs from an explicit export of the reviewed revision (`VC`), every later call from the one export of the
current reviewed head that carries the pin (`V7`, R8 OWNER-PROCEDURE §A `ws-v7`; 4 Dec 2026, see the note below), and the checker from the checker checkout (`CK`). Revocation is a reviewed commit
plus moving the review record `refs/tags/afldb-gate-reviewed`; the checker asks the authoritative remote at every acceptance, so a
checkout left at the revoked commit STOPs. The variables used below (`CK`, `R7`, `R9`, `REV`, `P_VERIFY`, `P_BUNDLE`, `KH`, `chk`)
are set by R8 OWNER-PROCEDURE §A `ws-vars`, which runs first.

**r10 (Astra case 2): no bootstrap loop.** r9's record (§4 step 1) asked for "the `g0` output of the first scheduled night", but `g0`
STOPs until a pin exists, and the pin needs the record. r10 adds candidate modes to the wrapper (§3a) that collect the same
evidence for an unpinned machine and can never give a gate verdict, and fixes the order: **candidate evidence → owner review → pin
commit → acceptance from an export of the reviewed head that carries that pin**. The gate checker takes that revision as `--pin-rev` and refuses an export that
lacks the pin, a fixture-format pin, a pin other than the one the calls ran with, or (r11) a wrapper packet other than the reviewed one.

**4 Dec 2026 (Astra, FAIL at `eca6fd06`): the pin commit is provenance, not the export.** Since a sitting date is now chosen after
qualification, the wrapper is re-dated in a LATER reviewed commit than the one that added the pin. The pin commit's own `$R7/verify` is
then stale: `ws-v7` of it STOPs on `P_VERIFY`, and the checker refuses it as `--pin-rev` (`failed=pin`: its wrapper packet tree is not
the one at HEAD). So `ws-v7` and `ws-accept` always use **`PINREV` = the current reviewed head** (the commit `afldb-gate-reviewed` peels
to, checked out in `CK`), which holds both the still-current pin and the current reviewed verify packet. The commit that added the
pin is recorded as its provenance (§4 step 4), and step 6 checks that the pin bytes at `PINREV` are the ones it added. r10 also replaces "VERIFIED" by RECEIVED and
RECEIPT records in §3 (Astra case 1).

**Status: PREPARED, NOT RUN. No machine is qualified today.** The qualification pin `QUALIFIED-ENDPOINT` does not exist in this
directory, so the workstation wrapper `review-fixes-r7-20261128/verify/afldb-verify-call.sh` treats every off-host endpoint as
unqualified:

* `g0` ends in `OWNER VERDICT G0 STOP … qualification=none … reason="no qualified off-host endpoint …"` (exit 1), even when
  streamanator answers an authenticated, fully matching `G0B PASS`;
* `version` prints its production line and `OWNER VERDICT VERSION STOP … host=none role=offhost reason="no qualified off-host
  endpoint"` (exit 1).

Release G0 therefore STOPs, and the release stops before P2. That is the intended default.

Stu runs this procedure. Claude does not qualify a machine, does not create the pin, and does not nominate any existing machine as
independent. This document names no candidate.

## 0. Why streamanator cannot be the endpoint

On 28 Nov 2026 the logged `id` of streamanator's `arm` showed the groups `sudo`, `docker` and `lxd` (R8 OWNER-PROCEDURE §8). Docker
there is not rootless. Each of the three makes `arm` root-equivalent on streamanator. Whoever controls that account, including every
automated session that uses `~/.ssh/afldb_dev`, can replace the off-host verifier, its journal and the copy, and so can forge
`G0B PASS`.

The wrapper therefore **refuses** any pin or fixture whose `host=` or `address=` is `streamanator`, `streamanator.<anything>` or
`10.0.40.100`. It also refuses one whose host key equals a key the owner's `known_hosts` records for `10.0.40.100` or `streamanator`.
The reason printed is "its arm is in sudo, docker and lxd, so it is root-equivalent there (recorded 28 Nov 2026)". Qualifying
streamanator later would need a reviewed change of `DENY_RE` in the wrapper, not just a pin.

## 1. What "qualified" means

An endpoint **M** is qualified only when all of the following hold. The owner writes the evidence for each into one qualification
record (§4).

| # | Requirement | How to establish it | Record |
|---|---|---|---|
| Q1 | M is **not a VM or container on streamanator**, and does not run on a hypervisor that streamanator or its `arm` administers | M is a physical machine, or a VM on a hypervisor whose admin accounts and API credentials streamanator never held. On M's own console: `systemd-detect-virt`, `cat /sys/class/dmi/id/sys_vendor /sys/class/dmi/id/product_name`, `hostnamectl`. On the hypervisor (if any), from its own admin login: the VM list and the list of admin accounts and API tokens | output, and a sentence naming who administers the hypervisor |
| Q2 | M's **storage** is not storage streamanator mounts, exports or administers | On M: `findmnt -o SOURCE,TARGET,FSTYPE,OPTIONS` and `lsblk -o NAME,TYPE,SIZE,MODEL,SERIAL` show only local devices (no NFS, SMB, iSCSI, Ceph or other network block or file storage). The copy directory `/mnt/ssd/afldb-offhost-prod` is on one of those local devices | output |
| Q3 | M's **administration** uses credentials streamanator's `arm` never held | Every key in every `authorized_keys` on M (root, the admin account, the pull account, `afldb-verify`) was generated on the owner's workstation or on M itself. Every password was typed at M's console or set over the admin path, never stored on streamanator. M's root and admin keys appear nowhere under streamanator's `/home/arm`. On M as root: `for f in /root/.ssh/authorized_keys /home/*/.ssh/authorized_keys /etc/ssh/afldb-verify/authorized_keys; do ssh-keygen -lf "$f"; done` | each fingerprint with its origin |
| Q4 | streamanator has **no administrative route into M** | M's sshd accepts no key whose private half is on streamanator. If M's firewall can restrict SSH sources, it allows the workstation only. streamanator holds no account on M | M's `sshd -T` key lines and firewall rules |
| Q5 | M's **local pull account is not root-equivalent** | The pull account is a local account named `arm` (§3 says why), with its own password and keys. Run the R8 owner checks on M **as root from M's console or admin path**, with that local `arm` in the role of production's `arm` (R8 OWNER-PROCEDURE Phase 2, the same script, the same `env -i` command line, `--admin <M's admin account> --admin-fp <its fingerprint>`). Expected: every check PASS except group D (PostgreSQL), which reports UNKNOWN (D0 and D4 at least) because M runs no PostgreSQL and its `arm` has no `.env`. The owner records each group-D id as not applicable in writing. Any other FAIL or UNKNOWN, in particular B1/B2/B3 (sudo) or C1 (`docker`, `lxd`, `incus`, `libvirt`, `disk`, `shadow`), blocks qualification | the full output and the `OWNER CHECKS RESULT` line |
| Q6 | The verifier role on M was **installed through M's independent admin path** | §2 | the install and check output |
| Q7 | A **scheduled 03:10 pull** has run on M and produced the evidence the wrapper requires | §3, after at least one night | the `g0` output for that night |

**Dated gate (R9-F-7).** `g0` accepts only the dates 2026-11-24..29. The wrapper's date check is `^2026-11-2[4-9]$`, and its fixed
AEDT offset is valid only for those dates. Any other date answers usage (exit 2). This is a deliberate dated gate that fails closed.
**Q7 cannot be met for any night after 29 Nov 2026** until a reviewed change re-dates the window, together with the offset handling
and the packet's digests. Re-date it before any real use. A machine built from 29 Nov has its first scheduled night outside the
window. This procedure does not widen the window.
**r10 (independent review F3): this limit binds §3a too.** `candidate-g0` uses the same date check, so candidate evidence, owner
review and acceptance (§3a, §4) can only be completed for a night in 2026-11-24..29. No candidate is installed today (28 Nov), so the
sequence is rehearsed (r7v scenario n) but **cannot be completed in production with these bytes**: a reviewed change that re-dates
the window (with the offset handling, the bundle's `g0-core.sh` check and the packet digests) must come first, then this sequence.

**4 Dec 2026 (qualify-before-sitting; supersedes the two paragraphs above for candidate evidence; PREPARED, NOT REVIEWED BY ASTRA,
NOT INSTALLED).** The dated window became a scheduling loop: Q7 needed a night inside the sitting window, the window needed a sitting
date, and a sitting needs a qualified endpoint first; every re-dating also changed the installed bundle. Now `bundle/g0-core.sh`
accepts any real calendar date (still only on that Melbourne day), and `candidate-g0` accepts any real date in 2026–2030, with the
03:10 offset computed per date (checked against zoneinfo on DEV for every day of those years). **Q7 can therefore be met on M's first
scheduled night, whatever its date, before any sitting is chosen.** The release `g0` mode keeps its dated rule, and a re-dating for a
sitting changes only the wrapper, not the bundle installed on production and on M. Every evidence requirement of §3 and §3a is unchanged.
Record and DEV runs: `docs/v2/evidence/qualify-before-sitting-20261204/README.md`. Run §3a's `candidate-g0` on the night's own date,
after the 03:10 pull has ended and before Melbourne midnight (production's G0 core refuses any other day).

Q1 to Q5 are what makes M independent of streamanator's `arm`. The wrapper cannot check them. It checks only that the pin exists,
is well formed, is not streamanator, carries a host key the owner's `known_hosts` holds, and points at a record whose sha256 it
re-computes. **The record is what establishes independence**, so it needs a second reader (§4.4).

## 2. Install the off-host verifier role through M's admin path

Use R8 OWNER-PROCEDURE Phases 0 and 1 on M, with M in place of production:

1. **Console.** Get a root login on M's own console: the physical console, IPMI or the hypervisor console. Do not use `sudo` in a
   pull-account session. Record `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` **on paper**. This is the pin's `hostkey=`.
2. **Admin account.** Create M's admin account (Phase 1, steps 1.1–1.13): its own key from the workstation, its own password typed
   at the console, `sudo` with a password. Check twice from the workstation that it reaches root.
3. **Pull account.** Create the local account `arm` on M (`useradd -m -s /bin/bash arm`). Give it a password nobody else knows.
   Do not add it to `sudo`, `admin`, `wheel`, `docker`, `lxd`, `incus`, `libvirt`, `disk` or `shadow`.
4. **Prerequisites** (as for streamanator in verify README §10): `/usr/bin/python3.12`, the group `systemd-journal`, sshd with
   `Include /etc/ssh/sshd_config.d/*.conf` as the first directive of `sshd_config`, Debian or Ubuntu `cron` (it logs
   `CRON[<pid>]: (arm) CMD (…)` to journald via syslog), and the time zone `Australia/Melbourne` (`timedatectl set-timezone
   Australia/Melbourne`).
5. **Bytes.** On the workstation, make a `git archive` of the **reviewed revision** that carries this r9 wrapper and bundle:
   `$R7/verify` plus `$R9/offhost`. Write down `sha256sum` of the tar and of `$R7/verify/bundle/SHA256SUMS`, which must equal the
   wrapper's `BUNDLE_SHA`. Carry the tar over M's admin path (Phase 2.1.4 shape: `ADM 'umask 077; set -C; cat > ~/stage.tar' <
   stage.tar`). Re-hash it in M's admin root session. Extract it to a root-owned directory outside `/home` (Phase 2.1.6).
6. **Install**, in M's admin root session:
   `bash <staging>/install-verify.sh --role offhost --key <staging>/afldb_verify.pub`, then
   `bash <staging>/verify-verify-install.sh --role offhost`. Both must PASS. `install-verify.sh` refuses a root session that
   descends from `arm`. `afldb_verify.pub` is the workstation's verify public key, carried over the admin path, with its
   `ssh-keygen -lf` fingerprint compared with the workstation's.
7. **Owner checks** (Q5): run them now, and again after §3.

## 3. The scheduled 03:10 pull, arranged so that the evidence exists

The off-host core (`bundle/g0b-core.sh`) and the root facts reader fix these paths and names. M must match them exactly, which is why
the pull account is called `arm`:

| Item | Required value on M |
|---|---|
| copy directory | `/mnt/ssd/afldb-offhost-prod`, owner `arm`, mode 0700, on M's local storage (Q2) |
| wrapper script | `/home/arm/afldb-ops/afldb-offhost-pull-daily.sh` = `docs/v2/evidence/backlog-20261121/kits/afldb-offhost-pull-daily.sh` at the reviewed revision |
| pull script | `/home/arm/afldb-ops/offhost-pull.sh` = `tools/maintenance/offhost-pull.sh` at the reviewed revision (r10: the receipt change alters both scripts; the historical 24 Nov `a2-cron-install.sh` still pins their r9 bytes `2ebac1c0…`/`a3775aea…` and must not be used to check them: compare each installed file with `git show <rev>:<path> | sha256sum`), with source `<prod>:/var/lib/afldb-backup/published/` (R8 OWNER-PROCEDURE §8, Phase 3) |
| alarm hook | `/home/arm/afldb-ops/alarm-email.sh` |
| crontab of `arm` | exactly the r3 pair, the marker line directly above the job: `# AFLDB-A2-r3: …` then `10 3 * * * AFLDB_ALARM_CMD=/home/arm/afldb-ops/alarm-email.sh /bin/sh /home/arm/afldb-ops/afldb-offhost-pull-daily.sh` |
| pull log | `/home/arm/afldb-ops/state/offhost-pull.log` (written by the wrapper script: BEGIN with lineage, OUTPUT, RECEIVED for each dump this run received, HELD for every copy present (possession only), END, then one RECEIPT per RECEIVED dump after END rc=0) |
| pull key | `~arm/.ssh/afldb_backup_pull`, generated **on M**. Its public key is added on production under the forced `rrsync -ro /var/lib/afldb-backup/published` command, by the owner over production's admin path. M's key is not streamanator's key |
| time zone and cron | `Australia/Melbourne`, and the distribution's `cron` with journald receiving its syslog lines. Do not disable `pam_loginuid` (that was a container-only fixture) |

The wrapper accepts a G0B PASS only when the RESULT line carries all five evidence fields and they are consistent:

* `dispatch-at=`: root cron's journal record of the 03:10 dispatch (`_UID=0`, `_TRANSPORT=syslog`, `SYSLOG_IDENTIFIER=CRON`), inside
  [D 03:10, D 03:11) Melbourne time;
* `complete-at=`: the END record, with `rc=0`, of the one invocation whose lineage contains that dispatch's PID;
* `received-at=` and `received-sha256=`: r10: that invocation's RECEIVED record of the dump, with G0a's sha256 (rsync itemised it as
  a file created by this run, moved at least its size, and the run verified it), and its per-dump RECEIPT written within 60 s after
  that invocation's END rc=0. r9 took a VERIFIED record here, which was written for every copy held. r10 round 2 (independent
  review F5, F6): the dump must also have been absent before the run, as a file and as a partial under `.rsync-partial` (a resumed
  transfer is not a receipt; rsync runs with `--whole-file`), and the wrapper takes RECEIVED only from `offhost-pull.sh`'s file
  descriptor 3, never from its mixed output, so text the source side prints over ssh or rsync cannot create a RECEIVED record;
* `rehash-sha256=`: root's re-hash of the copy at check time, equal to G0a's sha256.

The order must be dispatch ≤ received (5 s journal-receipt tolerance) ≤ complete ≤ D 03:10 + 35 min. A copy without the dispatch,
the completion or the receipt is reported as **possession only**, and G0 STOPs: a dump that was already in the copy directory
before 03:10 (rsync `--ignore-existing` moves nothing, the job ends rc=0), a different dump moved by the same job, and a run that
failed part-way (rsync exit 23, END rc=1; a later retry cannot replace it) all STOP (rehearsed: harness scenario m). So:

* the 03:10 job must actually run from `arm`'s crontab. A manual run, a retry or an `at` job never links;
* the pull must transfer the dump itself, finish, and verify it, within 35 minutes: never pre-place the night's dump by hand;
* the journal on M must keep the night's CRON entries until G0 runs: persistent journald (`/var/log/journal`) with enough
  retention. A vacuumed or rotated-away journal gives "possession only … dispatch-at missing" (rehearsed, harness scenario l2);
* nothing may edit the pull log between the night and the check. A missing END gives "possession only … complete-at missing"
  (scenario l1).

## 3a. Candidate evidence before any pin (r10; r11: from a fresh workstation)

Run these on [WS], in this order, **before** the pin exists, once M's off-host role (§2) and the pull (§3) are installed and one
scheduled night has run. Run R8 OWNER-PROCEDURE §A `ws-vars` first in the same shell; `ws-kh` there enrols production, which
`candidate-g0` calls first.

```bash
# BLOCK q-vc [WS] (r11): the candidate export VC of the reviewed revision REV (no pin exists yet)
unset VC; VCX=$(mktemp -d ~/afldb-vc.XXXXXX) && git -C "$CK" archive --format=tar "$REV" $R7/verify $R9/offhost | tar -x -C "$VCX" &&
chk "$(sha256sum < "$VCX/$R7/verify/SHA256SUMS" | cut -c1-64)" "$P_VERIFY" "q-vc verify packet pin" && (cd "$VCX/$R7/verify" && sha256sum -c --strict --quiet SHA256SUMS) &&
chk "$(sed -n 's/^BUNDLE_SHA=\([0-9a-f]\{64\}\).*/\1/p' "$VCX/$R7/verify/afldb-verify-call.sh")" "$P_BUNDLE" "q-vc wrapper BUNDLE_SHA" &&
VC=$VCX && echo "PASS q-vc VC=$VC" || { unset VC; echo "STOP q-vc: VC is unset; no candidate call may run"; }
```

```bash
# BLOCK q-enrol [WS] (r11; contacts the candidate): enrol the candidate's exact address in the dedicated known_hosts KH
M_HOST=<M's kernel host name, as its RESULT lines will print host=>
M_ADDR=<the exact address the wrapper will connect to; an IP literal is preferred>
M_FP=<the fingerprint read at M's own console in section 2 step 1, SHA256:...>
[ -f "$KH" ] && type enrol > /dev/null 2>&1 && enrol "$M_ADDR" "$M_FP" && echo "PASS q-enrol" || echo "STOP q-enrol: run ws-vars and ws-kh in this shell first (or the key did not match): no candidate call may run"
```

`enrol` is the function `ws-kh` defines (run `ws-vars` and `ws-kh` first in this shell; `ws-kh` never empties an existing `$KH`). It records the key M offers into a temporary file and
appends it to `$KH` only when it is the one key offered and its fingerprint is `M_FP`; otherwise it prints `STOP … nothing enrolled`
and the candidate calls below are refused (`… is not among the owner's known_hosts keys …`). A fresh workstation starts with `$KH`
empty: no other file is consulted for M's key (the wrapper still reads the default known_hosts files, but only to refuse a
streamanator key).

```bash
# BLOCK q-candidate [WS] (r10; r11: export VC, dedicated KH; contacts production and the candidate)
C_DATE=<the Melbourne date of the night whose 03:10 pull to collect, YYYY-MM-DD: any real date in 2026-2030 (4 Dec 2026), run on that same Melbourne day after the pull ended; not the first Sunday of October>
bash "$VC/$R7/verify/afldb-verify-call.sh" --known-hosts "$KH" candidate-version --host "$M_HOST" --address "$M_ADDR" --hostkey "$M_FP" > ~/afldb-candidate-version.txt 2>&1; echo "candidate-version exit $?"; cat ~/afldb-candidate-version.txt
bash "$VC/$R7/verify/afldb-verify-call.sh" --known-hosts "$KH" candidate-g0 "$C_DATE" --host "$M_HOST" --address "$M_ADDR" --hostkey "$M_FP" > ~/afldb-candidate-g0.txt 2>&1; echo "candidate-g0 exit $?"; cat ~/afldb-candidate-g0.txt
```

* Each call prints `CANDIDATE MODE: …`, the authenticated RESULT lines, and ends with ONE line
  `CANDIDATE EVIDENCE <G0|VERSION> COMPLETE|INCOMPLETE … qualification=candidate qual-sha256=none candidate-hostkey=… (NOT a gate
  verdict …)`. It **never** prints an `OWNER VERDICT` line and **never** exits 0: COMPLETE exits **3**, anything else 1, so no runbook
  step, and no gate checker, can take it as GO (rehearsed: `r10q` T34–T43, harness scenario n `gate-on-candidate:NO-GO`; r11:
  harness scenario `fresh-workstation`, from an empty `$KH`). An exit 3 is the expected, complete result here, not a failure.
* The same refusals as a pin apply to the named candidate: streamanator's names, address or host key, production, and a host key not
  in `$KH` for that exact address.
* COMPLETE means: the candidate's root-owned verifier answered with this call's nonce and the pinned bundle; for `candidate-g0`, a
  03:10 root cron dispatch on that date, the linked invocation's END rc=0, its RECEIVED record and RECEIPT of G0a's dump with
  G0a's sha256, and a root re-hash. Copy both outputs, with the two exit lines, into the record (§4 step 1).

## 4. Create and commit the qualification pin

1. **Record.** Write `records/QUALIFICATION-<host>-<YYYY-MM-DD>.md` in this directory. Include Q1–Q7 with their outputs, the host
   key fingerprint read at M's console, the workstation `known_hosts` line added for M (after comparing it with the paper
   fingerprint), the install and check output of §2, the owner-check output of Q5 with the written acceptance of each group-D id, and the
   §3a `candidate-version` and `candidate-g0` outputs of the first scheduled night (r10; r9 asked for a `g0` output, which cannot pass
   before the pin exists). Leave out secrets: no passwords and no private keys, only fingerprints. Compute its digest
   with `sha256sum records/QUALIFICATION-….md`.
2. **Known hosts.** r11: M's key is already in the dedicated `$KH` from `q-enrol`, under the exact address you will pin (an IP
   literal is preferred: then no DNS answer can redirect the call). The record names `$KH`'s M line and `ssh-keygen -lf "$KH"`, compared
   with the paper fingerprint. Every later wrapper call passes `--known-hosts "$KH"`.
3. **Pin.** Create `QUALIFIED-ENDPOINT` in this directory. It must be LF-only, `key=value`, each key once, and `#` comments are
   allowed:

   ```text
   # AFLDB off-host qualification pin (QUALIFY-OFFHOST.md). Created by the owner.
   format=afldb-offhost-qualification-v1
   host=<M's kernel host name: the RESULT line's host=>
   address=<the address the wrapper connects to, as in known_hosts>
   hostkey=SHA256:<M's ed25519 host key fingerprint, 43 characters>
   record-file=records/QUALIFICATION-<host>-<YYYY-MM-DD>.md
   record-sha256=<sha256 of that record>
   qualified-on=<YYYY-MM-DD>
   ```

   The wrapper refuses an unknown key, a repeated key, a carriage return, a `rehearsal-utc-offset=` key (fixtures only), a record
   that is missing or does not hash to `record-sha256`, the names or address of streamanator, streamanator's known host key, and
   production itself.
4. **Review and commit.** A second reader (the independent reviewer) checks the record against Q1–Q7, and checks the diff, which
   adds the record and the pin and nothing else. The owner commits it. The pin is a deliberate owner act: no script writes it.
   Write down that commit's full SHA as `QREV`, the **qualification commit**: it is the pin's provenance, and the release record names it.
   It is NOT the `--pin-rev` of later acceptances once anything under `$R7/verify` changed after it (a re-dating always does): those use
   the current reviewed head (step 6; 4 Dec 2026, Astra at `eca6fd06`).
5. **Check.** r11: once the pin commit is reviewed and recorded (step 4, and 'Revocation' for the record tag), run R8
   OWNER-PROCEDURE §A `ws-v7` with `PINREV=<the reviewed head: the commit afldb-gate-reviewed peels to, which holds the pin>` (4 Dec
   2026; right after the pin's review this may be `QREV` itself), then `ws-3.13`. Both lines must be PASS, and the off-host line must be
   `host=<M> role=offhost … qualification=pinned qual-sha256=<sha256 of the pin>`. Compare that `qual-sha256` with the COMMITTED pin,
   `git -C "$CK" show "$PINREV:$R9/offhost/QUALIFIED-ENDPOINT" | sha256sum` (`ws-v7` prints it too), not with any working-tree file.
6. **Release use.** The wrapper finds the pin at `../../review-fixes-r9-20261128/offhost/QUALIFIED-ENDPOINT` relative to its own
   directory. A release export must therefore keep repository paths and include both directories. r11: that export is `V7`,
   made once by `ws-v7` (`git archive --format=tar "$PINREV" $R7/verify $R9/offhost`), and it is the only one 4.6, the gate call and
   the confirm call run from. An export of `$R7/verify` alone has no pin, and G0 STOPs with
   `qualification=none`. Every G0 and VERSION verdict prints `qualification=` and `qual-sha256=`; the release record copies both.
   r10: the acceptance step names the commit: `afldb-gate-accept.sh --gate release-g0 … --pin-rev "$PINREV"` (OWNER-PROCEDURE
   'Saved evidence'), the same reviewed head `ws-v7` exported (4 Dec 2026: not `QREV` after a re-dating). Provenance, before `ws-v7`:
   `PP=$R9/offhost/QUALIFIED-ENDPOINT; [ -n "$QREV" ] && [ -n "$PINREV" ] && QB=$(git -C "$CK" rev-parse --verify -q "$QREV:$PP") && PB=$(git -C "$CK" rev-parse --verify -q "$PINREV:$PP") && [ "$(git -C "$CK" cat-file -t "$PB")" = blob ] && [ "$QB" = "$PB" ] && git -C "$CK" merge-base --is-ancestor "$QREV" "$PINREV" && echo "PASS pin provenance blob $PB" || echo "STOP pin provenance: the pin at PINREV is not the one QREV added on this history; re-qualify"`
   (4 Dec 2026, Astra R2 at `19dea057`: both pin blobs must exist and be the same Git object, and `QREV` must be an ancestor of
   `PINREV`. A missing pin on either side, an empty or unknown revision, unrelated history or changed bytes STOPs. The earlier form
   hashed `git show` output and printed PASS when both commits lacked the pin.)
   The checker's own message when `--pin-rev` is omitted still reads "the reviewed commit that adds the qualification pin". Read it
   as `PINREV`, the reviewed head above: the checker's bytes are pinned by `P_ACCEPT` at `REV`, so the wording changes at the next
   re-pin (QBS-7). A `QREV` given there after a re-dating is refused (`failed=pin`), as `qbs-redate-export-test.sh` case a-Q shows. The checker runs in the owner's clone, reads `QUALIFIED-ENDPOINT` from that commit with `git cat-file`, and
   requires: the commit exists in the clone; it holds the pin (an export of an older commit stays blocked: `failed=pin`); the pin's
   format is `afldb-offhost-qualification-v1` for production (a fixture never satisfies production acceptance); and its sha256
   equals the `qual-sha256=` of the 4.6 version check and of the G0 PASS.
7. **A pin counts only from a committed revision (R9-F-6).** The wrapper reads whatever `QUALIFIED-ENDPOINT` file is on disk, and it
   accepts any record whose bytes hash to `record-sha256`. It cannot tell a reviewed, committed pin from an untracked or edited file in a
   working clone. Steps 4 and 5 are therefore procedure, not something the wrapper enforces. r10: the gate checker's `--pin-rev`
   check binds the wrapper's `qual-sha256` to the committed pin, so an edited or untracked pin gives `failed=pin`; that the export
   really is `git archive` of that commit stays procedure. A `qualification=pinned` verdict is
   owner evidence only when the wrapper ran from the `git archive` export of step 6 (RUNBOOK §4.1a step 4 calls it `$V7`) of the committed, reviewed revision `<rev>`
   that the release record names, and when its `qual-sha256` equals `git show <rev>:$R9/offhost/QUALIFIED-ENDPOINT | sha256sum`. A
   verdict from a working clone, or one whose `qual-sha256` differs from the committed pin, is not owner evidence, even if it is PASS.

**Revocation.** Delete the pin (and commit) when any of Q1–Q5 stops holding: a new hypervisor or storage, a new admin, a key or
password that streamanator touched, the pull account gaining a privileged group, or a changed host key. G0 then STOPs again. To
re-qualify, follow §1–§4 again with a new record.

r11: revocation, supersession and every reviewed change take effect at acceptance through the **review record**. The authoritative
reviewed ref is `refs/heads/main` on `https://github.com/stuv1983/afldb.git`; the review record is the tag `refs/tags/afldb-gate-reviewed`
there, which Stu moves to a commit only after its review (`git tag -f -a afldb-gate-reviewed <commit> -m "<reviewer, date, scope>"`,
then `git push -f origin refs/tags/afldb-gate-reviewed`). To revoke a pin: commit its deletion (or a superseding pin), have it
reviewed, push it to `main`, move the tag to it. From then on every acceptance (`ws-accept`) asks the remote: a checker checkout still at
the old commit gives `failed=authority` (stale checkout), and an export (`V7`, `--pin-rev`) whose pin or wrapper packet `$R7/verify`
differs from the reviewed commit's gives `failed=pin`, and a `main` that moved past the tag gives
`failed=authority` (unreviewed tip), until the tag is moved after review. A workstation that cannot reach the remote gets
`failed=authority` (unreachable): acceptance is never decided from local copies alone.

## 5. What a qualified G0 PASS still does not establish

* The pull log's BEGIN, RECEIVED, HELD, END and RECEIPT lines (r10; r9: VERIFIED) are written by M's pull account. They are trustworthy only because Q5 shows that
  this account cannot reach M's root, and M's root is independent of streamanator (Q1–Q4). The dispatch (root cron's journal entry)
  and the check-time re-hash (root) do not depend on the pull account.
* G0a still rests on production's F1 (R8 OWNER-PROCEDURE Phases 0–4).
* The wrapper's refusal of streamanator is a name, address and `known_hosts` check. A pin that reached streamanator under another
  name and with a key that the owner's `known_hosts` does not record for streamanator would not be caught. The record and its review
  (§4.4) are the control for that.

## 6. Rehearsal evidence (development, not owner evidence)

The disposable-container harness `review-fixes-r7-20261128/verify-harness/` qualifies its off-host container only by **fixture**
(`--qualification-fixture`, `--rehearsal` transport only, `qualification=FIXTURE` on every verdict). Its scenarios k and l, and the
local wrapper test `tests/r9q-wrapper-test.sh`, are in `evidence/`. A fixture simulates independence. It is never evidence that any
machine is independent.
