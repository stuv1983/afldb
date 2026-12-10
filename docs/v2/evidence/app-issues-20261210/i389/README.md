# AFLDB-ISSUE-389 /privacy cookie table: verification evidence (10 Dec 2026)

Before: `origin/main` `804da8342d1684e5715fe3b26a7f890fa255a4eb`. After: `45bae4f9b31d5fe350423a828070008f54640533`
(branch `claude/issue-389-privacy-table`; `src/app/privacy/page.tsx` only). Both built with `npm run build`
(`AFLDB_SITE_DESIGN=classic`) in fresh disposable `git archive` workspaces on the DEV host and served on loopback
(`127.0.0.1:3392` before, `:3393` after, one standalone process each). Public routes only, no `/search` render, no
admin sign-in. Live DEV was not touched. Viewports 1440x900, 834x1112 and 390x844, light and dark.

| Check | Before | After |
|---|---|---|
| `/privacy` `document.documentElement.scrollWidth` vs `clientWidth` (6 cases) | 2192/1440, 2192/834, 1901/390: page scrolls sideways | **1440/1440, 834/834, 390/390: no page-level horizontal scroll** |
| Cookie table | 1904 px (1885 at 390), outside `.table-wrap`, no wrapping cells | inside `.table-wrap` (1136, 530 and 358 px wide), 6 `td.wide` cells; the table scrolls inside its wrapper at 834 and 390 |
| `/`, `/about`, `/players/jack-dyer-6244`, `/seasons/1964` | no overflow | no overflow (unchanged) |
| Full-page capture size, `/privacy` | 2192x1133, 2192x1249, 1901x1363 | 1440x1193, 834x1506, 390x1619 |
| Normalised DOM (ISSUE-388 frozen normaliser R1–R6), 10 routes | | 9/10 equal; `/privacy` differs only by the added `<div class="table-wrap">` and `class="wide"` on its six prose cells (`privacy-dom-diff.txt`) |
| Pixels, 60 captures, other routes | | identical except `/` and `/aflw` inside the "From the vault" section (random by design, R5) and a 9-row band on `/` dark at the animated search placeholder (typewriter text at a different point; seen identically in the ISSUE-391 comparison, so not this change) |

Files: `overflow-before-804da834.json`, `overflow-after-45bae4f9.json` (from `overflow.cjs.txt`, which signs a beta
cookie from the workspace `.env` in memory and aborts every non-loopback request), `pixmask-after-vs-before.json`,
`privacy-dom-diff.txt`. The 12 `/privacy` captures are kept on the workstation under the gitignored
`reports/ui-evidence/2026-12-10-issue389/{before,after}/`; their SHA-256 are in `SHA256SUMS.images`.

**Declared difference for ISSUE-388:** this changes `/privacy` against the ISSUE-388 P1.0 Classic baseline (DOM and
captures). It must be declared in that plan's 3.6 list when it merges, and the design-frame `/privacy` captures in the
ISSUE-388 evidence become stale for that route.
