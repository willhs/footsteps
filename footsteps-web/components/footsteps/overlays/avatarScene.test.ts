// What the 3D figure loads, hides, paints, poses and draws, pinned without a graphics card (avatarScene.testkit.ts). It
// goes in through `mountAvatar` only, so how the viewer is split inside is free to change; what a visitor sees is not.
import type { Bone, BufferAttribute, Color, Light, Mesh, MeshStandardMaterial, Object3D } from 'three';
import { mountAvatar } from './avatarScene';
import { ASSETS, FakeRenderer, PEOPLE, browser, files, installBrowser, newCanvas, readAssets, reset } from './avatarScene.testkit';

jest.mock('three', () => jest.requireActual('./avatarScene.testkit').fakeThree());
jest.mock('three/examples/jsm/loaders/GLTFLoader.js', () => jest.requireActual('./avatarScene.testkit').fakeGltfLoader());
jest.mock('../../../lib/loadOnce',() => jest.requireActual('./avatarScene.testkit').fakeLoadOnce());

const round = (n: number) => Math.round(n * 1000) / 1000 + 0;
const triple = (v: { x: number; y: number; z: number }) => [round(v.x), round(v.y), round(v.z)];

/** FNV-1a over numbers rounded to a thousandth: any change to a colour or a triangle changes it. */
function digest(values: ArrayLike<number>): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < values.length; i++) h = Math.imul(h ^ Math.round(values[i] * 1000), 0x01000193);
  return (h >>> 0).toString(16);
}

beforeAll(async () => {
  installBrowser();
  await readAssets(ASSETS);
});
let open: ReturnType<typeof mountAvatar>[] = [];
beforeEach(() => reset());
afterEach(() => {
  for (const view of open) view.dispose();
  open = [];
});

/** Mounts and waits for the first frame. */
async function show(who: keyof typeof PEOPLE, { still = false, stillAt }: { still?: boolean; stillAt?: number } = {}) {
  const canvas = newCanvas();
  const view = mountAvatar(canvas, PEOPLE[who], { still, stillAt });
  open.push(view);
  const ms = await view.firstFrame;
  const renderer = FakeRenderer.all[FakeRenderer.all.length - 1];
  return { canvas, view, renderer, scene: renderer.scene!, camera: renderer.camera!, ms };
}

/** Every mesh of the person, by what it is, what it holds and how it is painted. */
function meshes(scene: Object3D) {
  const figure = scene.children.find((o) => o.type === 'Group')!;
  const rows: string[] = [];
  figure.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const m = mesh.material as MeshStandardMaterial;
    const colour = mesh.geometry.getAttribute('color') as BufferAttribute | undefined;
    const index = mesh.geometry.index;
    let bone = mesh.parent;
    while (bone && !(bone as Bone).isBone) bone = bone.parent;
    rows.push(
      [
        mesh.name || mesh.geometry.type,
        bone ? `on ${bone.name}` : 'loose',
        `${mesh.geometry.getAttribute('position').count}v ${index ? index.count / 3 : 0}t ${index ? digest(index.array) : '-'}`,
        colour && m.vertexColors ? `paint ${digest(colour.array)}` : `colour ${m.color.getHexString()}`,
        `rough ${m.roughness} metal ${m.metalness}${m.side === 2 ? ' both sides' : ''}`,
      ].join(' | '),
    );
  });
  return rows;
}

/** The bones the pose touches, and two it does not. */
function pose(scene: Object3D) {
  const names = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'upperarm_r', 'lowerarm_r', 'upperarm_l', 'lowerarm_l', 'hand_r', 'thigh_l'];
  return Object.fromEntries(names.map((n) => [n, scene.getObjectByName(n)!.quaternion.toArray().map(round).join(' ')]));
}

describe.each(Object.keys(PEOPLE) as (keyof typeof PEOPLE)[])('the %s', (who) => {
  it('loads these files', async () => {
    await show(who);
    expect(files.requested).toMatchSnapshot();
  });

  it('is built of these meshes, hidden skin dropped, in these colours', async () => {
    const { scene } = await show(who);
    expect(meshes(scene)).toMatchSnapshot();
  });

  it('takes these poses at set times', async () => {
    const { scene } = await show(who);
    const at: Record<string, ReturnType<typeof pose>> = { '0 s': pose(scene) };
    // 7.5 s and 17.75 s fall inside this seed's first two glances, the second a wide one.
    for (const seconds of [2, 5.5, 7.5, 13, 17.75]) {
      browser.frame(1000 + seconds * 1000);
      at[`${seconds} s`] = pose(scene);
    }
    expect(at).toMatchSnapshot();
  });

  it('holds one pose when still', async () => {
    const { scene } = await show(who, { still: true, stillAt: 2.5 });
    expect(pose(scene)).toMatchSnapshot();
  });
});

it('covered skin is left out only where a fitted piece is worn', async () => {
  const body = (scene: Object3D) => (scene.getObjectByName('body') as Mesh).geometry.index!.count / 3;
  const dressed = body((await show('farmer')).scene);
  const bare = body((await show('elder')).scene);
  expect({ dressed, bare }).toMatchSnapshot();
  expect(dressed).toBeLessThan(bare);
});

it('sets the stage: camera, lights, shadow and renderer', async () => {
  const { renderer, scene, camera } = await show('child');
  const lights = scene.children
    .filter((o) => o.type.endsWith('Light'))
    .map((o) => {
      const light = o as Light & { groundColor?: Color };
      return { type: light.type, colour: light.color.getHexString(), ground: light.groundColor?.getHexString(), intensity: light.intensity, at: triple(light.position) };
    });
  const shadow = scene.children.find((o) => (o as Mesh).isMesh) as Mesh;
  expect({
    camera: { fov: camera.fov, aspect: round(camera.aspect), near: camera.near, far: camera.far, at: triple(camera.position), turned: camera.quaternion.toArray().map(round) },
    lights,
    shadow: { scale: triple(shadow.scale), at: triple(shadow.position), tilt: round(shadow.rotation.x) },
    renderer: {
      pixelRatio: renderer.pixelRatio,
      size: renderer.size,
      colourSpace: renderer.outputColorSpace,
      toneMapping: renderer.toneMapping,
      exposure: renderer.toneMappingExposure,
      options: { ...renderer.options, canvas: undefined },
    },
  }).toMatchSnapshot();
});

it('times and marks the first frame', async () => {
  files.held = [];
  const view = mountAvatar(newCanvas(), PEOPLE.farmer, { still: false });
  open.push(view);
  browser.now = 1250;
  for (const arrive of files.held) arrive();
  await expect(view.firstFrame).resolves.toBe(250);
  expect(browser.marks).toEqual(['footsteps:avatar-requested', 'footsteps:avatar-first-frame']);
});

it('rejects the first frame when a file fails', async () => {
  const view = mountAvatar(newCanvas(), { ...PEOPLE.farmer, pieces: ['nothing'] }, { still: false });
  open.push(view);
  await expect(view.firstFrame).rejects.toThrow('no such file: /avatar/piece_nothing_female.glb');
});

describe('the draw loop', () => {
  /** Frames as a 60 Hz screen would give them, for a second. */
  const second = (from: number) => {
    for (let i = 1; i <= 60; i++) browser.frame(from + (i * 1000) / 60);
  };

  it('draws at most 30 times a second and counts its frames', async () => {
    const { renderer, canvas } = await show('farmer');
    second(1000);
    expect(renderer.renders).toBe(31);
    expect((canvas as HTMLCanvasElement & { __avatarFrames?: number }).__avatarFrames).toBe(31);
  });

  it.each([
    ['off screen', () => browser.intersect(false), () => browser.intersect(true)],
    ['in a hidden tab', () => browser.show(false), () => browser.show(true)],
  ])('stops %s and starts again', async (_, away, back) => {
    const { renderer } = await show('farmer');
    away();
    second(1000);
    expect(renderer.renders).toBe(1);
    expect(browser.framesWaiting()).toBe(0);
    back();
    second(2000);
    expect(renderer.renders).toBe(31);
  });

  it('draws a still figure once, and again only when the canvas changes size', async () => {
    const { renderer, camera, canvas } = await show('farmer', { still: true });
    second(1000);
    expect(renderer.renders).toBe(1);
    expect(browser.framesWaiting()).toBe(0);
    Object.defineProperties(canvas, { clientWidth: { value: 400 }, clientHeight: { value: 500 } });
    browser.resize();
    expect([renderer.renders, renderer.size, camera.aspect]).toEqual([2, [400, 500], 0.8]);
  });

  it('turns with a drag, resets on a double click, and keeps the events to itself', async () => {
    const { canvas, renderer, camera, scene } = await show('farmer', { still: true });
    const card = document.createElement('div');
    card.appendChild(canvas);
    document.body.appendChild(card);
    const heard: string[] = [];
    for (const type of ['pointerdown', 'wheel', 'click', 'contextmenu']) card.addEventListener(type, () => heard.push(type));
    const start = triple(camera.position);
    const key = scene.children.filter((o) => o.type === 'DirectionalLight')[0];
    const keyStart = triple(key.position);

    canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -600, bubbles: true, cancelable: true }));
    const zoomed = triple(camera.position);
    canvas.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    canvas.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
    expect(zoomed).not.toEqual(start);
    expect(heard).toEqual([]);
    canvas.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(triple(camera.position)).toEqual(start);
    expect(triple(key.position)).toEqual(keyStart);
    expect(renderer.renders).toBeGreaterThan(2);
    card.remove();
  });
});
