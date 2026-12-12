/**
 * @jest-environment node
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { ExpansionData } from './languageExpansions';
import { imaginedName, isTakenName, rowsHere, soundBasis, type NameData, type NameKind, type NameRequest } from './names';

const load = <T>(rel: string) => JSON.parse(readFileSync(join(__dirname, '../public', rel), 'utf8')) as T;
const data: NameData = {
  sounds: load<NameData['sounds']>('names/sounds.json'),
  expansions: load<ExpansionData>('languages/expansions.json'),
};

const at = (lat: number, lon: number, year: number, id = 'p1', kind: NameKind = 'person'): NameRequest => ({ lat, lon, year, id, kind });
const name = (request: NameRequest) => imaginedName(data, request);
const ids = (n: number) => Array.from({ length: n }, (_, i) => `id-${i}`);
/** Every name a few hundred people and villages get at one spot. */
const many = (lat: number, lon: number, year: number, n = 300) =>
  ids(n).flatMap((id) => (['person', 'village'] as const).map((kind) => name(at(lat, lon, year, id, kind))));

/** Latin letters and their marks, plus the signs the romanisation uses (ʼ ʿ and the click letters). */
const ROMANISED = /^[\p{Lu}ʼʿǀǃǁǂʘ][\p{L}\p{M}ʼʿ]+$/u;

const UR = [30.96, 46.1, -2100] as const;
const TAHITI = [-17.65, -149.4, 1200] as const;
const TBILISI = [41.7, 44.8, -15000] as const;

describe('imagined names', () => {
  it('gives the same person the same name every load', () => {
    expect(name(at(...UR, 'p1'))).toEqual(name(at(...UR, 'p1')));
    // Pinned: a change here renames everyone on the map.
    expect(
      [at(...UR, 'p1'), at(...UR, 'p1', 'village'), at(...TAHITI, 'p1'), at(45.05, 1.17, -15000, 'p1'), at(35, 135.77, 1100, 'p1')].map(
        (r) => name(r).roman,
      ),
    ).toEqual(['Imil', 'Isahi', 'Sipa', 'Tipa', 'Ipango']);
  });

  it('gives different people and villages different names', () => {
    expect(new Set(ids(100).map((id) => name(at(...UR, id)).roman)).size).toBeGreaterThan(85);
    const same = ids(100).filter((id) => name(at(...UR, id)).roman === name(at(...UR, id, 'village')).roman);
    expect(same.length).toBeLessThan(3);
  });

  it('keeps the name when the caller names the script row it would have drawn', () => {
    const persepolis = at(29.93, 52.89, -500);
    for (const id of ids(30)) {
      const drawn = name({ ...persepolis, id });
      expect(name({ ...persepolis, id, rowId: drawn.rowId })).toEqual(drawn);
    }
  });

  it('takes the sounds from the script row the caller writes in', () => {
    const persepolis = at(29.93, 52.89, -500);
    expect(name({ ...persepolis, rowId: 'aramaic' })).toMatchObject({
      rowId: 'aramaic',
      source: { tier: 'written-language', written: 'Aramaic', script: 'Aramaic' },
    });
    expect(name({ ...persepolis, rowId: 'old-persian' })).toMatchObject({
      rowId: 'old-persian',
      source: { tier: 'written-language', written: 'Old Persian' },
    });
    expect(name({ ...persepolis, rowId: null })).toMatchObject({ rowId: null, source: { tier: 'later-language' } });
    expect(name({ ...persepolis, rowId: 'not-in-this-table' })).toMatchObject({ rowId: 'not-in-this-table', source: { tier: 'later-language' } });
  });

  it('takes sounds from a living relative of the written language, and says so', () => {
    const ur = name(at(...UR));
    expect(ur.rowId).toBe('cuneiform-mesopotamia');
    expect(ur.source).toMatchObject({ tier: 'written-language', language: 'Standard Arabic' });
    expect(soundBasis(ur.source)).toMatch(
      /^Cuneiform wrote Akkadian \(and Sumerian, which has no living relatives\) here; sounds of Standard Arabic, a living relative [\d,]+ km away$/,
    );
  });

  it('names no language before 3050 BCE', () => {
    const lascaux = name(at(45.05, 1.17, -15000));
    expect(lascaux.rowId).toBeNull();
    expect(lascaux.source).toMatchObject({ tier: 'macroarea-pool', macroarea: 'Eurasia' });
    expect(soundBasis(lascaux.source)).toMatch(/^no language can be named this long ago; common sounds of \d+ Eurasia languages$/);
  });

  it.each([
    ['a spreading family', TAHITI, 'family-spreading', /^Austronesian spreading here \(Wilmshurst et al\. 2011\); sounds of /],
    ['an earlier stand-in', [38.66, -90.06, 1100], 'later-language', /standing in for an unknown earlier language$/],
    ['a documented language', [40.7, -74, 1700], 'documented-nearby', /^sounds of .+ \(\w+\), documented [\d,]+ km away$/],
  ] as const)('falls back to %s, and says so', (_, [lat, lon, year], tier, words) => {
    const got = name(at(lat, lon, year, 'p1'));
    expect(got.source.tier).toBe(tier);
    expect(soundBasis(got.source)).toMatch(words);
  });

  it('sounds distinct between regions: open syllables in Polynesia, closed ones and clusters in the Caucasus', () => {
    const sounds = (lat: number, lon: number, year: number) => many(lat, lon, year).map((n) => n.syllables);
    const polynesia = sounds(...TAHITI);
    expect(polynesia.filter((n) => n.some((s) => s.coda.length > 0 || s.onset.length > 1))).toEqual([]);
    const caucasus = sounds(...TBILISI);
    expect(caucasus.filter((n) => n.some((s) => s.onset.length === 2 || s.coda.length === 2)).length).toBeGreaterThan(50);
  });

  it('never hands out a famous name', () => {
    const famous = ['isa', 'ali', 'mao', 'rama', 'adam', 'maria', 'sita', 'kali', 'musa', 'anu', 'roma', 'ur', 'nero', 'titi', 'poo'];
    const places = [UR, TAHITI, [35, 135.77, 1100], [41.9, 12.5, 100], [25.6, 85.1, -250], [45.05, 1.17, -15000]] as const;
    const got = places.flatMap(([lat, lon, year]) => many(lat, lon, year, 600)).map((n) => n.roman.toLowerCase());
    expect(got.filter((n) => famous.includes(n))).toEqual([]);
    expect(['Muḥammad', 'Isaa', 'Naanak', 'Ngala'].map(isTakenName)).toEqual([true, true, true, false]);
  });
});

describe('coverage', () => {
  const YEARS = [-100000, -15000, -5000, -3050, -1000, 100, 1100, 1499, 1500, 1900, 2025];
  const bad = (requests: NameRequest[]) =>
    requests.filter((r) => !ROMANISED.test(name(r).roman)).map((r) => `${r.lat},${r.lon},${r.year}: ${name(r).roman}`);
  const centre = ([s, w, n, e]: readonly number[]) => [(s + n) / 2, (w + e) / 2] as const;
  const both = (lat: number, lon: number, year: number, id: string) => [at(lat, lon, year, id), at(lat, lon, year, id, 'village')];

  it('names people and villages in every script row, area and era of the research table', () => {
    expect(data.sounds.rows).toHaveLength(68);
    const requests = data.sounds.rows.flatMap((row) =>
      row.boxes.flatMap((box) =>
        [row.from, Math.floor((row.from + row.to) / 2), row.to].flatMap((year) => {
          const [lat, lon] = centre(box);
          expect(rowsHere(data.sounds, lat, lon, year).map((r) => r.id)).toContain(row.id);
          return both(lat, lon, year, row.id).map((r) => ({ ...r, rowId: row.id }));
        }),
      ),
    );
    expect(bad(requests)).toEqual([]);
  });

  it('names people and villages in every cited language expansion', () => {
    const requests = data.expansions.rows.flatMap((row) =>
      row.boxes.flatMap((box) => {
        const [lat, lon] = centre(box);
        return both(lat, lon, row.from_year, row.id);
      }),
    );
    expect(bad(requests)).toEqual([]);
  });

  it('names people and villages anywhere on land or sea, in any year', () => {
    const requests = YEARS.flatMap((year) =>
      Array.from({ length: 11 }, (_, i) => -75 + i * 15).flatMap((lat) =>
        Array.from({ length: 12 }, (_, j) => -180 + j * 30).flatMap((lon) => both(lat, lon, year, `${lat},${lon}`)),
      ),
    );
    expect(bad(requests)).toEqual([]);
  });

  it('wraps a longitude from a panned map', () => {
    expect(name(at(UR[0], UR[1] + 360, UR[2]))).toEqual(name(at(...UR)));
  });
});

describe('sample sheet', () => {
  // The research's 20 places and five more: one person and one village each, 50 names.
  const PLACES: [string, number, number, number][] = [
    ['Lascaux', 45.05, 1.17, -15000], ['Blombos Cave', -34.4, 21.2, -70000], ['Ur', 30.96, 46.1, -2100], ['Thebes', 25.7, 32.6, -1350],
    ['Knossos', 35.3, 25.16, -1400], ['Tyre', 33.27, 35.2, -800], ['Persepolis', 29.93, 52.89, -500], ['Athens', 37.98, 23.73, -400],
    ['Pataliputra', 25.6, 85.1, -250], ['Rome', 41.9, 12.5, 100], ['Luoyang', 34.6, 112.4, 100], ['Uppsala', 59.86, 17.64, 400],
    ['Kerry', 52.1, -9.5, 500], ['Aksum', 14.13, 38.72, 500], ['Tikal', 17.22, -89.62, 700], ['Kyoto', 35, 135.77, 1100],
    ['Cahokia', 38.66, -90.06, 1100], ['Tahiti', -17.65, -149.4, 1200], ['Great Zimbabwe', -20.27, 30.93, 1300],
    ['Cusco', -13.52, -71.97, 1400], ['Timbuktu', 16.77, -3, 1500], ['Oaxaca', 17.06, -96.72, 1600], ['Hoggar', 23, 5.5, 1700],
    ['Arnhem Land', -12.5, 134, 1800], ['Nuuk', 64.18, -51.7, 1900],
  ];

  it('prints 50 names', () => {
    const lines = PLACES.map(([place, lat, lon, year]) => {
      const [person, village] = (['person', 'village'] as const).map((kind) => name(at(lat, lon, year, `${place}:1`, kind)));
      const when = year < 0 ? `${-year} BCE` : `${year} CE`;
      return `${`${place}, ${when}`.padEnd(28)}${person.roman.padEnd(16)}${village.roman.padEnd(18)}${soundBasis(person.source)}`;
    });
    console.log([`${'place'.padEnd(28)}${'person'.padEnd(16)}${'village'.padEnd(18)}sounds of the person's name`, ...lines].join('\n'));
    expect(lines).toHaveLength(50 / 2);
  });
});
