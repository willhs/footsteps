'use client';

import { flags } from '@/lib/flags';

import { useEffect, useState } from 'react';
import { dataUrl } from '@/lib/dataFiles';
import { type ExpansionData } from '@/lib/languageExpansions';

let pending: Promise<ExpansionData> | null = null;

/** The one fetch of the table, shared by the hover card and imagined names (hooks/useNameBook.ts). */
export function loadExpansions(): Promise<ExpansionData> {
  if (!pending) pending = fetch(dataUrl('languageExpansions', 'table')).then((response) => {
    if (!response.ok) throw new Error(`language expansions: HTTP ${response.status}`);
    return response.json() as Promise<ExpansionData>;
  }).catch((error) => { pending = null; throw error; });
  return pending;
}

/** The cited expansions table (~7 KB), fetched once after the first hover with ?langs=deep. Null without the flag. */
export default function useLanguageExpansions(hovering: boolean): ExpansionData | null {
  const [data, setData] = useState<ExpansionData | null>(null);
  const enabled = typeof window !== 'undefined' && flags().enabled('langs');
  useEffect(() => {
    if (!enabled || !hovering) return;
    let live = true;
    loadExpansions().then((value) => { if (live) setData(value); }).catch((error) => console.warn('[langs]', error));
    return () => { live = false; };
  }, [enabled, hovering]);
  return enabled ? data : null;
}
