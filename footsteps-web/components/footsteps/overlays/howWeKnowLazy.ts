// "How we know this" (HowWeKnow.tsx) and the sources behind it load once the first view is up, not with the page (lib/lazyModule.ts).
import { lazy } from '@/lib/lazyModule';

export const HOW_WE_KNOW = lazy(() => import('./HowWeKnow'));
