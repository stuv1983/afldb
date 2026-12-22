# R414: independent security review of ISSUE-414 Candidate B hardening

Subject: `claude/on-414-hardening` head `dd93b30d3e20ba43dd0fbf25ace71e4900261a66`, diff `origin/main..dd93b30d`
(merge base `84662707`). Read-only review: no edits, no test runs, no DEV or production contact. Everything below is
from reading the code, the installed tsx 4.23.12 / esbuild 0.28.2 in `D:\dev\afldb-on-414\node_modules`, and the
committed evidence. Claims about Node internals that I did not execute are marked "by reading".

## Verdict: MERGE-WITH-FIXES

CRIT 0, HIGH 0, MED 3, LOW 5, INFO 7.

I found no bypass that the change claims to close and leaves open, no exception path that lets a load through, and no
way to undo the `process.dlopen` lock by replacing the property. The fixes are about test coverage of the central
wrapper, one missing native-load builtin, and wording. None needs a redesign. MED-3 is a condition on the next real
rehearsal, not on the merge.

Checked and confirmed:
- The guard bytes at `dd93b30d` have sha256 `bcc2fb26…c706`, the same digest printed in
  `runs/c1b-40923ff3/vectors-c1b-current-v22.23.2.txt`. `git diff 40923ff3 dd93b30d -- tools tests` is empty. So the
  45/45 and 1,201 / 0 / 1 evidence does apply to this branch's code.
- esbuild 0.28.2 `lib/main.js:2088` reads `ESBUILD_WORKER_THREADS` at module load, and the guard sets it (line 161)
  before tsx, and so esbuild, is imported (line 165). With it set, `transformSync` uses `runServiceSync`
  (`execFileSync` of `ESBUILD_BINARY_PATH`), with no worker.
- tsx 4.23.12 uses `worker_threads` only for `MessageChannel` and `isMainThread`; it constructs no `Worker`.
- Recursion stop: the fallback `createRequire(anchor).resolve()` re-enters the wrapped chain with
  `parent.filename === anchor`, and both stacked wrappers rethrow there. No infinite loop.
- Fail-closed paths in the new code:
  - a non-`MODULE_NOT_FOUND` error from the original resolver is rethrown;
  - a refusal inside the fallback loop is rethrown (it has no `code`), so it does not fall through to the next root;
  - a non-string `found` makes `pathToFileURL` throw;
  - `process.dlopen(m, undefined)`, a relative name, and a `\\?\UNC\…` path all fail `path.isAbsolute` and refuse;
  - a failure anywhere in `lockNativeAndThreads` rejects the preload's top-level await, so the entry never runs.

---

## MED

### MED-1: the central fix (`guardCJSResolution`) has no executing regression test at this head
`tools/v2/rehearsal-resolution-guard.mjs:100-115`, `:156`, `:168`; `tests/db-test-rebuild.test.ts:663-691`.

The six tests aimed at the translator path are the four "runner-style CommonJS TypeScript path refuses …" cases and
the two "unbound addon required by CommonJS that mjs/ts loads" cases. They map to reproducer vectors N5, N7, N10, R10,
N11 and N12. README §4 shows all six already `ok` on the base guard on Node 22, because the sync resolve hook covers
that path there. On Node 24/26 they are declared skips, because the lists stay `[22]`.

Failure scenario: delete both `guardCJSResolution()` calls and the whole suite stays green on every major that runs
it. A later edit can break or remove the wrapper unnoticed until requalification. The only proof is the one-off
`nogate` reproducer runs.

Fix: add tests that discriminate on Node 22, using paths where only the wrapper acts. By reading, `require.resolve`
calls `Module._resolveFilename` directly and never the `registerHooks` hook. Please confirm that on 22.23.2.
- `require.resolve('ambient')` in a `.cjs` entry must fail with `Rehearsal resolution refused`. On base it returns
  the path.
- `console.log(require.resolve('bound'))` must print the bound dependency path. On base it is `MODULE_NOT_FOUND`,
  because there is no bound-root fallback outside the hook.
- `require('node:module')._resolveFilename('./addon.node', module)` on an unbound addon must refuse.
- `require.resolve('bound')` after the dependency's bytes change must refuse.

Also add one sentence to README §5: on a `[22]` branch the six translator-path tests do not discriminate, and the
reproducer is the only evidence for them.

### MED-2: the denylist misses `crypto.setEngine` (and the TLS engine options); "exactly the builtins" is overstated
`rehearsal-resolution-guard.mjs:14-17`; test title at `tests/db-test-rebuild.test.ts:762`; `docs/testing.md`
("check every native image"); README §6 last bullet.

By reading the Node documentation, not executed: `crypto.setEngine(engine)` accepts "an id or a path to the engine's
shared library" and loads it through OpenSSL, with no `process.dlopen`. `tls.createSecureContext` and `https` take
`privateKeyEngine` and `clientCertEngine`, which do the same. This is the same class as `node:sqlite`
`loadExtension`: bound code hands a path to a builtin that maps a shared object. It exists on Node 22. The guard
cannot refuse `node:crypto` wholesale, because it uses it itself.

Failure scenario: `require('node:crypto').setEngine('/path/unbound.so')` reaches the dynamic loader with no JS-layer
refusal. In a real Linux policy-v3 rehearsal the LD_AUDIT auditor still refuses the image, exactly as for S1/S2. The
fixture policy has no auditor.

Fix:
1. In `lockNativeAndThreads`, replace `setEngine` on the `node:crypto` exports object with a refusing function. Use
   the same non-writable, non-configurable pattern, before the existing `syncBuiltinESMExports()` call.
2. Add a reproducer vector and a test for it through `require`, a named ESM import and `process.getBuiltinModule`.
3. Reword the test title and docs from "exactly the builtins that load native code without process.dlopen" to "the
   builtin modules found to …".
4. In README §6, say that these stay with the native auditor and not the JS layer: the TLS engine options,
   `OPENSSL_CONF`, and glibc's own lazy loads (NSS modules on `dns.lookup` or `os.userInfo`, gconv).
5. In `docs/testing.md`, change "check every native image" to "check every addon handed to `process.dlopen`".

Candidates I considered for Node 22:

| Class | Candidates | Status |
|---|---|---|
| Native load without `process.dlopen` | `node:sqlite`; `node:ffi` (absent on 22) | covered |
| Native load without `process.dlopen` | `crypto.setEngine`; TLS `privateKeyEngine` / `clientCertEngine` | gap (this finding) |
| Native load | `process.dlopen`; `Module._extensions['.node']`; `import` of `.node` | covered |
| Native load | `process._linkedBinding`; `process.binding` | no file load |
| Code outside the preload | `worker_threads.Worker` | covered |
| Code outside the preload | `child_process`, `cluster`, `process.execve`, `process.binding('spawn_sync')`, `node:test` `run()` | not covered, by design (INFO-2) |
| Arbitrary bytes | `vm`, `eval` / `Function`, `Module.prototype._compile`, `node:repl`, `node:inspector` `Runtime.evaluate`, `WebAssembly` / `node:wasi`, a later `module.register` / `registerHooks` | documented out of scope |
| Arbitrary bytes | `module.enableCompileCache` / `NODE_COMPILE_CACHE` | not covered (INFO-5) |
| No native load found | `v8`, `zlib`, `dns` (c-ares), `sea`, `trace_events` | none |

### MED-3: the Node 22 behaviour change is unproven in a real rehearsal
`rehearsal-resolution-guard.mjs:161` and `:100-115`.

The repository `package.json` has no `"type"`, so the rehearsal tools are CommonJS TypeScript. By reading, tsx 4.23.12
on 22.23 uses in-thread `registerHooks` and `transformSync`. Before this change a guarded process kept one esbuild
worker with one long-lived service child. Now every TypeScript module costs one `execFileSync` of the esbuild binary,
with a 16 MiB stdout cap, in every guarded process. That includes each `rehearsalSpawn` child:
`tools/db/migrate.ts`, `privileges.ts`, `isolated-pg.ts` and `rebuild-test.ts`.

Each `require` of a not-yet-cached module is also hashed up to four times: two stacked wrappers and two sync hooks.

I see no hang and no correctness path that changes results. The esbuild binary was already exec'd by the worker's
service before this change. But the author's evidence is fixture-level only (README §6, first bullet). Nothing
measures the slowdown or exercises LD_AUDIT policy v3 together with the new exec pattern.

Fix: before the hardened guard is relied on for a real ISSUE-316/320 rehearsal, run one end-to-end rehearsal on
streamanator, Node 22.23.2, with a policy-v3 package. Record wall time against the previous run. Record that as a
follow-up in the ISSUE-414 ledger text.

---

## LOW

### LOW-1: `checkedNative` checks a normalised path but hands the raw argument to `dlopen`
`rehearsal-resolution-guard.mjs:88-93`, `:125`, `:127`.

`pathToFileURL(p)` then `fileURLToPath` collapses `..` lexically. The original `filename` goes to the real `dlopen`,
where the kernel resolves `..` physically. `process.dlopen(m, '/bound/link/../x.node')` with `link` a symlink checks
`/bound/x.node` and maps a different file. `String(filename)` is also evaluated separately from the value passed on.

`Module._extensions['.node']` always passes a resolved, normalised path, so this needs a direct `process.dlopen`
caller. LD_AUDIT backstops it on Linux.

Fix: in `checkedNative`, refuse unless `fileURLToPath(pathToFileURL(p)) === p`, and return the checked string. Pass
that string to the original `dlopen`, re-prefixing `\\?\` on win32, instead of the caller's argument.

### LOW-2: `require.resolve` semantics change for bound code
`rehearsal-resolution-guard.mjs:104-112`.

- A probe of an existing but un-inventoried file now throws an `Error` with no `code`. Before, it returned the path.
  Code written as `try { require.resolve(x) } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e }` now aborts.
- `require.resolve(bare, { paths })` that misses now falls back to the bound roots and ignores `paths`.

Both fail closed. `git grep` finds no `require.resolve` in `tools`, `src`, `packages` or `deploy`. esbuild's own
probe is short-circuited by `ESBUILD_BINARY_PATH`.

Fix: document both in the function comment. Optionally skip the fallback when `options?.paths` is given.

### LOW-3: the README cites commits that are not on this branch
`docs/v2/evidence/issue414-candidate-b-20261222/README.md` §0, §4, §5.

It names branch `claude/on-414` and SHAs `98ca5b3c`, `40923ff3`, `8c6ae2f1` and `1ece59c7`. It also ships
`runs/c2-8c6ae2f1/` with the row "B at `8c6ae2f1` (lists `[22, 24, 26]`), as committed: 45/45". On the hardening
branch the commits are `2df315fc` and `37277d27`, and the lists are `[22]`. A reader of `main` could take 24/26 as
qualified.

Fix: add a header note with three points.
- This branch carries the hardening as `2df315fc` + `37277d27` (guard sha256 `bcc2fb26…c706`, identical to
  `40923ff3`).
- `8c6ae2f1` is not merged.
- The `c2-8c6ae2f1` runs describe a proposal only.

### LOW-4: "no guarded workflow starts a worker" was checked over repository sources only
README §6, third bullet; guard comment `:120-121`.

The bound search root is the whole `node_modules`. Among direct production dependencies, `next` has 10 files that
reference `worker_threads`. `postgres`, `nodemailer` and `qrcode` have none. No file under `tools/` imports `next`.
Some `src/lib` and `src/db/queries` modules do, for example `src/lib/site-design.ts` and
`src/db/queries/app-health.ts`. I did not trace whether a rehearsal tool imports one of them, and I did not check
transitive dependencies. A worker constructed lazily on such a path would now be a hard refusal mid-rehearsal. That
fails closed, but it would be a new failure.

Fix: state the grep's scope in the README. The MED-3 end-to-end run settles it.

### LOW-5: reproducer gaps that matter for requalification
`guard-vectors.mjs`.

No vector covers `require('node:sqlite')` or `require('node:ffi')` from a runner-style CommonJS TypeScript entry. On
Node 24 and later, the translator's `require` skips `Module._resolveFilename` for `node:` specifiers. By reading, it
goes to `cascadedLoader.getModuleJobSync`, where the hooks should refuse it. That is not demonstrated: S1 and F1 use
`.cjs` entries, which take the authentic loader.

There is also no vector for the same builtins required by a bound `.cjs` that ESM imports, and none for
`crypto.setEngine`.

Fix: add S3, F5 and E1 before any major is added to the lists.

---

## INFO

**INFO-1: the lock stops replacement, not deliberate code.** This is unchanged by the branch. Guarded code can still
subvert the check without touching `process.dlopen`:
- import the guard module by URL and call its exported `initialize()` with a permissive policy;
- reassign `Module._resolveFilename` or `Module._extensions['.node']`;
- monkey-patch `fs.readFileSync`, `lstatSync` or `realpathSync`. The guard's `import * as fs` bindings follow any
  `syncBuiltinESMExports()` call, which the guard now makes itself;
- poison `require.cache`.

All of these fall under the header's "reviewed code must not deliberately unregister hooks". The test title
"process.dlopen cannot be replaced to step around the native check" is accurate only in that narrow sense.

**INFO-2: an unguarded Node child is still one call away.** `child_process.spawn(process.execPath, [file])`, `-e`,
`cluster` with changed `execArgv`, and `process.execve` all start one. It is the JavaScript twin of W1-W4. It was out
of scope before and still is. The RETURN lists it; README §6 does not. Add it to README §6. `fork()` and the bound
`rehearsalSpawn` do carry the preload.

**INFO-3: only the main thread is locked.** The async hooks thread is not. Only loader code runs there (the guard,
and tsx if it registers), so this is the same exposure as before.

**INFO-4: the `Module._extensions['.node']` wrapper is redundant.** The locked `dlopen` sits behind it, so its test
(N9) passes with that wrapper removed. That is acceptable.

**INFO-5: the on-disk V8 compile cache is not bound.** `module.enableCompileCache()` / `NODE_COMPILE_CACHE` would
execute cached bytecode that is not in the inventory. The launcher builds its environment explicitly, so the variable
cannot arrive from outside. Consider refusing at install if `process.env.NODE_COMPILE_CACHE` is set, as cheap
hardening. Not verified.

**INFO-6: two existing weaknesses are untouched.**
- The file can be swapped between the resolve-time hash and Node's own read.
- The `--import=<url>` single-argument form would not match the check at `:173`. The launcher never emits that form.

**INFO-7: two of the three `node:ffi` tests are vacuous on Node 22.** The builtin is absent there. The test comment
says so; no change needed.

---

## Test adequacy summary (24 new tests, as they run at this head on Node 22)

| Tests | Count | Would fail with the wrapper removed? |
|---|---|---|
| Direct `process.dlopen`; direct `_extensions['.node']`; `dlopen` not replaceable | 3 | Yes (the second only through the `dlopen` lock) |
| Worker through named import, namespace import, `require`, `getBuiltinModule` | 4 | Yes; the named import also proves `syncBuiltinESMExports` |
| `node:sqlite` through `require`, `getBuiltinModule`, `import()` | 3 | Yes |
| `node:ffi` through `getBuiltinModule` | 1 | Yes |
| `node:ffi` through `require`, `import()` | 2 | No on 22 (builtin absent) |
| Translator path (N5, N7, N10, R10, N11, N12) | 6 | No on 22; skipped on 24/26 (MED-1) |
| Controls: bound addon reaches the loader (3), bound loads still work (1) | 4 | Not applicable; they guard against false refusals |
| `REFUSED_BUILTINS` pin | 1 | Pin only |

So 11 discriminate, 8 do not on the only major that runs them, and 5 are controls or a pin.

## Would the requalification commit (`8c6ae2f1`) be safe on top later?

Not on this evidence alone. Nothing in the hardening makes it mechanically unsafe: adding 24 and 26 to both lists
turns the six translator-path tests into real, discriminating coverage on those majors. Before it lands:

1. Fix MED-2 and LOW-5. The denylist and the reproducer must cover `crypto.setEngine` and the translator-path
   `node:` requires on 24 and 26.
2. Run an end-to-end rehearsal with LD_AUDIT policy v3 on each major to be qualified (MED-3). On 24/26 the JS layer
   is the only thing between the translator `require` and `dlopen` when the auditor is absent.
3. Accept that the translator dependency is fragile. The closure rests on Node continuing to call the
   monkey-patchable `Module._resolveFilename`, which Node's own source marks "TODO: do not depend on". A minor
   release inside a qualified major could reopen N1/N5/N6/N7/N12 silently. The runtime record binds the Node binary
   by content, so the rule should be written down: a new Node binary of any version requires a fresh boundary and
   reproducer run before a runtime record is issued. Qualification by major alone is weaker than that.
4. Decide about the inverse refusal test, which then runs on no host. Either keep it alive with a version test seam
   or accept the loss explicitly.

The owner's bar was "equivalent VERIFIED protection". Fixture-level parity is shown. Rehearsal-level parity is not.
