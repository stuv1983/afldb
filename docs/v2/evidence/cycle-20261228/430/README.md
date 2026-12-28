# ISSUE-430: the application's Referrer-Policy through the proxy (28 Dec 2026, c1228)

Synthetic accounts and tokens, isolated database, private Caddy on loopback. No live proxy was changed or reloaded and production was not contacted.

## Cause and fix

The last cycle's link run ended with 4 of 8 forms as wanted behind the proxy. The site's `header { }` block also deletes headers, so Caddy applies the whole block after
the application has answered, and an unmarked `Referrer-Policy` line **replaced** the stricter value of the one-time link pages.

`deploy/Caddyfile` and `deploy/Caddyfile.production` now say `?Referrer-Policy`: set only when the response has none. Every other response
keeps the value it had. Caddy's own 502, the apex 404 and the `www` redirect have no such header, before and after; browsers then use the same default. The application, authentication and access rules are unchanged.

## The run is now a repository command

`npm run test:proxy-links` ([docs/testing.md](../../../../testing.md) section 10) replaces the one-off scripts. It opens and submits both links, scripts off and on,
directly and behind each proxy configuration, and adds the checks in the table below. Results on streamanator, Node 22.23.2, production-mode build, Chromium:

| Proxy configurations | Caddy | Forms as wanted | All checks: passed / failed | Exit |
|---|---|---|---|---|
| both repository Caddyfiles | 2.11.9 | 12 of 12 | 86 / 0 | 0 |
| both repository Caddyfiles | 2.11.4 | 12 of 12 | 86 / 0 | 0 |
| DEV's host file and the assumed production file, each with its patch | 2.11.9 | 12 of 12 | 86 / 0 | 0 |
| the assumed production file with its patch | 2.11.4 | 8 of 8 | 56 / 0 | 0 |
| **control:** both Caddyfiles before this change (`59b22cdb`) | 2.11.9 | **4 of 12** | 72 / 14 | **1**, as it should |

The first 4 forms of each run go straight to the application; each proxy configuration adds 4. So the 8 checks of the last cycle pass 8 of 8 behind either configuration.
The runs are of `18ac42f4`; the application was built at `37736259`, and no application file differs between them or from `main`. 2.11.9 is DEV's version, 2.11.4 the last one
recorded on production. The database cluster ran without fsync. The certificates and HTTPS of production are not part of the run.

An earlier run at `37736259` ended with exit 1 in every configuration: one new check, Back on the sign-in page, read the browser's record before the page had been reported. The
browser's own trace showed the second request reaching the server; the check now waits up to 10 s for it and fails without it. The search log check was also made to search for real.

## What was reviewed

| Subject | Result | Covered by |
|---|---|---|
| Invite link | origin only in a referrer; `no-store` | the command |
| Password and account recovery | **There is no self-service recovery and no recovery link.** An administrator issues a temporary password, shown once on a page, never in an address; a lost authenticator needs a new invite, which is the same invite page | `tests/integration/admin-lifecycle.test.ts`, not run here |
| One-time beta sign-in link | as the invite; a used link admits nobody | the command |
| Redirects | no other site reachable through `from`, a doubled slash, a backslash or a forged host header. A trailing slash keeps the token in `Location`, to the same page of this site; the log rules remove it. The gate drops credential-named parameters | the command, `tests/auth.test.ts`, `tests/beta-verify.test.ts` |
| Referrer to this site and to others | the origin only | the command |
| Browser cache and Back | not stored; Back asks the server again. The address stays in the browser's own history: the link works once and expires | the command |
| Proxy logs, also with the application down | no line holds a token or password | the command |
| Next.js and application output | none. In development mode with no mail relay the application prints the sign-in link on purpose; in production mode it does not | the command |
| Error reports | the address and the detail are redacted before they are stored | the command, `tests/health-event-route.test.ts` |
| Search log | stores the question a visitor typed, by design; never an address | the command |

## Host packets

One per host, prepared and **not installed**: [DEV](PACKET-DEV.md) and [production](PACKET-PRODUCTION.md). Each carries the log rules and the header rule and replaces the earlier
logging-only packet. [rehearse-packets.sh](rehearse-packets.sh) ran every printed block in a scratch root, with stand-ins for `systemctl` and `runuser` and a real `caddy validate`:
32 passed, 0 failed, exit 0. It covers each stop point, a failed reload, rollback, and a live file that someone else changed. The adapted old and new configurations differ
only in `logging` and in that header, on Caddy 2.11.9 and 2.11.4.

No pin was changed. The frozen release candidate has its own `deploy/Caddyfile.production` (`f00859d5...`) and is unaffected.
