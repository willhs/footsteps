// Moving the 3D person: the pack's clip for their work loop, then what is turned by hand on top of it: an elder's stoop, the
// keyframed work (lib/avatarWork.ts) and, now and then, a glance.
import { AnimationMixer, Quaternion, Vector3, type AnimationClip, type Object3D } from 'three';
import type { AvatarSpec } from '@/lib/avatarSpec';
import { LOOPS, workPose, workWeight } from '@/lib/avatarWork';
import { rng } from '@/lib/rng';
import type { Person } from './avatarBuild';
import type { ReleaseList } from './avatarRelease';

/**
 * Now and then the head looks somewhere else and comes back: a glance every 4-10 s, held 1.5-3 s, at most ~30° aside.
 * Returns yaw and pitch (radians) for a time in seconds; pure, so `?still=1` can ask for one fixed instant.
 */
export function glanceAt(seed: number, t: number): { yaw: number; pitch: number } {
  const r = rng(seed);
  let start = 2 + r() * 4;
  while (start < t + 20) {
    const hold = 1.5 + r() * 1.5;
    const yaw = (r() - 0.5) * 1.0;
    const pitch = (r() - 0.5) * 0.25;
    const ease = 0.6;
    const end = start + ease + hold + ease;
    if (t < start) return { yaw: 0, pitch: 0 };
    if (t < end) {
      const k = t < start + ease ? (t - start) / ease : t > end - ease ? (end - t) / ease : 1;
      const s = k * k * (3 - 2 * k);
      return { yaw: yaw * s, pitch: pitch * s };
    }
    start = end + 4 + r() * 6;
  }
  return { yaw: 0, pitch: 0 };
}

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const AXES = { x: X, y: Y, z: Z };
const tmpQ = new Quaternion();
const parentQ = new Quaternion();
const axis = new Vector3();

/** Turn a bone about a world axis (the figure stands upright, so world X bends forward and world Y turns aside). */
function rotateWorld(bone: Object3D, worldAxis: Vector3, angle: number, figureQ: Quaternion) {
  if (!angle) return;
  bone.parent!.getWorldQuaternion(parentQ);
  axis.copy(worldAxis).applyQuaternion(figureQ).applyQuaternion(parentQ.invert());
  bone.quaternion.premultiply(tmpQ.setFromAxisAngle(axis, angle));
  bone.updateMatrixWorld(true);
}

/** Puts the person in their pose at a time, in seconds since they were first drawn. */
export type Pose = (seconds: number) => void;

/** `still`: one fixed pose (the clip and the work at `stillAt`, no glances), whatever time is asked for. */
export function movePerson({ figure, body, bones, clips }: Person, spec: AvatarSpec, { still, stillAt }: { still: boolean; stillAt: number }, releases: ReleaseList): Pose {
  const loop = LOOPS[spec.loop];
  const mixer = new AnimationMixer(body);
  const named = (name: string) => clips.find((a: AnimationClip) => a.name === name);
  const clip = named(loop.clip) ?? named('idle') ?? clips[0];
  mixer.clipAction(clip).play();
  releases.add(() => void mixer.stopAllAction());

  // Bones the pose adjusts after the clip (stoop, glances). three's mixer only writes a bone when its animated value
  // changes, so an adjustment left on a bone would pile up frame after frame: put each back to the clip's pose first.
  const workBones = new Set(Array.from({ length: 8 }, (_, i) => workPose(spec.loop, i * 0.37).map((t) => t.bone)).flat());
  const ADJUSTED = [...new Set(['spine_02', 'spine_03', 'neck_01', 'Head', ...workBones])];
  const clipPose = new Map<string, Quaternion>();
  const figureQ = new Quaternion();

  return (seconds) => {
    for (const [name, q] of clipPose) bones.get(name)?.quaternion.copy(q);
    if (still) mixer.setTime(stillAt % clip.duration);
    else mixer.setTime(((spec.phase * clip.duration + seconds * spec.idleSpeed) % clip.duration + clip.duration) % clip.duration);
    for (const name of ADJUSTED) {
      const b = bones.get(name);
      if (b) clipPose.set(name, (clipPose.get(name) ?? new Quaternion()).copy(b.quaternion));
    }
    figure.updateMatrixWorld(true);
    figure.getWorldQuaternion(figureQ);
    const spine2 = bones.get('spine_02');
    const spine3 = bones.get('spine_03');
    const neck = bones.get('neck_01');
    const head = bones.get('Head');
    if (spec.stoop) {
      if (spine2) rotateWorld(spine2, X, spec.stoop * 0.45, figureQ);
      if (spine3) rotateWorld(spine3, X, spec.stoop * 0.35, figureQ);
      if (neck) rotateWorld(neck, X, spec.stoop * 0.2, figureQ);
      if (head) rotateWorld(head, X, -spec.stoop * 0.6, figureQ); // still looks ahead
    }
    // The work loop over the clip, faded in and out as work and rest alternate.
    // A still frame shows the work itself, not a rest from it.
    const t = still ? stillAt : seconds;
    const w = still ? 1 : workWeight(spec.loop, spec.workSeed, t);
    if (w > 0) for (const turn of workPose(spec.loop, t)) {
      const b = bones.get(turn.bone);
      if (b) rotateWorld(b, AXES[turn.axis], turn.angle * w, figureQ);
    }
    // Glances only while resting from work, or for loops that keep the head free.
    if (head && !still && (w < 0.05 || !loop.rests)) {
      const g = glanceAt(spec.turnSeed, seconds);
      rotateWorld(head, Y, g.yaw, figureQ);
      rotateWorld(head, X, g.pitch, figureQ);
    }
  };
}
