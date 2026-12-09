<!-- DOC | Step session summary for ISSUE-388 P1b self-hosted design fonts: halted on F-001 Classic weight leak, fixed with AFLDB Stats family names (2026-12-09) -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# SS00018 — ISSUE-388 P1b: design fonts self-hosted; F-001 found and fixed before push (2026-12-09)

Orchestrator run `issue388-p1b-20261209`, step "self-hosted design fonts". Owner instructions (9 Dec, verbatim):
"Self-host the eight design font families and push to PR #45", then "Use the upstream release files for Plex and
Source Serif", with "If a difference breaks a check or visibly changes a design against its reference board, stop
and report before pushing"; after the halt, "Give Stats Desk its own font family names". Returns:
`.phaneslight/returns/issue388-p1b-20261209/` (12 licence-gate fetch, 13 closure). The file name keeps the halt
step's name; this summary covers the halt and the resolution. Evidence: p1b README, "Self-hosted design fonts".

## Step 1: `937fa0e7`, halted (not pushed)
- `src/lib/site-design-fonts.ts` uses only `next/font/local`; 18 woff2 files plus licences in
  `src/lib/fonts/site-design/` with a README pinning every SHA-256; `.gitattributes` `-text`; test pins
  local-only imports, referenced files, wOF2 signatures and SHA-256s. Five Google families byte-identical; IBM Plex
  from npm `@ibm/plex-sans@2.0.0` / `@ibm/plex-mono@2.5.0` (Latin1 + Pi, unmodified); Source Serif 4 Adobe 4.005R
  SmText statics, unmodified.
- Builds first attempt, no design font downloaded; preview 88/0/33, live 6/6 x3, sdcheck PASS x3.
- **F-001 (HIGH)**: Stats Desk faces declared as `'IBM Plex Sans'` 700 / `'IBM Plex Mono'` 600 ship on every
  route; under the DEV Classic theme `modern` (saved by admin 4 at 04:59:04Z) Classic text at 650/700 matched the
  Stats Desk file. Classic computed style 70/78; latent at `bee4795f` with Google's face. Deferred to the owner.

## Step 2: `be3591b2`, F-001 fixed (owner: "Give Stats Desk its own font family names")
- Stats Desk faces: `AFLDB Stats Sans` 400/500/600/700 and `AFLDB Stats Mono` 400/500/600 (weights derived from
  `stats-desk.css` and a computed scan of 9 routes x 2 widths; italic synthesised as on the board); 10 more IBM files
  (28 total); `stats-desk.css` wrapper tokens read `--font-ds-stats-*`; consent banner outside the wrapper keeps
  Classic's faces. New test: no design family or fallback name equals a Classic family; wrapper tokens never read
  `--font-plex-*`. Focused vitest 459/459, typecheck 0, lint:gate PASSED.
- Builds: sd, fr cold first attempt; cand and ca cold needed 3 and 2 attempts, every failure ISSUE-391 in Classic's
  `next/font/google`; their warm rebuilds (served) first attempt, 0 non-loopback requests. Traced cold builds: Google
  only for Classic's three families. Media check x4: 28 committed files emitted, 0 under a Classic family.
- E1: route tables identical; HTML 12/13 (declared); Classic computed style 76/78 (2 = `/admin/settings` 390 height,
  BUILD_ID note wraps on hyphens; same fonts); new classic-font-check 0 design-font requests on 22 pages, equal to
  base 22/22; CSS of `/` +9,533 B gzip vs base.
- Preview 88/0/33; live 6/6 per design; `site-design-check --workers 4` PASS x3. Captures viewed against the board
  and the `be7d70ba` captures: same layout, families and weights; glyph widths only.
- F-002 declared (IBM hinting): Stats Desk sans widths on Linux Chromium -8.9% to +8.5% per row (per-route ranges
  in the README), closer to Windows/board widths than before; Windows widths equal.
- Teardown 07:53Z: all servers stopped, no listener 3890-3899, no pollers; temp admin 21: 5 revoked, 0 active of 68;
  secrets shredded; Playwright state file removed; `/search` renders tagged `afldb-issue388-p1b`: 358 (not deleted).
- Records: evidence README section, plan rev 13 (3.6, 3.8, 7f F-001/F-002), issues.md 388/391, IssuesIndex,
  CHANGELOG.

## Outstanding
Owner: review of PR #45, the view of F-002, ISSUE-391 for Classic's three calls, workspaces and temp admin 21.
