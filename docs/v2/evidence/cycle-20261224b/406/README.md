# ISSUE-406 accessibility residuals: cycle 24 Dec 2026 (b) (c24b), stream 406

Owner instruction 24 Dec 2026 (b), section 10: "Resolve reproducible code defects that remain within scope. Attempt actual
Windows Firefox validation at 390 px where the required tooling is available." Base `5ef8bff7`. Isolated production builds on
streamanator only (private PostgreSQL 16 on 55950, loopback app ports 3825-3839). The stored design stays Classic; production,
shared DEV and `afldb_test` were not contacted.

## 0. Visual Evidence declaration (CLAUDE.md section 15; committed before the code it covers)

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **E1** (c24 follow-up F1) `/admin/player-links/afl-api` link and revoke note textareas: the inline `border: 1px solid var(--border, #ccc)` is dropped, so the Classic field rule (C4e/C4f edge) applies | The 1 px edge of the two note boxes is darker in light and lighter in dark. Size, padding and radius unchanged. The other inline borders F1 listed (`admin/content/*`, `admin/data-editor/*`) were read one by one: every one is a panel, card, fieldset or image frame, not a field, so SC 1.4.11 does not apply and they are not changed | 320, 390, 1440 | the adjudication page of one AFL API player, light and dark (synthetic admin, isolated build) | the other Classic fields |

**Amendment (declared before any E2 or E3 code was drafted; measured with `tools/date-default.cjs`).**

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **E2** staff `type="date"` fields outside a design root join the C4e rule (Classic fill, text and 1 px C4f edge) | 14 staff date fields were left to the browser's own edge, which in Firefox light measures 2.49, 2.25, 2.73 and 2.10:1 on the four Classic surfaces (Chromium 2.99:1 on `--bg-hover`), against 3:1 for SC 1.4.11. `/admin/audit` already had its own rule (C4g) and does not change | 320, 390, 1440 | `/admin/coaches` create panel, `/admin/data-editor` create forms, `/admin/fixtures/2027/new` (the season the page administers), light and dark (synthetic admin, isolated build) | the other Classic fields |
| **E3** (review RA24-01) the same C4e group gets `min-height: 24px` | The 1 px edge had made these single-line fields 2 px shorter (Chromium 21.3 to 19.3 px). They become 24 px high, so no field is smaller than the browser made it and each meets the 24 px target size of SC 2.5.8 by itself. Text areas are taller already and do not change | 320, 390, 1440 | `/admin/login`, the E2 screens | the fields as they were before C4e |

RA24-03 and RA24-04 change no rendering (documentation notes, two test assertions).
