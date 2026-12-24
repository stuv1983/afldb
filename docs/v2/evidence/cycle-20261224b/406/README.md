# ISSUE-406 accessibility residuals: cycle 24 Dec 2026 (b) (c24b), stream 406

Owner instruction 24 Dec 2026 (b), section 10: "Resolve reproducible code defects that remain within scope. Attempt actual
Windows Firefox validation at 390 px where the required tooling is available." Base `5ef8bff7`. Isolated production builds on
streamanator only (private PostgreSQL 16 on 55950, loopback app ports 3825-3839). The stored design stays Classic; production,
shared DEV and `afldb_test` were not contacted.

## 0. Visual Evidence declaration (CLAUDE.md section 15; committed before the code it covers)

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **E1** (c24 follow-up F1) `/admin/player-links/afl-api` link and revoke note textareas: the inline `border: 1px solid var(--border, #ccc)` is dropped, so the Classic field rule (C4e/C4f edge) applies | The 1 px edge of the two note boxes is darker in light and lighter in dark. Size, padding and radius unchanged. The other inline borders F1 listed (`admin/content/*`, `admin/data-editor/*`) were read one by one: every one is a panel, card, fieldset or image frame, not a field, so SC 1.4.11 does not apply and they are not changed | 320, 390, 1440 | the adjudication page of one AFL API player, light and dark (synthetic admin, isolated build) | the other Classic fields |

RA24-01, RA24-03 and RA24-04 change no rendering (a comment, two documentation corrections, two test assertions).
