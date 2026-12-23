/** ISSUE-316: trusted preload, not an application sandbox. Bound by package inventory.
 * Both Node hook contexts enforce file membership and raw bytes, including tsx itself.
 * Reviewed code must not deliberately unregister hooks or execute arbitrary bytes via vm.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Module, { register, registerHooks, isBuiltin, createRequire, syncBuiltinESMExports } from 'node:module';
import { isMainThread } from 'node:worker_threads';

const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
/** A stable code, so a caller that only tolerates MODULE_NOT_FOUND still fails on a refusal (review R414 LOW-2). */
export const RESOLUTION_REFUSED_CODE = 'ERR_REHEARSAL_RESOLUTION_REFUSED';
const refuse = () => { throw Object.assign(new Error('Rehearsal resolution refused'), { code: RESOLUTION_REFUSED_CODE }); };
/** AFLDB-ISSUE-414 Candidate B: the builtin modules found to load native code without process.dlopen (node:ffi
 * `dlopen` / `DynamicLibrary`, unflagged on Node 26; node:sqlite `loadExtension`). A guarded process never needs them.
 * OpenSSL engines (crypto.setEngine, process.binding('crypto').setEngine, TLS privateKeyEngine / clientCertEngine) are refused at their entry points by
 * lockNativeAndThreads instead: the guard itself needs node:crypto. */
export const REFUSED_BUILTINS = Object.freeze(['ffi', 'sqlite']);
const refusedBuiltin = (id) => REFUSED_BUILTINS.includes(String(id).replace(/^node:/, ''));
/** The guard is qualified only on the supported runtime major (deploy/afldb.service, EXPECTED_NODE_MAJOR).
 * Node >= 24 loads runner-style CommonJS TypeScript and native addons through a path that bypasses the
 * registerHooks resolve hook, so an unqualified major is refused outright rather than half-guarded.
 * AFLDB-ISSUE-414 Candidate B (guardCJSResolution, lockNativeAndThreads) closes that path; a major is added here
 * only with its own boundary run, and together with the launcher's LAUNCHER_QUALIFIED_NODE_MAJORS.
 * Deliberately a different message from `refuse`: negative tests assert on that string. */
export const QUALIFIED_NODE_MAJORS = Object.freeze([22]);
/** `version` is a test seam for this pure helper only; installResolutionGuard never passes it. */
export function assertQualifiedNode(version = process.versions.node) {
  const m = /^v?(\d+)\.\d+\.\d+/.exec(String(version));
  if (!m || !QUALIFIED_NODE_MAJORS.includes(Number(m[1]))) {
    throw new Error(`Rehearsal runtime refused: Node ${version} is not a qualified major (${QUALIFIED_NODE_MAJORS.join(', ')})`);
  }
}
let policy;
function checked(url) {
  if (isBuiltin(url)) { if (refusedBuiltin(url)) refuse(); return; }
  if (!url.startsWith('file:')) refuse();
  const p = fileURLToPath(url);
  const expected = policy.files[p];
  const st = fs.lstatSync(p);
  // Only an explicitly declared, fully enumerated runtime hard-link group (policy version 2) may exceed 1.
  if (!expected || !st.isFile() || st.nlink !== (policy.hardlink_counts?.[p] ?? 1) || fs.realpathSync(p) !== p
      || digest(fs.readFileSync(p)) !== expected) refuse();
}
function bare(s) { return !s.startsWith('.') && !s.startsWith('/') && !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(s) && !s.startsWith('#'); }
function contexts(s, context) {
  // Normal resolution still handles inventoried workspace exports/tsx aliases. An
  // otherwise resolvable ambient module is refused, never silently replaced.
  return [context, ...(bare(s) ? policy.node_search_roots.map((p) => ({ ...context,
    parentURL: pathToFileURL(path.join(p, '__rehearsal_resolve__.mjs')).href })) : [])];
}
function syncResolve(s, c, next) {
  let result;
  try { result = next(s, c); } catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND' && e.code !== 'MODULE_NOT_FOUND') throw e; }
  if (result) { checked(result.url); return result; }
  // Node 22's CJS default resolver ignores an overridden context.parentURL.
  // A createRequire at the explicit bound anchor supplies the actual CJS parent.
  if (bare(s) && !policy.node_search_roots.some((p) => c.parentURL === pathToFileURL(path.join(p, '__rehearsal_resolve__.mjs')).href)) {
    for (const p of policy.node_search_roots) {
      try {
        const found = createRequire(path.join(p, '__rehearsal_resolve__.mjs')).resolve(s);
        const url = isBuiltin(found) ? `node:${found}` : pathToFileURL(found).href;
        checked(url); return { url, shortCircuit: true };
      } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
    }
  }
  const error = new Error('Rehearsal resolution refused');
  error.code = policy.node_search_roots.some((p) => c.parentURL === pathToFileURL(path.join(p, '__rehearsal_resolve__.mjs')).href)
    ? 'MODULE_NOT_FOUND' : RESOLUTION_REFUSED_CODE;
  throw error;
}
/** Policy version 3 (AFLDB-ISSUE-320): the bound rtld-audit module must be enforcing in this very
 * process — named by LD_AUDIT, carrying the pinned policy digest, mapped from the bound inode and
 * holding the bound bytes. The auditor itself refuses unbound native code; this refuses a guarded
 * process that was started without it. `io` is a test seam. */
export function assertNativeEnforcement(data, env = process.env, io = fs) {
  if (data.native_auditor === undefined) return;
  const a = data.native_auditor;
  if (env.LD_AUDIT !== a || env.AFLDB_NATIVE_POLICY_SHA256 !== data.native_policy_sha256
      || digest(io.readFileSync(a)) !== data.native_auditor_sha256) refuse();
  const ino = Number(io.statSync(a).ino);
  const mapped = String(io.readFileSync('/proc/self/maps', 'utf8')).split('\n').some((line) => {
    const m = line.trim().split(/\s+/);
    return m.length >= 6 && m.slice(5).join(' ') === a && Number(m[4]) === ino;
  });
  if (!mapped) refuse();
}
const anchor = (root) => path.join(root, '__rehearsal_resolve__.mjs');
/** Native code is checked where it is mapped, not only where it is resolved (AFLDB-ISSUE-414). `filename` is what
 * the loader hands to dlopen: absolute, and namespaced (`\\?\C:\...`) on Windows by Module._extensions['.node'].
 * Returns the exact string it checked, for the caller to hand to dlopen (review R414 LOW-1: no check-vs-use gap). A
 * path the URL round trip would rewrite (`..`, `.`, doubled separators) is refused rather than normalised, because the
 * kernel would resolve `..` physically, through a symlink, to another file. */
function checkedNative(filename) {
  if (typeof filename !== 'string') refuse();
  const namespaced = process.platform === 'win32' && filename.startsWith('\\\\?\\');
  const p = namespaced ? filename.slice(4) : filename;
  if (!path.isAbsolute(p) || fileURLToPath(pathToFileURL(p)) !== p) refuse(); // a bare name: the dynamic linker searches
  checked(pathToFileURL(p).href);
  return namespaced ? `\\\\?\\${p}` : p;
}
/** AFLDB-ISSUE-414 Candidate B. On Node >= 24 a CommonJS module whose source the async (`register`) hooks
 * customised runs under the ESM translator's own `require` (loadCJSModuleWithSpecialRequire). It resolves through
 * the monkey-patchable `Module._resolveFilename`, never the `registerHooks` resolve hook, and loads a `.node` addon
 * with the module hooks skipped. This wrapper gives that path the same rule as `syncResolve`: bare specifiers fall
 * back to the bound search roots only, and every resolved file must be an inventoried, unlinked, unchanged member.
 * Installed on every major. On Node 22 it is the only check on `require.resolve` and a direct `_resolveFilename` call
 * (the resolve hook does not run there: review R414 MED-1, vectors M1-M5) and a second check behind the hook otherwise.
 * Semantics for bound code (R414 LOW-2): a probe of an existing, un-inventoried file throws RESOLUTION_REFUSED_CODE
 * instead of returning the path, and a bare specifier that misses `options.paths` still falls back to the bound roots.
 * Both fail closed. */
function guardCJSResolution() {
  const original = Module._resolveFilename;
  Module._resolveFilename = function _resolveFilename(request, parent, isMain, options) {
    let found;
    try { found = Reflect.apply(original, this, [request, parent, isMain, options]); } catch (e) {
      if (e?.code !== 'MODULE_NOT_FOUND' || typeof request !== 'string' || !bare(request)
          || policy.node_search_roots.some((p) => parent?.filename === anchor(p))) throw e;
      for (const p of policy.node_search_roots) {
        try { found = createRequire(anchor(p)).resolve(request); break; } catch (inner) { if (inner.code !== 'MODULE_NOT_FOUND') throw inner; }
      }
      if (found === undefined) throw e;
    }
    checked(isBuiltin(found) ? found : pathToFileURL(found).href);
    return found;
  };
}
const lockRefused = (object, key) => Object.defineProperty(object, key, { enumerable: true, writable: false, configurable: false,
  value: function refusedByRehearsalGuard() { refuse(); } });
/** AFLDB-ISSUE-414 Candidate B belt, fail closed on what the resolve hooks cannot see:
 * - every addon handed to `process.dlopen` (locked) is checked, also at Module._extensions['.node'], and dlopen gets
 *   the exact path that was checked;
 * - OpenSSL engines (a shared object mapped without process.dlopen; review R414 MED-2): `crypto.setEngine` and the
 *   native SecureContext's `setEngineKey` / `setClientCertEngine` (which TLS `privateKeyEngine` /
 *   `clientCertEngine` reach from tls.createSecureContext, tls.connect, https and tls servers) are locked to refusals,
 *   and so is the raw `setEngine` of the native crypto binding that `process.binding('crypto')` returns (R414 N-1);
 * - process.getBuiltinModule (no resolve hook runs for it) refuses REFUSED_BUILTINS;
 * - worker threads are refused: the guard installs in the main thread only and a worker's loader is not reached
 *   by it (found on every major, Node 22 included). esbuild's sync worker is switched off (ESBUILD_WORKER_THREADS=0);
 *   no other guarded workflow starts a worker. */
function lockNativeAndThreads() {
  const dlopen = process.dlopen;
  Object.defineProperty(process, 'dlopen', { enumerable: true, writable: false, configurable: false,
    value: function guardedDlopen(module, filename, ...rest) { const exact = checkedNative(filename); return Reflect.apply(dlopen, process, [module, exact, ...rest]); } });
  const addon = Module._extensions['.node'];
  Module._extensions['.node'] = function guardedNodeExtension(module, filename) { const exact = checkedNative(filename); return Reflect.apply(addon, this, [module, exact]); };
  const getBuiltin = process.getBuiltinModule;
  if (typeof getBuiltin === 'function') {
    Object.defineProperty(process, 'getBuiltinModule', { enumerable: true, writable: false, configurable: false,
      value: function guardedGetBuiltinModule(id) { if (refusedBuiltin(id)) refuse(); return Reflect.apply(getBuiltin, process, [id]); } });
  }
  const builtin = createRequire(import.meta.url);
  const crypto = builtin('node:crypto');
  lockRefused(crypto, 'setEngine');
  const secureContext = Object.getPrototypeOf(builtin('node:tls').createSecureContext({}).context);
  lockRefused(secureContext, 'setEngineKey');
  lockRefused(secureContext, 'setClientCertEngine');
  // Review R414 round 2 N-1: the deprecated `process.binding('crypto')` (allowlisted on Node 22) hands out the native
  // crypto binding itself, whose raw `setEngine` reaches the OpenSSL engine loader around the crypto.setEngine lock.
  // The binding is a per-process singleton, so locking its property here covers every later process.binding call.
  // Its DEP0111 warning is silenced for this one call only. Fail closed (review RT LOW-3): only an absent
  // process.binding or the permission model's ERR_ACCESS_DENIED (unreachable for everyone) leave nothing to lock.
  // `true` is a literal on purpose (review RT round 2 LOW-5). `crypto.setEngine` is locked above, so testing it here
  // always said true; and Node 22 defines the public function unconditionally anyway (it throws
  // ERR_CRYPTO_CUSTOM_ENGINE_NOT_SUPPORTED when the binding lacks `setEngine`). So a Node built against an OpenSSL
  // without engine support (a binding without its own `setEngine`) is REFUSED: fail closed, never a bypass. The
  // qualified runtime (nvm v22.23.2 on the hosts) has engine support, and the binding's own `setEngine` is locked.
  const rawCrypto = nativeCryptoBinding(process.binding, true);
  if (rawCrypto) lockRefused(rawCrypto, 'setEngine');
  const threads = builtin('node:worker_threads');
  const refusedWorker = class Worker { constructor() { refuse(); } };
  Object.defineProperty(threads, 'Worker', { enumerable: true, writable: false, configurable: false, value: refusedWorker });
  syncBuiltinESMExports();
  if (process.dlopen.name !== 'guardedDlopen' || threads.Worker !== refusedWorker || crypto.setEngine.name !== 'refusedByRehearsalGuard'
      || secureContext.setEngineKey.name !== 'refusedByRehearsalGuard' || secureContext.setClientCertEngine.name !== 'refusedByRehearsalGuard'
      || (rawCrypto && (rawCrypto.setEngine.name !== 'refusedByRehearsalGuard'
        || nativeCryptoBinding(process.binding, true) !== rawCrypto))) refuse();
}
/** The object `bind('crypto')` returns (bind is process.binding at install; a test seam otherwise). Undefined only
 * where there is no process.binding or the permission model denies it (ERR_ACCESS_DENIED): then no code can reach the
 * binding either. Any other throw, a non-object, or (while crypto.setEngine exists) a binding without its own
 * function `setEngine` is refused rather than skipped (review RT LOW-3). */
export function nativeCryptoBinding(bind, publicSetEngine) {
  if (typeof bind !== 'function') return undefined;
  const quiet = process.noDeprecation;
  process.noDeprecation = true;
  let binding;
  try { binding = Reflect.apply(bind, process, ['crypto']); } catch (e) {
    if (e?.code === 'ERR_ACCESS_DENIED') return undefined;
    refuse();
  } finally { process.noDeprecation = quiet; }
  if (binding === null || typeof binding !== 'object') refuse();
  const own = Object.getOwnPropertyDescriptor(binding, 'setEngine');
  if (publicSetEngine && (!own || typeof own.value !== 'function')) refuse();
  return own && typeof own.value === 'function' ? binding : undefined;
}
export function initialize(data) { policy = data; }
export async function resolve(s, c, next) {
  for (const context of contexts(s, c)) {
    let result;
    try { result = await next(s, context); } catch (e) { if (e.code === 'ERR_MODULE_NOT_FOUND' || e.code === 'MODULE_NOT_FOUND') continue; throw e; }
    checked(result.url); return result;
  }
  refuse();
}
export async function load(url, c, next) { checked(url); return next(url, c); }
export async function installResolutionGuard(data) {
  assertQualifiedNode();
  if (typeof registerHooks !== 'function') refuse(); // No version-only/probe fallback.
  assertNativeEnforcement(data);
  policy = data;
  checked(pathToFileURL(data.esbuild_binary).href);
  lockNativeAndThreads();
  guardCJSResolution();
  process.env.ESBUILD_BINARY_PATH = data.esbuild_binary;
  process.env.TSX_DISABLE_CACHE = '1';
  // esbuild's sync API otherwise runs in a worker thread, which this guard refuses (lockNativeAndThreads); with
  // worker threads off it runs the bound binary through child_process instead (AFLDB-ISSUE-414).
  process.env.ESBUILD_WORKER_THREADS = '0';
  registerHooks({ resolve: syncResolve });
  // Node's async loader worker has a separate module graph and hook chain.
  register(import.meta.url, { parentURL: import.meta.url, data });
  await import(pathToFileURL(data.tsx_loader).href);
  // tsx installs hooks of its own. Keep an outer guard on the final resolved URL
  // as well as the inner guard protecting the loader's dependencies. tsx also wraps Module._resolveFilename.
  guardCJSResolution();
  registerHooks({ resolve: syncResolve });
  register(import.meta.url, { parentURL: import.meta.url, data });
  Object.defineProperty(globalThis, Symbol.for('afldb.rehearsal.resolution'), { value: digest(Buffer.from(JSON.stringify(data))) });
}
if (isMainThread && process.execArgv.some((v) => v === fileURLToPath(import.meta.url) || v === import.meta.url)) {
  const bytes = fs.readFileSync(process.env.AFLDB_RESOLUTION_POLICY);
  if (digest(bytes) !== process.env.AFLDB_RESOLUTION_POLICY_SHA256) refuse();
  await installResolutionGuard(JSON.parse(bytes));
}
