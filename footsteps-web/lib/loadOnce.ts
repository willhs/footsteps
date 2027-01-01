// "Fetch a file once, decode it, keep it": the sharing, the retry and the size limit, in one place.
//
// What is held is one slot per key, in one of three states:
//   empty    -> loading   the first ask calls `load`; every ask until it settles shares that one promise
//   loading  -> kept      it resolved: that is the answer from now on
//   loading  -> empty     it rejected: everyone waiting gets the error, and the next ask loads again
// With `max`, at most that many slots are held and the one asked for longest ago is dropped (whoever already has its
// promise still gets the answer). A failure that must not fail the caller is caught outside, never inside `load`:
// an answer made from a failure would be kept.

/** The last `max` values asked for, by key. */
export function recent<K, V>(max = Infinity) {
  const held = new Map<K, V>();
  return {
    get(key: K, make: () => V): V {
      const value = held.has(key) ? held.get(key)! : make();
      held.delete(key); // most recently asked for goes last
      held.set(key, value);
      if (held.size > max) held.delete(held.keys().next().value!);
      return value;
    },
    /** Drops the key, unless something newer than `value` has taken its place. */
    forget(key: K, value: V): void {
      if (held.get(key) === value) held.delete(key);
    },
    clear: () => held.clear(),
  };
}

/** Loads by key: shared while in flight, kept once in, asked again after a failure. */
export function loads<K, T>(max?: number) {
  const slots = recent<K, Promise<T>>(max);
  return {
    get(key: K, load: () => Promise<T>): Promise<T> {
      return slots.get(key, () => {
        const promise = load();
        promise.catch(() => slots.forget(key, promise));
        return promise;
      });
    },
    clear: slots.clear,
  };
}

/** `loads` for a single file: `const loadTable = once(() => fetchTable())`. */
export function once<T>(load: () => Promise<T>): () => Promise<T> {
  const slot = loads<null, T>();
  return () => slot.get(null, load);
}
