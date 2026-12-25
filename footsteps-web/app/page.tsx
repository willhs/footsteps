'use client';

import { flags } from '@/lib/flags';

import { useEffect, useState } from 'react';
import { bracket, clampTime, drawnYears } from '@/lib/time';
import { afterFirstView, firstViewAlsoNeeds, opensOnFirstGroups } from '@/lib/firstLoadMarks';
import { opensOnGroups, preloadsArrived } from '@/lib/firstLoadPreload';
import { GROUPS_BUILD_ZOOM, ZOOM } from '@/components/footsteps/hooks/peopleView';
import { DEFAULT_TIME } from '@/lib/constants';
import { holdBuilds, holdGroups, loadGrid, loadGridData, loadGridOnly } from '@/components/footsteps/hooks/gridLoader';
import FootstepsViz from '@/components/footsteps/FootstepsViz';
import TimeBar from '@/components/ui/TimeBar';
import TouchTitles from '@/components/ui/TouchTitles';
import dynamic from 'next/dynamic';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';

// `?bar=old` only (the previous navigator, kept for comparison): its code loads with the flag.
const TimeNavigator = dynamic(() => import('@/components/ui/TimeNavigator'), { ssr: false });

// Start the grid worker on the opening years as soon as this script runs, not after React mounts (docs/ops/first-load.md):
// the far-out firelight draws from exactly these (usePresenceLayers), and the requests join the head's preloads. Far out the
// whole-year builds, with the settlement model's files (3.8 MB), wait until that firelight is on screen.
function warmOpeningYears() {
  const params = flags();
  const asked = Number(params.value('year') ?? NaN);
  const pair = bracket(Number.isFinite(asked) ? clampTime(asked) : DEFAULT_TIME);
  const groups = opensOnGroups(params, GROUPS_BUILD_ZOOM);
  if (opensOnGroups(params, ZOOM.unitsIn)) opensOnFirstGroups(); // closer than where they are built: where they are drawn
  const drawn = drawnYears(pair);
  // Close in, the years that show come first and their fires stand for the people until the groups are placed; then the
  // view's groups, and only then the whole map's, so the world's settlement files do not share the line with the view's tiles.
  if (groups) {
    holdGroups(Promise.race([preloadsArrived(), Promise.all(drawn.map(loadGridOnly))]));
    holdBuilds(afterFirstView(), 'view');
  } else if (params.value('mode') !== 'grid') holdBuilds(afterFirstView()); // grid mode draws its dots from the builds
  for (const year of drawn) loadGridData(year).catch(() => {}); // the hooks report failures when they ask again
  // The groups morph between the two years: the one that does not show is asked for whole, so it waits with the rest.
  if (groups) for (const year of [pair.y0, pair.y1]) if (!drawn.includes(year)) loadGrid(year).catch(() => {});
  // The panel counts the whole map's groups, so neighbour years and the like wait for that too (afterFirstView).
  if (opensOnGroups(params, ZOOM.unitsIn)) firstViewAlsoNeeds(Promise.all([pair.y0, pair.y1].map(loadGrid)));
}
if (typeof window !== 'undefined') warmOpeningYears();

export default function Home() {
  const [time, setTime] = useState(DEFAULT_TIME);
  // The map mounts once the URL's year is read: mounted at DEFAULT_TIME first, a `?year=` link decoded the default years in the
  // worker too (settlement model and all) and its own years waited behind them.
  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState<[number, number] | null>(null);
  // ?bar=old shows the previous two-strip navigator for comparison (remove after one round).
  const [oldBar, setOldBar] = useState(false);
  // ?year=-6000 opens at that year (deep links, screenshots).
  useEffect(() => {
    const params = flags();
    const y = Number(params.value('year') ?? NaN);
    if (Number.isFinite(y)) setTime(clampTime(y));
    setStarted(true);
    setOldBar(params.value('bar') === 'old');
  }, []);

  const Bar = oldBar ? TimeNavigator : TimeBar;
  return (
    // data-loading: the time bar's loading flag as an attribute, for the visual regression run to wait on (docs/ops/visual-regression.md).
    <main className="relative w-full h-full overflow-hidden bg-black" data-loading={loading ? 'true' : 'false'}>
      <ErrorBoundary>
        {started && <FootstepsViz time={time} onLoadingChange={setLoading} />}
      </ErrorBoundary>
      <Bar time={time} onChange={setTime} loading={loading} />
      <TouchTitles />
    </main>
  );
}
