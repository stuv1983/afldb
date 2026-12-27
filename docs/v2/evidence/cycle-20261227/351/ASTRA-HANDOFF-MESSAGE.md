# The message for the owner to send to Astra (OD-6)

**Not sent.** Written 27 December 2026; replaces the 26 December message, which was never sent. Send it only after this branch is merged to `main` with a merge commit, because the revisions below must be reachable on GitHub. Copy everything between the lines.

---

Subject: AFLDB production release review (C10, part 1)

Hi Astra,

Could you please review the AFLDB production release packet? This is part 1. Nothing has been released, and I have not approved a release.

Start with this one document, which lists everything else:

- Repository: https://github.com/stuv1983/afldb.git
- Revision: ae5d54b40485051596619fd8a9f03c8be3f5ddfd
- File: docs/v2/evidence/cycle-20261227/351/ASTRA-C10-PACKET.md
- SHA-256: 7ee013a71f92105f8c25407fb753872780b805557a9eafd814cf5aa1fa7b1e46
- File list, ASTRA-FILES.tsv, SHA-256: a9e35c2cda5f4ef3fbbe7da8806ad683810292eaa8836da7a4bf3351551b0094

What is under review:

- Release candidate: 3439bb3f3c5ebb369deb05b47315a0f8be7c8310 (frozen)
- Release scripts: f60ee471d1fabd71cad41a65f4c558b7566b8de3
- Script manifest SHA-256: f47ad693fcbeebf9f1721109740474be205d520fe3b318dfe37c28ea486fe3be

One thing has changed in direction. I will not buy another server, disk or storage plan, and would like to use the disks already attached to my home server, streamanator. I have not accepted the account compromise risk you raised and have not chosen a backup policy yet. Your rules for the backup gate
are unchanged: streamanator is still refused. The four options and their remaining risks are in section 2.7. Please tell me what you think of them, and what conditions you would set if I chose one that is not independent.

Please look hardest at these three things:

1. Migration step 5a now moves two Git refs on the production server while it runs, then puts them back. This is a new kind of production write.
2. The new reboot check must never pass when it could not read something.
3. Rollback after migration 119 has been applied: the old release then runs on a newer database.

One test harness was out of date and failed when it was run again; its correction is in the packet, section 4. Please check that it is a fair correction.

Your PASS of 4 December on the backup gate's verify packet (at 7918ef7b) still covers it; its files have not changed.

Two things do not exist yet, so please do not treat them as reviewed: the dated version of the scripts, and the backup endpoint, which depends on the policy I choose. They will come as part 2.

All other reviews so far were internal. They are not a substitute for yours, and I am not presenting them as your approval.

For each of sections 2.1 to 2.8, please reply with PASS, PASS WITH CONDITIONS or FAIL, any findings with severity and file and line, and the script revision you reviewed. If you can, tell me roughly how long you need
for part 1, and later for part 2, because the release date depends on it.

Thanks,
Stu

---
