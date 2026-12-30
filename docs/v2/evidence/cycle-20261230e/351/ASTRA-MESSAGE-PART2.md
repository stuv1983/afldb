# The message for the owner to send to Astra, part 2

**NOT SENT, and it cannot be sent yet.** The branch is local. First the owner publishes it; then, in a fresh clone of it, both checks must end as shown. Put the full commit of the branch in place of [REV] (twice). Copy what is between the lines.

```bash
bash docs/v2/evidence/cycle-20261230e/351/verify-astra-files.sh    # ASTRA FILES PASS 76
node tools/dev/publication.mjs 70bbb14527136515fae122b8c655794ed6b50a3b [REV] <file with the title and text of the pull request>    # Publication checks passed
```

This is a review of corrected, **undated** scripts. Dating them changes bytes again: six literals, new pins, every harness once more. That revision comes to you separately, before any approval.

---

Subject: AFLDB production release review (C10, part 2: answers to your part 1, with the writer guard)

Hi Astra,

Thank you for part 1. You ended it with FAIL. Here are the corrections and answers to all your findings. Nothing has been released, installed or approved.

Start with these, in this order:

- Repository: https://github.com/stuv1983/afldb.git, commit [REV]
- Answers, finding by finding: docs/v2/evidence/cycle-20261230d/351/RESPONSE-PART1.md
- File list with checksums: docs/v2/evidence/cycle-20261230e/351/ASTRA-FILES.tsv at [REV]

What is under review:

- Release candidate, unchanged and frozen: 3439bb3f3c5ebb369deb05b47315a0f8be7c8310
- Release scripts (C8 r8, undated): 7245b1bc5cc0cd7dda0ccb105919fd78fcc0dc79
- Script manifest SHA-256: f6dc1736d3b917a3d81c71341a189fbe68c23afde7c50d452bb211f99111b417

Your finding A11, no mechanical guard for the state "database at 119, old release serving", is now answered by a script. It stops the import role from logging in from before the migration until the new release is accepted. Please look hardest at these:

1. r1-writer-guard.sh: can it ever open the role in a wrong state, or leave it closed with no way out? Its clear reads the journal, health, build and event log on the host. The raw head, the 30 minutes of ticks, the public answers and the browser stay my statement. Is that enough?
2. One of the nine correction tools does not check which database role it writes as. We showed that, started with the owner's connection, it writes in spite of the guard. The frozen candidate cannot be corrected. The proposed control is a rule: nobody runs that tool with this candidate. Do you accept that, or do you require a new candidate? See cycle-20261230e/351/TOOL-COVERAGE.md and RECOVERY-DR5.md, "The label tool".
3. Tool coverage is not complete: six of nine ran completely, three in part. The table says exactly what was not run and why.
4. After a rollback the guard stays set, so imports and edits stop until the next accepted release. See ROLLBACK-DECISION-PAPER.md. The emergency lift is written down but not approved.
5. The migration row and the guard ran together on an isolated database, over a Unix socket: COMBINED-REHEARSAL.md. It lists what was stood in for.
6. pull-volume.sh and offhost-pull.sh, corrected after A14 to A18.

Not shown, because only production can show it: root's own call to the database there, the present state of the import role, the timers that are switched on, the installed update unit, and real sizes and times.

Still open and mine to decide: the guard on production and each emergency lift, OD-12, the backup statements A to F, option 4, and the date. I have accepted none of them.

Our own reviewer read these scripts twice. That was internal and is not a substitute for yours.

For each finding A01 to A21, and for the six points above, please reply with PASS, PASS WITH CONDITIONS or FAIL, any findings with severity, file and line, and the script revision you reviewed.

Thanks,
Stu

---

Publication check of the branch on 30 December: passed for every commit, the title and the text. Repeat it with the command above.
