// The numbers the command-line tools take (scripts/break.mjs, replay.mjs, speed.mjs). A run told to do nothing, such as
// `--pairs 0`, would print something and exit 0, which reads as a pass.

/** `text` as a number above nothing, or a throw that names the flag. `whole` for things that are counted. */
export function positive(flag, text, { whole = false } = {}) {
  const value = Number(text);
  if (!(value > 0) || !Number.isFinite(value) || (whole && !Number.isInteger(value))) {
    throw new Error(`${flag} must be a ${whole ? 'whole number' : 'number'} above 0, not ${text}`);
  }
  return value;
}
