/** @jest-environment node */
// The cards of the bottom left column are drawn in one place, overlays/CardColumn.tsx, from the answer cardColumn.ts gives. Past
// mistake: the page drew each card itself behind its own mix of "nothing hovered, no one featured, nothing open", so every new card
// meant finding and editing the others' conditions (docs/research/cloud-architecture-1.md). A new card goes in cardColumn.ts.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const WEB = path.join(__dirname, '../..');
const COLUMN = 'components/footsteps/overlays/CardColumn.tsx';
const CARDS = ['FeaturedPerson', 'OtherHumansKey', 'OtherHumansTooltip', 'PersonPanel', 'PhoneSheet', 'PlaceCard', 'ShelterTooltip'];

/** The cards `code` can draw: those whose component (the default export) it imports, re-exports or loads on demand. The helpers and
 * types a card's file also exports are anyone's. */
function cardsDrawn(code: string): string[] {
  const drawn: string[] = [];
  const card = (from: ts.Node | undefined) => (from && ts.isStringLiteralLike(from) ? CARDS.find((c) => c === path.posix.basename(from.text, '.tsx')) : undefined);
  const note = (name: string | undefined) => name && drawn.push(name);
  const isDefault = (e: ts.ImportSpecifier | ts.ExportSpecifier) => !e.isTypeOnly && (e.propertyName ?? e.name).text === 'default';
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node)) {
      const clause = node.importClause;
      const named = clause?.namedBindings;
      if (clause && !clause.isTypeOnly && (clause.name || (named && (ts.isNamespaceImport(named) || named.elements.some(isDefault))))) note(card(node.moduleSpecifier));
    } else if (ts.isExportDeclaration(node)) {
      const named = node.exportClause;
      if (!node.isTypeOnly && named && (ts.isNamespaceExport(named) || named.elements.some(isDefault))) note(card(node.moduleSpecifier));
    } else if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.getText() === 'require')) {
      note(card(node.arguments[0]));
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile('code.tsx', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  return drawn;
}

const sources = ['app', 'components', 'lib'].flatMap((dir) =>
  (fs.readdirSync(path.join(WEB, dir), { recursive: true }) as string[])
    .filter((f) => /\.(tsx?|jsx?)$/.test(f) && !/\.test\.tsx?$/.test(f))
    .map((f) => path.posix.join(dir, f)),
);

it('only the column draws the cards', () => {
  const drawnIn = (file: string) => cardsDrawn(fs.readFileSync(path.join(WEB, file), 'utf8'));
  expect(drawnIn(COLUMN).sort()).toEqual(CARDS); // every card is still found, under its name
  const elsewhere = sources.filter((file) => file !== COLUMN).flatMap((file) => drawnIn(file).map((card) => `${file} draws ${card}`));
  expect(elsewhere).toEqual([]);
});

// The mistake itself, so a check that stops seeing it fails here.
it.each([
  ["import PlaceCard from './overlays/PlaceCard';", ['PlaceCard']],
  ["import PersonPanel, { KnewBlock } from './overlays/PersonPanel';", ['PersonPanel']],
  ["import { default as Card } from '@/components/footsteps/overlays/ShelterTooltip';", ['ShelterTooltip']],
  ["import * as sheet from '@/components/ui/PhoneSheet';", ['PhoneSheet']],
  ["export { default } from './FeaturedPerson';", ['FeaturedPerson']],
  ["const card = lazy(() => import('./overlays/PlaceCard'));", ['PlaceCard']],
  ["import { PlaceRows } from './PlaceCard';", []],
  ["import type { OpenCard } from './PlaceCard';", []],
])('%s', (code, cards) => {
  expect(cardsDrawn(code)).toEqual(cards);
});
