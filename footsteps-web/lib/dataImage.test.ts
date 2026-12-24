// Images that carry numbers are decoded in one place, lib/dataImage.ts: a loader with its own options could leave one
// out, and the browser would then be free to alter the values.
import fs from 'node:fs';
import path from 'node:path';

const WEB = path.join(__dirname, '..');
/** The helper, and the terrain layer that hands the same options to deck.gl's own loader. */
const ALLOWED = ['lib/dataImage.ts', 'components/footsteps/layers/TerrainReliefLayer.ts'];

const sources = ['app', 'components', 'lib'].flatMap((dir) =>
  (fs.readdirSync(path.join(WEB, dir), { recursive: true }) as string[])
    .filter((f) => /\.(tsx?|js)$/.test(f) && !/\.test\./.test(f))
    .map((f) => path.join(dir, f)),
);

it('the exact-decode options are written only in the shared helper', () => {
  const writing = sources.filter((f) => /colorSpaceConversion\s*:/.test(fs.readFileSync(path.join(WEB, f), 'utf8')));
  expect(writing.sort()).toEqual([...ALLOWED].sort());
});
