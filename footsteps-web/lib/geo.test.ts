import { distanceKm, EARTH_RADIUS_KM, fiveDegreeKey, gridCellOf, lowerBound } from './geo';

const MEAN_EARTH_RADIUS_KM = 6371; // IUGG mean radius, to the nearest km
const HALF_GLOBE_KM = Math.PI * MEAN_EARTH_RADIUS_KM;
const KM_PER_DEGREE = HALF_GLOBE_KM / 180; // along any great circle, about 111.2 km

describe('distanceKm', () => {
  it('uses the mean radius of the Earth', () => {
    expect(EARTH_RADIUS_KM).toBe(MEAN_EARTH_RADIUS_KM);
  });

  it('is zero from a point to itself', () => {
    for (const [lon, lat] of [[0, 0], [12.5, 41.9], [-180, -45], [30, 90]]) expect(distanceKm(lon, lat, lon, lat)).toBe(0);
  });

  it('is the same both ways', () => {
    expect(distanceKm(12.5, 41.9, -99.1, 19.4)).toBeCloseTo(distanceKm(-99.1, 19.4, 12.5, 41.9), 6);
  });

  it('is a quarter of the globe along the equator, and from the equator to a pole', () => {
    expect(distanceKm(0, 0, 90, 0)).toBeCloseTo(HALF_GLOBE_KM / 2, 6);
    expect(distanceKm(37, 0, -120, 90)).toBeCloseTo(HALF_GLOBE_KM / 2, 6);
  });

  it('is half the globe between opposite points', () => {
    expect(distanceKm(0, 0, 180, 0)).toBeCloseTo(HALF_GLOBE_KM, 6);
    expect(distanceKm(0, 90, 0, -90)).toBeCloseTo(HALF_GLOBE_KM, 6);
    expect(distanceKm(40, 30, -140, -30)).toBeCloseTo(HALF_GLOBE_KM, 3);
  });

  it('takes the short way over 180 degrees', () => {
    expect(distanceKm(179, 0, -179, 0)).toBeCloseTo(2 * KM_PER_DEGREE, 6);
  });

  it('goes over the pole when that is shorter than round it', () => {
    expect(distanceKm(0, 89, 180, 89)).toBeCloseTo(2 * KM_PER_DEGREE, 6);
    expect(distanceKm(-90, -89, 90, -89)).toBeCloseTo(2 * KM_PER_DEGREE, 6);
  });

  it('gives London to New York within 1% of the published 5,570 km', () => {
    const publishedKm = 5570;
    const km = distanceKm(-0.1278, 51.5074, -74.006, 40.7128);
    expect(Math.abs(km - publishedKm) / publishedKm).toBeLessThan(0.01);
  });
});

describe('fiveDegreeKey', () => {
  it('names a cell by its south and west edges, which belong to it', () => {
    expect(fiveDegreeKey(48, 17)).toBe('15,45');
    expect(fiveDegreeKey(45, 15)).toBe('15,45');
    expect(fiveDegreeKey(49.999, 19.999)).toBe('15,45');
    expect(fiveDegreeKey(50, 17)).toBe('15,50');
    expect(fiveDegreeKey(48, 20)).toBe('20,45');
  });

  it('rounds negative coordinates south and west, not towards zero', () => {
    expect(fiveDegreeKey(-0.1, -0.1)).toBe('-5,-5');
    expect(fiveDegreeKey(-5, -5)).toBe('-5,-5');
    expect(fiveDegreeKey(-5.1, -5.1)).toBe('-10,-10');
    expect(fiveDegreeKey(0, 0)).toBe('0,0');
  });

  it('wraps longitude 180 and beyond, both ways', () => {
    expect(fiveDegreeKey(179.9, 2)).toBe('0,175');
    expect(fiveDegreeKey(180, 2)).toBe('0,-180');
    expect(fiveDegreeKey(-180, 2)).toBe('0,-180');
    expect(fiveDegreeKey(187, 2)).toBe('0,-175'); // 173 W
    expect(fiveDegreeKey(-181, 2)).toBe('0,175'); // 179 E
    expect(fiveDegreeKey(48 + 720, 2)).toBe('0,45');
    expect(fiveDegreeKey(48 - 720, 2)).toBe('0,45');
  });

  it('keeps the north pole in the top row, and the south pole in the bottom one', () => {
    expect(fiveDegreeKey(0, 90)).toBe('85,0');
    expect(fiveDegreeKey(0, 85)).toBe('85,0');
    expect(fiveDegreeKey(0, -90)).toBe('-90,0');
  });
});

describe('gridCellOf', () => {
  // The grids in use: HYDE's 5 arc-minutes and the 0.5 degrees of the modelled years.
  const GRIDS = [
    { cellDeg: 1 / 12, width: 4320, height: 2160 },
    { cellDeg: 0.5, width: 720, height: 360 },
  ];

  describe.each(GRIDS)('with $width columns', ({ cellDeg, width, height }) => {
    it('puts the poles in the first and last rows', () => {
      expect(gridCellOf(cellDeg, 0, 90)).toEqual({ width, height, col: width / 2, row: 0 });
      expect(gridCellOf(cellDeg, 0, -90)).toEqual({ width, height, col: width / 2, row: height - 1 });
    });

    it('puts 180 west and 180 east, one meridian, in the first column', () => {
      expect(gridCellOf(cellDeg, -180, 0).col).toBe(0);
      expect(gridCellOf(cellDeg, 180, 0).col).toBe(0);
      expect(gridCellOf(cellDeg, 180 - cellDeg / 2, 0).col).toBe(width - 1);
    });

    it('gives an edge to the cell east and south of it', () => {
      const perDegree = width / 360;
      const col = (180 + 48) * perDegree;
      const row = (90 - 16) * perDegree;
      const nudge = cellDeg / 100;
      expect(gridCellOf(cellDeg, 48, 16)).toMatchObject({ col, row });
      expect(gridCellOf(cellDeg, 48 - nudge, 16 + nudge)).toMatchObject({ col: col - 1, row: row - 1 });
      expect(gridCellOf(cellDeg, 48 + nudge, 16 - nudge)).toMatchObject({ col, row });
    });

    it('keeps every id on the grid, corners included', () => {
      const id = (lon: number, lat: number) => {
        const cell = gridCellOf(cellDeg, lon, lat);
        return cell.row * cell.width + cell.col;
      };
      const half = cellDeg / 2;
      expect(id(-180, 90)).toBe(0);
      expect(id(180 - half, -90)).toBe(width * height - 1);
      for (const lon of [-540, -180, -179.999, 0, 179.999, 180 - 1e-12, 180, 540]) {
        for (const lat of [-90, -89.999, 0, 89.999, 90]) {
          expect(id(lon, lat)).toBeGreaterThanOrEqual(0);
          expect(id(lon, lat)).toBeLessThan(width * height);
        }
      }
    });
  });
});

describe('lowerBound', () => {
  const ids = Uint32Array.from([10, 20, 20, 20, 30, 40]);

  it('is 0 in an empty array', () => {
    expect(lowerBound(new Uint32Array(0), 5)).toBe(0);
  });

  it('is 0 before the first value and the length after the last', () => {
    expect(lowerBound(ids, 3)).toBe(0);
    expect(lowerBound(ids, 41)).toBe(6);
  });

  it('finds an exact value, or the next one up', () => {
    expect(lowerBound(ids, 10)).toBe(0);
    expect(lowerBound(ids, 30)).toBe(4);
    expect(lowerBound(ids, 40)).toBe(5);
    expect(lowerBound(ids, 25)).toBe(4);
  });

  it('finds the first of repeated values', () => {
    expect(lowerBound(ids, 20)).toBe(1);
    expect(lowerBound(Uint32Array.from([7, 7, 7, 7]), 7)).toBe(0);
  });

  it('looks only at the first `length` values', () => {
    expect(lowerBound(ids, 30, 3)).toBe(3);
    expect(lowerBound(ids, 20, 3)).toBe(1);
    expect(lowerBound(ids, 10, 0)).toBe(0);
    // Past `length` a reused buffer can hold anything, so it need not be in order.
    expect(lowerBound(Uint32Array.from([10, 20, 0, 0, 0]), 15, 2)).toBe(1);
  });
});
