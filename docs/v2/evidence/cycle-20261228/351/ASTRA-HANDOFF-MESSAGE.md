# The message for the owner to send to Astra (OD-6)

**Not sent.** Written 28 December 2026; replaces the 27 December message, which was never sent. Send it only after this branch is merged to `main` with a merge commit, because the revisions below must be reachable on GitHub. If `docs/v2/evidence/cycle-20261228/backup/OWNER-DECISION.md` has changed since `522a1b3a`, the packet and this message must be made again first. Copy everything between the lines.

---

Subject: AFLDB production release review (C10, part 1)

Hi Astra,

Could you please review the AFLDB production release packet? This is part 1. Nothing has been released, and I have not approved a release.

Start with this one document, which lists everything else:

- Repository: https://github.com/stuv1983/afldb.git
- Revision: 81b83d683733c29e7a7447775aed4cbea80e66ad
- File: docs/v2/evidence/cycle-20261228/351/ASTRA-C10-PACKET.md
- SHA-256: 0b26f56c707006cdb35d1619e994fc3862f8d3e186bb9b55aa3f50501344661f
- File list, ASTRA-FILES.tsv, SHA-256: 6ec43a225288b070a0d732b8120135d49d7d520c619170d911aa1e5b7ca5ee79

What is under review:

- Release candidate: 3439bb3f3c5ebb369deb05b47315a0f8be7c8310 (frozen)
- Release scripts: f60ee471d1fabd71cad41a65f4c558b7566b8de3
- Script manifest SHA-256: f47ad693fcbeebf9f1721109740474be205d520fe3b318dfe37c28ea486fe3be

About the backup gate: I will not buy another server, disk or storage plan. For preparation and testing only, I prefer option 4 of the four in section 2.7: my own workstation holds that day's dump, calculates the checksum itself and
compares it with production's answer. I have signed nothing, have not accepted the account compromise risk you raised, and your rules are unchanged: streamanator is still refused, and so is the owner-held copy. The proposed rule is in OWNER-DECISION.md, which the packet names. Please tell me whether you would accept it, and under what conditions.

Please look hardest at these three things:

1. Migration step 5a now moves two Git refs on the production server while it runs, then puts them back. This is a new kind of production write.
2. The new reboot check must never pass when it could not read something.
3. Rollback after migration 119 has been applied: the old release then runs on a newer database.

Two test harnesses were corrected after they failed: one was out of date, and one failed when a step fell across a whole second of the clock. Both corrections and their reasons are named in the packet, section 4. Please check that they are fair and that no check became weaker.

Your PASS of 4 December on the backup gate's verify packet (at 7918ef7b) still covers it; its files have not changed.

Two things do not exist yet, so please do not treat them as reviewed: the dated version of the scripts, and the backup endpoint, which depends on the policy I choose. They will come as part 2.

All other reviews so far were internal. They are not a substitute for yours, and I am not presenting them as your approval.

For each of sections 2.1 to 2.8, please reply with PASS, PASS WITH CONDITIONS or FAIL, any findings with severity and file and line, and the script revision you reviewed. If you can, tell me roughly how long you need
for part 1, and later for part 2, because the release date depends on it.

Thanks,
Stu

---
