// The daily routine pinned as a table: many people, every half hour of four seasons at four latitudes, and the rules that read an age or
// an era. A change of structure must not move a row. Each row counts what people are doing and ends in a digest of the plans and words
// behind it, so when a row moves someone's day has changed: update the snapshot only when that was the point. The people are typed in
// here, not generated, so that only the routine and these rules can move it.
jest.mock('@deck.gl/layers', () => ({ ScatterplotLayer: class {} }));
import { UnitKind } from '@/components/footsteps/layers/units';
import { portraitLooks } from './avatar';
import { routineWork } from './avatarWork';
import { dayBeats } from './followDay';
import { footwearFor } from './footwear';
import { emberShareAt } from './hearths';
import { epochHour, planOf, routineNow, stateAt, type RoutineSubject, type State } from './routine';
import { sunPosition } from './sunTime';
import type { LaneHome } from './townPlan';

const SEASONS = { Mar: [2, 20], Jun: [5, 21], Sep: [8, 23], Dec: [11, 21] } as const;
type Season = keyof typeof SEASONS;
/** Equator, mid north, far north (days past the clamp) and mid south, each on its own sun clock. */
const PLACES = { '0°': [21, 0.5], '52°N': [-1.3, 52], '68°N': [96, 68], '35°S': [147, -35] } as const;
/** Each side of every age band, and a few inside. */
const AGES = [0, 4, 5, 12, 13, 30, 54, 55, 70];
const LANE: LaneHome = { bearing: 1, along: 300, edge: 1000, market: 40, length: 1400 };
const WAYS = {
  forager: { groupKind: UnitKind.Band, roles: ['forager', 'hunter', 'fisher', 'toolmaker', 'fire-keeper'] },
  herder: { groupKind: UnitKind.Camp, roles: ['herder', 'shepherd', 'milker', 'weaver'] },
  farmer: { groupKind: UnitKind.Village, roles: ['farmer', 'herder', 'potter', 'builder'] },
  town: { groupKind: UnitKind.Glow, roles: ['trader', 'porter', 'farmer', 'labourer', 'water-carrier', 'artisan'] },
};
/** The role peopleGen.ts gives outside the working ages. */
const roleAt = (age: number, work: string) => (age < 5 ? 'young child' : age < 13 ? 'child' : age >= 55 ? 'elder' : work);

/** Several people of each age and role, told apart by the hash of their spot. */
const SPOTS = 6;

function people(way: keyof typeof WAYS, [lon, lat]: readonly [number, number]): RoutineSubject[] {
  const { groupKind, roles } = WAYS[way];
  return roles.flatMap((work, r) =>
    AGES.flatMap((age, a) =>
      Array.from({ length: SPOTS }, (_, k) => ({
        gait: ((r * 97 + a * 11 + k * 13 + 1) % 1009) / 1009,
        age,
        female: k % 2 === 0,
        role: roleAt(age, work),
        groupKind,
        position: [lon + k * 0.001, lat] as const,
        ...(way === 'town' && { lane: LANE }),
      })),
    ),
  );
}

/** FNV-1a over JSON with numbers held to six places (the last bits of a float are not behaviour). */
function digester() {
  let h = 0x811c9dc5;
  return {
    add(value: unknown) {
      const text = JSON.stringify(value, (_, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v)) ?? 'undefined';
      for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
    },
    hex: () => h.toString(16).padStart(8, '0'),
  };
}

/** Half hours, seven minutes past, on the season's day. */
const instants = (season: Season) => Array.from({ length: 48 }, (_, i) => Date.UTC(2026, ...SEASONS[season], 0, i * 30 + 7));
const localHour = (ms: number, lon: number) => ((((ms / 3_600_000) % 24) + lon / 15) % 24 + 24) % 24;

describe('the routine as a table', () => {
  it.each(Object.keys(WAYS) as (keyof typeof WAYS)[])('%s: who does what, when, and in which words', (way) => {
    const rows: string[] = [];
    for (const [place, spot] of Object.entries(PLACES)) {
      const crowd = people(way, spot);
      for (const season of Object.keys(SEASONS) as Season[]) {
        const count: Record<string, number> = {};
        const d = digester();
        for (const ms of instants(season)) {
          for (const p of crowd) {
            const plan = planOf(p, epochHour(ms));
            const state = stateAt(plan, localHour(ms, p.position[0]));
            count[state.activity] = (count[state.activity] ?? 0) + 1;
            d.add([plan, state, routineNow(p, ms)]);
          }
        }
        for (const p of crowd) d.add(dayBeats(planOf(p, epochHour(instants(season)[24]))));
        const doing = Object.keys(count).sort().map((a) => `${a} ${count[a]}`).join(', ');
        rows.push(`${place} ${season}: ${doing}; ${d.hex()}`);
      }
    }
    expect(rows).toMatchSnapshot();
  });

  it('by era and age: footwear, the portrait’s child and elder, and the 3D figure’s work', () => {
    const states: State[] = [
      { activity: 'asleep' },
      { activity: 'hearth' },
      { activity: 'playing' },
      { activity: 'trip', trip: 'fetching water', leg: 'there', distance: 100, legSeconds: 0, dist: 100, bearing: 0 },
    ];
    const rows = [-50_000, -20_000, -8000, -5000, 1, 1500].map((year) => {
      const d = digester();
      for (const age of AGES) {
        for (const roll of [0.1, 0.5, 0.9]) {
          for (const [lat, kind] of [[10, UnitKind.Band], [30, UnitKind.Village], [52, UnitKind.Camp]]) {
            d.add(footwearFor({ year, lat, lon: 10, kind, age, roll }));
          }
          for (const state of states) d.add(routineWork(state, { role: roleAt(age, 'potter'), year, region: 'europe', female: true, roll }));
        }
        const person = { age, female: true, gait: 0.3, position: [10, 30], groupKind: UnitKind.Village, role: 'farmer' };
        const looks = portraitLooks(person as unknown as Parameters<typeof portraitLooks>[0], year, 30, null);
        d.add([looks.child, looks.elder]);
      }
      return `${year}: ${d.hex()}`;
    });
    expect(rows).toMatchSnapshot();
  });

  it('the fires through the day and the year', () => {
    const d = digester();
    for (const [lon, lat] of Object.values(PLACES)) {
      for (const season of Object.keys(SEASONS) as Season[]) {
        for (const ms of instants(season)) d.add(emberShareAt(localHour(ms, lon), lat, sunPosition(new Date(ms)).declination));
      }
    }
    expect(d.hex()).toMatchSnapshot();
  });
});
