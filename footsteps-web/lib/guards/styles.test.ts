/** @jest-environment node */
// Styles live with their part, and dead ones go (docs/guides/common-mistakes.md). Past mistake: globals.css grew to 893
// lines of every part's rules, many for a slider and effects that no longer existed.
import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';
import ts from 'typescript';
import { PHONE_SCREEN } from '@/components/ui/usePhone';

const WEB = path.join(__dirname, '../..');
const KIB = 1024;
const GLOBALS = 'app/globals.css';

/** Room for the page defaults and the shared colours and sizes, not for a part's rules. A chosen limit. */
const MAX_GLOBALS_BYTES = 5 * KIB;

/** Classes no source file spells out, because a library makes the element or code builds the name: class → which. */
const MADE_ELSEWHERE: Record<string, string> = {};

const files = ['app', 'components', 'lib'].flatMap((dir) =>
  (fs.readdirSync(path.join(WEB, dir), { recursive: true }) as string[]).map((f) => path.posix.join(dir, f)),
);
const read = (file: string) => fs.readFileSync(path.join(WEB, file), 'utf8');
const sheets = new Map(files.filter((f) => f.endsWith('.css')).map((f) => [f, postcss.parse(read(f))]));

/** The classes a stylesheet's rules name (not the text inside `[...]`). */
function classes(sheet: postcss.Root): string[] {
  const found: string[] = [];
  sheet.walkRules((rule) => {
    for (const [, name] of rule.selector.replace(/\[[^\]]*\]/g, '').matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) found.push(name);
  });
  return found;
}

/** Every word of every string in a source file: where a class is put on an element. Comments do not count. */
function words(file: string): string[] {
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) {
      found.push(...node.text.split(/\s+/));
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest));
  return found;
}

it('keeps globals.css small', () => {
  expect(Buffer.byteLength(read(GLOBALS))).toBeLessThanOrEqual(MAX_GLOBALS_BYTES);
});

it('keeps class rules out of globals.css: they sit beside their part', () => {
  expect(classes(sheets.get(GLOBALS)!)).toEqual([]);
});

it('imports every stylesheet from globals.css, or its rules never reach the page', () => {
  const imported: string[] = [GLOBALS];
  sheets.get(GLOBALS)!.walkAtRules('import', (rule) => {
    imported.push(path.posix.join('app', rule.params.replace(/['"]/g, '')));
  });
  expect([...sheets.keys()].filter((f) => !imported.includes(f))).toEqual([]);
});

it('has no rule for a class that nothing uses', () => {
  const sources = files.filter((f) => /\.(tsx?|jsx?)$/.test(f) && !/\.(test|testkit)\./.test(f));
  expect(sources.length).toBeGreaterThan(200); // the walk found the app
  const used = new Set(sources.flatMap(words));
  const ruled = [...sheets].flatMap(([file, sheet]) => classes(sheet).map((name) => ({ file, name })));
  expect(ruled.length).toBeGreaterThan(20); // and its rules
  const unused = ruled.filter(({ name }) => !used.has(name) && !MADE_ELSEWHERE[name]);
  expect([...new Set(unused.map(({ file, name }) => `.${name} (${file}): delete its rules`))]).toEqual([]);
  const gone = Object.keys(MADE_ELSEWHERE).filter((name) => !ruled.some((r) => r.name === name));
  expect(gone).toEqual([]); // so the list can only shrink
});

it('says what a phone is in the same words in CSS and in code', () => {
  let query = '';
  sheets.get(GLOBALS)!.walkAtRules('custom-variant', (rule) => {
    if (rule.params === 'phone') rule.walkAtRules('media', (media) => void (query = media.params));
  });
  expect(query).toBe(PHONE_SCREEN);
});
