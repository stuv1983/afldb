<!-- DOC | Launch review of the CAND-M re-pin plan for ISSUE-351 -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# REVIEW: PLAN-issue351-candm-repin (launch plan review, CLAUDE.md §15, 22 Dec 2026)

**Verdict: PASS-WITH-MED.** No CRIT, no HIGH. Seven MED findings, each with a required plan amendment that stays inside
packet scripts, harnesses and records (no candidate-tree change, no owner decision needed to start). Two of them (F-001,
F-005) put a statement in front of the owner before any §6 approval. The run may start once the amendments in §3 are
taken into the plan.

Method: read-only (Read/Grep/Glob). No command was run, so every Git-derived value in plan §1 (blob hashes, path counts,
"comment lines only", "+3 lines") is **unverified by this review**; S1 is where they are proved. Paths are relative to
`D:\dev\afldb-issue-351r`. `PKT` = `docs/v2/evidence/release-18a018d6-successor-20261201`.

## 1. Findings

### F-001 MED: the wrapper "row 0, before P2" cannot run, and its number is taken

- `tools/v2/gap029-ops/prod-stage.sh:171-172`: `prep` STOPs (exit 3) unless the pinned checkout's `package-lock.json` and
  `package.json` hash equal the production checkout's (`PROD_CHECKOUT`, `profile.production.env:13`). Before P2 that
  checkout is at SERVE `7d92042f` (or OLD), and plan §1 itself records both files as `M` in SERVE..CAND-M.
- Draft §5 (`SUCCESSOR-RELEASE-DRAFT.md:83-88`) puts row 0 "sitting day, before P2" with `prep <CAND-M>` first.
  `ledger` needs that prep (`need_checkout`, `prod-stage.sh:64-69`, and the `node_modules` link made at `:173`).
- Failure: sitting day, row 0 prints `STOP: package-lock differs from the production checkout (node_modules not
  reusable)`; the row's rule is "anything else: STOP, no release". The sitting is lost before any change.
- The 22 Dec lifecycle never exercised this: it uses one simulated checkout per revision so that the comparison is
  like-for-like (`issue351-m119-compat-20261222/scripts/m119-life.sh:90-94`).
- `PKT/RUNBOOK.md:218` already has a row 0 (Readiness, `r1-ready.sh`). A second "row 0" is a collision.
- Draft `:83-84` says "every row is read-only". `prep` writes: it extracts into `/home/arm/ops/gap029-stages/3439bb3f/`
  and creates a symlink and directories (`prod-stage.sh:167,173,175`). The RUNBOOK writes table (`RUNBOOK.md:244-253`)
  needs that entry.
- Row 5c names `<next stage>`; no stage is named anywhere. Name the literal or drop the row.

### F-002 MED: `--site-design classic` is not a `build` option; the production design comes from the database

- `deploy/release.mjs:20` (build usage) has no `--site-design`; it belongs to `adopt` (`:35`, `:2546`). `parseArgs`
  (`:2636-2643`) stores any `--name value`, so `build --site-design classic` is silently ignored. Plan S4 and draft
  `:79` both print it as if it pinned the design. `m119-life.sh:160-161` does not pass it.
- What decides the design: `package.json:11` runs `tools/build/resolve-site-design.ts` first; it takes
  `AFLDB_SITE_DESIGN` if set (`resolve-site-design.ts:105-116`), else the stored `site.frontend_design` read with
  `DATABASE_URL` (`:118-134`, `:209-224`); an absent row is `classic` (`:126`). `next.config.ts:185-211` bakes only that
  record. `release.mjs:1680,1692-1693,1761` runs it and records `siteDesign`.
- All four designs are ready at CAND-M (`src/lib/site-design-names.ts:36-40`), so a stored non-classic value is baked
  without any refusal. The only backstop is promote (`release.mjs:2162-2168`; a serving release with no record reads
  classic, `:976-978`): fail-closed, but after the build, inside the window.
- `PKT/scripts/r1-p3b-build-check.sh` has **no** site-design assertion today (`release_pins`, `:17-25`; `main`,
  `:84-95`). Plan S2(d) says the ledger assertion goes "next to the site-design assertion": that assertion has to be
  written, not found.
- Evidence that production resolves classic: `issue351-m119-compat-20261222/lifecycle/logs/build-n.log:6`
  (`site design baked: classic (source db)`, on the 22 Dec production dump) and
  `lifecycle/artefacts/release-a073cdd9612b.json:22-25`.

### F-003 MED: P2's widened class rule: the pins are sufficient for bytes, the surrounding statements are not

Blob-pinning the five entries is sufficient: `DELTA` already pins both blob ids of every changed path
(`PKT/scripts/r1-p2-ff.sh:65-66`), and the five-line `--name-status` list plus five sha256 values names them. Git prints
them in byte order, which is the plan's order (`deploy/…`, `next.config.ts`, `package-lock.json`, `package.json`,
`src/…`). What is missing:

- **Statements CAND-M makes false**, all inside packet bytes: `r1-p2-ff.sh:73` (PASS text "the only … change is the
  added 119"), `:204` ("not a stop: package-lock.json is unchanged"); the bound-tools comment "package-lock.json is
  unchanged SERVE..CAND, P2" at `r1-p5-accept.sh:165` and `r1-rollback.sh:126` (one byte-identical block);
  `r1-rollback.sh:22-23` ("no dependency or unit change, P2"); `r1-p3-build.sh:17-18` and `:125` ("lock 984b4422
  unchanged"); `PKT/PINS.md:63-66` and `:112` ("unchanged" rows for the drop-in and the lock).
- **"Comment-only" and "engines-only" are narrative.** Production keeps running the *installed* drop-in and the
  *installed* `node_modules` (lock `984b4422`); P2 does not touch either. After P2, row 5a (`migrate.ts` through tsx),
  P5 (`revalidate-season.ts`), the wrapper rows and the backup/settle units all run CAND-M files on that old tree
  (`r1-p2-ff.sh:16-20`). That is safe only if the dependency set is identical, which nothing asserts.
- **P1's `ROUTE_SHA`** (`r1-p1-precheck.sh:142`, compared at `:41`, a RECORD not a STOP) is the repository drop-in's
  hash. At CAND-M the repository file differs from what is installed. Not listed in S2.
- **No negative fixture** for the class rule: a pattern search of `PKT/rehearsal/rehearse-d4.sh` finds no case that
  feeds P2 a sixth class path or an altered pinned blob. The widened rule is the plan's own risk 1 and has no test
  that it refuses.
- **The P2 tail list** (`r1-p2-ff.sh:94-96`: backup, settle, Caddy, host-policy files the units run from the checkout)
  prints same/CHANGED on the day. With 644 non-records paths in CAND5..CAND-M, which of those twelve change is a fact
  the RUNBOOK should state before the sitting, not discover in it.

### F-004 MED: the rollback's new printed-status assertion can turn a successful emergency rollback into a STOP

- `r1-rollback.sh:171` always passes `--ledger-head`, so `not-checked` (`release.mjs:348`) cannot occur. The reachable
  surprise is `target-unknown` (`release.mjs:350`): if the real `7d92042f` release.json records no `migrationHead`,
  `rollback` prints "compatibility NOT checked", exits 0 and switches the links (`:2227-2230`, `:2242-2246`).
- `r1-rollback.sh:155-156` runs under `set -e` with an ERR trap. An assertion added after `:171` that fails stops the
  script before `:172-174` ("PASS current -> …", "OWNER NOW: RESTART"). The operator sees `STOP` with the links already
  switched and the bad release still running.
- This review cannot confirm from the repository that production's `7d92042f` release.json holds `migrationHead`. The
  lifecycle's `release-7d92042fd110.json` is a rebuild by the branch's own tool (`m119-life.sh:129-132`), and P1 reads
  only `id revision buildId` (`r1-p1-precheck.sh:159-160`).
- Exact text to assert (`release.mjs:363-364`, printed with the `release: ledger: ` prefix by `:2229`):
  `the database is 1 migration(s) ahead of the target (119_draftguru_gate_app_read.sql applied, target built at
  118_fixtures_unconfirmed_participants.sql); accepted with --accept-schema-ahead 119_draftguru_gate_app_read.sql`.
  `rehearse-d4.sh:716-718` already matches the tail of it.

### F-005 MED: `TREE_APP_DEV` no longer proves anything about DEV

- `r1-p2-ff.sh:41,46,63-64,86-89` compares CAND's application tree with DEV5 `0fed73d1` and prints "identity with the
  commit DEV serves". Precedent decision 2 (`PKT/evidence/repin-cand5-20261208/README.md:23-26`) gives the reason: "the
  code DEV runs is the code released".
- At CAND-M there is no DEV-served commit to compare with (plan §5.3). A pin "computed at CAND-M" compared with CAND-M
  is a self-pin; under the old name and PASS text it would print a claim that is false.
- DEV's stored design is `footy-record` (plan §5.2). Even a completed DEV deploy of `3439bb3f` would not be the Classic
  bundle production gets (F-002: the design is a build constant). So "DEV serves it" cannot be made true by the
  pending deploy alone.
- The executor may not write `afldb_dev`, `~/projects/afldb` or the service, so it cannot close this. It must be
  worded honestly and handed to the owner.

### F-006 MED: CAND5-era literals the plan does not list, and one ordering dependency

S2(a) names "the CAND literal". These also break or mislead at CAND-M:

| Where | Literal | Effect if left |
|---|---|---|
| `PKT/rehearsal/m119/m119-host.sh:31,46-47` | fetch from `/home/arm/projects/afldb`, `origin/main` must equal CAND | STOP "clone of CAND" (plan already replaces with a bundle; the clone still needs `refs/remotes/origin/main`) |
| `m119-host.sh:32,41` | `NM` = the `cand5-check` tree, `LOCK` `984b4422` | see amendment 6: keep the old tree on purpose |
| `m119-host.sh:33,40` | the 7 Dec dump path and sha | STOP, or a stale 118 state |
| `PKT/rehearsal/m119/m119-run.sh:20,25` | workspace under `/mnt/ssd/afldb/workspaces/repin-cand5-m119-…`, left in place | production-data copy outlives the run in a shared DEV tree |
| `PKT/rehearsal/rehearse-d4-run.sh:30,41` | `BASE=9b4931dd`, `NMHOST` | `BASE` is not a descendant of CAND-M: P2 STOPs "CAND is not an ancestor of PREP" (`r1-p2-ff.sh:59`) |
| `PKT/rehearsal/rehearse-d4.sh:102,144-147,283` | `LOCK_SHA=984b4422`, "origin/main = PREP 9b4931dd" | host STOP before any case |
| `PKT/rehearsal/phase4/d4p4-run.sh:51` | `CAND_BLOB=7b192a9a` (`release.mjs` blob) | STOP |
| `PKT/rehearsal/phase4/d4p4-scen.sh:288,290` | `OPPREP=9b4931dd`, `NEWR`/fixture ids `24a21815706d-…` | op-* scenarios fail |
| `PKT/rehearsal/printed-check.sh:65,85-87` | `24a21815706d-PrintedCheckBuild0000`, log name | printed rows refused |
| release-id prefix `24a21815706d-` | `r1-p3b-build-check.sh:86`, `r1-p4-gate-promote.sh:215`, `r1-p5-accept.sh:200`, `r1-rollback.sh:167`, `r1-p1-precheck.sh:180`, rawhead baseline name | becomes `3439bb3f3c5e-`; P1's RECORD list gains the old prefix |
| `issue351-m119-compat-20261222/scripts/m119-life.sh:16,19,24` | `W`, `MAIN=57cbbc35`, `DUMPN` | `setup` dies if the 22 Dec workspace still exists; `origin/main` is set behind CAND-M |
| `PKT/RUNBOOK.md:319` and `r1-ready.sh:41,87` | the §6 statement names CAND | readiness refuses a CAND-M approval |

Ordering: `TC_EVIDENCE` is a literal in a packet member (`r1-p3-build.sh:125`) and the harness `node_modules` path is
a literal in harness bytes. **S3 must finish before commit A**, not merely "run while S2 is authored" (plan §3).

### F-007 MED: rehearsal side effects outside `/mnt/ssd` are not stated in plan §3

None of them touches the three forbidden targets, and all are the 8 Dec precedent. They are still wider than "SSH to
streamanator for disposable workspaces/clusters and read-only inspection" reads literally, so the owner should see them
named (answer to question 6):

- `rehearse-d4.sh:104,111,515-518,740-744`: creates, starts and removes a systemd **user** unit `afldb-d4-reh` (port
  3272) under `~/.config/systemd/user`, with `systemctl --user daemon-reload`. Not the `afldb` service. Whether DEV's
  `afldb` is a system or a user unit is not in the files read; a reload does not restart either.
- `phase4/d4p4-host.sh:28-55`: `docker build` (one network step) and `docker run --network none --hostname afldb-prod`
  with no bind mount (fixtures arrive on stdin, `:53`); workspace `~/d4p4-ws.*` (`:33`); reads the host Node binary
  (`:39`). Every `/home/arm/projects/afldb` in `d4p4-scen.sh` (`:286,292,768`) is inside a container.
- `m119-host.sh:46`: the one read of the live DEV checkout outside a container (object database, upload-pack). The
  plan removes it. `:32` reads a retained workspace's `node_modules` by symlink.
- `rehearse-d4-run.sh:77`: stage directory `/mnt/ssd/afldb-d4-stage.*`, removed by the host script; `.env` files are the
  harness's own (`rehearse-d4.sh:288`). No database is used.
- `m119-life.sh:3-4,81-88` (through `prod-stage.sh:83-84`): reads DEV unit states and a session-restricted `pgrep`.

### LOW and INFO (no work created)

- **F-008 LOW.** S3 builds its workspace from `git archive` (no `.git`). The 22 Dec suites ran in a clone
  (`m119-life.sh:64-66`), and `tools/v2/gap029-ops.ts` shells to git. A RED from a missing repository is environmental,
  not a CAND-M defect; run vitest and `lint:gate` in a bundle clone at CAND-M and keep the archive for the typecheck.
- **F-009 LOW.** The names digest added to the m119 state block must be the wrapper's expression, trailing newline
  included (`prod-stage.sh:133`). The block's existing `ledgerdigest` (`r1-p4-gate-promote.sh:177`) is a different
  digest (name and checksum, no trailing newline). The m119 rehearsal on a real 118 dump catches a mismatch.
- **F-010 LOW.** S5's baseline counts should be those of the predecessor actually diffed (review-fix `SREV4`
  `0da4fe66`), not only the first CAND5 run; draft `:42` gives both (473/474, 29/42).
- **F-011 INFO.** Registry counts 55/0 and 57/2 in the state block still hold on the 22 Dec dump
  (`lifecycle/logs/results.tsv:11,19`).
- **F-012 INFO.** Live-state literals unrelated to CAND-M stay as they are and P1 re-checks them on the day:
  `EXP_INV` (`r1-p1-precheck.sh:144`), season 2026 pages and titles, `maxseason` printed but not asserted (`:218`).
- **F-013 INFO.** `engines.node 22.x` only warns under `npm ci`; the build runs on the unit's Node 22.23.2
  (`release.mjs:1542-1553`).

## 2. Answers to the six review questions

1. **Complete and ordered?** Ordered correctly against draft §3/§4 and the precedent, with three corrections: S3
   before commit A (F-006); wrapper base row after P2 (F-001); no `--site-design` on build (F-002). Missing pins and
   fixtures: F-003 and the F-006 table. The §6 statement and `r1-ready.sh` carry the CAND literal (`RUNBOOK.md:319`,
   `r1-ready.sh:41`); the sentence itself need not change.
2. **Is pinning sufficient?** For bytes, yes. P2 must also assert mechanically that the drop-in change is comment-only
   and that the dependency set is unchanged, and the false "unchanged" statements must go (F-003). P3 needs the
   resolver pre-check and P3b the `siteDesign` assertion (F-002). `npm ci` with the new lock is covered by S4's
   `build-n` (the build does its own `npm ci`, `release.mjs:1679`).
3. **Does the build depend on DB state?** Yes: F-002, with citations. Production must resolve `classic` from `db`;
   assert it before the build and in P3b; promote is only the backstop.
4. **Is rerunning `m119-life.sh` on a copy of the off-host production dump within authorisation?** Yes. It reads a
   file already on streamanator, never production; it is the same source and treatment as the 22 Dec lifecycle and the
   8 Dec m119 rehearsal. A DEV backup cannot replace it: DEV is at ledger 119 (no 118 state, so no row 5a, no `base`
   check) and DEV stores `footy-record` (the build would not be Classic). **Recommend the production-dump copy as the
   only required source**; an existing DEV backup file is at most an optional negative control for the P3b design
   assertion. Conditions: new `W`; the dump named by file and sha256 with its `.verified-` marker; mode 700; deleted
   with its cluster; a disclosed, edited copy of `m119-life.sh` under the new evidence folder (F-006).
5. **D-R5 procedural?** Confirmed. The CAND-M wrapper compares the live ledger with the profile only
   (`prod-stage.sh:127-139`, `:339-352`); nothing under `tools/v2/gap029-ops*` reads the release root, `current`,
   `release.json` or `migrationHead` (pattern search, zero matches). After an application rollback to `7d92042f` with
   119 applied, `preflight` at CAND-M passes. A mechanical guard is a candidate-tree change, so an owner decision.
6. **Isolation?** Confirmed for all three forbidden targets, with the side effects and the one DEV-checkout read
   listed in F-007.

## 3. Required plan amendments

1. **S2(g), wrapper rows (F-001).** Renumber so nothing is called row 0. Place the base check **after P2 (row 5) and
   before row 5a**; state that `prep` is a production write and add it to the RUNBOOK writes table; say whether it runs
   inside the hold. Name row 5c's stage or drop it. Acceptance: S4 adds two lifecycle cases, `prep <N>` against a
   simulated production checkout at R0 (want exit 3, the `package-lock differs` STOP) and at N (want exit 0);
   `printed-check.sh` covers the new rows as printed.
2. **S4 and S2(d), site design (F-002).** Remove `--site-design classic` from S4's description and never print it on a
   build row. P3 runs, after `r1_at_cand` and before the build starts,
   `npx --no-install tsx tools/build/resolve-site-design.ts --check` from the checkout and STOPs unless stdout is
   exactly `{"design":"classic","source":"db"}`. P1 counts `^AFLDB_SITE_DESIGN` lines in `.env` and requires 0. P3b
   asserts from `release.json`: `siteDesign.design == "classic"` and `source == "db"`; `migrationHead ==
   "119_draftguru_gate_app_read.sql"`; `migrationLedger.status == "ok"`, `rows == 119`, `last`, `namesDigest ==
   e8692e64…`, `baseRows == 118`, `baseNamesDigest == e3ffb49e…`, `pending == ["119_…"]` (field names as in
   `lifecycle/artefacts/release-a073cdd9612b.json:8-20`). Acceptance: rehearse-d4 gets one passing fixture and one
   refusing fixture per assertion (a `footy-record` record; a `legacy` ledger).
3. **S1 and S2(b), class rule (F-003).** S1 additionally records, from Git objects: the full
   `git diff 7d92042f 3439bb3f -- package.json package-lock.json deploy/afldb.service.d/release-route.conf`; a
   deep-equality check that `dependencies`, `devDependencies`, `overrides` and every lock `packages` entry are equal
   apart from the root `engines`; equality of the drop-in's non-comment, non-blank lines; same/CHANGED for the twelve
   P2 tail files against SERVE and CAND5. P2 asserts the drop-in's non-comment lines are equal at SERVE and CAND. The
   false statements listed in F-003 are rewritten (the bound-tools block stays byte-identical in P5 and rollback).
   Decide and record `ROUTE_SHA` (recommended: keep the installed bytes' hash and reword the RECORD line). Acceptance:
   two negative fixtures in rehearse-d4 (a sixth class path; one pinned blob altered), each a P2 STOP with HEAD
   unchanged.
4. **S2(f), rollback (F-004).** P1 asserts the serving release.json's `migrationHead ==
   "118_fixtures_unconfirmed_participants.sql"` (read-only, long before any change). In `links` mode capture the
   rollback output; when the command exits 0, always print the link state and the OWNER RESTART line, then check the
   ledger line and print a distinct result line if it is not the expected text; never abort between the switch and the
   restart instruction. Acceptance: rehearse-d4 section H adds a target release without `migrationHead` and shows the
   restart instruction is still printed.
5. **S2(b), DEV identity (F-005).** Rename or reword the pin so P2 prints only what it checks (CAND-M's own
   application tree equals the pin). Keep the ancestry chain through DEV5 and CAND5. RUNBOOK §1 and §5 gain a
   precondition, stated as open: DEV has not served CAND-M; DEV's stored design means a DEV build is not the Classic
   bundle. The return file carries it to the owner next to "644 paths not independently reviewed".
6. **S2(a) and S5, harness literals (F-006).** Take the F-006 table as the checklist. `BASE`/`OPPREP` become a `main`
   that descends from CAND-M. **Keep one harness on the old dependency tree on purpose**: the m119 rehearsal should
   run CAND-M's `migrate.ts` on `node_modules` installed from lock `984b4422`, and rehearse-d4 should show
   `release.mjs check-node-modules` on that tree against the `b00efd0c` lock, because that is production's state after
   P2. Record the result either way; a mismatch there is a finding to escalate, not to patch.
7. **Plan §3, ordering and isolation (F-006, F-007).** State: S3 completes before commit A. List the F-007 side
   effects; rename the m119 workspace and delete it at S11 (the harness leaves it in place); state in the return file
   that docker and a systemd user unit were used on streamanator, as on 8 Dec.

## 4. Work the plan implies but does not state

- `PKT/PINS.md` §2 (class C table, `:52-66`), §2a (bound tools) and §3 (owner-path pins `P_ACCEPT`, `P_PHASE4`,
  `P_BACKUP`, `P_OWNERCHECKS`, `:125-142`): re-check byte identity at CAND-M and at T, or record what moved.
- `documentation/plans/_index.md`: regenerate with `node .phaneslight/scripts/cli.js doc-index` after this file and
  the plan change (never by hand).
- `PKT/RUNBOOK.md` §4 writes table and §1 "what CAND changes": the `prep` write, the P2 tail same/CHANGED facts, the
  site-design build input.
- `CHANGELOG.md`: one operations line is warranted if the packet's P2/P3b/rollback behaviour changes as above.

## 5. What this review did not check

Any value that needs Git or a shell (plan §1 facts, digests, blob hashes, path counts); the real production
release.json, `.env` and stored design; `r1-m119-migrate.sh`, `r1-ready.sh` and `rehearse-d4.sh` beyond the lines
cited; `succ4-block-test.sh`; the D-R2 and D-R3 source records (S7, S8).
