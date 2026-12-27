import { CLOSE_UP_STEPS, moved, stepAt, type CloseUpMove, type CloseUpStep } from './closeUpSteps';

const STEPS: CloseUpStep[] = ['flat', 'fetching', 'building', 'covered'];
const MOVES: CloseUpMove[] = ['open', 'leave', 'code', 'cover', 'gap'];

// Every step against every move, said outright: a move that is not wanted somewhere is as much a part of the rules as one that is.
it.each<[CloseUpStep, ...CloseUpStep[]]>([
  //            open        leave   code        cover      gap
  ['flat', 'fetching', 'flat', 'flat', 'flat', 'flat'],
  ['fetching', 'fetching', 'flat', 'building', 'fetching', 'fetching'],
  ['building', 'building', 'flat', 'building', 'covered', 'building'],
  ['covered', 'covered', 'flat', 'covered', 'covered', 'building'],
])('from %s', (step, ...ends) => {
  expect(MOVES.map((move) => moved(step, move))).toEqual(ends);
});

/** Plays a visit: `in` and `out` are renders with the code there (or, `in...`, not yet), the rest are the ground's reports. */
function play(...events: ('in' | 'in...' | 'out' | 'cover' | 'gap')[]): CloseUpStep[] {
  let step: CloseUpStep = 'flat';
  return events.map((event) => {
    if (event === 'cover' || event === 'gap') step = moved(step, event);
    else step = stepAt(step, { wanted: event !== 'out', code: event !== 'in...' });
    return step;
  });
}

it('goes in and back out, waiting for the code only the first time', () => {
  expect(play('in...', 'in', 'cover', 'out', 'in', 'cover', 'out')).toEqual(['fetching', 'building', 'covered', 'flat', 'building', 'covered', 'flat']);
});

it('a report that comes after leaving changes nothing', () => {
  expect(play('in', 'out', 'cover', 'gap')).toEqual(['building', 'flat', 'flat', 'flat']);
  expect(play('in...', 'cover', 'out')).toEqual(['fetching', 'fetching', 'flat']);
});

it('fast back and forth never leaves the flat map reduced on the way in, and ends where the last move points', () => {
  const visits = Array.from({ length: 10 }, () => ['in', 'cover', 'out', 'in', 'out'] as const).flat();
  const steps = play(...visits, 'in');
  expect(steps.slice(-6)).toEqual(['building', 'covered', 'flat', 'building', 'flat', 'building']);
  steps.forEach((step, i) => {
    if (CLOSE_UP_STEPS[step].flatMap === 'backdrop') expect(visits[i]).toBe('cover');
  });
});

it('a tile that fails keeps, or brings back, the whole flat map until the view is covered', () => {
  const looks = play('in', 'gap', 'cover', 'gap', 'cover').map((step) => CLOSE_UP_STEPS[step].flatMap);
  expect(looks).toEqual(['under', 'under', 'backdrop', 'under', 'backdrop']);
});

it('the flat map is only reduced with the 3D ground there to stand in for it', () => {
  expect(STEPS.filter((s) => CLOSE_UP_STEPS[s].flatMap === 'backdrop' && !CLOSE_UP_STEPS[s].scene)).toEqual([]);
  expect(STEPS.map((s) => [CLOSE_UP_STEPS[s].scene, CLOSE_UP_STEPS[s].flatMap])).toEqual([[false, 'whole'], [false, 'under'], [true, 'under'], [true, 'backdrop']]);
});
