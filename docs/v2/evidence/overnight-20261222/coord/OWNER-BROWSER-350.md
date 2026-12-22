# OWNER-BROWSER-350 — overnight attempt (22 Dec 2026 22:28 AEDT)

The Playwright MCP browser had one blank tab and no AFLDB beta session. `https://beta.afldb.com/seasons/2027` redirected
to `https://beta.afldb.com/beta?from=%2Fseasons%2F2027` (the beta gate). Per the owner's instruction no sign-in, no gate
bypass and no credential request was attempted; the other three URLs (/seasons/2026, /brownlow/2027, /clubs) were not
tried because they sit behind the same gate. OWNER-BROWSER-350 stays OUTSTANDING (owner, signed-in browser).
Artefacts (not committed: a snapshot of the public beta-gate page and its console log, no session data): workstation copies in the cycle directory `D:\tmp\overnight-20261222\coord\playwright-mcp-copy\`.
