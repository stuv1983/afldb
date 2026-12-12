<!-- DOC | Launch brief for the AFLDB-ISSUE-388 phase P5 orchestrator run and its review -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->
# AFLDB-ISSUE-388 P5 launch brief (rev 32 DRAFT, 12 Dec 2026)

This is the brief the main session gives `afldb-orchestrator` when the owner starts P5, in a fresh session. **It is not
approved, and nothing here runs before the owner says so.**

## Before launch (main session)

1. P4 has exited and its records have merged: `origin/main` `0c75e90b` (PR #66; issue plan rev 31). Confirm with
   `git ls-remote origin refs/heads/main` before launch, not from a summary.
2. The worktree and branch already exist: `D:\dev\afldb-issue-388` on `claude/issue-388-p5`, created from `origin/main`
   `0c75e90b`, carrying these drafts (committed by the owner). Do not re-run `worktree:bootstrap`. Check that the tree is
   clean apart from the untracked `.codex/` (leave it alone), then run
   `npm run preflight -- --mode implementation --issue 388`.
3. `documentation/plans/_index.md` regenerated with `doc-index` so the two P5 drafts are listed.
4. **Owner decisions needed at launch** (none is pre-answered here):
   - **(1) Command authorisation** (CLAUDE.md section 9): "Approve as listed" for the commands in execution plan section 13,
     or an amended list. In short, as in P4:
     - workstation build, test and Git commands; PR, review and merge through the GitHub API;
     - disposable DEV-host workspaces, one build at a time, at most three loopback servers;
     - read-only `afldb_dev` queries (instances, connection slots, `grid_solver.audience`, the admin 21 census, search-log
       counts) and a read-only, count-only check of whether DEV accepts the run tag;
     - tagged test search rows (tag `afldb-issue388-p5`; **expected about 1,500-2,000**, against P4's 4), deleted at the
       end in one verified transaction on `afldb_dev` that checks the database name, the expected count and that no
       untagged row would be touched;
     - `node .phaneslight/scripts/cli.js new-file` / `doc-index` / `doc-check`;
     - (rev 33) the API-merge fallback is NOT approved: the owner requires separate explicit approval (plan 13, 15).

     Production, untagged DB writes, changing any stored setting (including `grid_solver.audience`) and creating admin
     accounts stay excluded.
   - **(2) Admin 21 for E8, and when.** The owner deactivated admin 21 after P4. Choose one:
     - (a) reactivate it at S4b for E8 on the loopback candidate (and the signed-in `/grid-solver` design captures on the
       loopback design builds), and again for E8 on the DEV cluster after the deploy;
     - (b) skip loopback E8 and run E8 only on the DEV cluster, reactivating once then (the P3 and P4 choice); the
       `/grid-solver` design bodies are then captured only under preview on DEV, with the preview banner;
     - (c) skip E8 in P5; the `/grid-solver` design bodies stay `VISUAL: UNVERIFIED` (parity fixtures only).

     In every option the run first reads admin 21's role against DEV's stored Grid Solver audience (read-only). If the role
     is below it, admin 21 cannot open `/grid-solver` and those captures are declared "no instance".
   - **(3) End gate.** Either "through merge and DEV deploy" (P4 shape: push, PR through the GitHub API, end-gate code
     review, closure re-check, head-SHA-guarded merge verified by `git ls-remote` and the API, the `sync-dev.ps1` deploy
     with a fresh verified backup, E7/E8 on the cluster, telemetry cleanup, records PR merged and verified, then stop for
     the contact sheets), or "stop before push".
5. **Not needed at launch; recorded so it is not lost:** the shared footer "—" sentence (R7-388-17) stays the owner's
   decision. The launch review rules on the P5-I items, notably P5-I-2 (a redirect-only route counts as covered), P5-I-4
   (the `/players/compare` branch shape) and P5-I-11 (whether the rate-limited state is captured live).

## Brief for the orchestrator (to paste)

- **Plan:** `documentation/plans/PLAN-issue388-p5-execution.md` (rev 32 DRAFT). **First act: the launch review by
  `afldb-reviewer`** of the plan and its interpretations P5-I-1 to P5-I-18. No P5 change before it passes. CRIT or HIGH
  stops the run and goes to the owner. Record the dispositions in a new issue plan section 7j and the amendments in
  execution plan section 15, which then binds.
- **Contract:** issue plan `issues/open/AFLDB-ISSUE-388.md` section 4 row P5, sections 3.4-3.10 and 5.1-5.8, 6a outcome,
  7g-7i; P2 plan sections 1, 3, 4 and 12; P3 plan sections 8 and 9; P4 plan sections 10 and 15 as lessons.
- **Section 4 criteria to prove:** no file under `src/search/` changed (E4: diff guard, NL suites, NL answer subtree equal to
  Classic); live-path proof (E7). Also the Grid Solver gate unchanged (E5).
- **Controls to apply from the start** (execution plan sections 7, 10):
  - one build at a time, at most three loopback servers, a connection-slot check before each start (P4-F-CONN);
  - page search form selected only inside `main#main [data-ds-page="search"]`, header search forms asserted outside
    `main`, suggestions dismissed on every `/search` frame (P5-I-12; S4a-1, P2-F7);
  - NL searches paced at 25 per minute per server, each frame's expected state asserted (P5-I-11);
  - every request carries the run tag; a ledger reconciled after each pass; an untagged-row census (10.2);
  - page-scoped selectors with the static test and a shell-geometry check (R10-388-01);
  - layout and error chunk bytes compared with base (P4-E1-LAYOUT); E1-mid on the first landed design (P5-I-7);
  - the admin 21 census guard first, stopping if it reads disabled (P4-E8, P4-A21);
  - merges verified by `git ls-remote` and the API (P4 records PR).
- **Instances:** looked up read-only (logging lookups tagged and paced) before S1 into `p5/instances.json` (section 5).
- **Returns:** `.phaneslight/returns/issue388-p5-<date>/`, one file per return, verbatim, written before the next dispatch.

## Stop points

1. **S0:** a launch-review CRIT or HIGH. Stop and report to the owner.
2. **`src/search/` guard:** any non-empty diff under `src/search/` (or `src/db/`, `src/lib/auth/`, `src/middleware.ts`) at
   any check. Stop; no silent revert.
3. **E1-early, E1-mid, S4a:** any Classic difference outside 3.6 (1)-(8) and the two INFO classes, including a script,
   chunk or layout-chunk byte change. Report to the owner; independent work continues where possible.
4. **Telemetry:** a tagged DB count above the ledger, any untagged row in a pass window, or any reference that would make
   the deletion touch an untagged row. Stop further passes and report.
5. **Connections:** a `53300` or a slot check below the margin. Stop the servers this run started and serialise.
6. **Admin 21:** before E8 (and before S4b if decision 2 is (a)), stop and ask the main session for the reactivation. If the
   census guard then reads disabled, stop again with nothing written.
7. **End gate:** per decision 3; P5 exits only on the owner's acceptance of the contact sheets and, if admin 21 was used,
   its confirmed deactivation.

## Standing rules

- **DEV host:** `ssh -o BatchMode=yes -i ~/.ssh/afldb_dev arm@10.0.40.100`, Node from nvm v22.23.2.
- **Never:** `lxc` or `wsl`; ports 3100 and 8090 or the live checkout outside a gated deploy (E7/E8 on the cluster read
  through `http://localhost:3100` only after an approved deploy); printing a secret, DSN or token; creating an admin,
  scripting under the owner's account, deactivating an admin by SQL; changing a stored setting.
- **Deploy:** only through `deploy/sync-dev.ps1`, with a fresh verified backup no older than 12 h and
  `-SiteDesignPlayer alan-ruthven-174`; its output is never redirected or piped.
- **Scope:** production out of scope; no file under `src/search/` changes; no SQL, migration, middleware or auth change; no
  readiness flip.
- **Handoff:** near the context ceiling at a safe checkpoint, with a resume point in issue plan 7j.
