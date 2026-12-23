// Data addresses are written in one place, lib/dataFiles.json: a typed-in one would miss its ?v= or its bump, and the smoke
// and drift checks would not know about it.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import table from './dataFiles.json';
import { dataTemplate, dataUrl } from './dataFiles';

const WEB = path.join(__dirname, '..');
const APP_SOURCE = ['app', 'components', 'lib'];
/** The top folders the table's files live in (grid, terrain, ...). */
const FOLDERS = [...new Set(Object.values(table).flatMap((d) => Object.values(d.files)).map((file: string) => file.split('/')[1]))];
const ADDRESS = new RegExp(`^/(${FOLDERS.join('|')})/.`);

/** The string and template literals in a source file that spell a data address. Comments do not count. */
function typedAddresses(source: string, name = 'x.ts'): string[] {
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    const literal = ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node);
    if (literal && ADDRESS.test(node.text)) found.push(node.text);
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true));
  return found;
}

const sources = APP_SOURCE.flatMap((dir) =>
  (fs.readdirSync(path.join(WEB, dir), { recursive: true }) as string[])
    .filter((f) => /\.(tsx?|js)$/.test(f) && !/\.test\./.test(f))
    .map((f) => path.join(dir, f)),
);

describe('data addresses', () => {
  it('are not typed into the app outside the table', () => {
    const typed = sources.flatMap((f) => typedAddresses(fs.readFileSync(path.join(WEB, f), 'utf8'), f).map((a) => `${f}: ${a}`));
    expect(sources.length).toBeGreaterThan(100);
    expect(typed).toEqual([]);
  });

  it('are seen by the scan when one is typed in', () => {
    const typed = "fetch('/food/food.json?v=3'); fetch(`/grid/humans_${y}.webp`); fetch(`${base}/terrain/earth_1.webp`);";
    expect(typedAddresses(typed)).toHaveLength(3);
    expect(typedAddresses("url.indexOf('/terrain/') // fetch('/food/food.json')")).toEqual([]);
  });
});

describe('dataUrl', () => {
  it('fills the placeholders and adds the dataset’s ?v=', () => {
    expect(dataUrl('terrainDetail', 'tile', { z: 7, x: 63, y: 41 })).toBe(`/terrain/detail/7/63/41.webp?v=${table.terrainDetail.version}`);
    expect(dataUrl('modelledGrids', 'people', { year: -50000 })).toBe(`/grid/humans_-50000.webp?v=${table.modelledGrids.version}`);
  });

  it('leaves a dataset with no version at its bare address', () => {
    expect(dataUrl('water', 'rivers')).toBe('/water/rivers.json');
    expect(dataTemplate('evidence', 'sites')).not.toContain('?');
  });

  it('refuses to leave a placeholder unfilled', () => {
    expect(() => dataUrl('hydeGrids', 'people')).toThrow('{year}');
  });
});
