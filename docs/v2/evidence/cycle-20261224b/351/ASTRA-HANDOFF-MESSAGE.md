# The message for the owner to send to Astra (OD-6)

**SUPERSEDED on 26 December 2026. Do not send this one; send [the new message](../../cycle-20261226/351/ASTRA-HANDOFF-MESSAGE.md).** The rest is kept as a record.

**Not sent.** Send it only after this branch is merged to `main` with a merge commit, because the revisions below must be reachable on GitHub. Copy everything between the lines.

---

Subject: AFLDB production release review (C10, part 1)

Hi Astra,

Could you please review the AFLDB production release packet? This is part 1. Nothing has been released, and I have not approved a release.

Start with this one document, which lists everything else:

- Repository: https://github.com/stuv1983/afldb.git
- Revision: 9a903efa74eaf3a538336138ba75b6bff5c1c61e
- File: docs/v2/evidence/cycle-20261224b/351/ASTRA-C10-PACKET.md
- SHA-256: c937b1525f54df61d9e8b20e3561b7bc4022b3cce9e507ada755b5495c61fff1
- File list, ASTRA-FILES.tsv, SHA-256: 786fd911c362d4b817bf36e3244d22c5d99033fb6ce861122c00986aa3600932

What is under review:

- Release candidate: 3439bb3f3c5ebb369deb05b47315a0f8be7c8310 (frozen)
- Release scripts: f60ee471d1fabd71cad41a65f4c558b7566b8de3
- Script manifest SHA-256: f47ad693fcbeebf9f1721109740474be205d520fe3b318dfe37c28ea486fe3be

Please look hardest at these three things:

1. Migration step 5a now moves two Git refs on the production server while it runs, then puts them back. This is a new kind of production write.
2. The new reboot check must never pass when it could not read something.
3. Rollback after migration 119 has been applied: the old release then runs on a newer database.

Your PASS of 4 December on the backup gate's verify packet (at 7918ef7b) still covers it; its files have not changed.

Two things do not exist yet, so please do not treat them as reviewed: the dated version of the scripts, and the proof that the off-site backup machine qualifies. They will come as part 2.

All other reviews so far were internal. They are not a substitute for yours, and I am not presenting them as your approval.

For each of sections 2.1 to 2.8, please reply with PASS, PASS WITH CONDITIONS or FAIL, any findings with severity and file and line, and the script revision you reviewed. If you can, tell me roughly how long you need
for part 1, and later for part 2, because the release date depends on it.

Thanks,
Stu

---
