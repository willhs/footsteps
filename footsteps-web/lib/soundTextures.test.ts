import { VOICES } from './soundscape';
import { makeLoop, SOUND_RATE } from './soundTextures';

const loops = new Map(VOICES.map((v) => [v, makeLoop(v)]));
const rms = (x: Float32Array) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);

/** How many times a second the wave crosses zero, halved: roughly how high it sounds. */
const pitch = (x: Float32Array) => {
  let crossings = 0;
  for (let i = 1; i < x.length; i++) if (x[i - 1] < 0 !== x[i] < 0) crossings++;
  return crossings / 2 / (x.length / SOUND_RATE);
};

it.each(VOICES)('%s can be heard, does not clip, and has no steady offset', (voice) => {
  const loop = loops.get(voice)!;
  expect(rms(loop)).toBeGreaterThan(0.015);
  expect(rms(loop)).toBeLessThan(0.11);
  expect(loop.every((v) => Number.isFinite(v) && Math.abs(v) <= 0.9001)).toBe(true);
  expect(Math.abs(loop.reduce((s, v) => s + v, 0) / loop.length)).toBeLessThan(0.01);
});

it.each(['wind', 'leaves', 'water', 'fire', 'hooves'] as const)('%s loops without a click', (voice) => {
  const loop = loops.get(voice)!;
  const steps = loop.slice(1).map((v, i) => Math.abs(v - loop[i]));
  expect(Math.abs(loop[0] - loop[loop.length - 1])).toBeLessThanOrEqual(steps.reduce((m, v) => Math.max(m, v), 0));
});

it('has the wind under the water and the water under the leaves', () => {
  const [wind, water, leaves] = (['wind', 'water', 'leaves'] as const).map((v) => pitch(loops.get(v)!));
  expect(wind).toBeLessThan(water);
  expect(water).toBeLessThan(leaves);
});

it('is the same every time', () => {
  expect(makeLoop('fire')).toEqual(loops.get('fire'));
});
