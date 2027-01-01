# Which bytes ran, and with what result

ISSUE-351, C8 r10, 31 December 2026. Scripts `e22ab23a22271c5f5aa77b7efa175f57e68f60c3`; packet, with drivers and runbook: `3170caa92f2c2bfc1a56c8a8ffa4de76bb5ebfe4`; volume tool and its test: `059c399cdcbaca0c677258b48825cc7b4f3ab8c7`.
Every host was the DEV machine or the workstation. Databases, folders, services and machines were made for the test. **Production was not contacted, and no suite here is dated.** Raw output stays private; the last column gives the start of its SHA-256.

| Suite | Driver | SHA-256 of the driver | Where | Began (UTC) | Result | Raw output |
|---|---|---|---|---|---|---|
| defects shown on r9 | [wg-r9-defects.sh](../../release-18a018d6-successor-20261201/rehearsal/writer-guard/wg-r9-defects.sh) | `572517802bd3546fcf7b8a4c3b33a95eaacfc248b413eb94c60cb472e2f005a3` | DEV, PostgreSQL 16 | 2026-12-31 05:20 | 15 of 15 shown (scripts of `e8ca2ffb`) | `d059a137b26b1795` |
| writer guard | [wg-guard.sh](../../release-18a018d6-successor-20261201/rehearsal/writer-guard/wg-guard.sh) | `e5ee50a382795a7d2877bcfa9f8f1fdd83b9fdadcb6c1f39b7cab3dd244849bb` | DEV, PostgreSQL 16 | 2026-12-31 05:36 | **357 of 357** | `ad1606cd9d78a689` |
| safety of the test tools | [wg-safety-test.sh](../../release-18a018d6-successor-20261201/rehearsal/writer-guard/wg-safety-test.sh) | `4aa7ab3473d9104be09d714f090c848905a6340f171acc32489e77a0814c7708` | DEV | - | **33 of 33** | `3be5f1c8dfa5673d` |
| migration row, guard and rollback together, with the candidate's own `release.mjs` | [cr-run.sh](../../release-18a018d6-successor-20261201/rehearsal/combined/cr-run.sh) | `9f67f03bafa2677e53df078dbd54a746736c8769cc1583efcdcf9d5d3b19882e` | DEV, PostgreSQL 16, systemd user service | 2026-12-31 05:36 | **152 of 152** | `603c5b8827d5377f` |
| part 1: pause, deadline, rollback, refs | [part1-test.sh](../../release-18a018d6-successor-20261201/rehearsal/part1/part1-test.sh) | `7847095c808dcf7e0d406d0b3176ee3fe19174f1438a4352c61908864a2127ed` | DEV | 2026-12-31 05:36 | **157 of 157** | `621cc72d6709b235` |
| sending of verified bytes | [r4-test.sh](../../release-18a018d6-successor-20261201/rehearsal/part1/r4-test.sh) | `8b9321fa96c3d05a7952e09e4eef62334e964c86e0195c8e2bb6572b7181b083` | DEV | - | **11 of 11** | `44508d6a6908d37a` |
| reboot check | [reboot-check-test.sh](../../release-18a018d6-successor-20261201/rehearsal/reboot-check/reboot-check-test.sh) | `7163b1c66795176118d835af46860ca9001d3c5c3650833f6cba92537d93ebab` | DEV | 2026-12-31 05:37 | **245 of 245** | `bb323121ed44158f` |
| nine write tools | [nt-tools.sh](../../release-18a018d6-successor-20261201/rehearsal/nine-tools/nt-tools.sh) | `b75f1ef76bec448468ccf1b9be5ef83e4135920948d624306b93a96192b3ec75` | DEV, PostgreSQL 16, synthetic | 2026-12-31 05:42 | **181 of 181** | `583cafd34e6a1620` |
| migration 119 | [m119-synthetic.py](m119-synthetic.py) | `61b75a058051b0c2d908a5e69cccd9d04fee159d754936dd36938c7da3f825f3` | DEV, PostgreSQL 16, synthetic; [difference from the packet's driver](r10-derived.diff) | 2026-12-31 05:45 | **181 of 181** | `cbac47132a27187a` |
| full release rehearsal | [rehearse-d4.sh](../../release-18a018d6-successor-20261201/rehearsal/rehearse-d4.sh) | `b6a11ba6dfddb229d2c6546370ca631ff2eab4a39b6e6784bb53d7646c21caa8` | DEV | 2026-12-31 05:40 | **551 of 551** | `46cde07f84d77536` |
| staging block of the runbook | [succ4-block-test.sh](../../release-18a018d6-successor-20261201/rehearsal/succ4-block-test.sh) | `77d4002d144bb0b79cf82af2f04316c5e8eaf50887491a294a64a298317fd141` | workstation | 2026-12-31 05:39 | **13 of 13** | `ce0fd0a1b883af85` |
| printed commands | [printed-check.sh](../../release-18a018d6-successor-20261201/rehearsal/printed-check.sh) | `7e472b0d08c0b16926bf7e9c54001884b64592236df353e5498d173f6d25c47b` | workstation | 2026-12-31 05:39 | **82 of 82** | `b422df841386888c` |
| workstation rows | [rows-test.sh](../../cycle-20261230c/351/tests/rows-test.sh) | `6fa717668cd3bb43d81aa699f4ebf3d68d7284cc91028ceb8bb9d1e99e160edc` | DEV | 2026-12-31 05:40 | **125 of 125** | `12021f8409fde328` |
| their negative controls | [rows-mutation-test.sh](../../cycle-20261230c/351/tests/rows-mutation-test.sh) | `e6e5867c0ea2a545c7cbcf08b3e29d7a91eadbfa8789494ed595358086d9501c` | DEV | - | **30 of 30** mutants found | `6a751b26a3592f03` |
| recovery volume, r10 tool | [test-pull-volume.sh](../../../../../tools/maintenance/test-pull-volume.sh) | `a768eb121288ce524235edb7d841f33547074e4b6b0f1e93cd66e89775b807c6` | emulated machine, Linux 6.8, systemd 255 | 2026-12-31 08:04 | **421 of 421**, 56 starts | `853cf9457254724d` |

The combined suite also reads [cr-real.sh](../../release-18a018d6-successor-20261201/rehearsal/combined/cr-real.sh), `b0bd94f5356fe790fd75fd35bf162245d54b61de8fd86e4042a82b58d71640cc`. It takes `release.mjs` from the candidate and checks it against its pin, `06d79995eb289f40bd62bd9e88ecf37fdc48afbdf1279d473c34e0e201e06228`.
The tool of the volume run: `pull-volume.sh` `766071823207bcfb7b4ac96d6f41d68680d698697e94a086b931c921cbc87298`. The previous pull script in it is that of `398fad96d`, `bdd734a044c6e25e`, the one that `bounded-pull.md` names. The bounded transfer itself (`offhost-pull.sh`) has the bytes of r8; its result of 47 of 47 stands and was not repeated.

## R9-06 on the r9 tool

The r9 tool (`d681b57db4bff3d7`) in the same test, shortened to end after the third start: 97 passed, 17 failed (raw output `a352dc1fe5b1165d`, began 2026-12-31 08:04). It stops with `pull-prod.volume is not a plain file of root with one name` when the completed command is repeated. All 17 failures concern that repeat, the kill loop included; the other cases pass.

## Runs that ended badly, and why

| Run | End | Cause |
|---|---|---|
| part 1, draft | 153 passed, 4 failed | the new search for a forbidden instruction also caught the correct sentence "NO restart is owed". The search was corrected; the script did not change |
| together, draft | 151 passed, 1 failed | the test started the service again in the same second in which the old one had written its errors. The guard reads the journal from the whole second of the start, so it refused, correctly. The test now waits |
| nine tools, first run | 153 passed, 0 failed | complete, but without the checkout of the corrected label tool, so 28 checks fewer than for r9. Repeated with it; the row above is that run |
| three suites on the packet, first start | did not start | the packet was unpacked one folder too deep. Unpacked again; nothing had run |
| volume, first run | 418 passed, 3 failed, 56 starts (raw output `b367d36bc9ae5f5a`) | Two: the run was given a later version of the previous pull script (`05867370c`), which refuses with other words than the test expects; it wrote nothing. One, at the killed repeat of a completed way back: the result was right, but the test counted the removal of the tool's own left-over mount place as a change. The run now uses the documented script, and the test leaves out that one name and still requires that it is gone. The tool's last line said that nothing was changed; it now names what was not changed. No step of the tool changed. The row above is a complete new run on the final bytes |
| volume, first run with the r9 tool | 95 passed, 19 failed | the same wrong script: two failures more than in the run above |

## Result lines

[guard](results-guard.txt), [together](results-combined.txt), [part 1](results-part1.txt), [nine tools](results-nine-tools.txt), [volume](results-volume.txt), [defects on r9](results-r9-defects.txt).

## What must run again

The dated packet changes bytes (its literals, pins and drivers), so every suite above has to run again on it, with a new record of this kind.
