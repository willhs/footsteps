'use client';

import { useEffect, useState } from 'react';
import { once } from '@/lib/loadOnce';

/** /ground/index.json, written by footstep-generator/ground_images.py next to the pictures. */
export type GroundIndex = {
  /** Bump when pictures are regenerated: Cloudflare caches /ground for a day. */
  version: number;
  scenes: string[];
};

/** One small request per page, and only once the card is first used; null when there are no pictures (404). Any other
 * failure rejects, and the next ask tries again. */
export const loadGroundIndex = once(async (): Promise<GroundIndex | null> => {
  const response = await fetch('/ground/index.json');
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`ground index: HTTP ${response.status}`);
  return (await response.json()) as GroundIndex;
});

export default function useGroundIndex(active: boolean): GroundIndex | null {
  const [index, setIndex] = useState<GroundIndex | null>(null);
  useEffect(() => {
    if (!active) return;
    let live = true;
    loadGroundIndex()
      .then((i) => live && setIndex(i))
      .catch((error) => console.warn('[ground] no pictures yet', error));
    return () => {
      live = false;
    };
  }, [active]);
  return index;
}
