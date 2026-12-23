# ISSUE-406 accessibility and visual residuals: cycle 24 Dec 2026 (c24), Stream A

Owner instruction 24 Dec 2026 section 7: "I approve scoped improvements that make text and focus indicators clearer
without unnecessarily changing the designs." The stored design stays Classic; no design is saved or activated anywhere
shared. Everything below was measured on isolated production builds on streamanator (private PostgreSQL 16 cluster on
55945, database `afldb_v2_a24app_test`, a copy of the seeded and bridged base, rebuild `AFLDB-FINAL-VALIDATION PASSED: 91
checks`), loopback app ports 3810-3819 only. Production, shared DEV and `afldb_test` were not contacted.

## 0. Visual Evidence declaration (CLAUDE.md section 15)

Timing, stated exactly: changes C1 and C2 were drafted in the working tree first; this declaration is committed before
their code commit, before any build of them and before any after-measurement. Later amendments are committed before
the code commit they cover.

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **C1** consent-banner spacer (review RA-11; WCAG 2.2 SC 2.4.11) | Only while the consent banner is unanswered: the page gains empty space at its end equal to the banner's measured height, so the last controls (footer links) can be scrolled above the banner; the root `scroll-padding-bottom` adds the banner height, so a focused control is scrolled clear of it. Nothing changes after the banner is answered, nor for a visitor who has answered. | 320x568, 390x600, 390x800, 1024x800, 1440x800 | Every page's end (footer) with the banner unanswered, Classic and the three designs; Tab and Shift+Tab walks | The page as it is now with the banner answered (the spacer has no paint; the banner is unchanged) |
| **C2** home `.try-chips` strip (declared residual, both engines) | At 640 px and narrower, Tab to a chip in the horizontal chip strip under the home search scrolls the strip so the chip is wholly inside it (it was left 17-83 % clipped). No style change. | 320, 390 | Classic home, Tab and Shift+Tab through the chips | Classic home at 1024/1440, where the chips wrap and nothing is clipped |

Further changes for measured failures are declared as amendments below before their code commit.

**Amendment C3 (declared before any C3 code was drafted).**

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **C3** viewport-edge reveal (declared residuals: the designs' Firefox centre off-screen steps, Footy Record 34, Stats Desk 12, Club Archive 33-34; Classic Firefox desktop `/draft` cards at the viewport bottom) | On keyboard focus only, a focused control left partly past the top or bottom edge of the viewport is scrolled until it is wholly inside it, with the 4 px ring gap. Firefox leaves such a control where it is; Chromium already scrolls it, so Chromium should not change. Controls taller than half the viewport, and controls inside fixed or block-sticky chrome, are left alone. No style change. Classic public pages and the three designs; the admin shell is unchanged. | 390x800, 1024x800, 1440x800 | Footy Record, Stats Desk and Club Archive `/`, `/draft`, `/clubs/footscray` (Shift+Tab and Tab); Classic `/draft` at 1024/1440 | The same steps in Chromium, which already scrolls them into view |

## 1. Before (base `4930000b`)

(pending)
