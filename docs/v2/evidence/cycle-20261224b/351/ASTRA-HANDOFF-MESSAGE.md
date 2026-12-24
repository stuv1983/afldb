# The message for the owner to send to Astra (OD-6)

**Not sent.** Send it only after this branch is merged to `main` with a merge commit, because the revisions below must be reachable on GitHub. Copy everything between the lines.

---

Subject: AFLDB production release review (C10, part 1)

Hi Astra,

Could you please review the AFLDB production release packet? This is part 1. Nothing has been released, and I have not approved a release.

Start with this one document, which lists everything else:

- Repository: https://github.com/stuv1983/afldb.git
- Revision: 91f411926582a448e4f4a81ae64b62857a875505
- File: docs/v2/evidence/cycle-20261224b/351/ASTRA-C10-PACKET.md
- SHA-256: 0adaf3d6eb576489f8652307f427dcd263bed1b4f0f72de2226762e83f333da5
- File list, ASTRA-FILES.tsv, SHA-256: fa2c78332d300f5ec287fe1c511a4c644e7defd845b7b0b6ef2c704bd2875cff

What is under review:

- Release candidate: 3439bb3f3c5ebb369deb05b47315a0f8be7c8310 (frozen)
- Release scripts: ee9aa209c6e84650cae541267fd7e7c107b26ce4
- Script manifest SHA-256: 0eacb74a434fc43cb966f7b825b0fa1df32390927f19e3df082a61d21a6ddf03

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
