# AFLDB-ISSUE-409: DEV lacks the ISSUE-333 O1 2026 coach assignments: evidence for the owner's choice (cycle 24 Dec 2026, stream O)

**Nothing was written to DEV.** The reviewed O1 ceremony, `tools/v2/issue333-coach-assignments-production.py`, was run
**unchanged** in its `--rehearsal` mode. It ran through the committed 4 Nov scenario driver,
`docs/v2/evidence/issue333-o2-20261104/scripts/scn.sh i333_happy`, together with its `rehearsal_helper.py` and
`coach-figures.mts`.

The target was `afldb_v2_o409dev_test`, a second private restore of the 23 Dec DEV backup
(`afldb_dev-20261223T155409Z.dump`; SHA-256 checked; `pg_restore` exit 0, 87 s, no stderr; privileges rc 0). It sits on
stream O's cluster on `127.0.0.1:55975`, from a clean git checkout of `main` `4930000b` (`git status --porcelain` empty).
The ceremony used the pinned `core.tar` (`9a989fdc…4db080`, checked). The question it answers: what would DEV hold after
O1, on DEV's own data?

## 1. Result

The scenario ran on 24 Dec 08:29–08:31 AEDT under `heavy.sh O:o409-happy`, rc 0. Every check passed
([`results/i333-happy-on-dev-copy.txt`](results/i333-happy-on-dev-copy.txt)):

| Step | Outcome |
|---|---|
| `plan --rehearsal` | exit 0: "436 new assignments over 218 matches; … batches appended since backup 0" (read-only session) |
| `apply --rehearsal` | exit 0, `OUTCOME COMMITTED_VERIFIED`. The writer reported `inserted 436`, committed, and made one `import_batches` row |
| `state` | exit 0, `PLANNED RESULT PRESENT` |
| Preserved digests | unchanged: `match_coaches` outside 2026, `coaches`, earlier `import_batches`, `import_rejections`, `data_issues` |
| Counts | `match_coaches` 2026: 0 → 436. Sides without a coach: 436 → 0. Later batches: 104 → 105 (+1) |
| Application figures (`coach-figures.mts`, app role) | Josh Carr (243): 0 → **23** games, 7-0-16, Port Adelaide. Josh Fraser (293): 0 → **16** games, 12-1-3, Carlton |
| Second apply of the same plan | exit 1, `REFUSED_BEFORE_MUTATION` ("0 new … matches 0 of 218"); wrote nothing |

The result on DEV's own data equals the production figures recorded under 404/H (Carr 23, Fraser 16 = 14 home-and-away
plus WF and EF) and AFL Tables. The reviewed writer and its guards therefore work unchanged on DEV's data. A DEV run
would add exactly these 436 rows and one batch row.

## 2. What each option needs (owner choice; nothing decided here)

| Option | What it takes | Effect on DEV | Risk |
|---|---|---|---|
| **(a) Run O1 on DEV** | See the reading below: a DEV target, a fresh DEV backup with machine-assembled restore evidence, and an owner `approval.json` pinned to the plan digest. Otherwise a small reviewed DEV variant with tests | The §1 result: 436 rows added, 1 `import_batches` row, nothing changed or deleted | Low. The writer is narrow and additive, and it refuses on drift |
| (b) Refresh DEV from a production backup | A production backup restored onto DEV. That is production contact, and it replaces all DEV data | Matches production everywhere, not only these 436 rows | High. Wipes DEV-only state, such as the 7 Dec gary_stevens decision and DEV's test fixtures and accounts. Production's ledger is behind DEV's 120, because migrations 119 and 120 reach production only with a later release. So DEV's newer migrations would have to be re-applied |
| (c) Accept the divergence | A decision line in the ledger | DEV keeps 0 coaches for 2026. Carr and Fraser stay "not recorded" on DEV | None for production. DEV reads differ from production for 2026 coaching |

**A reading of the code, not tested.** The 21 Dec proposal says the ceremony "has no DEV mode". Read at `4930000b`, it is
parameterised by a target JSON. `rehearsal_target_ok` and the plan's checks
(`issue333-coach-assignments-production.py`:180–183) refuse only two cases:
- a rehearsal plan that is not on `afldb_v2_*_test`;
- a non-rehearsal plan that is on `afldb_v2_*_test`.

`prove_write_identity` (`issue333_o2_common.py`:97–113) compares the session with whatever target the plan names. So the
production binding sits in the evidence chain, not in a hard-coded identity. A non-rehearsal plan needs:
- backup evidence machine-assembled by `gap029-assemble-restore-evidence.ts --stage I333` from a fresh capture
  provenance sidecar and an isolated restore, all within 24 h;
- an owner `approval.json` pinned to the plan digest;
- the reviewed trigger inventory;
- an apply outside 04:15–05:30 host time.

Whether a DEV backup can produce that provenance sidecar, and whether a non-rehearsal plan against `afldb_dev` passes, was
**not tested**. It would need DEV credentials in the ceremony's write path, which this cycle does not hold. If the owner
chooses (a), the first step is a read-only `plan` attempt against `afldb_dev` with a DEV target JSON. It refuses
before any mutation if the evidence chain cannot be met. A code variant is needed only if that refuses for a reason DEV
can never satisfy.

## 3. Files

- `scripts/o409-rehearse.sh` (`restore | git | happy`): the private restore; the git metadata for the tar checkout, taken
  from the bundle of `4930000b`, with the index reset only; and the unchanged scenario.
- `results/i333-happy-on-dev-copy.txt`: the scenario's CHECK and OUTCOME lines and the figures, with digest values redacted. The ceremony's full JSON outputs (plan, outcome, digests) stay on
  the host under `O/w/ev409/scn/i333_happy`. They are not committed, because they carry table digests. See RETURN §7.
