// A word over each passing wild herd (`?wild=1`), going along with it: what it is, and that it is imagined.
import { useEffect, useState } from 'react';
import { WebMercatorViewport } from '@deck.gl/core';
import { Icon } from '@/components/ui/Icon';
import { drawnGroundZ } from '@/lib/demTiles';
import { animClock } from '@/lib/gait';
import { clamp } from '@/lib/math';
import { GROW_MAX, memberAt, type WildHerd } from '@/lib/wildHerds';
import { FIGURE_MIN_PX, SHOULDERS_M } from '../layers/PeopleLayer';
import { TAG_CORNER_PX, TAG_FONT_PX, TAG_PAD_PX, TAG_WEIGHT } from '../layers/labelStyle';
import type { ViewContext } from '../hooks/viewContext';

/** How often the words follow the herd: it walks about 1.4 m/s, a few pixels a second. */
const UPDATE_MS = 200;
/** The words stand this far above the herd's middle animal, pixels. */
const LIFT_PX = 26;

export default function WildHerdLabels({ herds, ctx }: { herds: readonly WildHerd[]; ctx: ViewContext }) {
  const [, setFrame] = useState(0);
  useEffect(() => {
    if (!herds.length) return;
    const timer = setInterval(() => setFrame((f) => f + 1), UPDATE_MS);
    return () => clearInterval(timer);
  }, [herds.length]);
  const { camera, size } = ctx;
  if (!herds.length || !size) return null;
  const { longitude, latitude, zoom, pitch = 0, bearing = 0, position } = camera;
  const viewport = new WebMercatorViewport({ longitude, latitude, zoom, pitch, bearing, ...size, ...(position ? { position } : {}) });
  // As the shader enlarges them (layers/WildHerdLayer.ts).
  const grow = clamp(FIGURE_MIN_PX / (SHOULDERS_M * viewport.distanceScales.unitsPerMeter[2] * viewport.scale), 1, GROW_MAX);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" data-testid="wild-herd-labels">
      {herds.map((herd) => {
        const middle = herd.members[Math.floor(herd.members.length / 2)];
        const z = ctx.onGround ? drawnGroundZ(herd.route.lon, herd.route.lat) : 0;
        const [x, y] = viewport.project([...memberAt(herd, middle, animClock(), grow), z]);
        if (x < 0 || y < 0 || x > size.width || y > size.height) return null;
        return (
          <div
            key={herd.key}
            data-testid="wild-herd-label"
            style={{
              position: 'absolute', left: 0, top: 0, whiteSpace: 'nowrap', borderRadius: TAG_CORNER_PX,
              font: `${TAG_WEIGHT} ${TAG_FONT_PX}px/1.25 var(--ov-font)`, padding: `${TAG_PAD_PX[1]}px ${TAG_PAD_PX[0]}px`,
              color: 'var(--ov-text)', background: 'rgba(14, 15, 19, 0.72)',
              transform: `translate3d(${x}px, ${y - LIFT_PX}px, 0) translate(-50%, -100%)`,
            }}
          >
            <Icon name="wild-herd" /> {herd.animal.name} <span style={{ fontWeight: 400, opacity: 0.7 }}>imagined</span>
          </div>
        );
      })}
    </div>
  );
}
