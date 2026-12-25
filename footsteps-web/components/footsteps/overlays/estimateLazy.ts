// The "How we estimate this" panel (`?explain=1`) reads every correction table, so it loads when first opened, never with the page
// (lib/lazyModule.ts, docs/ops/first-load.md).
import { lazy } from '@/lib/lazyModule';

export const ESTIMATE_PANEL = lazy(() => import('./EstimatePanel'));
