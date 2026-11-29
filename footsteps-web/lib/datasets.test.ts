import fs from 'node:fs';
import path from 'node:path';
import { KINDS } from './aboutText';
import { DATASETS } from './datasets';

const DOCS = path.resolve(__dirname, '../../docs');
const OPS = path.join(DOCS, 'ops');

/** The ids an ops doc says it uses: its frontmatter's `datasets: [a, b]`. Null when it does not say. */
function declared(markdown: string): string[] | null {
  const front = /^---\n([\s\S]*?)\n---/.exec(markdown)?.[1] ?? '';
  const list = /^datasets: *\[(.*)\] *$/m.exec(front)?.[1];
  return list === undefined ? null : list.split(',').map((id) => id.trim()).filter(Boolean);
}

const docs = fs.readdirSync(OPS).filter((f) => f.endsWith('.md'));
const ids = new Set(DATASETS.map((d) => d.id));

describe('the About page’s sources', () => {
  it('every ops doc says which datasets it names (`datasets: []` for none)', () => {
    const silent = docs.filter((f) => declared(fs.readFileSync(path.join(OPS, f), 'utf8')) === null);
    expect(silent).toEqual([]);
  });

  it('every dataset an ops doc names has a row in lib/datasets.ts', () => {
    const missing = docs.flatMap((f) =>
      (declared(fs.readFileSync(path.join(OPS, f), 'utf8')) ?? []).filter((id) => !ids.has(id)).map((id) => `${f}: ${id}`),
    );
    expect(missing).toEqual([]);
  });

  it('every row has one id, a credit, a licence and an https link', () => {
    expect(ids.size).toBe(DATASETS.length);
    for (const d of DATASETS) {
      expect([d.name, d.by, d.use, d.licence.name].filter((s) => !s.trim())).toEqual([]);
      expect(d.url).toMatch(/^https:\/\//);
    }
  });

  it('the measured / modelled / imagined table is the vision’s', () => {
    const vision = fs.readFileSync(path.join(DOCS, 'philosophy/vision.md'), 'utf8');
    const rows = vision
      .split('\n')
      .filter((line) => /^\| (Measured|Modelled|Imagined) \|/.test(line))
      .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));
    expect(KINDS.map((k) => [k.kind, k.examples, k.looks])).toEqual(rows);
  });
});
