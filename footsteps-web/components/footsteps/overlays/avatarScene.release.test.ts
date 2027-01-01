// Closing the person card leaves nothing behind: no animation frame, listener, observer, renderer or graphics memory.
// The one check is `leaks()` (avatarScene.testkit.ts): it notes every three.js disposable as it is made or drawn, every
// DOM listener, observer and frame, and lists what was not given back. New code is covered without touching it, and the
// planted leaks below show that it does catch one.
import { BoxGeometry } from 'three';
import { mountAvatar } from './avatarScene';
import { ASSETS, FakeRenderer, PEOPLE, browser, census, files, installBrowser, leaks, newCanvas, readAssets, reset } from './avatarScene.testkit';

jest.mock('three', () => jest.requireActual('./avatarScene.testkit').fakeThree());
jest.mock('three/examples/jsm/loaders/GLTFLoader.js', () => jest.requireActual('./avatarScene.testkit').fakeGltfLoader());
jest.mock('../../../lib/loadOnce', () => jest.requireActual('./avatarScene.testkit').fakeLoadOnce());

/** Run inside a mount when set: something the viewer makes and never registers for release. */
let plant: (() => void) | null = null;
jest.mock('./avatarProps', () => {
  const actual = jest.requireActual('./avatarProps');
  return {
    ...actual,
    wornProps: (...args: unknown[]) => {
      plant?.();
      return actual.wornProps(...args);
    },
  };
});

const EVERYONE = Object.values(PEOPLE);
const settle = () => new Promise((done) => setTimeout(done, 0));

beforeAll(async () => {
  installBrowser();
  await readAssets(ASSETS);
});
beforeEach(() => {
  reset();
  plant = null;
});

/** Opens a figure, lets it run for a few frames and closes it. */
async function openAndClose(index = 0, still = false) {
  const view = mountAvatar(newCanvas(), EVERYONE[index % EVERYONE.length], { still });
  await view.firstFrame;
  for (let f = 1; f <= 5; f++) browser.frame(browser.now + 40);
  view.dispose();
}

it('counts what a figure makes, so an empty census cannot pass', async () => {
  const view = mountAvatar(newCanvas(), PEOPLE.child, { still: false });
  await view.firstFrame;
  expect(census()).toMatchObject({ Skeleton: expect.any(Number), MeshStandardMaterial: expect.any(Number), BufferGeometry: expect.any(Number), CanvasTexture: 1 });
  expect(leaks()).toEqual(expect.arrayContaining(['CanvasTexture', 'Skeleton', 'animation frame', 'listener dblclick', 'listener visibilitychange', 'renderer']));
  view.dispose();
});

it.each(Object.keys(PEOPLE))('closing the %s gives everything back', async (who) => {
  await openAndClose(Object.keys(PEOPLE).indexOf(who));
  expect(leaks()).toEqual([]);
});

it('opening and closing 20 times leaves no loop, listener, observer or graphics memory', async () => {
  for (let i = 0; i < 20; i++) {
    // In turn: closed before its files arrive, closed at the first frame, closed after running, closed while still.
    const way = i % 4;
    if (way === 0) {
      files.held = [];
      const view = mountAvatar(newCanvas(), EVERYONE[i % EVERYONE.length], { still: false });
      view.dispose();
      for (const arrive of files.held) arrive();
      files.held = null;
      await settle();
    } else if (way === 1) {
      const view = mountAvatar(newCanvas(), EVERYONE[i % EVERYONE.length], { still: false });
      await view.firstFrame;
      view.dispose();
    } else await openAndClose(i, way === 3);
    expect(leaks()).toEqual([]);
  }
  expect(FakeRenderer.all).toHaveLength(20);
  expect(browser.framesWaiting()).toBe(0);
});

it('reopening before the last one has gone leaves nothing either', async () => {
  files.held = [];
  let view = mountAvatar(newCanvas(), PEOPLE.farmer, { still: false });
  for (let i = 1; i < 20; i++) {
    view.dispose();
    view = mountAvatar(newCanvas(), PEOPLE.farmer, { still: false });
  }
  for (const arrive of files.held) arrive();
  files.held = null;
  await view.firstFrame;
  expect(FakeRenderer.all.map((r) => r.renders)).toEqual([...Array(19).fill(0), 1]);
  view.dispose();
  expect(leaks()).toEqual([]);
});

it('closing twice is harmless', async () => {
  const view = mountAvatar(newCanvas(), PEOPLE.farmer, { still: false });
  await view.firstFrame;
  view.dispose();
  view.dispose();
  expect(leaks()).toEqual([]);
});

it.each<[string, () => void]>([
  ['BoxGeometry', () => void new BoxGeometry()],
  ['listener keyup', () => window.addEventListener('keyup', () => {})],
  [
    'animation frame',
    () => {
      const loop = () => void requestAnimationFrame(loop); // a loop that never stops itself
      loop();
    },
  ],
])('catches a planted leak: %s', async (name, leak) => {
  plant = leak;
  await openAndClose(0, true);
  expect(leaks()).toEqual([name]);
});
