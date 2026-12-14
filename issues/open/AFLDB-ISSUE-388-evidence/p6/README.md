# AFLDB-ISSUE-388 P6 evidence: design presentations of `/aflw` and its nine children, `/about`, `/privacy`, the boundaries

Plan `documentation/plans/PLAN-issue388-p6-execution.md` (rev 39; criteria E1-E12, per design R1-R5 and L1-L3). Owner launch
instructions `OWNER-LAUNCH-20261215.md` (verbatim). Parity table `documentation/plans/PLAN-issue388-p6-parity.md`. Issue plan
`issues/open/AFLDB-ISSUE-388.md` section 7k holds every disposition and the resume point. Agent returns
`.phaneslight/returns/issue388-p6-20261215/` (gitignored). Host times UTC (14 Dec UTC = 15 Dec AEDT for the first runs).

## Runs

| Run | Code head | Outcome | Evidence |
|---|---|---|---|
| S0b | `e70da22d` | Preflight BLOCKED only by the untracked `.codex/` (not ISSUE-388); DEV facts read; admin 21 census after-deactivation PASS; 50 instances | `results/s0b-dev-facts.txt`, `instances.json` |
| E1-early | cand `0f22d085` vs base `1d819a91`; sd stub | Classic equal (routes, HTML 57/57, masked chunk gate, CSS); pilot boundary renders, SD = base 18/18; not-found 24/24; F-E1e-01 to the owner | `results/e1-early-*` |

## Builds

| Run | Label | Workspace (`/mnt/ssd/...`) | BUILD_ID |
|---|---|---|---|
| E1-early | base `1d819a91` | `afldb-i388-p6-base-20261214T1959Z` | `KgjisKL5lSVk5LnQotjCH` |
| E1-early | cand `0f22d085` | `afldb-i388-p6-cand-20261214T2012Z` | `K_1hoOfwgMNiUVlACDM_V` |
| E1-early | sd stub `0f22d085` | `afldb-i388-p6-sd-20261214T2020Z` | `JenM6IjfRVgZxusc8CBg0` |

## Criteria

| # | State | Evidence |
|---|---|---|
| E1 | Early subset PASS (stubs); mid and final pending | `results/e1-early-analysis.txt` |
| E2 | S1 focused set PASS (2059 passed, 36 todo; typecheck 0; lint gate 338/43); full DB-free run pending | returns 08, 09; orchestrator run |
| E3 | pending (S4a) | |
| E4 | Allowlist guard PASS at S1a; telemetry 10 = 10, 0 untagged, 0 health | `results/e1-early-close.txt` |
| E5 | Parity contract in place (38 fields; Classic self-tests green; design cases todo) | parity table |
| E6 | Boundary files SHA-pinned; render cases green; pilot done; **"re-requesting" measure unattainable (F-E1e-01), owner item OD-2** | `results/e1-early-fault-pilot-*` |
| E7-E12 | pending | |

## Tagged search rows

Tag `afldb-issue388-p6`. Ledger: E1-early 10 (window from 2026-12-14T20:27:15Z) = DB 10; 0 untagged, 0 health events.

## Host

Kit `/mnt/ssd/afldb-i388-p6-kit` (this `tools/` folder plus `instances.json`, `p5-nl.json`, the bundle). Workspaces listed under Builds
are kept for E1-mid; no server is running. Frames: `reports/ui-evidence/2026-12-15-issue388-p6-e1early/` (gitignored).
