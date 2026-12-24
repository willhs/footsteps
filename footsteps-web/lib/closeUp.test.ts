import { CLOSE_UP_FROM_ZOOM, closeUpRules, HERD_ZOOM, herdFade, NO_CLOSE_UP_FLAGS, standingOnGround, WILD_ZOOM, wildFade, type CloseUpFlags } from './closeUp';
import type { Shelter } from '@/components/footsteps/layers/shelters';

const ALL: CloseUpFlags = {
  close3d: true, sky: true, shelters: true, trees: true, fields: true, smoke: true, ground: true, weather: true, rivers: true, terrain_tiles: true, herds: true, wild: true,
};
const CLOSE = { zoom: 14, globe: false, settlements: true, mode: 'auto', year: 1000 } as const;
const hut = (width: number) => ({ position: [32.6, 25.7], size: [width, width, 3] }) as unknown as Shelter;

describe('closeUpRules', () => {
  it('shows everything close in on the flat map', () => {
    expect(closeUpRules(ALL, CLOSE)).toEqual({
      onMap: true, on: true, lit: true, ground: true, weather: true, rivers: true, trees: true, dwellings: true, homes3d: true, fields: true, herds: false, wild: false, hearths: true,
    });
  });

  it('brings the herds in only past their zoom, and only with the settlement model', () => {
    const near = { ...CLOSE, zoom: HERD_ZOOM.full };
    expect(closeUpRules(ALL, near).herds).toBe(true);
    expect(closeUpRules(ALL, { ...near, zoom: HERD_ZOOM.from }).herds).toBe(false);
    expect(closeUpRules(ALL, { ...near, settlements: false }).herds).toBe(false);
    expect(closeUpRules({ ...ALL, herds: false }, near).herds).toBe(false);
    expect([herdFade(HERD_ZOOM.from), herdFade(HERD_ZOOM.full)]).toEqual([0, 1]);
  });

  it('brings passing wild herds in only when asked for, past their zoom, with the settlement model whose groups they pass', () => {
    const near = { ...CLOSE, zoom: WILD_ZOOM.full };
    expect(closeUpRules(ALL, near).wild).toBe(true);
    expect(closeUpRules({ ...ALL, wild: false }, near).wild).toBe(false);
    expect(closeUpRules(ALL, { ...near, settlements: false }).wild).toBe(false);
    expect(closeUpRules(ALL, { ...near, globe: true }).wild).toBe(false);
    expect([wildFade(WILD_ZOOM.from), wildFade(WILD_ZOOM.full)]).toEqual([0, 1]);
  });

  it('shows nothing before the page has read its address', () => {
    expect(Object.values(closeUpRules(NO_CLOSE_UP_FLAGS, CLOSE))).not.toContain(true);
  });

  it.each([
    ['zoomed out', { ...CLOSE, zoom: CLOSE_UP_FROM_ZOOM - 0.01 }, true],
    ['on the globe', { ...CLOSE, globe: true }, false],
  ])('has no ground %s, but still wants hearths for the flat smoke', (_, view, onMap) => {
    expect(closeUpRules(ALL, view)).toEqual({
      onMap, on: false, lit: false, ground: false, weather: false, rivers: false, trees: false, dwellings: false, homes3d: false, fields: false, herds: false, wild: false, hearths: true,
    });
  });

  it('has no homes, fields or hearths without the settlement model; trees still ask for the dwellings to clear round', () => {
    const rules = closeUpRules(ALL, { ...CLOSE, settlements: false });
    expect(rules).toMatchObject({ on: true, homes3d: false, fields: false, hearths: false, dwellings: true });
    expect(closeUpRules({ ...ALL, trees: false }, { ...CLOSE, settlements: false }).dwellings).toBe(false);
  });

  it.each([
    ['below the people zoom', { ...CLOSE, zoom: 11.5 }],
    ['in grid mode, which draws no people', { ...CLOSE, mode: 'grid' as const }],
    ['before HYDE, which has no land use', { ...CLOSE, year: -20000 }],
  ])('has no fields %s', (_, view) => {
    expect(closeUpRules(ALL, view).fields).toBe(false);
  });

  it('wants the dwellings for the trees alone, without drawing them as homes', () => {
    expect(closeUpRules({ ...ALL, shelters: false }, CLOSE)).toMatchObject({ dwellings: true, homes3d: false });
  });
});

describe('standingOnGround', () => {
  it('draws the dwellings and clears the trees round them, further round a big roof', () => {
    const inView = [hut(4), hut(20)];
    const { shelters, clearings } = standingOnGround(ALL, inView);
    expect(shelters).toBe(inView);
    expect(clearings.map((c) => c.radius)).toEqual([18, 40]);
  });

  it('keeps each of the two behind its own flag', () => {
    expect(standingOnGround({ ...ALL, shelters: false }, [hut(4)])).toMatchObject({ shelters: [], clearings: [{ radius: 18 }] });
    expect(standingOnGround({ ...ALL, trees: false }, [hut(4)])).toMatchObject({ shelters: [{}], clearings: [] });
  });
});
