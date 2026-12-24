import { loads, once, recent } from './loadOnce';

/** A load that settles when the test says, counting how often it was started. */
function held<T>() {
  const calls: { resolve: (value: T) => void; reject: (error: Error) => void }[] = [];
  const load = () => new Promise<T>((resolve, reject) => calls.push({ resolve, reject }));
  return { calls, load };
}

test('once: everyone asking while it is in flight shares one load, and the answer is kept', async () => {
  const file = held<string>();
  const load = once(file.load);
  const [a, b] = [load(), load()];
  file.calls[0].resolve('rivers');
  await expect(Promise.all([a, b, load()])).resolves.toEqual(['rivers', 'rivers', 'rivers']);
  expect(file.calls).toHaveLength(1);
});

test('once: a failure reaches everyone waiting and is not kept', async () => {
  const file = held<string>();
  const load = once(file.load);
  const first = [load(), load()];
  file.calls[0].reject(new Error('offline'));
  for (const p of first) await expect(p).rejects.toThrow('offline');

  const again = load();
  file.calls[1].resolve('rivers');
  await expect(again).resolves.toBe('rivers');
});

test('loads: with a limit, the key asked for longest ago is loaded again', async () => {
  const asked: string[] = [];
  const files = loads<string, string>(2);
  const get = (key: string) => files.get(key, async () => (asked.push(key), key.toUpperCase()));
  await get('a');
  await get('b');
  await get('a'); // still held, and now newer than b
  await get('c'); // pushes b out
  await expect(get('a')).resolves.toBe('A');
  await get('b');
  expect(asked).toEqual(['a', 'b', 'c', 'b']);
});

test('loads: a late failure of a dropped load leaves the newer one alone', async () => {
  const file = held<string>();
  const files = loads<string, string>(1);
  const first = files.get('a', file.load);
  files.get('b', () => Promise.resolve('B')); // pushes a out while it is still in flight
  const second = files.get('a', file.load);
  file.calls[0].reject(new Error('offline'));
  await expect(first).rejects.toThrow('offline');

  file.calls[1].resolve('A');
  await expect(second).resolves.toBe('A');
  expect(files.get('a', file.load)).toBe(second);
});

test('recent: a value is made once while held', () => {
  const values = recent<number, { year: number }>(2);
  const first = values.get(1, () => ({ year: 1 }));
  expect(values.get(1, () => ({ year: -1 }))).toBe(first);
  values.get(2, () => ({ year: 2 }));
  values.get(3, () => ({ year: 3 }));
  expect(values.get(1, () => ({ year: -1 }))).toEqual({ year: -1 });
});
