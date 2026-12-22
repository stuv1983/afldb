# CAND-M review RF, finding A-1 (LOW): a press on the suggestions list's scrollbar closed it. Fix and browser evidence

Fix commit `c3a507c3f353c98c40ec90e952d6d52f68d5b654` on `claude/on-407` (after `517777af`). Host `streamanator`, Node
v22.23.2, isolated loopback Classic builds against the private seeded cluster (see `../README.md`). Nothing touched shared
DEV or production.

## The change

`src/components/SearchBox.tsx`: the `<ul role="listbox">` gets `onMouseDown={(event) => event.preventDefault()}`. The
list scrolls past its 20rem cap; a press on its own scrollbar targets the `<ul>`, not an option, so the press blurred the
field and the ISSUE-407 focus-out close shut the list mid-drag. Each option's own `onMouseDown` still runs first and
navigates. Contract test `tests/site-settings.test.ts` "a press anywhere in the scrolling list, its scrollbar included,
keeps focus in the field": on the `517777af` source 1 failed, 56 passed (exit 1, `logs/unit-407-a1-before.txt`).

## Measurement (`tools/f-probe.cjs.txt --mode scrollbar`, driver `tools/run-sb.sh.txt`)

Classic `/search`, 1440x800 and 390x800, type "Smith" into the field: 8 suggestions, list `scrollHeight` 361 px (1440;
501 px at 390) over a `clientHeight` of 318 px, so it overflows the cap. Before = `cand-classic-v2` (`517777af` for
SearchBox), after = `cand-classic` (`c3a507c3`). Chromium 151 and Firefox 153.

1. **Real scrollbar press and drag** (Chromium only, scrollbars enabled by dropping Playwright's `--hide-scrollbars`):
   press on the 15 px scrollbar (hit target `ul[role=listbox]`), drag 60 px down, release.
2. **Press on the list itself** (both engines): a real mouse press (down, 120 ms, up) at a point whose hit target is the
   `<ul>` (its 1 px border), as a scrollbar press's target is. This is the case headless Firefox can reproduce: it draws
   0 px overlay scrollbars under every pref tried (`ui.useOverlayScrollbars`, `widget.gtk.overlay-scrollbars.enabled`,
   `widget.non-native-theme.scrollbar.style`, `layout.testing.overlay-scrollbars.always-visible`), and streamanator has
   no X display for a headed run. So a real Firefox scrollbar press was **not** measured.
3. Then click the first option and record the URL.

| Case | Engine | Before | After |
|---|---|---|---|
| Scrollbar press and drag | Chromium 1440, 390 | list open, focus in field, `scrollTop` 43 / 105 | identical |
| Press on the `<ul>` itself | Chromium 1440, 390 | **list closed, focus left the field** | list open, focus in field, `aria-expanded="true"` |
| Press on the `<ul>` itself | Firefox 1440, 390 | **list closed, focus left the field** | list open, focus in field, `aria-expanded="true"` |
| Option click | both engines, both widths | navigates to `/players/rohan-smith-11297` | identical |

Chromium does not move focus on a scrollbar press, so the scrollbar drag kept the list open even before the change: in
Chromium the defect did not reproduce through the scrollbar itself. A press whose target is the list element closed the
list in both engines before the change and keeps it open after; that is the path a scrollbar press takes in an engine that
dispatches it to the element and moves focus (the review's Firefox case).

Screenshots (viewed): `shots/a1.png` (contact sheet, before | after) and the individual captures.

## Tests (streamanator, Node v22.23.2, source = `c3a507c3` tree, file hashes checked against the branch)

| Command | Passed | Failed | Skipped | Exit | Log |
|---|---|---|---|---|---|
| `npx vitest run tests/site-settings.test.ts` on the `517777af` source with the new test | 56 | 1 | 0 | 1 | `logs/unit-407-a1-before.txt` |
| `npx vitest run tests/site-settings.test.ts tests/site-design.test.ts` | 546 | 0 | 0 | 0 | `logs/rel-407-a1.txt` |
| `npm run typecheck` (under `heavy.sh`) | - | - | - | 0 | `logs/typecheck-t407-r.txt` |
| `npm run lint:gate` (under `heavy.sh`; ratchet 338 in 43, at baseline) | - | - | - | 0 | `logs/lintgate-t407-r.txt` |

## Files

`results/` (raw probe JSON, `sbbefore-*`, `sbafter-*`), `shots/`, `logs/`, `tools/` (as run, `.txt`).
