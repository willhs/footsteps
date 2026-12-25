import { act, renderHook } from '@testing-library/react';
import { FLAGS } from './flagRegistry';
import { parseFlags, resetFlags } from './flags';
import { FIRST_RENDER_FLAGS, readPageFlags } from './pageFlags';
import usePageFlags, { liveFlag } from '@/components/footsteps/hooks/usePageFlags';

afterEach(() => {
  resetFlags();
  window.history.replaceState(null, '', '/');
  document.cookie = 'globe-view-mode=; max-age=0; path=/';
});

const registryDefault = (name: string) => FLAGS.find((f) => f.name === name)?.default === 'on';

it('reads every boolean flag at its registry default from a bare address', () => {
  const page = readPageFlags(parseFlags(''));
  for (const name of ['settlements', 'hover', 'routine', 'pastwater', 'ice', 'spread', 'fps', 'avatar', 'sheet', 'humans', 'tags', 'names', 'theirgroup', 'lived', 'knew', 'follow', 'sound'] as const)
    expect([name, page[name]]).toEqual([name, registryDefault(name)]);
  for (const [name, on] of Object.entries(page.closeUp)) expect([name, on]).toEqual([name, registryDefault(name)]);
  expect(page.renderMode).toBe('auto');
  expect(page.debugModes).toBe(false);
  expect(page.pixelRatio).toBe(true);
  expect(page.dwellingLook).toEqual({ big: false, roofs: false, yard: false });
});

it('turns off-switches off, opt-ins on, and reads the value flags', () => {
  const page = readPageFlags(parseFlags('?pastwater=0&ice=0&spread=0&sky=0&names=0&knew=1&sheet=0&mode=grid&dpr=1.5&dwellings=big,yard'));
  expect([page.pastwater, page.ice, page.spread, page.closeUp.sky, page.names]).toEqual([false, false, false, false, false]);
  expect([page.knew, page.sheet]).toEqual([true, false]);
  expect(page.renderMode).toBe('grid');
  expect(page.debugModes).toBe(true);
  expect(page.pixelRatio).toBe(1.5);
  expect(page.dwellingLook).toEqual({ big: true, roofs: false, yard: true });
});

it('keeps the zoom-chosen look for an unknown mode, but still shows the mode button', () => {
  const page = readPageFlags(parseFlags('?mode=dots'));
  expect(page.renderMode).toBe('auto');
  expect(page.debugModes).toBe(true);
});

it('has a first-render value for every flag it reads', () => {
  expect(Object.keys(FIRST_RENDER_FLAGS).sort()).toEqual(Object.keys(readPageFlags(parseFlags(''))).sort());
});

it('renders first with the first-render flags, then the address and the saved globe once mounted', () => {
  window.history.replaceState(null, '', '/?ice=0&mode=units&humans=0');
  document.cookie = 'globe-view-mode=true; path=/';
  const seen: unknown[] = [];
  const { result } = renderHook(() => {
    const flags = usePageFlags();
    seen.push(flags.page);
    return flags;
  });
  expect(seen[0]).toEqual({ ...FIRST_RENDER_FLAGS, globe: false });
  expect(result.current.page.ice).toBe(false);
  expect(result.current.page.renderMode).toBe('units');
  expect(result.current.page.humans).toBe(false);
  expect(result.current.page.globe).toBe(true);
  expect(result.current.page.closeUp.sky).toBe(true);
});

it('changes the live choices without touching the rest', () => {
  const { result } = renderHook(() => usePageFlags());
  const closeUp = result.current.page.closeUp;
  act(() => result.current.setLive('humans', false));
  expect(liveFlag(result.current.page, 'humans')).toBe(false);
  act(() => result.current.setRenderMode((m) => (m === 'auto' ? 'units' : 'auto')));
  expect(result.current.page.renderMode).toBe('units');
  act(() => result.current.setGlobe(true));
  expect(result.current.page.globe).toBe(true);
  expect(document.cookie).toContain('globe-view-mode=true');
  // The close-up flags keep their object, so the hooks memoised on it do not rebuild.
  expect(result.current.page.closeUp).toBe(closeUp);
  act(() => result.current.setLive('trees', false));
  expect(result.current.page.closeUp).toEqual({ ...closeUp, trees: false });
});
