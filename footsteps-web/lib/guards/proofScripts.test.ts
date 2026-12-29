// A proof script must compare two different looks (docs/guides/common-mistakes.md). Past mistake: once features were on by default,
// scripts shot "on" as `?name=1` and "off" by leaving the flag out, so they compared on with on and passed (a8f4318, 039a8b9).
// `?name=1` does nothing for a default-on flag: take both addresses from scripts/flag-query.mjs `flagQuery(name, on)`.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { FLAGS } from '@/lib/flagRegistry';

const SCRIPTS = path.join(__dirname, '../../scripts');
const ON_BY_DEFAULT = FLAGS.filter((f) => f.kind === 'off-switch').map((f) => f.name);
const NO_OP = new RegExp(`(^|[?&])(${ON_BY_DEFAULT.join('|')})=1(?![\\d.])`);

/** The string and template literals in a script that turn a default-on flag "on". Comments do not count, nor do sentences
 * about a flag (an address has no spaces). */
function noOpSwitches(source: string, name = 'x.mjs'): string[] {
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    const literal = ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node);
    if (literal && !/\s/.test(node.text) && NO_OP.test(node.text)) found.push(node.text);
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS));
  return found;
}

it('no script switches a default-on flag "on" by hand', () => {
  const scripts = fs.readdirSync(SCRIPTS, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.mjs'));
  expect(scripts.length).toBeGreaterThan(30);
  expect(scripts.flatMap((f) => noOpSwitches(fs.readFileSync(path.join(SCRIPTS, f), 'utf8'), f).map((s) => `${f}: ${s}`))).toEqual([]);
});

it('sees one when it is typed in, and leaves opt-in flags and comments alone', () => {
  expect(noOpSwitches("page.goto(`${base}/?zoom=5${on ? '&food=1' : ''}`)")).toEqual(['&food=1']);
  expect(noOpSwitches("page.goto('/?herds=1&zoom=16') // the old ?food=1")).toEqual([]);
});
