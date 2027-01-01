'use client';

import { flags } from '@/lib/flags';

import { useEffect, useState } from 'react';
import { dataUrl } from '@/lib/dataFiles';
import { type FoodData } from '@/lib/food';
import { once } from '@/lib/loadOnce';

const loadFood = once(async (): Promise<FoodData> => {
  const response = await fetch(dataUrl('food', 'table'));
  if (!response.ok) throw new Error(`food: HTTP ${response.status}`);
  return response.json();
});

/** Only fetch after the first hover (or when the close-up's fields need it), unless ?food=0. Shared for the page lifetime. */
export default function useFood(hovering: boolean, always = false): FoodData | null {
  const [data, setData] = useState<FoodData | null>(null);
  const enabled = always || (typeof window !== 'undefined' && flags().enabled('food'));
  useEffect(() => {
    if (!enabled || !hovering) return;
    let live = true;
    loadFood().then((value) => { if (live) setData(value); }).catch((error) => console.warn('[food]', error));
    return () => { live = false; };
  }, [enabled, hovering]);
  return enabled ? data : null;
}
