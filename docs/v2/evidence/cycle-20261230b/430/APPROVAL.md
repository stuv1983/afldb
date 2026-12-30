# ISSUE-430: the DEV proxy change, ready for the owner (30 December 2026)

**Prepared, not installed. The live proxy was read, not changed or reloaded.** The packet of 28 December still fits: [PACKET-DEV.md](../../cycle-20261228/430/PACKET-DEV.md), 5 minutes, no downtime, with backup, validation, reload, checks and rollback.

| Checked on 30 December | Result |
|---|---|
| the live file is the packet's expected old file | equal, `bff32c85…` |
| the patch applies to it without any tolerance and gives the packet's new file | equal, `b0d757df…` |
| Caddy on the host | 2.11.9, the version of the rehearsal |
| every printed block of the packet, rehearsed in a scratch folder with a real `caddy validate` | 30 of 30, both packets, DEV's with today's live file |
| one-time links, on a copy of the build DEV serves, behind a private Caddy with **the live file plus the patch** and with the repository's file | **86 of 86.** The eight privacy checks (invite and sign-in, with and without scripts, behind both files): **8 of 8**; without a proxy 4 of 4. The first run gave 85: the checker waited 1.5 s for a database row that came later on the busy disk. No link check failed; the checker now waits for the row |
| the same with the live file as it is today (control) | fails as it should: 47 of 56 |

**The change:** 42 lines added, 3 removed. Two things only: the log rules, and `Referrer-Policy` becomes `?Referrer-Policy`, so that the application's stricter value on the one-time pages reaches the browser.

| Covered | How |
|---|---|
| sign-in and invite links | token out of the log's address, `Location`, `Refresh` and `X-Action-Redirect`; only the origin in a referrer |
| password recovery | there is no recovery link; a lost authenticator needs a new invite, which is the same page |
| redirects | the same rules for the target address |
| legitimate query parameters | **the request itself is not touched:** filters, searches and tracking parameters reach the application as before. Only the log line loses its query |
| not covered | logs already written; a token in a path that a client encodes as `%3F` |

**Approval statement:**

> "I approve installing the ISSUE-430 change on the DEV proxy of streamanator by `docs/v2/evidence/cycle-20261228/430/PACKET-DEV.md` at revision [REV], once, with me present, including one reload and its rollback if a check fails. It does not approve the production proxy, the deletion of old logs or any other proxy change."
