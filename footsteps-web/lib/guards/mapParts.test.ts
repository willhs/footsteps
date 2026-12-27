/** @jest-environment node */
// The map page names no layer, control, card or hook: it draws the lists (docs/guides/map-part.md). Past mistake: every feature was wired
// inside FootstepsViz.tsx, 119 edits in 60 days, so unrelated features edited the same lines
// (docs/tasks/0038-footsteps-footstepsviz-tsx-stop-every-change/plan.md). A layer is a row of mapLayers.ts, a control a row of
// mapControls.tsx, shared state a field in mapState/.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { MAP_CONTROLS, MAP_PANELS } from '@/components/footsteps/mapControls';
import { MAP_LAYERS } from '@/components/footsteps/mapLayers';
import { MAP_OVERLAYS } from '@/components/footsteps/mapOverlays';

jest.mock('@mapbox/tiny-sdf', () => ({}));

const VIZ = path.join(__dirname, '../../components/footsteps/FootstepsViz.tsx');
/** All the page may put together. Do not add to it: a feature's import belongs in the file of its list. */
const COMPOSES = ['react', '@/lib/firstLoadMarks', './mapLayers', './mapOverlays', './mapState/useMapState', './views/MapCamera'];

/** Every module `code` imports, re-exports or loads on demand. */
function imported(code: string): string[] {
  const from: string[] = [];
  const visit = (node: ts.Node): void => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) from.push((node.moduleSpecifier as ts.StringLiteral).text);
    else if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.getText() === 'require')) from.push(node.arguments[0].getText().slice(1, -1));
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile('code.tsx', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  return from;
}

it('the page imports only what it puts together', () => {
  expect(imported(fs.readFileSync(VIZ, 'utf8')).sort()).toEqual([...COMPOSES].sort());
});

it('sees an import however it is written', () => {
  expect(imported("import x from './a'; export { y } from './b'; const z = lazy(() => import('./c'));")).toEqual(['./a', './b', './c']);
});

/** The names of `code`'s function `name` that a function made inside it uses. */
function keptByInnerFunctions(code: string, name: string): string[] {
  const kept = new Set<string>();
  const visit = (node: ts.Node, locals: Set<string> | null, inner: boolean): void => {
    if (!locals) {
      if (ts.isFunctionDeclaration(node) && node.name?.text === name) {
        const mine = new Set<string>();
        const collect = (n: ts.Node): void => {
          if ((ts.isVariableDeclaration(n) || ts.isParameter(n) || ts.isBindingElement(n)) && ts.isIdentifier(n.name)) mine.add(n.name.text);
          if (n === node || !ts.isFunctionLike(n)) ts.forEachChild(n, collect);
        };
        collect(node);
        ts.forEachChild(node, (n) => visit(n, mine, false));
      } else ts.forEachChild(node, (n) => visit(n, null, false));
      return;
    }
    const property = ts.isPropertyAccessExpression(node.parent) && node.parent.name === node;
    if (inner && ts.isIdentifier(node) && !property && locals.has(node.text)) kept.add(node.text);
    ts.forEachChild(node, (n) => visit(n, locals, inner || ts.isFunctionLike(node)));
  };
  visit(ts.createSourceFile('code.tsx', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX), null, false);
  return [...kept];
}

// The build puts the hooks' code inside the page's function. A function made there that uses `map` makes every callback a layer keeps hold
// that render's layers too: after a visit to the close-up 43 vertex arrays were held, not 17, and more each time (task 0038).
it.each([
  ['FootstepsViz.tsx', 'FootstepsViz', ['onLoadingChange', 'loadingKey', 'firstLoad']],
  ['mapLayers.ts', 'useMapLayers', []],
  ['mapState/useMapState.ts', 'useMapState', []],
])('%s: no function made in it holds on to the map', (file, name, allowed) => {
  const code = fs.readFileSync(path.join(path.dirname(VIZ), file), 'utf8');
  expect(code).toContain(`function ${name}(`);
  expect(keptByInnerFunctions(code, name).filter((x) => !(allowed as string[]).includes(x))).toEqual([]);
});

it('sees a function that holds on to the map', () => {
  const code = 'function Page({ time }) { const map = useMap(time); const { people: { shown } } = map; const a = rows.map((r) => r.use(map)); return () => a.b.time + shown; }';
  expect(keptByInnerFunctions(code, 'Page').sort()).toEqual(['a', 'map', 'shown']);
});

// React tells two parts of a list apart by their name.
it.each([['layers', MAP_LAYERS], ['overlays', MAP_OVERLAYS], ['panels', MAP_PANELS], ['controls', MAP_CONTROLS]])('no two %s share a name', (_, list) => {
  const names = list.map(({ name }) => name);
  expect(names).toEqual([...new Set(names)]);
});

it('a phone has one button, so one panel is its menu', () => {
  expect(MAP_PANELS.filter(({ phoneMenu }) => phoneMenu)).toHaveLength(1);
});
