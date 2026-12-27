# AFLDB-ISSUE-405 A1 on DEV: operator card for one design's switch-and-restore (cycle 24 Dec 2026, stream O)

**Preparation only (owner instruction 24 Dec, §12: ISSUE-405 stays preparation-only). Nothing here was run, saved or
activated.** This card turns ISSUE-405 A1/A3/A5/A6 and plan 5.7 (`issues/closed/AFLDB-ISSUE-388.md`:680–686) into the
commands the current DEV release route takes, checked against `main` `4930000b`. It needs the owner's separate
authorisation for each design (ISSUE-405 A, B) and an admin sign-in window for the two saves (A7's rule applies: never
enable admin 21 to do it).

> **Update, 27 December 2026 (cycle c1227; read-only checks; still preparation only, nothing saved or activated).** Read this before
> the table below, which is history.
>
> - DEV now serves `ef78be21cfed-269cml85JbJifzk4IrNIR` (Classic); `previous` is `a654b3836a3d-mDnU2GK8vzyCLKgdwG1p2`. The ids change
>   with every deployment, so read the two links again on the day.
> - Still true: the stored selection is `classic`; `.env` has `AFLDB_TRACE_REQUESTS=on` once and no `AFLDB_SITE_DESIGN` line.
> - `promote` and `rollback` now pass the host gate of ISSUE-428. It refuses while the host is due to reboot or to install updates within
>   the window (90 minutes by default). Before section 4, and before the fast restore in section 5, run
>   `node deploy/release.mjs host-gate --mode promote` (or `--mode rollback`). It only reads. If it refuses, choose another
>   window. Do not use `--skip-host-gate` for a design switch: nothing about one is urgent.

## 0. Facts checked for this card (24 Dec 2026, read-only)

| Fact | Value | Source |
|---|---|---|
| DEV serves | `1dd263245056-vjr5_HaCN44E-TEZNYNLH`, Classic, `current` → `releases/1dd263245056-…`, `previous` → `releases/a46d891799eb-…` | `/home/arm/afldb-releases` links; `systemctl show afldb` MainPID cwd |
| Stored selection | `site.frontend_design` = `"classic"` | `afldb_dev`, READ ONLY session (`results/dev-readonly-20261224.txt` F) |
| DEV `.env` | `AFLDB_TRACE_REQUESTS=on` present once (the gate refuses a building run without it); no `AFLDB_SITE_DESIGN` line | line counts only, no value printed |
| Gate and check switches | `-AcceptSiteDesign <resolved design>`, `-SiteDesignPlayer <slug-id outside the prebuilt 500>` (required when the design changes, else exit 48), `-SiteDesignSeason` 1964, `-SiteDesignClub` fitzroy, `-SiteDesignWorkers` 4 | `deploy/sync-dev.ps1`:73–81, 154–164; `docs/deployment.md` §3b |
| Exits | 48 gate refused (nothing built); 49 site-design-check failed after restart (recovered as 54/55); 50 pinned resolution wrong (nothing built); 51 candidate record or verify wrong (not promoted); 52 build failed; 53 promote refused; 54 rolled back to the pre-run release; 55 stopped with state-dependent commands | `deploy/sync-dev.ps1`:73–100, `docs/deployment.md` §3a |

**Gap found in the plan text (records only):** plan 5.7 does not name `-SiteDesignPlayer`. Since ISSUE-388 W2b-W-001
(`issues/closed/AFLDB-ISSUE-388.md`:907) the gate refuses a changing design without it (exit 48, nothing built). The steps
below include it. A player outside the prebuilt 500 (`listMostViewedPlayers(500)`, `src/app/players/[slug]/page.tsx`:76–78)
is required; earlier P6 runs used `alan-ruthven-174`, `fred-bamford-4519` and `john-yeates-7765`. Re-check on the day that
the chosen one is not prebuilt: it depends on view counts.

## 1. Preconditions (owner)

1. Written authorisation for A1 for **one** design (`footy-record`, `stats-desk` or `club-archive`), DEV only, with a
   window that avoids the DEV writer timers (`sync-dev.ps1` `-ConflictTimers`, 45-minute window).
2. A fresh, restore-verified DEV backup (the normal DEV backup routine, as the 23 Dec deploy's
   `/home/arm/backups/afldb-c23b-devdeploy-20261223T1552Z`), passed as `-BackupDir`.
3. An admin sign-in window for the owner's own administrator (super admin), for the two saves in §2 and §5.
4. `git status` clean on the DEV checkout and `main` unchanged from the release DEV serves, so the only change the run makes
   is the design (the gate prints the design change; anything else is a separate deploy).

## 2. Save the design without building (A1 first half)

The owner saves the design in `/admin/settings` (DEV is plain HTTP on the LAN, so Preview is disabled there by design; the
save itself works). Then, read-only, prove that saving did not publish:

```bash
# on streamanator, from /home/arm/projects/afldb (read-only; mints the smoke's beta claim from .env)
node deploy/release.mjs site-design-check --url http://127.0.0.1:3100 --expect classic --season 1964 --club fitzroy \
  --player <slug-id> --workers 4
```
PASS: final line `SITE DESIGN CHECK PASS classic`. FAIL: anything else; stop and restore Classic (§5).

## 3. Two negative gate runs (A1)

From the workstation, twice, the normal assess then execute of `deploy/sync-dev.ps1` **without** `-AcceptSiteDesign`:
expected exit **48** before any build ("site-design gate REFUSED …"; the fast-forward, `npm ci` and migrations before the gate have run, `docs/deployment.md` §3b), `BUILD_ID` unchanged (`release.mjs status`), and §2's
check still `PASS classic` after each.

## 4. The switch (A1, A3, A5)

`deploy/sync-dev.ps1 -Phase assess`, then `-Phase execute`, with the usual approval window and `-BackupDir`, plus
`-AcceptSiteDesign <design> -SiteDesignPlayer <slug-id>`. PASS: exit 0; the run's own post-restart
`site-design-check --expect <design> --workers 4` passes (every worker 1–4 answers every path, ISR `HIT`/`STALE` on the
repeat); `release.mjs status` shows the new release with `siteDesign <design>`. Then A3 by hand: 16 requests show 4
workers on one BUILD_ID; `site.frontend_design` (READ ONLY session) decodes to `<design>`. A4/A5: admin, login, settings and
`/beta` captured without preview equal the Classic baseline (ISSUE-388 D-388-6), health and search-log deltas 0.

## 5. Restore Classic (A6, forward restore 3.2.6(b), the route DEV uses)

Owner saves `classic` in `/admin/settings`; then `sync-dev.ps1 -Phase assess`/`execute` with `-AcceptSiteDesign classic
-SiteDesignPlayer <slug-id>`. PASS: exit 0 and `SITE DESIGN CHECK PASS classic` on 4 workers; `site.frontend_design`
`classic`.

**A6 second half, the fast-restore rehearsal: order matters.** Run it only if the owner authorises it separately, and only
**from the switched state**, that is, directly after §4 and **instead of** the forward restore above, or after a second §4
switch. In that state `current` is the design release and `previous` is the Classic release. The steps
(`docs/deployment.md` §3b "Fast restore"):
1. `node deploy/release.mjs rollback --attended` to the Classic `previous`, then the attended restart;
2. `node deploy/release.mjs site-design-check --url http://127.0.0.1:3100 --expect classic --season 1964 --club fitzroy
   --player <slug-id> --workers 4`. PASS: `SITE DESIGN CHECK PASS classic`;
3. re-save `classic` in `/admin/settings`, or the next release republishes the design selection.

**Never run `rollback` after the forward restore.** After the forward restore, `previous` is the **design** release.
`rollback` is deliberately not gated by a design change (`deploy/release.mjs`:2218–2243). Run then, it would put the
non-Classic design back on DEV, and `--expect classic` would fail.

## 6. Record

The design, both release ids, every exit code, the check transcripts, the backup identity, and what was not covered (A7
signed-in `/admin/settings` READY view, A8 capture). One design per authorisation; A2 repeats §2–§5 for each.
