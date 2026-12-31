/** @jest-environment node */
// The build leaves the flags' notes out of what visitors download (lib/shims/flagNotesLoader.cjs): the registry it ships is
// otherwise the same, and no note survives.
import fs from 'node:fs';
import path from 'node:path';
import { FLAGS } from './flagRegistry';
import strip from './shims/flagNotesLoader.cjs';

const SOURCE = fs.readFileSync(path.join(__dirname, 'flagRegistry.js'), 'utf8');

it('ships every flag without its notes', () => {
  const shipped = strip(SOURCE);
  const registry = new Function(`${shipped.replace(/^export /gm, '')}; return FLAGS;`)();
  expect(registry).toEqual(FLAGS.map((flag) => Object.fromEntries(Object.entries(flag).filter(([key]) => !['what', 'doc', 'reviewed'].includes(key)))));
  expect(SOURCE).toContain('Draw the map at this pixel ratio');
  expect(shipped).not.toContain('Draw the map at this pixel ratio');
});
