import { FIRST_GROUPS, FIRST_PEOPLE, FIRST_VIEW_WAIT_MS, afterFirstView, markOnce, opensOnFirstGroups } from './firstLoadMarks';

describe('afterFirstView', () => {
  beforeAll(() => {
    jest.useFakeTimers();
    performance.mark ??= (() => {}) as unknown as typeof performance.mark;
  });
  afterAll(() => jest.useRealTimers());

  /** Whether work waiting on the first view has started, once `ms` more have passed. */
  const waiter = () => {
    const state = { started: false };
    void afterFirstView().then(() => (state.started = true));
    return async (ms: number) => {
      await jest.advanceTimersByTimeAsync(ms);
      return state.started;
    };
  };

  // One page load: each mark is set once, so the order of these matters.
  it('gives up waiting after a while when nothing is ever drawn', async () => {
    const started = waiter();
    expect(await started(FIRST_VIEW_WAIT_MS - 1)).toBe(false);
    expect(await started(1)).toBe(true);
  });

  it('for a link that opens on the groups, waits for them and not for the people before them', async () => {
    opensOnFirstGroups();
    const started = waiter();
    markOnce(FIRST_PEOPLE);
    expect(await started(0)).toBe(false);
    markOnce(FIRST_GROUPS);
    expect(await started(0)).toBe(true);
  });
});
