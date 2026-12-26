/** @jest-environment node */
// Which spot a group takes is decided by the ordered list `SPOT_RULES` (components/footsteps/layers/siteRules.ts). A special case
// used to be one more branch somewhere in the ranker; this counts the branches outside the list, so a new one fails here.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const LAYERS = path.join(__dirname, '../../components/footsteps/layers');

/** Branches outside the list today: walking the list and the choice's verdict (siteRules.ts); caching, grid edges, live exclusions and
 * reading the images (siteRanking.ts). Lower a number when one goes. Raise it only for plumbing that cannot change a cell's choice.
 * siteRanking.ts went 45 -> 61 for speed alone: the four corner reads written out, the no-water shortcut and reusing fresh offsets. */
const BRANCHES = { 'siteRules.ts': 15, 'siteRanking.ts': 61 };

const BRANCHING: ts.SyntaxKind[] = [
  ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken,
  ts.SyntaxKind.AmpersandAmpersandEqualsToken, ts.SyntaxKind.BarBarEqualsToken, ts.SyntaxKind.QuestionQuestionEqualsToken,
];

/** How many `if`, `?:`, `case`, `&&`, `||` and `??` the code has outside the declaration of `SPOT_RULES`. */
function branches(code: string): number {
  let found = 0;
  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && node.name.getText() === 'SPOT_RULES') return;
    if (ts.isIfStatement(node) || ts.isConditionalExpression(node) || ts.isCaseClause(node)) found++;
    if (ts.isBinaryExpression(node) && BRANCHING.includes(node.operatorToken.kind)) found++;
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile('ranker.ts', code, ts.ScriptTarget.Latest, true));
  return found;
}

test.each(Object.entries(BRANCHES))('%s has no new special case outside SPOT_RULES', (file, recorded) => {
  // A failure here: make the case a rule in SPOT_RULES (siteRules.ts), with its test in siteRules.test.ts.
  expect(branches(fs.readFileSync(path.join(LAYERS, file), 'utf8'))).toBe(recorded);
});

test('the count sees a special case in the ranker, and not one inside the list', () => {
  const list = 'const SPOT_RULES = [{ claims: (s) => s.wet < 0.5 && !s.modelled }];';
  expect(branches(list)).toBe(0);
  expect(branches(`${list} function rank(s) { if (s.delta) return 0; return s.river ? 1 : 2; }`)).toBe(2);
  expect(branches(`${list} const usable = dry || doubtful;`)).toBe(1);
});
