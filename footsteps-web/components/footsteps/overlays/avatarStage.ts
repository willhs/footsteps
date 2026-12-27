// Drawing the 3D person: the WebGL canvas, its light, camera and shadow, the orbit controls, and the loop that draws only
// while the canvas is on screen and the tab is visible, at most 30 frames a second.
import {
  CanvasTexture,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  ACESFilmicToneMapping,
  type Object3D,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Pose } from './avatarMove';
import type { ReleaseList } from './avatarRelease';

/** The adult bodies are about this tall (m) in the bind pose. */
const BODY_M = 1.8;
const FRAME_MS = 1000 / 30;

/**
 * Orbit view limits. The camera circles the figure; these keep it framed and above ground.
 * Distances are in metres from the point looked at; angles in radians from straight up.
 */
const ORBIT = {
  /** Close enough to fill the view with a face (an adult head is about 0.23 m tall). */
  minDistance: 0.55,
  /** Times the starting (full-figure) distance: a little room around the whole person. */
  maxDistanceScale: 1.35,
  /** From above, never straight down onto the head. */
  minPolarAngle: 0.35,
  /** From a little below eye level, never under the ground. */
  maxPolarAngle: Math.PI / 2 + 0.08,
  /** The point looked at stays on the person: within this many metres sideways of them... */
  targetSideM: 0.6,
  /** ...and between the ankles and just above the head. */
  targetMinY: 0.1,
  targetMaxY: BODY_M + 0.1,
  /** Coast after letting go (three's OrbitControls damping, per update at 30 fps). */
  damping: 0.12,
  /** The canvas is small: a full drag across it turns the view about one full turn. */
  rotateSpeed: 0.9,
  zoomSpeed: 1.1,
  panSpeed: 0.8,
} as const;

/** The view starts three-quarter on: the camera this far round the figure (radians). */
const START_AZIMUTH = 0.35;
const Y = new Vector3(0, 1, 0);

/** A soft round shadow under the feet: cheaper than a shadow map and kinder at 120 px. */
function blobShadow(releases: ReleaseList): Mesh {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.25)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const map = releases.own(new CanvasTexture(c));
  const mesh = new Mesh(releases.own(new PlaneGeometry(1, 1)), releases.own(new MeshBasicMaterial({ map, transparent: true, depthWrite: false })));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.002;
  return mesh;
}

export type Stage = {
  /** Stands the figure on the stage and draws it now; from then on `pose` sets how they stand before each frame. */
  show: (figure: Object3D, pose: Pose) => void;
};

/**
 * An empty stage on `canvas`, ready for a figure `figureHeight` times an adult's. `still`: redrawn only on input. Orbit
 * controls move the camera round the figure; it never moves by itself. The canvas may be resized: the view follows.
 */
export function createStage(canvas: HTMLCanvasElement, { still, figureHeight }: { still: boolean; figureHeight: number }, releases: ReleaseList): Stage {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  releases.add(() => {
    renderer.dispose();
    renderer.forceContextLoss();
  });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new Scene();
  // Soft studio light: a warm sky over brown ground, a key from the front left, a warm rim from behind on the right.
  scene.add(new HemisphereLight(0xfff1dc, 0x4a3a28, 1.6));
  const key = new DirectionalLight(0xfff4e6, 2.0);
  key.position.set(-1.2, 2.2, 2.5);
  scene.add(key);
  const rim = new DirectionalLight(0xffa860, 3.2);
  rim.position.set(1.6, 1.8, -2.2);
  scene.add(rim);

  // Lights keep their place relative to the viewer as the camera circles, so every side is lit like the front.
  const lightOffsets = [
    [key, key.position.clone()],
    [rim, rim.position.clone()],
  ] as const;

  const camera = new PerspectiveCamera(24, canvas.clientWidth / Math.max(1, canvas.clientHeight), 0.05, 20);
  // Framed for an adult whatever the age, so a child stands smaller in the card than a grown-up does.
  const fitDist = (BODY_M * 0.58) / Math.tan((camera.fov * Math.PI) / 360);
  const startTarget = new Vector3(0, BODY_M * 0.5, 0);
  const startOffset = new Vector3(0, BODY_M * 0.12, fitDist).applyAxisAngle(Y, START_AZIMUTH);
  camera.position.copy(startTarget).add(startOffset);
  camera.lookAt(startTarget);

  const shadow = blobShadow(releases);
  shadow.scale.set(0.9 * figureHeight, 0.6 * figureHeight, 1);
  scene.add(shadow);

  // Orbit view: drag to circle the person, scroll or pinch to zoom (towards the cursor), right-drag or two fingers to
  // move, double-click to reset. Nothing moves it otherwise. Events stop at the canvas, so the map and the card under
  // it never see them.
  const controls = releases.own(new OrbitControls(camera, canvas));
  controls.target.copy(startTarget);
  controls.minDistance = ORBIT.minDistance;
  controls.maxDistance = fitDist * ORBIT.maxDistanceScale;
  controls.minPolarAngle = ORBIT.minPolarAngle;
  controls.maxPolarAngle = ORBIT.maxPolarAngle;
  controls.rotateSpeed = ORBIT.rotateSpeed;
  controls.zoomSpeed = ORBIT.zoomSpeed;
  controls.panSpeed = ORBIT.panSpeed;
  controls.zoomToCursor = true;
  controls.screenSpacePanning = true;
  // A still frame redraws only on input, so no coast to finish there.
  controls.enableDamping = !still;
  controls.dampingFactor = ORBIT.damping;
  controls.update();
  controls.saveState();

  let pose: Pose | null = null; // nothing to draw until there is a figure
  let onScreen = true;
  let raf = 0;
  let last = 0;
  let clockStart = 0;
  let frames = 0;

  function draw(now: number) {
    pose!((now - clockStart) / 1000);
    renderer.render(scene, camera);
    // A plain property, not an attribute (no style work): scripts/avatar-shots.mjs reads it to check the canvas pauses offscreen.
    (canvas as HTMLCanvasElement & { __avatarFrames?: number }).__avatarFrames = ++frames;
  }
  const running = () => !releases.released && onScreen && !document.hidden;
  function frame(now: number) {
    raf = 0;
    if (!running()) return;
    raf = requestAnimationFrame(frame);
    if (now - last < FRAME_MS - 1) return;
    last = now;
    controls.update();
    draw(now);
  }
  function wake() {
    if (!raf && running() && !still && pose) raf = requestAnimationFrame(frame);
  }
  releases.add(() => cancelAnimationFrame(raf));

  const keepOnPerson = () => {
    const t = controls.target;
    const side = Math.hypot(t.x, t.z);
    if (side > ORBIT.targetSideM) t.multiplyScalar(ORBIT.targetSideM / side).setY(controls.target.y);
    t.y = Math.min(ORBIT.targetMaxY, Math.max(ORBIT.targetMinY, t.y));
  };
  const placeLights = () => {
    const azimuth = controls.getAzimuthalAngle();
    for (const [light, offset] of lightOffsets) light.position.copy(offset).applyAxisAngle(Y, azimuth);
  };
  const onChange = () => {
    keepOnPerson();
    placeLights();
    if (!pose) return;
    if (still) draw(performance.now());
    else wake();
  };
  controls.addEventListener('change', onChange);
  releases.add(() => controls.removeEventListener('change', onChange));
  releases.listen(canvas, 'dblclick', () => controls.reset());
  const stopHere = (e: Event) => e.stopPropagation();
  for (const type of ['pointerdown', 'wheel', 'click', 'contextmenu']) releases.listen(canvas, type, stopHere);
  placeLights();

  // The canvas can change size (the card's figure opened large): keep the drawing sharp and unstretched.
  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (pose && still) draw(performance.now());
  });
  resize.observe(canvas);
  releases.add(() => resize.disconnect());

  const io = new IntersectionObserver((entries) => {
    onScreen = entries.some((e) => e.isIntersecting);
    wake();
  });
  io.observe(canvas);
  releases.add(() => io.disconnect());
  releases.listen(document, 'visibilitychange', wake);

  return {
    show(figure, how) {
      scene.add(figure);
      pose = how;
      clockStart = performance.now();
      draw(performance.now());
      wake();
    },
  };
}
