# AFLDB-ISSUE-388 reference designs (exported 8 Dec 2026)

Reference for the Visual Evidence Mandate (plan `issues/open/AFLDB-ISSUE-388.md` section 5.3; finding
R3-388-05). Light only; no dark or 834 px board exists.

## Provenance

- Source: owner's design canvas "AFLDB UI directions: Footy Record, Stats Desk, Club Archive",
  <https://claude.ai/artifact/FWvXisAJRUc85LaboHttxn> (artifact `758d7fd9-68f6-4ab9-8d0b-e861ca564287`,
  version `1796715959-1ebc`), owner-only.
- Exported with the artifact tools' file read; every file in `boards/` matches the SHA-256 the artifact
  server listed for that version.
- Only the canvas project's own files were exported. The canvas runtime (`support.js`, the artifact type's
  files) was not exported.

## Contents

- `boards/`: the 16 board sources (`*.dc.html`) and `canvas.json` (board sizes, titles, order, notes),
  byte-identical to the canvas. **Authoritative.**
- `png/`: one image per board, rendered 8 Dec 2026 by headless Chromium 1234 (Playwright 1.62.1) at the
  board's canvas width and height, JavaScript disabled, Google Fonts loaded. These are **static template
  renders**: without the canvas runtime, data bindings show as `{{ ... }}` placeholders, repeated rows
  appear once, and interactive defaults are not applied (for example the Footy Record 390 px menu renders
  open). Use them for layout, type and colour; use `boards/` and `SPEC.md` for content and states.
- `SPEC.md`: written specification of the three designs and the shared rules.
- `SHA256SUMS`: hashes of `boards/` and `png/` (not of itself, this README or `SPEC.md`).

## Board-to-route map (P1.0 completes it with named instances and states)

| Board | Width | Route | State shown |
|---|---|---|---|
| `Main.dc.html` | 1440 | (none) | Comparison and recommendation |
| `fr-home`, `sd-home`, `ca-home` | 1440 | `/` | Default, search box empty |
| `fr-home-m`, `sd-home-m`, `ca-home-m` | 390 | `/` | Mobile; Footy Record shows its menu |
| `fr-profile`, `sd-profile`, `ca-profile` | 1440 | `/players/[slug]` (Martin Leslie) | Season-by-season table with not-recorded cells |
| `fr-profile-m`, `sd-profile-m`, `ca-profile-m` | 390 | `/players/[slug]` (Martin Leslie) | Mobile season table (per-design phone pattern, SPEC.md section 1) |
| `fr-draft`, `sd-draft`, `ca-draft` | 1440 | `/draft/1986` (National Draft) | Draft table, Brisbane Bears pick 1 |

Every other route and state, every 834 px frame and every dark frame has no board: per plan section 5.3 it is
"no reference; composed from the design's primitives; owner eyeball at phase exit".

## Verify

From this folder: `sha256sum -c SHA256SUMS`.
