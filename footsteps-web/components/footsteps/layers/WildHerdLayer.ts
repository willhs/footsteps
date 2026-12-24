// A passing wild herd seen from straight above (`?wild=1`, lib/wildHerds.ts): one quad on the ground per animal, drawn in the fragment
// shader from the animal's look, walking its way past the camp in the vertex shader, so a frame does no CPU work.
// The walking is `memberAt` in lib/wildHerds.ts: change both.
import type { DefaultProps } from '@deck.gl/core';
import { ScatterplotLayer, type ScatterplotLayerProps } from '@deck.gl/layers';
import { animClock } from '@/lib/gait';
import { sunShadowNow } from '@/lib/sunShadow';
import { GROW_MAX, ROUTE_FADE_M, ROUTE_HALF_M, WIND_LENGTH_M, WIND_M, type Member, type WildHerd } from '@/lib/wildHerds';
import { FIGURE_MIN_PX, SHOULDERS_M } from './PeopleLayer';

/** The quad reaches this many body lengths from the middle: tusks, antlers and tail lie inside. */
const REACH_LENGTHS = 1.45;

/** One animal as the layer draws it: its herd's middle point, on the ground. */
export type Walker = { herd: WildHerd; member: Member; position: [number, number, number] };

const UNIFORMS = 'uniform wildAnimUniforms { float time; vec2 shadowDir; float shadow; } wildAnim;';
const wildAnim = {
  name: 'wildAnim', vs: UNIFORMS, fs: UNIFORMS,
  uniformTypes: { time: 'f32', shadowDir: 'vec2<f32>', shadow: 'f32' },
} as const;

const VS_DECL = `
in vec4 instanceBody;
in vec4 instanceForm;
in vec4 instanceMarks;
in vec3 instanceWalk;
in vec3 instancePlace;
out vec2 vPos;
out vec2 vCast;
out vec4 vForm;
out vec4 vMarks;
out vec4 vExtra;
out float vShown;
`;

const VS_SIZE = `
  float len = instanceBody.x;
  float mC = project_size(1.0);
  float grow = clamp(${FIGURE_MIN_PX.toFixed(1)} * project_pixel_size(1.0) / (${SHOULDERS_M.toFixed(2)} * mC), 1.0, ${GROW_MAX.toFixed(1)});
  // instanceWalk: the herd's front, bearing, pace. instancePlace: back, side, seed.
  float whole = ${(2 * ROUTE_HALF_M).toFixed(1)};
  float x = instanceWalk.x - instancePlace.x * grow + instanceWalk.z * wildAnim.time + ${ROUTE_HALF_M.toFixed(1)};
  float along = x - whole * floor(x / whole) - ${ROUTE_HALF_M.toFixed(1)};
  float off = instancePlace.y * grow + ${WIND_M.toFixed(1)} * sin(along / ${WIND_LENGTH_M.toFixed(1)});
  vec2 ahead = vec2(cos(instanceWalk.y), sin(instanceWalk.y));
  vec2 left = vec2(-ahead.y, ahead.x);
  vec2 m = ahead * along + left * off;
  vec2 dir = normalize(ahead + left * ${(WIND_M / WIND_LENGTH_M).toFixed(4)} * cos(along / ${WIND_LENGTH_M.toFixed(1)}));
  vec2 side_ = vec2(dir.y, -dir.x);
  vec2 castM = wildAnim.shadowDir * instanceBody.z * 0.6;
  float reachM = ${REACH_LENGTHS.toFixed(2)} * len + 0.5 * length(castM);
  vec2 local = geometry.uv * reachM + 0.5 * castM;
  size.xy = local * grow * mC + project_size(m);
  size.z = 0.0;
  vPos = vec2(dot(local, side_), dot(local, dir)) / len;
  vCast = vec2(dot(castM, side_), dot(castM, dir)) / len;
  vForm = instanceForm;
  vMarks = instanceMarks;
  // Half the width, the head's shade, the step (a stride is about a body length), the head's sway.
  float step_ = (along / (len * grow) + instancePlace.z) * 6.2832;
  vExtra = vec4(0.5 * instanceBody.y / len, instanceBody.w, sin(step_), 0.03 * sin(step_ * 0.5 + instancePlace.z * 40.0));
  vShown = smoothstep(0.0, ${ROUTE_FADE_M.toFixed(1)}, ${ROUTE_HALF_M.toFixed(1)} - abs(along));
`;

const FS_DECL = `
in vec2 vPos;
in vec2 vCast;
in vec4 vForm;
in vec4 vMarks;
in vec4 vExtra;
in float vShown;
float wildOval(vec2 p, vec2 o, vec2 r) { return length((p - o) / r); }
float wildStroke(vec2 p, vec2 a, vec2 b) {
  vec2 d = b - a;
  return length(p - a - d * clamp(dot(p - a, d) / max(dot(d, d), 1e-6), 0.0, 1.0));
}
`;

// In body lengths, y the way it walks. vForm: neck, head size, tail, hump. vMarks: horns, antlers, tusks, stripes.
const FS_COLOR = `
  vec2 p = vPos;
  vec2 q = vec2(abs(p.x), p.y); // the animal is the same both sides
  vec3 coat = color.rgb;
  vec3 bone = vec3(0.76, 0.71, 0.58);
  vec3 c = vec3(0.02, 0.03, 0.02);
  float wide = vExtra.x;
  float headY = 0.46 + vForm.x + vForm.y * 0.5;
  vec2 headAt = vec2(vExtra.w, headY);
  vec2 body = vec2(wide, 0.5);
  float a = (1.0 - smoothstep(0.8, 1.15, wildOval(p, vCast, body))) * 0.45 * wildAnim.shadow;
  float swing = vExtra.z * 0.09 * sign(p.x);
  // Feet just show past the body as it steps.
  if (wildOval(q, vec2(wide * 0.8, 0.3 + swing), vec2(wide * 0.32, 0.1)) < 1.0 || wildOval(q, vec2(wide * 0.8, -0.32 - swing), vec2(wide * 0.32, 0.1)) < 1.0) { c = coat * 0.55; a = 1.0; }
  if (vForm.z > 0.0 && wildStroke(p, vec2(0.0, -0.46), vec2(vExtra.z * 0.03, -0.48 - vForm.z)) < 0.028) { c = coat * 0.5; a = 1.0; }
  // A trunk, and tusks curving out and back in.
  if (vMarks.z > 0.0) {
    if (wildStroke(p, headAt, vec2(vExtra.w * 3.0, headY + vForm.y * 1.35)) < 0.055) { c = coat * 0.8; a = 1.0; }
    vec2 t0 = vec2(vForm.y * 0.3, headY + vForm.y * 0.3);
    vec2 t1 = t0 + vec2(vMarks.z * 0.3, vMarks.z * 0.6);
    vec2 t2 = t0 + vec2(vMarks.z * 0.1, vMarks.z);
    if (wildStroke(q, t0, t1) < 0.028 || wildStroke(q, t1, t2) < 0.02) { c = bone; a = 1.0; }
  }
  if (wildOval(p, vec2(0.0), body) < 1.0) {
    c = coat;
    if (vMarks.w > 0.5 && sin(p.y * 42.0 + q.x * 9.0) > 0.0) c = vec3(0.1, 0.09, 0.09);
    // The back catches the light, the flanks fall away.
    c *= 1.12 - 0.4 * smoothstep(0.35, 1.0, wildOval(p, vec2(0.0), body));
    a = 1.0;
  }
  if (wildStroke(p, vec2(0.0, 0.32), headAt) < wide * 0.44) { c = coat * 0.94; a = 1.0; }
  if (vForm.w > 0.5 && wildOval(p, vec2(0.0, 0.22), vec2(wide * 0.8, 0.22)) < 1.0) { c = coat * 1.14; a = 1.0; }
  if (vMarks.x > 0.0 && (wildStroke(q, vec2(0.0, headY), vec2(vMarks.x * 0.8, headY + 0.01)) < 0.028 || wildStroke(q, vec2(vMarks.x * 0.8, headY + 0.01), vec2(vMarks.x, headY + 0.13)) < 0.022)) { c = bone * 0.8; a = 1.0; }
  if (wildOval(p, headAt, vec2(vForm.y * 0.36, vForm.y * 0.62)) < 1.0) { c = coat * vExtra.y; a = 1.0; }
  if (vMarks.y > 0.0) {
    vec2 b0 = vec2(0.02, headY - 0.04);
    vec2 b1 = vec2(vMarks.y * 0.6, headY - 0.1);
    vec2 b2 = vec2(vMarks.y, headY + 0.08);
    if (wildStroke(q, b0, b1) < 0.022 || wildStroke(q, b1, b2) < 0.022 || wildStroke(q, b1 * vec2(0.75, 1.0), b1 * vec2(0.75, 1.0) + vec2(0.02, 0.15)) < 0.016
        || wildStroke(q, 0.5 * (b1 + b2), 0.5 * (b1 + b2) + vec2(-0.03, 0.14)) < 0.016) { c = bone * 0.72; a = 1.0; }
  }
  // Lit from the upper left, as the trees and people are.
  if (a > 0.99) c *= 1.0 + 0.22 * clamp(dot(p, vec2(-0.6, 0.6)) * 2.0, -1.0, 1.0);
  a *= vShown;
  if (a < 0.01) discard;
  color = vec4(c, a * color.a);
`;

const as = (w: unknown) => w as Walker;
const look = (w: unknown) => as(w).herd.animal.look;

type WildProps = {
  getBody?: (w: unknown) => [number, number, number, number];
  getForm?: (w: unknown) => [number, number, number, number];
  getMarks?: (w: unknown) => [number, number, number, number];
  getWalk?: (w: unknown) => [number, number, number];
  getPlace?: (w: unknown) => [number, number, number];
};

/** `data`: Walker. */
export default class WildHerdLayer extends ScatterplotLayer<unknown, WildProps> {
  static layerName = 'WildHerdLayer';
  static defaultProps = {
    ...ScatterplotLayer.defaultProps,
    billboard: false,
    stroked: false,
    antialiasing: false,
    pickable: false,
    // Over the ground without a depth test, as people are (PeopleLayer.ts).
    parameters: { depthCompare: 'always', depthWriteEnabled: false },
    getPosition: (w: unknown) => as(w).position,
    getFillColor: (w: unknown) => as(w).member.rgb,
    getBody: { type: 'accessor', value: (w: unknown) => [look(w).length * as(w).member.size, look(w).width * as(w).member.size, look(w).height * as(w).member.size, look(w).head] },
    getForm: { type: 'accessor', value: (w: unknown) => [look(w).neck, look(w).headSize, look(w).tail ?? 0, look(w).hump ?? 0] },
    getMarks: { type: 'accessor', value: (w: unknown) => [look(w).horns ?? 0, look(w).antlers ?? 0, look(w).tusks ?? 0, look(w).stripes ?? 0] },
    getWalk: { type: 'accessor', value: (w: unknown) => [as(w).herd.front, as(w).herd.route.bearing, look(w).pace] },
    getPlace: { type: 'accessor', value: (w: unknown) => [as(w).member.back, as(w).member.side, as(w).member.seed] },
  } as DefaultProps<ScatterplotLayerProps<unknown> & WildProps>;

  initializeState() {
    super.initializeState();
    this.getAttributeManager()!.addInstanced({
      instanceBody: { size: 4, accessor: 'getBody' },
      instanceForm: { size: 4, accessor: 'getForm' },
      instanceMarks: { size: 4, accessor: 'getMarks' },
      instanceWalk: { size: 3, accessor: 'getWalk' },
      instancePlace: { size: 3, accessor: 'getPlace' },
    });
  }

  getShaders() {
    const shaders = super.getShaders();
    // The night extension's injections come in `shaders.inject`: keep them, after this layer's own code for each hook.
    const inject: Record<string, string> = { ...(shaders.inject ?? {}) };
    for (const [hook, code] of Object.entries({
      'vs:#decl': VS_DECL, 'vs:DECKGL_FILTER_SIZE': VS_SIZE, 'fs:#decl': FS_DECL, 'fs:DECKGL_FILTER_COLOR': FS_COLOR,
    })) inject[hook] = `${code}\n${inject[hook] ?? ''}`;
    return { ...shaders, modules: [...shaders.modules, wildAnim], inject };
  }

  draw(params: Parameters<ScatterplotLayer['draw']>[0]) {
    const { longitude, latitude } = this.context.viewport as unknown as { longitude: number; latitude: number };
    const sun = sunShadowNow(longitude, latitude);
    this.state.model?.shaderInputs.setProps({ wildAnim: { time: animClock(), shadowDir: [sun.east, sun.north], shadow: sun.strength } });
    super.draw(params);
  }
}
