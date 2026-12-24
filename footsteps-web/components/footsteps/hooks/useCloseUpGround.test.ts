import { renderHook, waitFor } from '@testing-library/react';
import useCloseUpGround from './useCloseUpGround';
import type { TerrainEra } from './useTerrainLayers';

jest.mock('../../../lib/habitatImages', () => ({ loadLookup: () => Promise.resolve(new Uint8ClampedArray(4)) }));
jest.mock('../../../lib/pastWater', () => ({ ...jest.requireActual('../../../lib/pastWater'), loadPastWater: () => new Promise(() => {}) }));
jest.mock('../../../lib/biomeNotes', () => ({ biomeCorrectionKey: () => '', withBiomeCorrections: (ground: unknown) => ground }));

/** The era years whose pixels were read out of an image, in order: a year read twice was not kept in between. */
const reads: number[] = [];
beforeAll(() => {
  global.OffscreenCanvas = class {
    getContext() {
      let year = 0;
      return {
        drawImage: (image: { year: number }) => (year = image.year),
        // One grey pixel per image, a different grey for each year.
        getImageData: () => {
          reads.push(year);
          const grey = (year + 40000) / 100;
          return { data: Uint8ClampedArray.of(grey, grey, grey, 255) };
        },
      };
    }
  } as unknown as typeof OffscreenCanvas;
});
beforeEach(() => (reads.length = 0));

const image = (year: number) => ({ width: 1, height: 1, year }) as unknown as ImageBitmap;
const eraFrom = (y0: number): TerrainEra => ({ shown: { y0, y1: y0 + 1000 }, lower: image(y0), upper: image(y0 + 1000), refPixels: null, ice: null });

async function closeUpFrom(first: number) {
  const banks = {} as Parameters<typeof useCloseUpGround>[3];
  const hook = renderHook(({ y0 }) => useCloseUpGround(y0, true, eraFrom(y0), banks), { initialProps: { y0: first } });
  await waitFor(() => expect(hook.result.current.ground).not.toBeNull());
  const step = async (y0: number) => {
    hook.rerender({ y0 });
    await waitFor(() => expect(hook.result.current.groundKey).toMatch(`${y0}-${y0 + 1000}-`));
  };
  return { result: hook.result, step };
}

test('the close-up keeps the pixels of the last few era images only', async () => {
  const { step } = await closeUpFrom(-40000);
  for (let y0 = -39000; y0 <= -30000; y0 += 1000) await step(y0);
  // Each of the 12 years was read once: stepping forward shares a year with the step before.
  expect(reads).toHaveLength(12);

  // One step back is still held (nothing is read again) ...
  reads.length = 0;
  await step(-31000);
  expect(reads).toEqual([]);

  // ... the first years visited were let go, so going back reads them again.
  await step(-40000);
  expect(reads).toEqual([-40000, -39000]);
});

// deck.gl keeps the first instance of a long-lived layer, and the ground it was given with it. Such a ground must not keep
// its own two images (17 MB), so it reads whichever ones the close-up reads now.
test('a ground the year has moved past holds no pixels of its own', async () => {
  const { result, step } = await closeUpFrom(-40000);
  const first = result.current.ground!;
  const then = first.colourAt(0, 0);

  await step(-30000);
  const now = result.current.ground!.colourAt(0, 0);
  expect(now).not.toEqual(then);
  expect(first.colourAt(0, 0)).toEqual(now);
});
