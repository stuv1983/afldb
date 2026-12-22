# AFLDB-ISSUE-406 admin residual: sticky admin rail keeps keyboard focus in view (overnight 22-23 Dec 2026, Stream F)

Branch `claude/on-406-admin` from `origin/main` `84662707` (coordinator decision, 23 Dec). The runtime tree of
`84662707` is identical to `4c39faa9`, where the defect was measured: `git diff --stat 4c39faa9 84662707` changes only
files under `docs/` plus `issues.md`, `IssuesIndex.md` and `CHANGELOG.md`.

## 1. Declaration (Visual Evidence Mandate; written and committed BEFORE the change)

**Change.** One rule in `src/styles/globals.css`, scoped to the admin rail and to the widths where it is sticky:

```css
@media (min-width: 641px) {
  .admin-nav { max-height: calc(100vh - var(--header-h)); overflow-y: auto; overscroll-behavior: contain; }
}
```

**Why.** At 1440x800 the sticky `.admin-nav` (`top: var(--header-h)`) is 1,127 px tall, so its lower links take focus
wholly below the viewport (41 off-screen-focus steps per engine over 8 admin routes), and in Firefox, Shift+Tab near the
end of a page lands on its upper links under the sticky `.site-header` (6 wholly and 4 partly covered steps). Measured
on a loopback build of `4c39faa9`; an injected copy of the rule removed both (evidence in the return directory, carried
here in section 3).

**Target viewports.** 390x800, 1024x800, 1440x800. At 390 the rail is `position: static` (the 640 px band), so the
rule must not apply there and 390 is captured to show nothing changed.

**Affected screens.** Every page rendered by `src/app/admin/layout.tsx` for a signed-in staff user (the only place
`.admin-shell` / `.admin-nav` render). Measured and captured: `/admin`, `/admin/settings`, `/admin/player-links`,
`/admin/audit`, `/admin/data-editor`, `/admin/fixtures`, `/admin/nl-search`, `/admin/admins`. Not affected: the login,
invite and change-password screens (rendered without the rail).

**States.** Keyboard Tab (forward) and Shift+Tab (reverse) walks from the top of each page, up to 90 steps; captures at
the top of the rail (first links: the collapse toggle, Dashboard) and at the bottom of the rail (Database health ...
Sign out), as shipped and with the rule; the collapsed rail (toggle) must keep its current look.

**Public pages and every public design are untouched.**
1. Selector check (contract test in `tests/site-design.test.ts`): the new declarations exist in exactly one rule, whose
   selector is `.admin-nav` inside `@media (min-width: 641px)`; every `globals.css` selector that mentions `admin-nav`
   is an `.admin-*` selector; no design stylesheet (`frame`, `footy-record`, `stats-desk`, `club-archive`), `themes.css`
   or `layouts.css` mentions it; and the class `admin-nav` is rendered only by `src/app/admin/`.
2. Capture: one public page (`/players`) at 390, 1024 and 1440 in Chromium and Firefox, before and after, compared
   byte for byte.

**Pass/fail.** Pass if, after the change: off-screen-focus steps on the rail = 0 and header-covered steps = 0 at 1024
and 1440 in both engines; 390 results unchanged; the public captures identical; the focused rail link and its full
focus ring visible in the bottom-of-rail captures; the collapsed rail unchanged. Any failure is recorded as such, never
described as passing.
