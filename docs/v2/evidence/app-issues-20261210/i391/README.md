# AFLDB-ISSUE-391 Classic fonts self-hosted: verification evidence (10 Dec 2026)

Base: `origin/main` `804da8342d1684e5715fe3b26a7f890fa255a4eb` (Classic on `next/font/google`). Candidate:
`0a10d342069321922c45dbc26c0bc439b4055bfc` (branch `claude/issue-391-classic-fonts`, Classic on `next/font/local`).
The candidate commit is **not pushed** (review F-101: the Plex Reserved Font Name question is an owner decision); it
reached the DEV host as a git bundle. Both were built in fresh disposable workspaces on the DEV host
(`/mnt/ssd/afldb-i391-{base,cand}-20261210T0508Z`, `git archive`, `npm ci`, `npm run build`,
`AFLDB_SITE_DESIGN=classic`) and served on loopback only (`127.0.0.1:3392` base, `:3391` candidate, one standalone
process each). Public and anonymous routes only: no `/search` render, no admin sign-in. Live DEV was not touched.
The tools are under `tools/` (`.txt` copies).

## Pass/fail criteria (launch review F-105, F-102) and results

| # | Criterion | Result |
|---|---|---|
| 1 | The 21 committed woff2 files are byte-identical to the files today's `next/font/google` build wrote (`extract.json`, from the base build's `.next/static`) | **PASS** 21/21 SHA-256 equal |
| 2 | Fallback faces equal (family, `local()` source, ascent/descent/line-gap overrides, size-adjust) | **PASS** all three equal to the base build's `@font-face` text (Newsreader 69.68/25.12/0.00/105.48 on Times New Roman; Plex Sans 101.32/27.18/0.00/101.17 and Plex Mono 76.16/20.43/0.00/134.59 on Arial) |
| 3 | Every `@font-face` in the built CSS equal, full descriptors, file by SHA-256 (`faces.json`) | **PASS** 74 = 74, none only in one build; 49 media files each |
| 4 | Every `--font-*` custom-property rule equal (`faces.json`) | **PASS** 28 = 28 |
| 5 | Computed `--font-newsreader`, `--font-plex-sans`, `--font-plex-mono` on `<html>`, the `<html>` font token count, and the faces `document.fonts` reports loaded, on 8 routes x 3 viewports x 2 schemes (`fontprobe-*.json`) | **PASS** the two JSON files are byte-identical (48 cases; 3 tokens each; 3 to 6 loaded faces) |
| 6 | Font preloads: same files, same count | **PASS** 4 per page on both (`Link` header): Newsreader latin, Plex Sans latin, Plex Mono latin 400 and 500, equal by SHA-256 (`preloads.txt`). Declared: the preload file *names* lose Next's `-s` (size-adjust) marker because the fallback faces are now a stylesheet, not generated; the `next-size-adjust` meta stays (the design fonts keep it) |
| 7 | Normalised DOM of 10 routes (ISSUE-388 frozen normaliser R1–R6, plus each `__variable` class token replaced on both sides and counted) (`dom-compare.json`) | **PASS** 10/10 equal, 3/3 tokens, preloads 4/4 (0/0 on `/beta` and `/admin/login`) |
| 8 | Computed styles (177 elements x font-family/size/style/weight and the rest of the capture spec's list) | **PASS** the capture spec's `computed-style.{1440,834,390}.json` of base and candidate compared with `cmp` on the DEV host: identical at all three widths. The JSON files themselves were not retained (the disposable workspaces were deleted at step close); this line rests on that recorded comparison, and criteria 3–5 and 7 cover the font surface independently |
| 9 | Captures at 1440x900, 834x1112, 390x844, light and dark, 10 routes (60 per build; SHA-256 in `SHA256SUMS.images`, images in the gitignored `reports/ui-evidence/2026-12-10-issue391/`) (`pixmask.json`) | **PASS** 48 identical; 8 identical outside the "From the vault" section (random per render, R5; boxes in `vaultbox.json`); 4 differ only in a 9-row band of the home search box: the animated typewriter placeholder caught at a different point (inspected: "…venues, seasons..." against "…venues,"); the ISSUE-389 build shows the same band against the same base, so it is not a font effect |
| 10 | Route table unchanged | **PASS** `route-table-base.txt` = `route-table-cand.txt` |
| 11 | No build contacts Google; several cold builds succeed | **PASS** 3 cold traced builds of the candidate (`.next` removed before 2 and 3), each `rc=0` (`build{1,2,3}-cand.log.txt`; the base build `build1-base.log.txt`; first 60 lines, static-page progress lines removed): every outbound connection and DNS lookup of the build process tree is loopback or a local pipe (`net-trace-build{1,2,3}.jsonl`, 95 records each; no `fonts.googleapis.com`, no `fonts.gstatic.com`, no other host). Each ran with `NEXT_FONT_GOOGLE_MOCKED_RESPONSES` set to the failing mock (`font-mock.cjs`), which makes any `next/font/google` call fail the build the way Google's extensionless URLs do (positive control: the ISSUE-392 rehearsal, `issues/open/AFLDB-ISSUE-392-evidence/rehearsal-20261210/`, where the same mock failed a Google-font build at once) |

Not tested here: production (`deploy/release.mjs build`) and the live DEV route; both follow on merge.

## Notes

- `afldb_dev`'s `site_settings` rows were rewritten at 2026-12-10T04:56–04:57Z (by admin id 4) and now read as
  double-encoded strings (`site.frontend_design` is the JSON string `"\"classic\""`), which `resolve-site-design`
  refuses ("not a known site design"). The first builds of this run failed on that before compiling; the builds
  above pin `AFLDB_SITE_DESIGN=classic` explicitly. Not caused by this change and not touched here (live DEV is out
  of scope); reported to the main session.
- Unit tests for the change: `tests/site-design.test.ts` and `tests/auth.test.ts` 337/337 on the DEV host candidate
  workspace (`unit-linux.txt`) and 113 + 224 on the workstation; `npx tsc --noEmit` exit 0.

## After merging `main` (10 Dec 2026, integration run)

Branch head `92fce354` (main merged in, F-101 = A recorded): one more cold traced build on the DEV host `rc=0` with no
non-loopback connection (Google-font mock set to fail), the build resolving Classic from the database; the unit suite
12547 passed, with every failure classified as environmental or pre-existing on `main` (`merged-92fce354.txt`).
