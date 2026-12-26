// Building the 3D person: which files they need, and the dressed figure made from them, in its bind pose.
//
// Assets come from public/avatar/ (footstep-generator/avatar/build.mjs): a body per sex, a hair mesh per style, the clips on
// the same 65-joint skeleton, and garment pieces (lib/wardrobe/pieces.ts) bound to it. Tools, ornaments and caps are
// primitives fixed to bones (avatarProps.ts).
import { DoubleSide, Group, Skeleton, Vector3, type AnimationClip, type Bone, type Mesh, type Object3D, type SkinnedMesh } from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { AvatarSpec } from '@/lib/avatarSpec';
import { loads } from '@/lib/loadOnce';
import { GRAIN, ROUGH, hideCovered, linear, linearizeEyes, material, paint } from './avatarPaint';
import { potOnGround, REF_BONES, toolProps, wornProps, type Placed } from './avatarProps';
import type { ReleaseList } from './avatarRelease';

/** Where the build writes the files. */
const BASE = '/avatar/';

const files = loads<string, GLTF>();
/** One download per file for the whole visit; a failure can be retried. */
const load = (name: string): Promise<GLTF> => files.get(name, () => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${BASE}${name}.glb`));

/** The files one person is made of, once they have arrived. */
export type Parts = { body: GLTF; hair: GLTF; anims: GLTF; beard: GLTF | null; pieces: GLTF[] };

export async function loadParts(spec: AvatarSpec): Promise<Parts> {
  const [body, hair, anims, beard, pieces] = await Promise.all([
    load(`body_${spec.body}`),
    load(`hair_${spec.hair}`),
    load('anims'),
    spec.beard ? load('hair_beard') : null,
    Promise.all(spec.pieces.map((p) => load(`piece_${p}_${spec.body}`))),
  ]);
  return { body, hair, anims, beard, pieces };
}

export type Person = {
  /** The whole person, to stand on the stage. */
  figure: Group;
  /** The body and all that is fixed to it, scaled to their height: what the clips animate. */
  body: Object3D;
  bones: ReadonlyMap<string, Bone>;
  clips: AnimationClip[];
};

/**
 * Skinned meshes of a hair file, bound to the body's bones by name (both come from the one rig). They go under the same
 * parent the body mesh has, keeping their own local transform, so their bind matrices still hold.
 */
function attachToSkeleton(part: Object3D, bones: ReadonlyMap<string, Bone>, parent: Object3D): SkinnedMesh[] {
  const meshes: SkinnedMesh[] = [];
  part.traverse((o) => {
    if ((o as SkinnedMesh).isSkinnedMesh) meshes.push(o as SkinnedMesh);
  });
  for (const m of meshes) {
    const own = m.skeleton;
    const mapped = own.bones.map((b) => bones.get(b.name) ?? b);
    parent.add(m);
    m.bind(new Skeleton(mapped, own.boneInverses), m.bindMatrix);
  }
  return meshes;
}

/** Dresses a person from their files. The files are shared by every figure, so what is changed is a copy. */
export function buildPerson(parts: Parts, spec: AvatarSpec, releases: ReleaseList): Person {
  const figure = new Group();
  const body = cloneSkinned(parts.body.scene);
  figure.add(body);
  const bones = new Map<string, Bone>();
  body.traverse((o) => {
    if ((o as Bone).isBone) bones.set(o.name, o as Bone);
  });

  const skin = linear(spec.skin);
  const garment = linear(spec.garment);
  const trim = linear(spec.trim);
  const hairColour = linear(spec.hairIsWrap ? spec.garment : spec.hairColour);
  const browColour = linear(spec.hairColour);
  const cloth = spec.outfit.material;

  let bodyParent: Object3D = body;
  body.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    if (m.name.startsWith('eyes')) {
      linearizeEyes(m);
      m.material = material(0.3);
    } else if (m.name.startsWith('brows')) {
      paint(m, browColour, null);
      m.material = material(0.9);
    } else {
      paint(m, skin, garment, trim, { face: spec.paint });
      hideCovered(m, spec.pieces);
      m.material = material(0.72);
    }
    if ((o as SkinnedMesh).isSkinnedMesh && o.name.startsWith('body') && o.parent) bodyParent = o.parent;
  });

  for (const [file, colour] of [[parts.hair, hairColour], [parts.beard, browColour]] as const) {
    if (!file) continue;
    for (const m of attachToSkeleton(cloneSkinned(file.scene), bones, bodyParent)) {
      paint(m, colour, null);
      m.material = material(0.85);
    }
  }
  for (const file of parts.pieces)
    for (const m of attachToSkeleton(cloneSkinned(file.scene), bones, bodyParent)) {
      paint(m, garment, garment, trim, { grainAmount: GRAIN[cloth] });
      const mm = material(ROUGH[cloth]);
      mm.side = DoubleSide;
      m.material = mm;
    }

  // Tools, ornaments, hair extras and a cap: placed in the bind pose, then fixed to their bones.
  const placed: Placed[] = [
    ...(spec.loop === 'shape' ? [potOnGround()] : toolProps(spec.tool)),
    ...wornProps({ ornaments: spec.ornaments, accent: spec.accent, hairExtra: spec.hairExtra, hairColour: spec.hairColour, cap: spec.outfit.head === 'cap', capColour: spec.garment }),
  ];
  body.updateMatrixWorld(true);
  const inBody = new Vector3();
  for (const { object, bone } of placed) {
    body.add(object);
    const b = bone ? bones.get(bone) : null;
    const ref = bone ? REF_BONES[bone] : null;
    if (b && ref) object.position.add(body.worldToLocal(b.getWorldPosition(inBody)).sub(new Vector3(...ref)));
    object.updateMatrixWorld(true);
    if (b) b.attach(object);
  }
  body.scale.setScalar(spec.height);
  bones.get('Head')?.scale.setScalar(spec.headScale);

  // Every mesh in the figure is this person's own copy, so all of it goes when they do.
  figure.traverse((o) => {
    const m = o as SkinnedMesh;
    if (!m.isMesh) return;
    releases.own(m.geometry);
    for (const one of [m.material].flat()) releases.own(one);
    if (m.isSkinnedMesh) releases.own(m.skeleton);
  });

  return { figure, body, bones, clips: parts.anims.animations };
}
