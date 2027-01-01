// The 3D person (`?avatar=3d`) loads on first use, never with the page (lib/lazyModule.ts, docs/ops/first-load.md).
// One Lazy for the cards and the prefetch after the first view (CardColumn.tsx), so they share one download.
import { lazy } from '@/lib/lazyModule';

export const AVATAR_3D = lazy(() => import('./Avatar3D'));
