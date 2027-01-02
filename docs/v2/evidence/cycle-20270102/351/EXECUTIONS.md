# Which bytes ran, and with what result

ISSUE-351 and ISSUE-352, C8 r13, 2 January 2027. Scripts, tools and drivers: `af36a720f94af68343f776b040023948710c4457`; packet, with runbook and pins: `8a1d9461c99c1a28412b890da22cf41f2f40a5ed`. One correction of the test of the bounded pull followed in `d8ee6a79477763dc41af318dcdffcb2b2e21d367`; no tool or script changed there.
Every host was the DEV machine or the workstation. Databases, folders, services, containers and machines were made for the test. **Production was not contacted, and no suite here is dated.** Raw output stays private; the last column gives the start of its SHA-256.

## First, the new negative cases on unchanged r12

| Suite | Driver | SHA-256 of the driver | Where | Began (UTC) | Result | Raw output |
|---|---|---|---|---|---|---|
| release scripts of `ced65701` | [wg-r12-defects.sh](../../release-18a018d6-successor-20261201/rehearsal/writer-guard/wg-r12-defects.sh) | `28f34a6094063cf1f66c2f31f8265c3fe146bee2c9a267ea8ae681961638c89c` | DEV, PostgreSQL 16 | 2027-01-02 04:56 | **9 of 9 shown** | `1d482f7359149b01` |
| bounded pull, tool `843ce91e…` | [test-bounded-pull.sh](../../../../../tools/maintenance/test-bounded-pull.sh) | `16f63c57f2f924360a1295178275632f10013dc4755c89d8baa8fb79a8db034c` | DEV, container | 2027-01-02 05:54 | 76 passed, **16 failed**, as intended | `375b7fc9d66fed91` |
| volume, r12 tools, to the third start | [test-pull-volume.sh](../../../../../tools/maintenance/test-pull-volume.sh) | `d330478a7d390e257921f209d64804a85b1cec8680b782cf9116b84938f194a2` | emulated machine | 2027-01-02 04:55 | 141 passed, **1 failed**, as intended | `a0de1ab4bc6ab5fd` |

The pull's cases ran on r12 before the correction too, with the first two forms of the test: 15 failures (`e23e9cefe0aacefc`), and 16 with the case of the existing hold (`3f66b298549802aa`).

## Then every affected suite on r13

| Suite | Driver | SHA-256 of the driver | Where | Ended (UTC) | Result | Raw output |
|---|---|---|---|---|---|---|
| writer guard | [wg-guard.sh](../../release-18a018d6-successor-20261201/rehearsal/writer-guard/wg-guard.sh) with [wg-lib.sh](../../release-18a018d6-successor-20261201/rehearsal/writer-guard/wg-lib.sh) | `6073dc7dc2a679b80fe866fad1019b1950ab13f8b907ebfe6c9af398f98f268c`, `b2457201b9a95704b37a1ca37e27bc336fc8b279b27a5ff3533f59180e219df1` | DEV, PostgreSQL 16 | 2027-01-02 05:42 | **420 of 420** | `359ed2a5440863cc` |
| migration row, guard and rollback together, with the candidate's own `release.mjs` | [cr-run.sh](../../release-18a018d6-successor-20261201/rehearsal/combined/cr-run.sh) | `c4dc841f23cf6d6720e6839e745397c5f1f2c440607562294229a00126eee5e6` | DEV, PostgreSQL 16, systemd user service | 2027-01-02 05:36 | **161 of 161** | `c97560c477debe85` |
| part 1: pause, deadline, rollback, refs | [part1-test.sh](../../release-18a018d6-successor-20261201/rehearsal/part1/part1-test.sh) | `5a4f0ff8fbc2a48eeb73d14e437d2cbf3a6cfbbf0255cd5d8674203ad1edf56b` | DEV | 2027-01-02 05:31 | **179 of 179** | `edf342257566c917` |
| sending of verified bytes | [r4-test.sh](../../release-18a018d6-successor-20261201/rehearsal/part1/r4-test.sh) | `8b9321fa96c3d05a7952e09e4eef62334e964c86e0195c8e2bb6572b7181b083` | DEV | 2027-01-02 05:31 | **11 of 11** | `44508d6a6908d37a` |
| reboot check | [reboot-check-test.sh](../../release-18a018d6-successor-20261201/rehearsal/reboot-check/reboot-check-test.sh) | `7163b1c66795176118d835af46860ca9001d3c5c3650833f6cba92537d93ebab` | DEV | 2027-01-02 05:33 | **245 of 245** | `670ef5adb720fb11` |
| nine write tools | [nt-tools.sh](../../release-18a018d6-successor-20261201/rehearsal/nine-tools/nt-tools.sh) | `b75f1ef76bec448468ccf1b9be5ef83e4135920948d624306b93a96192b3ec75` | DEV, PostgreSQL 16, synthetic | 2027-01-02 05:35 | **181 of 181** | `a806761ca195690d` |
| full release rehearsal | [rehearse-d4.sh](../../release-18a018d6-successor-20261201/rehearsal/rehearse-d4.sh) | `b6a11ba6dfddb229d2c6546370ca631ff2eab4a39b6e6784bb53d7646c21caa8` | DEV | 2027-01-02 05:23 | **551 of 551** | `c8fe66cd20448aaa` |
| staging block of the runbook | [succ4-block-test.sh](../../release-18a018d6-successor-20261201/rehearsal/succ4-block-test.sh) | `77d4002d144bb0b79cf82af2f04316c5e8eaf50887491a294a64a298317fd141` | workstation | 2027-01-02 05:19 | **13 of 13** | `3165eebb4a885d75` |
| printed commands | [printed-check.sh](../../release-18a018d6-successor-20261201/rehearsal/printed-check.sh) | `7e472b0d08c0b16926bf7e9c54001884b64592236df353e5498d173f6d25c47b` | workstation | 2027-01-02 05:19 | **82 of 82** | `5618832722b65cef` |
| workstation rows | [rows-test.sh](../../cycle-20261230c/351/tests/rows-test.sh) | `6fa717668cd3bb43d81aa699f4ebf3d68d7284cc91028ceb8bb9d1e99e160edc` | DEV | 2027-01-02 05:34 | **125 of 125** | `e69520140927c835` |
| their negative controls | [rows-mutation-test.sh](../../cycle-20261230c/351/tests/rows-mutation-test.sh) | `e6e5867c0ea2a545c7cbcf08b3e29d7a91eadbfa8789494ed595358086d9501c` | DEV | 2027-01-02 05:43 | **30 of 30** mutants found | `a3daebb049dac6a2` |
| bounded pull, r13 tool, corrected test | test-bounded-pull.sh, as above | as above | DEV, container | 2027-01-02 06:06 | **92 of 92** | `ee91c5e844ba485a` |
| unit tests of the web and backup units | [deploy-web-unit.test.ts](../../../../../tests/deploy-web-unit.test.ts) | `72448ee99a30c0490e2551212c7e2172f34546c6594ecaf12286eaa146ada649` | DEV | 2027-01-02 05:43 | **59 of 59** | `d91f5f7530d4fa96` |
| recovery volume, r13 tools, complete | test-pull-volume.sh, as above | as above | emulated machine | 2027-01-02 05:18 to 09:34 | **492 of 492**, 63 starts | `ee31740ce29761a4` |

Tools: `offhost-pull.sh` `5ebaa9be2b371e5fb5387f4f318a77a4aa2936a442e1924d556ca61c449e67cb`, `pull-volume.sh` `ba7d46de6d21ec07b47cb3ab12366dddc09fa21935bd92874917d8ae7b483183`. Changed release script: `r1-writer-guard.sh` `841d83a1a4928fcd3836b60c0fefac49fcf19e05740831e734357bb77cc8ba54`.
All rows above ran on files taken from the two pinned commits; the bounded pull with the test of the third.

**Not repeated:** migration 119 on a synthetic database (181 of 181 on r10) and the safety test of the older test tools (33 of 33). Neither the migration script, nor their drivers, nor what they read has changed since. The combined suite runs the migration row again.

## What failed on r12, by finding

- **R12-01, in the bounded pull (16):** two groups of readings that fail or are cut short, one of them with the **loss of a genuine copy and exit 0**; the list of an existing hold (our own finding); five kinds of damaged note; eight invalid limits. The other four of the twenty new checks are controls or a second half of a case, and pass on r12 too.
- **R12-02, in the release scripts (9 of 9):** one control, and the two stories, lift and clear. The transaction of the lift stayed open for longer than both looks; `state` said SUSPENDED, exit 0, each time; then it arrived.
- **R12-03, in the volume:** one case. With 111 names missing and 4 copies different, r12 refused (exit 1), but printed four differing names and not one missing name.

## Runs that ended badly, and why

| Run | End | Cause |
|---|---|---|
| **bounded pull on the pinned r13 bytes, first run** (raw output `271983af8b84dcfd`) | 91 passed, **1 failed**: "too many files at the start" | **a fault of the test, which is as old as the case.** The pull refused as it should, and transferred nothing. The test compared the number of files before and after. The pull before it is cut off at a limit, and now and then that leaves one partial file in `.pull-stage`, which the next pull removes, as it is meant to. Repeated 40 times with each tool: twice with r13 (raw output `a964cf60286be4e2`), each time exactly the staging folder and one partial file and no delivered one; not once with r12 (`6fa2e09a5969348e`). The lines that leave and remove it are the same in both, so we take the difference for chance; 40 rounds do not prove that. The test now always puts such a file there, and compares what was delivered. Both tools pass |
| defects on r12, first run (raw output `8217fe8281cd7da2`) | 7 shown, 2 not shown | the stand-in for a late answer did not recognise a clear, whose marker is empty. Corrected in the test |
| writer guard, first run on a draft of r13 (raw output `95c98e8bbef64aec`) | 413 passed, 7 failed | the same stand-in. The second run on the draft passed, 420 of 420 (`bcc8fc1b8b4ca4f6`) |
| workstation checks, first start | no result | started without their arguments; they stopped at once |

Also on drafts: the volume to the third start, 142 of 142 (`6526b9d0122a2f77`; this `pull-volume.sh`, an earlier draft of `offhost-pull.sh`), together 161 of 161 (`36a3cb80d7de827e`), bounded pull 91 of 91 (`8905f5569f5ae33d`) and, with the case of the existing hold, 92 of 92 (`ead081c40566179f`). Everything ran again from the commits.

## That nothing else was touched

Compared on the DEV host before the first run on r12 and after the last one: the same boot id, the same containers, images, mounts and loop devices, and no new `afldb` user unit. What was new were only our own workspaces and five temporary folders that the suites had left in `/tmp`. Our PostgreSQL clusters were stopped and all of it was removed; after that the comparison showed no difference except our first workspace, which was there when the first picture was taken and is gone now. The power cuts ended only the emulator that the test had started.

## Check in a fresh clone

Done on 2 January 2027, 09:36 to 09:39 UTC, on the workstation, in a new clone (`git clone --no-local --single-branch`, no alternates) of the **local** branch at `d8ee6a79477763dc41af318dcdffcb2b2e21d367`; what follows it is records only. The branch was not on GitHub then, so this proves that the commits are complete, not that GitHub serves them. It was repeated from there after publication: see the next section.

- Script folder: `sha256sum -c --strict`, 16 of 16, and the manifest is the pinned one (`44bc4679ed5dcd3e26aa9aa6cc2f53ef269c0e3ed0dfb8a7f7f89dfc1e02e628`). After the packet commit only the test of the bounded pull changed.
- The SHA-256 of all 16 drivers named above, of the two tools and of the changed release script equals the file in the clone.
- Printed commands, from the clone: **82 of 82** (raw output `0f78ebceaf594465`). Staging block, from the clone: **13 of 13** (raw output `2c2e34c742d341bb`). The block runs as printed and so reads the workstation's usual repository for its archive.
- The file list `ASTRA-FILES.tsv` was made after this file. `verify-astra-files.sh` checks each of its rows against the Git objects.

## Check in a fresh clone from GitHub

Done on 2 January 2027, 12:36 to 12:39 UTC, on the workstation, after the publication. New clone of `https://github.com/stuv1983/afldb.git`, branch `claude/c8r8-part2`, at `813606c314a08420cb7c8e57344f565b87427e34`, without alternates. The remote branch and the head of PR #203 were that commit. **It is the revision under review.** What follows it on the branch is records only.

- Script folder: `sha256sum -c --strict`, 16 of 16; the manifest is the pinned one.
- File list: `verify-astra-files.sh`, 150 of 150 rows, against the objects of that clone. All 16 drivers named above are in it with the recorded SHA-256.
- Printed commands: **82 of 82** (raw output `f02781b9a4c0581c`). Staging block: **13 of 13** (raw output `cbd4c300f658ecf2`).

Limit: the staging block runs as printed, so it takes its archive from the workstation's usual repository, not from the clone. The script folder at `af36a720…` is the same Git tree in both (`21be531557e0ddfc72b7a1c040d2c293788cfbc7`). The long suites on the DEV host and in the emulated machine were not repeated; their bytes are unchanged.

## Result lines

On r13: [guard](results-guard.txt), [together](results-combined.txt), [part 1](results-part1.txt), [nine tools](results-nine-tools.txt), [bounded pull](results-bounded-pull.txt), [volume](results-volume.txt). On r12: [release scripts](results-r12-defects.txt), [bounded pull](results-r12-bounded-pull.txt), [volume](results-r12-volume.txt).

## What must run again

The dated packet changes bytes (its literals, pins and drivers), so every suite above has to run again on it, with a new record of this kind.
