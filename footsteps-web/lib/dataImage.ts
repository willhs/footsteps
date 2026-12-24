// Images that carry numbers (people levels, land-use shares, heights, masks) must reach the code byte for byte, so the
// decode options live here and nowhere else (lib/dataImage.test.ts). Pictures meant to be looked at do not need them.
// The terrain layers that hand the options to deck.gl's own loader are the one exception.

export type Pixels = { width: number; height: number; data: Uint8ClampedArray };

/** A blob as a bitmap with its stored values: no colour-space conversion, alpha not premultiplied. */
export function dataBitmap(blob: Blob): Promise<ImageBitmap> {
  return createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
}

/** Fetch an image as a data bitmap. `what` names it in the error. The caller closes the bitmap. */
export async function fetchDataBitmap(url: string, what: string, signal?: AbortSignal): Promise<ImageBitmap> {
  const response = await (signal ? fetch(url, { signal }) : fetch(url));
  if (!response.ok) throw new Error(`${what}: HTTP ${response.status} (${url})`);
  return dataBitmap(await response.blob());
}

/** The RGBA bytes of a data bitmap, which is closed. */
export function bitmapPixels(bitmap: ImageBitmap): Pixels {
  const { width, height } = bitmap;
  try {
    const ctx = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Reading an image needs a 2D canvas');
    ctx.drawImage(bitmap, 0, 0);
    return { width, height, data: ctx.getImageData(0, 0, width, height).data };
  } finally {
    bitmap.close();
  }
}

/** Fetch an image and read its RGBA bytes. */
export async function readDataImage(url: string, what: string, signal?: AbortSignal): Promise<Pixels> {
  return bitmapPixels(await fetchDataBitmap(url, what, signal));
}
