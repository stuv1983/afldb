# AFLDB-ISSUE-388 P6 evidence: design presentations of `/aflw` and its nine children, `/about`, `/privacy`, the boundaries

Plan `documentation/plans/PLAN-issue388-p6-execution.md` (rev 39; criteria E1-E12, per design R1-R5 and L1-L3). Owner launch
instructions `OWNER-LAUNCH-20261215.md` (verbatim). Parity table `documentation/plans/PLAN-issue388-p6-parity.md`. Issue plan
`issues/open/AFLDB-ISSUE-388.md` section 7k holds every disposition and the resume point. Agent returns
`.phaneslight/returns/issue388-p6-20261215/` (gitignored). Host times UTC (14 Dec UTC = 15 Dec AEDT for the first runs).

## Runs

| Run | Code head | Outcome | Evidence |
|---|---|---|---|
| S0b | `e70da22d` | Preflight BLOCKED only by the untracked `.codex/` (not ISSUE-388; failed check stays recorded; owner exception PX-1 of 15 Dec covers exactly the five `.codex/agents/*.toml` files, plan section 10); DEV facts read; admin 21 census after-deactivation PASS; 50 instances | `results/s0b-dev-facts.txt`, `instances.json` |
| E1-early | cand `0f22d085` vs base `1d819a91`; sd stub | Classic equal (routes, HTML 57/57, masked chunk gate, CSS); pilot boundary renders, SD = base 18/18; not-found 24/24; F-E1e-01 to the owner | `results/e1-early-*` |
| E1-mid | cand `3081a45c` vs base `1d819a91` (all three designs landed, manifest) | **PASS**: route tables identical (cand, fr, sd, ca); HTML `p6e1` 57/57 equal; masked layout/error 3/3 equal, `/_not-found` chunks 9/9 equal or masked-equal; CSS only 3.6 (1), `/seasons` chunk 3.6 (8); no design font (217 routes); **SC-1 PASS** (`/about`, `/privacy` static on all five builds, Classic HTML byte-identical); computed styles at S4a (`pw-classic`); F-E1m-01..-05 INFO | `results/e1-mid-*`, `results/s4a-builds.txt` |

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

## Criteria

| # | State | Evidence |
|---|---|---|
| E1 | Early subset PASS (stubs); **mid PASS at `3081a45c` with SC-1**; computed styles and final pending (S4a) | `results/e1-early-analysis.txt`, `results/e1-mid-summary.txt` |
| E2 | S1 focused set PASS (2059 passed, 36 todo; typecheck 0; lint gate 338/43); full DB-free run pending | returns 08, 09; orchestrator run |
| E3 | pending (S4a) | |
| E4 | Allowlist guard PASS at S1a; telemetry 10 = 10, 0 untagged, 0 health | `results/e1-early-close.txt` |
| E5 | Parity contract in place (38 fields; Classic self-tests green; design cases todo) | parity table |
| E6 | Boundary files SHA-pinned; render cases green; pilot done (pointer: `reset()` re-renders without re-fetch, second `PAGE_CRASH` beacon only, boundary again, SD = base); **E6 amended by owner OD-2 (15 Dec): Tab focus, pointer, Enter and Space activation, equal to Classic under the same fault; keyboard activation pending S4a**; recovery = ISSUE-399 | `results/e1-early-fault-pilot-*` |
| E7-E12 | pending | |

## Tagged search rows

Tag `afldb-issue388-p6`. Ledger: E1-early 10 (window from 2026-12-14T20:27:15Z) = DB 10; E1-mid 92 (window from 21:56:00Z; 88 of them the Classic font check) = DB 92; total 102; 0 untagged, 0 health events.

## Host

Kit `/mnt/ssd/afldb-i388-p6-kit` (this `tools/` folder plus `instances.json`, `p5-nl.json`, the bundle). The base workspace is kept for E1-mid; cand and sd deleted 15 Dec after the
ownership, process and evidence check (their `p6/` folders, 773 files incl. the E1-early telemetry ledgers, archived to
`D:\tmp\afldb-i388-p6-e1early-host\e1early-cand-sd-p6.tgz`, SHA-256 `6f08864fd69ad0ac8972f69e67452a5a32a68db610b8e2442b84a87402cb1c70`). No server is running. Frames: `reports/ui-evidence/2026-12-15-issue388-p6-e1early/` (gitignored).
