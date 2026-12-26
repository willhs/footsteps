// Code that is loaded on demand stays out of the first load (docs/guides/common-mistakes.md, docs/ops/first-load.md). Past
// mistake: one static import pulled a lazy module back into the first chunk (ae15fab fields, b807118 avatarSpec).
// This walks what the built page imports statically, from app/: `import()`, `next/dynamic` and type-only imports are not followed.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const WEB = path.join(__dirname, '../..');

/** Loaded on demand, each by the module named. Matched against files (without extension) and package names; a name ending in `*` takes
 * every file that starts so, a new part of a split module too, but not its tests. */
const LAZY: Record<string, string> = {
  'components/footsteps/layers/Close3DLayer': 'hooks/useCloseUp.ts CLOSE3D_MODULE',
  'components/footsteps/layers/TreeLayer': 'layers/close3d/treeFeature.ts',
  'components/footsteps/layers/SmokeLayer': 'hooks/useSmokeLayer.ts',
  'components/footsteps/layers/field*': 'hooks/useLand.ts, or with Close3DLayer',
  'components/footsteps/layers/herds': 'hooks/useHerds.ts',
  'components/footsteps/layers/WildHerdLayer': 'hooks/useWildHerds.ts',
  'components/footsteps/overlays/Avatar3D': 'overlays/avatarLazy.ts',
  'components/footsteps/overlays/avatarScene': 'with Avatar3D',
  'lib/avatarSpec': 'with Avatar3D',
  'lib/soundEngine': 'hooks/useSoundscape.ts',
  'components/ui/TimeNavigator': 'app/page.tsx, `?bar=old` only',
  three: 'with Avatar3D',
};

const EXTENSIONS = ['', '.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx'];

/** The file an import in `from` names, relative to the web folder; null for a package. */
function resolve(from: string, spec: string): string | null {
  if (!spec.startsWith('.') && !spec.startsWith('@/')) return null;
  const base = spec.startsWith('@/') ? path.join(WEB, spec.slice(2)) : path.join(WEB, path.dirname(from), spec);
  const file = EXTENSIONS.map((e) => base + e).find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
  if (!file) throw new Error(`${from}: cannot resolve ${spec}`);
  return path.relative(WEB, file);
}

/** What a module still imports statically once compiled, so imports used only as types are gone, as in the build. */
function staticImports(file: string): string[] {
  if (!/\.(tsx?|jsx?)$/.test(file)) return [];
  const { outputText } = ts.transpileModule(fs.readFileSync(path.join(WEB, file), 'utf8'), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext, jsx: ts.JsxEmit.Preserve, isolatedModules: true },
  });
  const found: string[] = [];
  for (const node of ts.createSourceFile('out.jsx', outputText, ts.ScriptTarget.Latest, false, ts.ScriptKind.JSX).statements) {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier))
      found.push(node.moduleSpecifier.text);
  }
  return found;
}

/** Every file and package reached from the entry files, each with the file that first imported it. */
function firstLoad(entries: string[]): Map<string, string> {
  const reached = new Map(entries.map((e) => [e, '(entry)']));
  for (const [file] of reached) {
    for (const spec of staticImports(file)) {
      const next = resolve(file, spec) ?? spec;
      if (!reached.has(next)) reached.set(next, file);
    }
  }
  return reached;
}

const stem = (file: string) => file.replace(/\.(tsx?|jsx?)$/, '');
// Test files are never in the build, so one left under the old name must not count as the module still being there.
const isTest = (file: string) => /\.test(\.|$)/.test(file);
const names = (rule: string, file: string) => (rule.endsWith('*') ? file.startsWith(rule.slice(0, -1)) && !isTest(file) : file === rule);
const ruleFor = (file: string) => Object.keys(LAZY).find((rule) => names(rule, stem(file)));

it('keeps the on-demand modules out of what the page loads first', () => {
  const entries = fs.readdirSync(path.join(WEB, 'app'), { recursive: true }) as string[];
  const reached = firstLoad(entries.filter((f) => /(page|layout)\.tsx$/.test(f)).map((f) => path.join('app', f)));
  expect(reached.size).toBeGreaterThan(100); // the walk followed the app
  const pulledIn = [...reached].filter(([file]) => ruleFor(file)).map(([file, by]) => `${file}, imported by ${by} (load it from ${LAZY[ruleFor(file)!]})`);
  expect(pulledIn).toEqual([]);
});

it('every module on the list still exists, so a rename cannot empty the check', () => {
  const there = (m: string) =>
    m.endsWith('*')
      ? fs.readdirSync(path.join(WEB, path.dirname(m))).some((f) => names(m, path.join(path.dirname(m), f)))
      : EXTENSIONS.some((e) => fs.existsSync(path.join(WEB, m + e)));
  const missing = Object.keys(LAZY).filter((m) => m.includes('/') && !there(m));
  expect(missing).toEqual([]);
});
