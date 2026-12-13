# AFLDB-ISSUE-388 P5 evidence: design presentations of the eight search-and-tools routes

Routes (eight, each with three designs: Footy Record, Stats Desk, Club Archive; the `P5_PAGES` list in
`tests/site-design.test.ts`): `/search`, `/search/qualifying-matches`, `/match-search`, `/players`, `/players/compare`,
`/matches/[id]`, `/venues/[slug]/matches`, `/grid-solver`; plus `/advanced-search` as **redirect-only** (untouched and
SHA-pinned in S1a). Parity table `PLAN-issue388-p5-parity.md`. Classic is unchanged apart from the declared
differences in issue plan 3.6 and **P5-E1-LAYOUT**, accepted by the owner on 12 Dec 2026 (verbatim: "accept the 26 bytes,
carry on"): the Club Archive `/match-search` nav entry `,"/match-search":"/search"` in the shared `app/layout-*.js` chunk (one
module, +26 B against the S4a cand; commit `66b5e07f` kept). Branch `claude/issue-388-p5`, merge-base `0c75e90b`. **PR #67
merged 12 Dec 2026** as `216000d4` (parents `0c75e90b` + `f55eafd7`; one head-SHA-guarded API merge call, verified) and
**deployed to DEV** the same day. Execution plan `documentation/plans/PLAN-issue388-p5-execution.md` (criteria E1-E10;
amendments `PLAN-issue388-p5-amendments.md` 15.1-15.11, binding). Launch review `PLAN-issue388-site-designs-REVIEW-p5.md`;
end-gate code review `PLAN-issue388-site-designs-REVIEW-p5-code.md`. Issue plan `issues/open/AFLDB-ISSUE-388.md` section 7j
holds every disposition and finding. No design is ready (3.3), so none is selectable live; the stored design on `afldb_dev`
stays Classic and `grid_solver.audience` stays `'public'` (never changed).

The runs are **loopback builds in disposable workspaces on the DEV host** (`AFLDB_BUILD_WORKERS=4`, one build at a time,
slot budget 30); the DEV deploy ran through `deploy/sync-dev.ps1`. Agent returns: `.phaneslight/returns/issue388-p5-20261212/`
(gitignored). Times UTC unless stated.

## Runs

| Run | Code head | Outcome | Evidence prefix |
|---|---|---|---|
| E1-early | cand `6f4551e9` vs base `0c75e90b`; kit fixes `ac6ff99b` | Route tables identical; HTML 177/177 equal; masked gate EQUAL after the F-001/F-002/F-003 rulings; ledger 118 = DB 118; whole window 206 = 206 | `results/e1-early-*` |
| S4a | dispatch HEAD `2d6041f0` (7j `629c1338`) | E1 PASS (176/177 + 1 declared flush instance); E4 17/17 x3; E5 PASS; telemetry 679 = 679. F-S4a-01 (MED, placeholder width at 390) and F-S4a-02 (MED, Club Archive `/match-search` trail) fixed | `results/s4a-*` |
| S4a2 | `11975436` | E1 HTML 177/177; E3 0 soft failures; E5-E7, E9 PASS; masked layout gate DIFFERENT = P5-E1-LAYOUT (owner item); run 546 = 546, whole window 1431 | `results/s4a2-*` |
| S4a3 | `51b3c84a` (V-FR-01 fix `fa3af3b0`) | PASS (scoped, Footy Record): E1 139 EQUAL + 38 `layout:false`; `/layout.js` +26 B = the accepted P5-E1-LAYOUT; V-FR-01 re-proved; run 318 = 318, whole window 1749 | `results/s4a3-*` |
| S4b (loopback E8) | cand `11975436` | PASS: Stats Desk preview, 4 workers on :3891 (24 of 30 slots), admin 21 censuses, 3 sessions revoked, shred | `results/s4b-*` |
| DEV backup and deploy | `216000d4` (merge of PR #67) | Backup `BACKUP-VERIFIED` (ledger 119); assess READY exit 0; execute exit 0, `STATUS PASS`, `SITE DESIGN CHECK PASS classic` (`alan-ruthven-174`) | `results/dev-backup-*`, `dev-assess-console.txt`, `dev-execute-console.txt`, `dev-run-tag-check.txt` |
| DEV E7 | release `216000d47d6c-59UkLIDVmf1GHklNhqtij` | PASS | `results/dev-e7-*` |
| DEV E8 | same release | PASS (see E8) | `results/dev-e8-*` |
| Cleanup | same | 1749 tagged rows deleted; every host workspace and the kit deleted; archive written | `results/dev-search-*`, `dev-ledger-rederivation.txt`, `dev-workspace-delete.txt` |

S4a3 re-ran only the Footy Record and cand builds; the Stats Desk and Club Archive builds from S4a2 were kept (their design
code is unchanged to the merged head except the later test-only commit `934fb00f`). The S5 closure re-check (`636b859e`) and
closure delta (`f55eafd7`, four files, none under `src/`) stand for the merged code.

## Builds

| Run | Label | BUILD_ID |
|---|---|---|
| E1-early | base `0c75e90b` (kept to S6) | `7au7cmldm-6Oh1ITwAbNn` |
| E1-early | cand `6f4551e9` (workspace `afldb-i388-p5-cand-20261211T2203Z`) | `QbYnsJJqJDaHd39VaV9Nq` |
| S4a | cand / fr / sd / ca (stamp `20261211T2327Z`) | `3ALypdBe7hnTjl0nRbbjW` / `5Jd2mwM5HWx_sPmY3P1U_` / `qos2yfB2M7vgYG2CRH7VN` / `uwwy5GEbuFxpmOcl-dKps` |
| S4a | base2 same-source control (`0c75e90b`) | `ZbVL-H6KmKSf1aWy9twiY` |
| S4a2 | cand / fr / sd / ca (stamp `20261212T0308Z`, HEAD `11975436`) | `DQpFToH1LdkVakLm82MOZ` / `w0APggD9YehVVhkYi_whW` / `84nz3y08dDjo1Kf96dLZt` / `-jy_38_4MvKfBjpE7CN5b` |
| S4a3 | cand / fr (stamp `20261212T0655Z`, HEAD `51b3c84a`); sd and ca kept from S4a2 | `sGgJEw1af2oJWzLNw4t_G` / `7Q9lsxkhUBRQySTE6ONwI` |
| DEV | release `216000d47d6c-59UkLIDVmf1GHklNhqtij`, BUILD_ID on workers 1-4 | `59UkLIDVmf1GHklNhqtij` |

Source bundles: S4a `ed426cd7efda0ea52aa9a207f23b255da8b166a83a06efd7f8cc0f51ae8e86d7`, S4a2
`3178fe09b6011df4a7f4d636f2b196969ef0390278c595f749e8864d0e316cae` (`results/s4a-builds.txt`, `s4a2-builds.txt`). Build
records: `results/s4a-h-build-record-*.json`, `s4a2-h-build-record-*.json`, `s4a3-h-build-record-*.json`.

## Criteria

| # | State | Evidence |
|---|---|---|
| E1 | **PASS.** Classic equals baseline: route tables identical on every build; normalised HTML exact-equal (E1-early 177/177; S4a 176/177 plus `coach-josh-carr-zero-games`, a flush-timing instance that also differs base against base; S4a2 177/177; S4a3 139 + 38 `layout:false`); styles 798/798; fonts 0 violations; css-bytes declared (3.6 (1)). Masked layout/error gate (F-001, F-009): equal apart from minifier naming and the **P5-E1-LAYOUT** module, owner-accepted 12 Dec | `results/e1-early-*`, `s4a-e-html-compare-*`, `s4a2-e-html-compare*`, `s4a3-e-html-compare*`, `s4a3-e-css-bytes.json`, `e1-early-layout-analysis.txt` |
| E2 | **PASS.** Closure re-check (`51-closure-S5-recheck`, `636b859e`): typecheck clean; focused 1601/1601; NL 1059/1059; lint 338/43 (baseline); full DB-free 13671 passed with only environment failures. After `934fb00f`: `tests/site-design.test.ts` 304/304 | returns 28, 51, 53 |
| E3 | **PASS.** Captures and parity on all three designs; S4a2 0 soft failures; S4a3 Footy Record `pw-live` 35 passed, 0 failed; V-FR-01 fixed and re-proved; V-SD-01 not reproduced (INFO); V-SD-02, V-FR-02/V-SD-08 declared LOW | `results/s4a2-h-pw-live-*`, `s4a3-h-check-*`, `s4a3-e-vsd01.json` |
| E4 | **PASS.** NL subtree helper 17/17 equal in all three designs (S4a, S4a2) | `results/s4a-h-e4-nl-subtree.json`, `s4a2-h-e4-nl-subtree.json` |
| E5 | **PASS.** Anonymous 307 to `/beta` and beta-cookie 200 on all five builds; Grid Solver nav entry in every design shell; stored audience `public` unchanged; non-public gate paths declared "no instance" (mocked page-level gate case and zero-deleted-lines guard carry the proof) | `results/s4a-h-e5-grid-gate-*.json`, `s4a2-h-e5-grid-gate.json` |
| E6 | **PASS** (S4a2, S4a3). Not-recorded versus zero preserved (V-FR-02/V-SD-08 ruled: the dash is Classic's own text) | returns 38, 47 |
| E7 | **PASS.** Loopback: site-design-check 4/4 per build, body and SEO differ only on the 9 route-level 404s (accepted R10-388-02 class), S4a3 Footy Record body 74 + 9 404s, SEO 167 + 9. **On the DEV cluster PASS** (see Runs and Builds): release route table (170 lines) identical to loopback base and cand; site-design-check PASS classic (`lachlan-keeffe-8368`); body 141 routes, 0 failing; SEO cluster 155/155, DEV against the Classic cand 155/155 EQUAL | `results/s4a2-e-site-design-check-*`, `s4a2-e-seo-compare-*`, `dev-e7-*` |
| E8 | **PASS** on loopback (S4b) and on the DEV cluster (see E8) | `results/s4b-*`, `dev-e8-*` |
| E9 | **PASS.** Overflow 0 sideways (183 loads) per build; Footy Record fit 1440 0 failures; placeholder margins at 390: fr 3.0 px, ca 2.0 px, sd 13.4 px after the F-S4a-01 CSS fix | `results/s4a2-e-probe--overflow-*`, `s4a3-e-probe--overflow-fr.*`, `s4a3-e-fr-fit-*` |
| E10 | Closure PASS (28, 51, 53); end-gate review PASS-WITH-MED (R12-388-01 fixed `934fb00f`); PR #67 merged `216000d4`; DEV deploy exit 0; E7 and E8 on the DEV cluster PASS; tagged rows and every host workspace cleaned up. **Owner part PENDING:** the owner withheld E10 on 13 Dec; revised sheets and the targeted visual review in `EYEBALL-20261213.md`; deactivation of admin 21 | `results/dev-*`, `results/vr-*`, `EYEBALL-20261212.md`, `EYEBALL-20261213.md` |

## E8

- **Loopback (S4b, 12 Dec 05:37-06:42Z):** cand `DQpFToH1LdkVakLm82MOZ` (`11975436`), Stats Desk preview. 5.4 items 1-5 PASS:
  banner and witnesses; workers 1-4; private/no-store with an anonymous HIT and no on-disk witness on `/seasons/1964`,
  `/clubs/fitzroy`, `/brownlow/2003`, `/matches/16726`; cold `jack-bennett-6136` and match 12906; five dynamic routes without an
  ISR entry; soft navigation after Exit. Item 3 repeated after the window at 06:40:48Z PASS. 5.5 preview 8 passed, sign-out 1
  passed. Telemetry since 05:37:10Z equal 0/0, untagged 0, health 0, references 0 (`results/s4b-summary.txt`).
- **DEV cluster (12 Dec 09:33-10:41Z):** release `216000d47d6c-59UkLIDVmf1GHklNhqtij`, Stats Desk, `http://localhost:3100`, driver
  `tools/dev-deploy-host.sh` in `/mnt/ssd/afldb-i388-p5-dev-20261212T0915Z`. Items 1-5 PASS 09:34:04-09:34:46Z: workers 1-4 on
  `/seasons/1964` and `/clubs/fitzroy`; item 3 on those plus `/brownlow/2003` and `/matches/16726` (preview witness, private
  no-store, anonymous none); item 4 cold `ben-mckay-1114` and cold match 14154, each proven absent from the release prerender
  manifest and from disk first (`results/dev-e8-prerender-manifest-proof.txt`); five dynamic routes without an ISR entry; banner,
  design witness and page-body witness on `/`: 1 each; blocked 0. 5.5 preview 8/8 (09:34:55-09:35:20Z), sign-out 1/1
  (09:35:25-09:35:43Z). **After-window repeat PASS at 10:40:00Z, 3,926 s after the preview**; `/clubs/fitzroy` checked on disk.
  Cluster deltas 0 on every pass (`nl_search_log` 4043, `app_health_events` 61: `results/dev-e8-cluster-delta.txt`).
  Evidence: `dev-e8-isr-proof.{txt,json}`, `dev-e8-isr-cold-slugs.json`, `dev-e8-pw-preview.txt`, `dev-e8-pw-signout.txt`,
  `dev-e8-preview-evidence.stats-desk.json`, `dev-e8-preview-signout-evidence.stats-desk.json`,
  `dev-e8-isr-after-window.{txt,json}`, `dev-e8-after-window-console.txt`.

## Admin 21

Owner (12 Dec 2026): "i've renabled admin 21 now as i'm busy for the day and maybe be free when you need it"; S4b and DEV E8
skipped the reactivation stop and began with the read-only census guard (enabled, `super_admin`, `must_change_password` false, 0
active sessions, `auth_users` 5). Both sets passed:

| Point | At (UTC) | Sessions total / not revoked / active | Verdict | Evidence |
|---|---|---|---|---|
| Early census (informational) | 11 Dec 23:22Z | 91 / 0 / 0 | PASS | issue plan 7j |
| S4b after-reactivation | 05:37:10Z | 91 / 0 / 0 | PASS | `results/s4b-census-after-reactivation.json` |
| S4b before-reset | 05:37:14Z | 91 / 0 / 0 | PASS | `results/s4b-census-before-reset.json` |
| S4b after-reset (wrapper and standalone `--baseline`) | 05:37:30Z | role, enabled, `auth_users` unchanged | PASS | `results/s4b-census-after-reset.json`, `s4b-reset.log` |
| S4b after-revoke (3 revoked) | 06:41:39Z | 95 / 0 / 0 | PASS | `results/s4b-census-after-revoke.json`, `s4b-admin-sessions-revoke.json` |
| DEV after-reactivation | 09:33:26Z | 95 / 0 / 0 | PASS | `results/dev-e8-census-after-reactivation.json` |
| DEV before-reset | 09:33:37Z | 95 / 0 / 0 | PASS | `results/dev-e8-census-before-reset.json` |
| DEV after-reset (wrapper console; re-check 10:41Z against the saved baseline, F-E8-02 LOW) | 09:33Z | unchanged | PASS | `results/dev-e8-census-after-reset-recheck.json` |
| DEV after-revoke (3 revoked) | 10:41:25Z | 99 / 0 / 0 | PASS (still enabled) | `results/dev-e8-census-after-revoke.json`, `dev-e8-admin-sessions-revoke.json` |

Audit after the DEV pass: `admin.login` 99, `admin.logout` 11, `settings.design_preview_started` 179, `..._ended` 33. Secrets, browser
state, test results and six `.env` copies were shredded (`results/dev-e8-shred.txt`, S4b `results/s4b-shred-proof.txt`).
**F-E8-01 (LOW, accepted):** the absence-proof pattern file joined the password and TOTP lines, so those two were not matched
individually (the address line was: 0 files). Compensating checks, counts only: no reset-output marker or secret assignment in any
non-source file, no TOTP-shaped token in any text output, all sessions revoked, the secrets shredded and not re-derivable. **Admin
21 is NOT deactivated**: the owner deactivates it in `/admin/admins` (pending; the closing control).

## Tagged search rows

Tag `afldb-issue388-p5` on `afldb_dev`. Ledger by pass: E1-early 206 + S4a 679 + S4a2 546 + S4b 0 + S4a3 318 = **1749 = DB**
(running totals 206, 885, 1431, 1431, 1749). In every window: 0 untagged rows, 0 health events, 0 references. `_rsc` prefetches are
their own ledger kind (F-002), never logging. The DEV deploy, E7 and E8 wrote none (totals 4043 / 61 unchanged around every pass).
**Cleanup 12 Dec 10:43:21Z:** ledger re-derived, `--check` 0 untagged children, 0 reviews, 0 feedback, 0 health references under
migration 081's locks; one transaction asserted `afldb_dev` and an expected 1749, deleted 1749; recount 0; `nl_search_log` 4043 to
2294, untagged rows untouched (`results/dev-ledger-rederivation.txt`, `dev-search-count-before.json`, `dev-search-check-before.json`,
`dev-search-log-delete.json`, `dev-search-count-after.json`, `dev-search-check-after.json`).

## Workspaces

Every P5 DEV-host workspace was deleted, each by exact path (12 Dec unless stated; sizes by `du`):

| Workspace (`/mnt/ssd/...`) | Size | Deleted (UTC) |
|---|---|---|
| `afldb-i388-p5-cand-20261211T2203Z` (E1-early) | 3.9G | 11 Dec 23:18:46 |
| base2 control (same source as base) | 3.6G | 11 Dec 23:59:05 |
| S4a cand / fr / sd / ca `...T2327Z` | 4.7 / 5.7 / 5.6 / 6.1G | 03:07:11-03:07:22 |
| S4a2 cand / fr `...20261212T0308Z` | 4.7 / 5.7G | 06:47:13 / 06:47:17 |
| `...p5-base-20261211T2203Z` | 3.7G | 10:45:05-07 |
| `...p5-cand-20261212T0655Z` | 4.5G | 10:45:08-11 |
| `...p5-fr-20261212T0655Z` | 5.8G | 10:45:11-15 |
| `...p5-sd-20261212T0308Z` | 5.6G | 10:45:15-18 |
| `...p5-ca-20261212T0308Z` | 6.1G | 10:45:18-21 |
| `...p5-dev-20261212T0915Z` (deploy workspace, verified backup, `.env` copy) | 2.5G | 10:45:22-23 |
| `...p5-kit` | 15M | 10:45:23 |

None remain; service MainPID unchanged, `/api/health` 200, listeners 3100 and 8090 only (`results/dev-workspace-delete.txt`,
`dev-e8-listeners.txt`). Text evidence not already in `results/` (632 files; no HTML dumps, images, backup dump or `.env`; secret
scan clean) is archived at `D:\tmp\afldb-i388-p5-host-evidence-20261212\p5-host-evidence-20261212.tar.gz` (1,740,233 bytes,
SHA-256 `a15519ca851e634b3de6f2cae8ce7f30ad3553dcebbf85a95762fe2f6079b460`; file list SHA-256
`987e357e0f03e2cd8622686327529d1d5e80c9593e629149163bc55a14b4a042`). Frames: `reports/ui-evidence/2026-12-12-issue388-p5*/`
(gitignored).

## Targeted visual review (13 Dec 2026)

The owner withheld E10. Owner file: `EYEBALL-20261213.md` (verdicts, seven revised sheets, crops, owner items). Plan: issue plan
7j and amendment 15.12; review artifact `documentation/plans/PLAN-issue388-site-designs-REVIEW-p5-visual.md`. Probe tool
`tools/vr-probe.cjs` (run only through the kit browser context); `tools/routes.cjs` exports `GRID_LONG_ROW`.

| Run | Code head | Builds | Outcome | Evidence prefix |
|---|---|---|---|---|
| V1a/V2 (before) | `357d3acd` | cand0, fr0, sd0, ca0 (stamp `20261212T1956Z`) | 13 probes; C-012 window 0 px (fr0) and 0.41 px (ca0) at 390 | `results/vr-v1a-*`, `vr-v2-*` |
| FIX-3b gate | `01d8677a` | fr1, ca1 | (e-paint) FAIL ca1 114/114, PASS fr1 36/36 before the CSS change | `results/vr-fix3b-*` |
| V5a/V5b (after) | `01d8677a` | base, cand1, fr1, sd1, ca1 (stamp `20261212T2156Z`) | Classic E1 PASS; pw-live 0 failed x3; every confirmed finding passes except V-CA-02 | `results/vr-v5a-*`, `vr-v5b-*` |
| V5d/V5c (after FIX-3b, cleanup) | `e8ce9d75` | cand2, ca2 (stamp `20261213T0206Z`) | Classic E1 subset PASS; CA pass as V5b; (e-paint) PASS 34/34; 868 tagged rows deleted, recount 0; every workspace and the kit deleted | `results/vr-v5d-*`, `vr-v5c-cleanup.txt` |

Tagged rows, whole window from 2026-12-12T20:04:28Z: 4 (V2), 158 (to V5a), 642 (to V5b), **868** (to V5d) = DB; 0 untagged, 0 health
events, 0 references; deleted in one verified transaction, recount 0. Host text evidence archive:
`D:\tmp\afldb-i388-p5-vr-host-evidence-20261213\host-text-evidence-20261213.tgz` (23,533,466 bytes, SHA-256
`8cbcd0153141c391f64a3681a15621a097ba1eacc90912119f7c1f3b24653f2f`). Frames: `reports/ui-evidence/2026-12-13-issue388-p5-r4/`,
`-r5/` and `-visual-review/` (gitignored). DEV not redeployed; admin 21 not used.

## Harness rules (kit `tools/`)

- **clientRef mask:** the `clientRef` UUID is replaced in every occurrence before comparison; base-against-base self-compare first
  (R11-388-10); counted only on real input elements (F-S4a-06).
- **Server-action id mask (F-S4a2-02):** all 138 action ids differ between any two builds, so they are masked (fix `eba43ca5`
  with a self-test); this removed the spec's 85 unmasked soft messages.
- **Masked layout gate (F-001, F-009):** the layout/error byte gate compares masked module bodies (numeric ids and action ids
  masked), sizes recorded as INFO; a second-level canonical renaming applies only after a masked difference (minifier naming
  INFO; a survivor is MED); a same-source base2 control is judged the same way.
- **`_rsc` prefetch ledger kind (F-002):** reconciliation is DB = non-prefetch logging lines, exactly; the cluster abort list
  still aborts `_rsc` `/search` requests.

Hashes: `SHA256SUMS` (this folder's committed files).
