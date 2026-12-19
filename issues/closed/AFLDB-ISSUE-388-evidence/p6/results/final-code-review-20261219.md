# ISSUE-388 P6 final code review, 19 Dec 2026 (afldb-reviewer)

Scope: code change set cfd27c9b..2fc16876 on `claude/issue-388-p6` (82694f32 RA-02 tests, 8a13132d RA-01 covers, 759caedd F-002,
three readiness flips). Read-only review of the files at head and their surrounding code.

Method limit: no commands were available, so no `git diff` was read. The files at head were reviewed, not the diff itself.
"Selectors unchanged" (CSS) and "no assertion weakened" (tests) were judged from the head files, the R-3 selector pin and the
Stats Desk C1 rule, not from a line-by-line comparison with cfd27c9b. No test, build or browser run was made by this review.

## Verdict

No CRIT, HIGH or MED finding. Four LOW and three INFO. Nothing here blocks the change set.

## Findings

### F-001 LOW: a tall fixed panel is treated as a top bar, so the page scrolls the wrong way
`src/components/site-design/primitives/PinnedFocusReveal.tsx:47-48` and `:76-80`.
`fixedBarDelta` picks the direction from `bar.top >= viewportHeight / 2`. The Stats Desk More panel (`.ds-sd-more`,
`stats-desk.css:983-993`) is fixed, non-modal, and up to `100dvh - tab bar - 3rem` tall, so its top is usually above the middle.
Scenario: Stats Desk at 760px or narrower, More open, Shift+Tab back past the tab bar into a footer or page link behind the panel.
`elementFromPoint` returns the panel, which does not contain the target, and the upper-bar branch scrolls the page up by
`bar.bottom - box.top + 4` (up to most of a viewport). The link ends under the fixed tab bar and is not checked again.
Before this change the link was hidden too, so focus visibility is not worse; the new behaviour is a page jump that reveals nothing.
One shot per focus, no loop. Optional fix: return 0 when the bar is taller than half the viewport
(`bar.bottom - bar.top > viewportHeight / 2`), with one `fixedBarDelta` case for it.

### F-002 LOW: "a pointer press is never moved" does not hold for text fields
`PinnedFocusReveal.tsx:98` (and the doc comment at `:88-89`).
Browsers match `:focus-visible` on a text input, textarea or contenteditable for a pointer press too. Scenario: a text field whose
centre lies under the Stats Desk tab bar (or the consent banner) while its top is visible; a tap on the visible part scrolls the page
by a few pixels under the pointer. Links and buttons are not affected (the click sample in `f002-summary-20261219.md` covered links
only). Harmless in practice (the field becomes visible), but the comment and the test name overstate the guarantee. Optional: note
the exception in the comment, or skip targets matching `input, textarea, select, [contenteditable]` for the fixed-bar step.

### F-003 LOW: `matches(':focus-visible')` throws where the selector is unsupported
`PinnedFocusReveal.tsx:98`. On Safari before 15.4 (and other engines without `:focus-visible`) `Element.matches` throws a
SyntaxError for an unknown pseudo-class, so every `focusin` inside `.ds-root` logs an uncaught error. Nothing else breaks (the
handler does nothing more), and no reveal happens. Optional fix: wrap the `matches` call in try/catch and return on error.
The repository's browser support floor was not checked; if it is 15.4 or later this is moot.

### F-004 LOW: the DOM half of the fixed-bar step has no unit test
`tests/site-design.test.ts:3778-3784, 3843-3857`. `fixedBarDelta` is tested as arithmetic and `revealPinnedFocus` with fakes, but
`revealPastFixedBars` (the `elementFromPoint` walk, `bar.contains(target)`, the null hit) is covered only by a source-string match
at `:3855`. A regression there (for example dropping `bar.contains(target)`, which would scroll the page on every focus inside the
More panel) would pass the unit suite. The browser evidence in `f002-summary-20261219.md` was taken with the injected v2 script,
not this component. Optional: one fake-DOM case each for a hit inside the bar that contains the target, a null hit, and a covering
bar.

### F-005 INFO: stale wording after the flips
- `src/lib/site-design-names.ts:32-33`: "the three new designs stay false until their own P6 flip".
- `src/lib/site-design-coverage.ts:21-22`: "readiness is unchanged (no design is ready)".
- `tools/build/resolve-site-design.ts:85`: the refusal names `src/lib/site-settings.ts`; the constant lives in
  `src/lib/site-design-names.ts` (older than this change set, and unreachable for the real designs now).

### F-006 INFO: operational consequence of the flips (by design)
After this code is deployed, a super admin can save a non-Classic selection. The next building `sync-dev.ps1` run then resolves it
from the database and stops with exit 48 unless `-AcceptSiteDesign` names it; `release.mjs promote` likewise needs
`--accept-site-design`. That is the intended gate, but a saved non-Classic selection now blocks routine DEV deploys until it is
accepted or restored.

### F-007 INFO: Classic builds carry the component's code
`SiteFrame` is imported by the root layout, so the hook's code ships in the layout client chunk of a Classic build as well. It is
never mounted there. Already declared in the component comment (DECL-01).

## What was checked and found sound

1. PinnedFocusReveal
   - `pinnedBandEnd`: sorted, contiguous from the region start, 1px tolerance; a pinned second column (rank first) is not counted
     until it is stuck, which is correct because it covers nothing before then.
   - `pinnedFocusDelta`: back-scroll under the band, forward past the right edge, a wide box keeps its start, never negative for
     the right edge. A back-scroll past 0 is clamped by the browser.
   - `revealPinnedFocus`: returns for a region that fits, a target outside a cell, a cell outside the region, and a pinned cell.
     `start` uses the border inner edge, which is where `left: 0` sticks. No design rule pins a cell with `top` or `bottom`
     (grep of `src/styles/designs`), so `isSticky(cell)` does not exclude head cells wholesale.
   - `revealPastFixedBars`: null hit, hit inside the target, no fixed ancestor (a sticky cell) and a bar that contains the target
     (tab bar, More panel, anything in an overlay) all return without scrolling. Clamped coordinates cannot be out of range.
   - Timing: one `focusin` listener, one pending frame, re-checked against `document.activeElement`; a detached target cannot throw.
     Neither scroll fires `focusin`, so no loop. No `scroll-behavior: smooth` and no `preventScroll` in `src`.
   - Scope: mounted once, in the design branch only; `SiteFrame` is rendered only for a non-Classic effective design
     (`src/app/layout.tsx:210-246`); the staff branch does not mount it; the effect cleanup removes the listener on a client
     navigation to a staff path; the handler also requires `.ds-root`. Renders null on server and client.
2. Readiness flips
   - Consumers: `actions.ts:170` (gate after `requireCapability` and `isSiteDesign`), `SiteDesignSettings.tsx:104` (disable and
     label only), `resolve-site-design.ts:102` (default readiness). `deploy/release.mjs` and `deploy/sync-dev.ps1` do not read the
     constant.
   - No stored selection changes, `DEFAULT_SITE_DESIGN` stays `classic`, an absent row still resolves `classic`, and a build with a
     Classic selection still writes `{design: classic, source: db}`.
   - Gates unchanged: `sync-dev.ps1` exit 48 without `-AcceptSiteDesign`, `promote` needs `--accept-site-design`, `env-unready`
     still refused. No ungated build path was found in `deploy/` or `package.json`.
3. RA-02 tests
   - Unready refusal (action and resolver, stored and env, single and double encoded), invalid and absent design refusal, ready
     design saved only after the capability check, no revalidation, Classic default, and the exact readiness map
     (`site-design.test.ts:512`, `site-settings.test.ts:319-326`) are all still asserted. No vacuous case found.
   - The `vi.mock('@/lib/site-settings')` keeps every other export real, replaces only the readiness object, and resets it in
     `beforeEach`; the key-set case pins the fixture to the real designs. `actions.ts` imports the constant from the mocked module,
     so the mock is effective, and an import moved to `site-design-names` would make the refusal case fail (it would not pass
     silently). The preview cases after it run with only Classic ready, which is the harder case.
4. CSS
   - Club Archive: `.ds-table-scroll` covers and base use `--bg-raised`, `.table-wrap` use `--bg`; Footy Record uses `--bg` for
     both. Same construction as the Stats Desk C1 rule (`stats-desk.css:2922-2930`): two solid `local` covers of
     `calc(0.5rem + 2px)`, two `scroll` shades of `0.5rem` at 1px. All selectors start with the design root and need
     `.ds-page[data-ds-page]`; R-3 (`site-design.test.ts:3652-3683`) pins the selector list and the layer shapes.
