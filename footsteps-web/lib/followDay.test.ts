// A followed day, tested through real people's plans.
jest.mock('@deck.gl/layers', () => ({ ScatterplotLayer: class {} }));
import { peopleForGroups } from '@/components/footsteps/layers/peopleGen';
import { UnitKind } from '@/components/footsteps/layers/units';
import { beatZoom, dayBeats, momentAt, playSeconds, progressAt } from './followDay';
import { epochHour, planOf, stateAt, type DayPlan } from './routine';

const EPOCH = epochHour(Date.UTC(2024, 3, 22, 12));
const LAT = -24;
const plans: DayPlan[] = [UnitKind.Band, UnitKind.Village, UnitKind.Camp].flatMap((kind) =>
  Array.from({ length: 12 }, (_, i) => peopleForGroups([{ lon: 21 + i * 0.013, lat: LAT, kind, people: 60 }], 1500)).flat().map((p) => planOf(p, EPOCH)));
const walkers = plans.filter((p) => p.away?.kind === 'trip');

it('has people who walk out and people who stay, to test with', () => {
  expect(walkers.length).toBeGreaterThan(20);
  expect(plans.some((p) => !p.away)).toBe(true);
});

it('plays a whole day, from asleep before waking to asleep after bed, in about a minute', () => {
  for (const plan of plans) {
    const beats = dayBeats(plan);
    expect(beats[0].from).toBeLessThan(plan.wake);
    expect(beats[beats.length - 1].to).toBeGreaterThan(plan.bed);
    expect(playSeconds(beats)).toBeGreaterThan(25);
    expect(playSeconds(beats)).toBeLessThan(95);
  }
});

it('never jumps or runs back', () => {
  for (const plan of plans) {
    const beats = dayBeats(plan);
    const hours = Array.from({ length: Math.ceil(playSeconds(beats) / 0.05) }, (_, i) => momentAt(beats, i * 0.05).hour);
    const steps = hours.slice(1).map((h, i) => h - hours[i]);
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...steps)).toBeLessThan(0.12); // hours, in a twentieth of a second
  }
});

it('says out, there and back when the routine does', () => {
  for (const plan of walkers) {
    for (const beat of dayBeats(plan)) {
      const state = stateAt(plan, (beat.from + beat.to) / 2);
      if (beat.scene === 'out' || beat.scene === 'there' || beat.scene === 'back') expect(state).toMatchObject({ leg: beat.scene });
    }
  }
});

it('stands further back the further they walk, and close at home', () => {
  const [near, far] = [500, 6000].map((dist) => {
    const plan = { ...walkers[0], from: 8, to: 14, away: { ...walkers[0].away!, dist } } as DayPlan;
    const out = dayBeats(plan).find((b) => b.scene === 'out')!;
    return { out: beatZoom(out, plan, LAT), home: beatZoom(dayBeats(plan)[0], plan, LAT) };
  });
  expect(far.out).toBeLessThan(near.out);
  expect(near.out).toBeLessThanOrEqual(near.home);
});

it('holds the last moment once over', () => {
  const beats = dayBeats(plans[0]);
  expect(momentAt(beats, 9999).hour).toBe(beats[beats.length - 1].to);
  expect(progressAt(beats, 9999)).toBe(1);
});
