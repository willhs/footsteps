/** @jest-environment node */
// No component puts a number on screen by its own rounding and wording: lib/estimate.ts is the one owner of both, so a figure
// cannot look surer than its evidence (docs/design/numbers-shown.md). Past mistakes: "about 4,321 people" for a modelled town, and
// a modelled year shown to the year beside a readout that said "19,800 BCE".
//
// Reads the types, not only the text, since `{band.people} people` is a raw estimate and `{site.name} people` is not.
// It sees: a number-to-words method anywhere; a number set into words next to a unit or a hedge; a head count set into words at all.
// It does not see a number first turned into a string by `String()` and worded elsewhere.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const WEB = path.join(__dirname, '../..');
const OWNER = 'lib/estimate.ts';

/** Not words for a visitor, though they look like it. Each says why; delete a line when its code goes. */
const NOT_SHOWN: Record<string, string[]> = {
  'components/footsteps/hooks/useScenariosInView.ts': ['sphere.halfX.toPrecision(2)', 'sphere.halfY.toPrecision(2)'], // a cache key
  'components/footsteps/layers/fields.ts': ['Math.round(g.people)', 'Math.round(town!.people)'], // a cache key
  'components/footsteps/layers/peopleGen.ts': ['g.people'], // a cache key
};

/** Methods that word a number. `toFixed` also builds shaders and cache keys, so it only counts next to a unit or a hedge. */
const WORDING_METHODS = ['toLocaleString', 'toPrecision'];
const NUMBER_TO_STRING = ['toFixed', ...WORDING_METHODS];
const HEAD_COUNT_NAME = /people|population|persons|household/i;
const UNIT_AFTER = /^\s*(people\b|persons?\b|years?\b|ka\b|BCE\b|CE\b|km\b|km²|m\b|thousand\b|million\b|billion\b|households?\b|°C|mm\b|% [a-z])/i;
const HEDGE_BEFORE = /([~≈±]|\b(about|at least|under|around)\s)\s*$/i;

/** One piece of a sentence being put together: words as typed, or a value set into them. */
type Part = string | ts.Expression;

const isNumber = (checker: ts.TypeChecker, node: ts.Expression): boolean => {
  if (ts.isParenthesizedExpression(node)) return isNumber(checker, node.expression);
  if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
    if (NUMBER_TO_STRING.includes(node.expression.name.text)) return true;
    if (node.expression.name.text === 'replace') return isNumber(checker, node.expression.expression); // a minus sign swapped in
  }
  const type = checker.getNonNullableType(checker.getTypeAtLocation(node));
  const kinds = type.isUnion() ? type.types : [type];
  return kinds.every((t) => (t.flags & ts.TypeFlags.NumberLike) !== 0);
};

/** The name a value goes by: `p.groupPeople` and `Math.round(people)` are both head counts. */
const names = (node: ts.Node): string => {
  if (ts.isIdentifier(node)) return node.text;
  if (ts.isPropertyAccessExpression(node)) return node.name.text;
  if (ts.isCallExpression(node)) return [node.expression, ...node.arguments].map(names).join(' ');
  if (ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node)) return names(node.expression);
  if (ts.isBinaryExpression(node)) return `${names(node.left)} ${names(node.right)}`;
  return '';
};

/** `a + ' people'` as the list of its pieces; anything else is one value. */
const added = (node: ts.Expression): Part[] => {
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) return [...added(node.left), ...added(node.right)];
  return [ts.isStringLiteralLike(node) ? node.text : node];
};

/** The sentences a node puts together, if it does. */
function sentence(node: ts.Node, checker: ts.TypeChecker): Part[] | null {
  if (ts.isTemplateExpression(node)) return [node.head.text, ...node.templateSpans.flatMap((s): Part[] => [s.expression, s.literal.text])];
  if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
    return node.children.flatMap((c): Part[] => (ts.isJsxText(c) ? [c.text] : ts.isJsxExpression(c) && c.expression ? [c.expression] : ['\n']));
  }
  const joins = ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken;
  // Only the whole of a chain of `+`, and only one that makes a string.
  if (joins && !(ts.isBinaryExpression(node.parent) && node.parent.operatorToken.kind === ts.SyntaxKind.PlusToken)) {
    return isNumber(checker, node as ts.Expression) ? null : added(node as ts.Expression);
  }
  return null;
}

/** For the log and the console, not the screen. */
const isForDevelopers = (node: ts.Node): boolean => {
  for (let n: ts.Node | undefined = node.parent; n; n = n.parent) {
    if (ts.isCallExpression(n) && n.expression.getText().startsWith('console.')) return true;
    if (ts.isNewExpression(n) && n.expression.getText() === 'Error') return true;
  }
  return false;
};

function rawNumbers(source: ts.SourceFile, checker: ts.TypeChecker, allowed: string[] = []): string[] {
  const found = new Map<ts.Node, string>();
  const report = (node: ts.Node, why: string) => {
    const code = node.getText(source);
    if (allowed.includes(code) || isForDevelopers(node)) return;
    const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
    found.set(node, `${line + 1}: ${code} (${why})`);
  };
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && WORDING_METHODS.includes(node.expression.name.text)) {
      report(node, 'words a number itself');
    }
    if (ts.isPropertyAccessExpression(node) && node.getText(source) === 'Intl.NumberFormat') report(node, 'words a number itself');
    const parts = sentence(node, checker);
    parts?.forEach((part, i) => {
      if (typeof part === 'string' || !isNumber(checker, part)) return;
      const before = parts[i - 1];
      const after = parts[i + 1];
      if (HEAD_COUNT_NAME.test(names(part))) report(part, 'a head count');
      else if (typeof after === 'string' && UNIT_AFTER.test(after)) report(part, 'a number with a unit');
      else if (typeof before === 'string' && HEDGE_BEFORE.test(before)) report(part, 'a hedged number');
    });
    ts.forEachChild(node, visit);
  };
  visit(source);
  return [...found.values()];
}

const OPTIONS = ts.parseJsonConfigFileContent(ts.readConfigFile(path.join(WEB, 'tsconfig.json'), ts.sys.readFile).config, ts.sys, WEB).options;

const sources = ['app', 'components', 'lib'].flatMap((dir) =>
  (fs.readdirSync(path.join(WEB, dir), { recursive: true }) as string[])
    .filter((f) => /\.tsx?$/.test(f) && !/\.(test|d)\.tsx?$|testkit/.test(f))
    .map((f) => path.posix.join(dir, f)),
);

it('only lib/estimate.ts words a number for the screen', () => {
  const program = ts.createProgram(sources.map((f) => path.join(WEB, f)), OPTIONS);
  const checker = program.getTypeChecker();
  expect(sources.length).toBeGreaterThan(200); // the walk found the app
  expect(sources).toContain(OWNER);
  const found = sources
    .filter((file) => file !== OWNER)
    .flatMap((file) => rawNumbers(program.getSourceFile(path.join(WEB, file))!, checker, NOT_SHOWN[file]).map((what) => `${file}:${what}`));
  expect(found).toEqual([]);
}, 120_000);

// The mistakes themselves, so a check that stops seeing one fails here.
const DECLARED = `declare const band: { people: number; name: string }; declare const km: number; declare const year: number; declare const token: string;\n`;
const CASES: [string, number][] = [
  ['export const a = <p>A guessed band of about {band.people} people</p>;', 1],
  ['export const a = `a group of about ${Math.round(band.people)} people`;', 1],
  ['export const a = `${Math.round(km)} km away`;', 1],
  ["export const a = 'about ' + year + ' BCE';", 1],
  ['export const a = `~${year.toFixed(0)}`;', 1],
  ['export const a = Math.round(km).toLocaleString();', 1],
  ['export const a = new Intl.NumberFormat();', 1],
  ["export const a = `${km.toFixed(1).replace('-', '−')} °C`;", 1],
  ['export const a = <b>Band of {band.people}</b>;', 1],
  ['export const a = `${band.name} people`;', 0],
  ['export const a = `translate(${km}px, ${year}px)`;', 0],
  ['export const a = <b>{band.name}, {year}</b>;', 0],
  ['console.warn(`holds ${band.people} people`);', 0],
  ['export const a = `about ${token} people`;', 0],
];

describe('sees', () => {
  const files = new Map(CASES.map(([code], i) => [path.join(WEB, `__case${i}__.tsx`), `${DECLARED}${code}\n`]));
  const host = ts.createCompilerHost(OPTIONS);
  const { getSourceFile, fileExists, readFile } = host;
  host.getSourceFile = (name, version, ...rest) =>
    files.has(name) ? ts.createSourceFile(name, files.get(name)!, version, true) : getSourceFile.call(host, name, version, ...rest);
  host.fileExists = (name) => files.has(name) || fileExists.call(host, name);
  host.readFile = (name) => files.get(name) ?? readFile.call(host, name);
  let program: ts.Program;
  beforeAll(() => {
    program = ts.createProgram([...files.keys()], { ...OPTIONS, isolatedModules: false }, host);
  }, 120_000);

  it.each(CASES.map(([code, count], i) => [code, count, i] as const))('%s', (_, count, i) => {
    expect(rawNumbers(program.getSourceFile([...files.keys()][i])!, program.getTypeChecker())).toHaveLength(count);
  });
});
