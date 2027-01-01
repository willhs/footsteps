// The close-up prototypes' code (docs/ops/close-up-alive.md) loads only when their flags are on, never with the page (lib/lazyModule.ts).
import { lazy } from '@/lib/lazyModule';

export const FOLLOW_DAY = lazy(() => import('./FollowDay'));
export const SOUND_BUTTON = lazy(() => import('./SoundButton'));
