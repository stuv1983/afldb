# Workstation copy, decryption check and largest losses (AFLDB-ISSUE-352)

28 December 2026, cycle c1228. **Nothing is installed, scheduled or accepted; D-R2, OD-1 and G0 stay open.** No real alarm, notification, event, task or mail was produced. All dumps and keys in the tests are synthetic.
Decision text: [OWNER-DECISION.md](OWNER-DECISION.md). Installation: `docs/runbooks/backup-installation.md`. Server tool: [../backup-limits/README.md](../backup-limits/README.md).

## 1. The decryption check: what was weighed

The workstation cannot tell a good encrypted file from a useless one: anyone can encrypt to a public key. Two things are needed that streamanator does not have: the **private key**, and a **checksum from
production itself**. Without the second, an intruder who sends altered dumps, correctly encrypted, is not found at any frequency.

| Way | Frequency | Verdict |
|---|---|---|
| every three months, by hand (server's runbook alone; alarm at 100 days) | up to about 100 days | far too long |
| monthly, one file, by hand (27 December) | 5 weeks | too long |
| automatic, with the recovery key on the workstation without a passphrase, or kept by Windows for an account | daily | **rejected:** the key would lie there unprotected, and it would still compare only with what streamanator says |
| automatic, with a second key for checks only | daily | rejected: the same, and it does not show that the *recovery* key opens the file |
| fetch the plain dump and encrypt it on the workstation | daily | rejected: the fetch key would then read personal data in plain text; altered dumps still not found |
| a prompt at every unlock | daily | rejected: a passphrase asked for many times a day is soon typed into any window, or dismissed unread |
| **one attended check of everything that is new; request on day 3, alarm after day 7** | **3 days** | **chosen.** One passphrase and one paste, whatever the number of files |
| production signs and encrypts each dump itself | daily, automatic, no key on the workstation | the real cure, for later: it changes production's backup (decision document, section 10, no. 5) |

Automatic and daily, without any key: every kept file is read again; a new file must name the owner's encryption key as a recipient (refused with 40 otherwise). That finds faults and careless changes, not an intruder.

**Key protection.** The path and passphrase are typed for each check. They are no setting, argument or log line. The key goes into a temporary keyring that only SYSTEM and Administrators can
read, still under its passphrase, and is removed at the end. The dump is hashed as it is decrypted, never stored. **Limit:** someone who controls the workstation can catch all of it.

**The anchor has a condition.** Production's checksum proves that a file is what production dumped, not that production was untouched. While production's administration key works on streamanator, its data can be changed before the
dump is made. So the figures below for a takeover hold **only once that key is replaced and gone from streamanator, and only if production was not already changed before the replacement**; the runbook makes the replacement a condition of step 7, the first comparison, with one look by the owner at production's accounts, keys and timers.

**A check that leaves something open is no success (66):** the newest file, and every file of the days for which lines were given, must be proved. Older files that stay unproved are counted in the last line of the check.

**Proved files are counted by themselves.** Before this correction an unproven file older than the last proved one could take a place in the 90/52/60 rule; in the review's synthetic run a month of useless files cost 26 of 96 proved ones. Now the rule is
applied to the proved files alone, and once more to everything beside it. Unproven files have a limit of their own, 20 of the 40 GiB; when it is reached nothing more is taken and an alarm comes (16).

**Each emergency copy of the key** must be used in a check every 100 days, or alarm 65 comes: that is the check that the key is available.

## 2. Recovery objectives

| | Objective | Basis |
|---|---|---|
| recovery point, ordinary failure | 24 hours | nightly dump; about 25 h in practice, 49 h after one missed pull |
| recovery point after a takeover of streamanator and loss of production | 5 days with the check when asked, **administration key replaced** | section 3 |
| recovery time, database on an intact host | 1 hour, attended | `docs/backup-restore.md`; a restore itself was measured in seconds |
| recovery time from the workstation copy | 2 hours, attended | the same plus decryption and copying; **estimate, not rehearsed** |
| recovery time, production host lost | 1 day | **estimate, never rehearsed** |

## 3. Largest loss of data, by scenario

For data that cannot be loaded again. "Before" is the design of 27 December, itself not installed. Alarms are assumed to be read the same day. **Every row about a takeover assumes that production's administration key is replaced and gone from streamanator and that production was not changed before the replacement; otherwise no figure holds: a bad dump can carry a matching checksum.** Server rows in detail: `../backup-limits/README.md` section 4.

| Scenario | Before | After | Shown by |
|---|---|---|---|
| production lost, all else healthy | about 25 h; 49 h after one missed pull | same | schedule |
| production and streamanator's disks lost (not a takeover) | up to 3 days, then alarm | same: the newest workstation copy; usually 1 day | cases `dead-server`, `watch` |
| production's dump lacks rows of small tables | unnoticed; an older generation may have them | held the same morning (52) when a table is empty or missing, or lost more than 2 % (any row, below 50 rows): the proven dumps before it stay. **2 % or less: not noticed** | server: `../backup-limits/README.md` sections 3 and 4 |
| nightly dump does not restore | up to 8 days unnoticed | about 2 days | server: daily restore |
| encryption makes useless files, no attacker | 5 weeks (monthly test), 100 days (quarterly) | as the first row: refused when written. **Except a wrong recovery key installed with its own fingerprint:** found by opening a real dump with the real key, a condition of acceptance, then by each check | server: one-time key; here `wrong-recipient` |
| a file on the workstation decays | up to 8 days unnoticed; other copies have it | up to 1 day unnoticed; no loss | `damaged-old`, `damaged-newest` |
| **streamanator taken over, copies stop,** production lost too | about 4 days | about 4 days | `silent-server` |
| **streamanator taken over, useless files,** production lost too | **about 5 weeks** with the monthly test, **about 100 days** with the quarterly one | **about 5 days** (check on day 3, newest file up to a day old); **about 9 days** when only the alarm is obeyed (day 8) | `check-useless`, `check-reminder` |
| the same with altered dumps, or old ones under new names | the same | the same 5 and 9 days, **only if production's checksums are entered** | `check-altered`, `check-without-production` |
| a check is skipped or late | unlimited | **one more day of loss for each day:** about 16 days when the last check is two weeks old, about 32 after a month. The alarm is repeated daily; nothing newer than the last proved file is deleted | `check-reminder`, `retention-missed-test` |
| the workstation is off for N days in the takeover case | N days plus the above | same; the server's mail after 4 days helps only if the server is honest | - |
| the workstation stops copying unnoticed, streamanator healthy | no loss, unnoticed | no loss; mail after 4 to 5 days | `afldb-archive-taker.sh` |
| the workstation lost | no loss; production and streamanator have theirs | same | - |
| the workstation taken over | not covered | same; its compromise is not covered | - |
| useless files arrive for a month, then a good one is proved | up to 26 of 96 proved files deleted in a synthetic run | no proved file is deleted for them | `useless-displace-nothing`, `unproven-limit` |
| a renamed or invented newest file | the check ended as a success | error 66 | `check-newest` |
| recovery key lost **and** all plain copies gone | everything | same; an unreadable copy of the key is noticed within 100 days | `key-copies` |
| fire or theft at home and loss of production together | everything | same: there is no third place | not covered |

**The check cannot be forced.** 5 days is what a followed routine gives, not a guarantee.

## 4. The computer that is not always on

It need not be on at night. Shutdown, sleep, missed runs, outages, double runs, broken downloads and a full disk: table in `backup-archive-workstation.md` section 1. New here: a run every four hours instead of one a day;
hours of sleep no longer count as transfer time; `Watch` waits for the fetch after a long time off.

**Watching each other.** The workstation notices a silent server. New: the server notices a workstation that reads nothing, from its own journal. It gets no access to the workstation and believes nothing the workstation says.
**Not covered:** both off; mail dead while the rest works; a server that is taken over; what the workstation did with the bytes.

## 5. Tests

| Test | Where | Passed / failed / skipped, exit |
|---|---|---|
| `tests/archive-workstation.test.ts`, `tests/test-run.test.ts` | Windows PowerShell 5.1 | 121 / 0 / 3, exit 0 (100 cases of the harness among them) |
| the two and `tests/archive-tool.test.ts` | Linux, Node 22.23.2 | 157 / 0 / 1, exit 0 |
| `mutants.ps1`, the full list in one run on the final program: 119 single protections removed. One entry no longer fitted the source since an earlier change; corrected and run by itself | Windows | 115 noticed, 4 expected (another check gives the same result), 0 survived |
| `loopback-server.sh` with `loopback.ps1` | Windows OpenSSH to an sshd of its own on the Linux host's loopback | 22 / 0 / 0, repeated with the merged archive tool. Includes a check of three files (2 s), and `afldb-archive-taker.sh`: 61 before a dump was read, 0 after |
| typecheck, lint gate | Linux | exit 0, exit 0 (ratchet: 338 known errors, none new) |
| full DB-free suite, `npm run test:unit` | Linux, Node 22.23.2, venv, all snapshots | **not run on this branch:** the final validation runs it on `main` |

**Mutants.** An earlier run (96) had three survivors. Two were holes in the tests, now closed: the check without an administrator, and the size limit, which gpg's own limit had hidden. The third is equivalent: a folder made with
an access list of its own inherits nothing; leaving that list out is noticed. In the merged run one mutant (`Watch` started without `-Operational`) waited half an hour for a fetch; its process was stopped by hand, the case now
gives it a finished run, and both mutants of that kind were noticed when run again.

**Found by an independent review, now fixed, each with a case and a mutant:** unproven files displaced proved ones; a check with an unproved newest file ended as a success; a file dated in the future hid that nothing new came; a check in the
evening was asked for a day late. Six protections had no test: reading the files again before a check, the comparison with an earlier test, a test dated in the future, clearing the passphrase, and the test-run guard of both server scripts.

**Found by the tests, now fixed:** in a console set to UTF-8 a byte order mark went before the first command of sftp and before the passphrase, so a right passphrase was called wrong (case `utf8-console`); a temporary folder with a long path makes gpg fail as if the key were bad (own message now); after a good check, `Watch` went on complaining until the next fetch;
`loopback-server.sh` no longer fitted the archive tool; the list in `tests/test-run.test.ts` lacked the archive tool's second alarm script.

**Real:** gpg with throw-away keys, files, rights of the keyring, processes, the sftp transfer and its journal lines. **Simulated:** clock, sleep, months, free space, the server in the cases (not in the loopback run), the
answers of the person, the administrator console.
**Not tested, because it needs an installation:** a check in an elevated console, the registered tasks and Windows making up a missed run, a notification seen by a person, the taker as a system unit and inside the wall,
`systemctl show` in the nightly check, real mail. The runbook makes each of them a step with a stop point.

**Dry run of the runbooks:** all shell and PowerShell blocks parse; `systemd-analyze verify` on the units found only the programs that are not installed; the key commands of steps 3 and [S 3], the closed keyring and the removal from the ordinary keyring ran with a throw-away key on Windows; the restore of step 7 ran on Linux with a synthetic dump. The blocks before step 0 (replace the running copy, the comparison, the way back) ran on Linux with an invented script and repository, not on the real pull. The key list before step 7 ran on Linux with invented accounts and keys (two restricted keys, a writable `rrsync`, `restrict` alone, an indented line, other options, a hardware key, a second file name, another folder by `Match`): all shown, none with its key. The test of a refused key ran against an sshd of its own: an accepted key with a passphrase says `Permission denied` like a refused one, and only `Server accepts key` tells them apart; an unreadable file, and an old format under a passphrase without its `.pub`, look refused although they are allowed. So the condition is the comparison of fingerprints; its list was tried with a wrong `.pub` beside a key. The closed folder of the working copy refused an ordinary console on Windows; copying into it and changing the owner need an administrator console and **were not run**.
