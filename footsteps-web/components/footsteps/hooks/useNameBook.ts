import { useEffect, useState, useSyncExternalStore } from 'react';
import { lazy } from '@/lib/lazyModule';
import type { NameSounds } from '@/lib/names';
import type { NameBook } from '@/lib/nameBook';
import { loadExpansions } from './useLanguageExpansions';

const CHUNK = lazy(() => import('@/lib/nameBook'));
let pending: Promise<NameBook> | null = null;

/** The name library, its sound data (~100 KB compressed) and the expansions table, once. A failed load is tried again. */
function loadNameBook(): Promise<NameBook> {
  if (!pending) {
    pending = Promise.all([
      CHUNK.load(),
      fetch('/names/sounds.json').then((response) => {
        if (!response.ok) throw new Error(`names: HTTP ${response.status}`);
        return response.json() as Promise<NameSounds>;
      }),
      loadExpansions(),
    ])
      .then(([{ NameBook }, sounds, expansions]) => new NameBook({ sounds, expansions }))
      .catch((error) => {
        pending = null;
        throw error;
      });
  }
  return pending;
}

/** The name book once `wanted` has been true and it has loaded; null before, and when names are not wanted. */
export default function useNameBook(wanted: boolean): NameBook | null {
  const [book, setBook] = useState<NameBook | null>(null);
  useEffect(() => {
    if (!wanted || book) return;
    let live = true;
    loadNameBook()
      .then((b) => live && setBook(b))
      .catch((error) => console.warn('[names] failed to load', error));
    return () => {
      live = false;
    };
  }, [wanted, book]);
  return wanted ? book : null;
}

const never = () => () => {};
const zero = () => 0;

/** Re-renders the caller when a script form settles; the number is for memo dependencies. */
export function useNameVersion(book: NameBook | null): number {
  return useSyncExternalStore(book?.subscribe ?? never, book?.version ?? zero, zero);
}
