# AFLDB-ISSUE-412 r2: reviewer fix plan for S2-F1 (HIGH), resolution guard on unqualified Node majors

Reviewer duty B (plan, not a fix). Date 2026-12-22. Worktree `D:\dev\afldb-issue-412b`. Read-only inspection; no
command was run. Everything below was re-read from disk; the Node 26 loader internals were NOT (see section 7).

## 1. Decision

**Candidate A, accepted. Candidate B rejected as out of scope** (a redesign of a security boundary against Node
internals the repository cannot confirm). The guard refuses to install on any Node major other than 22. It can then
never half-run: today on Node 26 it installs, sets the `afldb.rehearsal.resolution` anchor
(`rehearsal-resolution-guard.mjs:92`), satisfies `assertRehearsalResolution` (`rehearsal-package.mjs:544-549`) and
still lets an unbound `.node` through. S2-F2 (MED) is the same edit and closes with it. S2-F3 (LOW) creates no work.

Line drift against the brief: `installResolutionGuard` is `:77-93` on disk and the `registerHooks` gate is `:78`
(the brief said `:61-98` / `:83`).

## 2. Code edit (one file plus its declaration)

`tools/v2/rehearsal-resolution-guard.mjs`

- After `:13` (`const refuse = ...`) add:
  - `export const QUALIFIED_NODE_MAJORS = Object.freeze([22]);`
  - `export function assertQualifiedNode(version = process.versions.node)`: parse with
    `/^v?(\d+)\.\d+\.\d+/`; if the major is not in the list (NaN included) throw
    `new Error(\`Rehearsal runtime refused: Node ${version} is not a qualified major (22)\`)`.
- `:78`: insert `assertQualifiedNode();` as the FIRST statement of `installResolutionGuard`, before the existing
  `registerHooks` check, which stays. Call it with no argument: the parameter is a test seam for the pure helper
  only; no environment variable, flag or policy field may select the version.
- **The message must not contain the string `Rehearsal resolution refused`.** Fifteen real-interpreter tests assert
  on that string; a shared message would let every negative test pass vacuously on Node 26 if a gate were later
  removed.
- Keep the module self-contained (no import of `tools/dev/test-preflight-core.ts`): the guard is a required member
  of the bound package inventory (`rehearsal-package.mjs:239`).

`tools/v2/rehearsal-resolution-guard.d.mts`: add `export const QUALIFIED_NODE_MAJORS: readonly number[];` and
`export function assertQualifiedNode(version?: string): void;`.

## 3. Ruling on the tests (extends round-1 D1; call it D1-N)

A title-named declaration on non-22 majors **is legitimate**, on these grounds and conditions:

- The key is `process.versions.node` major, a fixed fact of the runtime, not a capability probe. D1's bar was "never
  a probe"; this meets it.
- D1 required a failed portability attempt first. That attempt is Candidate B, ruled out above.
- Node 22 is the only supported runtime (`deploy/afldb.service:29`, `EXPECTED_NODE_MAJOR`,
  `tools/dev/test-preflight-core.ts:16`), and Linux runs 22: **no Linux test changes status or title.**
- After A the positive cases cannot pass on Node 26 by design. Fifteen permanent failures there would bury genuine
  ones; they are declared, counted as skipped (never as passed) and documented.
- Compensating coverage is mandatory, not optional: T2 below executes the real refusal on the non-22 lane.

## 4. Test edits: `tests/db-test-rebuild.test.ts`, describe `real interpreter resolution boundary` (`:507-732`)

Import `assertQualifiedNode, QUALIFIED_NODE_MAJORS` at `:11`. Inside the describe define
`const qualified = QUALIFIED_NODE_MAJORS.includes(Number(process.versions.node.split('.')[0]));` and
`const N22 = qualified ? '' : \` [requires Node 22: the resolution guard refuses to install on Node ${process.versions.node}]\`;`.

Gate ONLY the 15 cases that spawn Node through the guard, by `it.skipIf(!qualified)` and appending `${N22}` to the
title (empty on 22, so Linux titles are byte-identical). `it.skipIf(..).each(..)` is already used at
`tests/afl-api-lineup.test.ts:662`.

- `:568` each x3, `:573`, `:579`, `:586` each x3, `:595` each x3, `:602`, `:609`, `:617`
- `:711`: condition becomes `!linkSupport.hardlink || !qualified`

Do NOT gate the 8 Python cases (`:624`, `:630` x2, `:638`, `:673`, `:682`, `:690`, `:699`); they never load the
guard and must keep running on every major. Do not use a describe-level skip.

New tests, same describe:

- **T1a** `the guard qualifies exactly the supported Node major`:
  `expect([...QUALIFIED_NODE_MAJORS]).toEqual([EXPECTED_NODE_MAJOR])` (import from `tools/dev/test-preflight-core`).
- **T1b** `refuses every unqualified or unparseable Node version, and accepts 22.x`: `22.23.2`, `22.24.0`, `v22.0.0`
  do not throw; `26.13.1`, `24.0.0`, `20.19.0`, `21.7.3`, `220.0.0`, `2.22.0`, `''`, `'garbage'` throw
  `/^Rehearsal runtime refused: Node .* is not a qualified major \(22\)$/`, and the message does not match
  `/Rehearsal resolution refused/`. Runs on every major.
- **T2** `it.skipIf(qualified)` titled
  `[requires a non-22 Node: the qualified major has nothing to refuse] the real interpreter refuses to install the guard before the entry runs`:
  `realFixture('mjs')`, entry writes the sentinel then logs `application`; expect `status !== 0`, stderr contains
  `Rehearsal runtime refused`, stdout lacks `application`, sentinel absent. This is the regression test for the
  HIGH on the lane where it occurred.
- **T3** gated like the 15, `refuses an unbound .node addon on the runner-style CommonJS TypeScript path before it is loaded`:
  `realFixture('ts')` with the `{"type":"commonjs"}` package.json as at `:575`; put junk bytes at
  `join(f.src, 'addon.node')` and do NOT bind it; run `const a: unknown = require('./addon.node');`; expect
  `status !== 0` and stderr contains `Rehearsal resolution refused`. A bypass yields a dlopen error instead, so the
  test discriminates. **If T3 fails on Node 22, stop and return to the reviewer: that is a new HIGH, not a test to
  adjust.**

Nothing is deleted or weakened. Existing assertions are untouched.

## 5. Other callers under A (verified on disk)

| Caller | Effect |
|---|---|
| `tools/db/rebuild-test.ts:1765-1776` (`rehearsalSpawn`) | None. Children run `r.node`, the content-bound binary. A non-22 `r.node` now refuses at preload, which is the intent. |
| `rehearsal-package.mjs:596-605` (`launchRehearsal`) | None. `:600` already refuses unless `process.execPath === r.node`. |
| `tools/v2/isolated-pg.ts:140` / `guardedListenerTool` (`rehearsal-package.mjs:560-573`) | None. It never installs the guard; it only detects one. Unguarded `isolated-pg` on a Node 26 workstation still returns `undefined` at `:564` and behaves as now. With the guard preloaded on Node 26 the process now dies at preload, before `isolated-pg` runs: fail closed. |
| `rollover-proposed-state.ts` | No reference to the guard or `resolutionLaunch` under `tools/`. Unaffected. |
| Retained rehearsal packages | Carry their own bound copy of the guard under `source_root`. Unaffected; only newly built packages get the check. |

## 6. Verification (smallest first; all in `D:\dev\afldb-issue-412b`, DB-free)

1. Windows Node 26: `npx vitest run tests/db-test-rebuild.test.ts -t "real interpreter resolution boundary"`
   Expect 0 failed; 16 skipped, each title carrying `[requires Node 22: ...]`; T1a, T1b, T2 and the 8 Python cases
   pass (the symlink case may be a link-support skip as today).
2. Windows Node 22.24: `& 'D:\tmp\test-infra-20261222\node22\node_modules\node-win-x64\bin\node.exe' node_modules\vitest\vitest.mjs run tests/db-test-rebuild.test.ts -t "real interpreter resolution boundary"`
   Expect 0 failed; only T2 newly skipped; the runner-style case `:573` and T3 pass.
3. Whole file on both. Node 26 was 1167 / 1 / 3; expect **1156 passed / 0 failed / 19 skipped** (1175 tests).
   Node 22: +3 passed, +1 skipped, 0 failed against its own prior run.
4. Linux (streamanator, Node 22.23.2 first on PATH, fresh disposable workspace): the same whole-file run, then the
   documented database-free suite. Expect step 3's Node 22 delta and no title change in any pre-existing test.
5. `npx tsc --noEmit` (the `.d.mts` change), then `tests/workflow-preflight.test.ts` unchanged and green.

## 7. Not verified by the reviewer

The Node 26 mechanism (`loadCJSModuleWithSpecialRequire`, `kShouldSkipModuleHooks`) is the worker's finding; it is
Node-internal and cannot be confirmed from the repository. The plan does not depend on it: A is correct whether or
not the mechanism is exactly as described. Whether Node 24 shares the bypass is unknown and irrelevant under A.

## 8. Records the plan implies

- `CHANGELOG.md` Unreleased: the rehearsal resolution guard refuses unqualified Node majors (operations behaviour).
- `docs/testing.md` section 7 (or a short Node subsection beside it): the `[requires Node 22: ...]` declaration,
  count 16 off Node 22, plus T2's inverse declaration (1 on Node 22). Update the skip reconciliation totals.
- ISSUE-412 record: S2-F1/F2 disposition, D1-N ruling, the before/after totals from section 6.
- Follow-up, orchestrator to decide (reviewer recommends a separate tracked issue, since it is a standing
  architectural limitation): the guard must be requalified (Candidate B) before any move off Node 22.

## 9. Risk

- Introduced by the change: **LOW.** One throw ahead of existing logic; Node 22 path is otherwise byte-identical in
  behaviour. A developer who ran guarded tooling by hand on Node 26 now gets a clear refusal instead of a partial guard.
- Residual after the fix: **LOW.** Qualification is by major, so a future 22.x minor that changed CJS loading would
  not be refused; real runs are content-bound to 22.23.2, Linux keeps the LD_AUDIT backstop, and `:573` plus T3
  would fail on such a minor. Windows has no LD_AUDIT equivalent and remains non-authoritative.
- Coverage: 15 guard cases no longer execute on Node 26. Accepted under D1-N; they tested a guard that was not
  sound there.
