// The 3D person's surfaces (avatarBuild.ts). The meshes carry COLOR_0 = (shade / SHADE_MAX, garment, trim); this turns that
// into the person's skin and cloth colours on the CPU, so there are no textures to fetch, and drops the skin that fitted
// clothes cover.
import { Color, Float32BufferAttribute, MeshStandardMaterial, SRGBColorSpace, type BufferAttribute, type Mesh } from 'three';
import type { Material } from '@/lib/wardrobe/types';

/** The build's shade encoding (footstep-generator/avatar/build.mjs `SHADE_MAX`). */
const SHADE_MAX = 1.5;

export const linear = (css: string) => new Color().setStyle(css, SRGBColorSpace);

/** A stable 0-1 hash per vertex, for the grain of fur and hide. */
const grain = (i: number) => (Math.imul(i ^ 0x9e3779b9, 0x85ebca6b) >>> 0) / 4294967296;
/** How much each material's surface varies vertex to vertex (fur is tufted, silk is even). */
export const GRAIN: Record<Material, number> = { fur: 0.35, hide: 0.12, bark: 0.18, fibre: 0.2, felt: 0.08, linen: 0.04, wool: 0.08, cotton: 0.04, silk: 0 };
/** And how rough it is to the light (silk has a sheen). */
export const ROUGH: Record<Material, number> = { fur: 1, hide: 0.85, bark: 0.95, fibre: 0.95, felt: 1, linen: 0.85, wool: 0.95, cotton: 0.9, silk: 0.45 };

/** Ochre lines across the cheeks and brow, in the bind pose (metres). */
const facePaint = (x: number, y: number, z: number) => {
  if (z < 0.04 || y < 1.62 || y > 1.78) return 0;
  const ax = Math.abs(x);
  const cheeks = ax > 0.028 && ax < 0.075 && (Math.abs(y - 1.668) < 0.006 || Math.abs(y - 1.684) < 0.006) ? 1 : 0;
  const brow = ax < 0.06 && Math.abs(y - 1.748) < 0.005 ? 1 : 0;
  return Math.max(cheeks, brow);
};
const OCHRE = linear('#a8442a');

/** Per-vertex colour for one person: skin, garment or trim by the baked masks, times the baked shading. */
export function paint(mesh: Mesh, base: Color, garment: Color | null, trim: Color | null = null, { grainAmount = 0, face = false } = {}) {
  const geo = mesh.geometry.clone();
  mesh.geometry = geo;
  const src = geo.getAttribute('color') as BufferAttribute | undefined;
  const n = geo.getAttribute('position').count;
  const out = new Float32Array(n * 3);
  const c = new Color();
  for (let i = 0; i < n; i++) {
    const shade = src ? src.getX(i) * SHADE_MAX : 1;
    const g = garment && src ? src.getY(i) : 0;
    // Cloth is flat: the painted muscle shading fades out under the garment.
    const s = shade + (1 - shade) * g * 0.75;
    c.copy(base);
    if (garment && g > 0) c.lerp(garment, g);
    const t = trim && src ? src.getZ(i) : 0;
    if (trim && t > 0) c.lerp(trim, t);
    const k = s * (1 - grainAmount / 2 + grainAmount * grain(i));
    if (face) {
      const pos = geo.getAttribute('position');
      if (facePaint(pos.getX(i), pos.getY(i), pos.getZ(i))) c.lerp(OCHRE, 0.85);
    }
    out[i * 3] = c.r * k;
    out[i * 3 + 1] = c.g * k;
    out[i * 3 + 2] = c.b * k;
  }
  geo.setAttribute('color', new Float32BufferAttribute(out, 3));
}

/** Cover bits of the fitted pieces (build.mjs, pieces.mjs `SHELLS`). */
const COVER_BIT: Record<string, number> = { vest: 1, shortsleeve: 2, longsleeve: 4, trousers: 8, hood: 16 };

/** Hide the body's triangles that a worn fitted piece covers entirely, so skin never pokes through the cloth. */
export function hideCovered(mesh: Mesh, pieces: string[]) {
  const bits = pieces.reduce((a, p) => a | (COVER_BIT[p] ?? 0), 0);
  const cover = mesh.geometry.getAttribute('_cover') as BufferAttribute | undefined;
  const index = mesh.geometry.index;
  if (!bits || !cover || !index) return;
  const keep: number[] = [];
  for (let t = 0; t < index.count; t += 3) {
    const a = index.getX(t);
    const b = index.getX(t + 1);
    const c = index.getX(t + 2);
    if (cover.getX(a) & bits && cover.getX(b) & bits && cover.getX(c) & bits) continue;
    keep.push(a, b, c);
  }
  mesh.geometry.setIndex(keep);
}

/** The eyes keep their baked colours, which are sRGB texture values: make them linear like everything else. */
export function linearizeEyes(mesh: Mesh) {
  const geo = mesh.geometry.clone();
  mesh.geometry = geo;
  const src = geo.getAttribute('color') as BufferAttribute;
  const out = new Float32Array(src.count * 3);
  const c = new Color();
  for (let i = 0; i < src.count; i++) {
    c.setRGB(src.getX(i), src.getY(i), src.getZ(i), SRGBColorSpace);
    out.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new Float32BufferAttribute(out, 3));
}

export const material = (roughness: number) => new MeshStandardMaterial({ vertexColors: true, roughness, metalness: 0 });
