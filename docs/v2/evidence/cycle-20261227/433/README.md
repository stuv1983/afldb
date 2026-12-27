# ISSUE-433: one game with a fault of its own never stops the season (stream register, c1227)

Owner decision, its check against the code and one interpretation to confirm: [OWNER-DECISION.md](OWNER-DECISION.md). No migration, grant or stored row
changed. Continues `../../cycle-20261226/433/README.md`.

| Recorded follow-up (LOW) | Change |
|---|---|
| "The only fault" comments; a game with an unknown status and an unknown venue reported only the status | Every fault of a held game is reported, and the comments say so |
| L-3: `--validate-only` accepted a snapshot dated in the future, which `--apply` refuses | It refuses it too (exit 1, `feed_from_future`) |
| L-4: a raw status could carry a line break or a NUL into the report or the import batch | Provider text is shown with control and direction characters as `\uXXXX`, on every output line and in the stored counts. A NUL, which PostgreSQL cannot store in JSON, no longer fails the settle |
| L-5: no test ran the command to its exit status | The exit status is one function that the command itself uses; it is tested on a real settle for 0, 3 and 1, and that 1 writes nothing |

The operator's text changed with it: "N to hold back for their own record" and `HOLD <id> <code>: <reason>` lines. The table of codes and recoveries in
`docs/deployment.md` is updated. The window tool `afl-api-fixture-window.ts` is not changed: it still stops at any non-zero exit.

**Not covered.** The authentic feeds have the venue "To Be Confirmed" on unconfirmed games only, so the confirmed case is a changed copy of a real
record. The provider's behaviour for one is not known.
