// The sounds of `?sound=1` (lib/soundscape.ts), made from numbers: no recordings, so nothing to license or download. Each voice is one
// buffer that loops without a click: noise is filtered round the loop twice, and a sound that runs past the end carries on at the start.
// The loops are different prime-ish lengths, so together they do not repeat for hours. Every pitch and rhythm here is IMAGINED.
import { rng } from './rng';
import type { Voice } from './soundscape';

export const SOUND_RATE = 22_050;
/** Every buffer is brought to this loudness (root mean square), then no sample may pass PEAK. */
const LOUDNESS = 0.1;
const PEAK = 0.9;
/** Below what small speakers play or ears hear as pitch: taken out, so a loop has no steady offset (a thump when it starts or stops). */
const RUMBLE_HZ = 25;
const TAU = Math.PI * 2;

type Random = () => number;

const noise = (n: number, random: Random) => Float32Array.from({ length: n }, () => random() * 2 - 1);

/** One-pole low-pass, run round the loop twice so its end meets its start. */
function low(x: Float32Array, hz: number): Float32Array {
  const k = 1 - Math.exp((-TAU * hz) / SOUND_RATE);
  const out = new Float32Array(x.length);
  let y = 0;
  for (let round = 0; round < 2; round++) for (let i = 0; i < x.length; i++) out[i] = y += (x[i] - y) * k;
  return out;
}

function high(x: Float32Array, hz: number): Float32Array {
  const under = low(x, hz);
  return x.map((v, i) => v - under[i]);
}

/** A slow swell, 0 to 1, of a few waves that each fit the loop a whole number of times. */
function swell(n: number, random: Random, waves: readonly number[]): Float32Array {
  const phases = waves.map(() => random() * TAU);
  return Float32Array.from({ length: n }, (_, i) => 0.5 + (0.5 * waves.reduce((sum, w, k) => sum + Math.sin((TAU * w * i) / n + phases[k]), 0)) / waves.length);
}

const times = (x: Float32Array, by: (i: number) => number) => x.map((v, i) => v * by(i));

/** Adds a short sound at `at` seconds, wrapped round the loop. `sound`: its value `t` seconds in. */
function put(out: Float32Array, at: number, seconds: number, sound: (t: number) => number): void {
  const from = Math.floor(at * SOUND_RATE);
  const n = Math.floor(seconds * SOUND_RATE);
  for (let i = 0; i < n; i++) out[(from + i) % out.length] += sound(i / SOUND_RATE);
}

/** A struck thing: rings at `hz` and dies away over `decay` seconds, with a soft start. */
const strike = (hz: number, decay: number, loud: number) => (t: number) => loud * Math.sin(TAU * hz * t) * Math.exp(-t / decay) * Math.min(1, t * 1500);

const samples = (seconds: number) => Math.round(seconds * SOUND_RATE);

const MAKERS: Record<Voice, (random: Random) => Float32Array> = {
  wind(random) {
    const n = samples(13);
    const gust = swell(n, random, [1, 2, 5]);
    const deep = low(low(noise(n, random), 260), 500);
    const thin = low(high(noise(n, random), 350), 900);
    return Float32Array.from(deep, (v, i) => v * (0.5 + 1.2 * gust[i]) + thin[i] * 0.22 * gust[i] ** 2);
  },
  leaves(random) {
    const n = samples(11);
    const gust = swell(n, random, [1, 3, 4]);
    const flutter = low(noise(n, random), 9);
    const most = flutter.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6);
    return times(low(high(noise(n, random), 1800), 6000), (i) => (0.15 + gust[i] ** 2) * (0.6 + (0.4 * flutter[i]) / most));
  },
  birds(random) {
    const seconds = 17;
    const out = new Float32Array(samples(seconds));
    // Four birds, each with its own pitch and phrase, some further off.
    for (let bird = 0; bird < 4; bird++) {
      const pitch = 2300 + random() * 2200;
      const loud = 0.25 + random() * 0.75;
      const notes = Array.from({ length: 2 + Math.floor(random() * 4) }, () => ({ hz: pitch * (0.85 + random() * 0.35), slide: (random() - 0.5) * 1500, long: 0.05 + random() * 0.11 }));
      for (let at = random() * 3; at < seconds; at += 2.2 + random() * 3.5) {
        let t0 = at;
        for (const { hz, slide, long } of notes) {
          put(out, t0, long, (t) => loud * Math.sin(Math.PI * (t / long)) ** 2 * Math.sin(TAU * (hz * t + (slide * t * t) / (2 * long))));
          t0 += long + 0.05;
        }
      }
    }
    return out;
  },
  crickets(random) {
    const seconds = 7;
    const out = new Float32Array(samples(seconds));
    // Three crickets: a chirp is three quick pulses, a little over two chirps a second, each a whole number of times round the loop.
    for (const [hz, chirps, loud] of [[4300, 15, 1], [4650, 17, 0.5], [4050, 13, 0.35]]) {
      const start = random();
      for (let c = 0; c < chirps; c++) for (let p = 0; p < 3; p++) {
        put(out, start + (c * seconds) / chirps + p * 0.034, 0.022, (t) => loud * Math.sin((Math.PI * t) / 0.022) * Math.sin(TAU * hz * t));
      }
    }
    return out;
  },
  water(random) {
    const seconds = 7;
    const n = samples(seconds);
    const out = times(low(high(noise(n, random), 350), 1500), () => 0.55);
    // Bubbles: short rising blips.
    for (let b = 0; b < seconds * 16; b++) {
      const hz = 380 + random() ** 2 * 1300;
      const long = 0.02 + random() * 0.05;
      const loud = 0.05 + random() * 0.12;
      put(out, random() * seconds, long, (t) => loud * Math.sin((Math.PI * t) / long) * Math.sin(TAU * (hz * t + hz * 3 * t * t)));
    }
    return out;
  },
  fire(random) {
    const seconds = 11;
    const n = samples(seconds);
    const breath = swell(n, random, [2, 5, 9]);
    const out = times(low(noise(n, random), 180), (i) => 0.7 * (0.6 + 0.4 * breath[i]));
    // Crackles come in flurries; a few are loud snaps.
    for (let c = 0; c < seconds * 13; c++) {
      const at = random() * seconds;
      if (random() > 0.25 + breath[Math.floor(at * SOUND_RATE)]) continue;
      const snap = random() < 0.08;
      const loud = snap ? 0.9 : 0.1 + 0.3 * random() ** 2;
      const decay = snap ? 0.012 : 0.002 + random() * 0.004;
      put(out, at, decay * 6, (t) => loud * (random() * 2 - 1) * Math.exp(-t / decay));
    }
    return out;
  },
  knapping(random) {
    const seconds = 13;
    const out = new Float32Array(samples(seconds));
    // A few blows, then a pause to look at the stone.
    for (let at = 0.4; at < seconds - 1; at += 1.5 + random() * 1.6) {
      const blows = 2 + Math.floor(random() * 4);
      for (let b = 0; b < blows; b++, at += 0.42 + random() * 0.2) {
        const hz = 2100 + random() * 700;
        put(out, at, 0.12, strike(hz, 0.012, 0.8));
        put(out, at, 0.12, strike(hz * 1.83, 0.007, 0.5));
        put(out, at, 0.03, (t) => 0.5 * (random() * 2 - 1) * Math.exp(-t / 0.003));
      }
    }
    return out;
  },
  pounding(random) {
    const seconds = 11;
    const out = new Float32Array(samples(seconds));
    const beats = 12;
    for (let b = 0; b < beats; b++) {
      const at = ((b + 0.06 * random()) * seconds) / beats;
      put(out, at, 0.4, strike(92, 0.07, 0.9));
      put(out, at, 0.2, strike(230, 0.025, 0.4));
      put(out, at, 0.08, (t) => 0.16 * (random() * 2 - 1) * Math.exp(-t / 0.014));
    }
    return out;
  },
  hooves(random) {
    const seconds = 7;
    const out = new Float32Array(samples(seconds));
    for (let h = 0; h < seconds * 26; h++) put(out, random() * seconds, 0.12, strike(55 + random() * 70, 0.022, 0.15 + random() * 0.5));
    const dust = low(noise(out.length, random), 700);
    return out.map((v, i) => v + dust[i] * 0.12);
  },
};

/** One voice's loop at SOUND_RATE samples a second, the same every time. */
export function makeLoop(voice: Voice): Float32Array {
  const loop = high(MAKERS[voice](rng([...voice].reduce((h, c) => h * 31 + c.charCodeAt(0), 7) >>> 0)), RUMBLE_HZ);
  let square = 0;
  let peak = 0;
  for (const v of loop) {
    square += v * v;
    peak = Math.max(peak, Math.abs(v));
  }
  const gain = Math.min(LOUDNESS / Math.sqrt(square / loop.length), PEAK / peak);
  return loop.map((v) => v * gain);
}
