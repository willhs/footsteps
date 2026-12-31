// The app's TypeScript outside Next and Jest, from any copy of footsteps-web: required in Node (scripts/replay.mjs), or
// gathered into a script a browser runs (scripts/speed.mjs). Types are dropped, not checked; `@/` is that copy's root.
// deck.gl and its kin draw with a graphics card, so they are stubbed: nothing here draws.
import Module from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const STUBBED = /^@(deck|luma|loaders|math)\.gl\//;
/** Stands in for a stubbed package: every name it is asked for is an empty class. */
const STUB = `module.exports = new Proxy({}, { get: (_, name) => (name === '__esModule' ? true : class {}) });`;
const stub = new Proxy({}, { get: (_, name) => (name === '__esModule' ? true : class {}) });

const isFile = (file) => fs.statSync(file, { throwIfNoEntry: false })?.isFile() ?? false;

/** The file a request names from `from`, or null for a package. `.ts` first: lib/demography.ts sits beside demography.json. */
export function resolveApp(web, request, from) {
  if (!request.startsWith('@/') && !request.startsWith('.')) return null;
  const base = request.startsWith('@/') ? path.join(web, request.slice(2)) : path.resolve(path.dirname(from), request);
  return [`${base}.ts`, `${base}.tsx`, base, `${base}.js`, `${base}.json`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')].find(isFile) ?? null;
}

const compile = (file) =>
  ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;

const roots = [];
function hook() {
  const resolve = Module._resolveFilename;
  Module._resolveFilename = function (request, parent, ...rest) {
    const web = roots.find((root) => parent?.filename?.startsWith(root + path.sep));
    const file = web && resolveApp(web, request, parent.filename);
    return resolve.call(this, file || request, parent, ...rest);
  };
  const load = Module._load;
  Module._load = function (request, ...rest) {
    return STUBBED.test(request) ? stub : load.call(this, request, ...rest);
  };
  for (const extension of ['.ts', '.tsx']) Module._extensions[extension] = (module, filename) => module._compile(compile(filename), filename);
}

/** `load(id)` for one copy of the web app: `id` from its root, as in `lib/climate.ts`. Each copy keeps its own modules. */
export function nodeApp(web) {
  const root = fs.realpathSync(web);
  if (!roots.length) hook();
  if (!roots.includes(root)) roots.push(root);
  const require = Module.createRequire(path.join(root, 'package.json'));
  return (id) => {
    const file = resolveApp(root, `@/${id}`);
    if (!file) throw new Error(`no module ${id}`);
    return require(file);
  };
}

/**
 * Everything the entries need, as data a page can run: `{ [id]: { code, needs: { request: id } } }`. Ids are paths from the
 * web root. A package other than the stubbed ones is left as a module that throws if it is ever required.
 */
export function gather(web, entries) {
  const root = fs.realpathSync(web);
  const modules = {};
  const add = (file) => {
    const id = path.relative(root, file).split(path.sep).join('/');
    if (modules[id]) return id;
    const code = file.endsWith('.json') ? `module.exports = ${fs.readFileSync(file, 'utf8')};` : compile(file);
    const needs = {};
    modules[id] = { code, needs };
    for (const [, request] of code.matchAll(/\brequire\("([^"]+)"\)/g)) {
      const found = resolveApp(root, request, file);
      if (found) needs[request] = add(found);
      else {
        needs[request] = `package:${request}`;
        const without = `throw new Error(${JSON.stringify(`${request} is not available here (scripts/app-modules.mjs)`)});`;
        modules[needs[request]] = { code: STUBBED.test(request) ? STUB : without, needs: {} };
      }
    }
    return id;
  };
  for (const entry of entries) {
    const file = resolveApp(root, `@/${entry}`);
    if (!file) throw new Error(`no module ${entry}`);
    add(file);
  }
  return modules;
}

/** In the page: `window.__load(id)` runs a gathered module once. */
export function installModules(modules) {
  window.process = { env: { NODE_ENV: 'production' } };
  const made = {};
  window.__load = function load(id) {
    if (made[id]) return made[id].exports;
    if (!modules[id]) throw new Error(`no module ${id}`);
    const module = (made[id] = { exports: {} });
    const { code, needs } = modules[id];
    new Function('module', 'exports', 'require', code)(module, module.exports, (request) => load(needs[request] ?? request));
    return module.exports;
  };
}
