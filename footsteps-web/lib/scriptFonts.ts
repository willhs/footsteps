// The web font for a script, fetched only when a name in it is about to be shown, and the check that this browser really
// draws it (docs/ops/name-scripts.md). The subsets in public/fonts/scripts/ come from footstep-generator/script_glyphs.py.
import type { ScriptCode, WrittenName } from './scripts';

export const scriptFontFamily = (script: ScriptCode) => `Footsteps ${script}`;
/** The CSS font-family list to draw a script line with. */
export const scriptFontStack = (script: ScriptCode) => `"${scriptFontFamily(script)}", sans-serif`;
export const scriptFontUrl = (script: ScriptCode) => `/fonts/scripts/${script}.woff2`;

const loads = new Map<ScriptCode, Promise<void>>();

/** Fetches the script's font the first time it is asked for. Never rejects: without the font the system may still have the
 * signs, and `canRender` decides. A failed fetch is not retried until the page is reloaded. */
function loadFont(script: ScriptCode): Promise<void> {
  let load = loads.get(script);
  if (!load) {
    load = Promise.resolve()
      .then(async () => {
        const face = new FontFace(scriptFontFamily(script), `url(${scriptFontUrl(script)}) format('woff2')`);
        document.fonts.add(face);
        await face.load();
      })
      .catch(() => {});
    loads.set(script, load);
  }
  return load;
}

// Code points Unicode has not assigned, so a font draws its "no such glyph" box for them. A pair below U+FFFF and a pair
// above, because a browser may give the two ranges boxes of different widths.
const MISSING_LOW: [string, string] = [String.fromCodePoint(0x378), String.fromCodePoint(0x379)];
const MISSING_HIGH: [string, string] = [String.fromCodePoint(0x3fffc), String.fromCodePoint(0x3fffd)];
const TEST_PX = 32;
const CANVAS_PX = TEST_PX * 3;

function drawing(context: CanvasRenderingContext2D, char: string): Uint8ClampedArray {
  context.clearRect(0, 0, CANVAS_PX, CANVAS_PX);
  context.fillText(char, TEST_PX / 2, TEST_PX * 2);
  return context.getImageData(0, 0, CANVAS_PX, CANVAS_PX).data;
}

const samePixels = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.every((value, i) => value === b[i]);

/** False if any character of `text` comes out as the missing-glyph box in the script's font stack.
 *
 * The width test: a box is as wide as an unassigned code point. Real signs can be that wide too (every Chinese character
 * may be), so a match is confirmed by comparing pixels, against the box where the browser draws one box for every missing
 * character. Firefox writes the code point inside its box, so no two boxes match; there the character is drawn with and
 * without the script's font, and only a difference proves it is not a box (a doubtful one counts as missing). */
export function canRender(text: string, script: ScriptCode, context: CanvasRenderingContext2D): boolean {
  const withFont = `${TEST_PX}px ${scriptFontStack(script)}`;
  context.font = withFont;
  return [...text].every((char) => {
    if (!char.trim()) return true;
    const [box, other] = char.codePointAt(0)! > 0xffff ? MISSING_HIGH : MISSING_LOW;
    if (context.measureText(char).width !== context.measureText(box).width) return true;
    const boxPixels = drawing(context, box);
    const oneBox = samePixels(boxPixels, drawing(context, other));
    const drawn = drawing(context, char);
    if (oneBox) return !samePixels(boxPixels, drawn);
    // Firefox sizes the box from the first font in the list, so the script's font goes second in both drawings.
    const generic = `${TEST_PX}px sans-serif`;
    context.font = generic;
    const without = drawing(context, char);
    context.font = `${generic}, "${scriptFontFamily(script)}"`;
    const added = drawing(context, char);
    context.font = withFont;
    return !samePixels(without, added);
  });
}

let testContext: CanvasRenderingContext2D | null | undefined;
function canvasContext() {
  if (testContext === undefined) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = CANVAS_PX;
    testContext = canvas.getContext('2d', { willReadFrequently: true });
  }
  return testContext;
}

/** The script line to show under or beside a name, once its font is in; null means show the romanised name alone. */
export async function loadScriptForm({ script, inScript }: WrittenName): Promise<string | null> {
  if (!script || !inScript) return null;
  await loadFont(script);
  const context = canvasContext();
  return context && canRender(inScript, script, context) ? inScript : null;
}
