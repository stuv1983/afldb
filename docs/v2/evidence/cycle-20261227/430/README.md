# ISSUE-430: one-time links and logs, and moving an administrator (27 Dec 2026, c1227)

Synthetic accounts, isolated database, private Caddy 2.11.9 on loopback. No live proxy was changed and production was not contacted. The proxy packets are prepared, not installed.

## Application

- The error reports redact link credentials.
- The beta sign-in warning contains no address.
- The admin invite and beta sign-in pages allow only the site's origin in a referrer (`strict-origin`), in the page and in the response header. Not `no-referrer`:
  a form sent before the scripts load then says `Origin: null`, and Next refuses the server action.

[noscript.mjs](noscript.mjs), run by [noscript.sh](noscript.sh), opens and submits both real pages in Chromium against production-mode builds, with scripts off and on:

| Build | Form, scripts off | Form, scripts on | Token in a referrer, directly on the application |
|---|---|---|---|
| `no-referrer` in the page only | both pages: HTTP 500, action did not run | ran | yes |
| `strict-origin` in the page and the header | both pages: action ran | ran | 0 requests in all 4 cases |

**Behind `deploy/Caddyfile.production`** the forms work the same way, but the proxy replaces the application's `Referrer-Policy` with its own, so requests made before the
browser reads the page's rule still carry the page address, to this site only. The prepared log rules remove it. Letting the application's header through is a proxy
change (`?Referrer-Policy`), not made here.

## Prepared proxy packets

[DEV](../../cycle-20261226/430/CADDY-PACKET.md) and [production](CADDY-PACKET-PRODUCTION.md). With each patch, no line of the proxy log or of the application's output held a
password, link token or authenticator key. The production packet's blocks were also run in a scratch root with stand-ins for `systemctl`, `runuser` and `caddy validate`:
each stop point stopped, and install and rollback gave the expected file. `caddy adapt` of the old and new file differs only under `logging`.

## Moving an administrator to a new address

[move-login.mjs](move-login.mjs), run by [rehearse.sh](rehearse.sh) through each patched proxy: 16 passed, 0 failed, exit 0, twice. Covered: the old sessions end, the old account
cannot sign in, it keeps its id and its edits, the audit trail names both accounts, and the full rollback. An earlier run stopped at the rollback because of a fault in the script,
corrected since. This ran before the referrer change above. Guide: `docs/admin-and-beta.md`.
