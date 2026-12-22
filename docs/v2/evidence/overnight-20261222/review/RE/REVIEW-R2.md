# Stream RE round 2: review of the ISSUE-419 review fixes

Subject: `claude/on-419` at `479731f2db8bc18172460286ccdebeb73683a709`; fixes isolated with
`git diff d66816f7 479731f2` (5 files, +225 -22: `b66fb52b`, `763e2947`, `479731f2`). Main-side content of the merge
`d66816f7` was not reviewed.

Method: static read of that diff, the three birth-date writers' lock order, and two of Stream E's `ui-legacy`
screenshots. I ran no tests, builds or database commands; test results quoted are Stream E's.

## Verdict: MERGE

No CRIT, HIGH or MED introduced. Round-1 MED-1 stays open by design (pre-existing, to be tracked separately).
New in this round: LOW 1, INFO 4.

## Round-1 findings

| Finding | Status | Basis |
|---|---|---|
| MED-1 acceptances lost on promotion | OPEN, recorded, not a code change here | Stream E added the production caution to `LEDGER-PROPOSAL.md` and `OWNER-PRECHECKS.md`; the coordinator still has to open the issue |
| LOW-1 token omitted the stored date | CLOSED | `player-discrepancies.ts:115-121` token now covers `details`, `p.dob`, `p.dob_confidence` and every evidence row with its is-stored flag; one constant is used by the read model (`:498`) and the mutation (`:640`) |
| LOW-2 backlog audit is post-commit | OPEN, accepted as owner question Q4 | unchanged, as agreed |
| LOW-3 no lock timeout | CLOSED | `:680-684` sets both timeouts transaction-locally as the first statement; `:686-688` maps 55P03 and 57014 |
| LOW-4 form offered with no assertion | CLOSED | page `:355`, `:365-376`; server refusal `:619-633` |
| INFO-1 stale test file name in comment | CLOSED | `:69` |
| Other round-1 INFO | OPEN, unchanged | raw error text, 100-row cap, pre-check timeouts, role logins in the UI run |

## The specific points asked

1. **Token covers what the row displays and is identical on both sides: yes, with one gap noted as R2-I1.**
   - Both sides interpolate `DOB_EVIDENCE_TOKEN_SQL` with the same `d`/`p` aliases and the same `LEFT JOIN players`.
   - Displayed but not in the token: `dob_disputed`, player name and slug. None is evidence for the decision.

2. **Recomputed after both locks, in a safe order: yes.**
   - Order is issue `FOR UPDATE`, player `FOR UPDATE`, token read, then writes (`:619-640`).
   - The canonical stage and both legacy passes lock open issue rows first and update players afterwards for the D5
     recompute, the same order.
   - One opposite-order path exists: the canonical stage's NULL-only date fill updates `players` before it locks
     issues (`enrich_birth_dates_afltables.py:438-449`, then `:461`). It only touches players with no stored date.
     A deadlock there aborts one side cleanly; see R2-I2.
   - `player_birth_evidence` rows are not locked, so an evidence insert committing between the token read and the
     commit is not caught. The window is milliseconds and the stored date itself is locked.

3. **Timeouts and error mapping cannot report success or leave a partial write: correct.**
   - `set_config(..., true)` is the first statement inside `begin`, so both limits are transaction-local.
   - Any error thrown inside `begin` rolls the transaction back before the `catch` runs, and the `catch` only ever
     returns `ok: false`. A failure at COMMIT also rejects, so success is never reported for an uncommitted write.
   - The Server Actions write the activity audit only after `ok: true`, so a timed-out acceptance leaves no audit row.

4. **LOW-4 server-side count handles every legacy shape: yes.**
   - It counts array elements under each key of `details.disputed_by`, guarded by `jsonb_typeof` at both levels.
   - `details` NULL, no `disputed_by`, a non-object `disputed_by`, a non-array value and an empty array all give 0
     and are refused. Legacy `club_list` / `register` shapes have no `disputed_by`, so they give 0.
   - The expression is the same one the page uses to list assertions, so form and refusal agree.

5. **The race and held-lock tests use two real sessions: yes.**
   - Race (`dob-enrichment-issues.test.ts`): a second connection updates `players.dob` and holds the row inside an
     open transaction while `accept()` runs on the import-role connection. The acceptance must block on the player
     lock, then refuse as stale. Without the player lock or without the date in the token, it would succeed and the
     test would fail.
   - Held lock: a second connection holds the issue row `FOR UPDATE`; the real `acceptBirthDateDiscrepancy` on its
     own connection returns the busy message after at least 4.5 s, and the state is asserted unchanged.
   - Not covered by integration: the backlog path's timeout (same wrapper; covered DB-free with a fake transaction).

6. **390 px: confirmed as R2-L1.** `07-legacy-no-assertion-390-view.png` shows the table scrolling sideways inside
   its wrapper, with the decision text, the no-assertion note and the reason box clipped at the right edge.

## New findings

### R2-L1 (LOW): at 390 px the decision row needs a sideways scroll

- Where: `page.tsx:349-377` (the full-width decision row sits inside the wide table).
- The Accept button is reachable, but the proposed-resolution text and the note are cut off until scrolled.
- Pre-existing layout, first captured at this width now. Admin-only page; does not block.
- Fix: render the decision block outside the table, or give it `position: sticky; left: 0; max-width: 100vw`.

### INFO

- **R2-I1.** The token joins fields with `concat_ws`, which skips NULLs, and uses `,` / `;` separators that can
  occur in `notes`. Two different evidence sets could in theory produce the same string. This is a staleness check
  for super admins, not a security boundary. It also assumes both roles render dates with the same `DateStyle`;
  the integration test compares a read-model token with the import-role recomputation and passes.
- **R2-I2.** A deadlock (40P01) on the opposite-order path above is reported with the generic raw-error wording.
  Adding `40P01` to the busy mapping at `player-discrepancies.ts:688` would make it retryable text.
- **R2-I3.** A no-assertion open row can now only be closed by a birth-date run or by SQL. The pre-check script counts
  resolved legacy rows but not open rows with zero assertions; adding that count would tell the owner how many exist
  on production before the first run.
- **R2-I4.** The full per-file integration run was on `763e2947`; `479731f2` changes one parameter type only, and
  typecheck, lint gate, DB-free and release-gates were re-run on it (Stream E's figures: 444/0/0 and 87/0/0).
