/** @jest-environment node */
// Real-data check of which herds the food table allows (docs/ops/close-up-scene.md "Herds"). Skipped unless FOOTSTEPS_FOOD points at
// the shipped table: FOOTSTEPS_FOOD=/path/to/footsteps-web/public/food/food.json pnpm exec jest herds.real
jest.mock('@deck.gl/layers', () => ({ ScatterplotLayer: class {} }));
import fs from 'node:fs';
import type { FoodData } from '@/lib/food';
import { animalsAround } from '@/lib/waysOfLife';
import { HERD_SPECIES, herdSpecies } from './herds';

const FILE = process.env.FOOTSTEPS_FOOD ?? '';
const run = FILE ? describe : describe.skip;

run('herds against the shipped food table', () => {
  const food: FoodData = FILE ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : null;
  const herded = (lon: number, lat: number, year: number) => animalsAround(food, lon, lat, year).filter((id) => id in HERD_SPECIES).sort();

  it.each([
    ['Valley of Mexico', -99.1, 19.4], ['Yucatan', -89, 20.5], ['Ohio', -83, 40], ['US Southwest', -108, 36], ['central Amazon', -60, -3],
    ['Pampas', -61, -36], ['south-east Australia', 147, -35], ['New Zealand', 175, -38], ['Hawaii', -155.5, 19.6], ['highland New Guinea', 144, -6],
  ])('%s has no herd at any year before contact', (_, lon, lat) => {
    for (let year = -10000; year <= 1400; year += 100) expect([year, herded(lon, lat, year)]).toEqual([year, []]);
  });

  it('has llamas and nothing else in the Andes before contact', () => {
    expect(herded(-71.9, -13.5, 1400)).toEqual(['llama']);
  });

  it.each([
    ['Mongolian steppe', 106, 49.7, 1000], ['Valley of Mexico', -99.1, 19.4, 1700], ['south-east Australia', 147, -35, 1900], ['Nile', 31.25, 29.85, -3000],
  ])('%s has a herd', (_, lon, lat, year) => {
    expect(herdSpecies(animalsAround(food, lon, lat, year), 0.5)).not.toBeNull();
  });
});
