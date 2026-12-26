# ISSUE-429: follow-ups of review rev-429 (stream register, c1227)

Owner decision and its check against the code: [OWNER-DECISION.md](OWNER-DECISION.md). No linking rule changed.

| Follow-up | Change |
|---|---|
| L-2: the administrator's warning named the result but not the other meeting | It now names both. The other meeting is given by round, date and provider id, in Admin > Fixtures diagnostics and on the fixture's page. If it is an administrator's own entry, the text says: "If it was entered by mistake, void it: AFLDB then checks this fixture again without it." |
| Comments that said a reschedule does not change the home side | Corrected in `src/lib/fixtures/played.ts` and `tests/public-fixtures.test.ts`: it rarely does, and known limit 2 is where it fails |

When several other meetings could be meant, one is named: a fixture before a result. Voiding it may then leave another, which the
next check names. The public pages do not show any of this.

**Visual (CLAUDE.md section 15).** One more sentence inside the existing notice on `/admin/fixtures/[season]/[fixtureKey]` and in the
diagnostics list on `/admin/fixtures/[season]`, 390 and 1440 px. `VISUAL: UNVERIFIED`: no signed-in page was opened.
