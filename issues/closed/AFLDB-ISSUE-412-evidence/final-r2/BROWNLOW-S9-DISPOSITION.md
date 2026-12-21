# Brownlow suites: per-case disposition from clean inputs (ISSUE-412 round 2, S9)

Basis: clean tier S base `afldb_v2_i412r2base_test`, built 21 Dec 2026 (UTC) on streamanator from authorised sources at
`76c452c4`, ledger 119. Read-only queries only (worker S9; scripts kept outside Git). No withheld material was read.

## Measured on the clean base against the pins
- 2025 `brownlow_round_votes`: 9,522 rows (pin 9,522 met), 621 positive (pin 621 met), 8,901 zero (pin 8,901 met); 2024
  and 2023 identical counts. All 2025 rows have `source_id`, `source_record_id`, `import_batch_id` NULL (legacy-owned).
- `match_id` is already set on all 320,861 rows for 1984-2025 (the refused template had the 2025 rows NULL). No 2026
  round-vote rows.
- `player_match_stats.brownlow_votes` 2025: sum 1,242; 621 positive rows; 207 home-and-away matches with exactly 3
  positive rows summing to 6; 188 voters; 414 NULL in the 9 finals (not recorded). `brownlow_season_votes` 2025: 188
  rows, sum 1,242, one winner (39 votes).
- Migration 116 (`brownlow_correction_receipts`, append-only trigger) and 117 (`staging.afl_api_brownlow_vote.eligible`
  nullable) present; roles present.
- ABSENT: `staging.afl_api_brownlow_vote` 0, `staging.afl_api_match` 0, `staging.source_records` 0, `afl_api`
  external identities 0, 2025 fixture observations 0.
- Archive-local player ids differ on a rebuilt base (12446 is another player); the twelve durable identities exist
  under other ids (e.g. Toby Greene 12522, Tristan Xerri 12950) with the 2025 totals of the eligibility ruling.

## Per case (S = production-correction, T = eligibility-2025, B = DB-free stage B0)
No case qualifies as SYNTHETIC-OK: production gates and the tests pin the historical counts (207/621/8,901/188, the
B0 manifest pin, the twelve rulings), which synthetic rows could only meet by faking parity.

| Case | Verdict | Needs |
|---|---|---|
| S1 plan read-only, wrong target, drift refused | clean | 2025 round votes, migration 116 |
| S2 backfill rollback/apply/replay/reverse (9,522) | clean with pre-state | `match_id` reset to NULL on the disposable clone (derived column only; the classifier reproduces the current mapping for all 9,522) |
| S3 adopt 621 / 207 sets, 8,901 zeros | BLOCKED | staged 2025 AFL API Brownlow snapshot + afl_api player identities |
| S4 premature resolve / ambiguous eligibility refused | clean | mechanism only |
| S5 observe authentic snapshot | BLOCKED | the 014218 Brownlow snapshot, B0 fixture observations, identities |
| S6 eligibility partial-failure rollback, two rulings | clean after test-only id resolution | ids resolved from durable identity |
| S7 resolve a healed ownership issue | BLOCKED | backfill + adopt with staged sets |
| S8 restored baseline, 2024 backfill, receipt immutability | clean with pre-state | as S2 for 2024 |
| T1 188 leaderboard, provider flags, 12 unresolved | BLOCKED | provider `eligible` flags in staging |
| T2 apply the twelve rulings | clean after test-only id resolution and decoupling from T1 | identities, season votes |
| T3 after rulings: flags agree | BLOCKED | provider flags (T1) |
| B1 load the pinned fixtures snapshot (212 records) | BLOCKED | the pinned 218-file snapshot (manifest `46a793d8…9b36`) |
| B2 refuse a changed byte | BLOCKED | the pinned bytes |

Missing inputs for the 7 blocked cases: (1) the 2025 AFL API Brownlow snapshot, (2) the 2025 fixtures snapshot (pinned
manifest), (3) afl_api player identities for the 188 voters (no tracked bridge supplies them: the 2025 name bridge covers
61 providers and is lineage-unbound; the 2026 bridges are 2026 data).

## Owner options (R2-003)
1. Authorise the existing public-API snapshot bytes only (one named copy, never the template or a dump): pins unchanged;
   identities still needed. A separate 19-20 Sep 2026 operator capture of 2025 Brownlow data from AFL.com.au is recorded
   (`issues.md` ~:39547, `tools/current-season/census-afl-api-brownlow-identities.ts:22-30`); if the owner confirms it is
   independent of the quarantine it is the same decision but needs a re-pin (it does not cover the fixtures).
2. Authorise a fresh bounded read-only acquisition of the concluded 2025 season and re-pin
   (`FIXTURE_PREREQUISITE_PIN` label/manifest, possibly built records and refused ids; labels in S5, B1, B2, docs and the
   preflight withheld line; re-confirm the 12 provider-false flags). Not covered by the 22 Dec section 7.
3. Neither: the 7 cases stay declared blocked; the 6 clean cases run.

## Implemented and measured (S9b, 22 Dec 2026, streamanator, Node 22.23.2, clones of the clean base)
- Both suites: whole-suite declared skip off their dedicated name (`[runs in the dedicated Brownlow step on <name>; …]`);
  every existing guard still throws on the dedicated name. Blocked cases are `it.runIf(AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT)`
  with the `[blocked: … AFLDB-ISSUE-413]` prefix, bodies unchanged. Archive ids resolved from `external_identities` by
  durable identity (exactly one each; twelve distinct). T2 computes its own raw-vote baseline. Hardening: the raw-vote
  fingerprint coalesces the empty staging segment (it was NULL on an empty staging table, so "unchanged" could pass
  vacuously) and T2 asserts a 32-hex baseline. The policy suite refuses a clone not in the pre-correction state.
- `tools/dev/prepare-brownlow-clean-clone.ts` on `afldb_v2_brownlow_policy_final_test`: rows<=2025 320,861, reset
  320,861, rows>2025 0 changed (re-checks live that no trigger, view or other FK derives from `match_id`).
- production-correction: **5 passed, 3 blocked** (S1 150 s, S2 317 s with 9,522 repairs, S4 107 s, S6 201 s, S8 362 s;
  1,140 s). eligibility-2025: **1 passed (T2, 137 s), 2 blocked**. Non-dedicated name: 11 skipped, 0 failed.
- All clones dropped; the base was used only as a template.
