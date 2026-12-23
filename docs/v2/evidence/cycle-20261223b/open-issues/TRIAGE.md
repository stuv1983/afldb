# Open-issue triage at `main` `79c755ae` (cycle 23 Dec 2026 b, stream O)

Scope (owner instruction of 23 Dec 2026 evening, §9): AFLDB-ISSUE-367 (High), 332, 352, 357, 376 (Medium), 362, 383, 384,
405, 408, 409, 414 (Low), and two recorded follow-ups without an ID (ISSUE-422's `query-builder` timing case; the DEV proxy
`X-Forwarded-For` note). Other streams own 351 (R/B), 406 (A), 411 (F) and 419 (Q). Starting point: the previous triage
[`../../cycle-20261223/open-issues/TRIAGE.md`](../../cycle-20261223/open-issues/TRIAGE.md) (at `8aaf8be0`); completed work is
not repeated. No production contact; no shared DEV or `afldb_test` write; no design saved; no admin enabled; nothing closed;
no issue ID allocated (proposals in the stream return's `LEDGER-PROPOSAL.md`).

Ancestry re-checked at `79c755ae` (`git merge-base --is-ancestor <c> 3439bb3f`): in CAND-M: `3d3b89fb`, `a34e20df`,
`6a580aa5`, `d4ed3c6d`, `1e2b30a2`, `17822b29`, `2bec8060`, `805c55fd`, `2ebfb2da`, `295c55c4`; in `main` only: `bcc49760`
(and its fix commit `94a16c48`), `c1fb530c` (ISSUE-422).

## Summary

| Issue | Sev | Completable now (done here) | Still blocked by | Minimum owner action |
|---|---|---|---|---|
| 367 Brownlow unaccepted votes | High | Nothing new to implement: fix in CAND-M; acceptance is CHECKLIST row D5 (`overnight-20261222/351/CHECKLIST.md:72`; detail: RELEASE-PACK §9) | The CAND-M production release (ISSUE-351) and its acceptance | Release decision set OD-1..15; at the sitting, record D5 |
| 376 award fan-out | Medium | Nothing new: fix in CAND-M; acceptance is CHECKLIST row D6 (`CHECKLIST.md:73`; detail: RELEASE-PACK §9) | Same release | Same; record D6 |
| 332 2027 operations | Medium | Nothing (G0, G0b, G0c MET) | Date: G1–G7 from the first 2027 match, Wed 17 Mar 2027 | None before then |
| 352 backup / off-host | Medium | Nothing for this stream (stream B owns the D-R2 endpoint this cycle) | Owner D-HO-7 at R7 (on or after Thu 7 Jan 2027); endpoint decision (351 OD-1) | D-HO-7 |
| 357 ISR cache limits | Medium | **Owner-host half of the overdue Phase A assessment done** (17.2 days of pulled hourly status: 410/410 OK, prune `success/0`, timer alive at every sample, tree +1,022 files / +40 MiB); owner packet written | One production read: the prune journal | Run the packet [`357-PHASE-A-ASSESSMENT-PACKET.md`](357-PHASE-A-ASSESSMENT-PACKET.md) §2 (before the CAND-M release if possible); then Phase B / gate decisions |
| 362 auth / log hygiene | Low | Pin re-checked: `r5-retained-paths.sh` sha256 `ba5ccc17…` = pin at `79c755ae` | Date + production `sudo`: disposal sitting on or after Thu 7 Jan 2027 (Option 1, approved 8 Dec) | Hold the sitting |
| 383 Bears B&F label | Low | **Re-rehearsal at CAND-M on the 23 Dec off-host production dump** (the RELEASE-PACK §10 condition): see [`RELEASE-DATA-REHEARSAL-CANDM.md`](RELEASE-DATA-REHEARSAL-CANDM.md) | The CAND-M release, then its own approval (OD-9); `AFLDB_OWNER_DATABASE_URL` presence on production | Approve the step and window after the release |
| 384 FKG round labels | Low | Same re-rehearsal (reload §3). **Finding:** the B2-006 fix is one file over CAND-M (below) | The CAND-M release (reload, OD-9); **the pre-Round 1 decision** (below) | Decide A or B of §384 below before 17 Mar 2027; approve the reload after the release |
| 405 design activation | Low | Nothing: preparation-only (owner instruction §9); every A step saves or activates a design on shared DEV | Owner: whether and when to authorise A1 on DEV | None now |
| 408 ISSUE-404 production data | Low | **First rehearsal of the unmodified PRODUCTION files on a production-dump copy** (a stand-in named `afldb_prod` in a private cluster): see the same record | The CAND-M release live first (contains `3d3b89fb`); fresh restore-verified backup; approval and window | Approve 00/01/02 with a window after the release |
| 409 DEV 2026 coach rows | Low | Nothing (each option is an owner choice and writes shared DEV) | Owner: (a) DEV variant, (b) DEV refresh, (c) accept | Choose a/b/c |
| 414 rehearsal guard (Node 22) | Low | **RT round 2 LOW-5 fixed** (literal `true`, documented fail-closed). **R414 MED-3 assessed: not feasible this cycle** (below) | MED-3 needs a re-created, reviewed rehearsal runtime | None now; MED-3 binds only before the next real ISSUE-316/320 rehearsal |
| Follow-up: `query-builder` 1,000 ms single sample (ISSUE-422) | Low (no ID) | **Root cause and fix implemented**: inner joins to unreferenced partners; now LEFT JOIN over NOT NULL foreign keys, which the planner removes; load-independent plan gate added. [`422-followup/README.md`](422-followup/README.md) | Coordinator: allocate the ID | None |
| Follow-up: DEV proxy `X-Forwarded-For` | Low (no ID) | **`docs/deployment.md` qualified for DEV** (mechanism differs, result the same; what would break it) | — | None (no Caddy change) |

## Per issue (only what changed since the previous triage)

### AFLDB-ISSUE-357
The overdue assessment needs the production prune journal; production was not contacted. What the owner host records was
read instead: the installed pulled disk alarm writes one status line per hour to
`/home/arm/afldb-ops/state/disk-check.log` on streamanator, including the prune unit's last result and the minutes since its
last run. Result in [`357-PHASE-A-ASSESSMENT-PACKET.md`](357-PHASE-A-ASSESSMENT-PACKET.md) §1 (410 samples, all OK and
`success/0`, `prune_age_min` ≤ 10, one 6 h gap = the 8 Dec streamanator outage). It does not show per-run would-delete
counts, `elapsed_s` or targets: §2 is the owner's exact command set, expected output and stop conditions. Kit hashes
re-verified (`sha256sum -c` OK).

### AFLDB-ISSUE-384 — the pre-Round 1 release obligation (owner instruction: keep it explicitly tracked)
- **Finding (new):** the B2-006 fix is a single-file delta over CAND-M. `src/lib/ingest/resolve-names.ts` at CAND-M
  (`051c68bb…`) is byte-equal to the fix commit's parent (`94a16c48^`), and `main`'s blob (`32af160b…`) is the fix's. The
  rest of `94a16c48` is tests (`tests/player-link-mutations.test.ts`) and evidence. `tools/records/import-first-kick-goal.ts`
  imports `findMatchForRound` from that file, but the overnight comparison (`../../overnight-20261222/384/384-compare.txt`)
  shows both resolvers derive the same match for all 334 linked rows, so the post-release reload result does not depend on
  which resolver ships.
- **Exact outstanding owner choice (before Wed 17 Mar 2027, the first 2027 match; 2027 declares no Opening Round):**
  - **A.** A release containing `bcc49760` is live before 17 Mar 2027. Either a later candidate from `main` (it then also
    carries migration 120 and everything else merged since CAND-M, each needing its own production approval), or a narrow
    successor of CAND-M that adds only the `resolve-names.ts` delta and its tests (a new candidate: CAND-M itself stays
    frozen; it needs its own review and qualification).
  - **B.** Accept B2-006 for 2027 rounds 1–2 on a CAND-M production: a first-kick-goal row linked in `/admin/player-links`
    while round 1 or 2 is only partly loaded gets `match_id` NULL until a later import fills it; no wrong match is written.
  - Recommended: A (narrow successor) if a second release before 17 Mar is planned anyway; otherwise B with the note that
    the rows self-heal on a later import. This is a recommendation, not a decision.
- **B-1 (unchanged owner follow-up):** a postponed 2027 round-1 game makes the loaded shape contradict the declaration; the
  resolver case for 2027 `{ round1: 8, round2: 9, later: 9 }` follows that choice.

### AFLDB-ISSUE-383 / 384 / 408 — re-rehearsal at CAND-M on the latest production dump
The CAND-M RELEASE-PACK §10 asks to "re-rehearse at CAND-M on a fresh dump before their own approval" (383/384) and records
that the 408 packets "were rehearsed on DEV stand-ins only, never on a production-dump copy". Both done here on the 23 Dec
02:23 AEDT off-host production dump (verified by the scheduled pull), in a new private cluster; results, write sets and
stop conditions in [`RELEASE-DATA-REHEARSAL-CANDM.md`](RELEASE-DATA-REHEARSAL-CANDM.md).
- **383/384:** every step, write set and rollback is identical to the 8 Dec expectation. That covers migration 119, the
  re-key (11 rows, award 50), the `club_bf` reload (only Bain 3468 and Leslie 9175 resolved), and the first-kick-goal reload
  (334 updated; one row, 320: 16829 → 16626). `RELEASE-DATA-STEPS-383-384.md` stands unchanged at CAND-M.
- **408:** the unmodified PRODUCTION files ran on a stand-in named `afldb_prod`, a copy of that restore after the steps
  above. Both gates refused, and the before-state matched the packets (Carr 23 / Fraser 16 on production data). The 00/01/02
  applies were exact, the repeats wrote nothing, and the full rollback returned every table to the pre-step state.

### AFLDB-ISSUE-414
- **RT round 2 LOW-5, fixed (`tools/v2/rehearsal-resolution-guard.mjs`).** The install passed
  `typeof crypto.setEngine === 'function'` after `crypto.setEngine` had been locked, so it was always true. Node 22.23.2 also
  defines the public `crypto.setEngine` unconditionally (read on streamanator: it throws
  `ERR_CRYPTO_CUSTOM_ENGINE_NOT_SUPPORTED` when the binding lacks `setEngine`), so even a pre-lock read would be true. The
  call now passes a literal `true`, with the consequence documented: a Node built without OpenSSL engine support (a binding
  without its own `setEngine`) is refused, fail closed. Behaviour is unchanged on every build (the argument was already
  always true); the pure-helper tests of `nativeCryptoBinding` already cover both argument values.
- **R414 MED-3 (one end-to-end policy-v3 rehearsal on Node 22.23.2): assessed, not feasible this cycle.** Facts, read-only
  on streamanator, 23 Dec 2026:
  1. The reviewed rehearsal runtime is gone. The clean-install v2 record (`6c4ea3ea…`) binds
     `/home/arm/afldb-c2-CLEANINSTALL-20261022T195338Z/repolock-scripts-reviewed/node_modules` (tsx, esbuild, postgres,
     server-only) and `…/python/venv`. That directory now holds only `package.json` and `package-lock.json`; `node_modules`
     was removed by the 30 Oct cleanup and there is no `python/` (recorded 5 Nov). So the v3 record `685a281c…` cannot be
     re-measured, and no launch can pass its runtime verification.
  2. Re-creating the runtime at its pinned path writes under `/home/arm`, outside this stream's authorised directory; at a
     new path it is a new runtime, which ISSUE-320 §8.4 says must be re-derived and **reviewed** before use.
  3. The package builder used on 23 Oct (`C:/tmp/afldb-c2-REHEARSAL-V4-691bdbae-20261023T0248Z/scripts/build-package-v3.mjs`)
     reads a supplemental recovery set from the workstation's temp directory, which no longer exists (its 85 files survive
     as members of the retained v4 package). The config package `C:/tmp/afldb-c2-REHEARSAL-ONLY-config-b8ea2855-20261022`
     is present.
  4. `tools/db/rebuild-test.ts:1432` still pins the ordinary-path esbuild exception to the deleted install (known since
     5 Nov). Not the rehearsal path, but any streamanator use of that exception refuses today.
  - **Minimum steps for whoever runs the next ISSUE-316/320 rehearsal** (about one working day, plus review): a new
    disposable clean-install root (scripts-reviewed `npm ci` of the reviewed lock subset; Python venv from
    `tools/rebuild/python-runtime.requirements.txt`); its v2 record (`author-runtime.template.mjs`); the auditor
    (`build-auditor.sh`, expect `32d5f6fe…` if the toolchain is unchanged); `derive-closure.py`; a closure review against
    `685a281c…` (expect only root-path and OS-update differences); a package at the target commit (builder adapted to take
    the recovered members from the retained v4 package); the e3/e4 controls; the launch; then record wall time against
    v4's 43.6 min (03:28:10Z–04:11:44Z on 23 Oct) and the sampler's worker count (a dependency starting a worker is now a
    hard refusal, so a pass also proves none does on that path).
  - Nothing schedules such a rehearsal; the condition binds only "before the hardened guard is relied on" (R414). The
    issue stays open for it and for any requalification off Node 22 (owner instruction: Node 22 retained).

### Follow-up of ISSUE-422 (`query-builder` relationship-shape timing)
Root cause found and fixed on this branch; details, plans and before/after timings in
[`422-followup/README.md`](422-followup/README.md). The 1,000 ms bound, the single-sample method and every functional
assertion are unchanged.

### Follow-up: DEV proxy `X-Forwarded-For`
`docs/deployment.md` (§ revalidate route, "Why the internet cannot reach it") now says that DEV does not run the tracked
Caddyfiles, that on DEV the overwrite comes from Caddy's documented default (`reverse_proxy` sets or augments
`X-Forwarded-For` and ignores incoming `X-Forwarded-*` from untrusted clients; no `trusted_proxies` by default; checked
through Context7), that DEV passes `X-Real-IP` and `Forwarded` through, that no test reads the live DEV file, and what would
break the protection on DEV (adding `trusted_proxies`, or a proxy in front). DEV's Caddyfile re-read read-only: sha256
`bff32c85…c9e702` (unchanged since the 23 Dec day cycle), Caddy v2.11.9. Nothing on DEV changed; no forged request sent.

## Tests run for this triage
See the stream return (`RETURN.md` §4) for the full table with counts and exit codes.
