// The path from a year to the picture, run for real in one process: the hook, the loader, both workers and the decoder, on a
// made-up world. Only the browser's image decoding and the network are faked (gridPath.pins.test.ts).
import fs from 'node:fs';
import path from 'node:path';
import type { GridReply } from './gridWorker';
import { HYDE_YEARS } from '@/lib/constants';
import { hash3 } from '@/lib/rng';
import { once } from '@/lib/loadOnce';
import { peopleToLevel } from '@/lib/peopleLevels';
import { habitatOf } from '../layers/settlementUnits.testkit';

/** The made-up images are 0.5° a pixel, as the modelled years' are. */
const WIDTH = 720;
const HEIGHT = 360;
/** One place in this many has people. In the ice age each is a block of 36 drawn cells, so there are fewer. */
const sparse = (year: number) => (year < HYDE_YEARS[0] ? 400 : 40);

/** People by year: the same places from year to year, their counts moving, some empty in some years. */
function peopleImage(year: number): Uint8ClampedArray {
  const px = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  const share = 1 / sparse(year);
  for (let i = 0; i < WIDTH * HEIGHT; i++) {
    const row = Math.floor(i / WIDTH);
    if (row < 40 || row > 290 || hash3(i, 1, 0) > share || hash3(i, year, 1) < 0.1) continue;
    const level = peopleToLevel(20 + 40_000 * hash3(i, 2, 0) ** 6 * (0.5 + hash3(i, year, 2)));
    px.set([level >> 8, level & 255, 0, 255], i * 4);
  }
  return px;
}

function landUseImage(year: number): Uint8ClampedArray {
  const px = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  for (let i = 0; i < WIDTH * HEIGHT; i++) px.set([255 * hash3(i, year, 3) ** 3, 255 * hash3(i, year, 4) ** 3, 0, 255], i * 4);
  return px;
}

const habitat = once(async () => habitatOf());

const image = async (url: string) => {
  const people = /humans_(-?\d+)\.webp/.exec(url);
  if (people) return peopleImage(Number(people[1]));
  const landUse = /landuse_(-?\d+)\.png/.exec(url);
  if (landUse) return landUseImage(Number(landUse[1]));
  if (/^\/habitat\//.test(url)) return habitat();
  return null;
};

/** `fetch`, `createImageBitmap` and `OffscreenCanvas` over the made-up images; the JSON files are the app's own. */
export function fakeBrowser() {
  global.fetch = (async (url: string) => {
    const json = /^(\/[\w/]+\.json)/.exec(url);
    if (json) return { ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(path.join(__dirname, '../../../public', json[1]), 'utf8')) };
    const data = await image(url);
    return data ? { ok: true, status: 200, blob: async () => data } : { ok: false, status: 404 };
  }) as unknown as typeof fetch;
  global.createImageBitmap = (async (data: unknown) => ({ width: WIDTH, height: HEIGHT, data, close() {} })) as never;
  global.OffscreenCanvas = class {
    drawn: { data: Uint8ClampedArray } | null = null;
    getContext() {
      return { drawImage: (bmp: { data: Uint8ClampedArray }) => { this.drawn = bmp; }, getImageData: () => ({ data: this.drawn!.data }) };
    }
  } as unknown as typeof OffscreenCanvas;
}

type Handler = (event: { data: unknown }) => void;
type InProcess = { onmessage: Handler | null; onerror: null; postMessage(request: unknown): void; terminate(): void };

/** Workers run here: each is its own copy of gridWorker.ts. The first made is the one the loader asks for whole years. */
export const inProcess = { made: [] as InProcess[], waiting: 0 };

export function makeInProcessWorker(options: object): InProcess {
  let handle: Handler | null = null;
  jest.isolateModules(() => {
    jest.requireActual('./gridWorker');
    handle = window.onmessage as unknown as Handler;
  });
  const worker: InProcess = {
    onmessage: null,
    onerror: null,
    postMessage(request) {
      // A year is answered twice: its cells, then its snapshot. Only the last ends the wait.
      inProcess.waiting++;
      queueMicrotask(() => handle!({ data: request }));
    },
    terminate() {},
  };
  inProcess.made.push(worker);
  handle!({ data: { options } });
  // Both copies post through the one window: what an answer is says whose it is.
  window.postMessage = ((reply: GridReply) => {
    if (!('data' in reply)) inProcess.waiting--;
    const forView = 'view' in reply || 'grid' in reply || ('id' in reply && !reply.id.startsWith('morph'));
    inProcess.made[forView ? 1 : 0]?.onmessage?.({ data: reply });
  }) as never;
  return worker;
}
