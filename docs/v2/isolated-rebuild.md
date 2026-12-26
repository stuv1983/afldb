# AFLDB V2 — isolated PostgreSQL 16 and the isolated historical rebuild

Launch F intends local development and rehearsal only. **Incident correction (2026-10-20):**
the earlier launcher attempted authentication through SSH-owned 55432, forwarded to the documented shared
development PostgreSQL endpoint. Successful login/SQL and remote cluster identity are not
established. The launcher now checks local postmaster ownership before credentials, followed
by the original SQL identity checks. See `evidence/gap-029-port-incident.json`. Do not infer
isolation from a loopback address alone.

## 1. The cluster

`tools/v2/isolated-pg.ts` runs a loopback-only PostgreSQL 16 cluster (`cluster_name
afldb_v2_isolated`, default port 55432) under `AFLDB_V2_PG_ROOT`. It creates, verifies and drops
only `afldb_v2_*_test` databases that carry its marker comment (`afldb-v2-isolated-test`).

```bash
export AFLDB_V2_PG_ROOT=/d/tmp/afldb-v2-pg16
export AFLDB_V2_PG_PORT=55433 # current verified cluster; 55432 belongs to an unchanged SSH forward
npx tsx tools/v2/isolated-pg.ts start | list | create-db <name> [--template <name>] | drop-db <name> --acknowledge-destroy <name>
npx tsx tools/v2/isolated-pg.ts run <name> -- <command...>
```

`run` first proves the local listener belongs to this data directory’s postmaster (PID, executable,
data-directory argument and loopback address), refusing unavailable process evidence. It then
verifies the database’s identity on the live server and runs the command without a shell
with `AFLDB_TEST_DATABASE_URL`, `AFLDB_TEST_IMPORT_DATABASE_URL`, `AFLDB_IMPORT_DATABASE_URL` (and
the other role DSNs) pointed at it, plus `AFLDB_V2_ISOLATED_PG=1` and `AFLDB_V2_ISOLATED_PORT`. It
spawns without a shell, so run `node node_modules/<pkg>/...` directly, not `npm` or `npx`:

```bash
npx tsx tools/v2/isolated-pg.ts run afldb_v2_main_test -- node node_modules/tsx/dist/cli.mjs tools/db/migrate.ts --target test
npx tsx tools/v2/isolated-pg.ts run afldb_v2_main_test -- node node_modules/vitest/vitest.mjs run <files>
```

## 2. The isolated historical rebuild (`--target isolated`)

`tools/db/rebuild-test.ts` admits the isolated target only when every one of these holds. The
details are in the `ISOLATED_REBUILD_TARGET` comment.

1. You pass `--target isolated --acknowledge-destroy <name>`.
2. The command runs inside `isolated-pg run`.
3. The name is `afldb_v2_hist_test` or matches `afldb_v2_rb_*_test`.
4. Both DSNs name that database on the isolated loopback port.
5. Before ANY stage runs, the live server reports cluster `afldb_v2_isolated`, the marker comment
   and the same `current_database()`.

The adjudication stage tool and the manual-registration replay repeat the name and DSN proofs
themselves. The AFL API adjudication stage replaces the marker comment with its rebuild marker.
After the rebuild the database rests at the isolated-pg marker again, so `isolated-pg` can still
verify it and drop it.

Prerequisites: the git-ignored source snapshots under `data/sources/` and
`data/records/first-kick-goal.csv`, a Python environment with the importer dependencies
(`AFLDB_PYTHON` when the checkout has no `.venv`), and `AFLDB_REBUILD_CAPTURE_ROOT` outside the
checkout.

```bash
export AFLDB_V2_PG_ROOT=/d/tmp/afldb-v2-pg16 AFLDB_PYTHON='<venv python>' AFLDB_REBUILD_CAPTURE_ROOT='D:\tmp\afldb-v2-rebuild-capture'
npx tsx tools/v2/isolated-pg.ts run afldb_v2_hist_test -- node node_modules/tsx/dist/cli.mjs \
  tools/db/rebuild-test.ts --target isolated --acknowledge-destroy afldb_v2_hist_test
```

## 3. Recorded result (2026-10-19)

> **Current (AFLDB-ISSUE-412, 21 Dec 2026):** this section and section 5 are the historical 2026-10-19/20 record. The current
> rebuild loads the accepted baseline `c2-2026-final-core-v1`, runs migrations to 119 and ends
> `FINAL VALIDATION PASSED: 91 checks` (reproduced at `faef8899` on streamanator, 30 stages, about 10 minutes). The DraftGuru
> bridge parent is `draftguru-person-bridge-20260918-v3.json`, and the bridge child is imported into a **copy** of the rebuilt
> template, never the template itself, followed by `VACUUM (ANALYZE)`. The maintained recipe is [docs/testing.md](../testing.md) section 4.

The first attempt stopped at `brownlow-season` with Windows exit `3221225794` (`0xC0000142`, a
process DLL-initialisation failure). That was a host fault, not a refusal: no rows were rejected.

The re-run completed all 30 stages with exit 0. It ran migrations 001-114 and privileges, then
loaded fitzRoy `full-history-20260902` (the accepted baseline), DraftGuru `annual-html-20260826`,
awards and honours, Brownlow, derived data and Coleman. The afl_api adjudication capture,
reinstatement and bijection checks all passed. **FINAL VALIDATION PASSED: 89 checks**, including
player, coach, father-son, sibling, after-siren and first-kick-goal counts against the accepted
contracts. The database is about 360 MB.

This proves that the rebuild mechanics reproduce the accepted local contracts from tracked and
retained sources. **It is not historical parity with production.** No approved production backup
was restored, and nothing was compared with production (`docs/v2/shadow-rehearsal.md`).

## 4. Historical Launch F limitation (resolved locally)

Two integration files pin a database literally named `afldb_test` as the only authorised target
for a deliberate bypass:

- `tests/integration/settle-afl-api-brownlow-backtest.test.ts` (6 tests): the completed-season
  backtest bypass;
- `tests/integration/settle-afl-api-state-b.test.ts` (1 test).

The local-release follow-up removed that literal-name dependency. Both now require the isolated
runner, loopback/approved port, V2 `_test` name, matching live database, cluster identity and
database marker. Remote/redirected DSNs and unmarked databases refuse. Linux verification is
still a separate release gate, not a reason to require a literal local database name.

## 5. Reproducing the local-release inputs

> **Historical (2026-10-20).** The parent named below (`-v2`), the 89 checks and the two-pass flow are superseded: use parent
> `-v3`, export the child read-only from the rebuilt template, import it into a `--template` copy, run `VACUUM (ANALYZE)`, and set
> `AFLDB_DRAFTGURU_BRIDGE` to the child for every DB test run ([docs/testing.md](../testing.md) section 4; AFLDB-ISSUE-412).

Use an absolute existing `AFLDB_PYTHON` executable with psycopg and the retained source snapshots
listed above. No network acquisition is necessary. Missing snapshots or Python are errors.
Run `export_person_bridge.py --resolve-against isolated --parent
data/reference/draftguru-person-bridge-20260918-v2.json --out <new-child.json>` inside the isolated
runner. This rolled-back read-only export checks live cluster identity, retains parent provenance
and withholds targets not registered exactly once. Supply that child to rebuild's
`--draftguru-bridge <new-child.json>` and set `AFLDB_DRAFTGURU_BRIDGE` to the same absolute file
for tests. The final target is `afldb_v2_rb_final_test` (not an arbitrary test name: the
reinstatement suite intentionally requires the protected rebuild-target pattern).

The completed fresh replay ran migrations 001–114, all 30 stages and 89 validations; additive
migration 115 subsequently supplies the missing adjudication supersession FK index. The bridge
was then replayed from the authentic parent against its own measured registration. No assertions
or isolation guards were bypassed. The final workflow and evidence are in `local-release-review.md`.

For the final broad run a fresh delivery database was cloned from the preserved historical
template, migrated through 115 and supplied its own measured bridge child before any read-only
acceptance test. The full importer suite restores that child after its deliberate no-bridge
cases. Repetition must import the child before starting, irrespective of test-file order.
Choose an unused `afldb_v2_rb_<label>_test` for a new fresh clone; retain existing evidence databases.

Credentials were rotated for this dedicated cluster only. `isolated-pg.ts rotate-credentials`
checks identity, stores a local recovery file before the transaction, rotates all six roles,
replaces the local secret files and verifies new login success and old password rejection.
Neither passwords nor DSNs belong in evidence or version control. All retained databases survive.

2026-10-20 containment follow-up at starting HEAD `ed4c429c`: the process-ownership guard
verified `afldb_v2_gap029_test` on **55433 before authentication**, then all six credentials
were rotated again. New logins passed 6/6; old credentials were rejected 6/6 (`28P01`).
Local secret storage was replaced; no secret was displayed or committed. No connection through
55432 or shared-credential/SSH change occurred. Earlier endpoint contact remains supported;
successful login, SQL execution and remote cluster identity remain unestablished. See
`evidence/gap-029-acceptance-verification.json`.

## 6. Retained rebuild inputs (RB-1, owner decision 2026-11-15)

The standard rebuild of the **current** accepted baseline needs three inputs that exist in only one retained place on
`streamanator`: the fitzRoy core `c2-2026-final-core-v1` (132 files, tree sha256 `02bbcf93…9988`), the ladder witness
`c2-2026-final-ladder-v1` (130 files, `65c29907…7c34`) and the AFL Tables coaches raw bundle
`coaches-20260905-raw.tar` (`24685690…4a`). They live under
`/mnt/ssd/afldb/workspaces/afldb-i316-rb-I-20261023T0905Z/package/data/sources/` (also reachable through the symlink
`/mnt/ssd/afldb-i316-rb-I-20261023T0905Z`, same directory). DEV's `/home/arm/projects/afldb/data/sources` does not hold them.

The owner decided (RB-1, 2026-11-15) to **retain that workspace and its rebuild inputs**: never relocate, delete, clean or
write it, and exclude it from every agent or housekeeping cleanup. Losing it blocks the accepted-baseline rebuild.
Remediation run 3 copied the three inputs read-only and hash-verified into its own rebuild workspace
(`docs/v2/evidence/remediation-20261114/run3/rebuild/inputs.tsv`); run 4 reads those copies and does not touch RB-1.

Sections 3 and 5 above record the 2026-10-19/20 runs (baseline `full-history-20260902`, 89 checks, bridge parent v2). The
current accepted baseline is `c2-2026-final-core-v1` (`data/reference/fitzroy-accepted-baselines.json`), and the run-3
isolated rebuild validated **91 checks** with bridge parent v3
(`docs/v2/evidence/remediation-20261114/run3/rebuild/README.md`).

## 7. Tier P (opt-in, ISSUE-363 S + P-full)

Owner decision Q9 (22 Nov 2026): the source-only rebuild above is **tier S** and stays the default, unchanged
(`tools/db/rebuild-test.ts`: 30 stages, 91 checks, accepted digest). **Tier P** is a separate, opt-in overlay built only from
tracked, reviewed GAP-029 curation evidence, on a **fresh `--template` copy** of tier S (the template is never written).

**Declared tier S dependency:** G-a and G-b require tier P (curated GAP-029 labels + 8 reviewed Rookie selections).
On tier S alone the Gridley ids G-a ("has no probed dataset gap") and G-b ("conforms to the bounded approved-deferral policy") are
recorded as declared dependencies, not re-triaged each run; a NEW Gridley failure on tier S is still red, and no test is skipped
or weakened. G-c ("writes the run report and has no failing cells") fails on every base, production-shaped data included
(78 deferred `unsupported` plus 40 sibling `criterion disagreement` cells, ISSUE-118) and is not a tier question.

`tools/v2/rebuild-tier-p.ts` applies, and nothing else:

1. **64 match-event labels.** `docs/v2/evidence/gap-029-match-event-correction-2026-11-01-r2.json` names production match ids. They are
   rekeyed to the target by natural key (season, date, round, home club, away club, both scores). An entry is kept only on exactly one
   match; any entry with 0 or more than 1 refuses the whole run. The rekeyed file is written to `--out`, then the existing audited
   applier `tools/v2/apply-gap029-match-events.ts --apply` runs on it unchanged.
2. **8 Rookie selections** from `data/players/rookie-relisting-outcomes.csv` (`buildEntries`). Each player is resolved on the target by
   AFL Tables profile (exactly one, else refuse). One clone-local Super Admin (placeholder credentials, non-reserved domain, created
   only inside the target) is the actor; all 8 are written by `createManualPickInTransaction` in one `afldb_import` transaction after
   `assert_viable_super_admin_actor`. Any refusal rolls the transaction back.

It refuses unless the DSNs are loopback on the isolated port, the database is named `afldb_v2_rb_*_overlay_test`, the live server proves
the isolated cluster and marker, the target is not a template and not the `--template-name` it was copied from, and the target holds
zero `auth_users` rows. The 92 player-identity and 1 line-up live overrides are not applied. The report (`tier-p-report.json` under
`--out`) records the tool revision, target and template names, the rekeyed-evidence and applier-report digests, counts, and a content
fingerprint over every base table that excludes a declared list of volatile columns and normalises the editor's random UUID tokens
(both lists are in the report). Two builds from one template must give the same digest.

```bash
# the tier S template (restored dump + DraftGuru bridge import) is never written; copy it first
npx tsx tools/v2/isolated-pg.ts create-db afldb_v2_rb_p1_overlay_test --template <tier-S-template>
npx tsx tools/v2/isolated-pg.ts run afldb_v2_rb_p1_overlay_test -- node --conditions=react-server --import tsx \
  tools/v2/rebuild-tier-p.ts --template-name <tier-S-template> --out <empty-dir> --apply
```

Without `--apply` it runs every refusal and the read-only plan only. A failure after the first write leaves a partial overlay: drop the
copy and rebuild it from the template. Run the Gridley suites on a further fresh copy of the tier P database. Measurements and the
determinism comparison: `docs/v2/evidence/backlog-20261121/issue363-tierp/README.md`.
