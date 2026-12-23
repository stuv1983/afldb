# Consolidated DEV deployment, cycle 23 Dec 2026 (b): record

Stream D. One deploy of `main` `1dd2632450564ed4333e7942f23fa0c86aa04d42` (PR #123's merge) to DEV (streamanator)
through the normal release route, `deploy/sync-dev.ps1 -Phase execute`, run once after the coordinator's GO. Owner
instruction 23 Dec (b) §10. **Production was not contacted.** No admin account was signed in or enabled.

## 1. Identities

| Item | Value |
|---|---|
| Deployed | `1dd263245056-vjr5_HaCN44E-TEZNYNLH` (BUILD_ID `vjr5_HaCN44E-TEZNYNLH`), DEV checkout `dev-v2-main` at `1dd26324` |
| When | execute started 23 Dec 16:11:42Z (24 Dec 03:11 AEDT); service restarted 16:22:16Z; exit 0 |
| Rollback (previous) | `a46d891799eb-AQCXt31AyXDW5E09JghCr` (`main` `a46d8917`) |
| Migrations | 120 → 120, none applied ("Nothing to apply"); post-migration parity 120/120, names and checksums equal |
| Backup before | `/home/arm/backups/afldb-c23b-devdeploy-20261223T1552Z` (`afldb_dev-20261223T155409Z.dump`, ledger 120); BACKUP-VERIFIED by an isolated restore (19/19 "same": 17 table counts, staging and the ledger; 0 pending migrations; privileges rc 0); copied with SHA-256 equality |
| Gate (assess) | READY, exit 0: `/mnt/ssd/afldb/records/deploy-preflight/20261223T160729Z-streamanator-79c755ae62f6-assess-15355.txt`. An earlier assess at 16:06:37Z (`…20261223T160637Z-streamanator-79c755ae62f6-assess-11176.txt`) exited 41 only because the approval window had not opened |
| Execute | exit 0: `/mnt/ssd/afldb/records/deploy-preflight/20261223T161142Z-streamanator-79c755ae62f6-execute-24026.txt` |
| Caddy | no change needed (`deploy/` unchanged since `a46d8917`), none made |

## 2. Host reboot before the execute (not caused by the cycle)

At 23 Dec 16:00Z (24 Dec 03:00 AEDT), after the backup and before the gate, streamanator rebooted itself.
unattended-upgrades had installed a kernel update (6.8.0-155 → 6.8.0-163), and the host's `Automatic-Reboot "true"`
and `Automatic-Reboot-Time "03:00"` settings rebooted it (`last -x`: shutdown 03:00, boot 03:01 AEDT). Stream D used no
sudo and made no systemd change. systemd brought `afldb` back on the same release (`a46d891799eb-…`, health ok,
4 workers) and PostgreSQL restarted. Any other long-running process on the host would have been killed. The backup
had already finished, and the isolated restore cluster had been stopped at 15:54Z.

Every before-check was re-taken after the reboot, and the gate and execute used that post-reboot baseline. The release
host gate also printed `WARNING needrestart hold missing for afldb and postgresql: an unattended upgrade restarts it`.
This is recorded under ISSUE-351 as a release-sitting risk. Whether to disable or reschedule automatic reboots before
sittings is an owner decision, not made here.

## 3. After checks (all PASS)

| Check | Result |
|---|---|
| Checkout and `release.json` | `dev-v2-main` `1dd26324`; `release.json` id and revision `1dd26324…`; site design classic (env) |
| Workers and BUILD_ID | 16/16 requests, 4 to each of workers 1-4, all `vjr5_HaCN44E-TEZNYNLH` (checked twice); health ok; Node v22.23.2 |
| Ledger | 120 = live tree 120 = clone 120 |
| Designs | stored `site.frontend_design` = classic, `updatedAt` 2026-12-22T06:12:24.407Z (unchanged). Classic is the only LIVE design; Footy Record, Stats Desk and Club Archive are READY |
| Site-design checks | in-script SITE DESIGN CHECK PASS classic (7 paths, workers 1-4); cold check on a non-prerendered player page PASS classic (7 paths, 4 workers) |
| Admins | the admin listing is byte-identical to before (`cmp`); census PASS (ISSUE-388 user 21 disabled, 6 users, 3 other active super_admins, 0 active sessions). No addresses were recorded |
| Data | the data fingerprints (27 rows) are byte-identical before, after and at the end. The authentication-table fingerprints compare 7/7 EQUAL (twice). They were compared on the host only, and no digest left it |
| Telemetry | `nl_search_log` 2312 and `app_health_events` 73, unchanged, including after the E2E lane |
| ISSUE-410 | career pages 19/0 PASS + AFLW PASS, every page on the new BUILD_ID |
| ISSUE-411 | fixtures routes `/seasons/{2027,2026,1990}/fixtures` 200 (`/seasons/2027` 404: DEV has no 2027 `seasons` row). Club filter 12/12, below |
| Protections | anonymous via Caddy: fixtures and `/players` → `/beta`; `/admin`, `/admin/fixtures` → `/admin/login`. With only the beta claim: `/admin`, `/admin/fixtures` and the ISSUE-419 page `/admin/player-links/discrepancies` → `/admin/login`. Revalidate GET 405; POST without the secret 401 |
| ISSUE-406 | Classic keyboard walk, 0 covered (below) |
| DEV-smoke E2E | 178 tests: 175 passed, 0 failed, 3 skipped (the designed skips), 0 flaky, exit 0; the read-only guard was on |

### ISSUE-411 club filter on DEV (12/12)
DEV holds three 2027 fixtures (synthetic): one scheduled (Carlton v Collingwood), one cancelled (Adelaide v Melbourne)
and one void (Essendon v Fremantle). Two are visible.
- All clubs: 2 fixtures, the club control is present, and no reason text appears.
- `?club=carlton`: 1 fixture. `?club=adelaide`: 1 fixture with a generic "Cancelled" label. `?club=richmond`: no 2027
  fixture, so 0 rows, "No fixtures to show" and the reset link. All club views are noindex, with no reason text.
- Unknown and hostile values: `?club=not-a-club` gives the filtered empty state, and a script-tag value is not
  reflected raw.
- `?club=%20` and `?club=&club=` → 307 to `/seasons/2027/fixtures`. Anonymous `?club=carlton` via Caddy → `/beta`.
- **A bare `?club=` returns 200, the cached all-clubs page (2 fixtures), not 307.** This is the designed behaviour
  (review RF L-4): a rewrite `has` entry without a value does not match an empty value, so the request never reaches
  the by-club route. Only the blank-but-present forms above redirect. Not a defect.

### ISSUE-406 keyboard walk on DEV
Classic; loopback port 3100 with the beta claim; consent declined; no sign-in. Forward and reverse, 40 steps each, at
widths 390 and 1440, on `/`, `/players`, `/seasons/1964`, `/clubs/footscray`, `/players/scott-pendlebury-11724` and
`/seasons/2027/fixtures`. Playwright 1.62.1 on Linux.

| Engine | Steps | Wholly covered | Partly under chrome | Centre covered | Errors |
|---|---|---|---|---|---|
| Chromium 151.0.7922.34 | 873 | 0 | 0 | 0 | 0 |
| Firefox 153.0 | 960 | 0 | 0 | 0 | 0 |

- Informational only: 4 steps (coverage 0) had their centre briefly outside the viewport. One was in a horizontally
  scrolled strip (Chromium 390 `/`); three were at the bottom viewport edge (Firefox).
- Some walks stopped short of 40 steps because they reached the end of the page.
- This walk does not cover the owner's Windows Firefox 390 item, which has the banner unanswered and includes `/draft`.

## 4. Screenshots (`shots/`)

Classic, full page, 1280×800 (`desktop-…`) and 390×844 (`mobile-…`), on the new BUILD_ID, anonymous apart from the
beta claim. Each was viewed before it was committed: no admin data, and the only address is the site's public footer
contact link, which every page already shows.

| File | Shows |
|---|---|
| `desktop-seasons_2027_fixtures.png`, `mobile-seasons_2027_fixtures.png` | "2 fixtures · 2 rounds"; the Club select (All clubs) and Show fixture; the venue-local note; the Round 1/2 chips. R1: Adelaide v Melbourne, 7:25 pm "local time", "Cancelled" (generic, no reason). R2: Carlton v Collingwood, Date TBC / TBC, "Scheduled". At 390 the table scrolls sideways (edge fade), as designed |
| `desktop-seasons_2027_fixtures_club_carlton.png`, `mobile-…_club_carlton.png` | h1 "2027 AFL Fixture: Carlton"; "Carlton: 1 fixture, 1 home and 0 away"; the Show all clubs reset; a breadcrumb Fixture link; only R2 |
| `desktop-seasons_2027_fixtures_club_richmond.png`, `mobile-…_club_richmond.png` | "No 2027 fixture is recorded for Richmond.", "No fixtures to show" and "Show every club's 2027 fixture". The select shows All clubs, because Richmond has no 2027 fixture on DEV and so is not an option |

In the 390 full-page captures, the fixed bottom tab bar appears mid-image. That is a capture artifact of a fixed bar
(also seen last cycle), not a layout defect. The first screenshot run exited 1 on a 30 s networkidle timeout; the
re-run, with short reads in place of the waits, exited 0. Both runs made GET requests only.

## 5. Execute console (summary; the raw log is not committed)

The raw console log names the host's private address, its paths and a database connection target. It is therefore
summarised here, not committed. It contains no password, token, secret or authentication digest. In order:
1. Gate READY. Every gate line PASSed: host, repository, origin, an exact allowlist of operational files, the target
   revision with 0 commits behind `origin/main`, the configuration (names only), disk and memory, Node v22.23.2 for both
   build and service, no writer timer in the 45-minute window, the approval window, the database identity (read-only
   session), the 120 applied migrations equal in names and checksums, the approved 120 → 120 transition, the verified
   backup, the release tool and script from the pinned commit, and the current release verifying.
2. Fast-forward to `1dd26324`, then revalidation.
3. `npm ci` (15 s).
4. Migrations: "Nothing to apply". Post-migration parity 120/120.
5. Site-design gate: classic, unchanged.
6. Release build: 436 s, peak RSS 2,333 MB. The candidate passed V1-V5, and the boot smoke on a loopback port passed.
   RELEASE READY, 13,088 files; VERIFY PASS.
7. Promote, then a restart through the unit's `Restart=` policy (no non-interactive sudo). Health was ready after 2 s.
   The previous BUILD_ID's manifest now returns 404, as expected.
8. STATUS PASS, then SITE DESIGN CHECK PASS classic on 7 paths across workers 1-4.
9. Preserved state PASS: the DEV checkout's local `main`, its stashes, its untracked files and its environment file are
   unchanged.
10. `DEPLOYED 1dd263245056-vjr5_HaCN44E-TEZNYNLH; previous a46d891799eb-AQCXt31AyXDW5E09JghCr`, `EXIT=0`.

## 6. Retained

- The backup (above) and the earlier migration 120 backup `/home/arm/backups/afldb-c23b-mig120-20261223T0659Z`: keep
  them.
- The previous release `a46d891799eb-…` stays in the release root for rollback.
- The DEV deploy workspace `/mnt/ssd/afldb-c23b-devdeploy-20261223T1552Z` is kept until the cycle cleanup (see the
  [cycle report](../CYCLE-REPORT.md) §17). No process was left running.
