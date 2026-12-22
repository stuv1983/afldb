# RF round 3: delta review (23 Dec 2026)

Reviewer: read-only, git inspection only. No build, test or browser run by me. origin/main = `dd1afa11`; both heads
merge cleanly into it (`git merge-tree --write-tree`, no conflicts).

| Branch | Head | CRIT | HIGH | MED | LOW | INFO | Verdict |
|---|---|---|---|---|---|---|---|
| `claude/on-406-admin` | `09a9289d` | 0 | 0 | 0 | 2 | 3 | **MERGE** |
| `claude/on-384` | `c5dd16e1` | 0 | 0 | 0 | 0 | 2 | **MERGE** |

## 1. `claude/on-406-admin`, `git diff 270a898e 09a9289d`

Source delta: `src/styles/globals.css:1579-1583` (the same one rule gains
`padding-left: 0.75rem; margin-left: -0.75rem; padding-block: 0.25rem; margin-top: -0.25rem`) and
`tests/site-design.test.ts` (the pinned declaration list grows to eight; one new pin on `.admin-nav-group a`).

Screenshots viewed (`406/sheets/r2d1/`, before | v2 | v3): `r2-chromium-1024-rev-Dashboard.png`,
`r2-firefox-1440-fwd-Sign_out.png`.

| ID | Grade | Finding | Action |
|---|---|---|---|
| R2-D1 (round 2) | MED | **Closed.** In both viewed sheets the v3 column has a four-sided focus ring ("Dashboard", "Sign out") and "Settings" has its accent bar and full-width highlight again, matching the before column; the v2 column shows the defect. The sizing is right: 0.75rem covers the links' 0.5rem overhang plus the 4 px ring, and the negative margins return the room, so text and controls sit at the same x as before (visible in the sheets; the author measured 30.7 / 32 px in all three builds). | None |
| R3-1 | LOW | R2-D2, regraded as asked: "Sign out" ring bottom clipped 1.3-1.8 px by the viewport bottom at 1440, page scroll 0. In the Firefox 1440 sheet the ring's bottom edge sits on the last pixel row; the button, its label and the other three sides are fully visible. It clears as soon as the page scrolls, and is not covered by any content. Stays LOW, acceptable to ship. | Optional later: subtract the page's top gap in the `max-height` |
| R3-2 | LOW | Disclosed shifts, both accepted. Once the rail sticks, its content sits 4 px lower (the border box sticks at the header; the 0.25rem padding is inside it). The collapsed rail is 50 px tall instead of 42 (8 px of block padding); the toggle does not move and the page column is unaffected (`align-items: start`). No new clipping found: the block padding exists to keep the first and last controls' rings inside the clip box, and at 900 px and narrower the rule does not apply. | None |
| R3-3 | INFO | Contract test still exact, not loosened. `bounded` is compared with `toEqual` against one rule with exactly eight declarations, so an added, removed or changed declaration fails. The new line pins `.admin-nav-group a` to `margin-left: -0.5rem` and `padding: 0.3rem 0.5rem`, which ties the 0.75rem to the overhang it is sized for. The scroll-padding guard reviewed in round 2 (R2-D5) is unchanged. | None |
| R3-4 | INFO | Accessibility: no change to tab order, roles or scrolling. Admin scope unchanged (same selector, same band). | None |
| R3-5 | INFO | Round 2 residuals R2-D3 (Firefox Tab stop on the rail) and R2-D4 (desktop scrollbar look and `overscroll-behavior`, owner eyeball on Windows) are unchanged and still open as recorded. | Owner eyeball at the DEV smoke |

## 2. `claude/on-384`, merge commit `c5dd16e1` (parents `b53a9d86`, `dd1afa11`)

| ID | Grade | Finding | Action |
|---|---|---|---|
| R3-6 | INFO | **Resolution kept every test from both sides, unchanged.** `git show --cc` has a single combined hunk, the import block of `tests/player-link-mutations.test.ts`: main's two new import statements and the branch's widened `resolve-names` import plus its two new imports are all present. Checked beyond the hunk: the set of added and removed lines in `dd1afa11..c5dd16e1` for that file is identical to the branch's own change (`4c39faa9..b53a9d86`), and the set in `b53a9d86..c5dd16e1` is identical to main's change (`4c39faa9..dd1afa11`). Test and describe titles: every title from each parent is in the merge, except the two A-01 titles the branch itself renamed ("..., undeclared season"), which is the branch's intended edit; nothing new appears that is in neither parent. | None |
| R3-7 | INFO | `src/lib/ingest/resolve-names.ts` in the merge equals the branch's version (main did not touch it); `dd1afa11..c5dd16e1` outside evidence is exactly the branch's two files (69 and 120 lines, as before the merge). The author reports 206 cases passing on the merged tree (195 + main's 11); I did not run it. Round 1 findings B-1 and B-2 (LOW, recorded for the owner) are unchanged. | None |
