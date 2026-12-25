import { ABANDONMENT_FADE_KM, FIRST_SETTLEMENTS, abandonmentShares, unsettledAt, unsettledCells } from './firstSettlement';

describe('firstSettlement', () => {
  it('empties islands before their first settlers and not after', () => {
    expect(unsettledAt(-19, 64.5, 800)?.name).toBe('Iceland');
    expect(unsettledAt(-19, 64.5, 900)).toBeNull();
    expect(unsettledAt(-90.5, -0.7, 1500)?.name).toBe('Galápagos');
    expect(unsettledAt(-155.5, 19.6, 1000)?.name).toBe('Hawaii');
    expect(unsettledAt(-155.5, 19.6, 1200)).toBeNull();
    expect(unsettledAt(174.8, -41.3, 1200)?.name).toBe('New Zealand'); // HYDE has people here at 1200; the rats say ~1280
    expect(unsettledAt(174.8, -41.3, 1300)).toBeNull();
    expect(unsettledAt(47, -19, 0)?.name).toBe('Madagascar and Comoros');
    expect(unsettledAt(-77, 21.5, -5000)?.name).toBe('Greater Antilles');
    expect(unsettledAt(178, -17.8, -2000)?.name).toMatch(/Fiji/);
    expect(unsettledAt(178, -17.8, -1000)).toBeNull();
    expect(unsettledAt(-175.2, -21.1, -2000)?.name).toMatch(/Tonga/);
    expect(unsettledAt(168.3, -17.7, -3000)?.name).toBe('Vanuatu');
    expect(unsettledAt(144.8, 13.4, -2000)?.name).toBe('Mariana Islands');
    expect(unsettledAt(-16.9, 32.65, 1400)?.name).toBe('Madeira');
    expect(unsettledAt(-16.9, 32.65, 1500)).toBeNull();
  });

  it('empties the Lucayan islands until 700 CE and leaves northern Cuba peopled', () => {
    const islands: [string, number, number][] = [
      ['Grand Bahama', -78.4, 26.6],
      ['Andros', -78, 24.5],
      ['Ragged Island', -75.73, 22.2],
      ['Great Inagua', -73.3, 21.05],
      ['Grand Turk', -71.14, 21.47],
    ];
    for (const [name, lon, lat] of islands) expect([name, unsettledAt(lon, lat, 600)?.name]).toEqual([name, expect.stringMatching(/Bahamas/)]);

    const cuba: [string, number, number][] = [
      ['Havana', -82.38, 23.1],
      ['Cayo Coco', -78.4, 22.5],
      ['Nuevitas', -77.26, 21.55],
      ['Gibara', -76.13, 21.11],
      ['Baracoa', -74.5, 20.35],
    ];
    for (const [name, lon, lat] of cuba) expect([name, unsettledAt(lon, lat, 600)]).toEqual([name, null]);
  });

  it('never touches a mainland coast', () => {
    const mainland: [string, number, number][] = [
      ['Cape Juby, Morocco', -12.9, 27.95],
      ['Tarfaya, Morocco', -12.93, 27.94],
      ['Miami, Florida', -80.2, 25.8],
      ['Cancún, Yucatán', -86.85, 21.16],
      ['Caracas coast, Venezuela', -66.9, 10.6],
      ['Mozambique coast', 40.7, -15.0],
      ['Tierra del Fuego', -68, -54.5],
      ['Ecuador coast', -80.5, -1],
      ['Norway, North Cape', 25.8, 71.1],
      ['Morocco, Essaouira', -9.77, 31.5],
      ['Senegal, Dakar', -17.45, 14.7],
      ['New Guinea, Port Moresby', 147.2, -9.4],
      ['Solomons, Guadalcanal', 160, -9.5],
    ];
    for (const [name, lon, lat] of mainland) expect([name, unsettledAt(lon, lat, -10000)]).toEqual([name, null]);
  });

  it('keeps boxes valid', () => {
    for (const s of FIRST_SETTLEMENTS) {
      expect(s.box[0]).toBeLessThan(s.box[1]);
      expect(s.box[2]).toBeLessThan(s.box[3]);
      expect(s.source.length).toBeGreaterThan(20);
    }
  });

  // The grid decoder empties cells by this mask: it must pick exactly the cells `unsettledAt` does.
  it.each([
    [720, 360, -20000], // the modelled 0.5° grid, glacial maximum: islands and the abandoned north
    [720, 360, 1500],
    [1440, 720, -1000], // a finer grid, so box edges fall elsewhere between cell centres
  ])('marks the same cells for a whole %i × %i image of %i as asking cell by cell', (width, height, year) => {
    const cells = unsettledCells(year, width, height)!;
    const deg = 360 / width;
    let marked = 0;
    const wrong: number[] = [];
    for (let i = 0; i < width * height; i++) {
      const expected = unsettledAt(-180 + ((i % width) + 0.5) * deg, 90 - (Math.floor(i / width) + 0.5) * deg, year) ? 1 : 0;
      marked += cells[i];
      if (cells[i] !== expected) wrong.push(i);
    }
    expect(wrong.slice(0, 5)).toEqual([]);
    expect(marked).toBeGreaterThan(100);
  });

  it('thins people out toward the regions left empty, with no step at their edges', () => {
    const [width, height] = [720, 360];
    const shares = abandonmentShares(-20000, width, height)!;
    const at = (lon: number, lat: number) => shares[Math.floor((90 - lat) * 2) * width + Math.floor((lon + 180) * 2)];
    expect(at(-1.5, 52)).toBe(0); // Britain
    expect(at(-0.6, 44.8)).toBe(1); // Bordeaux
    for (const lon of [-3.25, 1.25, 4.25]) {
      let last = at(lon, 53);
      for (let lat = 52.5; lat > 45; lat -= 0.5) {
        const here = at(lon, lat);
        expect(here).toBeGreaterThanOrEqual(last);
        expect(here - last).toBeLessThan((1.6 * 0.5 * 111.2) / ABANDONMENT_FADE_KM); // a smoothstep's steepest is 1.5 times its average
        last = here;
      }
      expect(last).toBe(1);
    }
    expect(abandonmentShares(-12000, width, height)).toBeNull();
  });

  it('has nothing to mark once the last islands are settled', () => {
    expect(unsettledCells(1769, 720, 360)).not.toBeNull(); // the Seychelles, empty until 1770
    expect(unsettledCells(1770, 720, 360)).toBeNull();
  });

  it('leaves Britain and the north European plain empty at the glacial maximum, not before or after', () => {
    expect(unsettledAt(-1.5, 52, -20000)?.name).toMatch(/Britain/);
    expect(unsettledAt(-1.5, 52, -30000)).toBeNull();
    expect(unsettledAt(-1.5, 52, -12000)).toBeNull();
    expect(unsettledAt(10, 54, -18000)?.name).toMatch(/north European plain/);
    expect(unsettledAt(10, 50, -18000)).toBeNull(); // south Germany kept its people
    expect(unsettledAt(38, 51, -20000)).toBeNull(); // Kostenki, on the Don, was occupied
  });
});
