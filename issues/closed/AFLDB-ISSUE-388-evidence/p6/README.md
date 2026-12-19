# AFLDB-ISSUE-388 P6 evidence: design presentations of `/aflw` and its nine children, `/about`, `/privacy`, the boundaries

Plan `documentation/plans/PLAN-issue388-p6-execution.md` (rev 40; criteria E1-E12, per design R1-R5 and L1-L3). Owner launch
instructions `OWNER-LAUNCH-20261215.md` (verbatim). Parity table `documentation/plans/PLAN-issue388-p6-parity.md`. Issue plan
`issues/open/AFLDB-ISSUE-388.md` section 7k holds every disposition and the resume point. Agent returns
`.phaneslight/returns/issue388-p6-20261215/` (gitignored). Host times UTC (14 Dec UTC = 15 Dec AEDT for the first runs).

## Runs

| Run | Code head | Outcome | Evidence |
|---|---|---|---|
| S0b | `e70da22d` | Preflight BLOCKED only by the untracked `.codex/` (not ISSUE-388; failed check stays recorded; owner exception PX-1 of 15 Dec covers exactly the five `.codex/agents/*.toml` files, plan section 10); DEV facts read; admin 21 census after-deactivation PASS; 50 instances | `results/s0b-dev-facts.txt`, `instances.json` |
| E1-early | cand `0f22d085` vs base `1d819a91`; sd stub | Classic equal (routes, HTML 57/57, masked chunk gate, CSS); pilot boundary renders, SD = base 18/18; not-found 24/24; F-E1e-01 to the owner | `results/e1-early-*` |
| E1-mid | cand `3081a45c` vs base `1d819a91` (all three designs landed, manifest) | **PASS**: route tables identical (cand, fr, sd, ca); HTML `p6e1` 57/57 equal; masked layout/error 3/3 equal, `/_not-found` chunks 9/9 equal or masked-equal; CSS only 3.6 (1), `/seasons` chunk 3.6 (8); no design font (217 routes); **SC-1 PASS** (`/about`, `/privacy` static on all five builds, Classic HTML byte-identical); computed styles at S4a (`pw-classic`); F-E1m-01..-05 INFO | `results/e1-mid-*`, `results/s4a-builds.txt` |
| S4a final head | `fd205ce9` vs base `1d819a91`; fr, sd, ca | **PASS, no product finding** (return 24): E1-final (HTML 57/57, masked chunks with no exception, `/_not-found` 9/9, CSS 3.6 (1), fonts, redirects, styles 1044/1044 carried, F-S4b2-01/-03 INFO); SC-1; counted FR/SD/CA 14/0 each; consent 2/0 each; `ph` all PASS; E11 FR 37/0, SD 38/0, CA 35/2 (ISSUE-394) | `results/e1-final-*`, `results/s4a2-*` |
| S4a part B | `fd205ce9` | **PASS** (return 25): fault runs 18 frames per build, `fault-compare` 630 measures equal; E6 as amended demonstrated (Tab ring, pointer, Enter, Space; equal to base; recovery none in any build = ISSUE-399); control frames 30/30 byte-identical | `results/s4b-*` |
| S4v | `fd205ce9` | All 5,513 pulled frames and 180 first-paint frames directly viewed (wave 1 returns 26-27, wave 2 returns 30-73, coverage by script); E5 Classic comparison; GAP-01 closed; findings index 175 rows; rulings in 7k | `results/s4v-*` |
| S5a | `fd205ce9` | Closure **PASS** (return 28): PX-1, allowlist guard, focused 2131, typecheck, lint 338/43, full DB-free run (environmental failures only), drift none | return 28 |
| R1 | `15662e59` (SD CSS) | Rule 8.3 re-validation (return 77): Classic E1 in full PASS, SC-1 PASS, ph SD 192/192, E11 SD 38/0, fixes measured; SD counted 12/2 = hook defect F-S4v-r1-01 | `results/s4r1-*` |
| R1 hook fix | `5c526fa7` (test only) | SD counted **14/0** (consent 2/0) on the R1 builds (return 81); E9 team sheets: player row header pinned and whole at start/mid/max at 360/390 (0 failing of 1152 reads), fit at 760+; frames vs R1 1396/1452 equal, the rest `aflw-home` random block (22) and corner noise (34) | `results/s4r2-*` |
| R1 frames viewed | `15662e59` | 397 PNGs on 66 sheets (`review/sd-r1/`, return 83), viewers v35-v38 (returns 85-88) 66/66 by script; R1 MEDs confirmed fixed; no MED+; LOW F-S4v-sd-r1-v37-1/-2, v38-1 (Seasons wrap splits the season label; first glyph touches the pin at max) | `results/s4v-r1-v3*.md` |
| R0 to R4 | `1c01a541` (remediation, ISSUE-398) | **PASS**, every check explained | `results/r3-summary.md`, `results/r3-*`, `results/r2-*` |
| R5 | merge `b5974982` | **PASS**: PR #72, verified backup, Classic deploy `b5974982589e-bHhy41Bshk_qeWvnxDhz3` (second execute; the first stopped itself, exit 43), E7, smoke, cleanup | `results/r5-*` |
| R6, R7 | - | E8 prepared, not run; second owner checkpoint | `S6C-E8-PREPARED-20261217.md`, `OWNER-CHECKPOINT-S7b-20261217.md` |
| C1 (18 Dec) | `a557e41b` (Stats Desk cue CSS, R-3, region audit) | **PASS**: text cut under a weak shade 16 → 0; audits TEXTCUT 5 → 0 and 9 → 0, nothing new; SD browser 14/14, 38/38; Classic vs `11eabb7a`: HTML 206/206, styles 1044/1044, fonts 0; 229 tagged rows deleted. Not pushed or deployed | `results/c1-*`, `SD-TARGETED-INVESTIGATION-20261218.md` |
| Completion (19 Dec) | `ac35f473` (RA-02 tests, RA-01 FR/CA cue, F-002 focus reveal, readiness flags x3) | **PASS**: RA-01 text cut FR 5 → 0, CA 8 → 0 (F-003 header-only stays, accepted); F-002 focus failures FR 294 / CA 278 / SD 525 → 0; route tables, `site-design-check` x3 + Classic, isolation 35/35, body/SEO; pw-live FR 37 / CA 37 / SD 38, 0 failed; focused 613/613 | `READINESS-*-20261219.md`, `results/ra01-*`, `results/f002-*`, `results/final-*` |
| Final merge and DEV (19 Dec) | PR #78 → `c0696402` | **PASS**: verified backup B0, release `c0696402165f-6JMvTHwB5DFXw-6e6Zp4c` (Classic, four workers), body 186/0 and SEO 206/0 on the re-runs, selection "classic", telemetry deltas 0 | `results/finaldev-20261219/` |
| Closure (19 Dec) | `c0696402` | Independent verification **PASS-WITH-FLAGS** (0 MED+; 3 LOW, 4 INFO dispositioned); mutation check of the readiness gate PASS; owner final-closure decisions; **P6 COMPLETE** | `results/closure-20261219.md`, `results/ra02-mutation-check-20261219.txt`, `OWNER-DECISIONS-20261219-CLOSURE.md`, `LIVE-SWITCH-CRITERION-20261219.md` |

## Builds

| Run | Label | Workspace (`/mnt/ssd/...`) | BUILD_ID |
|---|---|---|---|
| E1-early | base `1d819a91` | `afldb-i388-p6-base-20261214T1959Z` | `KgjisKL5lSVk5LnQotjCH` |
| E1-early | cand `0f22d085` | `afldb-i388-p6-cand-20261214T2012Z` (deleted 15 Dec, `p6/` archived) | `K_1hoOfwgMNiUVlACDM_V` |
| E1-early | sd stub `0f22d085` | `afldb-i388-p6-sd-20261214T2020Z` (deleted 15 Dec, `p6/` archived) | `JenM6IjfRVgZxusc8CBg0` |
| E1-mid / S4a | cand `3081a45c` | `afldb-i388-p6-cand-20261214T2148Z` | `jcnHgVdu6V_N98zmuyYLQ` |
| S4a | fr `3081a45c` | `afldb-i388-p6-fr-20261214T2200Z` | `voC_VLo_dMNUT8IuYMVXo` |
| S4a | sd `3081a45c` | `afldb-i388-p6-sd-20261214T2200Z` | `Hj_jcb_eEdERQykaNri_D` |
| S4a | ca `3081a45c` | `afldb-i388-p6-ca-20261214T2200Z` | `zI_agflIAxckkGGCPpZmT` |
| S4a final | cand `fd205ce9` | `afldb-i388-p6-cand-20261215T1000Z` | `alUzE_fh2Pun29RorAKzw` |
| S4a final | fr / sd / ca `fd205ce9` | `afldb-i388-p6-{fr,sd,ca}-20261215T1005Z` | `4zY9dU5LZANzILzLSzwmh` / `Ls_XhB4a-J-87ClK_-c4C` (superseded by R1) / `4jnc9HSlmZ9uX4rNgsRBX` |
| R1 | cand / sd `15662e59` | `afldb-i388-p6-cand-20261215T1830Z` (tests at `5c526fa7`), `-sd-20261215T1835Z` | `yvvQ_0UvT9Lxs94fwSkna` / `HXXcM85-BIPcO8woLoaRR` |
| C1 | cand / sd `a557e41b` | `afldb-i388-p6-cand-20261218T0829Z`, `-sd-20261218T0829Z` | `lqbRshtO-SeVkL99UBhY6` / `LbRpzeI9kMwsVcwcBuhlt` |

Part-A workspaces (`3081a45c`) archived 16 Dec (`D:\tmp\afldb-i388-p6-parta-host\`, host = local SHA-256), deletable. Controls `-{fr,sd,ca}-20261215T0935Z`.

## Criteria

**Final state, 19 December 2026: P6 COMPLETE.** E1-E12, R1-R5 and LA1-LA6 (owner's Option A, replacing L1-L3) met:
`READINESS-COMMON-20261219.md` section 7. Footy Record, Stats Desk and Club Archive READY; Classic the only LIVE design. Every P6
DEV-host workspace and the kit removed (`results/host-logs/cleanup-20261219.log.txt`); workstation frames and agent returns archived to
`D:\afldb-retained\issue388-p6-20261219\` (SHA-256 re-verified 19 Dec). The tables below are historical.

**State on 18 December 2026:** `OWNER-CHECKPOINT-S7c-20261218.md` is current. The table below is the state of 16 December, with these changes: E7 and E9 PASS on the new release and the final builds, E11 is FR 37, SD 38, CA 37 with no failure, E12 is done except for the owner's answers, and E8 waits for the owner's window.

| # | State | Evidence |
|---|---|---|
| E1 | **PASS** early, mid, final (`fd205ce9`) and in full again at R1 `15662e59`; SC-1 PASS at every build | `results/e1-*`, `results/s4r1-*` |
| E2 | Focused set PASS (2133 at R1); typecheck 0; lint gate 338/43; full DB-free run at S5a (environmental failures only); S5b delta pending | returns 28, 75 |
| E3 | **PASS**: counted FR/SD/CA 14/0 (SD re-run 14/0 at `5c526fa7`), consent 2/0; every frame directly viewed (S4v) | `results/s4a2-*`, `results/s4r2-*`, `results/s4v-*` |
| E4 | Allowlist guard PASS (S5a); telemetry ledgers equal, 0 untagged, health delta 0 every pass; DEV deltas at S6b | return 28 |
| E5 | **PASS**: automated parity in each counted pass; Classic cross-design comparison (returns 35, 37, 39) | `results/s4v-e5-classic-compare.md` |
| E6 | **PASS as amended** (S4a part B): boundary in each design, Tab ring, pointer, Enter, Space, equal to base; recovery none in any build (ISSUE-399) | `results/s4b-*` |
| E7 | Loopback PASS (S4a); DEV cluster after S6b pending | |
| E8 | Pending gate A (admin 21, owner) | |
| E9 | **PASS**: identity at start/mid/max where overflowing, edge contrast min 5.9:1 (SD) / 5.76:1 (CA), `ph` PASS; LOWs recorded (index); F-S4v-e5-01/-02 LOW | `results/s4a2-*`, `results/s4r2-*` |
| E10 | PASS at S4a (staff frames Classic) | `results/s4a2-*` |
| E11 | FR 37/0, SD 38/0 (also at R1), CA 35/2 (ISSUE-394 failures stay failures) | `results/s4a2-*`, `results/s4r1-*` |
| E12 | S5b closure, S6a end-gate, S6b merge/deploy/cleanup, owner eyeball pending | |

## Tagged search rows

Tag `afldb-issue388-p6`. **1,312 tagged rows at 16 Dec** (S4a 1,078; R1 +231; R1 hook re-run +3; every window ledger = DB, 0 untagged, health delta 0); untagged health rows 63-68 untouched (F-S4a-09, owner). Earlier ledger: E1-early 10 (window from 2026-12-14T20:27:15Z) = DB 10; E1-mid 92 (window from 21:56:00Z; 88 of them the Classic font check) = DB 92; total 102; 0 untagged, 0 health events.

## Host

Kit `/mnt/ssd/afldb-i388-p6-kit` (this `tools/` folder plus `instances.json`, `p5-nl.json`, the bundle). **State 16 Dec (after the R1 hook re-run):** kit; base `-base-20261214T1959Z`; final-head `-cand-20261215T1000Z`, `-{fr,sd,ca}-20261215T1005Z`; R1 `-cand-20261215T1830Z`, `-sd-20261215T1835Z`; controls `-{fr,sd,ca}-20261215T0935Z`; part-A workspaces archived and deletable; no server running. Earlier history: The base workspace is kept for E1-mid; cand and sd deleted 15 Dec after the
ownership, process and evidence check (their `p6/` folders, 773 files incl. the E1-early telemetry ledgers, archived to
`D:\tmp\afldb-i388-p6-e1early-host\e1early-cand-sd-p6.tgz`, SHA-256 `6f08864fd69ad0ac8972f69e67452a5a32a68db610b8e2442b84a87402cb1c70`). No server is running. Frames: `reports/ui-evidence/2026-12-15-issue388-p6-e1early/` (gitignored).
