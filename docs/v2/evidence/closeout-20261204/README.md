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

**Publication needed the owner:** `arm` could not create `/mnt/backup/afldbBackup(4-12)` (sudo needs a password, and no privilege route around that was used). The owner created the folder and ran the publisher; see "Publication" below.

### Dump (production, one SSH session as `arm`, no sudo)

| Item | Value |
|---|---|
| Method | `tools/maintenance/backup.sh --dir /home/arm/backups/afldb-usb-20261204T011012Z --keep 1000` (R0 method; new directory, nothing pruned). Role `afldb_backup` (from `AFLDB_BACKUP_DATABASE_URL`); source database checked as `afldb_prod` before the dump |
| Production checkout | `17822b29e6de2b6248cd7ada4221800fd81e0003`, clean; `backup.sh` sha256 `df609046…be3be` |
| File | `afldb_prod-20261204-121012.dump`, **30,024,641 bytes**, mode 0600, directory 0700 |
| Created | archive header 2026-12-04 12:10:13 AEDT; pg_dump/pg_restore 16.15; custom format, gzip |
| SHA-256 | `951e6e828989fc0d5c7437d6e93459efe2b1570d8a58bc0e3b639d90cff01b80` (sidecar `.sha256` beside it) |
| Archive check | `backup.sh` reported the archive readable; `pg_restore --list` exited 0 and names `dbname: afldb_prod`. (An entry count is not recorded: the counts printed by `backup.sh`, the earlier summary and the publisher were measured differently, and nothing here reconciles them. The full-file SHA-256 is what establishes byte identity.) |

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

### Publication (owner, 2026-12-04, as `arm` on streamanator): PUBLISH_OK at 12:47:54 AEDT

From the owner's terminal output, after the owner created the folder:

| Item | Value |
|---|---|
| Database | `afldb_prod` |
| Destination | `/mnt/backup/afldbBackup(4-12)/afldb_prod-20261204-121012.dump` |
| Device | `/dev/sdg1`, ext4, UUID `4bc4fb8d-b3eb-466a-b5f4-42806ec83d3c` |
| Size | source and USB copy **30,024,641 bytes** each |
| SHA-256 | source and direct (`O_DIRECT`) USB readback both `951e6e828989fc0d5c7437d6e93459efe2b1570d8a58bc0e3b639d90cff01b80` |
| Checksum sidecar | passed |
| USB archive check | `pg_restore --list` exited 0 and identified `afldb_prod` |
| Result | `PUBLISH_OK`, 12:47:54 AEDT |

**Recovery evidence.** The staged dump with that same digest passed a full restore into an isolated cluster, and all 12 parity checks matched live (table above). The matching full-file digest establishes that the USB copy is byte-identical to it. No further production connection, dump, copy or restore was made or is needed.

**What it is not.** It is manual recovery evidence. It is not a scheduled-transfer receipt (ISSUE-352's 03:10 pull) and not off-host endpoint qualification (ISSUE-351). The USB drive on streamanator does not qualify that host as the independent verifier; scheduled endpoint qualification is a separate requirement.

**Retained (preserve; delete nothing without a separate owner decision):** the USB dump and its `.sha256` sidecar, the staging copy `streamanator:/mnt/ssd/afldb-usb-staging-20261204T011012Z/`, and the production directory `afldb-usb-20261204T011012Z/`.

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

## 5. Owner request (this record's part): DONE 2026-12-04

The owner ran both steps; the publisher printed `PUBLISH_OK` at 12:47:54 AEDT (§1, "Publication"). The request as it was made:

Run once on streamanator, in an interactive session:

```
sudo install -d -o arm -g arm -m 700 '/mnt/backup/afldbBackup(4-12)'
```

Then either session runs, as `arm`:

```
bash /home/arm/afldb-usb-publish-20261204.sh '/mnt/backup/afldbBackup(4-12)' 4bc4fb8d-b3eb-466a-b5f4-42806ec83d3c
```

Expect `PUBLISH_OK`, exit 0.

## 6. Open-issue reconciliation against `main` (4 Dec, after the USB copy)

Each of the nine was checked against its recorded closure criterion. **None is met, so none is closed.** Each one waits on an operational event, an owner decision or an existing calendar condition, not on repository work. No new deadline is set; the milestones below are the ones already recorded.

| Issue | Recorded criterion still unmet | Smallest remaining owner action or event |
|---|---|---|
| 332 | G0 (the 2027 season opened on production, through 350), then G0c (the first nightly after it with no `season_row_missing` HALT), then the G1–G7 seasonal reviews | The 350 opening; G0 is due by 2027-03-10, before Opening Round 2027-03-17 (existing milestones) |
| 348 | The refreshed, re-sealed January rehearsal, then the production write decision, each under its own approval | Owner approval of the rehearsal, then the attended load already reserved for Tue 12 Jan 2027 11:00 |
| 350 | Capture and plan, execution approval, G0 and G0c for the 2027 opening | The proposed opening, Tue 23 Feb 2027 11:00, inside D-350-1's window (2027-02-15 to 03-03) |
| 351 | Off-host endpoint qualified with a genuine scheduled 03:10 transfer; then a dated release packet, its review and approval; R6 | **Owner nominates an independently administered AFLDB machine as the off-host endpoint.** It stays unassigned until then. HomePi is outside this project, and the USB drive does not qualify streamanator. PR #12 (qualification before a date is chosen) is merged, after Astra's PASS at `7918ef7b` (see below); it is not installed |
| 352 | D-HO-7 at R7 | R7, on or after 7 Jan 2027 (owner) |
| 357 | Before the beta gate is turned off: an installed bound on persisted 404/redirect entries, and a disk alert. F-09 (promote the prune script with a test) is done: PR #11 merged (§7) | Owner decision on running the prune job (schedule, account, the serving tree `.next/standalone/.next/server/app`) and on a disk alert, when the gate is to be turned off. Until then the owner's Q6 acceptance holds only while the gate stays on |
| 362 | The R5 earliest disposal review, then its separate disposal decision; the masking ships with the next application release (inert on production) | R5 on or after Thu 7 Jan 2027 (owner) |
| 367 | Production release acceptance (release runbook §5) | The successor release of CAND `a21eeb05`, which waits on 351 |
| 376 | Production release acceptance | The same successor release |

Production release and the R6 reboot stay **NO-GO**: no off-host endpoint is qualified, and no sitting date is chosen (none is asked for in this closeout). The USB copy (§1) remains manual recovery evidence only; it is neither a scheduled receipt nor endpoint qualification.

**PR #12 merged (4 Dec 2026, after the table above was first written; recorded 5 Dec).** This changes no row's criterion, so all nine issues stay open.

| Item | Value |
|---|---|
| Astra's verdicts | **FAIL** at `eca6fd06405a12bfef93670ca01228d2a4af1fa2`; **FAIL** at `19dea05739c81bb27bc88a71c24d2c78665ffa55`; **PASS** at `7918ef7b7befd2a86ff80a665dc01943d648544c` (S1 PASS; S2 the QBS-7 deferral accepted; S3 PASS). Sources: the merge commit message and the tag annotation; the two FAILs and their corrections are in the PR #12 record (`docs/v2/evidence/qualify-before-sitting-20261204/README.md` §8–§10) |
| Merge | **`0ace82f682795985b17542363b7c396896c4af7b`** (merged 2026-12-04 03:32:50 UTC): exactly two parents, `449c6faf27f73b9741cb273133908e1bbe3e92aa` (PR #10's merge) and the reviewed head `7918ef7b`; tree `f1ed4f6c3478f9c8d360e0b4224665838871a2a3` |
| Tag, at closeout | annotated `afldb-gate-reviewed` was object **`96f19c3f42e6d8ea99ab188d75f7b214e2f1d8d8`**, peeling to `0ace82f6`, which was then `main`. It was moved with a lease on `3160fd7d6f4c7c252f8eb954c44f9f7c3e2b5776` (which peeled to `449c6faf`, after PR #10). This is a dated fact: later merges to `main` leave the tag behind until the next reviewed move. Remote state read back 2026-12-05: `main`, the tag object and its peeled commit unchanged |
| Deferred findings | **QBS-7** (the checker's missing `--pin-rev` message): reworded at the next re-pin. **QBS-2** (row 0's `g0-date` pend text): folded into the next re-dating |
| What it approves | No installation, endpoint, date or release. The one-time bundle install on production and on the endpoint is still owner work |

For 351 the next owner action is unchanged: **nominate an independently administered AFLDB machine as the off-host endpoint.**

## 7. PRs #11 and #12 (4 Dec, after the USB copy)

**Review attribution.** Every "independent review" of PRs #9 and #11 in this closeout was by a Claude reviewer (model Fable), **not Astra**: PR #9's historical-record verdict at `c3823de1`, and PR #11's two rounds below. Astra's verdicts apply only to the revisions she reviewed, for example OVERALL: PASS for PR #7 at `585a606d` and the PR 5 closures at `378a9c65` and `45e75c83`. She has not reviewed PR #9 or PR #11. She did review PR #12, after this section was first written: FAIL at `eca6fd06`, FAIL at `19dea057`, PASS at `7918ef7b` (§6).

### PR #11, ISSUE-357 F-09: MERGED

| Item | Value |
|---|---|
| Reviewed head | `b001934961ef0c8fb8c612bf567d8f7b7e1a0574` (`2263b53d` → `9e544e14` serving-tree usage → `b0019349` review fixes) |
| Review round 1 at `9e544e14` | FAIL, MED F-001: sitemap route metas are pretty-printed (`"status": 404`, Next 16.3.1 `file-system-cache.js:274`), so they were never matched, and the compact test fixture hid it. LOW F-002 to F-004, INFO F-005 to F-007 |
| Fix at `b0019349` | the regex allows whitespace; realistic fixtures (pretty 404, surviving pretty 200, `4040`, an escaped header); a listing error gives STOP, exit 4, before any deletion; vanished entries are skipped; the residual wording is corrected |
| Linux evidence at `b0019349` | DEV vitest 6/6 (script `15a97b6a…0ce6`, test `56f02892…a87b`). DEV real serving tree: `sitemap/1.xml.meta` is a pretty-printed 404; dry run 3 entries (old script 2); file count 12,720 before and after |
| Review round 2 at `b0019349` | **PASS**. INFO N-001 to N-003 only (not changed, so the reviewed bytes stand) |
| Merge | live head and base read back immediately before (head `b0019349`, `main` `37aeb72a`); GitHub merge commit pinned to the head SHA |
| Result | **`02f9b85d04a1800a2d53cbc83097b3339b5531ec`**: exactly two parents, `37aeb72a` and `b0019349`; tree `cfcc3a58fd7ac9c72b52b92ef1edabeebc9711d1`, equal to `git merge-tree --write-tree 37aeb72a b0019349`; no trailers |
| Tag | not moved by this merge: `afldb-gate-reviewed` is still object `1bc59481`, peeling to `37aeb72a`, so it trails `main` and the authority check reports `failed=authority` until it moves. The move is planned for after PR #10 merges, with a lease on `1bc59481`, and is recorded in the new tag annotation. (Later on 4 Dec: object `3160fd7d` → `449c6faf` after PR #10, then `96f19c3f` → `0ace82f6` after PR #12; §6) |

ISSUE-357 stays open (§6).

### PR #12, qualification before a sitting is chosen: MERGED as `0ace82f6` after Astra's PASS at `7918ef7b` (§6)

The text below is the pre-review record as written before Astra's verdicts; it is kept unchanged.

The head `eca6fd06405a12bfef93670ca01228d2a4af1fa2` is unchanged. Its tested revision is `d2515d58`. The pre-review check below is by the main session; it is not a review verdict.
- The commits after `d2515d58` change records only. The verify tree is `c6a60b9e` at `c911a53e`, `d2515d58` and `eca6fd06`. `offhost-pull.sh`, `scheduled-backup.sh`, `afldb-backup.timer` and the successor `scripts/` tree are byte-identical at `d2515d58`, `eca6fd06` and `main`.
- The OWNER-PROCEDURE pins equal the bytes: `P_VERIFY` `f0b2da80…34f2` and `P_BUNDLE` `a3682630…21c6`. Both `SHA256SUMS` files verify.
- **Real callers:**
  - Candidate qualification: `candidate-g0` (wrapper :391-392) → production `g0-core.sh` (any real date; today's check kept, :21, :24) → endpoint dispatcher and `g0b-core.sh` (any real date). The endpoint side has no date literal. It collects the first scheduled receipt on a non-sitting day: DEV `qbs2` c2 returned `CANDIDATE EVIDENCE G0 COMPLETE`, exit 3, with dispatch, received and complete times and received = rehash SHA-256.
  - Candidate evidence cannot authorise: candidate mode never prints `OWNER VERDICT` and never exits 0 (:340-346), and the accept checker reads only `OWNER VERDICT G0 PASS` (`afldb-gate-accept.sh`:284).
  - The release gate keeps its date: the release rule at :394 is unchanged. `qbs2` r1 gives exit 2 for a non-sitting date, and r2 gives exit 1 (core today check).
  - The "no reinstall on re-dating" claim: `qbs2` r3 re-dated only the wrapper and got `OWNER VERDICT G0 PASS` with the installed bundle `a3682630` unchanged.
- **The point Astra must decide:** the production core no longer holds a sitting window. The date now binds through the wrapper's release rule, which reaches the gate consumers through `P_VERIFY`. The accept checker records that value as self-attested (`afldb-gate-accept.sh`:102-103). The successor literals and the §6 approval also carry the date.

**Merge needs:** Astra's verdict on the exact head `eca6fd06`. Then a merge commit, a tag move under a lease, and the owner's one-time bundle install (production Phase 3 and the endpoint), which is outside this closeout. The request for her names the SHA and questions Q1–Q7 (Q1: the release date binding; Q2: candidate lines are never accepted; Q3: the genuine scheduled receipt before a date; Q4: no reinstall on re-dating; Q5: `mel_off`; Q6: whether the `d2515d58` evidence covers the head; Q7: QBS-2 to QBS-5 dispositions).
