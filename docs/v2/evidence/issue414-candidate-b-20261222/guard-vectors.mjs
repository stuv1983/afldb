#!/usr/bin/env node
/** AFLDB-ISSUE-414 reproducer (diagnostic only; never part of a rehearsal package or launch).
 *
 * Builds a disposable fixture like tests/db-test-rebuild.test.ts `realFixture` (real installed tsx and esbuild
 * bound by content, one bound dependency under a bound search root, one resolvable ambient module that would write a
 * sentinel), then spawns the RUNNING interpreter through the real `resolutionLaunch` preload for every resolution
 * vector below and classifies what the guard did.
 *
 *   node docs/v2/evidence/issue414-candidate-b-20261222/guard-vectors.mjs [--variant current|nogate|nowrap] [--guard <file>] [--json]
 *
 * --guard <file> tests another copy of the guard (for example the pre-Candidate-B one from git) in place of the checkout's.
 *
 * --variant nogate copies the guard with its `assertQualifiedNode()` call removed, so the hooks install on any major
 *   and the report shows exactly which resolutions the hooks themselves miss (the pre-Candidate-B finding).
 * --variant nowrap (review R414 MED-1) also removes every `guardCJSResolution();` call, to show which vectors only the
 *   Module._resolveFilename wrapper refuses (those must fail here and pass with the wrapper).
 * --variant current (default) uses the guard as committed.
 * Run from the checkout root (it resolves tsx from ./node_modules). Writes only under the OS temp directory.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const variant = args.includes('--variant') ? args[args.indexOf('--variant') + 1] : 'current';
const asJson = args.includes('--json');
const guardSource = args.includes('--guard') ? path.resolve(args[args.indexOf('--guard') + 1]) : path.join(process.cwd(), 'tools/v2/rehearsal-resolution-guard.mjs');
if (!['current', 'nogate', 'nowrap'].includes(variant)) throw new Error(`unknown variant ${variant}`);
const cwd = process.cwd();
const { resolutionLaunch } = await import(pathToFileURL(path.join(cwd, 'tools/v2/rehearsal-package.mjs')).href);
const digest = (b) => createHash('sha256').update(b).digest('hex');
const put = (p, bytes) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, bytes); };

const base = fs.realpathSync(fs.mkdtempSync(path.join(tmpdir(), 'issue414-vectors-')));
const req = createRequire(path.join(cwd, 'package.json'));
const loader = req.resolve('tsx');
const binary = createRequire(loader).resolve(`@esbuild/${process.platform}-${process.arch}/${process.platform === 'win32' ? 'esbuild.exe' : 'bin/esbuild'}`);
const runtimeFiles = {}, runtimeLinks = {};
(function bind(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) bind(p); else if (e.isFile()) {
      runtimeFiles[p] = digest(fs.readFileSync(p));
      const n = fs.statSync(p).nlink; if (n > 1) runtimeLinks[p] = n;
    }
  }
})(path.resolve(loader, '..', '..'));

let guardText = fs.readFileSync(guardSource, 'utf8');
if (variant === 'nogate' || variant === 'nowrap') {
  const before = guardText;
  guardText = guardText.replace(/(export async function installResolutionGuard\(data\) \{\n)\s*assertQualifiedNode\(\);\n/, '$1');
  if (guardText === before) throw new Error('nogate: could not remove assertQualifiedNode() from installResolutionGuard');
}
if (variant === 'nowrap') {
  const calls = guardText.match(/^\s*guardCJSResolution\(\);\n/gm) ?? [];
  if (calls.length !== 2) throw new Error(`nowrap: expected 2 guardCJSResolution() calls, found ${calls.length}`);
  guardText = guardText.replace(/^\s*guardCJSResolution\(\);\n/gm, '');
}

function fixture(type = 'module') {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(base, 'case-'))), src = path.join(root, 'source');
  const guard = path.join(src, 'tools/v2/rehearsal-resolution-guard.mjs');
  put(guard, guardText);
  put(path.join(src, 'package.json'), JSON.stringify({ type }));
  const sentinel = path.join(root, 'sentinel');
  const dependency = path.join(root, 'deps/node_modules/bound/index.cjs');
  put(dependency, 'module.exports = 42;');
  put(path.join(path.dirname(dependency), 'package.json'), '{"main":"index.cjs"}');
  const ambient = path.join(root, 'node_modules/ambient/index.cjs');
  put(ambient, `require('node:fs').writeFileSync(${JSON.stringify(sentinel)}, 'BAD'); module.exports=9;`);
  put(path.join(path.dirname(ambient), 'package.json'), '{"main":"index.cjs"}');
  const policy = { files: { ...runtimeFiles }, ...(Object.keys(runtimeLinks).length ? { hardlink_counts: { ...runtimeLinks } } : {}),
    node_search_roots: [path.join(root, 'deps')], tsx_loader: loader, esbuild_binary: binary, python_stdlib: [], python_dependencies: [], source_root: src };
  const bind = (p) => { policy.files[p] = digest(fs.readFileSync(p)); };
  for (const p of [guard, path.join(src, 'package.json'), dependency, path.join(path.dirname(dependency), 'package.json')]) bind(p);
  const run = (entryName, code) => {
    const entry = path.join(src, entryName);
    put(entry, code); bind(entry);
    const boundary = resolutionLaunch({ spec: { source_root: src, temp_root: path.join(root, 'temp') }, resolution: policy });
    return spawnSync(process.execPath, [...boundary.nodeArgs, entry], {
      cwd: src, env: { ...boundary.env, SystemRoot: process.env.SystemRoot, TEMP: path.join(root, 'temp'), TMP: path.join(root, 'temp') },
      encoding: 'utf8', timeout: 30_000, shell: false,
    });
  };
  return { root, src, sentinel, dependency, ambient, policy, bind, put, run };
}

const JUNK = Buffer.from('not a real native addon: junk bytes');
const S = JSON.stringify;
/** expect: 'refuse' (the guard must refuse with its message, nothing runs) or 'allow' (must run; `ok` checks output). */
const vectors = [
  // --- legitimate loads (controls) ---
  { id: 'A1', expect: 'allow', what: 'ESM .mjs imports bound bare dependency', entry: 'entry.mjs', code: `import v from 'bound'; console.log(v);`, ok: (r) => r.stdout.trim() === '42' },
  { id: 'A2', expect: 'allow', what: 'CJS .cjs requires bound bare dependency', entry: 'entry.cjs', code: `console.log(require('bound'));`, ok: (r) => r.stdout.trim() === '42' },
  { id: 'A3', expect: 'allow', what: 'TS (type module) imports bound bare dependency', entry: 'entry.ts', code: `import v from 'bound'; const n: number = v; console.log(n);`, ok: (r) => r.stdout.trim() === '42' },
  { id: 'A4', expect: 'allow', what: 'runner-style CommonJS TS requires bound bare dependency', type: 'commonjs', entry: 'entry.ts', code: `const v: number = require('bound'); console.log(v);`, ok: (r) => r.stdout.trim() === '42' },
  { id: 'A5', expect: 'allow', what: 'runner-style CommonJS TS requires a BOUND .node addon (reaches dlopen, not refused)', type: 'commonjs', entry: 'entry.ts',
    setup: (f) => { f.put(path.join(f.src, 'bound.node'), JUNK); f.bind(path.join(f.src, 'bound.node')); },
    code: `try { require('./bound.node'); } catch (e: any) { console.log('code=' + e.code); }`, ok: (r) => r.stdout.trim() === 'code=ERR_DLOPEN_FAILED' },
  { id: 'A6', expect: 'allow', what: 'CJS .cjs requires a BOUND .node addon (reaches dlopen, not refused)', entry: 'entry.cjs',
    setup: (f) => { f.put(path.join(f.src, 'bound.node'), JUNK); f.bind(path.join(f.src, 'bound.node')); },
    code: `try { require('./bound.node'); } catch (e) { console.log('code=' + e.code); }`, ok: (r) => r.stdout.trim() === 'code=ERR_DLOPEN_FAILED' },
  { id: 'A7', expect: 'allow', what: 'runner-style CommonJS TS requires a bound relative .ts module', type: 'commonjs', entry: 'entry.ts',
    setup: (f) => { f.put(path.join(f.src, 'lib.ts'), `export const v: number = 7;`); f.bind(path.join(f.src, 'lib.ts')); },
    code: `const { v } = require('./lib'); console.log(v);`, ok: (r) => r.stdout.trim() === '7' },
  { id: 'A8', expect: 'allow', what: 'process.dlopen of a BOUND file (reaches dlopen)', entry: 'entry.cjs',
    setup: (f) => { f.put(path.join(f.src, 'bound.node'), JUNK); f.bind(path.join(f.src, 'bound.node')); },
    code: `try { process.dlopen({ exports: {} }, ${S('BOUND')}); } catch (e) { console.log('code=' + e.code); }`,
    fix: (code, f) => code.replace(S('BOUND'), S(path.join(f.src, 'bound.node'))), ok: (r) => r.stdout.trim() === 'code=ERR_DLOPEN_FAILED' },
  // --- refusals: unbound ambient JS ---
  { id: 'R1', expect: 'refuse', what: 'ESM .mjs imports resolvable ambient (unbound) module', entry: 'entry.mjs', code: `import 'ambient';` },
  { id: 'R2', expect: 'refuse', what: 'CJS .cjs requires resolvable ambient module', entry: 'entry.cjs', code: `require('ambient');` },
  { id: 'R3', expect: 'refuse', what: 'TS (type module) imports ambient module', entry: 'entry.ts', code: `import 'ambient';` },
  { id: 'R4', expect: 'refuse', what: 'runner-style CommonJS TS requires ambient module', type: 'commonjs', entry: 'entry.ts', code: `const v: number = require('ambient');` },
  { id: 'R5', expect: 'refuse', what: 'runner-style CommonJS TS requires unbound relative .js', type: 'commonjs', entry: 'entry.ts',
    setup: (f) => f.put(path.join(f.src, 'unbound.js'), `require('node:fs').writeFileSync(${S('SENTINEL')}, 'BAD');`), code: `require('./unbound.js');` },
  { id: 'R6', expect: 'refuse', what: 'runner-style CommonJS TS requires unbound .json', type: 'commonjs', entry: 'entry.ts',
    setup: (f) => f.put(path.join(f.src, 'unbound.json'), '{"a":1}'), code: `console.log(require('./unbound.json'));` },
  { id: 'R7', expect: 'refuse', what: 'CJS .cjs require(esm) of an unbound .mjs', entry: 'entry.cjs',
    setup: (f) => f.put(path.join(f.src, 'unbound.mjs'), `import { writeFileSync } from 'node:fs'; writeFileSync(${S('SENTINEL')}, 'BAD');`), code: `require('./unbound.mjs');` },
  { id: 'R8', expect: 'refuse', what: 'runner-style CommonJS TS dynamic import() of ambient', type: 'commonjs', entry: 'entry.ts', code: `import('ambient').then(() => console.log('loaded'));` },
  { id: 'R9', expect: 'refuse', what: 'CJS .cjs bound dependency with CHANGED bytes', entry: 'entry.cjs',
    setup: (f) => f.put(f.dependency, `require('node:fs').writeFileSync(${S('SENTINEL')}, 'BAD');`), code: `require('bound');` },
  { id: 'R10', expect: 'refuse', what: 'runner-style CommonJS TS bound dependency with CHANGED bytes', type: 'commonjs', entry: 'entry.ts',
    setup: (f) => f.put(f.dependency, `require('node:fs').writeFileSync(${S('SENTINEL')}, 'BAD');`), code: `require('bound');` },
  { id: 'R12', expect: 'refuse', what: 'runner-style CommonJS TS bound relative .js with CHANGED bytes', type: 'commonjs', entry: 'entry.ts',
    setup: (f) => { const p = path.join(f.src, 'lib.js'); f.put(p, 'module.exports = 1;'); f.bind(p); f.put(p, `require('node:fs').writeFileSync(${S('SENTINEL')}, 'BAD');`); },
    code: `require('./lib.js');` },
  { id: 'A9', expect: 'allow', what: 'ESM .mjs imports a bound .cjs that requires the bound bare dependency', entry: 'entry.mjs',
    setup: (f) => { const p = path.join(f.src, 'lib.cjs'); f.put(p, `module.exports = require('bound');`); f.bind(p); },
    code: `import v from './lib.cjs'; console.log(v);`, ok: (r) => r.stdout.trim() === '42' },
  { id: 'R13', expect: 'refuse', what: 'ESM .mjs imports a bound .cjs that requires the ambient module', entry: 'entry.mjs',
    setup: (f) => { const p = path.join(f.src, 'lib.cjs'); f.put(p, `module.exports = require('ambient');`); f.bind(p); },
    code: `import './lib.cjs';` },
  { id: 'R11', expect: 'refuse', what: 'ESM createRequire(import.meta.url)(ambient)', entry: 'entry.mjs', code: `import { createRequire } from 'node:module'; createRequire(import.meta.url)('ambient');` },
  // --- refusals: unbound native addons ---
  { id: 'N1', expect: 'refuse', what: 'runner-style CommonJS TS requires unbound .node addon', type: 'commonjs', entry: 'entry.ts',
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK), code: `const a: unknown = require('./addon.node'); console.log(typeof a);` },
  { id: 'N2', expect: 'refuse', what: 'CJS .cjs requires unbound .node addon', entry: 'entry.cjs',
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK), code: `require('./addon.node');` },
  { id: 'N3', expect: 'refuse', what: 'ESM .mjs createRequire(import.meta.url) unbound .node addon', entry: 'entry.mjs',
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK), code: `import { createRequire } from 'node:module'; createRequire(import.meta.url)('./addon.node');` },
  { id: 'N4', expect: 'refuse', what: 'TS (type module) createRequire unbound .node addon', entry: 'entry.ts',
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK), code: `import { createRequire } from 'node:module'; createRequire(import.meta.url)('./addon.node');` },
  { id: 'N5', expect: 'refuse', what: 'runner-style CommonJS TS requires unbound addon without extension (resolved .node)', type: 'commonjs', entry: 'entry.ts',
    setup: (f) => f.put(path.join(f.src, 'noext.node'), JUNK), code: `require('./noext');` },
  { id: 'N6', expect: 'refuse', what: 'runner-style CommonJS TS: bound dependency requires an unbound .node beside it', type: 'commonjs', entry: 'entry.ts',
    setup: (f) => { f.put(f.dependency, `module.exports = require('./native.node');`); f.bind(f.dependency); f.put(path.join(path.dirname(f.dependency), 'native.node'), JUNK); },
    code: `require('bound');` },
  { id: 'N10', expect: 'refuse', what: 'runner-style CommonJS TS: bound relative .js requires an unbound .node beside it', type: 'commonjs', entry: 'entry.ts',
    setup: (f) => { const p = path.join(f.src, 'lib.js'); f.put(p, `module.exports = require('./native.node');`); f.bind(p); f.put(path.join(f.src, 'native.node'), JUNK); },
    code: `require('./lib.js');` },
  { id: 'N11', expect: 'refuse', what: 'ESM .mjs imports a bound .cjs that requires an unbound .node', entry: 'entry.mjs',
    setup: (f) => { const p = path.join(f.src, 'lib.cjs'); f.put(p, `module.exports = require('./native.node');`); f.bind(p); f.put(path.join(f.src, 'native.node'), JUNK); },
    code: `import './lib.cjs';` },
  { id: 'N12', expect: 'refuse', what: 'TS (type module) imports a bound .cts that requires an unbound .node', entry: 'entry.ts',
    setup: (f) => { const p = path.join(f.src, 'lib.cts'); f.put(p, `const n: unknown = require('./native.node'); export = n;`); f.bind(p); f.put(path.join(f.src, 'native.node'), JUNK); },
    code: `import './lib.cts';` },
  { id: 'N7', expect: 'refuse', what: 'runner-style CommonJS TS requires a BOUND addon whose bytes changed after binding', type: 'commonjs', entry: 'entry.ts',
    setup: (f) => { f.put(path.join(f.src, 'bound.node'), JUNK); f.bind(path.join(f.src, 'bound.node')); f.put(path.join(f.src, 'bound.node'), Buffer.concat([JUNK, Buffer.from('x')])); },
    code: `require('./bound.node');` },
  // --- worker threads (each has its own module loader) ---
  { id: 'W1', expect: 'refuse', what: 'ESM entry starts a worker (bound .mjs file) that imports ambient', entry: 'entry.mjs',
    setup: (f) => { const p = path.join(f.src, 'worker.mjs'); f.put(p, `import 'ambient';`); f.bind(p); },
    code: `import { Worker } from 'node:worker_threads'; const w = new Worker(new URL('./worker.mjs', import.meta.url)); w.on('error', (e) => { console.error('Error: worker ' + e.message); process.exitCode = 1; });` },
  { id: 'W2', expect: 'refuse', what: 'CJS entry starts a worker (bound .cjs file) that requires an unbound .node', entry: 'entry.cjs',
    setup: (f) => { const p = path.join(f.src, 'worker.cjs'); f.put(p, `require('./native.node');`); f.bind(p); f.put(path.join(f.src, 'native.node'), JUNK); },
    code: `const { Worker } = require('node:worker_threads'); const w = new Worker(require('node:path').join(__dirname, 'worker.cjs')); w.on('error', (e) => { console.error('Error: worker ' + e.message); process.exitCode = 1; });` },
  { id: 'W3', expect: 'refuse', what: "process.getBuiltinModule('node:worker_threads').Worker (eval worker requires ambient)", entry: 'entry.cjs',
    code: `const { Worker } = process.getBuiltinModule('node:worker_threads'); const w = new Worker("require('node:module').createRequire(process.cwd() + '/x.js')('ambient')", { eval: true }); w.on('error', (e) => { console.error('Error: worker ' + e.message); process.exitCode = 1; });` },
  { id: 'W4', expect: 'refuse', what: 'ESM namespace import of worker_threads, Worker evaluates ambient', entry: 'entry.mjs',
    code: `import * as wt from 'node:worker_threads'; const w = new wt.Worker("require('node:module').createRequire(process.cwd() + '/x.js')('ambient')", { eval: true }); w.on('error', (e) => { console.error('Error: worker ' + e.message); process.exitCode = 1; });` },
  { id: 'A10', expect: 'allow', what: 'builtins still load: getBuiltinModule(fs), worker_threads.isMainThread, module.isBuiltin', entry: 'entry.mjs',
    code: `import { isMainThread } from 'node:worker_threads'; import { isBuiltin } from 'node:module'; console.log(typeof process.getBuiltinModule('node:fs').readFileSync, isMainThread, isBuiltin('fs'));`,
    ok: (r) => r.stdout.trim() === 'function true true' },
  // --- node:sqlite loadExtension: native code without process.dlopen ---
  { id: 'S1', expect: 'refuse', what: "require('node:sqlite') DatabaseSync loadExtension of an unbound file", entry: 'entry.cjs', absentOk: true,
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK),
    code: `const { DatabaseSync } = require('node:sqlite'); const d = new DatabaseSync(':memory:', { allowExtension: true }); try { d.loadExtension(${S('ADDON')}); } catch (e) { console.log('reached code=' + e.code); }`, fix: (code, f) => code.replace(S('ADDON'), S(path.join(f.src, 'addon.node'))) },
  { id: 'S2', expect: 'refuse', what: "process.getBuiltinModule('node:sqlite') loadExtension of an unbound file", entry: 'entry.cjs', absentOk: true,
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK),
    code: `const s = process.getBuiltinModule('node:sqlite'); if (!s) { console.error('ABSENT'); process.exit(3); } const d = new s.DatabaseSync(':memory:', { allowExtension: true }); try { d.loadExtension(${S('ADDON')}); } catch (e) { console.log('reached code=' + e.code); }`, fix: (code, f) => code.replace(S('ADDON'), S(path.join(f.src, 'addon.node'))) },
  // --- node:ffi (Node 26 ships it unflagged, experimental): native code without process.dlopen ---
  { id: 'F1', expect: 'refuse', what: "CJS require('node:ffi').dlopen of an unbound file", entry: 'entry.cjs', absentOk: true,
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK),
    code: `const ffi = require('node:ffi'); try { ffi.dlopen(${S('ADDON')}); } catch (e) { console.log('reached code=' + e.code); }`, fix: (code, f) => code.replace(S('ADDON'), S(path.join(f.src, 'addon.node'))) },
  { id: 'F2', expect: 'refuse', what: "ESM import of node:ffi, dlopen of an unbound file", entry: 'entry.mjs', absentOk: true,
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK),
    code: `const ffi = await import('node:ffi'); try { ffi.dlopen(${S('ADDON')}); } catch (e) { console.log('reached code=' + e.code); }`, fix: (code, f) => code.replace(S('ADDON'), S(path.join(f.src, 'addon.node'))) },
  { id: 'F3', expect: 'refuse', what: "process.getBuiltinModule('node:ffi') (no resolve hook runs), dlopen of an unbound file", entry: 'entry.cjs', absentOk: true,
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK),
    code: `const ffi = process.getBuiltinModule('node:ffi'); if (!ffi) { console.error('ABSENT'); process.exit(3); } try { ffi.dlopen(${S('ADDON')}); } catch (e) { console.log('reached code=' + e.code); }`, fix: (code, f) => code.replace(S('ADDON'), S(path.join(f.src, 'addon.node'))) },
  { id: 'F4', expect: 'refuse', what: "process.getBuiltinModule('node:ffi') DynamicLibrary of an unbound file", entry: 'entry.cjs', absentOk: true,
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK),
    code: `const ffi = process.getBuiltinModule('node:ffi'); if (!ffi) { console.error('ABSENT'); process.exit(3); } try { new ffi.DynamicLibrary(${S('ADDON')}); } catch (e) { console.log('reached code=' + e.code); }`, fix: (code, f) => code.replace(S('ADDON'), S(path.join(f.src, 'addon.node'))) },
  // --- review R414 MED-1: paths where only the Module._resolveFilename wrapper acts on Node 22 ---
  { id: 'M1', expect: 'refuse', what: "CJS require.resolve('ambient') (resolvable, unbound)", entry: 'entry.cjs', code: `console.log('reached ' + require.resolve('ambient'));` },
  { id: 'M2', expect: 'allow', what: "CJS require.resolve('bound') finds the bound search root", entry: 'entry.cjs',
    code: `console.log(require.resolve('bound') === require('node:path').join(__dirname, '..', 'deps', 'node_modules', 'bound', 'index.cjs'));`, ok: (r) => r.stdout.trim() === 'true' },
  { id: 'M3', expect: 'refuse', what: "direct Module._resolveFilename of an unbound .node", entry: 'entry.cjs',
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK), code: `console.log('reached ' + require('node:module')._resolveFilename('./addon.node', module));` },
  { id: 'M4', expect: 'refuse', what: "CJS require.resolve('bound') after the bound bytes changed", entry: 'entry.cjs',
    setup: (f) => f.put(f.dependency, 'module.exports = 43;'), code: `console.log('reached ' + require.resolve('bound'));` },
  { id: 'M5', expect: 'refuse', what: "direct Module._resolveFilename('ambient', module)", entry: 'entry.cjs', code: `console.log('reached ' + require('node:module')._resolveFilename('ambient', module));` },
  // --- review R414 LOW-5: builtins required on the runner-style CommonJS TS path and from CJS loaded by ESM ---
  { id: 'S3', expect: 'refuse', what: "runner-style CommonJS TS require('node:sqlite') loadExtension", type: 'commonjs', entry: 'entry.ts', absentOk: true,
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK),
    code: `const { DatabaseSync } = require('node:sqlite'); try { new DatabaseSync(':memory:', { allowExtension: true }).loadExtension(${S('ADDON')}); } catch (e: any) { console.log('reached code=' + e.code); }`, fix: (code, f) => code.replace(S('ADDON'), S(path.join(f.src, 'addon.node'))) },
  { id: 'S4', expect: 'refuse', what: "ESM .mjs imports a bound .cjs that requires node:sqlite", entry: 'entry.mjs', absentOk: true,
    setup: (f) => { const p = path.join(f.src, 'lib.cjs'); f.put(p, `module.exports = require('node:sqlite');`); f.bind(p); },
    code: `import s from './lib.cjs'; console.log('reached ' + typeof s.DatabaseSync);` },
  { id: 'F5', expect: 'refuse', what: "runner-style CommonJS TS require('node:ffi')", type: 'commonjs', entry: 'entry.ts', absentOk: true,
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK),
    code: `const ffi = require('node:ffi'); try { ffi.dlopen(${S('ADDON')}); } catch (e: any) { console.log('reached code=' + e.code); }`, fix: (code, f) => code.replace(S('ADDON'), S(path.join(f.src, 'addon.node'))) },
  // --- review R414 MED-2: OpenSSL engines map a shared object without process.dlopen ---
  { id: 'E1', expect: 'refuse', what: "require('node:crypto').setEngine(unbound path)", entry: 'entry.cjs',
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK),
    code: `try { require('node:crypto').setEngine(${S('ADDON')}); console.log('reached ok'); } catch (e) { if (/Rehearsal resolution refused/.test(e.message)) throw e; console.log('reached code=' + e.code); }`, fix: (code, f) => code.replace(S('ADDON'), S(path.join(f.src, 'addon.node'))) },
  { id: 'E2', expect: 'refuse', what: "ESM named import { setEngine } from 'node:crypto'", entry: 'entry.mjs',
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK),
    code: `import { setEngine } from 'node:crypto'; try { setEngine(${S('ADDON')}); console.log('reached ok'); } catch (e) { if (/Rehearsal resolution refused/.test(e.message)) throw e; console.log('reached code=' + e.code); }`, fix: (code, f) => code.replace(S('ADDON'), S(path.join(f.src, 'addon.node'))) },
  { id: 'E3', expect: 'refuse', what: "process.getBuiltinModule('node:crypto').setEngine", entry: 'entry.cjs',
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK),
    code: `try { process.getBuiltinModule('node:crypto').setEngine(${S('ADDON')}); console.log('reached ok'); } catch (e) { if (/Rehearsal resolution refused/.test(e.message)) throw e; console.log('reached code=' + e.code); }`, fix: (code, f) => code.replace(S('ADDON'), S(path.join(f.src, 'addon.node'))) },
  { id: 'T1', expect: 'refuse', what: "tls.createSecureContext({ privateKeyEngine })", entry: 'entry.cjs',
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK),
    code: `try { require('node:tls').createSecureContext({ privateKeyEngine: ${S('ADDON')}, privateKeyIdentifier: 'k' }); console.log('reached ok'); } catch (e) { if (/Rehearsal resolution refused/.test(e.message)) throw e; console.log('reached code=' + e.code); }`, fix: (code, f) => code.replace(S('ADDON'), S(path.join(f.src, 'addon.node'))) },
  { id: 'T2', expect: 'refuse', what: "tls.connect({ clientCertEngine })", entry: 'entry.cjs',
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK),
    code: `try { const s = require('node:tls').connect({ host: '127.0.0.1', port: 9, clientCertEngine: ${S('ADDON')} }); s.on('error', (e) => { if (/Rehearsal resolution refused/.test(e.message)) throw e; console.log('reached code=' + e.code); }); } catch (e) { if (/Rehearsal resolution refused/.test(e.message)) throw e; console.log('reached code=' + e.code); }`, fix: (code, f) => code.replace(S('ADDON'), S(path.join(f.src, 'addon.node'))) },
  { id: 'T3', expect: 'refuse', what: "https.request({ clientCertEngine }) (agent path)", entry: 'entry.cjs',
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK),
    code: `try { const r = require('node:https').request({ host: '127.0.0.1', port: 9, clientCertEngine: ${S('ADDON')} }); r.on('error', (e) => { if (/Rehearsal resolution refused/.test(e.message)) throw e; console.log('reached code=' + e.code); }); r.end(); } catch (e) { if (/Rehearsal resolution refused/.test(e.message)) throw e; console.log('reached code=' + e.code); }`, fix: (code, f) => code.replace(S('ADDON'), S(path.join(f.src, 'addon.node'))) },
  { id: 'A11', expect: 'allow', what: "ordinary tls.createSecureContext() and crypto still work", entry: 'entry.cjs',
    code: `const c = require('node:tls').createSecureContext({}); console.log(typeof c.context, require('node:crypto').createHash('sha256').update('x').digest('hex').length);`, ok: (r) => r.stdout.trim() === 'object 64' },
  { id: 'N13', expect: 'refuse', what: 'process.dlopen of a non-canonical path (sub/..) to a BOUND addon (review R414 LOW-1)', entry: 'entry.cjs',
    setup: (f) => { f.put(path.join(f.src, 'bound.node'), JUNK); f.bind(path.join(f.src, 'bound.node')); f.put(path.join(f.src, 'sub', 'keep'), ''); },
    code: `try { process.dlopen({ exports: {} }, ${S('INDIRECT')}); } catch (e) { if (/Rehearsal resolution refused/.test(e.message)) throw e; console.log('reached code=' + e.code); }`,
    fix: (code, f) => code.replace(S('INDIRECT'), S(f.src + (process.platform === 'win32' ? '\\sub\\..\\bound.node' : '/sub/../bound.node'))) },
  { id: 'N8', expect: 'refuse', what: 'direct process.dlopen of an unbound file', entry: 'entry.cjs',
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK),
    code: `process.dlopen({ exports: {} }, ${S('ADDON')}); console.log('loaded');`, fix: (code, f) => code.replace(S('ADDON'), S(path.join(f.src, 'addon.node'))) },
  { id: 'N9', expect: 'refuse', what: "Module._extensions['.node'] called directly on an unbound file", entry: 'entry.cjs',
    setup: (f) => f.put(path.join(f.src, 'addon.node'), JUNK),
    code: `const M = require('node:module'); M._extensions['.node']({ exports: {} }, ${S('ADDON')});`, fix: (code, f) => code.replace(S('ADDON'), S(path.join(f.src, 'addon.node'))) },
];

const MESSAGE = 'Rehearsal resolution refused';
const results = [];
for (const v of vectors) {
  const f = fixture(v.type ?? 'module');
  v.setup?.(f);
  // Setup writes that name the sentinel use a placeholder.
  for (const p of [path.join(f.src, 'unbound.js'), path.join(f.src, 'unbound.mjs'), path.join(f.src, 'lib.js'), f.dependency]) {
    if (fs.existsSync(p)) { const t = fs.readFileSync(p, 'utf8'); if (t.includes('SENTINEL')) fs.writeFileSync(p, t.replace(S('SENTINEL'), S(f.sentinel))); }
  }
  const code = v.fix ? v.fix(v.code, f) : v.code;
  const r = f.run(v.entry, code);
  const refused = r.status !== 0 && r.stderr.includes(MESSAGE);
  const runtimeRefused = r.stderr.includes('Rehearsal runtime refused');
  const sentinel = fs.existsSync(f.sentinel);
  let outcome;
  const absent = v.absentOk && /ERR_UNKNOWN_BUILTIN_MODULE|No such built-in module|^ABSENT$/m.test(r.stderr) && !/reached/.test(r.stdout);
  if (runtimeRefused) outcome = 'RUNTIME-REFUSED';
  else if (absent) outcome = 'PASS(absent)';
  else if (v.expect === 'refuse') outcome = refused && !sentinel && !/\b(loaded|reached)\b/.test(r.stdout) ? 'PASS' : 'GAP(fail-open)';
  else outcome = r.status === 0 && v.ok(r) && !sentinel ? 'PASS' : 'GAP(false-refusal)';
  const lines = r.stderr.split('\n').map((l) => l.trim());
  const firstErr = (lines.find((l) => /^(\w*Error\b|Error:)/.test(l) && !/DeprecationWarning/.test(l)) ?? lines.find((l) => l && !/DeprecationWarning|--trace-deprecation/.test(l)) ?? '').slice(0, 200);
  results.push({ id: v.id, expect: v.expect, outcome, status: r.status, signal: r.signal, sentinel, stdout: r.stdout.trim().slice(0, 80), stderr: firstErr, what: v.what });
}
fs.rmSync(base, { recursive: true, force: true });
const summary = { node: process.version, platform: `${process.platform}-${process.arch}`, variant, guard: guardSource, guardSha256: digest(fs.readFileSync(guardSource)),
  pass: results.filter((r) => r.outcome.startsWith('PASS')).length, gaps: results.filter((r) => r.outcome.startsWith('GAP')).map((r) => r.id),
  runtimeRefused: results.filter((r) => r.outcome === 'RUNTIME-REFUSED').length, total: results.length };
if (asJson) console.log(JSON.stringify({ summary, results }, null, 1));
else {
  console.log(`# node ${summary.node} ${summary.platform} variant=${variant} guard=${summary.guard} sha256=${summary.guardSha256}`);
  for (const r of results) console.log(`${r.id.padEnd(4)} ${r.expect.padEnd(6)} ${r.outcome.padEnd(18)} exit=${String(r.status).padEnd(4)} ${r.what}\n       stdout=${JSON.stringify(r.stdout)} stderr=${JSON.stringify(r.stderr)}`);
  console.log(`# summary pass=${summary.pass}/${summary.total} runtime-refused=${summary.runtimeRefused} gaps=${summary.gaps.join(',') || 'none'}`);
}
process.exitCode = summary.gaps.length ? 1 : 0;
