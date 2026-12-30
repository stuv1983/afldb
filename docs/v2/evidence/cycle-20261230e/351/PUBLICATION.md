# What the publication check refused, and how it was settled

ISSUE-351, 30 December 2026. Tool: `tools/dev/publication.mjs`, unchanged. No exemption, no hook switched off, no published history touched. **Nothing was pushed.**

| Found | Where | Now |
|---|---|---|
| an example with the real folder of the backup copies | OWNER-PROCEDURE, one sentence | "a file named …, on this workstation's own disk" |
| the path of a key as a test argument | `wrapper-cases.sh`, case O58 | an empty file of the test's own |
| the backup folder in a printed expectation | RUNBOOK row 5a, twice in one line | `<BACKUP_ROOT>` |
| a sample path in fixture text | `rehearse-d4.sh` | an example path |
| the path of the service's environment file | the new part of `r1-writer-guard.sh`, found by the reviewer | gone: the script asks systemd which file the service uses |

The first four were also in the history of the 21 local commits, and the check reads every commit. So a new branch starts at the published base `70bbb1452`:
its first commit `d9849d293` has the files of the last old commit, `7a66536d1`, and differs in **exactly these four lines**.
**One of them broke its test:** the first replacement named a key file that does not exist, and the wrapper refuses that before it reaches the rule of case O58 (74 of 75). A later commit on this branch corrects it; the suite then gives 75 of 75 (89, 75, 100 and 24 in its four parts). The old branch and its bundle are kept as they were.
The scripts and manifest of C8 r7 are byte for byte the same in both.

**Checked:** identities, messages, evidence and the patch of every outgoing commit, and the title and text of the proposed pull request. Result for the final commit: see the last line of the [message](ASTRA-MESSAGE-PART2.md).
Printed output is published only as result lines; raw transcripts stay private.
