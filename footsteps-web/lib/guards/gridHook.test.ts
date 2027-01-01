// The grid hook puts the looks together for the map; nothing else asks it for anything (docs/guides/common-mistakes.md). Past
// mistake: who is in view, its types and its queries lived in the hook, five modules imported them from it, and it grew to 32 KB
// (research 0032). Import who is in view from layers/groupsInView.ts, the data from hooks/gridData.ts and gridLoader.ts.
import fs from 'node:fs';
import path from 'node:path';

const WEB = path.join(__dirname, '../..');

/** May import the hook: the part of the page's state that is about people, and the tests of the hook itself. */
const OWNER = 'components/footsteps/mapState/usePeople.ts';
const ALLOWED = new Set([
  OWNER,
  'components/footsteps/hooks/useGridLayer.test.ts',
  'components/footsteps/hooks/useGridLayer.dry.test.ts',
  'components/footsteps/hooks/gridPath.test.ts',
  'components/footsteps/hooks/gridPath.pins.test.ts',
  'lib/guards/buildsBlockNobody.test.ts',
]);

/** `from`, `import()` or `require` naming the hook, by any path. */
const IMPORTS_THE_HOOK = /(\bfrom\s+|\bimport\(\s*|\brequire(Actual)?\(\s*)['"][^'"]*\/useGridLayer['"]/;

const sources = ['app', 'components', 'lib'].flatMap((dir) =>
  (fs.readdirSync(path.join(WEB, dir), { recursive: true }) as string[])
    .filter((f) => /\.(tsx?|jsx?)$/.test(f))
    .map((f) => path.join(dir, f)),
);
const importers = sources.filter((file) => IMPORTS_THE_HOOK.test(fs.readFileSync(path.join(WEB, file), 'utf8')));

it('only the page\'s people state imports the grid hook', () => {
  expect(importers).toContain(OWNER); // the pattern still finds the hook
  expect(importers.filter((file) => !ALLOWED.has(file))).toEqual([]);
});
