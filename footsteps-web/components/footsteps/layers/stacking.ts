// How a map layer sits against the ground: what it hides, and what may hide it. The one place depth is set (ESLint refuses it
// elsewhere, .eslintrc.json). Each layer used to type its own settings, and picked ones that let the ground cover the fields
// (d5a34efa) or other kinds of human (2cfa8eeb). Pick by what the layer is; a new way to sit gets a name here.
//
// deck.gl pulls each layer further forward the later it is in the list ([0, -layerIndex * 100]), and a layer's own `depthBias` replaces
// that (luma.gl). So whatever has a `depthBias` counts on the ground having no offset at all: `THE_GROUND`.

/** Lies flat on what is drawn before it: a picture or wash over the Earth. Hides nothing after it. */
export const LAID_FLAT = { depthWriteEnabled: false, depthCompare: 'less-equal' } as const;

/** Solid, in its place in the scene: it hides what is behind it. Trees, dwellings, rivers, and the flat Earth itself. */
export const SOLID = { depthWriteEnabled: true, depthCompare: 'less-equal' } as const;

/** The 3D ground: props, not only `parameters`. Solid, and never pulled forward over what lies on it, however long the layer list. */
export const THE_GROUND = { getPolygonOffset: (): [number, number] => [0, 0], parameters: SOLID };

/** Solid shapes draped on the ground (fields, paths), pulled a little towards the camera so the ground does not cut through them. */
export const DRAPED = { ...SOLID, depthBias: -2, depthBiasSlopeScale: -2 } as const;

/** Shadows on the ground: tested against it, hide nothing, and pulled forward further than what is draped, which they fall on. */
export const SHADOW = { ...LAID_FLAT, depthBias: -4, depthBiasSlopeScale: -4 } as const;

/** Never hidden by the ground, whatever its relief: people, animals, smoke, ice, marks. Hides nothing after it. */
export const OVER_ALL = { depthWriteEnabled: false, depthCompare: 'always' } as const;

/** As OVER_ALL, but it hides what is drawn after it at its own height: the `?coast=1` line. */
export const OVER_ALL_SOLID = { depthCompare: 'always' } as const;

/** The old way to ask for no depth test. It does NOT keep a layer above the close-up's relief (that hid other kinds of human until
 * 2cfa8eeb): use OVER_ALL for that. Kept as it was for the far-out looks, which have no relief to hide behind. */
export const OLD_NO_DEPTH = { depthTest: false } as const;

/** Adds its light to whatever is under it, instead of covering it: fires, glows. How it mixes, not how it sits.
 * NOT IN EFFECT (found 2026-12-27): luma.gl 9.1 ignores the factors unless `blendColorOperation` is set too, so these layers draw with
 * deck.gl's plain alpha blending, and every look was tuned with that. Setting it would brighten all of them. */
export const ADDS_LIGHT = {
  blend: true,
  blendColorSrcFactor: 'src-alpha',
  blendColorDstFactor: 'one',
  blendAlphaSrcFactor: 'one',
  blendAlphaDstFactor: 'one',
} as const;

/** The people far out: fires, group marks and city glows. Over the close-up's relief, add OVER_ALL. */
export const GLOWING = { ...OLD_NO_DEPTH, ...ADDS_LIGHT } as const;

/** Marks that cover the ground a little as well as light it: plain alpha blending, deck.gl's default. Group marks and named cities
 * (MorphScatterplotLayer.ts works out the colour and the cover). */
export const COVERING = OLD_NO_DEPTH;
