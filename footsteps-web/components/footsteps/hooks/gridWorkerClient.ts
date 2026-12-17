import { flags } from '@/lib/flags';
import type { GridOptions } from './gridData';

/** The page's grid options, from its flags. */
export function gridOptions(): GridOptions {
  const f = flags();
  return { settlements: f.enabled('settlements'), sites: f.enabled('sites'), pastWater: f.enabled('pastwater'), spread: f.enabled('spread'), ice: f.enabled('ice') };
}

export function createGridWorker() {
  const worker = new Worker(new URL('./gridWorker.ts', import.meta.url));
  // Configure once before requests; cache keys then remain year-only and isolated.
  worker.postMessage({ options: gridOptions() });
  return worker;
}
