// The two numbers behind a frame-rate reading on a real phone (docs/ops/mobile.md "Read it on a real phone"):
// `?fps=1` shows frames a second and the pixel ratio drawn; `?dpr=` sets that ratio, so one phone can compare two.

/** What deck.gl's `useDevicePixels` takes: `true` draws at the screen's own pixel ratio (deck's default). */
export type PixelRatio = true | number;

/** Below this the canvas rounds to a few pixels or none (a blank map); above it (no phone draws past 3) the graphics memory runs out. */
const PIXEL_RATIO_LIMITS = { min: 0.5, max: 4 } as const;

/** `?dpr=`: a positive number, held to PIXEL_RATIO_LIMITS; anything else keeps the screen's own. */
export function pixelRatioFrom(value: string | null): PixelRatio {
  const ratio = Number(value);
  return Number.isFinite(ratio) && ratio > 0 ? Math.min(PIXEL_RATIO_LIMITS.max, Math.max(PIXEL_RATIO_LIMITS.min, ratio)) : true;
}

/** The readout: frames over the elapsed time, and the canvas as drawn (backing pixels against CSS pixels). */
export function frameReading(frames: number, elapsedMs: number, canvas: { width: number; height: number; clientWidth: number }): string {
  const fps = Math.round((frames * 1000) / elapsedMs);
  const ratio = canvas.clientWidth ? Math.round((canvas.width / canvas.clientWidth) * 100) / 100 : 0;
  return `${fps} fps · ${canvas.width} × ${canvas.height} (${ratio}×)`;
}
