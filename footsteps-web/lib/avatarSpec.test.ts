// Each step of the 3D figure on its own (lib/avatarSpec.ts), with its random draws chosen by the test. The whole figures are
// pinned in avatarSpec.pin.test.ts.
import type { AtlasRecord } from '@/components/footsteps/hooks/useAnthropology';
import type { Person } from '@/components/footsteps/layers/peopleGen';
import { portraitLooks, type Clothing } from './avatar';
import {
  atlasAdornment,
  avatarSpec,
  bodyAndHeight,
  clothColours,
  DRAW_ORDER,
  figureFrom,
  hairFor,
  hasBeard,
  ornamentsAndPaint,
  workNow,
  type Draw,
  type DrawName,
} from './avatarSpec';
import { rng } from './rng';
import type { Head, HairDo, Material, Ornament, Outfit, WardrobeRow } from './wardrobe/types';

const person = (over: Partial<Person> = {}): Person => ({
  id: 7,
  position: [10, 50],
  age: 30,
  ageStructure: 'forager',
  home: [0, 0],
  member: 0,
  female: true,
  role: 'farmer',
  groupKind: 1,
  groupPeople: 300,
  color: [0, 0, 0, 255],
  radius: 6,
  footwear: 0,
  gait: 0.5,
  ...over,
});

/** Draws the test chooses; asking for any other fails, so a step cannot take a draw unseen. Keeps what was asked. */
function rolls(chosen: Partial<Record<DrawName, number>>) {
  const asked: DrawName[] = [];
  const draw: Draw = (what) => {
    asked.push(what);
    const roll = chosen[what];
    if (roll === undefined) throw new Error(`unexpected draw: ${what}`);
    return roll;
  };
  return { draw, asked };
}

const LOW = 0;
const HIGH = 0.999;
const outfit = (over: Partial<Outfit> = {}): Outfit => ({ top: 'none', bottom: 'none', over: 'none', head: 'none', material: 'wool', label: '', ...over });
const cloth: Clothing = { garment: '#aaaaaa', trim: '#bbbbbb', accent: '#cccccc', fur: false };
const record = (fields: unknown) => ({ cell: { key: 'x' }, era: { start: 0, label: '' }, fields }) as AtlasRecord;

const row = (status: 'checked' | 'unverified', over: Partial<WardrobeRow> = {}): WardrobeRow => ({
  id: 'made-up',
  from: 0,
  to: 1,
  era: { status, basis: '' },
  outfits: [],
  sources: [{ cite: '', status }],
  ...over,
});
const FIRM = row('checked');
const LOOSE = row('unverified');

describe('the order of the draws', () => {
  const order = (names: DrawName[]) => names.map((n) => DRAW_ORDER.indexOf(n));

  it('is DRAW_ORDER for everyone, only ornaments drawn more than once', () => {
    const seen = new Set<DrawName>();
    const adorned = record({ hair_adornment: { source: 'dplace', value: { styles: ['braids'], ornaments: ['torc', 'beads', 'shell'], body_paint: 'ochre' } } });
    for (const year of [-60_000, -3000, 100, 1500])
      for (const rec of [null, adorned])
        for (const over of [{}, { female: false }, { age: 6 }, { age: 70, female: false }, { groupKind: 0, role: 'hunter' }]) {
          const p = person(over);
          const r = rng(year);
          const asked: DrawName[] = [];
          figureFrom((what) => (asked.push(what), r()), p, portraitLooks(p, year, 50, rec), { year, rec });
          expect(order(asked)).toEqual(order(asked).sort((a, b) => a - b));
          const single = asked.filter((what) => what !== 'ornament');
          expect(new Set(single).size).toBe(single.length);
          for (const what of ['phase', 'turnSeed', 'outfit', 'garment', 'trim', 'paint', 'work', 'workSeed'] as const) expect(asked).toContain(what);
          asked.forEach((what) => seen.add(what));
        }
    expect(seen).toEqual(new Set(DRAW_ORDER));
  });

  it('takes its numbers from the person\'s own generator', () => {
    const p = person();
    const figure = (over: Partial<Person>) => avatarSpec({ ...p, ...over }, portraitLooks(p, 100, 50, null), { year: 100 });
    expect(figure({ id: 99 })).toEqual(figure({}));
    expect(figure({ gait: 0.7 }).phase).not.toBe(figure({}).phase);
  });
});

describe('body and height', () => {
  const body = (over: Partial<Person>) => {
    const p = person(over);
    return bodyAndHeight(p, { child: p.age < 13, elder: p.age >= 55 });
  };

  it('a child uses the man\'s body, girl or boy, smaller with a bigger head', () => {
    for (const female of [true, false]) expect(body({ age: 7, female })).toMatchObject({ body: 'male', ageBand: 'child', idleSpeed: 1.1, stoop: 0 });
    expect(body({ age: 7 }).height).toBeCloseTo((77 + 6.1 * 7) / 170, 5);
    expect(body({ age: 7 }).headScale).toBeGreaterThan(1);
  });

  it('a grown person has the body of their sex at full size', () => {
    expect(body({ female: true })).toEqual({ body: 'female', ageBand: 'adult', height: 1, headScale: 1, stoop: 0, idleSpeed: 1 });
    expect(body({ female: false }).body).toBe('male');
  });

  it('an elder is a little shorter and slower, and stoops more with age up to a limit', () => {
    expect(body({ age: 55 })).toMatchObject({ ageBand: 'elder', height: 0.98, stoop: 0.2, idleSpeed: 0.8 });
    expect(body({ age: 75 }).stoop).toBeCloseTo(0.32, 5);
    expect(body({ age: 100 }).stoop).toBe(0.4);
  });

  it('only a man of 18 or more may have a beard, and only for him is it drawn', () => {
    expect(hasBeard(rolls({ beard: 0.39 }).draw, person({ female: false, age: 18 }))).toBe(true);
    expect(hasBeard(rolls({ beard: 0.4 }).draw, person({ female: false, age: 18 }))).toBe(false);
    expect(hasBeard(rolls({}).draw, person({ female: false, age: 17 }))).toBe(false);
    expect(hasBeard(rolls({}).draw, person({ female: true }))).toBe(false);
  });
});

describe('colours', () => {
  const ATLAS = record({ clothing: { source: 'dplace', value: { palette: ['#123456', '#654321'] } } });
  const ROW_PALETTE = ['#111111', '#222222', '#333333'];
  const colours = (material: Material, palette: string[] | null, rec: AtlasRecord | null, garment = LOW, trim = LOW) =>
    clothColours(rolls({ garment, trim }).draw, { outfit: outfit({ material }), palette }, { cloth }, rec);

  it('natural materials keep their colours, whatever the row or the atlas says', () => {
    const own = { fur: ['#6b4c33', '#d8c8ae'], hide: ['#8a6a48', '#5a4030'], bark: ['#9b6b43', '#5a3a20'], fibre: ['#b39a6e', '#7a5c3e'] };
    for (const [material, [garment, trim]] of Object.entries(own)) expect(colours(material as Material, ROW_PALETTE, ATLAS)).toEqual({ garment, trim });
  });

  it('cloth takes the atlas palette (through the looks), else the row\'s, else the era\'s', () => {
    const fromLooks = { garment: cloth.garment, trim: cloth.trim };
    expect(colours('wool', ROW_PALETTE, ATLAS)).toEqual(fromLooks);
    expect(colours('wool', ROW_PALETTE, null)).toEqual({ garment: '#111111', trim: '#222222' });
    expect(colours('wool', null, null)).toEqual(fromLooks);
    const noColours = record({ clothing: { source: 'dplace', value: { palette: ['madder red'] } } });
    expect(colours('wool', ROW_PALETTE, noColours).garment).toBe('#111111');
  });

  it('the trim is never the garment\'s own colour', () => {
    for (const garment of [0, 0.4, 0.9])
      for (const trim of [0, 0.4, 0.9]) {
        const c = colours('wool', ROW_PALETTE, null, garment, trim);
        expect(c.trim).not.toBe(c.garment);
      }
  });

  it('draws both even when it uses neither, so clothes do not move later draws', () => {
    const { draw, asked } = rolls({ garment: LOW, trim: LOW });
    clothColours(draw, { outfit: outfit(), palette: null }, { cloth }, null);
    expect(asked).toEqual(['garment', 'trim']);
  });
});

describe('hair', () => {
  const BRAIDS = { styles: ['braids'] };
  type Case = { head?: Head; row?: HairDo; atlas?: { styles: string[] } | null; female?: boolean };
  const hair = ({ head = 'none', row: rowHair = 'loose', atlas = null, female = true }: Case) =>
    hairFor(rolls(atlas ? {} : { hair: LOW }).draw, { outfit: outfit({ head }), hair: [rowHair] }, { hairStyle: 'braid' }, atlas, female);

  it.each<[HairDo, string, string, string | null]>([
    ['loose', 'long', 'long', null],
    ['tied', 'buns', 'buns', null],
    ['covered', 'buns', 'buns', null],
    ['cropped', 'buzzed_female', 'parted', null],
    ['braids', 'buzzed_female', 'buzzed', 'braids'],
    ['topknot', 'buzzed_female', 'buzzed', 'topknot'],
  ])('%s hair has its mesh and extra shape', (hairDo, woman, man, hairExtra) => {
    const hairIsWrap = hairDo === 'covered';
    expect(hair({ row: hairDo })).toEqual({ hair: woman, hairExtra, hairIsWrap });
    expect(hair({ row: hairDo, female: false })).toEqual({ hair: man, hairExtra, hairIsWrap });
  });

  it('a hood or cap hides the hair: close-cut, no braids or topknot', () => {
    for (const head of ['hood', 'cap'] as const)
      for (const rowHair of ['loose', 'tied', 'braids', 'topknot'] as const) {
        expect(hair({ head, row: rowHair })).toEqual({ hair: 'buzzed_female', hairExtra: null, hairIsWrap: false });
        expect(hair({ head, row: rowHair, female: false }).hair).toBe('buzzed');
      }
  });

  it('covered hair under a hood or cap is not drawn as a cloth', () => {
    for (const head of ['hood', 'cap'] as const) expect(hair({ head, row: 'covered' }).hairIsWrap).toBe(false);
  });

  it('a head cloth wins over the hair style, the row\'s or the atlas\'s', () => {
    const wrapped = { hair: 'buns', hairExtra: null, hairIsWrap: true };
    expect(hair({ head: 'headcloth', row: 'braids' })).toEqual(wrapped);
    expect(hair({ head: 'headcloth', atlas: BRAIDS })).toEqual(wrapped);
  });

  it('the atlas\'s styles beat the row\'s, and nothing is drawn; styles it does not know leave the row\'s', () => {
    expect(hair({ row: 'loose', atlas: BRAIDS }).hairExtra).toBe('braids');
    const unknown = hairFor(rolls({ hair: LOW }).draw, { outfit: outfit(), hair: ['loose'] }, { hairStyle: 'braid' }, { styles: ['ochred'] }, true);
    expect(unknown.hair).toBe('long');
  });
});

describe('when the atlas has a say over the row', () => {
  const value = { styles: ['braids'] };
  const says = (source: string, of: WardrobeRow) => atlasAdornment(record({ hair_adornment: { source, value } }), { row: of });

  it('its model beats only a row that is not firm; a real source beats any', () => {
    expect(says('model', LOOSE)).toBe(value);
    expect(says('model', FIRM)).toBeNull();
    expect(says('model', row('unverified', { otherHuman: true }))).toBeNull();
    expect(says('dplace', FIRM)).toBe(value);
  });

  it('it says nothing without a record or a value', () => {
    expect(atlasAdornment(null, { row: LOOSE })).toBeNull();
    expect(atlasAdornment(record({ hair_adornment: { source: 'dplace', value: null } }), { row: LOOSE })).toBeNull();
  });

  it('so a whole figure has the atlas\'s hair by a loose row and the row\'s by a firm one', () => {
    const rec = record({ hair_adornment: { source: 'model', value: { styles: ['topknot'], ornaments: [] } } }); // 'tied', drawn as buns
    const figure = (over: Partial<Person>, year: number) => {
      const p = person(over);
      return avatarSpec(p, portraitLooks(p, year, p.position[1], rec), { year, rec });
    };
    // neither row ties a man's hair: the medieval one rests on general reading only, the Iron Age one on a checked source
    expect(figure({ female: false }, 1200)).toMatchObject({ wardrobeRow: 'europe-later', hair: 'buns' });
    const iron = figure({ female: false }, -200);
    expect(iron.wardrobeRow).toBe('iron-europe');
    expect(['long', 'parted']).toContain(iron.hair);
  });
});

describe('ornaments, paint and accent', () => {
  const METAL_LOW = '#b5862e';
  const SHELL_LOW = '#ece4d4';
  type Case = { rowHas?: Ornament[]; atlas?: Parameters<typeof ornamentsAndPaint>[3]; worn?: number; paintRoll?: number; rowPaint?: number; year?: number };
  const adorn = ({ rowHas = [], atlas = null, worn = LOW, paintRoll = 0.5, rowPaint = 0, year = 0 }: Case) => {
    const { draw, asked } = rolls({ ornament: worn, paint: paintRoll, accent: LOW });
    return { ...ornamentsAndPaint(draw, { ornaments: rowHas, paint: rowPaint }, { cloth }, atlas, year), asked };
  };

  it('at most two ornaments, the first on offer, though every one is drawn for', () => {
    const { ornaments, asked } = adorn({ rowHas: ['beads', 'headband', 'earrings', 'pin'] });
    expect(ornaments).toEqual(['beads', 'headband']);
    expect(asked.filter((what) => what === 'ornament')).toHaveLength(4);
  });

  it('each is worn by six in ten', () => {
    expect(adorn({ rowHas: ['beads'], worn: 0.59 }).ornaments).toEqual(['beads']);
    expect(adorn({ rowHas: ['beads'], worn: 0.6 }).ornaments).toEqual([]);
  });

  it('the atlas\'s ornaments replace the row\'s, each kind once; phrases it does not know leave the row\'s', () => {
    expect(adorn({ rowHas: ['pin'], atlas: { ornaments: ['bone beads', 'ivory necklace', 'cowrie shells'] } }).ornaments).toEqual(['beads', 'shell-beads']);
    expect(adorn({ rowHas: ['pin'], atlas: { ornaments: ['feathers'] } }).ornaments).toEqual(['pin']);
  });

  it('metal accents only after 2500 BC', () => {
    for (const ornament of ['torc', 'pin'] as const) {
      expect(adorn({ rowHas: [ornament], year: -2500 }).accent).toBe(cloth.accent);
      expect(adorn({ rowHas: [ornament], year: -2499 }).accent).toBe(METAL_LOW);
    }
    expect(adorn({ rowHas: ['pin', 'shell-beads'], year: -2500 }).accent).toBe(SHELL_LOW);
  });

  it('shell beads are shell-coloured; anything else takes the era\'s accent, and draws nothing for it', () => {
    expect(adorn({ rowHas: ['shell-beads'] }).accent).toBe(SHELL_LOW);
    const beads = adorn({ rowHas: ['beads'] });
    expect(beads.accent).toBe(cloth.accent);
    expect(beads.asked).toEqual(['ornament', 'paint']);
  });

  it('a firm row decides paint too, not the atlas\'s model', () => {
    const rec = record({ hair_adornment: { source: 'model', value: { styles: [], ornaments: [], body_paint: 'red ochre' } } });
    // Men of Iron Age Europe (a checked row with no face paint), over enough people for the model's six in ten to show.
    for (let id = 1; id <= 20; id++) {
      const p = person({ id, female: false });
      const figure = avatarSpec(p, portraitLooks(p, -200, p.position[1], rec), { year: -200, rec });
      expect(figure).toMatchObject({ wardrobeRow: 'iron-europe', paint: false });
    }
  });

  it('paint: the atlas where it has a say, else the row\'s chance', () => {
    expect(adorn({ atlas: { body_paint: 'red ochre' } }).paint).toBe(true);
    expect(adorn({ atlas: { body_paint: 'red ochre' }, paintRoll: 0.6 }).paint).toBe(false);
    expect(adorn({ atlas: { body_paint: 'none recorded' }, rowPaint: 1 }).paint).toBe(false);
    expect(adorn({ rowPaint: 0.51 }).paint).toBe(true);
    expect(adorn({ rowPaint: 0.5 }).paint).toBe(false);
  });
});

describe('work', () => {
  const work = (over: Partial<Person>, year: number, state: Parameters<typeof workNow>[3], roll = LOW) => workNow(rolls({ work: roll, workSeed: 0.5 }).draw, person(over), year, state);

  it('is the role\'s own without a routine state, and the state\'s with one', () => {
    expect(work({ role: 'toolmaker' }, 0, null)).toEqual({ tool: 'hammerstone', loop: 'knap', workSeed: 2 ** 30 });
    expect(work({ role: 'toolmaker' }, 0, { activity: 'asleep' })).toEqual({ tool: 'none', loop: 'doze', workSeed: 2 ** 30 });
  });

  it('knows the year, the place and the roll', () => {
    expect(work({ role: 'potter' }, -8000, null).tool).toBe('basket');
    expect(work({ role: 'potter', position: [113, 34] }, -8000, null).tool).toBe('pot');
    expect(work({ role: 'farmer' }, 0, null, HIGH).loop).toBe('dig');
  });
});
