<!-- DOC | Launch brief for the AFLDB-ISSUE-388 phase P4 orchestrator run and its review -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->
# AFLDB-ISSUE-388 P4 launch brief (DRAFT, 11 Dec 2026)

This is the brief the main session gives `afldb-orchestrator` when the owner starts P4. **It is not approved, and nothing
here runs before the owner says so.**

## Before launch (main session)

1. P3 has exited and its records have merged. This is done: `origin/main` `033347cb` (PR #64; issue plan rev 25).
2. The worktree and branch already exist. `D:\dev\afldb-issue-388` is on `claude/issue-388-p4`, created from `origin/main`
   `033347cb`. It carries this draft as one local commit, not pushed. Do not re-run `worktree:bootstrap`. Check that the tree
   is clean, then run `npm run preflight -- --mode implementation --issue 388`.
3. Owner decisions needed at launch:
   - **Command authorisation** (CLAUDE.md section 9) for this run. As in P3:
     - workstation build, test and Git commands;
     - disposable DEV-host workspaces and loopback servers;
     - read-only `afldb_dev` queries;
     - tagged test search rows (tag `afldb-issue388-p4`; deleted at the end in one verified transaction on `afldb_dev`,
       checking the database name and the expected count);
     - `node .phaneslight/scripts/cli.js doc-index` / `doc-check`.

     Production, untagged DB writes and creating admin accounts stay excluded.
   - **Admin 21 for E8, and when.** The owner deactivated admin 21 after P3. Choose one:
     - (a) reactivate it at S4b for E8 on the loopback candidate, and again for E8 on the DEV cluster after the deploy;
     - (b) skip loopback E8 and run E8 only on the DEV cluster, reactivating once then (the P3 choice, "skip loopback E8,
       run it only on DEV");
     - (c) skip E8 in P4. Section 4 does not list 5.4/5.5 for P4, but every phase since P2 has run them.
   - **End gate.** Either "through merge and DEV deploy" (P3 shape: push, PR through the GitHub API, end-gate code review,
     head-SHA-guarded merge, the `sync-dev.ps1` deploy with a fresh verified backup, E7/E8 on the cluster, records PR, then
     stop for the contact sheets), or "stop before push".
4. **Not needed at launch; recorded so it is not lost:**
   - The shared footer sentence that says not-collected statistics show as "—" (R7-388-17; P3 EYEBALL V-SD-04, V-CA-09) stays
     the owner's decision. P4 does not change it unless the owner asks.
   - The launch review rules on P4-I-12 (fold the P3 code-review LOWs R8-388-01..03 into P4) and P4-I-15 (one P2 SD recapture).

## Brief for the orchestrator (to paste)

- **Plan:** `documentation/plans/PLAN-issue388-p4-execution.md` (DRAFT). **First act: the launch review by `afldb-reviewer`.**
  No P4 change before it passes. CRIT or HIGH goes to the owner. Record the dispositions in issue plan section 7i and
  amendments in a new binding section of the execution plan.
- **Contract:**
  - issue plan `issues/open/AFLDB-ISSUE-388.md`: section 4 row P4, sections 3.4-3.10 and 5.1-5.8, 6a outcome, 7g and 7h;
  - P2 plan sections 1, 3, 4 and 12 (rulings I-1 to I-16);
  - P3 plan sections 8 and 9.
- **Section 4 criteria to prove:** round asides consistent (E4, P4-I-2); every Brownlow absent state keeps its text in every
  design (E5, P4-I-1); live-path proof (E7).
- **Lessons from P2 and P3 to apply from the start** (execution plan section 10):
  - descendant space after the wrapper (P2-F5);
  - `position: relative` on every scroll region and card container (P2-F6, R8-388-02);
  - dismiss the `/search` suggestions in any journey (P2-F7);
  - measure `::placeholder` fit (P2-F8);
  - notes in a `figcaption` outside the scroll region (P2-F10);
  - FR desktop tables fit at 1440 (P2-F11);
  - copy before sorting, keep Classic's row order (P2PR-02);
  - captions say `n/r` (P2PR-01);
  - parity statistic filters keyed on table and column (P3-F2);
  - keep Classic's per-row identity links (P3-F3);
  - a Classic chunk repartition goes to the owner first (P3-F1, 3.6 (8));
  - captures with the consent banner declined;
  - the kit fixes;
  - S2 workers in parallel on disjoint files, each host build in its own workspace and port, two builds at a time,
    `AFLDB_POOL_MAX=3`.
- **Instances:** looked up read-only before S1 into `p4/instances.json` (execution plan section 5).
- **Returns:** `.phaneslight/returns/issue388-p4-<date>/`, one file per return, verbatim, written before the next dispatch.

## Standing rules

- **DEV host:** `ssh -o BatchMode=yes -i ~/.ssh/afldb_dev arm@10.0.40.100`, with Node from nvm v22.23.2.
- **Never:**
  - never run `lxc` or `wsl`;
  - never touch ports 3100 and 8090 or the live checkout outside a gated deploy (E7/E8 on the cluster read through
    `http://localhost:3100` only after an approved deploy);
  - never print or inline a secret, DSN or token;
  - never create an admin account, never script under the owner's account, never deactivate an admin by SQL.
- **Deploy:** only through `deploy/sync-dev.ps1`, with a fresh verified backup no older than 12 h and
  `-SiteDesignPlayer alan-ruthven-174`. Its output is never redirected or piped.
- **Scope:** production is out of scope. No file under `src/search/` changes. No SQL, migration, middleware or auth change.
  No readiness flip.
- **Handoff:** hand off near the context ceiling at a safe checkpoint, with a resume point in issue plan 7i.
- **Exit:** P4 exits only on the owner's acceptance of the contact sheets and, if admin 21 was used, its confirmed
  deactivation.
