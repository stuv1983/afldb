# Workstation copy of the backup archive: test record (AFLDB-ISSUE-352)

27 December 2026. Program: `tools/maintenance/archive-workstation/`; runbook: `docs/runbooks/backup-archive-workstation.md`. **Nothing is installed, no account, task
or real key was made, and the owner has not approved it.** It satisfies no release gate.

## Results

The first version (round 1) got an independent review: merge with fixes, 1 high, 2 medium, 9 low. This is the corrected version (round 2), tested again on
27 December 2026 in the tree of the commit that adds this file.

| Test | Where | Result |
|---|---|---|
| `npx vitest run tests/archive-workstation.test.ts` (74 harness cases, 1 harness check, 8 text contracts) | Windows PowerShell 5.1 | 82 passed, 0 failed, 1 skipped, exit 0 |
| `mutants.ps1`: 76 single protections removed in turn | Windows PowerShell 5.1 | 73 noticed, 0 survived, 3 equivalent (below), exit 0 |
| `loopback-server.sh` with `loopback.ps1`: real sftp | the Windows OpenSSH client to an sshd of its own on the Linux host's loopback | 20 passed, 0 failed |
| typecheck, lint gate | Windows | exit 0, exit 0 (ratchet: 338 known errors, none new) |
| full DB-free suite, **round 1 only** | Linux, Node 22.23.2 | **exit 1**: 15,231 passed, 20 failed, 28 skipped |
| the four files with those failures, and this one, with the source snapshots in place, **round 1 only** | Linux, Node 22.23.2 | 387 passed, 0 failed, 3 skipped, exit 0 |

The 20 failures were all "required git-ignored source snapshot is missing" (`docs/testing.md` section 3) in the fresh checkout. Its skips: the 27 listed there and
one in `fitzroy-acquisition`, whose witness bytes were not staged. **On Linux nothing was repeated in round 2**: the changes are in this program, its tests and
its documents only.

The skipped test compares the format with the archive tool's source and runs once both are in one tree. The real transfer used that tool's own export code
(its commit cdd439f4): names, checksums and manifest agree.

## What is real, what is simulated

- **Real:** files, hashes, receipts, locks, a second process at the same time, a process killed during a download, junctions, a substituted drive letter,
  limits on a program that hangs, prints or writes without end, the task templates and the notification text in Windows' own parsers (parsed only, not
  registered or shown). Over real sftp: first and next fetch, wrong pinned host key, no pinned host key, unknown client key, server gone, no manifest, a file gone
  meanwhile; and that the restricted key can not write, delete, rename, create, change modes or run a command.
- **Simulated:** truncated or altered transfers, disk full, free space, drive kinds (network, removable, USB, FAT), clock changes, months passing, a stop between
  rename and receipt, a failing alarm route.
- **Not tested:** see the runbook, section 11. Most important: the separate Windows account and the registered tasks, because both need an installation.

- **Rights of the key:** the runbook's own commands on a throw-away key, to which two other groups had been given rights: refused by OpenSSH before, accepted after,
  exactly three accounts left. The test's account stood for the fetch account; giving the file to Administrators needs an elevated console and was not tested.
- **The fetch by hand (`ArchiveFetch`):** only its steps, with the Task Scheduler commands replaced. No task was registered.

## Mutants that no case notices, on purpose

Three, because another check gives the same result: size (the checksum), drive type (the bus), marker present (its content). The list is the author's own; the
review found five more that survived in round 1. They are in the list now.

## Found by the real sftp test, not by the simulation

1. `sftp -q` hides the reason of a failure, so a wrong host key looked like a lost connection. The option was removed.
2. The Windows client lists files with `*` in the mode and `?` as link count. The parser and the simulation now use the real form.
3. Windows OpenSSH refuses a private key when an account other than the running one, SYSTEM or Administrators has rights on it. The runbook of round 1 got this
   wrong (found by the review): the creator kept its rights, and a fetch from the administrator's console was refused. Now the list is replaced and every fetch
   runs as the fetch account.

## Known gap

The fetch key is read only, but the export directory is a start directory, not a wall: with the key one can also read files that every local account of the
server can read (seen in the test). The key must therefore belong to an account of its own, and the runbook has a check of what that account can read before the
key is activated. A read-only bind mount with `ChrootDirectory` would be a wall; it changes the server's configuration and is the owner's choice. Neither was tested.
