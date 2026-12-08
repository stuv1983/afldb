# AFLDB-ISSUE-388 P1a evidence (8 December 2026)

P1a ("plumbing, no visible change", plan section 4) on branch `claude/issue-388-p1a` (local, not pushed), verified on
the DEV host `streamanator` in NEW disposable workspaces, served on loopback only. Nothing was deployed; the live
DEV checkout, `afldb.service`, its timers and ports 3100/8090 were not touched. Plan: `issues/open/AFLDB-ISSUE-388.md`
(rev 7). Baseline: `../baseline/` (P1.0, frozen; normaliser `b5924743…a66a` verified on the host before use).

## Builds

| Build | Commit | Workspace | BUILD_ID | Design record |
|---|---|---|---|---|
| Candidate (final) | `0fb459e5` (app code; the specs later ran from `da3744ca`, no `src/` change) | `/mnt/ssd/afldb-i388-p1a-cand-20261208T1044Z` | `pLVrj6p44mta7HW1dDrjc` | `{design: classic, source: db}` |
| Same-day base | `ecebec07` (merge-base) | `/mnt/ssd/afldb-i388-p1a-base-20261208T1029Z` | `cLZOWZfdsKG25L2I62cws` | none (pre-388) |
| Superseded candidate | `e7220dd3` | `/mnt/ssd/afldb-i388-p1a-cand-20261208T1029Z` | `NQWWPu3xcI6ixYhVCS_Uq` | classic/db; found P1a-F2 |
| Failed candidate | `ee16c658` | `/mnt/ssd/afldb-i388-p1a-cand-20261208T1024Z` (+ empty `base-…T1024Z`) | none | build failed: P1a-F1 |

Kit (tools, bundles, baseline copies): `/mnt/ssd/afldb-i388-p1a-kit-20261208T1024Z`. Node v22.23.2, Next.js 16.3.1,
`@playwright/test` 1.62.1, Chromium 151.0.7922.34. Each workspace has a 0600 copy of the live checkout's `.env`
(read only). Workspaces are kept (owner deletes).

R4-388-01 acceptance order (`results/build-facts.json`), on each fresh candidate checkout before its first build:
`npm run typecheck` exit 0; a direct `next build --webpack` refused ("site-design.build.json is missing … run
`npm run build`"); `npm run build` succeeded.

## Results (plan 5.1 to 5.5)

| Check | Result | Evidence |
|---|---|---|
| Route table (5.1) | Candidate = base plus exactly the two declared rows `ƒ /admin/[...missing]`, `ƒ /beta/[...missing]` | `results/route-table-{cand,base}.txt` |
| Classic DOM, 11 public routes (5.1) | Candidate = base = P1.0 baseline, byte-equal after the frozen normaliser and redaction, all 11 | `results/html-compare.json` |
| `/admin` (5.1, R4-388-05) | Candidate = base (normalised). Neither reproduces the P1.0 hash even with the P1.0 address substituted: the dashboard's own data moved since P1.0, equally in base | same |
| `/admin/settings` (5.1, 3.6 item 3) | Declared section present; with it removed, the only difference from base is the tree-position tokens it shifts (2 `$ACTION_KEY`, 1 useId; equal after masking those, 40,828 bytes each). Base reproduces the P1.0 hash with the address substituted | `results/settings-attribution.json` |
| Computed style, 78 captures (5.3) | Candidate vs base 70/78 equal: 6 `/admin/settings` (document height: the declared section) and 2 `home` 390 (document height; base vs P1.0 differs the same way: the vault's random draw, rule R5) | `results/compare-styles.json` |
| Banner-on pass, 78 captures (5.3) | Only `html`/`body` height changes (the banner block); `/admin/login` redirects a signed-in admin to `/admin` in that pass, as the spec allows | same |
| CSS bytes of `/` | One sheet: candidate 8,902 B gzip / 47,296 decoded; base 8,752 / 46,452; added 150 / 844 (the banner rules) | `results/css-bytes.json` |
| Console errors, aborted requests | Same per route in candidate and base (404 resource on `unmatched`; CSP-blocked gate prefetches on `/beta`, `/admin/login`), as in P1.0; 0 aborted | `results/capture-meta-*.json` |
| 5.4 item 2 | `/seasons/1964` and `/clubs/fitzroy` HIT on workers 1-4 (fresh connections) | `results/isr-proof.json` |
| 5.4 item 3 | Preview request on worker 4: banner witness, `private, no-cache, no-store`; anonymous request right after on worker 4: HIT, no witness; ISR file has no witness. Repeated after the 3600 s window (11:55Z): PASS | `results/isr-proof.json`, `results/isr-proof-after-window.json` |
| 5.4 item 4 | Cold player `alan-ruthven-174`: preview wrote no ISR entry; the anonymous request then wrote it (MISS), no witness | `results/isr-proof.json` |
| 5.4 item 5, 5.2 preview suite | 8/8: start (full load), banner on staff screens, Exit (full load, both cookies gone), claim expiry, soft navigation after Exit, cross-origin replay refused, staff catch-all 404s; sign-out 1/1 (full load, both cookies cleared, no witness) | `results/pw-preview.log`, `results/pw-signout.log`, `results/preview-*.json` |
| 5.5 browser proof | Host streamanator, `http://localhost:3891`, BUILD_ID `pLVrj6p44mta7HW1dDrjc`, Chromium 151.0.7922.34, `AFLDB_ENV=development`. `__prerender_bypass` stored HttpOnly, Secure, SameSite=None, session; `afldb_design_preview` stored HttpOnly, SameSite=Lax, not Secure (plain HTTP, `secureCookies()`), 2 h | `results/preview-evidence.json` |
| `site-design-check` rehearsal | 4-worker loopback cluster with `AFLDB_TRACE_REQUESTS=on`: 7 paths PASS, design classic, HIT on workers 1-4; final line `SITE DESIGN CHECK PASS classic`. A rehearsal, not the DEV-cluster criterion | `results/site-design-check.txt` |
| Linux-only suites | `tests/deploy-release.test.ts` 79/79; `tests/sync-dev-remote.test.sh` 95/95 (payload exported by `sync-dev-static.test.ps1`) | `results/linux-tests.txt` |

No request left loopback: every context had the black-hole proxy and a route guard (0 aborted in all capture
and proof runs). One test step (sign-out, first run) followed the beta gate's redirect towards `AFLDB_BASE_URL`;
the proxy refused it (`ERR_PROXY_CONNECTION_FAILED`), nothing was sent. Fixed in the spec (P1a-F4).

## PENDING (owner deployment approval)

- `node deploy/release.mjs site-design-check --expect classic --workers 4 …` against the DEV cluster after a deploy.
- 5.5 against the DEV cluster (this run used a disposable production build on the host through localhost).
- A real `deploy/sync-dev.ps1` run through the new site design gate.
- R4-388-07: the owner confirms DEV has no HTTPS origin.

## Side effects on `afldb_dev` (owner-approved 8 Dec 2026)

- Temporary admin: `auth_users.id` 21, local part `afldb-i388-p1a-20261208t1029z`, domain `example.invalid`, role
  `super_admin`, created 2026-12-08T10:40:58Z with `tools/admin/create-admin.ts`. 11 sign-ins, loopback builds only.
  At the end the 9 sessions not already ended were revoked through the tool's own statement (`UPDATE auth_sessions
  SET revoked_at = now() … AND revoked_at IS NULL`, application auth role, one transaction bound to `afldb_dev`):
  11 sessions, 0 active. **Kept**, per the owner: the account, its 11 session rows and its 29 `auth_audit_log` rows
  (11 `admin.login`, 2 `admin.logout`, 13 `settings.design_preview_started`, 3 `settings.design_preview_ended`).
  The password and TOTP files were deleted; the address is kept 0600 in the workspace. `results/admin-*.json`.
- `nl_search_log`: 22 rows with `run_tag = 'afldb-issue388-p1a'` (4 HTML-compare fetches, 18 captures); deleted in
  one owner-role transaction asserting `afldb_dev` and 22 rows; re-count 0. `results/search-log-cleanup.json`.
- No other write. The build-time design resolver only reads `site_settings`.

## Files

`results/` (committable, email-redacted, staff pages as hashes and verdicts only), `tools/` (what ran; `run.sh`
was edited after the run only to assemble email addresses from parts, semantics unchanged; `settings-attrib.cjs`
ran from the kit, see `results/settings-attribution.json`), `SHA256SUMS` (this folder and the gitignored images in
`reports/ui-evidence/2026-12-08-issue388-p1a/`: 156 candidate captures incl. banner-on, 78 base captures).
Staff HTML stayed on the host (`…-cand-20261208T1044Z/p1a/html-compare/`, 0600). `SHA256SUMS` paths: this
folder's files relative to this folder; the images and raw capture JSON relative to the repository root
(`sha256sum -c` from each).
