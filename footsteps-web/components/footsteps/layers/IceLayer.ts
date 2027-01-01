// One patch of a dated ice sheet over the flat Earth: white ice with a thin blue-grey rim. The picture holds how much of each
// 2.5′ pixel's surroundings are ice (lib/iceSheets.ts `iceCoverPixels`), and the margin is drawn here, where that is one half: a
// smooth line at any zoom, its rim the same width on screen, where the mask's own pixels gave a thick staircase from zoom 5.
import type { DefaultProps, Layer } from '@deck.gl/core';
import type { BitmapLayerProps } from '@deck.gl/layers';
import ViewBitmapLayer from './ViewBitmapLayer';
import { ICE_EDGE, ICE_FILL, ICE_MARGIN_SHARE } from '@/lib/iceSheets';

/** The rim's width on screen, pixels; far out it is never wider than RIM_MAX_TEXELS of the mask, so small sheets stay white. */
const RIM_PX = 2;
const RIM_MAX_TEXELS = 2;

const glslColour = (rgba: readonly number[]) => `vec4(${rgba.map((v) => (v / 255).toFixed(4)).join(', ')})`;

export default class IceLayer extends ViewBitmapLayer {
  static layerName = 'IceLayer';
  static defaultProps: DefaultProps<BitmapLayerProps> = {
    textureParameters: { minFilter: 'linear', magFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' },
  };

  getShaders(this: Layer<object> & this) {
    const shaders = super.getShaders();
    return {
      ...shaders,
      inject: {
        ...shaders.inject,
        'fs:#main-end': `
          float cover = bitmapColor.r - ${ICE_MARGIN_SHARE.toFixed(4)};
          // Screen pixels inside the margin: the cover's height over its slope.
          float inside = cover / max(length(vec2(dFdx(bitmapColor.r), dFdy(bitmapColor.r))), 1e-5);
          vec2 texel = uv * vec2(textureSize(bitmapTexture, 0));
          float texelPx = 1.0 / max(length(vec2(dFdx(texel.x), dFdy(texel.y))), 1e-5);
          float rim = min(${RIM_PX.toFixed(1)}, ${RIM_MAX_TEXELS.toFixed(1)} * texelPx);
          vec4 ice = mix(${glslColour(ICE_EDGE)}, ${glslColour(ICE_FILL)}, smoothstep(rim - 0.5, rim + 0.5, inside));
          fragColor = vec4(ice.rgb, ice.a * smoothstep(-0.5, 0.5, inside) * layer.opacity);
          DECKGL_FILTER_COLOR(fragColor, geometry);
        `,
      },
    };
  }
}
