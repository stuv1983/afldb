# Off-host endpoint qualification record: TEMPLATE (ISSUE-351)

Prepared 2026-12-05 by Claude as a skeleton only. **It names no host, holds no pin and qualifies nothing.** The procedure, and
every command whose output belongs below, is `docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r9-20261128/offhost/QUALIFY-OFFHOST.md`
(cited as Q); this file only lays out the slots Q §4 step 1 asks the record to hold. Q governs on any difference.

Use: the owner copies this file to `review-fixes-r9-20261128/offhost/records/QUALIFICATION-<host>-<YYYY-MM-DD>.md`, fills every
slot from M's console or admin path, deletes this preamble, and computes `sha256sum` of the final file for the pin's
`record-sha256` (Q §4 steps 1 and 3). Leave out secrets: no passwords, no private keys, only fingerprints (Q §4 step 1).

**The hashed record holds only evidence that exists before hashing.** Three items come later and must NOT be written into it,
because any edit after hashing breaks `record-sha256` and so the pin:

1. the second reader's verdict on the record and on the diff (Q §4 step 4), which reviews the final, hashed bytes;
2. `QREV`, the full SHA of the commit that adds the record and the pin (Q §4 step 4);
3. the `ws-v7` (with `PINREV`) and `ws-3.13` lines, run after the pin commit is reviewed (Q §4 step 5).

Record those in the separate sitting or release record that names `QREV` (Q §4 step 4: "the release record names it"), with the
record's file name and its `record-sha256`, so the qualification record itself is never touched after hashing.

---

# Qualification record: `<host>`, `<YYYY-MM-DD>`

| Field | Value |
|---|---|
| Host (kernel host name, the RESULT line's `host=`) | `<host>` |
| Address the wrapper connects to (IP literal preferred, Q §4 step 2) | `<address>` |
| Who administers M (and its hypervisor, if any) | `<name/role>` |
| Owner | Stu |
| Second reader nominated (independent reviewer; the verdict goes in the separate record, see the preamble) | `<name>` |

## Host key

- Ed25519 fingerprint read at M's console and written on paper: `SHA256:<43 chars>`
- `$KH` line for M (from `q-enrol`, r11) and `ssh-keygen -lf "$KH"` output, compared with the paper fingerprint (Q §4 step 2):

```text
<paste>
```

## Q1 — not a VM or container on streamanator, nor on a hypervisor streamanator or its `arm` administers

```text
<systemd-detect-virt; sys_vendor/product_name; hostnamectl; hypervisor VM list and admin accounts/tokens if a VM>
```

Statement naming who administers the hypervisor (or "physical machine"): `<sentence>`

## Q2 — no storage streamanator mounts, exports or administers; only local devices; `/mnt/ssd/afldb-offhost-prod` on one of them

```text
<findmnt -o SOURCE,TARGET,FSTYPE,OPTIONS; lsblk -o NAME,TYPE,SIZE,MODEL,SERIAL>
```

## Q3 — every administrative credential originated on the workstation or on M

| authorized_keys file | Fingerprint | Generated on (workstation / M) |
|---|---|---|
| `/root/.ssh/authorized_keys` | | |
| `/home/<admin>/.ssh/authorized_keys` | | |
| `/home/arm/.ssh/authorized_keys` | | |
| `/etc/ssh/afldb-verify/authorized_keys` | | |

Statement that no password was stored on streamanator and that M's root and admin keys appear nowhere under streamanator's `/home/arm`: `<sentence>`

## Q4 — no administrative route from streamanator

```text
<sshd -T key lines; firewall rules restricting SSH sources>
```

## Q5 — local pull account `arm` not root-equivalent (R8 owner checks on M)

```text
<full output, ending with the OWNER CHECKS RESULT line>
```

Written acceptance of each group-D id reported UNKNOWN as not applicable (M runs no PostgreSQL):

| Check id | Accepted as not applicable (owner initials, date) |
|---|---|
| D0 | |
| D4 | |
| `<any other group-D id reported UNKNOWN>` | |

Any other FAIL or UNKNOWN blocks qualification (Q §1, Q5).

## Q6 — verifier installed through M's independent admin path (Q §2)

```text
<install output and check output>
```

## Q7 — first scheduled 03:10 pull and candidate evidence (Q §3, §3a)

Night of `<YYYY-MM-DD>` (not the first Sunday of October, Q §3).

```text
<candidate-version output, with its exit line (exit 3 COMPLETE)>
```

```text
<candidate-g0 <date> output, with its exit line (exit 3 COMPLETE)>
```

## End of record

This line is the last line of the record. Hash the file now (Q §4 step 1). The second reader's verdict, `QREV` and the `ws-v7` /
`ws-3.13` lines go in the separate sitting or release record (see the preamble), never here.
