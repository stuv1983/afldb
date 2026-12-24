# AFLDB-ISSUE-430: the beta gate dropped the query string

Cycle 24 Dec 2026 (b), stream beta. Code revision `fb6a4d6872e207f3241351b95d8267db0cad0e30`, base `5ef8bff7`. No migration.

## Defect

`src/middleware.ts` built `/beta?from=` from `pathname` alone, so `/seasons/2027/fixtures?club=richmond` became
`/beta?from=%2Fseasons%2F2027%2Ffixtures` and the admitted visitor lost the filter. Two related losses: an already-admitted
visitor opening `/beta?from=…` was sent to `/`, and the emailed magic link always landed on `/`.

Reproduced first: the new gate tests in `tests/auth.test.ts` run against the old middleware gave 8 failed, 3 passed.

## Change

- `src/lib/return-path.ts` (new, edge-safe) is the one definition of a return target; every reader applies it again.
  - Keeps an internal path, its query and fragment. Pairs are filtered whole, never re-encoded, and `from` is encoded once.
  - Falls back to `/` for: another host in any form (`//`, `/\`, a scheme, userinfo, `/x/..//host`, encoded slashes or
    backslashes at up to four decoding levels), control characters, a malformed path escape, anything over 2,048 characters,
    and `/beta`, `/admin`, `/api`, `/_next`.
  - Drops credential-named parameters (`SENSITIVE_PARAMS`: token, code, access code, invite, preview, key, secret, email, password,
    TOTP/OTP and session names) and Next's own (`_rsc`, `nxtP…`, `nxtI…`, `__next…`). The only credential in a URL query today is
    the magic-link `token`; invite tokens are in the path under `/admin`, and the design preview is a cookie.
  - Writes `;` as `%3B`: Next's action redirect header is `<url>;<type>` and its client splits on the first `;`.
- The gate redirect carries path and query (path alone if the query is too long) and is `Cache-Control: private, no-store`.
- `/beta`, the access-code action, the magic-link email, `/beta/verify` and its action all use the helper. The admin sign-in
  redirect never carried a target and is unchanged.

Next 16 strips `_rsc` and the RSC headers before middleware runs (`node_modules/next/dist/server/web/adapter.js`); the helper drops it
too, for a `from` that did not come from the gate. In doing so Next re-serialises the query (`%20` arrives as `+`): same decoded values.

## Validation (streamanator, Linux, Node 22.23.2, at the code revision)

| Check | Result | Exit |
|---|---|---|
| `npm run typecheck` | pass | 0 |
| `npm run lint:gate` | pass | 0 |
| `npm run test:unit` | 15,038 passed, 0 failed, 24 skipped (220 files passed, 1 skipped) | 0 |
| Seeded rebuild for the browser run | `AFLDB-FINAL-VALIDATION PASSED: 91 checks` | 0 |
| `npm run build`, gate on | pass, BUILD_ID `B8ahGXz7ns4np6gSFWbe1` | 0 |
| `gate-e2e.mjs`, Chromium against that build ([log](gate-e2e.txt)) | 60 passed, 0 failed | 0 |
| `dev-gate-probe.sh` against that build | 7 passed, 0 failed | 0 |

- The browser run used a synthetic code, address and two 2027 fixtures in a disposable database. It covers the fixture filter
  (URL, selected club and rows), a search query, several and repeated parameters, an ordinary page, 13 invalid destinations,
  a tampered hidden field, wrong then right code (with and without JavaScript), an admitted visitor, client navigation after
  losing admission, and the magic link opened in another browser context.
- Two earlier attempts did not count: the first build (exit 1) hit a statement timeout because the rebuilt database had not been
  `ANALYZE`d; the first browser run (exit 1) waited for network idle on `/search`, where one tab prefetch stays open. The same
  prefetch stays open on a direct visit without the gate, so only the script's wait changed.
- No spec was added to `tests/e2e`: its seeded lane is built and served with the gate off.

## After the DEV deployment

Run `./dev-gate-probe.sh` on the DEV host (anonymous GETs to the loopback port only). It proves the redirect's Location and
cache header. **Unverified on DEV by design:** the landing after admission, the magic link and the no-JavaScript path, which need
a code or a mailbox.

## Review follow-up (rev-beta, MERGE at `841e618e`, 2 LOW; code `932a95c7`)

`origin/main` `18ecc91b` is merged in with a normal merge commit.

- **LOW-1, Caddy logs.** After admission in a JavaScript browser the target is returned in the `X-Action-Redirect` response header,
  which the log filter did not name. Both repository Caddyfiles now apply `Location`'s rules to it, and the closest test
  (`tests/settle-season-revalidation.test.ts`) covers the field. Measured on Caddy 2.11.9 with each file's own log format and a stub
  upstream: at `5ef8bff7` the logged value was `/players?q=MARKERVALUE;push`; at `932a95c7` it is `/players`, with 0 lines holding the marker.
  Both whole files pass `caddy adapt`.
  - **Nothing was installed. Each host still logs this field until the owner installs the file there and reloads Caddy.**
  - No pin, manifest or release packet holds the bytes of either file on `main` (their SHA-256 and blob ids appear nowhere on `main` or
    `claude/c24b-351`). The ISSUE-351 packet reads `Caddyfile.production` from CAND-M's own tree (`f00859d5…`), which is unchanged.
- **LOW-2, long sign-in links.** The e-mail leaves out `&from=…` when it is over 1,000 encoded characters; that sign-in lands on `/`. The
  page and the access-code door keep the full target (up to 2,048 characters). Boundary test at 1,000 and 1,001.

Gates at `932a95c7` (streamanator, Node 22.23.2): `npm run typecheck` exit 0; `npm run lint:gate` exit 0; `npm run test:unit`
**15,067 passed, 1 failed, 24 skipped, exit 1**. The failure is a 30 s timeout in `tests/db-test-rebuild.test.ts` (the test that walks the
whole `node_modules` tree), which took 0.6 s in the `fb6a4d68` run. That file alone, same revision:

| Run | Revision | Result | Exit |
|---|---|---|---|
| 1 and 2 | `932a95c7` | 1,218 passed, 3 failed (all 30 s timeouts), 1 skipped, both times | 1 |
| 3, control | `fb6a4d68` | 1,221 passed, 0 failed, 1 skipped | 0 |
| 4 | `932a95c7` | 1,221 passed, 0 failed, 1 skipped | 0 |

The host's SSD was measured 92% busy between runs 1 and 2, and the failing tests walk the file system. Run 4 passes on the unchanged
revision, so host load is the likely cause, not proven. No timeout or assertion was changed. The gate-on build and browser run were not repeated:
since `fb6a4d68` the only application change is the e-mail link's length limit.
