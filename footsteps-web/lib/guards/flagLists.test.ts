// A flag is one row of lib/flagRegistry.js. It used to be typed again in up to six lists (the page's type, first-render values and reading, the
// close-up's type and all-off values, the menu), so each new flag, and each deleted one, edited them all (task 0050).
import fs from 'node:fs';
import path from 'node:path';
import { FLAGS } from '../flagRegistry';

const WEB = path.resolve(__dirname, '../..');
/** This many flags written out the same way in one file is a list (the old ones held 12 to 28). Fewer is code that needs those flags: the
 * terrain hook reads four. */
const LIST = 6;

const NAME = `(${FLAGS.filter((f) => 'on' in f).map((f) => f.name).join('|')})`;
/** The ways the old lists were written. */
const WAYS: Record<string, RegExp> = {
  'read one by one': new RegExp(`\\.enabled\\(\\s*['"]${NAME}['"]`, 'g'),
  'given a value one by one': new RegExp(`\\b${NAME}: (?:true|false)\\b`, 'g'),
  'described one by one': new RegExp(`\\bname: ['"]${NAME}['"]`, 'g'),
};

/** The lists of flags in one file's text, a message each. */
function lists(file: string, text: string): string[] {
  return Object.entries(WAYS).flatMap(([way, pattern]) => {
    const names = new Set([...text.matchAll(pattern)].map((m) => m[1]));
    return names.size < LIST ? [] : [`${file}: ${names.size} flags ${way}. Derive them from lib/flagRegistry.js (lib/flags.ts \`recordOf\`).`];
  });
}

function sources(dir: string): string[] {
  return fs.readdirSync(path.join(WEB, dir), { withFileTypes: true }).flatMap((e) => {
    const file = `${dir}/${e.name}`;
    if (e.isDirectory()) return sources(file);
    return /\.(ts|tsx|js)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) && file !== 'lib/flagRegistry.js' ? [file] : [];
  });
}

it('has no list of flags outside the registry', () => {
  const found = ['app', 'components', 'lib'].flatMap(sources).flatMap((file) => lists(file, fs.readFileSync(path.join(WEB, file), 'utf8')));
  expect(found).toEqual([]);
});

it.each([
  ['read one by one', "ice: page.enabled('ice'), spread: page.enabled('spread'), sky: page.enabled('sky'), names: page.enabled('names'), tags: page.enabled('tags'), fps: page.enabled('fps')"],
  ['given a value one by one', '{ sky: false, trees: false, fields: false, smoke: false, ground: false, weather: false }'],
  ['described one by one', "[{ name: 'sky' }, { name: 'trees' }, { name: 'fields' }, { name: 'smoke' }, { name: 'ground' }, { name: 'weather' }]"],
])('catches flags %s', (way, text) => {
  expect(lists('x.ts', text)).toEqual([expect.stringContaining(way)]);
});

it('leaves a feature that names a few flags alone', () => {
  expect(lists('x.ts', "flags().enabled('ice'); flags().enabled('pastwater'); flags().enabled('coast'); flags().enabled('terrain_tiles'); flags().enabled('ice')")).toEqual([]);
});
