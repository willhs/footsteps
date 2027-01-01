// Herd animals seen from straight above (`?herds=1`, herds.ts): one instanced quad on the ground per animal, its body, neck, head,
// horns, humps and tail drawn in the fragment shader from the species table, with a shadow from the sun clock. Each grazes: it stands,
// then walks a few steps round a small loop, worked out in the vertex shader from the time uniform and the animal's seed, so a frame
// does no CPU work. Drawn to the people's scale (PeopleLayer.ts): enlarged as they are while a person is only a few pixels wide.
import type { DefaultProps } from '@deck.gl/core';
import { ScatterplotLayer, type ScatterplotLayerProps } from '@deck.gl/layers';
import { decorSeconds } from '@/lib/motion';
import { sunShadowNow } from '@/lib/sunShadow';
import { HERD_SPECIES, ROAM_M, type Animal } from './herds';
import { FIGURE_MIN_PX, SHOULDERS_M } from './PeopleLayer';

/** Animals are enlarged at most this much (people go further): beyond it a herd's animals would lie on top of each other. */
export const HERD_GROW_MAX = 4;
/** Walking pace while grazing, metres a second. */
const GRAZE_SPEED = 0.3;
/** Share of the time an animal is walking rather than standing to graze. */
const WALK_SHARE = 0.35;
/** The quad reaches this many body lengths from the animal's middle: its head, horns and tail lie inside. */
const REACH_LENGTHS = 1.2;

const herdAnim = {
  name: 'herdAnim',
  vs: 'uniform herdAnimUniforms { float time; vec2 shadowDir; float shadow; } herdAnim;',
  fs: 'uniform herdAnimUniforms { float time; vec2 shadowDir; float shadow; } herdAnim;',
  uniformTypes: { time: 'f32', shadowDir: 'vec2<f32>', shadow: 'f32' },
} as const;

const VS_DECL = `
in vec4 instanceBody;
in vec4 instanceForm;
in vec2 instanceGraze;
out vec2 vPos;
out vec2 vCast;
out vec4 vForm;
out float vHalfWidth;
out float vHeadShade;
`;

const VS_SIZE = `
  float len = instanceBody.x;
  float mC = project_size(1.0);
  float grow = clamp(${FIGURE_MIN_PX.toFixed(1)} * project_pixel_size(1.0) / (${SHOULDERS_M.toFixed(2)} * mC), 1.0, ${HERD_GROW_MAX.toFixed(1)});
  // Stand and graze, then walk on: the path advances only while walking.
  float h = instanceGraze.x;
  float period = 18.0 + 22.0 * fract(h * 17.0);
  float walkT = ${WALK_SHARE.toFixed(2)} * period;
  float t = herdAnim.time + h * 977.0;
  float cyc = floor(t / period);
  float s = cyc * walkT + min(t - cyc * period, walkT);
  float a = s * ${(GRAZE_SPEED / ROAM_M).toFixed(4)} + h * 6.2832;
  mat2 turn = mat2(cos(instanceGraze.y), sin(instanceGraze.y), -sin(instanceGraze.y), cos(instanceGraze.y));
  vec2 m = turn * (${ROAM_M.toFixed(2)} * vec2(cos(a), 0.5 * sin(a)));
  vec2 dir = normalize(turn * vec2(-sin(a), 0.5 * cos(a)));
  vec2 side_ = vec2(dir.y, -dir.x);
  vec2 castM = herdAnim.shadowDir * instanceBody.z * 0.6;
  float reachM = ${REACH_LENGTHS.toFixed(2)} * len + 0.5 * length(castM);
  vec2 local = geometry.uv * reachM + 0.5 * castM;
  size.xy = local * grow * mC + project_size(m);
  size.z = 0.0;
  vPos = vec2(dot(local, side_), dot(local, dir)) / len;
  vCast = vec2(dot(castM, side_), dot(castM, dir)) / len;
  vForm = instanceForm;
  vHalfWidth = 0.5 * instanceBody.y / len;
  vHeadShade = instanceBody.w;
`;

const FS_DECL = `
in vec2 vPos;
in vec2 vCast;
in vec4 vForm;
in float vHalfWidth;
in float vHeadShade;
float herdOval(vec2 p, vec2 o, vec2 r) { return length((p - o) / r); }
float herdStroke(vec2 p, vec2 a, vec2 b) {
  vec2 d = b - a;
  return length(p - a - d * clamp(dot(p - a, d) / max(dot(d, d), 1e-6), 0.0, 1.0));
}
`;

// In body lengths: x across the back, y the way it faces. vForm: neck, horns, tail, humps.
const FS_COLOR = `
  vec2 p = vPos;
  vec3 coat = color.rgb;
  vec3 c = vec3(0.02, 0.03, 0.02);
  float headY = 0.52 + vForm.x;
  vec2 body = vec2(vHalfWidth, 0.5);
  float alpha = (1.0 - smoothstep(0.8, 1.15, herdOval(p, vCast, body))) * 0.42 * herdAnim.shadow;
  if (vForm.z > 0.0 && herdStroke(p, vec2(0.0, -0.45), vec2(0.0, -0.5 - vForm.z)) < 0.045) { c = coat * 0.55; alpha = 1.0; }
  if (herdOval(p, vec2(0.0), body) < 1.0) { c = coat; alpha = 1.0; }
  if (herdStroke(p, vec2(0.0, 0.35), vec2(0.0, headY)) < vHalfWidth * 0.42) { c = coat * 0.92; alpha = 1.0; }
  if (vForm.y > 0.0 && (herdStroke(p, vec2(0.0, headY), vec2(vForm.y, headY - 0.08)) < 0.035
      || herdStroke(p, vec2(0.0, headY), vec2(-vForm.y, headY - 0.08)) < 0.035)) { c = vec3(0.82, 0.77, 0.64); alpha = 1.0; }
  if (herdOval(p, vec2(0.0, headY), vec2(vHalfWidth * 0.55, 0.14)) < 1.0) { c = coat * vHeadShade; alpha = 1.0; }
  if (vForm.w > 0.5) {
    bool two = vForm.w > 1.5;
    if (herdOval(p, vec2(0.0, two ? 0.17 : 0.08), vec2(vHalfWidth * 0.62, 0.15)) < 1.0
        || (two && herdOval(p, vec2(0.0, -0.2), vec2(vHalfWidth * 0.62, 0.15)) < 1.0)) { c = coat * 1.22; alpha = 1.0; }
  }
  // Lit from the upper left, as the trees and people are.
  if (alpha > 0.99) c *= 1.0 + 0.25 * clamp(dot(p, vec2(-0.6, 0.6)) * 2.0, -1.0, 1.0);
  if (alpha < 0.01) discard;
  color = vec4(c, alpha * color.a);
`;

/** An animal stood on the ground: its spot with the ground's drawn height under it. */
export type StandingAnimal = Omit<Animal, 'position'> & { position: [number, number, number] };

const as = (a: unknown) => a as StandingAnimal;
const look = (a: unknown) => HERD_SPECIES[as(a).species];

type HerdProps = {
  getBody?: (a: unknown) => [number, number, number, number];
  getForm?: (a: unknown) => [number, number, number, number];
  getGraze?: (a: unknown) => [number, number];
};

/** `data`: StandingAnimal. */
export default class HerdLayer extends ScatterplotLayer<unknown, HerdProps> {
  static layerName = 'HerdLayer';
  static defaultProps = {
    ...ScatterplotLayer.defaultProps,
    billboard: false,
    stroked: false,
    antialiasing: false,
    pickable: false,
    getPosition: (a: unknown) => as(a).position,
    getFillColor: (a: unknown) => as(a).rgb,
    getBody: { type: 'accessor', value: (a: unknown) => [look(a).length, look(a).width, look(a).height, look(a).head] },
    getForm: { type: 'accessor', value: (a: unknown) => [look(a).neck, look(a).horns, look(a).tail, look(a).humps] },
    getGraze: { type: 'accessor', value: (a: unknown) => [as(a).seed, as(a).heading] },
  } as DefaultProps<ScatterplotLayerProps<unknown> & HerdProps>;

  initializeState() {
    super.initializeState();
    this.getAttributeManager()!.addInstanced({
      instanceBody: { size: 4, accessor: 'getBody' },
      instanceForm: { size: 4, accessor: 'getForm' },
      instanceGraze: { size: 2, accessor: 'getGraze' },
    });
  }

  getShaders() {
    const shaders = super.getShaders();
    // Extensions' injections (night, the sky's tint) come in `shaders.inject`: keep them, after this layer's own code for each hook.
    const inject: Record<string, string> = { ...(shaders.inject ?? {}) };
    for (const [hook, code] of Object.entries({
      'vs:#decl': VS_DECL, 'vs:DECKGL_FILTER_SIZE': VS_SIZE, 'fs:#decl': FS_DECL, 'fs:DECKGL_FILTER_COLOR': FS_COLOR,
    })) inject[hook] = `${code}\n${inject[hook] ?? ''}`;
    return { ...shaders, modules: [...shaders.modules, herdAnim], inject };
  }

  draw(params: Parameters<ScatterplotLayer['draw']>[0]) {
    const { longitude, latitude } = this.context.viewport as unknown as { longitude: number; latitude: number };
    const sun = sunShadowNow(longitude, latitude);
    this.state.model?.shaderInputs.setProps({ herdAnim: { time: decorSeconds(100_000), shadowDir: [sun.east, sun.north], shadow: sun.strength } });
    super.draw(params);
  }
}
