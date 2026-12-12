import type { WrittenName } from './scripts';

const [LOW_BOX, LOW_OTHER, HIGH_OTHER, HIGH_BOX] = [0x378, 0x379, 0x3fffc, 0x3fffd].map((code) => String.fromCodePoint(code));

/** A canvas where each character has a width and a picture; anything not listed draws as one box. `own` glyphs exist
 * only while a script's font is in the stack. */
function fakeContext(glyphs: Record<string, { width: number; ink: number }>, own: Record<string, number> = {}) {
  let drawn = 0;
  const glyph = (char: string) => glyphs[char] ?? { width: 10, ink: 1 };
  const context = {
    font: '',
    measureText: (char: string) => ({ width: glyph(char).width }),
    clearRect: () => {},
    fillText: (char: string) => {
      drawn = (context.font.includes('Footsteps') && own[char]) || glyph(char).ink;
    },
    getImageData: () => ({ data: new Uint8ClampedArray([drawn]) }),
  };
  return context as unknown as CanvasRenderingContext2D;
}

const faces: { family: string; source: string }[] = [];
let fontFails = false;
class FakeFontFace {
  constructor(family: string, source: string) {
    faces.push({ family, source });
  }
  load() {
    return fontFails ? Promise.reject(new Error('404')) : Promise.resolve(this);
  }
}

/** A fresh module each time: it remembers which fonts it has asked for. */
function setUp(glyphs: Record<string, { width: number; ink: number }>) {
  jest.resetModules();
  faces.length = 0;
  fontFails = false;
  Object.assign(globalThis, { FontFace: FakeFontFace });
  Object.defineProperty(document, 'fonts', { value: { add: () => {} }, configurable: true });
  jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fakeContext(glyphs) as never);
  return jest.requireActual<typeof import('./scriptFonts')>('./scriptFonts');
}

const runic = (inScript: string | null): WrittenName => ({ romanised: 'Ek', script: 'Runr', why: null, inScript });

afterEach(() => jest.restoreAllMocks());

describe('canRender: the width test', () => {
  const { canRender } = jest.requireActual<typeof import('./scriptFonts')>('./scriptFonts');

  describe('where every missing character gets the same box', () => {
    const context = fakeContext({ a: { width: 7, ink: 2 }, 卡: { width: 10, ink: 3 } });

    it('passes a sign whose width differs from the box', () => expect(canRender('a a', 'Hani', context)).toBe(true));
    it('passes a sign as wide as the box that looks different', () => expect(canRender('卡', 'Hani', context)).toBe(true));
    it('fails a sign drawn as the box', () => expect(canRender('aᚠ', 'Runr', context)).toBe(false));
  });

  describe('where each box names its code point, wider above U+FFFF (Firefox)', () => {
    const context = fakeContext(
      {
        [LOW_BOX]: { width: 14, ink: 1 },
        [LOW_OTHER]: { width: 14, ink: 2 },
        ᚠ: { width: 14, ink: 3 },
        ᚢ: { width: 14, ink: 8 },
        [HIGH_BOX]: { width: 17, ink: 4 },
        [HIGH_OTHER]: { width: 17, ink: 5 },
        '𒀀': { width: 17, ink: 6 },
        '𒁹': { width: 12, ink: 7 },
      },
      { ᚢ: 9 },
    );

    it('fails a box as wide as the box of its range', () => {
      expect(canRender('ᚠ', 'Runr', context)).toBe(false);
      expect(canRender('𒀀', 'Xsux', context)).toBe(false);
    });
    it('passes a sign of another width', () => expect(canRender('𒁹', 'Xsux', context)).toBe(true));
    it('passes a sign as wide as the box that only the script font draws', () => {
      expect(canRender('ᚢ', 'Runr', context)).toBe(true);
    });
  });
});

describe('loadScriptForm', () => {
  const signs = { ᛖ: { width: 7, ink: 2 }, ᚲ: { width: 6, ink: 3 } };

  it('gives the script line once its font is in, fetching it once', async () => {
    const { loadScriptForm, scriptFontStack } = setUp(signs);
    expect(faces).toEqual([]);
    await expect(Promise.all([loadScriptForm(runic('ᛖᚲ')), loadScriptForm(runic('ᚲᛖ'))])).resolves.toEqual(['ᛖᚲ', 'ᚲᛖ']);
    expect(faces).toEqual([{ family: 'Footsteps Runr', source: "url(/fonts/scripts/Runr.woff2) format('woff2')" }]);
    expect(scriptFontStack('Runr')).toBe('"Footsteps Runr", sans-serif');
  });

  it('falls back to the romanised name when the browser draws boxes', async () => {
    const { loadScriptForm } = setUp({});
    fontFails = true;
    await expect(loadScriptForm(runic('ᛖᚲ'))).resolves.toBeNull();
  });

  it('uses a system font that has the signs even if the web font fails', async () => {
    const { loadScriptForm } = setUp(signs);
    fontFails = true;
    await expect(loadScriptForm(runic('ᛖᚲ'))).resolves.toBe('ᛖᚲ');
  });

  it('fetches nothing when there is no script line', async () => {
    const { loadScriptForm } = setUp(signs);
    await expect(loadScriptForm(runic(null))).resolves.toBeNull();
    await expect(loadScriptForm({ romanised: 'Sithe', script: null, why: null, inScript: null })).resolves.toBeNull();
    expect(faces).toEqual([]);
  });
});
