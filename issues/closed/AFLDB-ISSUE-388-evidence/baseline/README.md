# AFLDB-ISSUE-388 P1.0 Classic baseline (`ecebec07`, captured 8 Dec 2026)

The before-any-edit anchor required by plan `issues/open/AFLDB-ISSUE-388.md` section 4 (row P1.0) and
sections 5.1 and 5.3: route table, served HTML of the 13 baseline routes, captures at three viewports in
stored light and stored dark, computed styles, CSS transfer bytes of `/`, the frozen normaliser and its
two-build control. Every file here and every image is hashed in `SHA256SUMS`.

## Environment

| Item | Value |
|---|---|
| Host | DEV host `streamanator` (10.0.40.100), user `arm`, no sudo |
| Commit | `ecebec0721939bbed60d4c0ae2f32292e5c56eb8`, cloned fresh from GitHub, checked out detached, SHA verified |
| Workspace A (baseline) | `/mnt/ssd/afldb-i388-p10-a-20261208T0906Z` (`repo/` clone, `p10/` outputs), kept |
| Workspace B (control) | `/mnt/ssd/afldb-i388-p10-b-20261208T0906Z`, kept |
| Environment file | a 0600 copy of the live DEV checkout's `.env` in each `repo/` (database `afldb_dev`, `AFLDB_BETA_GATE` on) |
| Install / build | `npm ci --include=dev`, then `npm run build` (`next build --webpack` + `tools/build/prepare-standalone.mjs`), `NEXT_TELEMETRY_DISABLED=1`, sequential (`tools/build.sh`) |
| Build A | 09:07:55Z to 09:11:43Z, `BUILD_ID` `rNfazck37-nV9G5W0JyD6`, served on `127.0.0.1:3881` |
| Build B | 09:12:36Z to 09:16:14Z, `BUILD_ID` `YpDwWwqyRm7w4Qf4q4zA7`, served on `127.0.0.1:3882` |
| Start command | in `repo/.next/standalone`: `NODE_ENV=production HOSTNAME=127.0.0.1 PORT=<port> AFLDB_NL_RUN_TAG=accept NEXT_TELEMETRY_DISABLED=1 node --env-file=<repo>/.env server.js` (`tools/serve.sh`); loopback only, stopped after capture |
| Runtime | Node v22.23.2, Next.js 16.3.1, `@playwright/test` 1.62.1, Chromium 151.0.7922.34 (headless shell build 1234) |
| Capture window | HTML and captures 09:20:30Z to 09:24:15Z (`capture-meta.json`); further control fetches 09:18Z and 09:25Z |

## Route instances (the 13 routes of 5.1)

| Name | Path | Audience | Status | Why this instance |
|---|---|---|---|---|
| `home` | `/` | public | 200 | |
| `player` | `/players/jack-dyer-6244` | public | 200 | Jack Dyer, Richmond 1931 to 1949: 311 games, handballs recorded in 0 (not-recorded cells) |
| `club` | `/clubs/fitzroy` | public | 200 | defunct club, stable data, historical identity |
| `season` | `/seasons/1964` | public | 200 | historical season, no ingest drift |
| `search-no-match` | `/search?q=zzqxv` | public | 200 | "No results" state |
| `about` | `/about` | public | 200 | |
| `privacy` | `/privacy` | public | 200 | |
| `unmatched` | `/afldb-design-check-404` | public | 404 | the URL plan 5.6 uses |
| `aflw` | `/aflw` | public | 200 | |
| `beta` | `/beta` | anonymous | 200 | captured without the beta cookie |
| `admin-login` | `/admin/login` | anonymous | 200 | |
| `admin` | `/admin` | admin session | 200 | staff HTML: hash only |
| `admin-settings` | `/admin/settings` | admin session | 200 | staff HTML: hash only |

The player was chosen by a read-only query (`afldb_app`, `READ ONLY` transaction) for players whose last
season is before 1965 with at least 150 games.

## Capture conditions (`tools/capture.cjs`)

- Public contexts carry a minted beta cookie (`afldb_beta`, HMAC-SHA256 claim
  `{v:1,kind:'beta',sub:'probe',exp,epoch:1}` over `AFLDB_SESSION_SECRET`); `/beta` and `/admin/login` use a
  context without it; admin contexts reuse the signed-in session's storage state. Every context stores
  `afldb_consent=declined`, so the consent banner is answered and hidden in every capture.
- Theme: `localStorage['afldb-theme']` set to `light` or `dark` before any page script (stored light and
  stored dark); each capture asserts `<html data-theme>` equals the stored value.
- Viewports 1440x900, 834x1112, 390x844, `deviceScaleFactor` 1, desktop user agent. Full-page screenshots,
  `animations: 'disabled'`, caret hidden, after `load`, a bounded wait for network quiet (8 s; prefetches
  that the beta gate redirects never finish) and `document.fonts.ready`.
- Nothing leaves loopback: a route handler aborts any request to another host (none were aborted). On the
  two anonymous pages the browser reports CSP blocking link prefetches that the gate redirected to
  `AFLDB_BASE_URL`; those requests were never sent.
- Every request carries `x-afldb-run-tag: afldb-issue388-p10`, so the search log rows the
  `/search?q=zzqxv` renders write are labelled synthetic (see "Side effects").
- Served HTML was fetched through the browser context's request API (raw bytes as served,
  `accept: text/html`), from A and B interleaved per route. All 13 statuses matched (200, 404 for
  `unmatched`); every public page except `/search` answered `x-nextjs-cache: HIT`.

## Files

| File | Content |
|---|---|
| `route-table-a.txt`, `route-table-b.txt` | the `next build` route table of each build (byte-identical) |
| `html/raw-redacted/<name>.html` | served HTML of build A for the 11 non-staff routes, email addresses redacted |
| `html/normalised-redacted/<name>.html` | the same after the normaliser, then the redaction |
| `control.json` | per route and build: status, byte count, SHA-256 of the served (unredacted) bytes and of the normalised bytes, and the verdict |
| `computed-style.json` | the 5.1 element list (`html`, `body`, `.site-header`, `.brand`, first `h1`, first `th`, first `td`, first `a`, `.site-footer`, `.tab-bar`; `null` when absent) x 39 properties, for each of the 78 captures |
| `css-bytes.json` | stylesheets of `/` (build A, 1440x900, light): one sheet, 8,770 bytes transferred (gzip), 46,452 decoded |
| `capture-meta.json` | fetch and capture log: statuses, cache headers, timestamps, console errors, browser version, the two sign-ins |
| `tools/` | the tooling that produced all of this (see below) |
| `SHA256SUMS` | SHA-256 of every file above, every image, and the staff HTML |

Images (78 = 13 routes x 3 viewports x 2 schemes, `<name>__<w>x<h>__<light|dark>.png`) are in the gitignored
`reports/ui-evidence/2026-12-08-issue388-p10/`, hashed here.

## Normaliser and the two-build control

`tools/normalise-html.cjs`, SHA-256 `b592474302ee0a0cddf41ee744bdddf1abc620323c759336a31b9e7c2022a66a`
(frozen; any change re-runs the control). Rules, each justified in the file header:

- R1 to R4 are exactly section 5.1's removals: Next flight-data scripts, hashed `/_next/static` URLs (the
  element stays, path becomes `[hashed]`), the build's `BUILD_ID`, Server Action ids.
- R5 (added after control run 1): the "From the vault" section of `/` and `/aflw` draws one earlier meeting
  per pairing with `ORDER BY random()` on every render (`src/db/queries/matches.ts` `getVaultMeetings`,
  `src/db/queries/aflw.ts`). Two builds of the same data drew different meetings. Only the drawn meeting's
  values inside that section become `[random-meeting]`; elements, classes, row count, the meetings count and
  "last met" stay.
- R6 (added after control run 2): the `$ACTION_REF_<n>` / `$ACTION_<n>:<m>` counter of a bound Server Action
  form is a per-render sequence number; two renders of `/admin/settings` differed only by 2 versus 3.

Control runs (A versus B, all 13 routes, normalised HTML):

| Run | Fetched | Normaliser | Result |
|---|---|---|---|
| 1 (`out-html1`) | 09:18Z | R1 to R4 | 11 equal; `home`, `aflw` differ (vault draw) |
| 2 (`out`, the baseline) | 09:21Z | R1 to R5 | 12 equal; `admin-settings` differs (action counter). `capture-meta.json` keeps this in-run verdict |
| 1 and 2 re-checked | offline | final (R1 to R6) | **13 of 13 equal** in both; `control.json` here is run 2 re-derived by `tools/recontrol.cjs --write` (raw hashes asserted unchanged) |
| 3 (`out-html2`) | 09:25Z | final | **13 of 13 equal**, live |

Apart from R5's randomly drawn values, no rule removes data-bearing content: the route tables, every
statistic, player, club and season value, and every element and class are compared as served.

## Email redaction (an evidence-handling step, not part of the normaliser)

Plan 5.1 requires that no `@` address be committed. Every public Classic page carries the site's published
contact address in the footer, and `/beta` carries an `example.com` input placeholder address. The committed HTML
therefore passes through `tools/redact-emails.cjs` (every email-shaped string becomes `[email-redacted]`),
after normalisation. The served bytes are identified by the hashes in `control.json`; the unredacted files
stay in workspace A (`p10/out/html/a/committable/`). Compare a later candidate by applying the normaliser and
then the redaction to it. The only remaining `@` characters in this folder are JSON-LD `@context` / `@type`,
CSS at-rules, package names and code. One string matches an email pattern and is not an address: the SSH
remote `git` user at the host's deploy-key alias in `tools/build.sh` (line 14), kept verbatim because it is
what ran.

## Staff HTML

`/admin` and `/admin/settings` carry the signed-in account's address and the notification address
(`src/app/admin/layout.tsx`, `src/app/admin/settings/page.tsx`). They were never copied off the host and are
not committed. `SHA256SUMS` lists their raw and normalised SHA-256 for both builds under their absolute host
paths in workspace A (`/mnt/ssd/afldb-i388-p10-a-20261208T0906Z/p10/out/{html,norm}/{a,b}/staff-private/`),
verifiable on the host while the workspace is kept. Normalised A equals normalised B for both.

## Temporary admin (record; no password or secret recorded anywhere)

| Item | Value |
|---|---|
| Account | local part `afldb-i388-p10-20261208t0906z`, domain `example.invalid`; `auth_users.id` 20 |
| Role | `super_admin`: `/admin/settings` requires capability `site.settings`, which is `SUPER_ADMIN_ONLY` (`src/lib/auth/capabilities.ts:177`) |
| Created | 2026-12-08T09:13:31Z by `npx tsx tools/admin/create-admin.ts <address> super_admin` in workspace A (password from a 0600 file through `AFLDB_ADMIN_PASSWORD`; TOTP secret captured to a 0600 file, never printed). Rows: 1 `auth_users` insert; the tool's session-revoke update touched 0 rows |
| Used | 6 sign-ins, all against the two loopback builds only (2 per capture run x 3 runs), each with a fresh TOTP step; 6 `auth_sessions` rows, 6 `auth_audit_log` `admin.login` rows |
| Deleted | 2026-12-08T09:28:51Z by `tools/admin-delete.cjs --apply`: the application has no account-delete path and `afldb_auth` has no DELETE on `auth_users` or `auth_audit_log` (migration 023), so the owner role (`AFLDB_OWNER_DATABASE_URL`) in one transaction bound to `afldb_dev` and to id 20 plus the address, after a catalogue census of all 27 single-column foreign keys into `auth_users` showed only the account's own sessions and audit rows (pattern of the ISSUE-248 DEV fixture cleanup). Deleted 6 `auth_audit_log`, 6 `auth_sessions`, 1 `auth_users`; postcondition re-read 0/0/0; a validate-only (rolled back) run preceded it |
| Residue | none for the account (census by id, address and audit label: 0 users, 0 sessions, 0 audit rows). The secret files were deleted from the workspace after the account |

## Side effects on `afldb_dev`

- The temporary admin above (created, used, deleted).
- `nl_search_log`: 12 rows with `run_tag = 'afldb-issue388-p10'`, written by the application on each server
  render of `/search?q=zzqxv` (2 fetches per control run x 3 runs, plus 6 captures). Every AFL-scope search
  with a query of 2 or more characters logs one row (`src/db/queries/nl/log.ts`); the run tag labels them as
  synthetic. They were left in place.

## Deviations

- A diagnostic probe run while investigating the `/privacy` capture width (not part of the capture, no
  loopback guard, no beta cookie) followed the beta gate's redirect and loaded the live DEV service's `/beta`
  page (`http://10.0.40.100:8090/beta?from=/privacy`) 4 times, anonymously, read-only. No other request left
  loopback.
- The control needed two normaliser rules beyond 5.1's list (R5, R6 above), each for render-varying content.
- Email redaction of the committed HTML (above), because the public pages carry a published address.

## Observations (baseline truth, not changed here)

- `/privacy`: the cookie table is not inside `.table-wrap` (`src/app/privacy/page.tsx:38`) and overflows
  horizontally at every viewport, so its full-page captures are 2139, 1887 and 1858 px wide at 1440, 834 and
  390. All other captures are exactly the viewport width.
- Full-page captures show `position: fixed` elements (the mobile `.tab-bar`) where the viewport sat, a
  property of full-page screenshots, identical in later phases' captures.
- Console errors: only the 404 resource load of `unmatched`, and the CSP-blocked gate-redirect prefetches on
  `/beta` and `/admin/login`. No hydration error.

## Tools (`tools/`)

`build.sh` (clone, verify, install, build both workspaces), `serve.sh` (start/stop a loopback build),
`admin-create.sh` and `admin-census.cjs` (temporary admin and its read-only census), `admin-delete.cjs`
(the deletion above), `capture.cjs` (HTML, control, captures, computed style, CSS bytes),
`normalise-html.cjs`, `recontrol.cjs` (control re-run over fetched bytes), `redact-emails.cjs`, `export.cjs`
(copy-out set, address check, staff hashes). Throwaway; ESLint ignores `issues/**`.

## Verify

From this folder: `sha256sum -c --ignore-missing SHA256SUMS` on the workstation (committed files and images;
the staff lines name host paths and are skipped), and on the host the staff lines with
`grep /mnt/ssd SHA256SUMS | sha256sum -c`.
