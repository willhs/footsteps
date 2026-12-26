// A rule about a person's day is asked of its owner, not written again (docs/tasks/0029-footsteps-lib-routine-ts-one-owner/findings.md).
// Past copies: the ages 5, 13 and 55 were typed into the routine, the people, their cards, figures, looks and footwear; the follow-a-day
// player worked out the legs of a trip itself; the 3D figure put "what are they doing now" together from four calls.
//   an age against 5, 13 or 55   -> `isInfant`, `isChild`, `isElder` (lib/ageBands.ts)
//   the walking pace             -> `legTimes` (lib/routine.ts); only what draws single steps reads `WALK_MS`
//   a state read off a new plan  -> `stateOf` (lib/routine.ts)
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const WEB = path.join(__dirname, '../..');

const AGE_OWNER = 'lib/ageBands.ts';
const AGE_BOUNDS = ['5', '13', '55'];
/** Each draws one step at a time at the pace: the name tags' port and the footprint shader. */
const PACE_READERS = ['lib/routine.ts', 'lib/gait.ts', 'components/footsteps/layers/PeopleLayer.ts'];
const DAY_OWNER = 'lib/routine.ts';

const COMPARES = new Set([ts.SyntaxKind.LessThanToken, ts.SyntaxKind.LessThanEqualsToken, ts.SyntaxKind.GreaterThanToken, ts.SyntaxKind.GreaterThanEqualsToken]);

/** What in this file writes an owner's rule again. */
function copies(source: string, name: string): string[] {
  const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true);
  const found: string[] = [];
  const isAge = (node: ts.Expression) => /(^|\.)age!?$/.test(node.getText(file));
  const isBound = (node: ts.Expression) => ts.isNumericLiteral(node) && AGE_BOUNDS.includes(node.text);
  const calls = (node: ts.Node, ...names: string[]) => ts.isCallExpression(node) && names.includes(node.expression.getText(file));
  const visit = (node: ts.Node) => {
    if (name !== AGE_OWNER && ts.isBinaryExpression(node) && COMPARES.has(node.operatorToken.kind)) {
      const { left, right } = node;
      if ((isAge(left) && isBound(right)) || (isAge(right) && isBound(left))) found.push(`age: ${node.getText(file)}`);
    }
    if (!PACE_READERS.includes(name) && ts.isImportSpecifier(node) && (node.propertyName ?? node.name).text === 'WALK_MS') found.push('pace: WALK_MS');
    if (name !== DAY_OWNER && calls(node, 'stateAt')) {
      const plan = (node as ts.CallExpression).arguments[0];
      if (plan && calls(plan, 'planOf', 'planDay')) found.push(`now: ${node.getText(file)}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

const sources = ['app', 'components', 'lib'].flatMap((dir) =>
  (fs.readdirSync(path.join(WEB, dir), { recursive: true }) as string[])
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f))
    .map((f) => path.join(dir, f)),
);

it('no file writes a rule of the day again', () => {
  expect(sources.length).toBeGreaterThan(200); // the walk found the app
  const found = sources.flatMap((f) => copies(fs.readFileSync(path.join(WEB, f), 'utf8'), f).map((c) => `${f}: ${c}`));
  expect(found).toEqual([]);
});

it('sees each one when it is typed in, and not its neighbours', () => {
  const typed = `
    import { WALK_MS as PACE } from '@/lib/routine';
    const child = person.age < 13; const elder = 55 <= age; const baby = p.age! < 5;
    const now = stateAt(planOf(p, epochHour(ms)), hour);`;
  expect(copies(typed, 'lib/x.ts')).toEqual([
    'pace: WALK_MS',
    'age: person.age < 13',
    'age: 55 <= age',
    'age: p.age! < 5',
    'now: stateAt(planOf(p, epochHour(ms)), hour)',
  ]);
  // Another age, another number, a count of pages, and a state read off a plan already held.
  expect(copies('const a = p.age < 18; const b = p.age - 55; const c = page < 5; const d = stateAt(plan, hour);', 'lib/x.ts')).toEqual([]);
});
