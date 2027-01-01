// Code that only some visits need (the close-up 3D, opt-in features) loads on first use instead of with the page
// (docs/ops/first-load.md). One `Lazy` per dynamic import, at module level, so every caller shares one download.
//
//   const CLOSE3D = lazy(() => import('../layers/Close3DLayer'));
//   const mod = useLazy(CLOSE3D, close3d);     // null until wanted and loaded; then the module, for good
//   if (mod) layers.push(new mod.default({...}));
import { useEffect, useState } from 'react';
import { afterFirstView } from './firstLoadMarks';
import { once } from './loadOnce';

export type Lazy<T> = {
  /** Starts the download once; later calls share it. */
  load: () => Promise<T>;
  /** The module if it has loaded, else null. */
  current: () => T | null;
};

export function lazy<T>(importer: () => Promise<T>): Lazy<T> {
  let value: T | null = null;
  return {
    // A failed chunk (offline, a deploy in between) can be tried again.
    load: once(async () => (value = await importer())),
    current: () => value,
  };
}

/** The module once `wanted` has been true and it has loaded; null before. Never goes back to null. */
export function useLazy<T>(mod: Lazy<T>, wanted: boolean): T | null {
  const [value, setValue] = useState<T | null>(mod.current);
  useEffect(() => {
    if (!wanted || value) return;
    let live = true;
    mod
      .load()
      .then((m) => live && setValue(() => m))
      .catch((error) => console.warn('[lazy] failed to load a chunk', error));
    return () => {
      live = false;
    };
  }, [mod, wanted, value]);
  return value;
}

/** Runs `cb` when the main thread is idle, within 3 s (soon, in a browser that cannot tell: Safari). Returns the callback's handle. */
export function whenIdle(cb: () => void): number {
  return typeof window.requestIdleCallback === 'function' ? window.requestIdleCallback(cb, { timeout: 3000 }) : window.setTimeout(cb, 200);
}

/**
 * Loads `mod` in the background once the first view is on screen (`afterFirstView`) and the main thread is idle, so a later
 * zoom or click does not wait for it. Returns a cancel function (for an effect's cleanup).
 */
export function prefetchAfterFirstView(mod: Lazy<unknown>): () => void {
  let live = true;
  let idle = 0;
  void afterFirstView().then(() => {
    if (live) idle = whenIdle(() => void mod.load().catch(() => {}));
  });
  return () => {
    live = false;
    if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idle);
    else window.clearTimeout(idle);
  };
}
