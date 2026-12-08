<!-- DOC: Step session summary for the AFLDB-ISSUE-388 P1a PR #41 review fixes run (2026-12-09) -->
<!-- DOC-SCOPE: PhanesLight working memory; AFLDB issues.md / IssuesIndex.md remain authoritative -->

# SS00012 — AFLDB-ISSUE-388 P1a: the three PR #41 review findings fixed (2026-12-09)

Orchestrator run `issue388-p1a-fix-20261209` (T3). Returns: `.phaneslight/returns/issue388-p1a-fix-20261209/`
(01 reviewer fix-plan review, 02 closure). Model substitutions: none. Local commits only; nothing pushed or deployed.

## Done (verify on disk)
- Fix-plan review PASS-WITH-MED, no CRIT/HIGH; F-001..F-008 dispositions in plan 7e.
- PR41-1: `previewOriginIsSecure` / `previewBlockedReason` (`src/lib/site-design.ts`); start action refuses on an
  insecure origin after the capability check; settings section shows `[data-preview-insecure]` (last slot) and disables
  Preview. Localhost DOM byte-equal to the P1a build.
- PR41-2: `sync-dev.ps1` build `AFLDB_SITE_DESIGN="$AFLDB_SD_DESIGN" npm run build` plus a record check, exit 50.
  Payload largest 23,792 of 24,000.
- PR41-R1 (main-session re-review): the record check ran only after `next build` replaced `.next/standalone`, which
  re-forked workers load; now a pinned `--check` proof before the build (50) and the post-build check as 51 with an
  accurate message (`5f79719a`). Payload largest 23,944. Host sync-dev-remote 101/101. Closure re-run on the delta
  (return 03).
- PR41-R2 (second re-review): payload headroom 56 with short inputs only (23,968 with long ones). `sync-dev.ps1` now drops
  the helper's comment-only lines (`fc097961`): worst case 20,348, headroom 3,652; the static test requires ≥ 300 with the
  longest design name and long club/player slugs; a remote case proves `declare -f`/`declare -p` equality. Host
  sync-dev-remote 102/102. Closure on the delta (return 04).
- PR41-R3 (third re-review): the worst case now carries backup, artifact, window and ledger inputs: 20,468, headroom
  3,532 (24,088 at `be718bad`). The strip proof always runs in the static test (bash declare equality, two mutation
  controls, top-level coverage rule) (`397e5ace`). Static PASS; host suite not re-run (generator unchanged). Closure
  return 05.
- PR41-3: `release.mjs` `adoptSiteDesign` (record, disagreement, env-unready, stale-record refusal).
- Tests: focused vitest 372; Linux deploy-release 80/80, sync-dev-remote 98/98; static PASS; typecheck; lint ratchet.
- Visual: 3 captures in `reports/ui-evidence/2026-12-09-issue388-p1a-fix/`, hashes in
  `issues/open/AFLDB-ISSUE-388-evidence/p1a/ADDENDUM-20261209-pr41-fixes.md`.
- Temp admin id 21: reset, 2 loopback sign-ins, 0 active sessions, secrets deleted; workspace
  `/mnt/ssd/afldb-i388-p1a-fix-20261208T2213Z` (3.5 GB) kept.

## Deferred / open
- LOW: disabled `.btn` buttons have no visual disabled state anywhere (pre-existing stylesheet gap).
- LOW: the 390 element capture is overlaid by the fixed header and tab bar.
- Resumption point: main session re-runs the code review, pushes, deploys to DEV.
