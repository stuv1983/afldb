# CAND-M consolidated independent release review (overnight 22–23 Dec 2026)

**Verdict: READY-WITH-CONDITIONS. 0 CRIT, 0 HIGH, 0 MED; 11 LOW, 21 INFO. No release blocker; no finding requires a
replacement candidate.** Read-only review; no build, test or browser run by the reviewers (runtime validation is
Stream V).

## Reviewed revisions and scope
- Candidate `3439bb3f` (CAND-M, tree `2a75e8b5`, shared with PR #94 head commit `f270a540`), against production's serving revision `7d92042f`
  (`7d92042fd110-XWruOm_9nLCSMY8nGPqYU`, confirmed serving at 22:27 AEDT by the §3B check).
- Delta `7d92042f..3439bb3f`: 8,191 files (7,924 added, 267 modified, 0 deleted); 729 outside docs/, issues/,
  documentation/.
- **"692" reconciled:** `a21eeb05..3439bb3f` has 697 code-side files, less the five root tracking files (issues.md,
  IssuesIndex.md, CHANGELOG.md, README.md, blockers.md) = 692. `a21eeb05` was never deployed, so the true release delta is
  measured from `7d92042f`: 724 by the same rule. The review covered the full `7d92042f` delta.
- Three independent reviewers (Fable): B1 tooling, deploy, migrations, dependencies, tests and the 8,191-file matrix; B2
  application code (auth, admin, roles, beta gate, server actions, SQL, ISR, design selection); B3 site-design components
  and styles. Reports and matrices: `docs/v2/evidence/overnight-20261222/review/B1|B2|B3/`.

## Coverage (stated honestly)
| Partition | Files | Deep-read | Swept | Deterministic only | Not inspected |
|---|---|---|---|---|---|
| B1 (non-src + matrix) | 8,191 matrix | 33 (`deploy/release.mjs` in part) | 210 (all `tests/**`, most `tools/**`) | 7,947 (incl. evidence; secrets, binaries, manifests, archives) | PNG captures not viewed |
| B2 (application) | 183 | 118 | 3 | — | 62 (font binaries, licences, font READMEs) |
| B3 (designs/styles) | 301 | 36 full + 18 part | 247 (incl. the three ~3,700-line stylesheets, 44 of 49 dispatchers) | — | — |
Not claimed: line-by-line review of every test or tool; visual inspection of PNG evidence.

## Key confirmations
- **Dependencies:** none added, removed or changed (only `engines.node = 22.x`, advisory).
- **Migrations:** exactly one added (119), none modified; ledger digests recomputed from Git equal the production
  profile pins (`e8692e64…` at 119; `e3ffb49e…` at 118 = production live, verified 22:27).
- **Secrets/evidence:** no credential, private key, unexpected binary or build-reachable executable in any of the 8,191
  blobs.
- **Design safety (Classic cannot be activated by accident):** the live design is a build-time constant; nothing at
  runtime reads the stored selection for rendering; no query/header/public cookie changes it; preview needs Draft Mode +
  a signed-in `site.settings` admin + a signed claim for that admin. `release.mjs` reads a release without `siteDesign` as
  Classic (`:976-978`, verified by the coordinator) and `promote` refuses any design change unless
  `--accept-site-design` names it (`:2159-2170`, verified), whenever a current release exists (production: yes). All
  three non-Classic designs are READY at CAND-M, so readiness does not keep the release Classic: the promote gate, the
  stored selection and the absence of `AFLDB_SITE_DESIGN` do.
- **Auth:** `src/middleware.ts` unchanged (beta gate and admin door as production today); new capability-bearing server
  actions check `site.settings` first; new SQL parameterised; the revalidation route accepts at most six strictly shaped
  player paths.

## Findings
| Id | Sev | Summary | Release effect |
|---|---|---|---|
| B1-001 | LOW | `sunday-review-20261122/SHA256SUMS` has 9 stale pins of later-revised scripts | records only |
| B1-002 | LOW | 7 ISSUE-388 evidence files do not match their SHA256SUMS; coordinator check: p3/p5/p6 files were committed once, so the bytes changed between hashing and first commit (sanitisation or normalisation); no local originals survive | records only |
| B1-003 | LOW | migration 119 grants production `afldb_app` SELECT on `player_link_resolutions`, `data_overrides` (needed only by the DEV bridge gate); additive, idempotent, lock-free, rehearsed on a production dump | **owner acceptance to record** |
| B1-004 | LOW | lifecycle 48/49: the unmatched row is `q-unit` (`npm run test:unit` exit 1: 99 missing psycopg + 20 unstaged snapshots); code-identical `7b129a54` passed 14,624/0/22 | closed by Stream V's clean run |
| B1-005 | LOW | `git archive` build tree grows 423 MB → 638 MB | read free disk before the build |
| B1-006 | LOW | comment at `deploy/afldb-settle-afltables.sh:112` wrong after `AFLDB_SKIP_DOTENV=1` change (no functional effect found) | watch first settle |
| B2-001 | LOW | build bakes the stored selection or `AFLDB_SITE_DESIGN`, not a pinned Classic; a stray value wastes a build, promote refuses | condition below |
| B2-002 | LOW | promote design gate skipped when no release is current | n/a on production |
| B2-006 | LOW | `/admin/player-links` first-kick-goal link sets `match_id` NULL while the round shape is undecided; never re-derived | fix on main (Stream F, with 384 A-01) |
| B3-001 | LOW | Club Archive trail uses unfiltered `TOOL_NAV` (Grid Solver name/path on a not-found page when audience not public) | only if Club Archive live; ISSUE-420 |
| B3-002 | LOW | design menus stay open on focus-out (focus can sit behind Stats Desk More panel) | only if a design live; ISSUE-420 |
INFO items (21) are in the three REVIEW.md files (e.g. B1: ISSUE-416 r2 is on main but not in CAND-M; B3-003 five
design components read the cached public club list; B3-004 design CSS in the root layout graph, Classic CSS transfer
unmeasured without a build).

## Conditions for the sitting (carry into RUNBOOK review)
1. Before the build `tsx tools/build/resolve-site-design.ts --check` prints `classic`; build log `site design baked:
   classic (source db)`; `release.json` records classic; production `.env` has no `AFLDB_SITE_DESIGN` (P1 counts it);
   promote logs `site design unchanged: classic`; `--accept-site-design` NOT passed.
2. Read free disk on the production release root before the build (B1-005).
3. Owner records acceptance of the production `afldb_app` grant in migration 119 (B1-003).
4. Stream V's clean run closes B1-004 with a per-test report.
5. Watch the first scheduled settle after the release (B1-006).
Optional owner decision (B2-001): build production with `AFLDB_SITE_DESIGN=classic` to remove the database and shell as
design inputs. Reviewer recommends yes unless the runbook requires source `db`; note RUNBOOK P3b currently asserts
`siteDesign classic/db`, so adopting it needs a reviewed packet change (new SREV4) — coordinator recommends NOT changing
the packet this late; condition 1 already proves Classic.

## Previously known items confirmed addressed
ISSUE-351 m119 ledger contract (profile pins equal recomputed digests; production at release base); ISSUE-416 round 2 is
deliberately outside CAND-M.
