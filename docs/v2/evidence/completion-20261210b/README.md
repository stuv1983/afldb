# Completion run b, 10 Dec 2026: lint regression, merged-branch cleanup, ISSUE-388 owner request, backlog

Owner-authorised (10 Dec 2026): shell, Git (branch, commit, push, PR, merge to `main` once green), SSH to DEV, focused tests
in disposable DEV workspaces. Production untouched; DEV service, its checkout, `/home/arm/afldb-releases`, `~/afldb-ops` and
`/etc/systemd` untouched; no `sync-dev`. ISSUE-387 and ISSUE-392 entries, rows and evidence not edited (in progress in the main
session). Branch `claude/completion-20261210b` from `origin/main` `05171c16`. Coordinated production plan:
[PRODUCTION-PLAN.md](PRODUCTION-PLAN.md).

## 1. Lint ceiling regression

- **Symptom:** `tests/workflow-preflight.test.ts:958` requires the committed `tools/dev/lint-baseline.json` to hold at most 338
  errors in 43 files; it held 343 in 48.
- **Measured** on the DEV host, workspace `/mnt/ssd/afldb-claude-lint-20261210T072609Z` (`git archive` of `05171c16`, `npm ci`,
  Node 22.23.2): `npx eslint .` → **343 errors in 48 files**. The 5 extra are one `@next/next/no-html-link-for-pages` each in
  `src/app/admin/access/AccessManager.tsx:132`, `src/app/admin/admins/AdminSessionsClient.tsx:90`,
  `src/app/admin/admins/LifecycleControls.tsx:79`, `src/app/admin/content/ContentEditor.tsx:389`,
  `src/app/admin/settings/EarlyAccessSettings.tsx:130`.
- **Attribution:** `ee16c658` (ISSUE-388 P1a) added the 5 baseline entries and the file `src/app/admin/[...missing]/page.tsx`;
  none of the 5 flagged files changed in it (their last edits are August–September). The rule builds its URL patterns from the
  `app/` tree and turns `[...missing]` into a wildcard, so every literal `<a href="/admin/...">` now matches a "page"
  (`node_modules/@next/eslint-plugin-next/dist/utils/url.js:201-211`, rule `no-html-link-for-pages.js:200-240`). Control in the
  same workspace: the 5 files lint with the 5 errors; with the catch-all directory moved aside, 0 (restored after).
- **Fix:** four links to `next/link` (`<Link href>` renders the same `<a href>`; navigation becomes client-side). The
  "Reload the page →" link in `LifecycleControls` keeps a plain `<a>` with a one-line reasoned
  `eslint-disable-next-line`, because a full document load that discards the stale form state is its purpose. Rendered markup
  unchanged, so no capture applies. Baseline regenerated with `npm run lint:gate -- --update`: **338 errors in 43 files**,
  byte-identical to the pre-`ee16c658` baseline (blob `873522c6`).
- **Verification (DEV host, same workspace):** `npm run lint:gate` PASSED (338 in 43); `npx vitest run
  tests/workflow-preflight.test.ts` **61/61**; `npm run typecheck` exit 0. No new issue: fixed in scope.

## 2. Merged remote branches deleted (each tip checked with `git merge-base --is-ancestor <tip> origin/main` first)

| Branch | Tip |
|---|---|
| `claude/issue-384-a01` | `9280c8ae8ba4afcc9c296bc5a7174cd4771b059b` |
| `claude/issue-389-privacy-table` | `ad61bc5bd36988ca3cb6bfd0d0985d16106cd958` |
| `claude/issue-391-classic-fonts` | `8057ac92bfbf86b38e81a9d3b6b9ba766dc9559c` |
| `claude/issue-392-dev-release-route` | `7c0a2400314270f44b71c9c00280560248ec38a8` |
| `claude/issue-393-resolver-jsonb` | `0f03a802714e22fb001b4db9dd67bf1ce988a7f3` |
| `claude/records-391-389-384-387-20261210` | `433c7476afb6c79080c0b8afdc62b3428aa5cc58` |
| `claude/records-integration-20261210` | `70cad33d64ebc6d2e66edfe1e2e4466e07592c80` |

Kept, merged but tied to a retained worktree or long-lived: `claude/issue-385-386` (`5a6ab855`, worktree
`D:\dev\afldb-issue-385`), `claude/records-i336-packet-r2-20261109` (`12aa6e29`, worktree `D:\dev\afldb-i336-packet-r2`),
`claude/records-pr12-merged-20261205` (`b1840ae8`, worktree `D:\dev\afldb-pass-20261205` holds that commit),
`claude/successor-packet-dated-20261202` (`c3823de1`, worktree `D:\dev\afldb-succ-dated-20261202`), `dev` (`26775e8d`),
`v2/rebuild` (`d3286d92`). Not merged, kept: `fwab/next-16` (`81840c16`, 1 commit ahead, 19 Aug) and
`sonnet/issue-224-s9-unblock` (`3de4eef9`, 13 ahead, 22 Sep). No open PR used any deleted branch. The local branch of
`D:\dev\afldb-i379` (`claude/issue-392-dev-release-route`) is untouched; only its upstream is gone.

## 3. DEV workspaces retained (listed, not deleted)

| Path | Size (`du -sh`, 10 Dec) | Safe to remove |
|---|---|---|
| `/mnt/ssd/afldb/workspaces/integration-dev-deploy-20261210T064809Z` (backup `backup-20261210T070054Z`, rollback archive `dev-app-pyExLe7aJwhDWwXhTn2e4.tar`) | 2.2G | After the ISSUE-392 L0–L3 sitting puts DEV on the release route and the first release-route deploy is verified (its archive is DEV's only rollback copy of the build in place before the 392 cut-over) |
| `/mnt/ssd/afldb-i392-rehearsal-20261210T052842Z` | 4.6G | After ISSUE-392 is resolved (rehearsal evidence; also holds the preview-key measurements cited in ISSUE-388 6a-3) |
| `/mnt/ssd/afldb-i392-rehearsal-20261210T055722Z` | 2.5G | After ISSUE-392 is resolved |
| `/mnt/ssd/afldb-claude-i392-verify-20261210T052111Z` | 1.2G | After ISSUE-392 is resolved |
| `/mnt/ssd/afldb-claude-i392-verify-20261210T053504Z` | 1.1G | After ISSUE-392 is resolved |
| `/mnt/ssd/afldb-claude-i392-verify-20261210T055722Z` | 519M | After ISSUE-392 is resolved |
| `/mnt/ssd/afldb-claude-i392-iter-20261210T050724Z` | 1.4M | After ISSUE-392 is resolved |
| `/mnt/ssd/afldb-claude-lint-20261210T072609Z` (this run) | 1.2G | Now (disposable; nothing else uses it) |
| `/mnt/ssd/afldb-claude-mready-20261210T074132Z` (this run; its `node_modules` is a link into the lint workspace) | 1.6G | Now, together with the lint workspace |

## 4. ISSUE-388

Plan rev 16 (records only) in `issues/open/AFLDB-ISSUE-388.md`: section 6a is the single owner decision request (rev 15,
F-002, P1b-F6, the eyeball frames with paths and criteria, the 358 search-log rows, temporary admin 21); 7f's P1b-F6 row
holds the read-only investigation. No P2–P6 preparatory work is authorised by rev 15, so none was done.

## 5. Backlog (332, 350, 351, 352, 357, 362, 367, 376, 383, 384)

Each exact entry was read (status line and latest dated bullets). Only ISSUE-352 had work that could proceed without
production: the 9 Dec backfill and 10 Dec pull are recorded (facts as read by the main session; this run may not read
`~/afldb-ops`). Every other item waits on production, a date or the owner, as listed in the production plan §2–§4.

## 6. Commands on the DEV host that wrote anything

- `mkdir` and `tar -x` of `git archive 05171c16` into `/mnt/ssd/afldb-claude-lint-20261210T072609Z/src`; `npm ci` there.
- `npx eslint . -f json -o ../eslint.json` and a summary `../eslint-summary.json` in that workspace.
- The catch-all control: `mv` of `src/app/admin/[...missing]` aside and back, inside that workspace only.
- `tar -x` of the 5 edited files into that workspace; `npm run lint:gate -- --update` (rewrote that workspace's copy of
  `tools/dev/lint-baseline.json`); `npm run typecheck` (log `../typecheck.log`); vitest run.
- Under `flock /mnt/ssd/afldb-claude-heavy.lock` for `npm ci`, eslint, the gate, typecheck and vitest.
- `merge:ready`: a `git bundle` of the branch and `origin/main` copied to `/mnt/ssd/afldb-claude-mready-20261210T074132Z`, cloned
  there (`co`, plus a `main` worktree, `node_modules` excluded in `.git/info/exclude`), then `npm run merge:ready -- --issue 388`
  with every committed file passed as `--expected-file`: **READY** (0 blockers; 1 warning: the 388 runbook has no
  `afldb-merge-readiness` block). The first run's two blockers were workspace-only (the untracked `node_modules` link and no
  `main` worktree).
- Read-only: `du -sh` of the retained workspaces; preview-key hashes from the 392 rehearsal releases' `prerender-manifest.json`.
  One `psql` attempt (peer role `arm` does not exist; nothing read or written).
