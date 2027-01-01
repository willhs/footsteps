// How a map label is drawn, shared by the maths that fits labels (personTags.ts, mapLabels.ts) and the drawing
// (overlays/MapLabels.tsx).

/** Text size in pixels. */
export const TAG_FONT_PX = 13;
/** The dark pill behind each label, pixels: padding [x, y] and corner radius. Bare text, even outlined, was lost on the busy close-up ground. */
export const TAG_PAD_PX: [number, number] = [5, 2];
export const TAG_CORNER_PX = 4;
export const TAG_WEIGHT = 600;
