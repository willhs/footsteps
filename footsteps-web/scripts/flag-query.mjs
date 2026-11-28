// The URL parameters that turn one boolean flag on or off, read from the registry (lib/flagRegistry.js), for the proof-shot scripts.
// Since 2026-11-28 most looks are off switches: on by default, off only with `?name=0`. A script that shoots "off" by leaving the
// flag out, or "on" with `?name=1`, shoots the same look twice; ask this instead of spelling the parameter by hand.
import { FLAGS } from '../lib/flagRegistry.js';

/** `{ name: value }` to add to a page's query so that `name` is on (`on` true) or off; `{}` when the default already gives it. */
export function flagQuery(name, on) {
  const flag = FLAGS.find((f) => f.name === name);
  if (!flag || !('on' in flag)) throw new Error(`not a boolean flag: ${name}`);
  const defaultOn = flag.kind === 'off-switch';
  if (on === defaultOn) return {};
  return { [name]: flag.on };
}
