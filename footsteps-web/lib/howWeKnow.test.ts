import { howWeKnow, type OnScreen } from './howWeKnow';
import type { Tier } from './provenance';

const NOTHING: OnScreen = { settlements: false, shelters: false, smoke: false, names: false, otherHumans: false, closeUp: null, terrainTiles: false, dated: [] };
const at = (year: number, tier: Tier, on: Partial<OnScreen> = {}, adjusted = false) =>
  howWeKnow({ year, adjusted, on: { ...NOTHING, ...on } }).find((claim) => claim.tier === tier)!;
const long = (claim: { more: { text: string }[] }) => claim.more.map((m) => m.text).join('\n');

describe('people sit under the claim their year can make', () => {
  test('HYDE and GHS-POP years are measured, each by its own name', () => {
    expect(at(-1000, 'measured').says).toMatch(/HYDE/);
    expect(at(2000, 'measured').says).toMatch(/GHS-POP/);
    expect(at(2000, 'measured').says).not.toMatch(/HYDE/);
    expect(at(-1000, 'modelled').says).not.toMatch(/How many people/);
  });
  test('before HYDE they are modelled, never measured, and no land use is claimed', () => {
    expect(at(-20000, 'measured').says).toBe('Ground height, as it is today.');
    expect(at(-20000, 'modelled').says).toMatch(/our own model.*No one has counted them/);
    expect(at(-20000, 'modelled').says).not.toMatch(/HYDE/);
    expect(at(-20000, 'modelled').more[0].link?.text).toBe('How the model was made');
  });
  test('the adjusted spread is modelled, whatever the year', () => {
    expect(at(-8000, 'measured', {}, true).says).not.toMatch(/people/);
    expect(at(-8000, 'modelled', {}, true).says).toMatch(/HYDE’s counts, moved/);
  });
});

test('it names only what is on screen', () => {
  expect(long(at(-20000, 'modelled'))).not.toMatch(/Ice sheets/);
  expect(long(at(-20000, 'modelled', { dated: [{ id: 'ice', label: 'Ice sheets: PaleoMIST', title: 'Dated.' }] }))).toMatch(/Ice sheets: PaleoMIST\. Dated\./);
  expect(at(1000, 'imagined').says).not.toMatch(/names|Close in/);
  expect(at(1000, 'imagined', { names: true, closeUp: { imagined: ['trees', 'light', 'surface'], title: 't' } }).says).toMatch(
    /names, faces and daily lives\. Close in: trees, light and surface\./,
  );
  expect(long(at(1000, 'imagined', { settlements: true }))).toMatch(/In towns the streets, the market and the walking people are imagined, and a thinned crowd is drawn/);
  expect(long(at(1000, 'imagined', { smoke: true }))).not.toMatch(/Smoke/);
});
