import { classifyCell, LOOKS, WayOfLife, PASTORAL_MAX_CELL, SETTLED_MIN_CELL, URBAN_MIN_CELL } from './waysOfLife';

describe('classifyCell', () => {
  test('no land use means foragers: the 10,000 BCE and modelled case', () => {
    expect(classifyCell(40, 0, 0)).toBe(WayOfLife.Forager);
    expect(classifyCell(SETTLED_MIN_CELL - 1, 0, 0)).toBe(WayOfLife.Forager);
  });

  test('cropland makes farmers, and outranks the pasture HYDE puts round farms', () => {
    expect(classifyCell(200, 0.02, 0)).toBe(WayOfLife.Farmer);
    expect(classifyCell(200, 0.3, 0.6)).toBe(WayOfLife.Farmer);
  });

  test('a little cropland is still farming; only a trace is foraging', () => {
    expect(classifyCell(200, 0.019, 0)).toBe(WayOfLife.Farmer);
    expect(classifyCell(200, 0.004, 0)).toBe(WayOfLife.Forager);
  });

  test('grazing makes herders where people are as sparse as pastoralists', () => {
    expect(classifyCell(40, 0, 0.1)).toBe(WayOfLife.Herder);
    expect(classifyCell(40, 0, 0.03)).toBe(WayOfLife.Herder);
    expect(classifyCell(40, 0, 0.01)).toBe(WayOfLife.Forager);
  });

  test('a crowded grazing cell where crops are known is mixed farming, not herder camps', () => {
    expect(classifyCell(PASTORAL_MAX_CELL, 0, 0.3)).toBe(WayOfLife.Farmer); // medieval Germany's pastures
    expect(classifyCell(PASTORAL_MAX_CELL - 1, 0, 0.3)).toBe(WayOfLife.Herder);
    expect(classifyCell(5000, 0, 0.5, false, true)).toBe(WayOfLife.Herder); // no crops yet: herders however crowded
  });

  test('a crowded cell cannot be foragers even with no recorded land use', () => {
    expect(classifyCell(SETTLED_MIN_CELL, 0, 0)).toBe(WayOfLife.Farmer);
  });

  test('a city is a city whatever grows round it', () => {
    expect(classifyCell(URBAN_MIN_CELL, 0.9, 0)).toBe(WayOfLife.Urban);
    expect(classifyCell(URBAN_MIN_CELL - 1, 0.9, 0)).toBe(WayOfLife.Farmer);
  });
});

// unitMorphVertex.ts reads a mark's kind from its colour channels.
test('the palette keeps the channels the unit shader reads', () => {
  const g = (way: 0 | 1 | 2 | 3) => LOOKS[way].rgb[1] / 255;
  expect(LOOKS[WayOfLife.Urban].rgb[0] / 255).toBeLessThan(0.5);
  for (const way of [WayOfLife.Forager, WayOfLife.Herder, WayOfLife.Farmer])
    expect(LOOKS[way].rgb[0] / 255).toBeGreaterThanOrEqual(0.5); // only cities have red < 0.5
  expect(g(WayOfLife.Forager)).toBeLessThan(0.8);
  expect(g(WayOfLife.Herder)).toBeLessThan(0.8);
  expect(g(WayOfLife.Farmer)).toBeGreaterThanOrEqual(0.8);
});

describe('classifyCell on an island first settled by farmers', () => {
  const settled = (people: number, crop = 0, grazing = 0, canHerd = false) =>
    classifyCell(people, crop, grazing, false, canHerd, true, true);

  it('never reads foragers, however thin, and counts the settlers\' crops as arrived', () => {
    expect(settled(1)).toBe(WayOfLife.Farmer);
    expect(settled(SETTLED_MIN_CELL * 2)).toBe(WayOfLife.Farmer);
    expect(settled(URBAN_MIN_CELL)).toBe(WayOfLife.Urban);
  });

  it('keeps herders where HYDE grazes a thinly peopled cell and herd animals had arrived', () => {
    expect(settled(40, 0, 0.3, true)).toBe(WayOfLife.Herder);
    expect(settled(40, 0, 0.03, true)).toBe(WayOfLife.Herder);
    expect(settled(40, 0, 0.3)).toBe(WayOfLife.Farmer); // no herd animal yet: the grazing is not read
  });
});

describe('classifyCell with the domesticates gate', () => {
  it('does not read land use as farming or herding before a crop or herd animal arrived', () => {
    expect(classifyCell(200, 0.3, 0, false, false)).toBe(WayOfLife.Forager);
    expect(classifyCell(200, 0, 0.5, true, false)).toBe(WayOfLife.Forager);
    expect(classifyCell(200, 0.3, 0.5, false, true)).toBe(WayOfLife.Herder);
  });

  it('keeps a dense cell foragers where nothing is domesticated, herders where only herds are', () => {
    expect(classifyCell(SETTLED_MIN_CELL * 2, 0, 0, false, false)).toBe(WayOfLife.Forager);
    expect(classifyCell(SETTLED_MIN_CELL * 2, 0, 0.05, false, true)).toBe(WayOfLife.Herder);
    expect(classifyCell(URBAN_MIN_CELL, 0, 0, false, false)).toBe(WayOfLife.Forager);
    expect(classifyCell(URBAN_MIN_CELL, 0, 0, true, false)).toBe(WayOfLife.Urban);
  });

  it('keeps a crowded cell a farming village before towns began in its region', () => {
    expect(classifyCell(URBAN_MIN_CELL, 0.5, 0, true, true, false)).toBe(WayOfLife.Farmer);
    expect(classifyCell(URBAN_MIN_CELL, 0.5, 0, true, true, true)).toBe(WayOfLife.Urban);
  });
});
