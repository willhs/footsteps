// Runs the 3D figure (avatarScene.ts) with no graphics card: a renderer that only notes what it was asked to draw, a
// browser whose frames, observers and clock the test drives, and the real asset files from public/avatar/ through the real
// GLTF parser and three.js maths. It also keeps a census of everything made that has to be given back (`leaks`).
//
// A test file mocks three, the GLTF loader and the load cache with the `fake*` factories here.
import fs from 'node:fs';
import path from 'node:path';
import { TextDecoder } from 'node:util';
import type { AvatarSpec } from '@/lib/avatarSpec';

const AVATAR_DIR = path.join(__dirname, '../../../public/avatar');
/** The card's figure, CSS px (Avatar3D.tsx). */
const CARD = { width: 120, height: 168 };

type Three = typeof import('three');
type Disposable = { dispose: () => void; constructor: { name: string } };

/** Every geometry, material, texture and skeleton made or drawn, and those given back. */
const made = new Set<Disposable>();
const freed = new Set<Disposable>();

export class FakeRenderer {
  static all: FakeRenderer[] = [];
  outputColorSpace = '';
  toneMapping = 0;
  toneMappingExposure = 1;
  pixelRatio = 0;
  size: [number, number] = [0, 0];
  renders = 0;
  disposed = false;
  contextLost = false;
  scene: import('three').Scene | null = null;
  camera: import('three').PerspectiveCamera | null = null;
  constructor(readonly options: { canvas: HTMLCanvasElement }) {
    FakeRenderer.all.push(this);
  }
  setPixelRatio(ratio: number) {
    this.pixelRatio = ratio;
  }
  setSize(width: number, height: number) {
    this.size = [width, height];
  }
  render(scene: import('three').Scene, camera: import('three').PerspectiveCamera) {
    this.renders++;
    this.scene = scene;
    this.camera = camera;
    // What a real renderer would upload to the card, however it was made.
    scene.traverse((object) => {
      const { geometry, material, skeleton } = object as unknown as { geometry?: Disposable; material?: Disposable & Record<string, unknown>; skeleton?: Disposable };
      if (geometry) made.add(geometry);
      if (skeleton) made.add(skeleton);
      if (!material) return;
      made.add(material);
      for (const value of Object.values(material)) if ((value as { isTexture?: boolean } | null)?.isTexture) made.add(value as Disposable);
    });
  }
  dispose() {
    this.disposed = true;
  }
  forceContextLoss() {
    this.contextLost = true;
  }
}

/** three.js as it is, but for the renderer, and with every disposable noted as it is made and as it is given back. */
export function fakeThree() {
  const actual = jest.requireActual<Three>('three');
  const bases = [actual.BufferGeometry, actual.Material, actual.Texture, actual.Skeleton, actual.RenderTarget] as unknown as { prototype: Disposable }[];
  for (const { prototype } of bases) {
    const dispose = prototype.dispose;
    prototype.dispose = function (this: Disposable) {
      freed.add(this);
      dispose.call(this);
    };
  }
  const tracked: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(actual)) {
    if (typeof value !== 'function' || !bases.some((base) => value === (base as unknown) || value.prototype instanceof (base as unknown as new () => object))) continue;
    const Base = value as unknown as new (...args: unknown[]) => Disposable;
    const Tracked = class extends Base {
      constructor(...args: unknown[]) {
        super(...args);
        made.add(this);
      }
    };
    Object.defineProperty(Tracked, 'name', { value: name });
    tracked[name] = Tracked;
  }
  return { ...actual, ...tracked, WebGLRenderer: FakeRenderer };
}

type Gltf = import('three/examples/jsm/loaders/GLTFLoader.js').GLTF;
const parsed = new Map<string, Gltf>();
export const files = {
  /** Every address asked for, in order. */
  requested: [] as string[],
  /** While set, downloads wait here; call each to let it arrive. */
  held: null as (() => void)[] | null,
};

export function fakeGltfLoader() {
  return {
    GLTFLoader: class {
      setMeshoptDecoder() {
        return this;
      }
      loadAsync(url: string) {
        files.requested.push(url);
        const file = parsed.get(url);
        if (!file) return Promise.reject(new Error(`no such file: ${url}`));
        const held = files.held;
        return held ? new Promise<Gltf>((arrive) => held.push(() => arrive(file))) : Promise.resolve(file);
      }
    },
  };
}

/** No keeping between mounts, so each one asks for all its files and the test sees which. */
export const fakeLoadOnce = () => ({ loads: () => ({ get: <T>(_key: string, load: () => Promise<T>) => load() }) });

/** Parses the named files once, the way the viewer would receive them. */
export async function readAssets(names: string[]) {
  Object.assign(globalThis, { TextDecoder });
  const { GLTFLoader } = jest.requireActual('three/examples/jsm/loaders/GLTFLoader.js');
  const { MeshoptDecoder } = jest.requireActual('three/examples/jsm/libs/meshopt_decoder.module.js');
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  for (const name of names) {
    const bytes = new Uint8Array(fs.readFileSync(path.join(AVATAR_DIR, `${name}.glb`)));
    parsed.set(`/avatar/${name}.glb`, await loader.parseAsync(bytes.buffer, ''));
  }
}

// ---- the browser ---------------------------------------------------------------------------------------------------

const frames = new Map<number, FrameRequestCallback>();
const listeners: { target: EventTarget; type: string; listener: unknown; capture: boolean }[] = [];

class FakeObserver {
  static live = new Set<FakeObserver>();
  constructor(readonly callback: (entries: { isIntersecting: boolean }[]) => void) {}
  observe() {
    FakeObserver.live.add(this);
  }
  disconnect() {
    FakeObserver.live.delete(this);
  }
}
class FakeIntersectionObserver extends FakeObserver {}
class FakeResizeObserver extends FakeObserver {}

export const browser = {
  now: 1000,
  hidden: false,
  marks: [] as string[],
  /** Runs the frames asked for, with the clock at `now` ms. */
  frame(now: number) {
    browser.now = now;
    const due = [...frames.values()];
    frames.clear();
    for (const callback of due) callback(now);
  },
  framesWaiting: () => frames.size,
  intersect(isIntersecting: boolean) {
    for (const o of FakeObserver.live) if (o instanceof FakeIntersectionObserver) o.callback([{ isIntersecting }]);
  },
  resize() {
    for (const o of FakeObserver.live) if (o instanceof FakeResizeObserver) o.callback([]);
  },
  show(visible: boolean) {
    browser.hidden = !visible;
    document.dispatchEvent(new Event('visibilitychange'));
  },
};

/** Call once per test file, before anything mounts. */
export function installBrowser() {
  let nextFrame = 0;
  Object.assign(window, {
    IntersectionObserver: FakeIntersectionObserver,
    ResizeObserver: FakeResizeObserver,
    requestAnimationFrame: (callback: FrameRequestCallback) => (frames.set(++nextFrame, callback), nextFrame),
    cancelAnimationFrame: (id: number) => void frames.delete(id),
    devicePixelRatio: 3,
  });
  performance.now = () => browser.now;
  performance.mark = ((name: string) => void browser.marks.push(name)) as unknown as typeof performance.mark;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => browser.hidden });
  const gradient = { addColorStop() {} };
  HTMLCanvasElement.prototype.getContext = (() => ({ createRadialGradient: () => gradient, fillRect() {} })) as unknown as HTMLCanvasElement['getContext'];

  const watched = (target: EventTarget) => target === window || target === document || target instanceof HTMLCanvasElement;
  const captures = (options?: boolean | EventListenerOptions) => (typeof options === 'boolean' ? options : !!options?.capture);
  const find = (target: EventTarget, type: string, listener: unknown, capture: boolean) =>
    listeners.findIndex((l) => l.target === target && l.type === type && l.listener === listener && l.capture === capture);
  // jsdom gives `window` its own pair, so it is wrapped beside the prototype everything else inherits from.
  for (const owner of [EventTarget.prototype, window]) {
    const { addEventListener, removeEventListener } = owner;
    owner.addEventListener = function (this: EventTarget, type: string, listener: EventListenerOrEventListenerObject | null, options?: boolean | AddEventListenerOptions) {
      if (watched(this) && find(this, type, listener, captures(options)) < 0) listeners.push({ target: this, type, listener, capture: captures(options) });
      addEventListener.call(this, type, listener, options);
    };
    owner.removeEventListener = function (this: EventTarget, type: string, listener: EventListenerOrEventListenerObject | null, options?: boolean | EventListenerOptions) {
      const at = find(this, type, listener, captures(options));
      if (at >= 0) listeners.splice(at, 1);
      removeEventListener.call(this, type, listener, options);
    };
  }
}

export function newCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  Object.defineProperties(canvas, { clientWidth: { configurable: true, value: CARD.width }, clientHeight: { configurable: true, value: CARD.height } });
  return canvas;
}

/** Forget everything seen so far. */
export function reset() {
  made.clear();
  freed.clear();
  frames.clear();
  listeners.length = 0;
  FakeObserver.live.clear();
  FakeRenderer.all.length = 0;
  files.requested.length = 0;
  files.held = null;
  browser.now = 1000;
  browser.hidden = false;
  browser.marks.length = 0;
}

/** Everything made or started that has not been given back: empty after every figure is closed, or something leaks. */
export function leaks(): string[] {
  return [
    ...[...made].filter((d) => !freed.has(d)).map((d) => d.constructor.name),
    ...listeners.map((l) => `listener ${l.type}`),
    ...[...FakeObserver.live].map((o) => o.constructor.name),
    ...[...frames.keys()].map(() => 'animation frame'),
    ...FakeRenderer.all.filter((r) => !r.disposed || !r.contextLost).map(() => 'renderer'),
  ].sort();
}

/** How many resources of each kind were made or drawn. */
export function census(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const d of made) counts[d.constructor.name] = (counts[d.constructor.name] ?? 0) + 1;
  return counts;
}

// ---- people --------------------------------------------------------------------------------------------------------

const BASE: AvatarSpec = {
  body: 'female',
  ageBand: 'adult',
  height: 1,
  headScale: 1,
  stoop: 0,
  idleSpeed: 1,
  hair: 'long',
  hairIsWrap: false,
  hairExtra: null,
  beard: false,
  skin: '#b07a52',
  hairColour: '#2a1a10',
  garment: '#eee6d6',
  trim: '#c9a46a',
  accent: '#a8442a',
  outfit: { top: 'short', bottom: 'long', over: 'none', head: 'none', material: 'linen', label: 'Linen dress' },
  pieces: ['shortsleeve', 'skirt_long'],
  wardrobeRow: 'test',
  ornaments: ['beads', 'earrings'],
  paint: true,
  tool: 'digging-stick',
  loop: 'dig',
  phase: 0.25,
  turnSeed: 12345,
  workSeed: 67,
  otherHuman: null,
};

/** Four people who between them take every branch of building: each body, a beard, a cap, braids, a wrap, no clothes cover. */
export const PEOPLE: Record<'farmer' | 'hunter' | 'child' | 'elder', AvatarSpec> = {
  farmer: BASE,
  hunter: {
    ...BASE,
    body: 'male',
    hair: 'buzzed',
    beard: true,
    garment: '#6b4c33',
    trim: '#d8c8ae',
    outfit: { top: 'long', bottom: 'trousers', over: 'none', head: 'hood', material: 'fur', label: 'Fur parka' },
    pieces: ['longsleeve', 'trousers', 'hood', 'skirt_short'],
    ornaments: ['torc'],
    paint: false,
    tool: 'spear',
    loop: 'hold',
  },
  child: {
    ...BASE,
    body: 'male',
    ageBand: 'child',
    height: 0.72,
    headScale: 1.17,
    idleSpeed: 1.1,
    hair: 'buzzed_female',
    hairExtra: 'braids',
    outfit: { top: 'vest', bottom: 'strings', over: 'cape', head: 'cap', material: 'wool', label: 'Cord skirt, vest and cap' },
    pieces: ['vest', 'strings', 'cape'],
    ornaments: ['shell-beads', 'pin', 'headband'],
    paint: false,
    tool: 'basket',
    loop: 'carry',
  },
  elder: {
    ...BASE,
    body: 'male',
    ageBand: 'elder',
    height: 0.98,
    stoop: 0.35,
    idleSpeed: 0.8,
    hair: 'buns',
    hairIsWrap: true,
    hairColour: '#bbb6ae',
    outfit: { top: 'none', bottom: 'loin', over: 'none', head: 'headcloth', material: 'cotton', label: 'Cotton loincloth' },
    pieces: ['loin'],
    ornaments: [],
    paint: false,
    tool: 'hammerstone',
    loop: 'knap',
  },
};

/** The files those people need. */
export const ASSETS = [
  'anims',
  'body_female',
  'body_male',
  'hair_long',
  'hair_buzzed',
  'hair_buzzed_female',
  'hair_buns',
  'hair_beard',
  'piece_shortsleeve_female',
  'piece_skirt_long_female',
  'piece_longsleeve_male',
  'piece_trousers_male',
  'piece_hood_male',
  'piece_skirt_short_male',
  'piece_vest_male',
  'piece_strings_male',
  'piece_cape_male',
  'piece_loin_male',
];
