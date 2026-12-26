// test support | Puts real admin client components on a blank page, without an app, a server or a database
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

import ts from 'typescript';

const ROOT = resolve(__dirname, '..', '..');
const STUBS: Record<string, string> = {
  // A server action is the network boundary: the page answers it (`window.answerAction`), and records the call.
  actions: `module.exports = new Proxy({ __esModule: true }, { get: (t, name) => name in t ? t[name]
    : async (...args) => { window.actionCalls.push(String(name)); return window.answerAction(String(name), args); } });`,
  'next/navigation': `module.exports = { useRouter: () => ({ push: (to) => window.actionCalls.push('push ' + to), refresh() {} }) };`,
};

function resolveFile(specifier: string, from: string): string {
  const base = specifier.startsWith('@/') ? join(ROOT, 'src', specifier.slice(2)) : join(dirname(from), specifier);
  const found = [base, `${base}.tsx`, `${base}.ts`, `${base}.js`, join(base, 'index.ts')].find((p) => existsSync(p) && statSync(p).isFile());
  if (!found) throw new Error(`${specifier} (from ${from}) is not a file this harness can load`);
  return found;
}

/** The HTML of a page that runs `entry` (a module in this directory) with the repository's own React and components. */
export function componentPage(entry: string): string {
  const modules = new Map<string, string>();
  const visit = (id: string, source: string): void => {
    const links: Record<string, string> = {};
    modules.set(id, '');
    for (const [, specifier] of source.matchAll(/\brequire\(["']([^"']+)["']\)/g)) {
      const stub = /(^|\/)actions$/.test(specifier) ? 'actions' : specifier in STUBS ? specifier : null;
      if (stub !== null) { links[specifier] = `stub:${stub}`; modules.set(`stub:${stub}`, `[function (module) {${STUBS[stub]}}, {}]`); continue; }
      const file = /^[.@]\/|^\.\.\//.test(specifier) ? resolveFile(specifier, id) : createRequire(id).resolve(specifier);
      links[specifier] = file;
      if (!modules.has(file)) visit(file, load(file));
    }
    modules.set(id, `[function (module, exports, require) {${source}\n}, ${JSON.stringify(links)}]`);
  };
  const load = (file: string): string => {
    const text = readFileSync(file, 'utf8');
    if (!/\.tsx?$/.test(file)) return text;
    return ts.transpileModule(text, {
      fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    }).outputText;
  };
  const start = join(__dirname, entry);
  visit(start, load(start));
  const table = [...modules].map(([id, code]) => `${JSON.stringify(id)}: ${code}`).join(',\n');
  const script = `window.process = { env: { NODE_ENV: 'development' } }; window.actionCalls = []; window.answerAction = () => ({});
    const table = {${table}}; const loaded = {};
    function run(id) {
      if (loaded[id]) return loaded[id].exports;
      const module = loaded[id] = { exports: {} }; const [code, links] = table[id];
      code(module, module.exports, (name) => run(links[name]));
      return module.exports;
    }
    run(${JSON.stringify(start)});`;
  const css = readFileSync(join(ROOT, 'src/styles/globals.css'), 'utf8');
  return `<!doctype html><html lang="en"><head><title>components</title><style>${css}</style></head><body><div id="root"></div>
<script>${script.replaceAll('</script', '<\\/script')}</script></body></html>`;
}
