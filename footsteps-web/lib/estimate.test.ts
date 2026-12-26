import { agreement, correctionsAt, caveatsAt, estimateLines, placeNotes, seaLevelWithSigma, worldSpreadAt } from './estimate';

describe('estimate panel words', () => {
  test('confidence follows how far published world totals differ', () => {
    expect(agreement(100, 120)).toBe('fair');
    expect(agreement(100, 250)).toBe('rough');
    expect(agreement(100, 1000)).toBe('very rough');
  });

  test('world spread reads the research-0005 envelope and interpolates', () => {
    expect(worldSpreadAt(-10000)).toEqual({ low: 1e6, high: 1e7 });
    const mid = worldSpreadAt(1650)!;
    expect(mid.low).toBeGreaterThan(516e6);
    expect(mid.low).toBeLessThan(592e6);
    expect(worldSpreadAt(-20000)).toBeNull();
  });

  test('before HYDE the people line is the model, very rough, with its range', () => {
    const people = estimateLines({ time: -20000 }).find((l) => l.id === 'people')!;
    expect(people.confidence).toBe('very rough');
    expect(people.source).toMatch(/model/);
    expect(people.why).toMatch(/million|thousand/);
    expect(estimateLines({ time: -20000 }).some((l) => l.id === 'spread')).toBe(false);
  });

  test('HYDE years name HYDE and the year’s published range', () => {
    const lines = estimateLines({ time: 1000 });
    const people = lines.find((l) => l.id === 'people')!;
    expect(people.source).toMatch(/HYDE 3.5/);
    expect(people.confidence).toBe('fair');
    expect(people.why).toMatch(/1000 CE/);
    expect(lines.find((l) => l.id === 'spread')!.confidence).toBe('rough');
    expect(estimateLines({ time: -5000 }).find((l) => l.id === 'people')!.confidence).toBe('very rough');
  });

  test('the in-between line shows only off data years', () => {
    expect(estimateLines({ time: 1000 }).some((l) => l.id === 'between')).toBe(false);
    const between = estimateLines({ time: -2500 }).find((l) => l.id === 'between')!;
    expect(between.why).toMatch(/1,000 years apart/);
    expect(between.confidence).toBe('very rough');
  });

  test('the adjusted spread replaces HYDE’s allocation line when it is drawn', () => {
    const line = estimateLines({ time: -6000, adjusted: true }).find((l) => l.id === 'spread')!;
    expect(line.cite).toMatch(/climate/);
    expect(line.confidence).toBe('very rough');
  });

  test('groups are always illustrative', () => {
    for (const t of [-50000, -3000, 1800]) expect(estimateLines({ time: t }).find((l) => l.id === 'groups')!.confidence).toBe('imagined');
  });

  test('sea level carries its 1σ from the same series as the coasts', () => {
    const lgm = seaLevelWithSigma(-19000);
    expect(lgm.level).toBeLessThan(-100);
    expect(lgm.sigma).toBeGreaterThan(3);
    expect(estimateLines({ time: -19000 }).find((l) => l.id === 'land')!.why).toMatch(/± \d+ m/);
    expect(estimateLines({ time: 1500 }).find((l) => l.id === 'land')!.confidence).toBe('fair');
  });

  test('place caveats fire only inside their box and years', () => {
    expect(caveatsAt(134, -25, 1500)).toHaveLength(1); // central Australia
    expect(caveatsAt(134, -25, 1850)).toHaveLength(0);
    expect(caveatsAt(2, 48, 1500)).toHaveLength(0); // Paris
    expect(caveatsAt(-45, 70, 800)[0].text).toMatch(/Dorset/);
  });

  test('corrections come before caveats', () => {
    const [time, lon, lat] = [600, -19, 65]; // Iceland before its settlers, inside the rough Greenland caveat box
    const corrections = correctionsAt(lon, lat, time);
    expect(corrections.length).toBeGreaterThan(0);
    expect(placeNotes({ time, lon, lat })).toEqual([...corrections, ...caveatsAt(lon, lat, time)]);
  });

  test('the Holocene continent line shows 13,000-3000 BCE only', () => {
    expect(estimateLines({ time: -8000 }).find((l) => l.id === 'continents')!.confidence).toBe('very rough');
    expect(estimateLines({ time: -2000 }).some((l) => l.id === 'continents')).toBe(false);
    expect(estimateLines({ time: -20000 }).some((l) => l.id === 'continents')).toBe(false);
  });

  test('PR 155 corrections show at their place and time', () => {
    expect(correctionsAt(-19, 65, 500)[0].text).toMatch(/first settlers/); // Iceland
    expect(correctionsAt(-19, 65, 1500)).toHaveLength(0);
    expect(correctionsAt(-1.5, 52.5, -20000)[0].text).toMatch(/^Left empty/); // England at the LGM
    expect(correctionsAt(2, 48, -20000)[0].text).toMatch(/^Gathered/); // ice age Europe's core areas
    expect(correctionsAt(134, -25, -20000)[0].text).toMatch(/imagined/); // the rest of the ice age world
    expect(correctionsAt(134, -25, -9000)).toHaveLength(0);
    expect(correctionsAt(-109.35, -27.12, 1600)[0].text).toMatch(/Rapa Nui/);
    expect(correctionsAt(2, 48, 1500)).toHaveLength(0);
  });

  test('a region note shows whenever the drawn image carries the raise (Samoa from 500 BCE)', () => {
    const samoa = (time: number) => correctionsAt(-172.5, -13.6, time).some((c) => /Samoa/.test(c.text));
    expect(samoa(-400)).toBe(true); // slider before 0 CE, but the map draws the raised 0 CE image
    expect(samoa(0)).toBe(true);
    expect(samoa(-600)).toBe(false); // the map draws -1000, which has no raise
  });
});

describe('the people line names its source as lib/provenance.ts labels it', () => {
  it.each([
    [-50000, 'Footsteps’ forager model'],
    [-10000, 'HYDE 3.5'],
    [1900, 'HYDE 3.5'],
    [1950, 'HYDE ↔ GHS-POP'],
    [2025, 'GHS-POP'],
  ])('%p: %s', (time, cite) => {
    expect(estimateLines({ time }).find((l) => l.id === 'people')!.cite).toBe(cite);
  });

  it('has a spread line only in HYDE years, and a way-of-life line worded by source', () => {
    const lineAt = (time: number, id: string) => estimateLines({ time }).find((l) => l.id === id);
    expect(lineAt(-10001, 'spread')).toBeUndefined();
    expect(lineAt(-10000, 'spread')?.cite).toBe('HYDE 3.5 weights');
    expect(lineAt(-8000, 'spread')).toBeDefined();
    expect(estimateLines({ time: -8000, adjusted: true }).find((l) => l.id === 'spread')?.cite).toBe('HYDE + past climate');
    expect(lineAt(1950, 'spread')).toBeUndefined();
    expect(lineAt(-10001, 'life')?.cite).toBe('all foragers');
    expect(lineAt(-10000, 'life')?.cite).toBe('HYDE land use');
    expect(lineAt(1950, 'life')?.cite).toBe('HYDE land use, 1900');
  });
});
