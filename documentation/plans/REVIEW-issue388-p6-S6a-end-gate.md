<!-- DOC | End-gate review S6a for AFLDB-ISSUE-388 phase P6: code diff and S4v frames, one pass, verdict and fix plan -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->
# AFLDB-ISSUE-388 P6: S6a combined end-gate review (16 Dec 2026)

Reviewer: `afldb-reviewer` (brief 92). Base `1d819a91`, code head `5c526fa7` (on `15662e59`), records head `b91e5273`.
Plan `PLAN-issue388-p6-execution.md` rev 40, sections 3, 5, 6, 8.

## 1. Verdict

**PASS-WITH-MED.** No CRIT, no HIGH. One MED the S4v index missed (S6A-01, Footy Record `/privacy` cookie table).
Plan stage S6a requires no open MED, so S6A-01 is fixed under rule 8.2 with rule 8.3 re-validation before S6b.
All ten declared items are accepted (two with a note).

## 2. Method and limits

- Read from disk: the twelve `page.tsx` diffs in full, the O-1 block of `tests/site-design.test.ts` (1237-1466) and the
  `f5f9b389` diff of it, `stats-desk.css` 3033-3200 (the whole P6 pin family and R1), `sd-p6-parts.tsx`, `sd-p6-match.tsx`,
  `sd-p6-season.tsx`, `identityRead` and its callers, `squashCi` and its callers, the `ph-probe.cjs` diff and driver tail,
  `SearchBox.tsx` 29-95, the Footy Record cookie rules and `Privacy.tsx` markup.
- **Not read in full:** the 61 added presentation modules and the three CSS diffs (about 1,100 lines) were sampled, not read
  line by line. Scope there rests on the static scope tests, the S5a allowlist guard and two greps of mine
  (no `:has()` naming a P6 id in `src/styles/designs/`; name-status list equals the section 3 item 6 allowlist exactly).
  The brief asked for the diff in full; this is a disclosed shortfall, not a finding.
- **Tooling:** I hold no shell. One `afldb-mechanic` produced the read-only git extracts and crop-only frame montages in
  the scratch folder (return quoted in section 7). No repository file was written by it.
- Frames viewed directly, native resolution: 36 route frames (12 routes x 3 designs, 360 dark, top 3,510 px), 8 flagged
  rest frames, 8 scroll-state and probe frames, 1 Classic reference. Rows of the index whose only frame is a known
  capture artefact (navSwap, tab bar, ISSUE-401) were confirmed on the route frames rather than one by one.

## 3. The ten declared items

| # | Item | Verdict | Basis |
|---|---|---|---|
| 1 | F-S4r-01, O-1 (a)/(f) amendment | ACCEPT | No assertion weakened. P5-id pins are still asserted 760-only (`site-design.test.ts:1290`); a P6-only rule may sit only in exactly `(min-width: 761px)`; the wide rung has a positive contract (no width, min-width, max-width or wrap; inset edge; opaque background). (c), (d), (e) still cover every sticky rule including the wide rung. |
| 2 | R1 Stats Desk `15662e59` | ACCEPT | Rule 8.2 scope holds: every selector is rooted at the SD wrapper and names `aflw-match`, `aflw-venues` or `aflw-players`. Release rule specificity 10 against the family's 9, later in source. Frames at 360 and 390, light and dark, mid and max: the player name is pinned and whole, the jumper scrolls away. Rule 8.3: whole SD design re-captured, Classic E1 in full, SC-1. O-1 (i) and the v04-1 case assert the new rules exactly. |
| 3 | `5c526fa7` `identityRead` | ACCEPT | The asserted expression is unchanged (`found && wholly && hitInside` at each stop, `sticky` where the region overflows). Reading `th[scope=row]` is stricter where it differs: an unpinned row header that scrolls out now fails. Tables with no row header (SD scoring progression) read `cells[0]` as before. |
| 4 | CA and SD identity column first | ACCEPT | Ladder: club then `#` with `abbr title="Ladder position"`; CA team sheet: player then `#`. Every column is kept, parity is by (table, row, column) so meaning is checked independent of order, and the row header leads, which is better for assistive technology than Classic's. |
| 5 | Case-blind text compare | ACCEPT-WITH-NOTE | `squashCi` lowercases and strips whitespace, then compares the whole string, so a changed, added or dropped word still fails. It can hide a case-only difference and a lost space. Both are caught by the vitest parity suite, which compares `textOf` without lowercasing. Note only. |
| 6 | F-S4b2-01, F-S4b2-03 carries | ACCEPT | The `/_not-found` v1 difference is per-build webpack entry ids; v2 is the right measure. The computed-style carry is sound while Classic HTML is byte-equal and every design selector is wrapper-scoped, both re-measured at each head. |
| 7 | ph-probe change (F-S4a-05) | ACCEPT-WITH-NOTE | Fails closed: an unpainted field gets `pixel.verdict FAIL` and an error; a moved field fails the pixel verdict; both negative controls fail. Notes (INFO): `V.shown` returns true when `checkVisibility` is absent (not the case in the pinned Chromium); a field hidden by `display: none` is never tagged, so only the field count would show it. Keep the 80/64/64 filter counts as an expected value in the run record. |
| 8 | C-001 / P6-R-01 | ACCEPT | Exactly two deleted lines in `src/app` (the two signatures made `async`). The condition is the owner's and is measured as SC-1 at every build. |
| 9a | F-S4v-e5-01/-02 MED to LOW | CONFIRM LOW | Viewed SD `/aflw/players` and `/aflw/match-search` at 1440: the table is cut at MARKS and at VENUE inside its scroll region, identity pinned. Plan E9 fixes this as LOW. Note for the readiness packet: on the players table nothing but the sort chips tells a desktop reader that TACKLES and PREM exist. |
| 9b, 9c | Placeholder cut, FR MED and CA HIGH to INFO | CONFIRM INFO | Viewed `before__club-archive___aflw__834__light.png`: "Search AFLW players and cl" with about 350 px spare. That is the typewriter (`SearchBox.tsx:78-95`, 40 ms per character), shared with Classic. Live 360 frames in FR, SD and CA show the whole string; the probe pins the widest string and passes. |
| 10 | Lower-stakes declarations | NOTE | navSwap artefact confirmed on every FR and CA narrow route frame, closed first paint proven separately (GAP-01). Sheet scales, top-700 crops, worker-direct review and the six-in-flight fan-out are recorded deviations; coverage was re-derived by script. No objection. |

## 4. Finding S6A-01 (MED): Footy Record `/privacy` cookie table does not wrap below 1000 px

**Failure.** Footy Record, `/privacy`, any width under 1000 px. The Purpose cell of each cookie row is one unwrapped line
several hundred pixels long. At 360 the window beside the pinned cookie name is about 180 px: at mid scroll the frame
shows `om number. Not derived from y` with no column head in view and the other two rows blank
(`privacy__360x780__dark__cookies-mid.png`). Classic wraps the same prose over eight lines at 390; Stats Desk and Club
Archive wrap it. The text is reachable, so nothing is lost, but the consent disclosure is not practically readable on a
phone, and plan E9 says notes wrap.

**Cause.** `footy-record.css:1213-1215` sets `min-width: max-content` on every `.ds-table`. The P6 rule
`.ds-p6-cookies .ds-table td { white-space: normal; min-width: 11rem }` (its comment says "its prose cells wrap") cannot
take effect while the table itself is held at max-content. The `.ds-fr-fit` release applies only from 1000 px.

**Fix plan (rule 8.2, design CSS only; the orchestrator applies it).**
1. `src/styles/designs/footy-record.css`, next to the cookie rules: one rule
   `<FR wrapper> .ds-page.ds-p6-page .ds-p6-cookies .ds-table { min-width: 0; }`. The cells then wrap at their existing
   11rem floor; the table stays wider than a 360 region and keeps scrolling with the name pinned.
2. `tests/site-design.test.ts`, the FR fit CSS cases: assert that rule exists, is unconditional, and that the cookie `td`
   rule still declares `white-space: normal`. Check first that no existing FR case pins "max-content is released only
   under `.ds-fr-fit`" in a way this rule trips (the P5 board release at `footy-record.css:2847` is the precedent).

**Risk.** Narrow: the selector reaches only the `privacy` page. The cookie table gets taller; the pinned cell's
`max-width: 9rem` already wraps.

**Acceptance.** Focused vitest green; then rule 8.3: Classic E1 in full and SC-1 (a `src/` change), FR `pw-live-p6` in
full, and the FR `privacy` frames at 360, 390, 760 re-viewed with the Purpose cell on several lines and the row identity
still pinned at mid and max.

## 5. General gate

- **Classic change:** none found. Every page branch sits after the last `notFound`/`redirectPastEnd` and before the
  untouched Classic return; no deleted line other than the two signatures.
- **Allowlist:** 12 pages M, 61 files A under the two permitted folders, 3 CSS M, coverage M. Nothing else in `src`.
- **Data meaning:** no NULL-to-zero coercion seen in the sampled modules; nullable ladder rank prints Classic's dash;
  the scorer cell uses the not-recorded glyph only where the match names scorers.
- **`:has()` with a P6 id:** none.

## 6. Notes that create no work (LOW and INFO)

- CA `/aflw` vault at 360: a long pairing pushes the score onto its own line (cosmetic).
- SD venues Seasons wrap breaks inside `2022 (Season 7)` (already F-S4v-sd-r1-v37-1).
- SD Compare tray on AFLW pages (already F-S4v-gap01-sd-01); readiness packet item.

## 7. Sub-agent return (afldb-mechanic, verbatim summary)

"S6a retrieval complete: git diff extracts, frame listings and 49 crop-only montages written to scratch; no repository
writes; all sources resolved, one substitution." Substitution: `aflw-season-7-season-seven` for `aflw-season-7`. raw-r1
used for SD `aflw-match-2017-gf`, `aflw-players`, `aflw-venues`, `aflw-match-post-2021`. Deleted lines in `src/app`: 2.
Scratch: `C:/Users/stuar/AppData/Local/Temp/claude/s/139365383216/scratchpad/s6a-reviewer/`.
