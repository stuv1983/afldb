<!-- DOC: Record of the 22 Dec 2026 r2 DEV deploy of 210ebdc6 (CAND-M application tree) after owner decision A: settings investigation, Classic restore, deploy, ISSUE-410 acceptance -->
<!-- DOC: Written by the main session, 22 Dec 2026 (times UTC unless marked AEDT). Raw outputs in results/ and logs/, host kit in kit/. No credentials; the early-access recipient is redacted. -->

# Cycle 22 Dec 2026, r2: DEV settings investigation, Classic restore and DEV deploy of `210ebdc6`

**Verdict: DEPLOYED and ACCEPTED.** DEV serves `210ebdc6e781-5U-E3z1ZQ8rxgktERSecF` (Classic); rollback `3d3b89fbe0e7-Q8qYIkKA_0Wq6fSlsaJt6`.
ISSUE-410 DEV acceptance 19/19 + AFLW PASS. Production was not contacted. First attempt (stopped): [`../cycle-20261222-dev-deploy/README.md`](../cycle-20261222-dev-deploy/README.md).

Authority: owner instruction of 22 Dec 2026 (decision A: Classic stays the only LIVE design on DEV; restore the stored selection through the
supported settings mechanism; normal DEV deployment). Target: origin/main `210ebdc6e7813d421fb902a7c4127571bb49e282` = CAND-M `3439bb3f` plus
records only (PR #95 touched `docs/` and ledgers only), so the deployed application tree is CAND-M's.

## 1. The 21 Dec 10:48 AEDT settings save (account 4), investigated read-only

Method: [`kit/settings-diff.sh`](kit/settings-diff.sh) extracts `site_settings` from the pre-save dump `afldb_dev-20261220T201043Z.dump`
(21 Dec 07:10 AEDT, BACKUP-VERIFIED in the ISSUE-404 run) with `pg_restore -a -t site_settings -f` (no database written) and compares each key
with live `afldb_dev` (read-only session), plus the whole `settings.*` audit history. Output:
[`results/settings-compare-pre-restore.txt`](results/settings-compare-pre-restore.txt).

| Setting | Before (21 Dec 07:10) | After (22 Dec) | Effective behaviour | When it applies | Access / visibility | Explicit or side effect |
|---|---|---|---|---|---|---|
| `site.frontend_design` | classic | **footy-record** | design the next build bakes | build time | public look after the next deploy | explicit (design form; audit 1575, 1576) |
| `grid_solver.audience` | public | public (same) | `/grid-solver` and NL answer links for everyone past the beta gate (noindex at every value) | immediate | yes, but unchanged: set to `public` on 9 Dec by account 4 (audit 1369) | side effect (rewritten unchanged) |
| `early_access.open` | false | false | `/beta` request form shut | immediate | unchanged | side effect |
| `early_access.notify` | false | false | no notification email | immediate | no | side effect |
| `early_access.notify_to` | [redacted, sha256 `90178b96…`] | same hash | notification recipient | immediate | no | side effect |
| `early_access.intro` | closed-beta sentence | same | `/beta` wording | immediate | no | side effect |
| `early_access.questions` | 1 question (`interest`) | same | `/beta` form | immediate | no | side effect |
| `home.sections` | order stats, vault, record, browse; none hidden | same | home page layout | immediate | no | side effect |
| `home.record_of_the_week` | venue-most-finals | same | home record card | immediate | no | side effect |
| `home.aflw_leaders` | games | same | home AFLW card | immediate | no | side effect |
| `search.placeholders_afl` | 6 prompts | same | search box hints | immediate | no | side effect |
| `search.placeholders_aflw` | 5 prompts | same | search box hints | immediate | no | side effect |
| `search.placeholder_interval` | 5 | same | hint rotation (s) | immediate | no | side effect |
| `search.placeholder_animation` | typewriter | same | hint animation | immediate | no | side effect |
| `site.frontend_theme` | data-dense | same | Classic and admin theme | immediate | no | side effect |
| `site.frontend_layout` | sidebar | same | Classic and admin layout | immediate | no | side effect |
| `acquisition.afl_api_*_enabled` (2) | true | true, not written | ingestion switches | immediate | no | not part of the form |

**Findings.** Only the design changed. `saveSiteSettings` (`src/app/admin/settings/actions.ts:45-145`) writes all 15 form keys on every save
(by design, one transaction, every value through the read-path parser), so `updated_at`/`updated_by` mean "last saved", not "last changed"; the
values written at 10:48:26 equal the pre-save values exactly, so there was no stale-state or default overwrite. Beta gate, admin sign-in,
indexing and SEO controls are not stored settings and were not touched. No immediate security or access risk. Release implication: none beyond
the design (production has its own `site_settings`).

**Classic restore (owner, `/admin/settings` → Site design).** First attempt, 16:56 AEDT: Classic saved (audit 1580), then re-saved as
Footy Record 1.2 s later and twice more (1581-1583). Cause: the design form resets its uncontrolled radios to the stale server default after a
successful save and revalidates nothing, so a second click re-saves the old value: **new ISSUE-417** (Low). Second attempt, one save then a
reload: stored `classic` at 17:12:24 AEDT (audit 1584, 1585). After: [`results/settings-compare-after-classic.txt`](results/settings-compare-after-classic.txt):
the other 17 rows identical in value, `updated_at` and `updated_by` to the pre-restore read.

## 2. Before the deploy (06:13-06:16Z)

| Check | Result |
|---|---|
| Timers | settle next 23 Dec 05:07 AEDT; Brownlow poll every 5 min (flag-gated, not a writer) **PASS** |
| Serving | `dev-v2-main` `3d3b89fb`, current `3d3b89fbe0e7-Q8qYIkKA_0Wq6fSlsaJt6`, previous `9393220a2dcb-…`; 16 requests, 4 per worker **PASS** |
| Backup | the 05:29Z backup predates the design changes, the owner's session and audit rows 1578-1585, so a fresh one: `afldb_dev-20261222T061442Z.dump` sha256 `c3ca0dd88c306353c88321197009435a9ab7527309e353279f8f9603f4283e96`, ledger 119; restored into an isolated cluster (port 55481): `pg_restore exit=0 stderrLines=0`, 0 pending, **BACKUP-VERIFIED**; copied with SHA-256 equality (11 files) to `/home/arm/backups/afldb-c1222-devdeploy-20261222T0613Z` (kept) **PASS** |
| Ledger | 119, last `119_draftguru_gate_app_read.sql`; tree 119 **PASS** |
| Design | stored `classic`; readiness all true; `release.json` siteDesign classic **PASS** |
| Admins | id 21 and 40 disabled; active 4, 10, 13, 19; one active session (account 4, the owner's sign-in) **PASS** |
| Database since the morning | vs the first attempt's `fp-pre`: only `site_settings` (design row), `auth_sessions` (+1 owner session) and `auth_users` (id 4 `totp_last_step`, column names only: [`results/auth-users-delta.txt`](results/auth-users-delta.txt)) changed **PASS** |
| Career facts | identical to the first attempt (18 slugs) **PASS** |

## 3. The deploy (`deploy/sync-dev.ps1`, release route)

- Assess 06:16:36Z: exit 0, **READY**, every check PASS ([`logs/09-sync-dev-assess.txt`](logs/09-sync-dev-assess.txt)).
- Execute 06:17:23Z: **exit 0**, `-AcceptSiteDesign` not passed. "site design unchanged: DEV serves classic; the build bakes classic (db)";
  migrations 119 → 119; `RELEASE READY 210ebdc6e781-5U-E3z1ZQ8rxgktERSecF` (13,055 files, manifest `0f2ec2b0e569…`); ledger contract printed
  (119, digest `e8692e64e5224fef`; release base 118, pending 119); restart, health ready after 3 s; `SITE DESIGN CHECK PASS classic` (4
  workers, 7 paths). **DEPLOYED `210ebdc6e781-5U-E3z1ZQ8rxgktERSecF`; previous `3d3b89fbe0e7-Q8qYIkKA_0Wq6fSlsaJt6`**
  ([`logs/10-sync-dev-execute.txt`](logs/10-sync-dev-execute.txt); host record
  `/mnt/ssd/afldb/records/deploy-preflight/20261222T061723Z-streamanator-3d3b89fbe0e7-execute-3071785.txt`).

## 4. After the deploy (06:25Z)

| Check | Result |
|---|---|
| Identity | checkout `dev-v2-main` `210ebdc6`; current `210ebdc6e781-5U-E3z1ZQ8rxgktERSecF` (release.json names the revision); previous `3d3b89fbe0e7-Q8qYIkKA_0Wq6fSlsaJt6`; MainPID 3103309; Node v22.23.2; health ok **PASS** |
| Workers | 16 requests, 4 per worker 1-4, all BUILD_ID `5U-E3z1ZQ8rxgktERSecF`; extra cold check `lachlan-keeffe-8368` Classic on workers 1-4 **PASS** |
| Designs | stored `classic`; release siteDesign classic; Footy Record, Stats Desk, Club Archive READY (true) and not live **PASS** |
| Database | `fp-post` byte-identical to `fp-pre` (19 table md5s incl. `site_settings`, `auth_users`, `auth_sessions`, ledger; telemetry 2295/73) **PASS** |
| Admins | identical to before **PASS** |

## 5. ISSUE-410 acceptance on DEV

`kit/career.cjs` against the live service ([`logs/12-career-post.log`](logs/12-career-post.log)): **19 PASS, 0 FAIL, AFLW PASS**. Reference
R = 2026 (`complete`), open season 2027; `season_list_members`: 4 rows, all Adelaide 2027.

- Dawson, Laird, Rankine, Soligo: "Listed with Adelaide for 2027", spans 2017–2026, 2013–2026, 2020–2026, 2022–2026 (their actual 2027 list rows).
- Pendlebury, Sidebottom, Dangerfield, Darling, Wagner, McCarthy, Perez, Jagga Smith, Sellwood, and the cold R-005 player: neutral "2027 status not recorded".
- Boak 2007–2025, Goldstein 2008–2025, Bartlett 1965–1983: no status. Rodriguez, Onley: "—" and "No senior VFL/AFL match is recorded for this player."
- 0 forbidden phrases ("retired", "delisted", "currently listed or drafted"); AFLW profile carries no career markers.
- Captures, Classic, 1280x800 and 390x844 ([`kit/shots.cjs`](kit/shots.cjs), [`logs/13-shots.log`](logs/13-shots.log), `results/shots/`): Dawson,
  Pendlebury, Boak, Bartlett, Rodriguez, AFLW Anderson; text read from the page equals the expectations. Other designs: not checked on DEV.

## 6. Files and resources

`kit/` (driver, readers, career check, shots, settings and auth-users comparisons), `results/` (raw outputs, no `.env`, no dump), `logs/` (01-06, 09-13),
`SHA256SUMS`. Host workspace `/mnt/ssd/afldb-c1222-devdeploy-20261222T0613Z` **removed** (no process cwd inside, no `postmaster.pid`, port
55481 free). **Kept:** `/home/arm/backups/afldb-c1222-devdeploy-20261222T0613Z` (pre-deploy state) and the first attempt's
`/home/arm/backups/afldb-c1222-devdeploy-20261222T0527Z`.
