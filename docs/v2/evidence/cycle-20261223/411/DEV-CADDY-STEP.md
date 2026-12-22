# AFLDB-ISSUE-411: the DEV routing step for `/seasons/<yyyy>/fixtures` (prepared, NOT applied)

Prepared by Stream X, 23 Dec 2026, from a read-only inspection of streamanator (no edit, no reload, no validate run on
the live file). For the coordinator, who performs the DEV deployment.

## Finding: DEV needs no Caddy change for this route

The live DEV proxy is not the repository's `deploy/Caddyfile`.

| | Live DEV (`/etc/caddy/Caddyfile`) | Repository `deploy/Caddyfile` |
|---|---|---|
| sha256 | `bff32c85854903372a5b12ea3e1e708503f7ac0e4e851e8dd999cabaf5c9e702` (1,396 bytes, mtime 15 Aug, owner root) | 200 lines |
| Site | `:8090` → `reverse_proxy 127.0.0.1:3100` (health `/api/health`), gzip/zstd, security headers, JSON access log | the same site plus the ISSUE-362 log filter and the ISSUE-357 path-shape protection |
| `@afldb_bad_season` deny | **absent** (no path matcher at all) | present; PR #105 added `(/fixtures)?` |
| Service | `caddy.service`, `User=caddy`, `ExecStart=/usr/bin/caddy run --environ --config /etc/caddy/Caddyfile`, `ExecReload=/usr/bin/caddy reload --config /etc/caddy/Caddyfile --force`, Caddy v2.11.9 | |

The ISSUE-357 deny was installed on **production only** (sitting A2, 22 Nov, Caddyfile `f00859d5…086d`). The DEV proxy
forwards every path to the application, so `/seasons/2027/fixtures` already reaches Next.js through `:8090` with the same
protections as every other public page: the application's beta gate (`src/middleware.ts`, matcher
`/((?!_next/static|_next/image).*)`) and the proxy's headers. **There is no line to change on DEV.**

**Do not install the repository `deploy/Caddyfile` on DEV as part of ISSUE-411.** It would also bring the ISSUE-362 log
filter and the whole ISSUE-357 path-shape layer to DEV (trailing-slash 404s, slug and id shape limits, a different log
format). That is a separate owner decision (ISSUE-357/362 left DEV on the old file), not a fixture change.

## The step

1. **No edit, no `caddy validate`, no reload.** Record the unchanged hash before and after the DEV deploy:

   ```bash
   sha256sum /etc/caddy/Caddyfile   # expect bff32c85854903372a5b12ea3e1e708503f7ac0e4e851e8dd999cabaf5c9e702
   systemctl is-active caddy        # active
   ```

   (If the coordinator wants a syntax proof of the unchanged live file, `caddy validate --config /etc/caddy/Caddyfile`
   is read-only, but it needs read access to the file and to the log directory it opens; as `arm` it may fail on
   `/var/log/caddy` permissions. Not required: nothing changes.)

2. **After the DEV application deploy that carries PR #105**, run the route checks through the proxy (`:8090`) and
   directly (`127.0.0.1:3100`). DEV runs with the beta gate on, so an anonymous request is redirected to `/beta`:

   ```bash
   for p in /seasons/2027/fixtures /seasons/2026/fixtures /seasons/2099/fixtures /seasons/2026 /clubs/carlton /api/health; do
     printf '%-28s proxy=%s direct=%s\n' "$p" \
       "$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' http://127.0.0.1:8090$p)" \
       "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3100$p)"
   done
   ```

   Expected, anonymous, beta gate on:
   - `/seasons/2027/fixtures`, `/seasons/2026/fixtures`, `/seasons/2026`, `/clubs/carlton`: the SAME answer as each
     other (a redirect to `/beta?…`), through the proxy and direct. The fixture route must not differ from the season
     page: same gate, same headers.
   - `/seasons/2099/fixtures`: the gate answers first (redirect), as for any other path.
   - `/api/health`: 200 (public path), `Cache-Control: no-store` through the proxy.

   With a beta session (a browser that has passed `/beta`): `/seasons/2027/fixtures` 200 showing DEV's 2 visible 2027
   fixtures (DEV holds 3 rows: 1 scheduled, 1 cancelled, 1 void, read-only census 23 Dec), `/seasons/2026/fixtures` 200
   with "No fixture recorded", `/seasons/2099/fixtures` 404.

   Header parity (proxy): `curl -sI http://127.0.0.1:8090/seasons/2027/fixtures` and
   `curl -sI http://127.0.0.1:8090/seasons/2026` must carry the same `X-Content-Type-Options`, `X-Frame-Options`,
   `Referrer-Policy`, and no `Server`/`X-Powered-By`.

3. **Existing routes and protections unchanged:** the same loop for `/`, `/seasons`, `/admin` (redirect to the admin
   login, never 200 anonymous), and `curl -s -o /dev/null -w '%{http_code}' -X POST http://127.0.0.1:8090/admin/fixtures/revalidate`
   (refused anonymous: a redirect or 401/403, never 200).

4. **Restore step:** none for Caddy (nothing changed). If the DEV application deploy itself must be rolled back, use the
   coordinator's release rollback; the Caddyfile hash must still read `bff32c85…e702`.

## Production (not DEV; for the release record)

Production runs the ISSUE-357 deny, so a release carrying PR #105 must install `deploy/Caddyfile.production` from a
checkout at the released revision, `sudo caddy validate --config /etc/caddy/Caddyfile`, then
`sudo systemctl reload caddy` (`docs/deployment.md`, "Deploying the fixture route"). The one changed line (line 181):

```diff
-		not vars_regexp {http.request.uri} ^/seasons/(189[7-9]|19[0-9][0-9]|20[0-9][0-9]|2100)([?].*)?$
+		not vars_regexp {http.request.uri} ^/seasons/(189[7-9]|19[0-9][0-9]|20[0-9][0-9]|2100)(/fixtures)?([?].*)?$
```

The production Caddyfile was not read (no production contact this cycle), so whether the installed production file is
byte-equal to `deploy/Caddyfile.production` at its pre-411 revision is for the release sitting to confirm.
