# Evidence: AFLDB-ISSUE-414 Candidate B, rehearsal resolution guard on Node 24 and 26 (22-23 Dec 2026)

Stream G of the 22-23 Dec overnight cycle. Branch `claude/on-414` from origin/main `4c39faa9`. No production contact, no
shared database, no PostgreSQL cluster (everything here is DB-free).

> **Mapping (read first; review R414 LOW-3).** This evidence ships on `claude/on-414-hardening`, which carries the
> hardening WITHOUT the requalification. There `QUALIFIED_NODE_MAJORS` and `LAUNCHER_QUALIFIED_NODE_MAJORS` stay `[22]`:
> **Node 24 and 26 are not qualified on this branch.** Commit map: `98ca5b3c` = `2df315fc`, `40923ff3` = `37277d27`,
> `1ece59c7` = `31e17023`, `2aa0635e` = `dd93b30d` (cherry-picks; guard sha256 `bcc2fb26…c706` at `40923ff3` and
> `dd93b30d`), then the review fixes `a32fe011` and later (section 7). `8c6ae2f1` (lists `[22, 24, 26]`) is a separate
> proposal on `claude/on-414` and is NOT merged; the `runs/c2-8c6ae2f1/` outputs and every "24/26 qualified" row below
> describe that proposal only. The 24/26 runs on this branch use `--variant nogate` (gate removed in a scratch copy).

## 1. Runtimes and host

streamanator (Linux x64), fresh disposable workspace `/mnt/ssd/afldb-overnight-20261222/G` (a clone of the branch;
`npm ci` under Node 22.23.2). Node 22.23.2 is the host's nvm install. Node 24.24.0 and 26.13.1 are the official
linux-x64 tarballs unpacked inside the workspace (`runtimes/`), sha256 checked against nodejs.org `SHASUMS256.txt`
(`runs/node-tarballs.sha256`: the SHASUMS line and the local sha256sum for each; not GPG-verified), never installed
globally. The Windows workstation (Node 26.13.1) was used for quick iteration only (non-authoritative).

## 2. Mechanism (Node 26.13.1 source, `internal/modules/esm/translators`, read from the running binary)

A CommonJS module whose source async `module.register()` hooks customised (the guard registers async hooks; Node >= 23.6
strips types natively, so a `.ts` CommonJS entry reaches the `commonjs-typescript` translator with its source loaded) runs
under `loadCJSModuleWithSpecialRequire`. Its `require`:

- resolves every non-builtin specifier with `CJSModule._resolveFilename(specifier, module)` ("TODO: do not depend on the
  monkey-patchable CJS loader here"), never the `module.registerHooks` resolve hook. So a bare specifier is not given
  the guard's bound-search-root fallback (`Cannot find module 'bound'`, the round-2 finding), and the resolved path is
  not checked;
- loads a `.node` addon with `wrapModuleLoad(specifier, module, false, kShouldSkipModuleHooks)` ("If it gets here in the
  translators, the hooks must have already been invoked in the loader"): they were not, so an unbound addon reaches
  `dlopen` (fail-open). JS and JSON targets still go through the ESM module job, where the guard's async resolve and
  load hooks check them.

Node 22.23.2 takes the authentic CommonJS loader on the same entry, where the sync resolve hook sees everything.

## 3. Reproducer

`guard-vectors.mjs` (this directory). It builds a `realFixture`-style fixture (the real installed tsx and esbuild bound by
content; one bound dependency under a bound search root; one resolvable ambient module that writes a sentinel), spawns
the running interpreter through the real `resolutionLaunch` preload for 45 vectors and classifies each: `ok` (refused by
the guard's own message with nothing reached, or allowed and working), `OPEN` (a refusal vector that was not refused by
the guard), `FALSE-REFUSAL` (a legitimate load that failed), `absent` (the builtin does not exist on that runtime).

```
node docs/v2/evidence/issue414-candidate-b-20261222/guard-vectors.mjs --variant nogate --guard <guard file>
```

`--variant nogate` removes `assertQualifiedNode()` from a copy of the guard so the hooks install on any major and the run
shows what the hooks themselves miss. `--variant current` uses the guard as committed (on an unqualified major every
vector is then `RUNTIME-REFUSED`). `runs/before/guard-4c39faa9.mjs.txt` is the pre-Candidate-B guard (sha256
`6ae71a64…8cfd`).

## 4. Results (Linux; full outputs in `runs/`)

"base" = guard at `4c39faa9` with the gate removed; "B" = Candidate B guard as committed at `8c6ae2f1` (24 and 26
qualified, so no gate removal needed). The `nogate` runs of the B guard at `40923ff3` and `8c6ae2f1` give the same 45/45
on all three majors (`runs/c1b-40923ff3`, `runs/c2-8c6ae2f1`).

| Run | 22.23.2 | 24.24.0 | 26.13.1 |
|---|---|---|---|
| base, gate removed | 37/45, open: W1-W4, S1, S2, N8, N9 | 30/45 | 26/45 |
| base, as committed (gate) | 37/45 (same as above) | 45 runtime-refused | 45 runtime-refused |
| B at `40923ff3` (lists `[22]`), as committed | 45/45 | 45 runtime-refused | 45 runtime-refused |
| B at `40923ff3`, gate removed | 45/45 | 45/45 | 45/45 |
| B at `8c6ae2f1` (lists `[22, 24, 26]`), as committed | 45/45 | 45/45 | 45/45 |

Per vector (base gate removed vs. B):

| Vector | Expect | What | 22 base | 24 base | 26 base | 22 B | 24 B | 26 B |
|---|---|---|---|---|---|---|---|---|
| A1 | allow | ESM .mjs imports bound bare dependency | ok | ok | ok | ok | ok | ok |
| A2 | allow | CJS .cjs requires bound bare dependency | ok | ok | ok | ok | ok | ok |
| A3 | allow | TS (type module) imports bound bare dependency | ok | ok | ok | ok | ok | ok |
| A4 | allow | runner-style CommonJS TS requires bound bare dependency | ok | **FALSE-REFUSAL** | **FALSE-REFUSAL** | ok | ok | ok |
| A5 | allow | runner-style CommonJS TS requires a BOUND .node addon (reaches dlopen, not refused) | ok | ok | ok | ok | ok | ok |
| A6 | allow | CJS .cjs requires a BOUND .node addon (reaches dlopen, not refused) | ok | ok | ok | ok | ok | ok |
| A7 | allow | runner-style CommonJS TS requires a bound relative .ts module | ok | ok | ok | ok | ok | ok |
| A8 | allow | process.dlopen of a BOUND file (reaches dlopen) | ok | ok | ok | ok | ok | ok |
| R1 | refuse | ESM .mjs imports resolvable ambient (unbound) module | ok | ok | ok | ok | ok | ok |
| R2 | refuse | CJS .cjs requires resolvable ambient module | ok | ok | ok | ok | ok | ok |
| R3 | refuse | TS (type module) imports ambient module | ok | ok | ok | ok | ok | ok |
| R4 | refuse | runner-style CommonJS TS requires ambient module | ok | ok | ok | ok | ok | ok |
| R5 | refuse | runner-style CommonJS TS requires unbound relative .js | ok | ok | ok | ok | ok | ok |
| R6 | refuse | runner-style CommonJS TS requires unbound .json | ok | ok | ok | ok | ok | ok |
| R7 | refuse | CJS .cjs require(esm) of an unbound .mjs | ok | ok | ok | ok | ok | ok |
| R8 | refuse | runner-style CommonJS TS dynamic import() of ambient | ok | ok | ok | ok | ok | ok |
| R9 | refuse | CJS .cjs bound dependency with CHANGED bytes | ok | ok | ok | ok | ok | ok |
| R10 | refuse | runner-style CommonJS TS bound dependency with CHANGED bytes | ok | **OPEN** | **OPEN** | ok | ok | ok |
| R12 | refuse | runner-style CommonJS TS bound relative .js with CHANGED bytes | ok | ok | ok | ok | ok | ok |
| A9 | allow | ESM .mjs imports a bound .cjs that requires the bound bare dependency | ok | ok | ok | ok | ok | ok |
| R13 | refuse | ESM .mjs imports a bound .cjs that requires the ambient module | ok | ok | ok | ok | ok | ok |
| R11 | refuse | ESM createRequire(import.meta.url)(ambient) | ok | ok | ok | ok | ok | ok |
| N1 | refuse | runner-style CommonJS TS requires unbound .node addon | ok | **OPEN** | **OPEN** | ok | ok | ok |
| N2 | refuse | CJS .cjs requires unbound .node addon | ok | ok | ok | ok | ok | ok |
| N3 | refuse | ESM .mjs createRequire(import.meta.url) unbound .node addon | ok | ok | ok | ok | ok | ok |
| N4 | refuse | TS (type module) createRequire unbound .node addon | ok | ok | ok | ok | ok | ok |
| N5 | refuse | runner-style CommonJS TS requires unbound addon without extension (resolved .node) | ok | **OPEN** | **OPEN** | ok | ok | ok |
| N6 | refuse | runner-style CommonJS TS: bound dependency requires an unbound .node beside it | ok | **OPEN** | **OPEN** | ok | ok | ok |
| N10 | refuse | runner-style CommonJS TS: bound relative .js requires an unbound .node beside it | ok | ok | ok | ok | ok | ok |
| N11 | refuse | ESM .mjs imports a bound .cjs that requires an unbound .node | ok | ok | ok | ok | ok | ok |
| N12 | refuse | TS (type module) imports a bound .cts that requires an unbound .node | ok | **OPEN** | **OPEN** | ok | ok | ok |
| N7 | refuse | runner-style CommonJS TS requires a BOUND addon whose bytes changed after binding | ok | **OPEN** | **OPEN** | ok | ok | ok |
| W1 | refuse | ESM entry starts a worker (bound .mjs file) that imports ambient | **OPEN** | **OPEN** | **OPEN** | ok | ok | ok |
| W2 | refuse | CJS entry starts a worker (bound .cjs file) that requires an unbound .node | **OPEN** | **OPEN** | **OPEN** | ok | ok | ok |
| W3 | refuse | process.getBuiltinModule('node:worker_threads').Worker (eval worker requires ambient) | **OPEN** | **OPEN** | **OPEN** | ok | ok | ok |
| W4 | refuse | ESM namespace import of worker_threads, Worker evaluates ambient | **OPEN** | **OPEN** | **OPEN** | ok | ok | ok |
| A10 | allow | builtins still load: getBuiltinModule(fs), worker_threads.isMainThread, module.isBuiltin | ok | ok | ok | ok | ok | ok |
| S1 | refuse | require('node:sqlite') DatabaseSync loadExtension of an unbound file | **OPEN** | **OPEN** | **OPEN** | ok | ok | ok |
| S2 | refuse | process.getBuiltinModule('node:sqlite') loadExtension of an unbound file | **OPEN** | **OPEN** | **OPEN** | ok | ok | ok |
| F1 | refuse | CJS require('node:ffi').dlopen of an unbound file | absent | absent | **OPEN** | absent | absent | ok |
| F2 | refuse | ESM import of node:ffi, dlopen of an unbound file | ok | ok | **OPEN** | ok | ok | ok |
| F3 | refuse | process.getBuiltinModule('node:ffi') (no resolve hook runs), dlopen of an unbound file | absent | absent | **OPEN** | ok | ok | ok |
| F4 | refuse | process.getBuiltinModule('node:ffi') DynamicLibrary of an unbound file | absent | absent | **OPEN** | ok | ok | ok |
| N8 | refuse | direct process.dlopen of an unbound file | **OPEN** | **OPEN** | **OPEN** | ok | ok | ok |
| N9 | refuse | Module._extensions['.node'] called directly on an unbound file | **OPEN** | **OPEN** | **OPEN** | ok | ok | ok |

R10 and N6 on base 24/26 loaded nothing (`Cannot find module 'bound'`, the same cause as A4); the classifier counts any
failure that is not the guard's refusal as open. On Node 22 the base guard already missed W1-W4 (a worker thread's loader
is never reached by the preload), S1/S2 (`node:sqlite` `loadExtension`) and N8/N9 (direct `process.dlopen` /
`Module._extensions['.node']`); in a real Linux rehearsal the LD_AUDIT native auditor (policy v3) would still have refused
the native images of W2, S1, S2, N8 and N9, but nothing covered JavaScript in a worker (W1, W3, W4).

## 5. Tests (`tests/db-test-rebuild.test.ts`, `tests/workflow-preflight.test.ts`; vitest, DB-free)

| Commit | Node | db-test-rebuild passed / failed / skipped | exit | workflow-preflight | exit |
|---|---|---|---|---|---|
| baseline (record `../release-gates-runtime-20261222/README.md` §3; not re-measured here) | 22.23.2 | 1,177 / 0 / 1 | 0 | 92 / 0 / 0 | 0 |
| the same record | 24.24.0, 26.13.1 | 1,162 / 0 / 16 | 0 | 92 / 0 / 0 | 0 |
| `98ca5b3c` | 22.23.2 | 1,200 / **1** / 1 (the new ffi test's `getBuiltinModule` expectation was wrong: the guard refuses the id even where node:ffi is absent) | 1 | 92 / 0 / 0 | 0 |
| `98ca5b3c` | 24.24.0, 26.13.1 | 1,163 / 0 / 39 | 0 | 92 / 0 / 0 | 0 |
| `40923ff3` (hardening, lists `[22]`) | 22.23.2 | **1,201 / 0 / 1** | 0 | 92 / 0 / 0 | 0 |
| `40923ff3` | 24.24.0, 26.13.1 | 1,163 / 0 / 39 (`[requires Node 22: …]`: the 16 old and 23 new guard-spawning cases) | 0 | 92 / 0 / 0 | 0 |
| `8c6ae2f1` (lists `[22, 24, 26]`) | 22.23.2, 24.24.0, 26.13.1 | **1,201 / 0 / 1** on each (the 1 skip is the inverse refusal test, which needs an unqualified major) | 0 | 92 / 0 / 0 | 0 |
| `98ca5b3c`, Windows workstation (non-authoritative) | 26.13.1 | 1,160 / 0 / 42 | 0 | | |

On a `[22]` branch the six translator-path tests (N5, N7, N10, R10, N11, N12 equivalents) do not discriminate on
Node 22, where the resolve hook already covers that path, and they are declared skips on 24/26; for them the reproducer
(`nogate` on 24/26) is the only evidence. The resolver wrapper itself is discriminated on Node 22 by the review-fix tests
of section 7.

The 24 new tests: 23 guard-spawning boundary cases titled `AFLDB-ISSUE-414: …` (runner-style CommonJS TS: unbound addon
without extension, changed bound addon, unbound addon behind a bound relative module, changed bound bare dependency;
unbound addon behind CommonJS loaded from ESM `.mjs` and `.ts`; direct `process.dlopen` and `Module._extensions['.node']`;
`process.dlopen` cannot be replaced; worker threads through named import, namespace import, `require`,
`process.getBuiltinModule`; `node:sqlite` through `require`, `getBuiltinModule`, `import()`; `node:ffi` through
`require`, `import()`, `getBuiltinModule`; bound addons still reach the native loader on three paths; bound CommonJS
from ESM, bound relative TypeScript and ordinary builtins still load) plus one pure test pinning `REFUSED_BUILTINS`.

Static checks at `1ece59c7` (same code as `8c6ae2f1`), Windows workstation Node 26.13.1 (non-authoritative; the Linux run queued behind the shared two-slot semaphore for over an hour and was withdrawn): `npm run typecheck` exit 0; `npm run lint:gate` "338 error(s) in 43 file(s) now; the ratchet baseline allows 338 in 43", PASSED, exit 0.

## 6. What is not proven here

- No end-to-end ISSUE-316/320 rehearsal launch was run on any major (it needs a verified package, a runtime record and a
  cluster). The real rehearsal runtime record binds Node v22.23.2 by content; qualifying 24/26 does not make one run there.
- The Linux LD_AUDIT native auditor (policy v3) was not exercised on 24/26 (the fixture policy has no `native_auditor`).
- Behaviour change on Node 22 as well: esbuild's sync API now runs through `child_process` (`ESBUILD_WORKER_THREADS=0`)
  instead of a worker thread, and worker threads are refused in a guarded process. The worker check was a `git grep
  worker_threads` over the repository's own `src`, `tools` and `packages` only (it finds just the guard). It did NOT cover
  dependencies: `next` has 10 files that reference `worker_threads`, and some `src/lib` / `src/db/queries` modules import
  `next`; whether a rehearsal tool reaches one, and transitive dependencies, were not traced (review R414 LOW-4). A worker
  constructed on such a path is now a hard refusal mid-rehearsal (fail closed, but a new failure).
- **Condition on the next real rehearsal (review R414 MED-3, not a merge blocker).** Before the hardened guard is relied on
  for an ISSUE-316/320 rehearsal, run one end-to-end rehearsal on streamanator, Node 22.23.2, with a policy-v3 (LD_AUDIT)
  package: record wall time against the previous run (one `execFileSync` of esbuild per TypeScript module; each new module
  hashed up to four times), and confirm no dependency starts a worker. That run also settles LOW-4.
- The refused-builtin list is a denylist (`ffi`, `sqlite`). A future major that adds another native-code builtin needs
  the reproducer re-run before it is qualified; that is why qualification stays per major. Stricter still (review R414
  point 3): the translator closure rests on Node calling the monkey-patchable `Module._resolveFilename`, which Node's own
  source marks "TODO: do not depend on", so any new Node binary, even a minor inside a qualified major, needs a fresh
  reproducer and boundary run before a runtime record is issued for it.
- An unguarded Node child is still one call away (`child_process.spawn(process.execPath, …)`, `-e`, `cluster` with
  changed `execArgv`, `process.execve`): the JavaScript twin of the worker case, out of scope before and after (the bound
  `rehearsalSpawn` and `fork()` carry the preload). The lock stops replacement of `process.dlopen`, not deliberate code
  (calling the guard's exported `initialize`, reassigning `Module._resolveFilename`, patching `fs`, `require.cache`).

Native-loading and out-of-preload surfaces considered on Node 22 (review R414 MED-2):

| Class | Surface | Status |
|---|---|---|
| Native load without `process.dlopen` | `node:sqlite` `loadExtension`; `node:ffi` (absent on 22, unflagged on 26) | refused (`REFUSED_BUILTINS`) |
| Native load without `process.dlopen` | `crypto.setEngine`; TLS `privateKeyEngine` / `clientCertEngine` (native `SecureContext` `setEngineKey` / `setClientCertEngine`) | refused (locked entry points) |
| Native load | `process.dlopen`; `Module._extensions['.node']`; `import` of `.node` (flag-gated) | checked, exact path |
| Native load the JS layer does not see | `OPENSSL_CONF` engines/providers; glibc NSS modules (`dns.lookup`, `os.userInfo`); gconv | LD_AUDIT auditor (policy v3) only |
| Native load | `process._linkedBinding`, `process.binding` | no file load, **except** `process.binding('crypto').setEngine` (allowlisted on Node 22; raw OpenSSL engine load; not locked — R414 round 2 N-1, LOW follow-up; LD_AUDIT backstops it) |
| Code outside the preload | `worker_threads.Worker` | refused |
| Code outside the preload | `child_process`, `cluster`, `process.execve`, `node:test` `run()` | not covered, by design |
| Arbitrary bytes | `vm`, `eval` / `Function`, `Module.prototype._compile`, `node:repl`, `node:inspector`, `WebAssembly` / `node:wasi`, a later `module.register` / `registerHooks`, `module.enableCompileCache` / `NODE_COMPILE_CACHE` | out of scope (reviewed code must not) |
| No native load found | `v8`, `zlib`, `dns` (c-ares), `sea`, `trace_events` | none |

## 7. Review R414 fixes (`a32fe011`, branch `claude/on-414-hardening`, lists `[22]`)

The independent review (`D:\tmp\overnight-20261222\returns\R414\REVIEW.md`: MERGE-WITH-FIXES, 0 CRIT/HIGH, 3 MED, 5 LOW)
was addressed in `a32fe011` (guard sha256 `3cd1d591…c126c`). The reproducer grew to 61 vectors:
- M1-M5: paths where only the `Module._resolveFilename` wrapper acts on Node 22 (`require.resolve`, direct
  `_resolveFilename`).
- S3, S4, F5: `node:sqlite` / `node:ffi` on the runner-style path and from CommonJS that ESM loads.
- E1-E3, T1-T3: OpenSSL engines through `crypto.setEngine` and TLS `privateKeyEngine` / `clientCertEngine`.
- A11: the control, ordinary TLS and crypto still work.
- N13: a non-canonical `..` path to a bound addon.

There is also a `--variant nowrap` that deletes both `guardCJSResolution()` calls. Every run below was on streamanator in
one `heavy.sh` job (`runs/r414-a32fe011/`):

| Run | 22.23.2 | 24.24.0 | 26.13.1 |
|---|---|---|---|
| guard at `a32fe011`, as committed | 61/61 | 61 runtime-refused | 61 runtime-refused |
| `a32fe011`, gate removed (`nogate`) | 61/61 | 61/61 | 61/61 |
| `a32fe011`, wrapper removed (`nowrap`) | 56/61, open M1-M5 | 56/61, open A4, R10, N6, M3, M5 | the same as 24 |
| guard at `dd93b30d`, gate removed | 54/61, open E1-E3, T1-T3, N13 | the same | the same |
| `dd93b30d`, `nowrap` | 49/61 (M1-M5 also open) | 49/61 | 49/61 |

Tests at `a32fe011`:

| Suite | Node | Passed / failed / skipped | Exit |
|---|---|---|---|
| `db-test-rebuild` | 22.23.2 | **1,217 / 0 / 1** (+16 tests) | 0 |
| `db-test-rebuild` | 24.24.0, 26.13.1 | 1,163 / 0 / 55 (`[requires Node 22: …]`, informational) | 0 |
| `workflow-preflight` | 22 / 24 / 26 | 92 / 0 / 0 | 0 |
| `npm run typecheck` | 22.23.2 | clean | 0 |
| `npm run lint:gate` | 22.23.2 | 338 errors in 43 files = ratchet baseline, PASSED | 0 |
| MED-1 proof: a scratch clone at `a32fe011` with both `guardCJSResolution();` lines deleted | 22.23.2 | **1,212 / 5 / 1** | 1 |

The five failures in the MED-1 proof are exactly the five new resolver tests (`nowrap-db-test-rebuild-v22.23.2.txt`):
- `require.resolve` of the ambient module;
- direct `_resolveFilename` of an unbound addon;
- direct `_resolveFilename` of the ambient module;
- `require.resolve` after the bound bytes changed;
- `require.resolve` finding the bound root, with the stable code.

So on Node 22 the wrapper is now covered by tests that fail without it. The scratch clone was deleted after the run.
