# R6 r13: Astra's r12 findings on draft PR 5 (29 November 2026)

**Status: PROPOSED. Nothing installed. Production was not contacted. No live permission, account, key, endpoint or tag was
changed. R6 stays NO-GO. PR 5 stays draft and unmerged.** Astra's verdict at `75f65a21` was FINDINGS: two MED items under OPEN 1 and
the LOW F-02 under OPEN 2. All three are fixed in the repository. **OPEN 1 and OPEN 2 stay OPEN pending Astra's re-review**; neither
is claimed closed here. Cases 1, 3 (reboot ordering) and 4 were closed in her review and are not touched. D1, D2 and D4 (r12 README)
remain Stu's decisions. Production release and production reboot remain **NO-GO**.

## Result

| Astra finding | r13 status | What changed |
|---|---|---|
| 1. MED: a held promotion prints an actionable, unleased restart (`deploy/release.mjs` `afterSwitch()` printed the bare `systemctl restart afldb` before the protected instruction) | fixed; OPEN 1 pending re-review | `afterSwitch()` takes the hold ID; new exported `restartInstruction(holdId)`. A held promotion prints only `… afldb-phase4.sh use --hold-id <id> -- systemctl restart afldb (OWNER-PROCEDURE §A adm-use-restart; never a bare restart)`. Rollback and unheld promotion print the ordinary instruction unchanged |
| 2. MED: the printed release commands can select the historical scripts (§4 runs from the staged `scripts/`; the r12 P2–P5 rows named the successor scripts by bare filename; the historical P4 ignores `HOLD_ID` and promotes without `--access-hold`) | fixed; OPEN 1 pending re-review | RUNBOOK §0 stages the successor directory once, from `SREV` (= OWNER-PROCEDURE `REV`), as `$SUCC`, and verifies it (`sha256sum -c --strict`, manifest digest = the r12 pin `5ecc952e…`, exactly five entries) before printing `SUCC VERIFIED`; §4's P2, P3, P4 and P5 rows redirect from `"$SUCC/r1-p….sh"` explicitly; without `SUCC VERIFIED`, STOP before P2. P3b (read-only) is the one historical script left between P3 and P4. The successor P4's `ACCESS HOLD ENFORCED` capability check is therefore on the printed path |
| 3. LOW, F-02: both gates let the packet digest and the validated call identity come from different headers | fixed; OPEN 2 pending re-review | `afldb-gate-accept.sh` part (j) reads the packet only from each input's ONE wrapper header line, which must also carry the expected mode (`version`, `version`, `g0`/`a2`) and exactly this evaluation's `transport=`; it uses the texts (c), (d) and (h) already read, never a second read. The whole-input `wrapper-packet=` count stays 1 |

Astra's INFO on r11: the r11 README's Verification table now points to the r12 list of superseded suites (and on to r13).

**Revisions.** Tested revision (every executable and harness byte): `8196566cf2613525601c9080cec570d8293cc10e` (round 5). Pin commit
(text only on top of it): `5c96daf1725aad477553c8f159386bfbe845af7b`. Rounds 1 `d46f3bed`, 2 `918ac811`, 3 `8a0ac5b1` and 4 `5867e8d2` were never published.
Round 2 changed only the r13 suite (six expectations, below); round 3 only the three DEV image builders (the conditional apt mirror
fallback) and the r13 `pc-run.sh` header; round 4 only one r8p expectation (below); round 5 made the mirror unconditional in
`r8p-host.sh` and the r13 `pc-host.sh` (the archive was flapping). `git diff --name-only 918ac811 8196566c` is `p4-host.sh`,
`r8p-host.sh`, `r8p-run.sh` and the r13 `pc-host.sh` and `pc-run.sh`; `git diff --name-only 8a0ac5b1 8196566c` is `r8p-host.sh`,
`r8p-run.sh` and `pc-host.sh`. So the checker, its manifest, the r13 suite and the authority rehearsal are byte-identical between the
local runs at `918ac811` and the tested revision; `deploy/release.mjs`, the vitest file and every Phase 4 file (`p4-host.sh`
included) are byte-identical between the DEV runs at `8a0ac5b1` and the tested revision.

**Pin table** (full values in OWNER-PROCEDURE §0 and §A `ws-vars`):

| Pin | r13 value | r12 value |
|---|---|---|
| `REV` | `8196566cf2613525601c9080cec570d8293cc10e` | `fb42486215d074dbe7d4a2774caf5134f14a5a87` (superseded) |
| `P_ACCEPT` (`$R9/accept/SHA256SUMS`) | `9e57adfef973b4dc7eca8fa8e2c8f995e23b215f4fa0843eca4e01a9e28eebc5` | `16f517e6…` (superseded) |
| `P_VERIFY`, `P_PHASE4`, successor, `P_BUNDLE`, `P_BACKUP`, `P_OWNERCHECKS` | unchanged: `60650b37…`, `d08e6ab0…`, `5ecc952e…`, `059f2ad4…`, `e3a68821…`, `70d05b10…` | the same |

The checker is `483242a58017ce4eab8f48328fda88468e9c576d3f4e041ad13f12c23f4925f6` (r12: `6375d0fc…`); `test-gate-accept.sh` in the
same manifest is unchanged. The wrapper, the verify packet, the bundle, `afldb-phase4.sh` and the successor scripts are byte-identical
to r12, so r12's r7v (15/15) and r12q (71) results stand for them; neither was re-run.

## Verification

The harness verdict is what the harness concluded; the caller exit is what the invoking command returned.

| Run | Revision | Harness verdict | Caller exit | Evidence |
|---|---|---|---|---|
| Checker suite `accept/test-gate-accept-r13.sh` (clean local clone, Git Bash) | `918ac811` (checker and suite byte-identical at the tested revision) | `GATE ACCEPT TESTS RESULT PASS cases=133 pass=133 fail=0 checker-sha256=483242a5…` | 0 | `accept/evidence/`, `evidence/local-t918ac811/suite-transcript.txt` |
| Checker suite, round 1 | `d46f3bed` | `RESULT FAIL cases=133 pass=127 fail=6`: n12, n13, n17, n30, r4, r8 got `…,wrapper` (below); every m case and both r12 controls as expected | 1 | not kept (the round-2 run replaced the evidence directory) |
| Authority rehearsal `accept/authority-rehearsal.sh` (disposable local remote) | `918ac811` (as above) | `AUTHORITY REHEARSAL RESULT PASS runs=21 as-expected=21 checker-sha256=483242a5…`; W1 `failed=pin,wrapper`, W1c and W2 `failed=wrapper`, positive controls GO | 0 | `accept/evidence/authority-rehearsal-*.txt`, `evidence/local-t918ac811/authority-caller.txt` |
| Phase 4 DEV harness (real `deploy/release.mjs`) | `8a0ac5b1` (`[TREE] harness files at HEAD: clean`; byte-identical at the tested revision) | `R12 PHASE4 HARNESS RESULT PASS (49 of 49 scenarios; residue 0 containers, 0 images, 0 workspaces)`; 826 checks ok (r12: 823, plus the three r13 checks), 0 FAIL; secret scan 0 | 0 | `evidence/phase4/t8a0ac5b1-*.txt` |
| Phase 4 DEV harness, first attempt | `918ac811` | `FAIL (pass=0 fail=0 of 49)`: `STOP image build failed` (apt could not reach archive.ubuntu.com); no scenario ran | 0 | not kept; this led to round 3 |
| Focused vitest `tests/deploy-release.test.ts` (DEV, Node v22.23.2, workspace from `git archive`) | `8a0ac5b1` (byte-identical, as above) | `Test Files 1 passed (1)`, `Tests 64 passed (64)` (the r13 assertions are inside the existing r12 `--access-hold` test) | vitest 0, caller 0 | `evidence/vitest/t8a0ac5b1-deploy-release.txt`, driver `dev-vitest.sh.txt` |
| r8 procedure harness `r8p-run.sh --verify-rev` (DEV; real wrapper-to-checker chain) | `8196566c` | `R8 PROCEDURE HARNESS RESULT PASS` (50 of 50); residue 0; the real chain: 8 acceptances print `INFO wrapper: reviewed packet at HEAD 60650b37…`; 6 `ACCEPT wrapper PASS`; 2 `ACCEPT wrapper FAIL`, both where the release-g0 gate is given the A2 call (`accept-post-phase4-release-g0`, expected `version,verdict,wrapper`; `accept-counterexample-release-g0`, now `owner-checks,reverify,version,verdict,wrapper`; *r14 correction (Astra): that scenario asserts exit 1, NO-GO and the presence of `owner-checks`, `reverify` and `version`; `wrapper` is an observed failure it does not assert*); the real-G0 variant has no wrapper failure | 0 | `evidence/r8p/r13r8p81-*` |
| r8 procedure harness, round 4 | `5867e8d2` | `STOP image build failed`, `STOP setup failed`, `RESULT FAIL`: the first `apt-get update` succeeded, so the conditional fallback did not fire, and the package downloads from archive.ubuntu.com then failed; no scenario ran. This led to round 5 | 1 | `evidence/r8p/r13r8p58-caller.txt` |
| r8 procedure harness, round 3 | `8a0ac5b1` | `R8 PROCEDURE HARNESS RESULT FAIL (1 failed, 0 pending)`: 49 of 50; `accept-post-phase4-release-g0` (the release gate given the real **A2** call, mode=a2) got `failed=version,verdict,wrapper`, the r12 expectation was `version,verdict`. The same class as suite case n17: (j) now refuses a packet from a header of the wrong mode. Round 4 changed the expectation; the real-G0 variant `accept-post-phase4-release-g0-g0verdict` passed with `version,verdict` in both rounds | 1 | `evidence/r8p/r13r8p8a-caller.txt` |
| Printed-commands harness `printed/pc-run.sh` (DEV, fresh HOME and clone) | `5c96daf1725aad477553c8f159386bfbe845af7b` (`REV` in `ws-vars` = the tested revision) | `PRINTED COMMANDS RESULT PASS`: c1 correct export, c2 altered tar, c3 altered export, c4a/c4b packet, c5a/c5c superseded pins each as expected (PASS); c5b wholly stale copy and c7 CRLF key INFO, as in r12; c6 static scan 20 blocks, 0 hits; residue 1/1; secret scan 0 | 0 | `evidence/printed/r13pc5c96-*` |

**Environment deviation (rounds 3 and 5).** At 08:17Z streamanator could not reach `archive.ubuntu.com` or `security.ubuntu.com` (HTTP
timeouts; github.com, example.com and `mirror.aarnet.edu.au` answered). The three image builders (`p4-host.sh`, `r8p-host.sh`, the r13
`pc-host.sh`) now add one Dockerfile step: if the first `apt-get update` reports `Err:`, the image's apt sources are rewritten to the
AARNet mirror; apt still verifies the signed Release files. With the archive reachable, the builds are as before. Round 5: at 08:40Z
the archive answered the index update but not the package downloads, so `r8p-host.sh` and the r13 `pc-host.sh` now always use the
mirror; `p4-host.sh` keeps the conditional form its passing run used. No byte under test
changed.

## Finding 1. A held promotion prints only the leased restart

* `deploy/release.mjs`: `restartInstruction(holdId = null)` (exported) and `afterSwitch(id, root, attendedWindow, holdId = null)`;
  `promoteUnderLinksLock` passes the hold ID when the promotion ran under `--access-hold`. The separate r12 line that followed
  `afterSwitch()` is removed, so exactly one restart instruction is printed.
* `tests/deploy-release.test.ts` (the r12 `--access-hold` test): the held instruction contains the leased command, mentions
  `systemctl restart afldb` exactly once and not the bare form; the unheld one ends with the bare form and has no `use --hold-id`.
* `phase4/p4-scen.sh` (real `release.mjs` on DEV): `promote-after-check-eof` (Astra's after-check EOF ordering) requires the
  promotion's output to contain no bare instruction and `systemctl restart afldb` exactly once; its rollback keeps the bare one and
  has no `use --hold-id`; `promote-checks` (the ACTIVE hold, no pause) prints only the leased one.

## Finding 2. The printed release path selects the successor scripts by path

* `RUNBOOK.md` §0 (new block after the historical staging): `SREV`, `git archive "$SREV" "$SD"`, a fresh `mktemp -d`, then
  `sha256sum -c --strict`, the manifest digest against `5ecc952e…`, and exactly five entries; `SUCC VERIFIED <path>` or `SUCC STOP`.
  A new shell has no `$SUCC`: the block is repeated, never replaced by a bare filename.
* §4: the working-directory sentence names the four historical scripts that must not run; P2, P3, P4 and P5 redirect from
  `"$SUCC/…"`; P3b is labelled as the one historical script between P3 and P4; the P4 PASS column adds that `release.mjs` prints only
  the leased restart, and that a P4 result without a preceding `LEASE ACTIVE` means the historical P4 ran (do not restart; the
  owner decides).
* Checked locally: the successor manifest at the reviewed revision verifies (four `OK`), its digest is `5ecc952e…`, five entries.
  The §0 block itself was not executed (the runbook's staging needs the owner's clone path).

## Finding 3 (F-02). Part (j) binds the packet to the validated header

* `afldb-gate-accept.sh` (j): `wpk TEXT MODE` requires `cnt '^== afldb-verify-call ' = 1`, the header regex with `mode=MODE
  transport=$TR pinned-bundle=<64 hex> wrapper-packet=(<64 hex>) key=` on that line exactly once, and the token once in the input. It
  is called on `$C`, `$D` and `$E`, the texts (c), (d) and (h) read; the three `rd` rereads are gone. The FAIL text is
  `need one wrapper header per input with mode, transport=<T> and wrapper-packet= on that one line (token once): …`, short enough for
  the 200-character ACCEPT line.
* Suite (r13 copy): **m1** G0 verdict and **m2** A2 verdict (NG-PRE), each a mixed record whose validated header has no packet plus
  another call's header carrying the reviewed packet (token once): NO-GO `failed=wrapper`, verdict itself PASS. **m3**, **m4** the same
  for 4.6 (release-g0, NG-PRE): `failed=wrapper`, version PASS. **m5** a stale-packet header of the right mode plus a reviewed one of
  another mode: `failed=wrapper`. **m1r12**, **m2r12**: the r12 checker blob (`75f65a21`, sha256 `6375d0fc…`) on the m1 and m2 inputs
  gives **GO**: the defect, reproduced.
* Six r12 cases change expectation (round 2): n12, n13, n30, r4 (wrong transport) and n17, r8 (wrong mode) already failed version or
  verdict; (j) now reads the packet only from a header of the expected mode and transport, so they also fail `wrapper`.
* The authority rehearsal is r12's, unchanged in substance (a header line added), run against the r13 checker.

## Residuals (not closed by r13)

* The successor P4's STOP against 17822b29's own `release.mjs` is still by reading, not rehearsed (r12 residual); r13 only makes the
  printed path reach it. D4 is unchanged.
* The RUNBOOK §0 r13 block was checked by its parts, not run end to end as printed (no printed-commands harness covers the release
  RUNBOOK; the OWNER-PROCEDURE harness does not include it).
* Part (j) stays self-attested (r12 residual): it binds a stale or combined record, not a forged transcript.
* r12's F-03 (TERM and kill -9 after the final check argued, not rehearsed) and the P3 tmux path are unchanged.
* No independent pre-review of r13 was run; Astra's re-review is the review.
* The gates accept Melbourne 24–29 Nov only; the window was not re-dated. From 30 Nov no wrapper-based DEV re-run (r7v, r8p) works
  without a reviewed re-dating.

## Decisions only Stu can make

Unchanged from r12: D1 (merge with a merge commit and the review tag), D2 (the four time limits), D4 (a candidate containing the r12
`release.mjs`), Phase 4 approval, qualifying an independent off-host endpoint, and re-dating the window before any real use.
