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

## Open point: one Caddy log field

After admission in a JavaScript browser the target is returned in the `X-Action-Redirect` response header (observed:
`/seasons/2027/fixtures?club=richmond;push`). The Caddy log filter strips queries from the request URI, `Location` and `Refresh`,
but does not name this header, so a visitor's filter or search text can appear there once per admission. Credential-named
parameters cannot: they are dropped before this point. Read from the configuration, not measured on a running Caddy.
The fix is one more `multi_regexp` field, identical to `Location`'s, in `deploy/Caddyfile` and `deploy/Caddyfile.production`,
installed and reloaded on each host. Not done here: it changes host configuration.
