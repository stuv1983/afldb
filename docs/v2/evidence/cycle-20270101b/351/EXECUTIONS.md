# Which bytes ran, and with what result

ISSUE-351 and ISSUE-352, C8 r12, 1 January 2027. Scripts, tools and drivers: `ced657014b98c963dbdd5fac35d33c511ca85f9a`; packet, with runbook and pins: `26478f2255a51d821d6873e76daaf441aab18d6a`. One unit-test file followed in `d9bb5b37cd8e4d67fe0b4879987e9bf2964db8d1`; no tool or script changed there.
Every host was the DEV machine or the workstation. Databases, folders, services, containers and machines were made for the test. **Production was not contacted, and no suite here is dated.** Raw output stays private; the last column gives the start of its SHA-256.

## First, the new negative cases on unchanged r11

| Suite | Driver | SHA-256 of the driver | Where | Began (UTC) | Result | Raw output |
|---|---|---|---|---|---|---|
| bounded pull, tool `c9a14ad2…` | [test-bounded-pull.sh](../../../../../tools/maintenance/test-bounded-pull.sh) | `3ace7674f2228a2b60774d59cede06d3bcb345dec3b97843d044bc94196008c4` | DEV, container | ended 2027-01-01 07:36 | 62 passed, **10 failed**, as intended | `42d1690d9364309f` |
| release scripts of `3c8d2fd1` | [wg-r11-defects.sh](../../release-18a018d6-successor-20261201/rehearsal/writer-guard/wg-r11-defects.sh) | `a2914c36e7fccc6a6dec88cf8ee202dee3289a81c3d4faefe1aca2c3d97a46bd` | DEV, PostgreSQL 16 | 2027-01-01 07:49 | **7 of 7 shown** | `0f81e38956933ff0` |
| part 1 with the rollback of `3c8d2fd1` | part1-test.sh, below | as below | DEV | ended 2027-01-01 07:50 | 170 passed, **9 failed**, as intended | `d926f20c5356cbc8` |
| volume, r11 tools, to the third start | [test-pull-volume.sh](../../../../../tools/maintenance/test-pull-volume.sh) | `8b4711319234ea7ea82f89da795e0b04e7b382215bf175dfe78598ff0f8ee613` | emulated machine | 2027-01-01 07:48 | 132 passed, **7 failed**, as intended | `b528e11067fe231b` |

## Then every affected suite on r12

| Suite | Driver | SHA-256 of the driver | Where | Began (UTC) | Result | Raw output |
|---|---|---|---|---|---|---|
| writer guard | [wg-guard.sh](../../release-18a018d6-successor-20261201/rehearsal/writer-guard/wg-guard.sh) | `98bb9854a30570b6e2efccf52af4cda84e507e1771638a793f5db2aceb0847f6` | DEV, PostgreSQL 16 | 2027-01-01 08:13 | **378 of 378** | `b625d4374eb307d5` |
| migration row, guard and rollback together, with the candidate's own `release.mjs` | [cr-run.sh](../../release-18a018d6-successor-20261201/rehearsal/combined/cr-run.sh) | `36dc2e8f0252d41b47003a1da8eb2789019d7cd17366ef43593eda06d7be0e57` | DEV, PostgreSQL 16, systemd user service | 2027-01-01 08:13 | **160 of 160** | `a3267351371daf96` |
| part 1: pause, deadline, rollback, refs | [part1-test.sh](../../release-18a018d6-successor-20261201/rehearsal/part1/part1-test.sh) | `5a4f0ff8fbc2a48eeb73d14e437d2cbf3a6cfbbf0255cd5d8674203ad1edf56b` | DEV | ended 2027-01-01 08:14 | **179 of 179** | `46c984dc03e426f6` |
| sending of verified bytes | [r4-test.sh](../../release-18a018d6-successor-20261201/rehearsal/part1/r4-test.sh) | `8b9321fa96c3d05a7952e09e4eef62334e964c86e0195c8e2bb6572b7181b083` | DEV | ended 2027-01-01 08:14 | **11 of 11** | `44508d6a6908d37a` |
| reboot check | [reboot-check-test.sh](../../release-18a018d6-successor-20261201/rehearsal/reboot-check/reboot-check-test.sh) | `7163b1c66795176118d835af46860ca9001d3c5c3650833f6cba92537d93ebab` | DEV | ended 2027-01-01 08:16 | **245 of 245** | `372e11927f9248ef` |
| nine write tools | [nt-tools.sh](../../release-18a018d6-successor-20261201/rehearsal/nine-tools/nt-tools.sh) | `b75f1ef76bec448468ccf1b9be5ef83e4135920948d624306b93a96192b3ec75` | DEV, PostgreSQL 16, synthetic | ended 2027-01-01 08:18 | **181 of 181** | `f3d5f23c5e25dcc9` |
| full release rehearsal | [rehearse-d4.sh](../../release-18a018d6-successor-20261201/rehearsal/rehearse-d4.sh) | `b6a11ba6dfddb229d2c6546370ca631ff2eab4a39b6e6784bb53d7646c21caa8` | DEV | ended 2027-01-01 08:30 | **551 of 551** | `7781fa129696d2d6` |
| staging block of the runbook | [succ4-block-test.sh](../../release-18a018d6-successor-20261201/rehearsal/succ4-block-test.sh) | `77d4002d144bb0b79cf82af2f04316c5e8eaf50887491a294a64a298317fd141` | workstation | ended 2027-01-01 08:07 | **13 of 13** | `0a2b9256df4648b6` |
| printed commands | [printed-check.sh](../../release-18a018d6-successor-20261201/rehearsal/printed-check.sh) | `7e472b0d08c0b16926bf7e9c54001884b64592236df353e5498d173f6d25c47b` | workstation | ended 2027-01-01 08:08 | **82 of 82** | `a2004c94956a297f` |
| workstation rows | [rows-test.sh](../../cycle-20261230c/351/tests/rows-test.sh) | `6fa717668cd3bb43d81aa699f4ebf3d68d7284cc91028ceb8bb9d1e99e160edc` | DEV | ended 2027-01-01 08:17 | **125 of 125** | `b042c4cf92ce4513` |
| their negative controls | [rows-mutation-test.sh](../../cycle-20261230c/351/tests/rows-mutation-test.sh) | `e6e5867c0ea2a545c7cbcf08b3e29d7a91eadbfa8789494ed595358086d9501c` | DEV | ended 2027-01-01 08:25 | **30 of 30** mutants found | `a3daebb049dac6a2` |
| bounded pull, r12 tool | test-bounded-pull.sh, as above | as above | DEV, container | ended 2027-01-01 08:12 | **72 of 72** | `35ab11bc92f19c75` |
| unit tests of the web and backup units | [deploy-web-unit.test.ts](../../../../../tests/deploy-web-unit.test.ts) | `72448ee99a30c0490e2551212c7e2172f34546c6594ecaf12286eaa146ada649` | DEV | ended 2027-01-01 08:31 | **59 of 59** | `ad6b605f24ea832c` |
| recovery volume, r12 tools, complete | test-pull-volume.sh, as above | as above | emulated machine, Linux 6.8, systemd 255 | 2027-01-01 08:08 to 12:28 | **489 of 489**, 63 starts | `a18e3bbb14413f5d` |

Tools: `offhost-pull.sh` `843ce91e323c14eff80b9d5c7deaa640712c6d21ec15ee2e48b083cfc5b6c566`, `pull-volume.sh` `7750584941c5e8b66a00a0df0a7bdb2ad36981697cdf8a5fde6c5450e310271c`. Changed release scripts: `r1-rollback.sh` `ed9deec24a6cf08fec7b28d72e00437d85cabf027adfce949cbc97eb38cb4270`, `r1-writer-guard.sh` `3606e82533d38e99ee0ad614156bd40dd05aa4f8845f80f01f58605561ed8241`.
All rows above ran on files taken from the two pinned commits; the unit tests on the third.

**Not repeated:** migration 119 on a synthetic database (181 of 181 on r10) and the safety test of the older test tools (33 of 33). Neither the migration script, nor their drivers, nor what they read has changed since. The combined suite runs the migration row again.

## What failed on r11, by finding

- **Bounded pull (10), all R11-01:** orphaned marker, pending sidecar, failed verification, several failed runs, cuts, and a hold that cannot be written. The other six of the sixteen new checks pass on r11 too: controls, and the first half of a case.
- **Release scripts (7):** three for R11-02, two for R11-03, two for the unquoted `?` that we found ourselves.
- **Part 1 (9), all R11-03.**
- **Volume (7):** one for R11-04. Six for the way back after the pull's hold had changed in the volume: r11 took the changed note for a conflict of copies, stopped and kept the pull blocked; r12 carries the notes along (part of R11-01).
- **R11-05** is a fault of the test, not of a tool, so nothing fails on the r11 tools. The premise in the same run shows the gap: `sha256sum -c` accepts a sidecar that names another dump. The shared check refuses it.

## Runs that ended badly, and why

| Run | End | Cause |
|---|---|---|
| defects on r11, first run (raw output `453a58cfc5edb440`) | 2 shown, 3 not shown | started from a folder that holds two directories with one-character names. The guard refused with `[: too many arguments`. That is the fault of the unquoted `?`, found this way. The driver now starts in an empty folder and shows the fault on purpose |
| writer guard, first run on a draft of r12 (raw output `d865c649db290174`) | stopped by the test | the same cause |
| together, first run on a draft of r12 (raw output `50668916557faa39`) | 121 passed, 39 failed | the same cause |
| part 1, first run on a draft of r12 (raw output `0b171ae336adb359`) | 178 passed, 1 failed | **a real gap in the draft:** a private file that was deleted and made again can get the number of the old one, and passed as the same file. Its first line, written when it was made, is now checked too |
| unit tests of the nightly pull (raw output `3fe25be88dca5b2e`) | 3 failed | the same three fail on r11: their fixtures lacked the lock and the record that the pull asks for since the corrections to part 1. **Nobody had run that file on Linux since, and no earlier record said so.** The fixtures were corrected; no tool changed |

Between the draft and the pinned commit only the two corrections above were made; the second runs on the corrected draft passed (guard `2f3dd30c68b629a2`, together `1f53679668014cf4`, part 1 `ee5fa81b132a4207`, bounded pull `263e029e68ce595a`), and everything ran again from the commits.

## That nothing else was touched

Compared on the DEV host before the first run on r12 and after the last one: the same boot id, the same containers, images, mounts and loop devices, and no new `afldb` user unit. What was new were only our own folders: the workspaces of these tests and of one other task, and 15 temporary folders that the suites had left in `/tmp`. The workspaces of these tests and the 15 folders were removed afterwards. The power cuts ended only the emulator that the test had started.

## Check in a fresh clone

Done on 1 January 2027, 10:54 to 10:56 UTC, on the workstation, in a new clone (`git clone --no-local --single-branch`, no alternates) of the **local** branch at `d9bb5b37cd8e4d67fe0b4879987e9bf2964db8d1`; what follows it is records only. The branch was not on GitHub then, so this proves that the commits are complete, not that GitHub serves them. It was repeated from there after publication: see the next section.

- Script folder: `sha256sum -c --strict`, 16 of 16, and the manifest is the pinned one (`5cb72dbbde7864b5571b6ab437a693d173f2d26eb22b91a9cfd29e211e8faf27`). After the packet commit only the unit-test file changed.
- The SHA-256 of all 15 drivers named above, of the two tools and of the two changed release scripts equals the file in the clone.
- Printed commands, from the clone: **82 of 82** (raw output `650e0dc40ae0b58b`). Staging block, from the clone: **13 of 13** (raw output `5e595245b59b3d30`). The block runs as printed and so reads the workstation's usual repository for its archive.
- The file list `ASTRA-FILES.tsv` was made after this file. `verify-astra-files.sh` checks each of its rows against the Git objects.

## Check in a fresh clone from GitHub

Done on 1 January 2027, 12:30 to 12:33 UTC, on the workstation, after the publication. New clone of `https://github.com/stuv1983/afldb.git`, branch `claude/c8r8-part2`, at `2e8dc1dbd0960d1f901cfc60b74363b6e9f1628a`, without alternates. The remote branch and the head of PR #203 were that commit. **It is the revision under review.** What follows it on the branch is records only.

- Script folder: `sha256sum -c --strict`, 16 of 16; the manifest is the pinned one.
- File list: `verify-astra-files.sh`, 136 of 136 rows, against the objects of that clone.
- Printed commands: **82 of 82** (raw output `4213f562b8e408a3`). Staging block: **13 of 13** (raw output `2cc76d90ea552f74`).
- All 15 drivers named above have the recorded SHA-256 in the clone.

Limit: the staging block runs as printed, so it takes its archive from the workstation's usual repository, not from the clone. The script folder at `ced65701…` is the same Git tree in both (`5b3f3ff9449ad21f371f01b7f3546a3d4dae236e`). The long suites on the DEV host and in the emulated machine were not repeated; their bytes are unchanged.

## Result lines

On r12: [guard](results-guard.txt), [together](results-combined.txt), [part 1](results-part1.txt), [nine tools](results-nine-tools.txt), [bounded pull](results-bounded-pull.txt), [volume](results-volume.txt). On r11: [release scripts](results-r11-defects.txt), [part 1](results-r11-part1.txt), [bounded pull](results-r11-bounded-pull.txt), [volume](results-r11-volume.txt).

## What must run again

The dated packet changes bytes (its literals, pins and drivers), so every suite above has to run again on it, with a new record of this kind.
