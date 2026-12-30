# The message for the owner to send to Astra (OD-6), part 1

**NOT SENT.** It replaces the message of 28 December, which was never sent. The packet itself is unchanged; this message and the [current file list](ASTRA-FILES.tsv) correct what has changed since.
Before sending, run these two in a fresh clone of `main`. If either does not end as shown, or if a file of the list has changed since, do not send:

```bash
bash docs/v2/evidence/cycle-20261230b/351/verify-astra-files.sh      # ASTRA FILES PASS 130
bash docs/v2/evidence/cycle-20261230b/351/b21.sh                   # B21 PASS
```

Checked on 30 December: list 130 of 130; the 20 checksums of the packet folder; B21 PASS on 17 branches. Put the full commit of `main` that you checked in place of [REV] (twice). Copy everything between the lines.

---

Subject: AFLDB production release review (C10, part 1)

Hi Astra,

Could you please review the AFLDB production release packet? This is part 1. Nothing has been released, and I have not approved a release.

Start with these two, in this order:

- Repository: https://github.com/stuv1983/afldb.git
- Packet: docs/v2/evidence/cycle-20261228/351/ASTRA-C10-PACKET.md at 5d7e3922d6744a281eab008f327870669d466e3e, SHA-256 591a2ee7b48632fa689b376e6a0d47ef6cfce7e1c29fca1fa8469c9ec28d69a2
- Current file list: docs/v2/evidence/cycle-20261230b/351/ASTRA-FILES.tsv at [REV], SHA-256 c62b292464e597b67b0ee8fe733c3390b60c5c5251f025c5205c44e22d9f1e35. Use this one instead of the list named in the packet.

What is under review, unchanged since 28 December:

- Release candidate: 3439bb3f3c5ebb369deb05b47315a0f8be7c8310 (frozen)
- Release scripts: f60ee471d1fabd71cad41a65f4c558b7566b8de3
- Script manifest SHA-256: f47ad693fcbeebf9f1721109740474be205d520fe3b318dfe37c28ea486fe3be

What changed since the packet was written:

- The nightly pull script (tools/maintenance/offhost-pull.sh) has size, count and time limits, and now also refuses a directory that does not have its own filesystem of a fixed size. The new tools/maintenance/pull-volume.sh makes that filesystem. Both are in the list. Neither is installed.
- The approval text proposed to me for the backups is now split into separate statements A to F, with a renumbered table of risks. I have sent none of them: docs/v2/evidence/cycle-20261230b/backup/APPROVALS.md at [REV], SHA-256 fbaf48bcd028fe389056a50975ac6cc3e5544d464f97d0be0e47062d8d7c0832. The proposed rule for the release gate, OWNER-DECISION.md, is word for word the one the packet names.

About the backup gate: I will not buy another server, disk or storage plan. For preparation and testing only, I prefer option 4 of the four in section 2.7: my own workstation holds that day's dump, calculates the checksum itself and compares it with production's answer. I have signed nothing, have not accepted the account compromise risk you raised, and your rules are unchanged: streamanator is still refused, and so is the owner-held copy. Please tell me whether you would accept the rule, and under what conditions.

Please look hardest at these four things:

1. Migration step 5a now moves two Git refs on the production server while it runs, then puts them back. This is a new kind of production write.
2. The new reboot check must never pass when it could not read something.
3. Rollback after migration 119 has been applied: the old release then runs on a newer database.
4. pull-volume.sh, which will run as root on the computer that holds the copies: can any path lose or hide a verified copy?

Two test harnesses were corrected after they failed: one was out of date, and one failed when a step fell across a whole second of the clock. Both corrections and their reasons are named in the packet, section 4. Please check that they are fair and that no check became weaker.

Your PASS of 4 December on the backup gate's verify packet (at 7918ef7b) still covers it; its files have not changed.

Three things do not exist yet, so please do not treat them as reviewed: the dated version of the scripts, the row scripts for option 4, and a published version of the changed verifier. They will come as part 2.

All other reviews so far were internal. They are not a substitute for yours, and I am not presenting them as your approval.

For each of sections 2.1 to 2.8, please reply with PASS, PASS WITH CONDITIONS or FAIL, any findings with severity and file and line, and the script revision you reviewed. If you can, tell me roughly how long you need for part 1, and later for part 2, because the release date depends on it.

Thanks,
Stu

---
