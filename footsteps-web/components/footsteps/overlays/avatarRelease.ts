// What one 3D figure has made or started, each with how to give it back when the card closes. Register a thing where it is
// made: avatarScene.release.test.ts fails on one that is not given back.

export type ReleaseList = ReturnType<typeof releaseList>;

export function releaseList() {
  const giveBacks: (() => void)[] = [];
  let released = false;
  return {
    /** Set once `release` has run: whatever was waiting to be made should not be. */
    get released() {
      return released;
    },
    add(giveBack: () => void) {
      giveBacks.push(giveBack);
    },
    /** A three.js thing that is given back with `dispose()`. */
    own<T extends { dispose: () => void }>(thing: T): T {
      giveBacks.push(() => thing.dispose());
      return thing;
    },
    listen(target: EventTarget, type: string, listener: (e: Event) => void) {
      target.addEventListener(type, listener);
      giveBacks.push(() => target.removeEventListener(type, listener));
    },
    /** Gives everything back, the last made first. Safe to call again. */
    release() {
      released = true;
      while (giveBacks.length) giveBacks.pop()!();
    },
  };
}
