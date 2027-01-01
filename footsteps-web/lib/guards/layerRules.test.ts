/** @jest-environment node */
// The lint rules for the map's layers still catch the mistakes they are for (.eslintrc.json; docs/guides/common-mistakes.md). `pnpm lint`
// runs them over the code; this lints the mistakes themselves, so a rule that stops matching fails here.
import path from 'node:path';
import { LegacyESLint } from 'eslint/use-at-your-own-risk';

const WEB = path.join(__dirname, '../..');
const eslint = new LegacyESLint({ cwd: WEB });
const HOOK = 'components/footsteps/hooks/useTerrainLayers.ts';
const RULES = ['no-restricted-syntax', '@typescript-eslint/no-restricted-imports'];

/** The layer rules broken by `code`, as if it were in `file`. */
async function broken(code: string, file = HOOK): Promise<string[]> {
  const [{ messages }] = await eslint.lintText(code, { filePath: path.join(WEB, file) });
  const unread = messages.filter((m: { fatal?: boolean }) => m.fatal);
  expect(unread).toEqual([]);
  return messages.map((m: { ruleId: string | null }) => m.ruleId ?? '').filter((rule: string) => RULES.includes(rule));
}

test.each([
  ['the ground hiding the fields: an offset of its own', 'export const props = { getPolygonOffset: () => [0, -100] };'],
  ['depth typed into a layer', "export const props = { parameters: { depthWriteEnabled: true, depthCompare: 'less-equal' } };"],
  ['a bias of its own', 'export const props = { parameters: { depthBias: -8, depthBiasSlopeScale: -8 } };'],
])('depth outside stacking.ts is refused: %s', async (_, code) => {
  expect(await broken(code)).toContain('no-restricted-syntax');
  expect(await broken(code, 'components/footsteps/layers/stacking.ts')).toEqual([]);
});

test('a plain BitmapLayer is refused, its type is not', async () => {
  expect(await broken("import { BitmapLayer } from '@deck.gl/layers';\nexport const L = BitmapLayer;")).toEqual(['@typescript-eslint/no-restricted-imports']);
  expect(await broken("import type { BitmapLayer } from '@deck.gl/layers';\nexport type L = BitmapLayer;")).toEqual([]);
});

test('a second glide between data years is refused, easing a look is not', async () => {
  const glide = "import useCatchUp from './useCatchUp';\nexport const useGlide = (t: number) => useCatchUp(t, 1);";
  expect(await broken(glide)).toEqual(['@typescript-eslint/no-restricted-imports']);
  expect(await broken(glide, 'components/footsteps/hooks/usePairProgress.ts')).toEqual([]);
  expect(await broken("import { useEasedShare } from './useCatchUp';\nexport const useDim = (t: number) => useEasedShare(t, 1);")).toEqual([]);
});
