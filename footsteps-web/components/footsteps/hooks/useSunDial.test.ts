// The sun a link opens is the sun its sender saw, also after panning over the equator or round the world, which move neither
// the sun's day for the sender nor, through the address, for whoever opens it (docs/ops/shared-links.md).
import { act, renderHook } from '@testing-library/react';
import { writeView } from '@/lib/address';
import { flags, resetFlags } from '@/lib/flags';
import { resetSolarClock } from '@/lib/solarClock';
import useSunDial from './useSunDial';

type Centre = { latitude: number; longitude: number };

afterEach(() => {
  resetFlags();
  resetSolarClock();
  window.history.replaceState(null, '', '/');
});

/** A fresh page at an address: the dial's hook, with the view at the address's centre. */
function visit(search: string) {
  resetFlags();
  resetSolarClock();
  window.history.replaceState(null, '', `/${search}`);
  const at = { latitude: Number(flags().value('lat')), longitude: Number(flags().value('lon')) };
  return renderHook((view: Centre) => useSunDial(view), { initialProps: at });
}

/** The address of what the sender sees. */
function linkTo(sun: ReturnType<typeof useSunDial>, { latitude, longitude }: Centre): string {
  const view = { year: -1000, latitude, longitude, zoom: 4, hour: sun.linkHour, sun: sun.linkSun, globe: false };
  return writeView(new URL('https://example.test/'), view).search;
}

/** An hour written to two decimals is within this of the one meant, in ms. */
const ROUNDING_MS = 0.005 * 3_600_000 + 1;

it.each<[string, string, Centre, number | null]>([
  ['south over the equator at dusk', '?lat=20&lon=20&hour=18.25', { latitude: -23.94, longitude: 20 }, null],
  ['north over the equator', '?lat=-30&lon=20&hour=6', { latitude: 45, longitude: 20 }, null],
  ['east past midnight', '?lat=20&lon=20&hour=18.25', { latitude: 20, longitude: 170 }, null],
  ['with the dial turned in the other hemisphere', '?lat=20&lon=20', { latitude: -34, longitude: -150 }, 17.75],
])('opens the sender’s sun after going %s', (_, opened, moved, turned) => {
  const sender = visit(opened);
  sender.rerender(moved);
  if (turned !== null) act(() => sender.result.current.turnDial(turned));
  const sent = sender.result.current;
  const link = linkTo(sent, moved);
  sender.unmount();

  const got = visit(link).result.current;
  expect(Math.abs(got.now.getTime() - sent.now.getTime())).toBeLessThanOrEqual(ROUNDING_MS);
  expect(got.shownPhase).toBe(sent.shownPhase);
  expect(got.linkSun).toBe(sent.linkSun);
});
