# Which bytes ran, and with what result

ISSUE-351 and ISSUE-352, C8 r11, 1 January 2027. Scripts, tools and drivers: `3c8d2fd1f11cadca4a787c11f4717cf945ae8e69`; packet, with runbook and pins: `98b9ff926fd0e8a1f17666ef60e0799f1f13bf62`. The volume test alone was corrected afterwards, twice, in `575e153444ab985e22f45a3348b8f750ae6541d5` and `cbc7d1b23ed8008c9621c537293500922ec87958`; no tool or script changed.
Every host was the DEV machine or the workstation. Databases, folders, services, containers and machines were made for the test. **Production was not contacted, and no suite here is dated.** Raw output stays private; the last column gives the start of its SHA-256.

| Suite | Driver | SHA-256 of the driver | Where | Began (UTC) | Result | Raw output |
|---|---|---|---|---|---|---|
| defects shown on r10, release scripts | [wg-r10-defects.sh](../../release-18a018d6-successor-20261201/rehearsal/writer-guard/wg-r10-defects.sh) | `0ee6b0691ed625aa4f64d9f028bc5c3e46abab7be34cf5cab100b82afd229bfe` | DEV, PostgreSQL 16 | 2026-12-31 21:40 | 6 of 6 shown (scripts of `e22ab23a`) | `267d629ac90a7b6f` |
| defects shown on r10, bounded pull | [test-bounded-pull.sh](../../../../../tools/maintenance/test-bounded-pull.sh) | `1fea2f7766df061affc13ece57a0ee2bb1766bac65ce36ba49ba964855d580f8` | DEV, container | ended 2026-12-31 21:32 | 48 passed, **8 failed**, as intended | `5232a3c371aca720` |
| defects shown on r10, volume, to the third start | [test-pull-volume.sh](../../../../../tools/maintenance/test-pull-volume.sh) | `1dc471d0bf3025519168b4574b59f86980e5430f47072822801429836bc69855` | emulated machine | 2026-12-31 21:35 | 120 passed, **11 failed**, as intended | `c7eaa39815255295` |
| writer guard | [wg-guard.sh](../../release-18a018d6-successor-20261201/rehearsal/writer-guard/wg-guard.sh) | `0f6381ff60cffae4f20c4f48641b69d8a0c96765831b95406ceaf48b17f09fa2` | DEV, PostgreSQL 16 | 2026-12-31 21:40 | **365 of 365** | `11835e4f8e89d183` |
| migration row, guard and rollback together, with the candidate's own `release.mjs` | [cr-run.sh](../../release-18a018d6-successor-20261201/rehearsal/combined/cr-run.sh) | `b6e0c04b3c0ae134641c971e9496967ca687fa0cbbb56b7258a90e9db45ebe74` | DEV, PostgreSQL 16, systemd user service | 2026-12-31 22:56 | **159 of 159** | `f61a46499675b6d9` |
| part 1: pause, deadline, rollback, refs | [part1-test.sh](../../release-18a018d6-successor-20261201/rehearsal/part1/part1-test.sh) | `465a5d57e0884ea450e4559a023ad26b86c2eb45b2f8fad0a57ff6c299b92a0c` | DEV | 2026-12-31 22:43 | **169 of 169** | `e7a1d665f4c82c01` |
| sending of verified bytes | [r4-test.sh](../../release-18a018d6-successor-20261201/rehearsal/part1/r4-test.sh) | `8b9321fa96c3d05a7952e09e4eef62334e964c86e0195c8e2bb6572b7181b083` | DEV | 2026-12-31 22:44 | **11 of 11** | `44508d6a6908d37a` |
| reboot check | [reboot-check-test.sh](../../release-18a018d6-successor-20261201/rehearsal/reboot-check/reboot-check-test.sh) | `7163b1c66795176118d835af46860ca9001d3c5c3650833f6cba92537d93ebab` | DEV | 2026-12-31 22:44 | **245 of 245** | `7a7a918dc7fbc8cb` |
| nine write tools | [nt-tools.sh](../../release-18a018d6-successor-20261201/rehearsal/nine-tools/nt-tools.sh) | `b75f1ef76bec448468ccf1b9be5ef83e4135920948d624306b93a96192b3ec75` | DEV, PostgreSQL 16, synthetic | 2026-12-31 22:43 | **181 of 181** | `1eb51811625b98cd` |
| full release rehearsal | [rehearse-d4.sh](../../release-18a018d6-successor-20261201/rehearsal/rehearse-d4.sh) | `b6a11ba6dfddb229d2c6546370ca631ff2eab4a39b6e6784bb53d7646c21caa8` | DEV | 2026-12-31 22:42 | **551 of 551** | `9cef905286872001` |
| staging block of the runbook | [succ4-block-test.sh](../../release-18a018d6-successor-20261201/rehearsal/succ4-block-test.sh) | `77d4002d144bb0b79cf82af2f04316c5e8eaf50887491a294a64a298317fd141` | workstation | 2026-12-31 22:41 | **13 of 13** | `56e1bbe7a58dea94` |
| printed commands | [printed-check.sh](../../release-18a018d6-successor-20261201/rehearsal/printed-check.sh) | `7e472b0d08c0b16926bf7e9c54001884b64592236df353e5498d173f6d25c47b` | workstation | 2026-12-31 22:41 | **82 of 82** | `100095d8ab2957d9` |
| workstation rows | [rows-test.sh](../../cycle-20261230c/351/tests/rows-test.sh) | `6fa717668cd3bb43d81aa699f4ebf3d68d7284cc91028ceb8bb9d1e99e160edc` | DEV | 2026-12-31 22:45 | **125 of 125** | `7e2e410c00538a11` |
| their negative controls | [rows-mutation-test.sh](../../cycle-20261230c/351/tests/rows-mutation-test.sh) | `e6e5867c0ea2a545c7cbcf08b3e29d7a91eadbfa8789494ed595358086d9501c` | DEV | 2026-12-31 22:47 | **30 of 30** mutants found | `6a751b26a3592f03` |
| bounded pull, r11 tool | test-bounded-pull.sh, as above | as above | DEV, container | ended 2026-12-31 21:34 | **56 of 56** | `b2847fbf7b6adf01` |
| recovery volume, r11 tools, complete | test-pull-volume.sh, corrected | `8865a97c86e8573ce274f708ba297d0a0dfc06519fd48e62a6ec75e8a789f6c4` | emulated machine, Linux 6.8, systemd 255 | 2027-01-01 02:22 | **482 of 482**, 63 starts | `b257dcd0423df481` |

Tools in the last two rows: `offhost-pull.sh` `c9a14ad2efc17fbb6616fb4b1d2c97af0c8eb4d2a9aa2bc43abe9cb549863145`, `pull-volume.sh` `2f6d3458f44d5992b4199c28f904eb2923ed5714fc0056d7cebcc6bcaf4ba554`; the previous pull script in the volume test is that of `398fad96d`, `bdd734a044c6e25e`.
The guard ran before the packet commit. Its driver and all sixteen scripts were compared afterwards with that commit and are the same bytes; it does not read the runbook.

**Not repeated:** migration 119 on a synthetic database (181 of 181 on r10) and the safety test of the older test tools (33 of 33). Neither the migration script, nor their drivers, nor what they read has changed since. The combined suite runs the migration row again.

## What failed on r10, by finding

- **Bounded pull (8):** seven for R10-01, one for markers that the source sends.
- **Volume (11):** three for R10-02, seven for R10-01 (two of them follow from the first two), one for a marker without its dump, which r10 refuses with other words. This run had the driver before its correction; the two corrected checks would fail on r10 as well, only because r10 refuses with its older words.
- **Release scripts (6):** two for the last line, one for the repeated takeover, one for the end of a lift, two for the timezone.

## Runs that ended badly, and why

| Run | End | Cause |
|---|---|---|
| part 1, first run (raw output `114955249cbfdb50`) | 112 passed, 56 failed | the test takes the rollback block out of the script and runs it alone; the block now needs two helpers that the test did not load. The test loads them from the shipped script. The script did not change |
| together, first run (raw output `166c5d8eacc2678b`) | 158 passed, 1 failed | the new case for the taken lock searched for words that the message does not contain. The refusal was right and ended with the prohibition. The case now asks for the lock's full path; the script did not change |
| three suites on the packet, first start | did not start | the packet was unpacked one folder too deep; the start script's own check stopped it. The same slip as on 31 December |
| together, second run (raw output `307baf6c92cd50e0`) | 158 passed, 1 failed | it ran at the same time as the full release rehearsal, whose `afldb-d4-reh.service` was active. The emergency form refuses while any AFLDB unit runs, and did. Repeated alone: the row above |
| volume, r11 tools, first run (driver `1dc471d0…`, raw output `ca1442bfadf4e5dd`) | 122 passed, 3 failed | two checks still asked for the sentence of r10, "does not hold everything". The tool had refused, with its new `UNVERIFIED` and exit 3. They now ask for that result, one of them with the exact number of files. Third: start 3, longer since r11, was still at work when the limit of 100 minutes ended it. The limit, which only guards against a hang, is now four hours. The tools did not change |
| volume, r11 tools, second run (driver `ee36ef65…`, raw output `8636941d689d638a`) | 134 passed, 4 failed, stopped by hand in start 5 | a step new in the r11 test put back every copy of the image, among them dumps whose names the power cuts use again with other bytes. The tool refused two different dumps of one name, as it must; the other three failures follow from that. The test takes those copies away again and checks that none is left. The tools did not change |
| volume, r11 tools, first three starts only | stopped by hand, 47 passed in two finished starts | the same old sentences were in it, so it could not pass |
| refusal check of the volume test in a container | exit 126 | the files were not readable for the container's account. Made readable and repeated; it refused as intended |

A copy of the corrected volume test with shortened loops ran beside the complete run, only to see later faults of the test early. It is not evidence and is not kept here.

## That nothing else was touched

Compared on the DEV host before the volume runs and after the last one: the same boot id, the same containers with the same numbers, the same mounts. No container, image, loop device or temporary folder of the test was left, and no `afldb` user unit. The power cuts ended only the emulator that the test had started.

## Check in a fresh clone

Done on 1 January 2027 on the workstation, in a new clone (`git clone --no-local --single-branch`) of the **local** branch at `b20cbf52dbf4f5ca925a93cdec61704cc4c58f55`. The branch was not on GitHub then, so this proves that the commits are complete, not that GitHub serves them; it is to be repeated from there after publication. That was done: see the next section.

- The script folder passes `sha256sum -c --strict`, 16 of 16, and the manifest is the pinned one. The packet is unchanged since its commit; of scripts, drivers and tools, only the volume test changed after `3c8d2fd1…`.
- The SHA-256 of 15 of the 16 drivers and tools named above equals the file in the clone. The sixteenth is the volume test that ran on r10: that one is the file at `3c8d2fd1…`.
- Printed commands, from the clone: 82 of 82. Staging block, from the clone: 13 of 13. The block runs as printed and so reads the workstation's usual repository for its archive.
- The file list `ASTRA-FILES.tsv` was made after this file. `verify-astra-files.sh` checks each of its rows against the Git objects.

## Check in a fresh clone from GitHub

Done on 1 January 2027, 07:06 to 07:08 UTC, on the workstation, after the publication. New clone of `https://github.com/stuv1983/afldb.git`, branch `claude/c8r8-part2`, at `036c0380270cc87b8f0407a6a91a0a066f455fac`, without alternates. The remote branch and the head of PR #203 were that commit. **It is the revision under review.** What follows it on the branch is records only.

- Script folder: `sha256sum -c --strict`, 16 of 16; the manifest is the pinned one.
- File list: `verify-astra-files.sh`, 120 of 120 rows, against the objects of that clone.
- Printed commands: **82 of 82** (raw output `bfc6a5549d4e37b5`). Staging block: **13 of 13** (raw output `ed6f0638aaece7e8`).
- Drivers named above: the files in the clone have the recorded SHA-256; the volume test that ran on r10 is the one at `3c8d2fd1…`.

Limit: the staging block runs as printed, so it takes its archive from the workstation's usual repository, not from the clone. The script folder at `3c8d2fd1…` is the same Git tree in both (`8259077e5ad8281f4a43339de35020f99dce6006`). The long suites on the DEV host and in the emulated machine were not repeated; their bytes are unchanged.

## Result lines

[guard](results-guard.txt), [together](results-combined.txt), [part 1](results-part1.txt), [nine tools](results-nine-tools.txt), [bounded pull](results-bounded-pull.txt), [volume](results-volume.txt), [defects: release scripts](results-r10-defects.txt), [defects: bounded pull](results-r10-bounded-pull.txt), [defects: volume](results-r10-volume.txt).

## What must run again

The dated packet changes bytes (its literals, pins and drivers), so every suite above has to run again on it, with a new record of this kind.
