# Low-usage cycle, 30 December 2026 (c1230): backups, security preparation and release readiness

One owner instruction of 30 December. **Production was not contacted. Nothing was installed on DEV; DEV was read only.** No live proxy, backup, account, credential, file permission or shared database was changed. CAND-M `3439bb3f` is unchanged, no migration was added, and **no approval is recorded:** D-R2, OD-1, G0, OD-12 and ISSUE-332 stay open.
Start: `main` `159d069e2`, DEV `b2ccfb52ed48-MbaNQ7-Lth4wnBFhZC7Am` (not changed by this cycle).

| Paper | For |
|---|---|
| [backup/APPROVALS.md](backup/APPROVALS.md) | six separate statements A to F, the remaining risks, the recovery key |
| [430/APPROVAL.md](430/APPROVAL.md) | the DEV proxy change |
| [332/DECISION.md](332/DECISION.md) | linking new players in 2027 |
| [351/OD-12.md](351/OD-12.md) | migration 119 |
| [351/RELEASE-CHECKLIST.md](351/RELEASE-CHECKLIST.md) | every step to an accepted release, with a timeline |
| [351/ASTRA-MESSAGE.md](351/ASTRA-MESSAGE.md) | the message to Astra, **not sent** |
| [OPEN-ISSUES.md](OPEN-ISSUES.md) | the 24 open issues |

The security runbook of this cycle is private and is not in the repository.

## Merged

| PR | What | Checked |
|---|---|---|
| #200 (352) | the nightly transfer gets a filesystem of a fixed size; new `pull-volume.sh` | emulated machine 52 of 52 in 3 starts; transfer fixture 38 of 38 (the 36 of 29 December and 2 new); 14 web-unit cases of the transfer |
| #201 (363, 451) | integration runs say how they ended; a failed browser journey keeps the host's side | 152 of 152 focused tests on Linux; three real Chromium pages, two made to fail |

One independent reviewer covered both in two rounds, and these papers: 11 findings, then 8 (none critical or high). **All corrected** before the merge, with new cases where a test could show them. No full integration or browser run: no application code changed.

**What the review found in the volume script** (never run on a real machine): a comparison that failed counted as "equal"; a mount that failed left its unit behind; the way back could not open the file after a power cut.

## ISSUE-363: why the run of 30 December looked like a success

An outer `timeout` of two hours ended the runner; the shell reported the status of its last command. Eight files failed in their clean-up: `DROP DATABASE` waits for a checkpoint, up to 204 s on the busy disk, and the hook had 30 s. Now the clean-up has 10 minutes of its own and names what the server waits for;
`--status` reads the run's own record, so a killed run answers `DIED` whatever a wrapper said; `--budget` refuses a time that is too short. Simulated: killed runner, interrupted run, timeout, crashed worker, failed clean-up around passed tests, left-over program. A killed runner also left its test program running; the next run now stops it. Limits of the tests themselves are unchanged.

## ISSUE-451: what the next failure will leave

Beside the trace: processor time of each browser process every second, load and disk pressure of the host, whether the page still runs script and still draws, long tasks and frames, load times, other busy programs, browsers left by earlier runs. In a simulation a page whose script hung for 12 s was recorded as one long task of 12,012 ms with a renderer at full load.
**The issue stays open. The exception of 30 December covered that one DEV release and is not extended.**

## Not done, and why

- Nothing was installed; every step above waits for its own statement.
- The row scripts for option 4 ([checklist](351/RELEASE-CHECKLIST.md), row 6) are not written.
- The volume was not tried on the real host: that needs root there. The emulated machine used the same Ubuntu version.
- The production proxy file is an assumption from the repository; its packet stops if the real one differs.
