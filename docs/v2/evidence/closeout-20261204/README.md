# Closeout run, 4 December 2026

**Authority.** The owner's brief of 4 Dec 2026 authorises:
- one fresh, one-off production backup to the USB drive at `streamanator:/mnt/backup`;
- repository preparation, DEV rehearsals, pushes and review PRs;
- the conditional merge of PR #9 as a historical record, with the tag move if the reviewed-tag process applies.

Requirements for production installs, access changes, endpoint qualification, promotion, rollback and the R6 reboot are unchanged. Release and R6 stay **NO-GO**.

This record holds no production data rows or credentials: only names, sizes, hashes and the aggregate parity values that `restore-test.sh` prints.

## 1. One-off USB backup of `afldb_prod` (recovery evidence)

A manual copy is **recovery evidence only**. It is not a scheduled-transfer receipt (ISSUE-352, the 03:10 pull), and it is not off-host endpoint qualification (ISSUE-351, `QUALIFY-OFFHOST.md`). The USB drive hangs off streamanator, which is refused as an endpoint (its `arm` is root-equivalent).

### Mount check (streamanator, 2026-12-04 12:09 AEDT, as `arm`)

| Item | Value |
|---|---|
| Host | `streamanator` (DEV host; the O-5 second-copy disk, production record 2026-10-31 §1) |
| Mount | `/mnt/backup` is a mountpoint |
| Device | `/dev/sdg1` on `sdg`, transport `usb`, model "Portable SSD", 931.5G |
| Filesystem | ext4, UUID `4bc4fb8d-b3eb-466a-b5f4-42806ec83d3c` (the recorded O-5 UUID), `rw,relatime` |
| Space | 983,349,346,304 B total; 439,984,922,624 B available (53% used) |
| Ownership | `/mnt/backup` is `root:root 0755`. Existing `bootstrap/`, `nightly/` and `lost+found/` are untouched. The 31 Oct folder `backup(2026-10-31)/` is no longer present |

**Blocked at publication:** `arm` cannot create `/mnt/backup/afldbBackup(4-12)`. sudo needs a password, and no privilege route around that was used. The owner creates the folder (see §5). Nothing was written on the drive.

### Dump (production, one SSH session as `arm`, no sudo)

| Item | Value |
|---|---|
| Method | `tools/maintenance/backup.sh --dir /home/arm/backups/afldb-usb-20261204T011012Z --keep 1000` (R0 method; new directory, nothing pruned). Role `afldb_backup` (from `AFLDB_BACKUP_DATABASE_URL`); source database checked as `afldb_prod` before the dump |
| Production checkout | `17822b29e6de2b6248cd7ada4221800fd81e0003`, clean; `backup.sh` sha256 `df609046…be3be` |
| File | `afldb_prod-20261204-121012.dump`, **30,024,641 bytes**, mode 0600, directory 0700 |
| Created | archive header 2026-12-04 12:10:13 AEDT; pg_dump/pg_restore 16.15; custom format, gzip |
| SHA-256 | `951e6e828989fc0d5c7437d6e93459efe2b1570d8a58bc0e3b639d90cff01b80` (sidecar `.sha256` beside it) |
| Archive check | `backup.sh` "archive readable, 1651 objects"; `pg_restore --list`: `dbname: afldb_prod`, TOC entries 1655 |

### Transfer, verification and restore test

- Staged production → workstation → streamanator `/mnt/ssd/afldb-usb-staging-20261204T011012Z/` (0700, files 0600). Workstation hash equal; streamanator `sha256sum -c` OK; `pg_restore --list` rc 0. The workstation staging copy was deleted (`Test-Path` False).
- **Restore test:** into a throwaway PostgreSQL 16.15 cluster on streamanator.
  - The cluster was socket-only (`listen_addresses=''`), in a private 0700 directory on `/mnt/ssd`, following the isolated-cluster pattern of earlier owner-approved rehearsals.
  - `pg_restore --no-owner --no-acl --exit-on-error`: **rc 0**, 18 s.
  - The cluster was stopped and deleted afterwards.
- **Parity:** the restored copy against live `afldb_prod`, read-only as `afldb_backup` at 12:12 AEDT. **12/12 equal.**

| Check | Restored | Live |
|---|---|---|
| public tables | 83 | 83 |
| player_match_stats rows | 695,499 | 695,499 |
| players rows | 13,365 | 13,365 |
| matches rows | 17,056 | 17,056 |
| clubs rows | 24 | 24 |
| career games total | 695,499 | 695,499 |
| career goals total | 413,607 | 413,607 |
| Brownlow votes total | 80,355 | 80,355 |
| unrecorded disposals | 248,996 | 248,996 |
| stat_availability rows | 3,120 | 3,120 |
| max seasons.year | 2026 | 2026 |
| max matches.id | 17,274 | 17,274 |

- **Publication step (prepared, self-tested).** [`usb-publish.sh`](usb-publish.sh) (sha256 `493feef3…4cd2a`; installed as `streamanator:/home/arm/afldb-usb-publish-20261204.sh`). It:
  1. checks the destination UUID;
  2. copies to `<name>.partial` and flushes it;
  3. reads it back from disk with `O_DIRECT`;
  4. compares the full SHA-256 and size with the source sidecar;
  5. runs `pg_restore --list`;
  6. writes the `.sha256`, then renames both;
  7. re-checks and flushes.

  The self-test against a scratch folder on `/mnt/ssd` gave `PUBLISH_OK`. A wrong-UUID negative case gave `STOP`, exit 3. The scratch folder was removed.

Retained: the production directory `afldb-usb-20261204T011012Z/` and the staging directory on streamanator. Neither is deleted until the USB copy is verified **and** the owner decides.

## 2. PR #9 merged as a historical NO-GO record

- Independent verdict at the exact head `c3823de1d1d8173502a68e80ea60e9f3266a1b6b`: **PASS**, for a merge as a historical NO-GO record. The reviewer was a Claude reviewer, model Fable, **not Astra**. The verdict text is in the PR #9 description.
  - **Skipped check:** g0d4 `p-D`. Unproven: the refusal of the argument `2026-12-02` on another day.
  - **Known LOW:** W1-001. The raw-head check mode has no real-date gate.
  - **MED:** the tag labels bytes that Astra did not review. Disposition: the annotation states the scope.
- PR body updated and read back equal. Marked ready (GraphQL). Merged by merge commit, pinned to `sha=c3823de1`.
- **M = `37aeb72af91e677282cca81545241a4a9158063e`**:
  - exactly 2 parents: M^1 `d28d716007e681a3d13329fa27672fd068416b9c` (prior main), M^2 `c3823de1` (reviewed head);
  - tree `51dd5949804542a4b732c6e6803a305c32f3ed56`, equal to the head tree and to GitHub's test merge;
  - CAND `a21eeb05` and SREV4 `3ba4f3ea` are ancestors.
- `afldb-gate-reviewed` moved with `--force-with-lease=refs/tags/afldb-gate-reviewed:bf763ae87861812313c79da2473729a9e510f45a`. New object **`1bc59481e44f3364517467e3b1cc54a5e30e2ba2`**, annotation [here](tag-annotation-1bc59481.txt). Read back with `ls-remote`: `refs/heads/main` = M, `refs/tags/afldb-gate-reviewed^{}` = M.
- D4 CAND `a21eeb05c18f9885bb7fc7605e056a92201f23de` is unchanged.

## 3. ISSUE-352: scheduled weekly verification captured (read-only)

Production, 2026-12-04 12:21 AEDT, as `arm`, read-only (`systemctl show`, `journalctl`, directory listing).

| Night | 02:2x backup (`afldb-backup.service`) | 03:10 off-host pull (streamanator, `a2-cron-observe.sh r3`) | 03:30 weekly verification (`afldb-backup-verify.service`) |
|---|---|---|---|
| Wed 25 Nov | `afldb_prod-20261125-022345.dump`, sha256 `42a97c01…14ca`, archive readable | dispatch pid 3393039 at 03:10:01; run `2026-11-24T16:10:02Z-3393054` linked; rc 0; `RESULT SCHEDULED-COPY-VERIFIED`; observer exit 0 | 03:36:45 start; `afldb_prod-20261125-033645.dump` (sha256 `946db589…825a`) restored; 9/9 parity PASS; "verify ok … restored and proven (attempt 1)" |
| Wed 2 Dec | `afldb_prod-20261202-022845.dump`, sha256 `fd3d0b34…f2f8`, archive readable | dispatch pid 1472308 at 03:10:01; run `2026-12-01T16:10:02Z-1472323` linked; rc 0; `RESULT SCHEDULED-COPY-VERIFIED`; observer exit 0 | `Result=success`, `ExecMainStatus=0`, start Wed 2026-12-02 03:30:15, exit 03:30:41, InvocationID `10e64eed02404d2b8642882becc2455d`; `afldb_prod-20261202-033015.dump` (sha256 `b61d6a36…7e4b`) restored; 9/9 parity PASS |

- Nightly backups ran on every night from 24 Nov to 4 Dec. The last ran Fri 4 Dec 02:25:45, `Result=success`.
- The next verification is due Wed 9 Dec, at 03:39:13.
- Each verification restores into `afldb_restore_test`, and `pg_restore` exits 1 while ignoring only 2 extension-owner errors. That is the script's accepted behaviour.

**ISSUE-352 "Remaining" item 1 is met.** Item 2, D-HO-7 at R7 on or after 7 Jan 2027, is still open.

## 4. Tracker reconciliation decisions

- The open set is unchanged at nine: 332, 348, 350, 351, 352, 357, 362, 367, 376. No issue's closure criterion is fully met today. 352 is one 7 Jan item away. 357 and 362 need the owner's acceptance or review, as recorded.
- Severity cells in the Open Issues table are aligned with the entries and the index: 352 Medium, 362 Low. No recorded decision raised them.
- The `issues/open/AFLDB-ISSUE-316-*` directories (ISSUE-316 resolved 2026-11-03) stay where they are: an **exception to CLAUDE.md §5**. Their paths are embedded in sealed evidence (`SHA256SUMS`, `EVIDENCE-COMMIT-FILES.json` and other JSON, and historical logs) and in about 30 documents. Moving them would invalidate retained evidence or require rewriting it.

## 5. Owner request (this record's part)

Run once on streamanator, in an interactive session:

```
sudo install -d -o arm -g arm -m 700 '/mnt/backup/afldbBackup(4-12)'
```

Then either session runs, as `arm`:

```
bash /home/arm/afldb-usb-publish-20261204.sh '/mnt/backup/afldbBackup(4-12)' 4bc4fb8d-b3eb-466a-b5f4-42806ec83d3c
```

Expect `PUBLISH_OK`, exit 0.
