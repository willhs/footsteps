// "Fetch once, keep it, ask again after a failure" is lib/loadOnce.ts, not a variable of your own (docs/guides/common-mistakes.md).
// Past mistakes, each in a hand-written cache: a failed ground index was kept until reload (fixed in 0e09c2d), a missing year was
// asked for 443 times (93a7bb2), and every era image was kept for good (0e09c2d). This finds promises a module holds itself.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const WEB = path.join(__dirname, '../..');

/** The loaders that may hold their own promises, and why. A new one uses `once` or `loads` from lib/loadOnce.ts. */
const OWN_CACHE: Record<string, string> = {
  'components/footsteps/hooks/gridLoader.ts: gridOnly': 'only requests in flight, over the worker protocol',
  'components/footsteps/hooks/gridLoader.ts: morphCache': 'its own limit, and marks which answers have landed',
  'components/footsteps/hooks/gridLoader.ts: viewCache': 'its own limit, forgets failures',
  'components/footsteps/hooks/gridLoader.ts: pending': 'callers waiting on a worker reply, not a cache',
  'components/footsteps/hooks/gridWorker.ts: builds': 'only builds in flight, in the worker',
  'components/footsteps/hooks/usePresenceLayers.ts: inFlight': 'only requests in flight',
  'lib/snowLine.ts: loading': 'many tiles share one result; forgets failures',
  // KNOWN FAILURES: a failed request is kept until the page is reloaded. Move to lib/loadOnce.ts and delete the line.
  'components/footsteps/hooks/gridData.ts: siteRankers': 'KNOWN: a failed water-distance fetch leaves groups unranked',
  'components/footsteps/hooks/useTerrainLayers.ts: pastWaterPublished': 'KNOWN: one network failure turns past-water images off',
  'lib/scriptFonts.ts: loads': 'KNOWN: a failed font is not asked for again',
};

const HELPERS = /^(once|loads|recent)\b/;

/** Module-level variables that hold a promise, or a Map of them, which the module fills and clears by hand. */
function heldPromises(source: string, name = 'x.ts'): string[] {
  const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true);
  return file.statements.filter(ts.isVariableStatement).flatMap((statement) =>
    statement.declarationList.declarations
      .filter(({ type, initializer }) => {
        if (initializer && (ts.isArrowFunction(initializer) || ts.isFunctionExpression(initializer))) return false;
        if (initializer && ts.isCallExpression(initializer) && HELPERS.test(initializer.expression.getText(file))) return false;
        const typeArguments = initializer && ts.isNewExpression(initializer) ? (initializer.typeArguments ?? []) : [];
        return [type, ...typeArguments].some((t) => t && /\bPromise</.test(t.getText(file)));
      })
      .map((d) => d.name.getText(file)),
  );
}

const sources = ['app', 'components', 'lib'].flatMap((dir) =>
  (fs.readdirSync(path.join(WEB, dir), { recursive: true }) as string[])
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f))
    .map((f) => path.join(dir, f)),
);

it('no module keeps a fetch of its own outside lib/loadOnce.ts, but those listed', () => {
  const held = sources.filter((f) => f !== 'lib/loadOnce.ts').flatMap((f) => heldPromises(fs.readFileSync(path.join(WEB, f), 'utf8'), f).map((v) => `${f}: ${v}`));
  expect(held.sort()).toEqual(Object.keys(OWN_CACHE).sort());
});

it('sees one when it is typed in, and not the helpers', () => {
  const typed = 'let pending: Promise<number> | null = null; const byKey = new Map<string, Promise<number>>();';
  expect(heldPromises(typed)).toEqual(['pending', 'byKey']);
  expect(heldPromises('const load = once(async (): Promise<number> => 1); const get = (): Promise<number> => load();')).toEqual([]);
});
