// No source file grows past what one can read and change safely (docs/guides/common-mistakes.md). Past mistake: the wardrobe
// (table and choosing) and the people (generation, card words and drawing) each grew into one file of 46-58 KB.
// Split a big file by what each part owns: data, choosing, words, drawing (lib/wardrobe/, layers/peopleGen.ts and its neighbours).
import fs from 'node:fs';
import path from 'node:path';

const WEB = path.join(__dirname, '../..');
const KIB = 1024;

/** The most a source file (tests too) may be. A chosen limit: about 6,000 tokens, read in one go. */
export const MAX_SOURCE_BYTES = 25 * KIB;

/** Already over when the check arrived, each with its own ceiling. Split one and delete its line; never raise or add one. */
const KNOWN_OVER: Record<string, number> = {
  'components/footsteps/layers/fields.ts': 35 * KIB,
  'components/footsteps/hooks/useGridLayer.ts': 35 * KIB,
  'components/footsteps/FootstepsViz.tsx': 30 * KIB,
};

const sizes = new Map(
  ['app', 'components', 'lib'].flatMap((dir) =>
    (fs.readdirSync(path.join(WEB, dir), { recursive: true }) as string[])
      .filter((f) => /\.(tsx?|jsx?)$/.test(f))
      .map((f) => [path.join(dir, f), fs.statSync(path.join(WEB, dir, f)).size] as const),
  ),
);

it('no source file is over the limit, but those listed, and those do not grow past their ceiling', () => {
  expect(sizes.size).toBeGreaterThan(200); // the walk found the app
  const over = [...sizes]
    .filter(([file, bytes]) => bytes > (KNOWN_OVER[file] ?? MAX_SOURCE_BYTES))
    .map(([file, bytes]) => `${file} is ${bytes} B, over its ${KNOWN_OVER[file] ?? MAX_SOURCE_BYTES}: split it by owner`);
  expect(over).toEqual([]);
});

it('lists only files that are still over, so the list can only shrink', () => {
  const done = Object.keys(KNOWN_OVER).filter((file) => (sizes.get(file) ?? 0) <= MAX_SOURCE_BYTES);
  expect(done).toEqual([]);
});
