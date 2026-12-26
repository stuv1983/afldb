# ISSUE-430: beta gate return address, checked without a real beta code (26 Dec 2026, c1226)

Isolated only: gate-**on** production builds of the application at `95ccc05f`, a private database copy, one synthetic code, and a
private Caddy 2.11.9 on loopback. The live Caddy was read, never reloaded or contacted. No real credential was used.

## Result

| Question | Answer |
|---|---|
| Is the requested address kept through the gate? | Yes: club filter, search text, paging and sorting, repeated, empty and valueless parameters, `%26 %2B %23 %25`, accents and emoji |
| Can it send a visitor off the site? | Not in any case tried: absolute, protocol-relative, backslash, encoded and double-encoded, control characters, nested `from`, over-long |
| Does the application log it? | No query value and no code in the application's output |
| Does DEV's proxy log it? | **Yes.** DEV's live Caddyfile has no log filter. A logging-only patch is prepared: [CADDY-PACKET.md](CADDY-PACKET.md) |

Expected differences: a space may come back as `+`, `flag` as `flag=`, `;` as `%3B`; `token` parameters are dropped; an address over the
length limit returns to its path without the query.

## Runs (streamanator, Node 22.23.2)

`traffic.mjs` makes 98 checks per run (browser journeys with and without JavaScript, gate / return / page for 14 addresses, hostile
paths and targets). `tokens.mjs` uses the application's own invite, administrator sign-in and e-mailed beta link pages with synthetic
rows: right and wrong passwords and codes, used links, odd spellings, and an invite submitted while the application is down. `leaks.mjs`
then searches every field of Caddy's access and error records for each secret value, plain, percent-encoded or base64. `rehearse.sh` drives both through the private Caddy.

| Run ([output](rehearse-output.txt), [the 98 checks](traffic-output.txt), [the 24 token page checks](tokens-output.txt)) | Rehearsal | Journeys | Token pages | Exit |
|---|---|---|---|---|
| `rehearse.sh config`: patch, hashes, adapt, validate, unchanged outside logging, reverse patch | 10 passed, 0 failed | | | 0 |
| `design classic both` | 31 passed, 0 failed | 98 / 0 current, 98 / 0 proposed | 24 / 0 current, 24 / 0 proposed | 0 |
| `design footy-record`, `stats-desk`, `club-archive` | 8 passed, 0 failed each | 98 / 0 each, proposed | 24 / 0 each, proposed | 0 each |

Under the proposed configuration no access or error record held a secret value in any design. Under the current one they did. The packet's
own command blocks were also run in a scratch root, in the right and the wrong order, repeated, with a failing validation and with a
changed live file: each stopped before changing anything, and the rollback restored the live bytes.

Log lines holding a query value, Classic, same journeys:

| DEV configuration | Lines | Holding a query value | Fields |
|---|---|---|---|
| current | 313 | 258 | `Referer` 206, `uri` 62, `Location` 33, `X-Action-Redirect` 4 |
| proposed | 333 | 0 | none |

With the application down, Caddy's error record (the journal on DEV) holds the query under the current configuration and not under the
proposed one. A broken configuration is refused while the running one keeps serving; the rollback reload works.

## Corrections made on the way

- **A rule added and withdrawn.** Commit `9642c3c3` made both repository Caddyfiles drop `X-Nextjs-Rewritten-Query`, on a reading of Next's
  source. Measured: for the `by-club` rewrite Next 16.3.1 sends that header **empty**, on redirects and on completed responses. There was no
  leak, so `1e047e6b` returned both files to the base.
- **Earlier Classic runs failed** (17 / 2, then 16 / 3). The causes were in the scripts: Caddy withholds traffic for up to 30 s after an
  outage; the checks compared raw strings where the gate re-encodes; the marker stood in a hostile *path*, which is logged on purpose.
  `/advanced-search` is a retired route and answers 308. After the token pages were added: 29 / 2, again the script (a check made before
  Caddy's health check had recovered, and stderr counted from before the reload).

## Not covered

- The landing on DEV itself with a real code (owner).
- Production's proxy: not contacted.
- The log files DEV has already written (packet, section 6).
- The path of a request is still logged. The packet's section 4 lists what is removed and what is not:
  among the rest, text behind an encoded `%3F` in a path and a fragment in `Location` stay.
- The form that e-mails a sign-in link: not submitted. Outside production that form prints the link to the application's own log by design.
