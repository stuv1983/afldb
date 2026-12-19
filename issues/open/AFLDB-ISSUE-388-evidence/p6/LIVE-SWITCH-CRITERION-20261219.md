<!-- DOC: ISSUE-388 P6 alternative live-switch exit criterion LA1-LA6 (owner Option A, amended LA6): per-design outcome at the exit, 19 Dec 2026 -->
<!-- UPDATED: 2026-12-19 -->
# ISSUE-388 P6: alternative live-switch criterion LA1-LA6, outcome at the exit (19 December 2026)

Owner approval (verbatim, `OWNER-DECISIONS-20261219-COMPLETION.md`): "I do not authorise Footy Record, Stats Desk or Club Archive to become
LIVE on the shared DEV service or in production during P6. I approve the amended Option A alternative live-switch exit criterion. Classic
must remain the only LIVE design. READY status is authorised separately for each design that satisfies its readiness requirements."
Definitions: `PROPOSAL-ALT-LIVE-SWITCH-CRITERION-20261219.md` section 2, with LA6 as amended by the owner. Execution plan rev 45 section 5.

| Criterion | Footy Record | Stats Desk | Club Archive | Evidence |
|---|---|---|---|---|
| LA1 decision not to switch and approval of Option A, verbatim | Met | Met | Met | `OWNER-DECISIONS-20261219-COMPLETION.md`; issue plan section 6; execution plan rev 45 |
| LA2 live path proven on a loopback DEV-host build at the final code head `ac35f473` (= `c0696402` tree): route table equal; `site-design-check --expect <design>` four workers with caching; anonymous preview isolation; body, SEO, unmatched URL | Met (`EsgLzAnLYSLbL9aU2dc7x`) | Met (`uYXvnCJeRhNLxY6mUk3vx`) | Met (`OOl0wBruvrmB5gekMKeg8`) | `results/final-validation-summary-20261219.md` A-D |
| LA3 release gates refuse an unaccepted design switch | Met (shared) | Met | Met | Linux focused tests 613 passed incl. `tests/deploy-release.test.ts`, `sync-dev-remote` 42/0 (`final-validation-summary` G); PowerShell static test (`results/la3-sync-dev-static.txt`); no file under `deploy/` changed |
| LA4 saving gated; preview the only way a non-live design is shown | Met (shared) | Met | Met | `saveSiteDesign` gate tests (RA-02, fixture-based; mutation-checked 19 Dec, `results/ra02-mutation-check-20261219.txt`); E8 18 Dec and signed-in Stats Desk preview 19 Dec on DEV; preview isolation 35/35 per design at the final head; no preview, cache or session code changed since `8cac2953` |
| LA5 Classic served on all four DEV workers and stored selection Classic, **repeated read-only at the exit** | Met | Met | Met | 19 Dec 09:13Z on release `c0696402165f-6JMvTHwB5DFXw-6e6Zp4c`: `site-design-check --expect classic` PASS (two cold slugs), body 186 with no design markup; `site.frontend_design` = "classic" (unchanged since 14 Dec) (`results/finaldev-20261219/README.md`) |
| LA6 (amended) only the owner-approved readiness flag changes and their DEV deployment; no change to the stored selection, no non-Classic design active on the shared DEV service, no production access or change | Met | Met | Met | Flag commits `51af8ced` / `a59ef172` / `2fc16876` deployed in `c0696402`; selection, serving design and workers as LA5; no production command in any P6 record of this run |

**What this does not prove.** The loopback runs (LA2) do not prove that the real shared-service switch works. That remains the mandatory
future condition, verbatim: "Before any non-Classic design becomes LIVE anywhere, perform the full approved DEV switch-and-restore sequence
through the real deployment route under separate owner authorisation."

**Production.** Not accessed in P6. Once `c0696402` reaches production through a normal release, the three designs become **selectable**
(not live) in the production admin; the production selection stays Classic until the owner decides otherwise.
