# AFLDB-ISSUE-414: review R414 round 2 N-1 and the Node-22-only docs (stream T, cycle 23 Dec 2026)

Owner position unchanged: Node 22 is the only qualified runtime. The requalification branch `claude/on-414`
(`8c6ae2f1`) was not adopted, rebased or touched. Both qualified lists stay `[22]`.

## 1. N-1: `process.binding('crypto').setEngine` (commit `df774186`)

**Confirmed by execution** (`captures/probe-binding-node22-unguarded.txt`, Node v22.23.2, no guard): `process.binding('crypto')`
is allowed (DEP0111 warning only), returns the same object on every call, carries `setEngine` as a writable,
configurable own property, shares the native `SecureContext` prototype the guard already locks, and
`setEngine('/nonexistent/engine.so', 0xFFFF)` returns `false` (it reaches OpenSSL's engine loader). `process._linkedBinding('crypto')` is refused by Node.

**Change** (`tools/v2/rehearsal-resolution-guard.mjs`, `lockNativeAndThreads`): at install the guard reads the binding
once (with `process.noDeprecation` set for that one call, then restored, so no DEP0111 reaches a guarded process),
locks its `setEngine` to the same non-writable, non-configurable refusal as `crypto.setEngine`, and the install-time
self-check now also requires that lock and that `process.binding('crypto')` still returns the locked object. After
review RT LOW-3 the lookup fails closed: only a missing `process.binding` or the permission model's `ERR_ACCESS_DENIED`
(no code can reach the binding then) leave nothing to lock; any other throw, a non-object, or a binding without its own
function `setEngine` while `crypto.setEngine` exists refuses the install (pure-helper test in `db-test-rebuild`). It is strictly additive:
no existing lock, rule or qualified major changed.

**Tests** (`tests/db-test-rebuild.test.ts`, all `[requires Node 22]` off the qualified major):
- refuses an OpenSSL engine through `process.binding('crypto').setEngine` from CommonJS and from ESM, and the lock cannot
  be replaced (assignment and `defineProperty` both attempted);
- control: without the guard the same probe prints `replaced` and `reached false` (it reaches the engine loader), so a
  refusal under the guard is the lock and not a probe that never got there;
- the existing ordinary-TLS control also asserts that no `DEP0111` text reaches a guarded process.

**Discrimination** (`t414.txt`, `captures/n1-test-results.txt`): with the guard of `8aaf8be0` put back in the checkout,
`db-test-rebuild` is 1,218 passed / **2 failed** / 1 skipped, the two failures being exactly the two new refusal
tests; the control and the DEP0111 assertion pass under both guards. With the branch guard: **1,220 / 0 / 1**, exit 0.

## 2. Other checks (Linux, Node 22.23.2, branch head)

| Run | Result |
|---|---|
| `tests/db-test-rebuild.test.ts` | 1,220 passed, 0 failed, 1 skipped (the inverse refusal test, `[requires a non-22 Node]`), exit 0 |
| same with the `8aaf8be0` guard | 1,218 / 2 / 1, exit 1 (section 1) |
| `tests/workflow-preflight.test.ts` | 92 / 0 / 0, exit 0 |
| reproducer `docs/v2/evidence/issue414-candidate-b-20261222/guard-vectors.mjs` (current) | `pass=61/61 runtime-refused=0 gaps=none`, exit 0 (`captures/guard-vectors-current-node22.txt`) |
| Windows 11, Node 26.13.1 (non-authoritative), `db-test-rebuild` | 1,160 / 0 / 61: 58 `[requires Node 22]` declared skips (was 55), 3 platform skips, inverse refusal test passed (`captures/db-test-rebuild-windows-node26.txt`) |

## 3. Documentation brought in line with the Node-22-only state (commits `df774186`, `78f6ee79`)

- `docs/testing.md` §1: the engine list names the N-1 lock; the reproducer is described as the vector list of
  22 Dec, with N-1 tested in `db-test-rebuild` (this evidence); the declared skip count off Node 22 is 58 (42 further
  boundary tests). §7: 58 guard-spawning cases on Node 26.
- `docs/architecture.md` §2: the workstation row said Node 22.21.0; it runs 26.13.1 (checked 23 Dec), which the test
  preflight and the guard refuse (quick feedback only). The DEV host row states 22 as the only supported major.
- `docs/deployment.md`: `>=20.9` is only Next.js 16's own floor (checked by `sync-dev.ps1 -Issue107Gate`), not the
  supported runtime.
- Not edited: the 22 Dec Candidate B evidence README (historical; its surface table row for `process.binding` records
  N-1 as open at that time).

## 4. Still open on ISSUE-414 (unchanged)

The R414 MED-3 condition (one end-to-end policy-v3 rehearsal on Node 22.23.2 before relying on the hardened guard for an
ISSUE-316/320 rehearsal) and every requalification step for another major.
