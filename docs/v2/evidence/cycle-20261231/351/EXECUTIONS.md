# Which bytes ran, and with what result

ISSUE-351, C8 r9, 31 December 2026. Scripts `e8ca2ffbe902f9483216c92ee69874948bf8906c`; packet, with drivers and runbook, `14507ee4e68fa21e9c30478dcbc39fb8b989e6cf`; volume tool and its test: the commit of this file.
Every host was the DEV machine or the workstation. Databases, folders, services and machines were made for the test. **Production was not contacted, and no suite here is dated.** Raw output stays private; the last column names it.

| Suite | Driver | SHA-256 of the driver | Where | Began (UTC) | Result | Raw output |
|---|---|---|---|---|---|---|
| defects shown on r8 | [wg-r8-defects.sh](../../release-18a018d6-successor-20261201/rehearsal/writer-guard/wg-r8-defects.sh) | `0afa28257d065e704d50ef4879fe6281dd93e9d829e5a62021e4ade625a709c5` | DEV, PostgreSQL 16 | 2026-12-30 22:08 | 11 of 11 shown (scripts of `7245b1bc`) | `bc0cae5aec4094a5` |
| writer guard | [wg-guard.sh](../../release-18a018d6-successor-20261201/rehearsal/writer-guard/wg-guard.sh) | `17a4480f086b384313b6f5d0ac3ed11b0e898516e592f72790fb463a755bc0fb` | DEV, PostgreSQL 16 | 2026-12-30 23:56 | **330 of 330** | `11a21c23cc84b370` |
| safety of the test tools | [wg-safety-test.sh](../../release-18a018d6-successor-20261201/rehearsal/writer-guard/wg-safety-test.sh) | `4aa7ab3473d9104be09d714f090c848905a6340f171acc32489e77a0814c7708` | DEV | - | **33 of 33** | `3be5f1c8dfa5673d` |
| migration row, guard and rollback together | [cr-run.sh](../../release-18a018d6-successor-20261201/rehearsal/combined/cr-run.sh) | `8fa3644efa8d90e11472a652f32087a83dd996f40d9c56839a3a148682edf845` | DEV, PostgreSQL 16, systemd user service | 2026-12-31 00:43 | **128 of 128** | `00678ce7ad53bc3b` |
| part 1: pause, deadline, rollback, refs | [part1-test.sh](../../release-18a018d6-successor-20261201/rehearsal/part1/part1-test.sh) | `c91c050e466dee7bac3ae678067ff3c70e3c726224b7f69d8aed8e8325c69556` | DEV | 2026-12-31 00:43 | **127 of 127** | `04de3cb34c389588` |
| sending of verified bytes | [r4-test.sh](../../release-18a018d6-successor-20261201/rehearsal/part1/r4-test.sh) | `8b9321fa96c3d05a7952e09e4eef62334e964c86e0195c8e2bb6572b7181b083` | DEV | - | **11 of 11** | `44508d6a6908d37a` |
| reboot check | [reboot-check-test.sh](../../release-18a018d6-successor-20261201/rehearsal/reboot-check/reboot-check-test.sh) | `7163b1c66795176118d835af46860ca9001d3c5c3650833f6cba92537d93ebab` | DEV | 2026-12-31 00:48 | **245 of 245** | `d82b6f9b9ad83dde` |
| nine write tools | [nt-tools.sh](../../release-18a018d6-successor-20261201/rehearsal/nine-tools/nt-tools.sh) | `b75f1ef76bec448468ccf1b9be5ef83e4135920948d624306b93a96192b3ec75` | DEV, PostgreSQL 16, synthetic | 2026-12-31 00:17 | **181 of 181** | `ac221d73484cc2b4` |
| migration 119 | [m119-synthetic.py](m119-synthetic.py) | `c6ae329761b865160b0ea55d49e3d12134a8c6c8ce4254b8859d873bc9d1f6e3` | DEV, PostgreSQL 16, synthetic; [difference from the packet's driver](r9-derived.diff) | 2026-12-31 00:34 | **181 of 181** | `0851ef067e686503` |
| full release rehearsal | [rehearse-d4.sh](../../release-18a018d6-successor-20261201/rehearsal/rehearse-d4.sh) | `b6a11ba6dfddb229d2c6546370ca631ff2eab4a39b6e6784bb53d7646c21caa8` | DEV | 2026-12-31 00:37 | **551 of 551** | `ad271f25d879ed36` |
| staging block of the runbook | [succ4-block-test.sh](../../release-18a018d6-successor-20261201/rehearsal/succ4-block-test.sh) | `77d4002d144bb0b79cf82af2f04316c5e8eaf50887491a294a64a298317fd141` | workstation | 2026-12-31 00:34 | **13 of 13** | `4130bd4fcc687681` |
| printed commands | [printed-check.sh](../../release-18a018d6-successor-20261201/rehearsal/printed-check.sh) | `7e472b0d08c0b16926bf7e9c54001884b64592236df353e5498d173f6d25c47b` | workstation | 2026-12-31 00:33 | **82 of 82** | `5568bf76ef64612c` |
| workstation rows | [rows-test.sh](../../cycle-20261230c/351/tests/rows-test.sh) | `6fa717668cd3bb43d81aa699f4ebf3d68d7284cc91028ceb8bb9d1e99e160edc` | DEV | 2026-12-31 00:42 | **125 of 125** | `6259bf728b6e26ae` |
| their negative controls | [rows-mutation-test.sh](../../cycle-20261230c/351/tests/rows-mutation-test.sh) | `e6e5867c0ea2a545c7cbcf08b3e29d7a91eadbfa8789494ed595358086d9501c` | DEV | - | **30 of 30** mutants found | `a3daebb049dac6a2` |
| recovery volume, r9 tool | [test-pull-volume.sh](../../../../../tools/maintenance/test-pull-volume.sh) | `902804e75fceeaddf6f9cbac1169ae51d82596f652e039f5014d7ea7cbcb3a61` | emulated machine, Linux 6.8, systemd 255 | 2026-12-31 02:15 | **299 of 299**, 56 starts | `e0e36565965e9298` |

The tool of that run: `pull-volume.sh` `d681b57db4bff3d77f498cb4dc5e8a5dab9155220c4d4914bf5e920ad68dcfdd`.
The bounded transfer itself (`offhost-pull.sh`) and its test have the bytes of r8, so its result of 47 of 47 stands and was not repeated.

## Runs that ended badly, and why

| Run | End | Cause |
|---|---|---|
| volume, first r9 bytes | 12 failures | the tool ended without a word when a command had been killed between making its mount directory and mounting; the test's look below the mount showed the volume, because its bind mount was shared. Both corrected |
| volume, a later run | failures at the power cuts | the test changed the directory after the volume was made, and `activate` refused, correctly. The test now makes a new volume for that part. The tool did not change |
| volume, a full run | failed at power cut 6 of `rollback`, after both kill loops had passed | two parts of the test gave a dump the same name with other bytes. That is a conflict, and the tool stopped, correctly. Each part now has names of its own. The tool did not change |
| volume, a shortened run and a stopped one | 297 passed, 2 failed; 47 passed, then stopped by hand | the shortened run left out most kills, and only the two checks that count them failed; all 51 power cuts passed. The second was stopped to choose a time for it. Neither is counted; the row above is one complete run on the final bytes |
| publication check, first try | refused one line | a made-up wrong password in a test case has the shape of a secret. The line was changed, the unpublished commits were made again, and the suites that depend on a commit, or on that line, ran again. The guard, safety and nine-tool runs are from just before; their files and the script manifest have the same bytes |
| guard, one run | 1 failure | the test still disabled the role by hand before the new case. Test corrected |
| migration 119, the packet's own driver | did not start | its workspace of 24 December is gone, and it reads a production dump. The synthetic form was used, as for r8 |

The r8 volume tool in the new test ends at its third start: r8 cannot go back twice. What it shows before that is in [results-r8-defects.txt](results-r8-defects.txt): after a start without the volume the restored old script filled the directory below, and it also ran while a way back was unfinished.

## Result lines

[guard](results-guard.txt), [together](results-combined.txt), [part 1](results-part1.txt), [nine tools](results-nine-tools.txt), [volume](results-volume.txt), [defects on r8](results-r8-defects.txt).

## What must run again

The dated packet changes bytes (its literals, pins and drivers), so every suite above has to run again on it, with a new record of this kind. That is also when the deadline is rehearsed with missing observations, a failed browser run, an unreadable journal and repeated observations.
