# The five Playwright artefacts removed by the 22 Dec cycle — investigation (overnight 22–23 Dec 2026)

## What was removed
Source: the 22 Dec cycle transcript (`C:\Users\stuar\.claude\projects\D--dev-afldb-issue-388\1dd2f1b2-….jsonl`,
lines ~287–289): `ls .playwright-mcp && rm -rf .playwright-mcp` in `D:\dev\afldb-issue-388`. The `ls` listed seven
files; two were that cycle's own (22 Dec 05:52Z), five were not:

| File | Created (from name) |
|---|---|
| console-2026-12-21T05-59-21-061Z.log | 21 Dec 16:59:21 AEDT |
| console-2026-12-21T05-59-29-145Z.log | 21 Dec 16:59:29 AEDT |
| console-2026-12-21T05-59-39-135Z.log | 21 Dec 16:59:39 AEDT |
| console-2026-12-21T05-59-47-318Z.log | 21 Dec 16:59:47 AEDT |
| page-2026-12-21T05-59-47-941Z.yml | 21 Dec 16:59:47 AEDT |

## Provenance
The creating session is `dd72266f-….jsonl` (21 Dec, ISSUE-350 opening, ~17 minutes after the 16:42 AEDT apply). Its
Playwright MCP calls show four navigations that ended on `chrome-error://chromewebdata/` (the four console logs) and one
navigation to `https://beta.afldb.com/seasons/2027` that redirected to the beta gate
`/beta?from=%2Fseasons%2F2027` (the page snapshot and its console log). So the files were transient MCP output of an
unauthenticated browser attempt — the same outcome as this cycle's OWNER-BROWSER-350 attempt, whose equivalent snapshot is
retained in `playwright-mcp-copy/page-2026-12-22T11-28-06-708Z.yml`. They are not cited by name in any tracked record
(`git grep` over issues.md, IssuesIndex.md, docs/, issues/ at 4c39faa9: no match).

## Search for exact originals
`find /d/dev /d/tmp /c/Users/stuar/Downloads` (node_modules pruned) for the five names: **no copies**. The other
`.playwright-mcp` directories (`D:\dev\afldb`, `D:\dev\afldbV2`, `D:\dev\afldb-i379`) hold none of them. The transcripts
record the files' names and the page URL, not their bytes.

## Outcome
**No verified exact original exists, so nothing was restored** (restoring from transcript paraphrase would fabricate
evidence; destructive disk recovery not attempted, per instruction). Evidential value assessed as low (an
unauthenticated redirect and browser error pages). The directory was absent until this cycle's Playwright MCP call
recreated it at 22:28:06 AEDT; it now holds only this cycle's three files (manifest row 10).

**Prevention applied this cycle:** Playwright MCP writes into the session start directory; this cycle copies its own MCP
artefacts into `coord/playwright-mcp-copy/` and will remove only those three files by exact name, never the directory.
